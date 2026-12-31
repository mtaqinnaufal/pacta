import { NextResponse } from "next/server";

import { retryFailedExecutionSteps } from "@/lib/execution/engine";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalRequest, Json } from "@/types/database";

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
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

    const approvalId = idValidation.data;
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
    if (existing.status !== "APPROVED") {
      return NextResponse.json(
        {
          error: `Hanya permintaan berstatus APPROVED yang dapat diulang eksekusinya (status saat ini: ${existing.status}).`,
          code: "INVALID_APPROVAL_STATUS",
          current_status: existing.status,
        },
        { status: 409 },
      );
    }

    const result = await retryFailedExecutionSteps(approvalId, {
      supabase,
      userId: user.id,
    });

    const { data: refreshedApproval } = await supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("id", approvalId)
      .eq("user_id", user.id)
      .maybeSingle();

    const approval = (refreshedApproval as ApprovalRequest | null) ?? {
      ...existing,
      execution_status_json: result.executionStatus as unknown as Json,
    };

    return NextResponse.json({
      approval,
      executionStatus: result.executionStatus,
      agentRunStatus: result.agentRunStatus,
      summary: result.summary,
    });
  } catch (error) {
    console.error("POST /api/approvals/[id]/retry error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengulang langkah eksekusi." },
      { status: 500 },
    );
  }
}
