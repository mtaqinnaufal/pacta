import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AgentRunStatus,
  ApprovalActionType,
  ExecutionStatus,
  ExecutionStepKey,
  Json,
} from "@/types/database";

export interface ExecutionEngineResult {
  approvalId: string;
  actionType: ApprovalActionType;
  executionStatus: ExecutionStatus;
  agentRunStatus: AgentRunStatus;
  stubMode: boolean;
  summary: string;
}

const CHANGE_ORDER_STEPS: readonly ExecutionStepKey[] = [
  "db_commit",
  "pdf_change_order",
  "pdf_invoice",
  "midtrans_link",
  "resend_email",
];

const OVERDUE_REMINDER_STEPS: readonly ExecutionStepKey[] = [
  "midtrans_link",
  "pdf_invoice",
  "resend_email",
];

function buildPendingExecutionStatus(
  actionType: ApprovalActionType,
  nowIso: string,
): ExecutionStatus {
  const keys =
    actionType === "CHANGE_ORDER" ? CHANGE_ORDER_STEPS : OVERDUE_REMINDER_STEPS;
  const status: ExecutionStatus = {};
  for (const key of keys) {
    status[key] = {
      status: "PENDING",
      error_message: null,
      updated_at: nowIso,
    };
  }
  return status;
}

/**
 * Interface stabil Execution Engine pasca-persetujuan HITL.
 * Pada TASK-08, fungsi ini berjalan dalam mode stub: memverifikasi status APPROVED,
 * menginisialisasi `execution_status_json` ke `PENDING`, dan menjaga
 * `agent_runs.status = "APPROVED_EXECUTING"` agar siap disambung penuh oleh TASK-11.
 */
export async function executeApprovedAction(
  approvalId: string,
  options?: { supabase?: SupabaseClient; userId?: string },
): Promise<ExecutionEngineResult> {
  const client = options?.supabase ?? createAdminClient();

  let query = client
    .from("approval_requests")
    .select("id, agent_run_id, user_id, action_type, status")
    .eq("id", approvalId);

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }

  const { data: approvalRow, error: fetchError } = await query.maybeSingle();
  if (fetchError) {
    throw new Error(
      `Gagal membaca approval_requests untuk eksekusi: ${fetchError.message}`,
    );
  }

  if (!approvalRow) {
    throw new Error(`Approval request ${approvalId} tidak ditemukan.`);
  }

  const approval = approvalRow as {
    id: string;
    agent_run_id: string;
    user_id: string;
    action_type: ApprovalActionType;
    status: string;
  };

  if (approval.status !== "APPROVED") {
    throw new Error(
      `Approval request ${approvalId} belum berstatus APPROVED (status saat ini: ${approval.status}).`,
    );
  }

  const nowIso = new Date().toISOString();
  const executionStatus = buildPendingExecutionStatus(
    approval.action_type,
    nowIso,
  );

  let updateApprovalQuery = client
    .from("approval_requests")
    .update({
      execution_status_json: executionStatus as unknown as Json,
    })
    .eq("id", approval.id)
    .eq("status", "APPROVED");

  if (options?.userId) {
    updateApprovalQuery = updateApprovalQuery.eq("user_id", options.userId);
  }

  const { error: updateApprovalError } = await updateApprovalQuery;
  if (updateApprovalError) {
    throw new Error(
      `Gagal menginisialisasi execution_status_json: ${updateApprovalError.message}`,
    );
  }

  let updateRunQuery = client
    .from("agent_runs")
    .update({ status: "APPROVED_EXECUTING" })
    .eq("id", approval.agent_run_id);

  if (options?.userId) {
    updateRunQuery = updateRunQuery.eq("user_id", options.userId);
  }

  const { error: updateRunError } = await updateRunQuery;
  if (updateRunError) {
    throw new Error(
      `Gagal mempertahankan status agent_runs APPROVED_EXECUTING: ${updateRunError.message}`,
    );
  }

  const stepCount = Object.keys(executionStatus).length;

  return {
    approvalId: approval.id,
    actionType: approval.action_type,
    executionStatus,
    agentRunStatus: "APPROVED_EXECUTING",
    stubMode: true,
    summary: `Persetujuan dicatat (mode stub TASK-08). ${stepCount} langkah eksekusi diinisialisasi ke PENDING menunggu implementasi penuh F4 (TASK-11).`,
  };
}
