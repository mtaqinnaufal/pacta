import { NextResponse } from "next/server";
import { z } from "zod";

import { logAuditEvent } from "@/lib/audit";
import { verifyMidtransSignature } from "@/lib/crypto";
import { formatRupiah } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Invoice } from "@/types/database";

const MidtransWebhookSchema = z
  .object({
    order_id: z.string().trim().min(1, "order_id wajib diisi."),
    status_code: z.string().trim().min(1, "status_code wajib diisi."),
    gross_amount: z.string().trim().min(1, "gross_amount wajib diisi."),
    signature_key: z.string().trim().min(1, "signature_key wajib diisi."),
    transaction_status: z
      .string()
      .trim()
      .min(1, "transaction_status wajib diisi."),
    fraud_status: z.string().trim().optional(),
  })
  .passthrough();

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body JSON webhook tidak valid." },
        { status: 400 },
      );
    }

    const parsed = MidtransWebhookSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Payload webhook Midtrans tidak lengkap.",
        },
        { status: 400 },
      );
    }

    const payload = parsed.data;
    const isSignatureValid = verifyMidtransSignature({
      order_id: payload.order_id,
      status_code: payload.status_code,
      gross_amount: payload.gross_amount,
      signature_key: payload.signature_key,
    });

    if (!isSignatureValid) {
      return NextResponse.json(
        { error: "Signature webhook Midtrans tidak valid." },
        { status: 403 },
      );
    }

    const admin = createAdminClient();
    const { data: invoiceData, error: findError } = await admin
      .from("invoices")
      .select(
        "id, project_id, user_id, change_order_id, invoice_number, title, amount_idr, due_date, status, pdf_storage_path, midtrans_order_id, midtrans_payment_url, reminder_count, last_reminded_at, paid_at, created_at",
      )
      .eq("midtrans_order_id", payload.order_id)
      .maybeSingle();

    if (findError) {
      throw new Error(`Gagal mencari invoice berdasarkan order_id: ${findError.message}`);
    }

    if (!invoiceData) {
      return NextResponse.json(
        { error: `Invoice dengan midtrans_order_id ${payload.order_id} tidak ditemukan.` },
        { status: 404 },
      );
    }

    const invoice = invoiceData as Invoice;
    const normalizedTxStatus = payload.transaction_status.toLowerCase();
    const normalizedFraudStatus = (payload.fraud_status ?? "").toLowerCase();

    const shouldMarkPaid =
      normalizedTxStatus === "settlement" ||
      (normalizedTxStatus === "capture" && normalizedFraudStatus !== "deny");

    if (!shouldMarkPaid) {
      return NextResponse.json({
        ok: true,
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        status: invoice.status,
        transaction_status: payload.transaction_status,
        updated: false,
      });
    }

    if (invoice.status === "PAID") {
      return NextResponse.json({
        ok: true,
        idempotent: true,
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        status: "PAID",
        paid_at: invoice.paid_at,
        updated: false,
      });
    }

    const paidAt = new Date().toISOString();
    const { data: updatedData, error: updateError } = await admin
      .from("invoices")
      .update({
        status: "PAID",
        paid_at: paidAt,
      })
      .eq("id", invoice.id)
      .neq("status", "PAID")
      .select("id, status, paid_at")
      .maybeSingle();

    if (updateError) {
      throw new Error(`Gagal memperbarui status invoice menjadi PAID: ${updateError.message}`);
    }

    if (!updatedData) {
      return NextResponse.json({
        ok: true,
        idempotent: true,
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        status: "PAID",
        updated: false,
      });
    }

    await logAuditEvent({
      userId: invoice.user_id,
      projectId: invoice.project_id,
      actorType: "SYSTEM",
      actionCode: "PAYMENT_SETTLED_WEBHOOK",
      summary: `Pembayaran invoice ${invoice.invoice_number} (${formatRupiah(invoice.amount_idr)}) diterima melalui webhook Midtrans (${payload.order_id}).`,
      metadata: {
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        order_id: payload.order_id,
        status_code: payload.status_code,
        gross_amount: payload.gross_amount,
        transaction_status: payload.transaction_status,
        fraud_status: payload.fraud_status ?? null,
        paid_at: paidAt,
      },
      supabase: admin,
    });

    return NextResponse.json({
      ok: true,
      invoice_id: invoice.id,
      invoice_number: invoice.invoice_number,
      status: "PAID",
      paid_at: paidAt,
      updated: true,
    });
  } catch (error) {
    console.error("POST /api/webhooks/midtrans error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses webhook Midtrans." },
      { status: 500 },
    );
  }
}
