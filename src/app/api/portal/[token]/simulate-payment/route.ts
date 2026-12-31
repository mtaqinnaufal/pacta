import { NextResponse } from "next/server";
import { z } from "zod";

import { logAuditEvent } from "@/lib/audit";
import { formatRupiah } from "@/lib/format";
import {
  getPortalResponseHeaders,
  projectPortalInvoice,
  resolvePortalProjectByToken,
} from "@/lib/portal/data";
import { uuidSchema } from "@/lib/schemas/contract";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InvoiceStatus } from "@/types/database";

const SimulatePaymentSchema = z.object({
  invoice_id: uuidSchema,
});

const INVOICE_SELECT_COLUMNS =
  "id, change_order_id, invoice_number, title, amount_idr, due_date, status, midtrans_payment_url, paid_at, created_at";

type PortalInvoiceRow = {
  id: string;
  change_order_id: string | null;
  invoice_number: string;
  title: string;
  amount_idr: number;
  due_date: string | null;
  status: InvoiceStatus;
  midtrans_payment_url: string | null;
  paid_at: string | null;
  created_at: string;
};

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    if (process.env.MIDTRANS_IS_PRODUCTION === "true") {
      return NextResponse.json(
        {
          error:
            "Simulasi pembayaran sandbox dinonaktifkan pada lingkungan produksi.",
        },
        { status: 403, headers: getPortalResponseHeaders() },
      );
    }

    const { token } = await context.params;
    const project = await resolvePortalProjectByToken(token);

    if (!project) {
      return NextResponse.json(
        { error: "Tautan portal tidak ditemukan atau tidak valid." },
        { status: 404, headers: getPortalResponseHeaders() },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan JSON tidak valid." },
        { status: 400, headers: getPortalResponseHeaders() },
      );
    }

    const parsed = SimulatePaymentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data invoice tidak valid.",
        },
        { status: 400, headers: getPortalResponseHeaders() },
      );
    }

    const admin = createAdminClient();
    const { data: invoiceData, error: fetchError } = await admin
      .from("invoices")
      .select(INVOICE_SELECT_COLUMNS)
      .eq("id", parsed.data.invoice_id)
      .eq("project_id", project.id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Gagal membaca invoice: ${fetchError.message}`);
    }

    if (!invoiceData) {
      return NextResponse.json(
        { error: "Invoice tidak ditemukan pada proyek ini." },
        { status: 404, headers: getPortalResponseHeaders() },
      );
    }

    const existingInvoice = invoiceData as PortalInvoiceRow;

    if (existingInvoice.status === "PAID") {
      return NextResponse.json(
        {
          ok: true,
          idempotent: true,
          invoice: projectPortalInvoice(
            existingInvoice,
            project.portal_access_token,
          ),
        },
        { status: 200, headers: getPortalResponseHeaders() },
      );
    }

    if (existingInvoice.status === "CANCELLED") {
      return NextResponse.json(
        {
          error: "Invoice telah dibatalkan dan tidak dapat ditandai lunas.",
        },
        { status: 409, headers: getPortalResponseHeaders() },
      );
    }

    const paidAt = new Date().toISOString();

    const { data: updatedData, error: updateError } = await admin
      .from("invoices")
      .update({
        status: "PAID",
        paid_at: paidAt,
      })
      .eq("id", existingInvoice.id)
      .eq("project_id", project.id)
      .eq("status", "UNPAID")
      .select(INVOICE_SELECT_COLUMNS)
      .maybeSingle();

    if (updateError) {
      throw new Error(
        `Gagal memperbarui status pembayaran invoice: ${updateError.message}`,
      );
    }

    if (!updatedData) {
      const { data: latestData } = await admin
        .from("invoices")
        .select(INVOICE_SELECT_COLUMNS)
        .eq("id", existingInvoice.id)
        .eq("project_id", project.id)
        .maybeSingle();

      const latest = latestData as PortalInvoiceRow | null;
      if (latest?.status === "PAID") {
        return NextResponse.json(
          {
            ok: true,
            idempotent: true,
            invoice: projectPortalInvoice(latest, project.portal_access_token),
          },
          { status: 200, headers: getPortalResponseHeaders() },
        );
      }

      return NextResponse.json(
        {
          error:
            "Status invoice telah berubah dan tidak dapat disimulasikan ulang.",
        },
        { status: 409, headers: getPortalResponseHeaders() },
      );
    }

    const updatedInvoice = updatedData as PortalInvoiceRow;
    const amountIdr = Math.max(
      0,
      Math.round(Number(updatedInvoice.amount_idr)),
    );

    await logAuditEvent({
      userId: project.user_id,
      projectId: project.id,
      actorType: "CLIENT_PORTAL",
      actionCode: "SANDBOX_PAYMENT_SIMULATED",
      summary: `Pembayaran invoice ${updatedInvoice.invoice_number} (${formatRupiah(amountIdr)}) disimulasikan lunas pada Mode Sandbox melalui Client Portal.`,
      metadata: {
        invoice_id: updatedInvoice.id,
        invoice_number: updatedInvoice.invoice_number,
        amount_idr: amountIdr,
        paid_at: paidAt,
        mode: "sandbox_simulation",
      },
      supabase: admin,
    });

    return NextResponse.json(
      {
        ok: true,
        idempotent: false,
        invoice: projectPortalInvoice(
          updatedInvoice,
          project.portal_access_token,
        ),
      },
      { status: 200, headers: getPortalResponseHeaders() },
    );
  } catch (error) {
    console.error("POST /api/portal/[token]/simulate-payment error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mensimulasikan pembayaran sandbox." },
      { status: 500, headers: getPortalResponseHeaders() },
    );
  }
}
