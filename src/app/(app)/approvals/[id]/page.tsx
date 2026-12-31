import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { collectVersionLineage } from "@/components/approvals/approval-meta";
import { HitlReviewPanel } from "@/components/approvals/hitl-review-panel";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type {
  AgentRun,
  AgentToolLog,
  ApprovalRequest,
  ContractClause,
  Project,
} from "@/types/database";

export const instant = false;

export const metadata: Metadata = {
  title: "Tinjauan Persetujuan HITL",
  description:
    "Split review bukti pasal, simulasi dampak finansial, dan negosiasi nada bahasa sebelum eksekusi.",
};

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

const PROJECT_COLUMNS =
  "id, user_id, name, client_name, client_email, base_value_idr, pending_addendum_value_idr, deadline_date, status, portal_access_token, created_at, updated_at";

const AGENT_RUN_COLUMNS =
  "id, project_id, user_id, client_request_id, agent_type, goal, plan_json, status, result_summary_json, error_message, started_at, completed_at, created_at";

const TOOL_LOG_COLUMNS =
  "id, agent_run_id, project_id, user_id, step_order, tool_name, args_json, result_json, duration_ms, status, error_message, created_at";

const CONTRACT_CLAUSE_COLUMNS =
  "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ApprovalDetailPage({ params }: PageProps) {
  await connection();
  const { id } = await params;

  const idValidation = uuidSchema.safeParse(id);
  if (!idValidation.success) {
    notFound();
  }

  const approvalId = idValidation.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data: approvalData, error: approvalError } = await supabase
    .from("approval_requests")
    .select(APPROVAL_COLUMNS)
    .eq("id", approvalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (approvalError || !approvalData) {
    notFound();
  }

  const approval = approvalData as ApprovalRequest;

  const [
    projectResult,
    agentRunResult,
    toolLogsResult,
    activeDocResult,
    projectApprovalsResult,
  ] = await Promise.all([
    supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("id", approval.project_id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("agent_runs")
      .select(AGENT_RUN_COLUMNS)
      .eq("id", approval.agent_run_id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("agent_tool_logs")
      .select(TOOL_LOG_COLUMNS)
      .eq("agent_run_id", approval.agent_run_id)
      .eq("user_id", user.id)
      .order("step_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("contract_documents")
      .select("id")
      .eq("project_id", approval.project_id)
      .eq("user_id", user.id)
      .eq("status", "ACTIVE_BASELINE")
      .order("locked_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("project_id", approval.project_id)
      .eq("user_id", user.id)
      .order("version", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (projectResult.error || !projectResult.data) {
    notFound();
  }

  let contractClauses: ContractClause[] = [];
  const activeDocId = (activeDocResult.data as { id: string } | null)?.id;
  if (activeDocId) {
    const { data: clausesData } = await supabase
      .from("contract_clauses")
      .select(CONTRACT_CLAUSE_COLUMNS)
      .eq("contract_id", activeDocId)
      .eq("project_id", approval.project_id)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    contractClauses = (clausesData ?? []) as ContractClause[];
  }

  const versionHistory = collectVersionLineage(
    approval.id,
    (projectApprovalsResult.data ?? []) as ApprovalRequest[],
  );

  return (
    <HitlReviewPanel
      initialApproval={approval}
      project={projectResult.data as Project}
      agentRun={(agentRunResult.data as AgentRun | null) ?? null}
      toolLogs={(toolLogsResult.data ?? []) as AgentToolLog[]}
      contractClauses={contractClauses}
      versionHistory={versionHistory}
    />
  );
}
