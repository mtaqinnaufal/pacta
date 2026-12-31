import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import { executeApprovedAction } from "@/lib/execution/engine";
import { formatRupiah } from "@/lib/format";
import {
  ApprovePayloadSchema,
  asJsonRecord,
  calculateApprovalTotals,
  extractLineItemsFromPayload,
  toJsonValue,
  type LineItemEdit,
} from "@/lib/schemas/approval";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalRequest, Json } from "@/types/database";

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

function areLineItemsEqual(
  proposed: ReadonlyArray<LineItemEdit>,
  finalItems: ReadonlyArray<LineItemEdit>,
): boolean {
  if (proposed.length !== finalItems.length) {
    return false;
  }
  for (let i = 0; i < proposed.length; i += 1) {
    const a = proposed[i]!;
    const b = finalItems[i]!;
    if (
      a.item_id !== b.item_id ||
      a.title !== b.title ||
      a.description !== b.description ||
      a.estimated_hours !== b.estimated_hours ||
      a.hourly_rate_idr !== b.hourly_rate_idr
    ) {
      return false;
    }
  }
  return true;
}

function getToneDraftText(
  toneDrafts: unknown,
  selectedTone: "warm" | "professional" | "firm",
): { subject: string; body: string } | null {
  const root = asJsonRecord(toneDrafts);
  const draft = asJsonRecord(root[selectedTone]);
  if (typeof draft.subject === "string" && typeof draft.body === "string") {
    return {
      subject: draft.subject.trim(),
      body: draft.body.trim(),
    };
  }
  return null;
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Anda harus masuk terlebih dahulu." },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    const idValidation = uuidSchema.safeParse(id);
    if (!idValidation.success) {
      return NextResponse.json(
        { error: "Format ID persetujuan tidak valid." },
        { status: 400 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan JSON tidak valid." },
        { status: 400 },
      );
    }

    const parsedPayload = ApprovePayloadSchema.safeParse(rawBody);
    if (!parsedPayload.success) {
      return NextResponse.json(
        {
          error:
            parsedPayload.error.issues[0]?.message ??
            "Data persetujuan tidak valid.",
          issues: parsedPayload.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const approvalId = idValidation.data;
    const payload = parsedPayload.data;

    const { data: existingData, error: fetchError } = await supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("id", approvalId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(
        `Gagal membaca approval_requests: ${fetchError.message}`,
      );
    }

    if (!existingData) {
      return NextResponse.json(
        { error: "Permintaan persetujuan tidak ditemukan." },
        { status: 404 },
      );
    }

    const existing = existingData as ApprovalRequest;

    if (existing.status !== "PENDING_APPROVAL") {
      return NextResponse.json(
        {
          error: `Permintaan persetujuan sudah berstatus "${existing.status}" dan tidak dapat disetujui ulang.`,
          code: "INVALID_APPROVAL_STATUS",
          current_status: existing.status,
        },
        { status: 409 },
      );
    }

    const proposedObj = asJsonRecord(existing.proposed_payload_json);
    const proposedTotalIdr = Math.max(0, Math.round(existing.total_amount_idr));
    const proposedLineItems = extractLineItemsFromPayload(
      existing.proposed_payload_json,
    );
    const proposedDeadlineDate =
      typeof proposedObj.new_deadline_date === "string"
        ? proposedObj.new_deadline_date
        : null;

    let finalTotalAmountIdr = proposedTotalIdr;
    let discountType = payload.discount_type;
    let discountValue =
      payload.discount_type === "NONE" ? 0 : payload.discount_value;
    let discountIdr = 0;
    let lineItemsChanged = false;
    let deadlineChanged = false;
    let finalPayloadRecord: Record<string, Json | undefined>;

    if (existing.action_type === "CHANGE_ORDER") {
      const effectiveLineItems =
        payload.line_items !== undefined
          ? payload.line_items
          : proposedLineItems;

      if (effectiveLineItems.length === 0) {
        return NextResponse.json(
          {
            error:
              "Minimal satu line item diperlukan untuk menyetujui Change Order.",
            code: "EMPTY_LINE_ITEMS",
          },
          { status: 400 },
        );
      }

      const totals = calculateApprovalTotals({
        lineItems: effectiveLineItems,
        discountType,
        discountValue,
      });

      const finalDeadlineDate =
        payload.new_deadline_date !== undefined
          ? payload.new_deadline_date
          : proposedDeadlineDate;

      finalTotalAmountIdr = totals.finalTotalAmountIdr;
      discountIdr = totals.discountIdr;
      lineItemsChanged = !areLineItemsEqual(
        proposedLineItems,
        effectiveLineItems,
      );
      deadlineChanged = finalDeadlineDate !== proposedDeadlineDate;

      finalPayloadRecord = {
        ...proposedObj,
        line_items: toJsonValue(totals.lineItemsWithSubtotals),
        subtotal_before_discount_idr: totals.subtotalBeforeDiscountIdr,
        discount_type: discountType,
        discount_value: discountValue,
        discount_idr: totals.discountIdr,
        total_hours: totals.totalHours,
        total_amount_idr: totals.finalTotalAmountIdr,
        added_workdays: totals.addedWorkdays,
        new_deadline_date: finalDeadlineDate,
        selected_tone: payload.selected_tone,
        final_message: toJsonValue(payload.final_message),
      };
    } else {
      // OVERDUE_REMINDER: pertahankan nominal invoice asli sesuai proposed_payload_json.
      const invoiceAmountRaw =
        typeof proposedObj.amount_idr === "number" &&
        Number.isFinite(proposedObj.amount_idr)
          ? Math.max(0, Math.round(proposedObj.amount_idr))
          : proposedTotalIdr;

      finalTotalAmountIdr = invoiceAmountRaw;
      discountType = "NONE";
      discountValue = 0;
      discountIdr = 0;
      lineItemsChanged = false;
      deadlineChanged = false;

      finalPayloadRecord = {
        ...proposedObj,
        amount_idr: invoiceAmountRaw,
        total_amount_idr: invoiceAmountRaw,
        selected_tone: payload.selected_tone,
        final_message: toJsonValue(payload.final_message),
      };
    }

    const originalDraft = getToneDraftText(
      existing.tone_drafts_json,
      payload.selected_tone,
    );
    const messageEdited = originalDraft
      ? payload.final_message.subject.trim() !== originalDraft.subject ||
        payload.final_message.body.trim() !== originalDraft.body
      : true;

    const decidedAt = new Date().toISOString();

    // Transisi atomik idempoten (AC-4): hanya satu request yang boleh memenangkan
    // transisi PENDING_APPROVAL -> APPROVED.
    const { data: updatedApprovalData, error: updateError } = await supabase
      .from("approval_requests")
      .update({
        status: "APPROVED",
        final_payload_json: toJsonValue(finalPayloadRecord),
        selected_tone: payload.selected_tone,
        total_amount_idr: finalTotalAmountIdr,
        decided_at: decidedAt,
      })
      .eq("id", approvalId)
      .eq("user_id", user.id)
      .eq("status", "PENDING_APPROVAL")
      .select(APPROVAL_COLUMNS)
      .maybeSingle();

    if (updateError) {
      throw new Error(
        `Gagal memperbarui status approval_requests: ${updateError.message}`,
      );
    }

    if (!updatedApprovalData) {
      return NextResponse.json(
        {
          error:
            "Permintaan persetujuan sudah diproses oleh permintaan lain (konflik idempotensi).",
          code: "CONFLICT_ALREADY_DECIDED",
        },
        { status: 409 },
      );
    }

    const { error: runUpdateError } = await supabase
      .from("agent_runs")
      .update({ status: "APPROVED_EXECUTING" })
      .eq("id", existing.agent_run_id)
      .eq("user_id", user.id);

    if (runUpdateError) {
      throw new Error(
        `Gagal memperbarui status agent_runs ke APPROVED_EXECUTING: ${runUpdateError.message}`,
      );
    }

    const diff = {
      proposed_total_idr: proposedTotalIdr,
      final_total_idr: finalTotalAmountIdr,
      discount_type: discountType,
      discount_value: discountValue,
      discount_idr: discountIdr,
      line_items_changed: lineItemsChanged,
      deadline_changed: deadlineChanged,
      message_edited: messageEdited,
      selected_tone: payload.selected_tone,
    };

    const hasEdits =
      proposedTotalIdr !== finalTotalAmountIdr ||
      discountIdr > 0 ||
      lineItemsChanged ||
      deadlineChanged ||
      messageEdited;

    const actionCode = hasEdits ? "HITL_EDITED_AND_APPROVED" : "HITL_APPROVED";
    const summary = hasEdits
      ? `Pengguna menyunting dan menyetujui ${existing.action_type} (usulan ${formatRupiah(proposedTotalIdr)} → final ${formatRupiah(finalTotalAmountIdr)}, nada: ${payload.selected_tone}).`
      : `Pengguna menyetujui ${existing.action_type} tanpa perubahan nilai (${formatRupiah(finalTotalAmountIdr)}, nada: ${payload.selected_tone}).`;

    await logAuditEvent({
      userId: user.id,
      projectId: existing.project_id,
      actorType: "HUMAN_USER",
      actionCode,
      summary,
      metadata: {
        approval_request_id: existing.id,
        agent_run_id: existing.agent_run_id,
        action_type: existing.action_type,
        version: existing.version,
        ...diff,
      },
      supabase,
    });

    const execution = await executeApprovedAction(existing.id, {
      supabase,
      userId: user.id,
    });

    const { data: refreshedApproval } = await supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("id", existing.id)
      .eq("user_id", user.id)
      .maybeSingle();

    const finalApproval = (refreshedApproval as ApprovalRequest | null) ?? {
      ...(updatedApprovalData as ApprovalRequest),
      execution_status_json: execution.executionStatus as unknown as Json,
    };

    return NextResponse.json({
      approval: finalApproval,
      agent_run_status: execution.agentRunStatus,
      execution,
      diff,
    });
  } catch (error) {
    console.error("POST /api/approvals/[id]/approve error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyetujui permintaan." },
      { status: 500 },
    );
  }
}
