import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import { DismissApprovalSchema } from "@/lib/schemas/approval";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalRequest } from "@/types/database";

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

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

    let rawBody: unknown = {};
    const bodyText = await request.text();
    if (bodyText.trim().length > 0) {
      try {
        rawBody = JSON.parse(bodyText);
      } catch {
        return NextResponse.json(
          { error: "Format permintaan JSON tidak valid." },
          { status: 400 },
        );
      }
    }

    const parsedBody = DismissApprovalSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error:
            parsedBody.error.issues[0]?.message ??
            "Data pembatalan tidak valid.",
          issues: parsedBody.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const approvalId = idValidation.data;
    const reason = parsedBody.data.reason || undefined;
    const decidedAt = new Date().toISOString();

    const { data: updatedApprovalData, error: updateError } = await supabase
      .from("approval_requests")
      .update({
        status: "REJECTED",
        decided_at: decidedAt,
        human_feedback: reason ?? null,
      })
      .eq("id", approvalId)
      .eq("user_id", user.id)
      .eq("status", "PENDING_APPROVAL")
      .select(APPROVAL_COLUMNS)
      .maybeSingle();

    if (updateError) {
      throw new Error(
        `Gagal membatalkan approval_requests: ${updateError.message}`,
      );
    }

    if (!updatedApprovalData) {
      const { data: existing, error: fetchError } = await supabase
        .from("approval_requests")
        .select("id, status")
        .eq("id", approvalId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (fetchError) {
        throw new Error(
          `Gagal memeriksa status approval_requests: ${fetchError.message}`,
        );
      }

      if (!existing) {
        return NextResponse.json(
          { error: "Permintaan persetujuan tidak ditemukan." },
          { status: 404 },
        );
      }

      return NextResponse.json(
        {
          error: `Permintaan persetujuan sudah berstatus "${(existing as { status: string }).status}" dan tidak dapat dibatalkan.`,
          code: "INVALID_APPROVAL_STATUS",
          current_status: (existing as { status: string }).status,
        },
        { status: 409 },
      );
    }

    const updatedApproval = updatedApprovalData as ApprovalRequest;

    const { error: runUpdateError } = await supabase
      .from("agent_runs")
      .update({
        status: "REJECTED",
        completed_at: decidedAt,
      })
      .eq("id", updatedApproval.agent_run_id)
      .eq("user_id", user.id);

    if (runUpdateError) {
      throw new Error(
        `Gagal memperbarui status agent_runs ke REJECTED: ${runUpdateError.message}`,
      );
    }

    await logAuditEvent({
      userId: user.id,
      projectId: updatedApproval.project_id,
      actorType: "HUMAN_USER",
      actionCode: "HITL_DISMISSED",
      summary: reason
        ? `Pengguna membatalkan permanen ${updatedApproval.action_type} v${updatedApproval.version}: "${reason.slice(0, 120)}${reason.length > 120 ? "..." : ""}"`
        : `Pengguna membatalkan permanen ${updatedApproval.action_type} v${updatedApproval.version}.`,
      metadata: {
        approval_request_id: updatedApproval.id,
        agent_run_id: updatedApproval.agent_run_id,
        action_type: updatedApproval.action_type,
        version: updatedApproval.version,
        reason: reason ?? null,
      },
      supabase,
    });

    return NextResponse.json({
      approval: updatedApproval,
      agent_run_status: "REJECTED",
    });
  } catch (error) {
    console.error("POST /api/approvals/[id]/dismiss error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat membatalkan permintaan." },
      { status: 500 },
    );
  }
}
