import { NextResponse } from "next/server";
import { z } from "zod";

import { logAuditEvent } from "@/lib/audit";
import { formatRupiah } from "@/lib/format";
import {
  getPortalResponseHeaders,
  projectPortalChangeOrder,
  resolvePortalProjectByToken,
} from "@/lib/portal/data";
import { uuidSchema } from "@/lib/schemas/contract";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ChangeOrderStatus, Json, ProjectStatus } from "@/types/database";

const ApprovePortalCoSchema = z.object({
  change_order_id: uuidSchema,
  note: z
    .string()
    .trim()
    .max(500, "Catatan persetujuan maksimal 500 karakter.")
    .optional(),
});

const CO_SELECT_COLUMNS =
  "id, co_number, line_items_json, discount_idr, total_amount_idr, new_deadline_date, cited_clauses_json, status, client_approved_at, client_approval_note, created_at";

type PortalCoRow = {
  id: string;
  co_number: string;
  line_items_json: Json;
  discount_idr: number;
  total_amount_idr: number;
  new_deadline_date: string | null;
  cited_clauses_json: Json;
  status: ChangeOrderStatus;
  client_approved_at: string | null;
  client_approval_note: string | null;
  created_at: string;
};

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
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

    const parsed = ApprovePortalCoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data persetujuan Change Order tidak valid.",
        },
        { status: 400, headers: getPortalResponseHeaders() },
      );
    }

    const { change_order_id: changeOrderId, note } = parsed.data;
    const normalizedNote = note && note.length > 0 ? note : null;

    const admin = createAdminClient();
    const { data: coData, error: fetchError } = await admin
      .from("change_orders")
      .select(CO_SELECT_COLUMNS)
      .eq("id", changeOrderId)
      .eq("project_id", project.id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Gagal membaca Change Order: ${fetchError.message}`);
    }

    if (!coData) {
      return NextResponse.json(
        { error: "Change Order tidak ditemukan pada proyek ini." },
        { status: 404, headers: getPortalResponseHeaders() },
      );
    }

    const existingCo = coData as PortalCoRow;

    if (existingCo.status === "CLIENT_APPROVED") {
      return NextResponse.json(
        {
          ok: true,
          idempotent: true,
          changeOrder: projectPortalChangeOrder(
            existingCo,
            project.portal_access_token,
          ),
          project: {
            id: project.id,
            name: project.name,
            client_name: project.client_name,
            deadline_date: project.deadline_date,
            base_value_idr: project.base_value_idr,
            pending_addendum_value_idr: project.pending_addendum_value_idr,
            status: project.status,
            currency: "IDR" as const,
          },
        },
        { status: 200, headers: getPortalResponseHeaders() },
      );
    }

    if (existingCo.status === "CANCELLED") {
      return NextResponse.json(
        {
          error: "Change Order telah dibatalkan dan tidak dapat disetujui.",
        },
        { status: 409, headers: getPortalResponseHeaders() },
      );
    }

    const approvedAt = new Date().toISOString();

    // Update atomik bersyarat agar persetujuan konkuren tidak menggandakan nilai kontrak.
    const { data: updatedCoData, error: updateError } = await admin
      .from("change_orders")
      .update({
        status: "CLIENT_APPROVED",
        client_approved_at: approvedAt,
        client_approval_note: normalizedNote,
      })
      .eq("id", existingCo.id)
      .eq("project_id", project.id)
      .eq("status", "ISSUED")
      .select(CO_SELECT_COLUMNS)
      .maybeSingle();

    if (updateError) {
      throw new Error(
        `Gagal menyetujui Change Order: ${updateError.message}`,
      );
    }

    if (!updatedCoData) {
      const { data: latestCoData } = await admin
        .from("change_orders")
        .select(CO_SELECT_COLUMNS)
        .eq("id", existingCo.id)
        .eq("project_id", project.id)
        .maybeSingle();

      const latestCo = latestCoData as PortalCoRow | null;
      if (latestCo?.status === "CLIENT_APPROVED") {
        const { data: latestProjectData } = await admin
          .from("projects")
          .select(
            "id, name, client_name, deadline_date, base_value_idr, pending_addendum_value_idr, status",
          )
          .eq("id", project.id)
          .maybeSingle();

        const lp = latestProjectData as {
          id: string;
          name: string;
          client_name: string;
          deadline_date: string | null;
          base_value_idr: number | string;
          pending_addendum_value_idr: number | string;
          status: ProjectStatus;
        } | null;

        return NextResponse.json(
          {
            ok: true,
            idempotent: true,
            changeOrder: projectPortalChangeOrder(
              latestCo,
              project.portal_access_token,
            ),
            project: {
              id: lp?.id ?? project.id,
              name: lp?.name ?? project.name,
              client_name: lp?.client_name ?? project.client_name,
              deadline_date: lp?.deadline_date ?? project.deadline_date,
              base_value_idr: Math.max(
                0,
                Math.round(Number(lp?.base_value_idr ?? project.base_value_idr)),
              ),
              pending_addendum_value_idr: Math.max(
                0,
                Math.round(
                  Number(
                    lp?.pending_addendum_value_idr ??
                      project.pending_addendum_value_idr,
                  ),
                ),
              ),
              status: lp?.status ?? project.status,
              currency: "IDR" as const,
            },
          },
          { status: 200, headers: getPortalResponseHeaders() },
        );
      }

      return NextResponse.json(
        {
          error:
            "Status Change Order telah berubah dan tidak dapat disetujui ulang.",
        },
        { status: 409, headers: getPortalResponseHeaders() },
      );
    }

    const updatedCo = updatedCoData as PortalCoRow;
    const coAmount = Math.max(0, Math.round(Number(updatedCo.total_amount_idr)));

    const { data: latestProjectRow, error: latestProjectError } = await admin
      .from("projects")
      .select(
        "base_value_idr, pending_addendum_value_idr, deadline_date, status",
      )
      .eq("id", project.id)
      .maybeSingle();

    if (latestProjectError) {
      throw new Error(
        `Gagal membaca nilai proyek terbaru: ${latestProjectError.message}`,
      );
    }

    const currentBase = Math.max(
      0,
      Math.round(
        Number(
          (latestProjectRow as { base_value_idr?: number | string } | null)
            ?.base_value_idr ?? project.base_value_idr,
        ),
      ),
    );
    const currentPending = Math.max(
      0,
      Math.round(
        Number(
          (
            latestProjectRow as {
              pending_addendum_value_idr?: number | string;
            } | null
          )?.pending_addendum_value_idr ?? project.pending_addendum_value_idr,
        ),
      ),
    );
    const currentDeadline =
      (latestProjectRow as { deadline_date?: string | null } | null)
        ?.deadline_date ?? project.deadline_date;

    const nextBaseValueIdr = currentBase + coAmount;
    const nextPendingValueIdr = Math.max(0, currentPending - coAmount);
    const nextDeadlineDate = updatedCo.new_deadline_date ?? currentDeadline;

    const { error: projectUpdateError } = await admin
      .from("projects")
      .update({
        base_value_idr: nextBaseValueIdr,
        pending_addendum_value_idr: nextPendingValueIdr,
        deadline_date: nextDeadlineDate,
        updated_at: approvedAt,
      })
      .eq("id", project.id);

    if (projectUpdateError) {
      throw new Error(
        `Gagal memperbarui nilai kontrak proyek: ${projectUpdateError.message}`,
      );
    }

    await logAuditEvent({
      userId: project.user_id,
      projectId: project.id,
      actorType: "CLIENT_PORTAL",
      actionCode: "CLIENT_APPROVED",
      summary: `Klien (${project.client_name}) menyetujui ${updatedCo.co_number} senilai ${formatRupiah(coAmount)} melalui Client Portal.`,
      metadata: {
        change_order_id: updatedCo.id,
        co_number: updatedCo.co_number,
        total_amount_idr: coAmount,
        previous_base_value_idr: currentBase,
        next_base_value_idr: nextBaseValueIdr,
        previous_pending_addendum_value_idr: currentPending,
        next_pending_addendum_value_idr: nextPendingValueIdr,
        previous_deadline_date: currentDeadline,
        new_deadline_date: nextDeadlineDate,
        client_approval_note: normalizedNote,
        approved_at: approvedAt,
      },
      supabase: admin,
    });

    return NextResponse.json(
      {
        ok: true,
        idempotent: false,
        changeOrder: projectPortalChangeOrder(
          updatedCo,
          project.portal_access_token,
        ),
        project: {
          id: project.id,
          name: project.name,
          client_name: project.client_name,
          deadline_date: nextDeadlineDate,
          base_value_idr: nextBaseValueIdr,
          pending_addendum_value_idr: nextPendingValueIdr,
          status:
            (latestProjectRow as { status?: ProjectStatus } | null)?.status ??
            project.status,
          currency: "IDR" as const,
        },
      },
      { status: 200, headers: getPortalResponseHeaders() },
    );
  } catch (error) {
    console.error("POST /api/portal/[token]/approve error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses persetujuan Change Order." },
      { status: 500, headers: getPortalResponseHeaders() },
    );
  }
}
