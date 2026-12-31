import { NextResponse } from "next/server";

import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type {
  AgentRun,
  AgentToolLog,
  ApprovalRequest,
  ContractClause,
  Project,
} from "@/types/database";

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

function collectVersionLineage(
  targetId: string,
  projectApprovals: ReadonlyArray<ApprovalRequest>,
): ApprovalRequest[] {
  const byId = new Map<string, ApprovalRequest>();
  const childrenByParent = new Map<string, ApprovalRequest[]>();

  for (const row of projectApprovals) {
    byId.set(row.id, row);
    if (row.parent_approval_id) {
      const list = childrenByParent.get(row.parent_approval_id) ?? [];
      list.push(row);
      childrenByParent.set(row.parent_approval_id, list);
    }
  }

  const target = byId.get(targetId);
  if (!target) {
    return [];
  }

  // Telusuri ke atas menuju root ancestor dengan guard siklus.
  const seenUp = new Set<string>([target.id]);
  let root = target;
  while (root.parent_approval_id) {
    const parent = byId.get(root.parent_approval_id);
    if (!parent || seenUp.has(parent.id)) {
      break;
    }
    seenUp.add(parent.id);
    root = parent;
  }

  // Telusuri ke bawah (BFS) dari root untuk seluruh keturunan lineage.
  const collected: ApprovalRequest[] = [];
  const visited = new Set<string>([root.id]);
  const queue: ApprovalRequest[] = [root];

  while (queue.length > 0) {
    const current = queue.shift()!;
    collected.push(current);
    const children = childrenByParent.get(current.id) ?? [];
    for (const child of children) {
      if (!visited.has(child.id)) {
        visited.add(child.id);
        queue.push(child);
      }
    }
  }

  collected.sort((a, b) => {
    if (a.version !== b.version) {
      return a.version - b.version;
    }
    return a.created_at.localeCompare(b.created_at);
  });

  return collected;
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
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
    const { data: approvalData, error: approvalError } = await supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("id", approvalId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (approvalError) {
      throw new Error(
        `Gagal memuat detail approval_requests: ${approvalError.message}`,
      );
    }

    if (!approvalData) {
      return NextResponse.json(
        { error: "Permintaan persetujuan tidak ditemukan." },
        { status: 404 },
      );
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

    if (projectResult.error) {
      throw new Error(`Gagal memuat proyek: ${projectResult.error.message}`);
    }
    if (agentRunResult.error) {
      throw new Error(
        `Gagal memuat agent_runs: ${agentRunResult.error.message}`,
      );
    }
    if (toolLogsResult.error) {
      throw new Error(
        `Gagal memuat agent_tool_logs: ${toolLogsResult.error.message}`,
      );
    }
    if (activeDocResult.error) {
      throw new Error(
        `Gagal memuat baseline kontrak: ${activeDocResult.error.message}`,
      );
    }
    if (projectApprovalsResult.error) {
      throw new Error(
        `Gagal memuat riwayat versi approval: ${projectApprovalsResult.error.message}`,
      );
    }

    let contractClauses: ContractClause[] = [];
    const activeDocId = (activeDocResult.data as { id: string } | null)?.id;
    if (activeDocId) {
      const { data: clausesData, error: clausesError } = await supabase
        .from("contract_clauses")
        .select(CONTRACT_CLAUSE_COLUMNS)
        .eq("contract_id", activeDocId)
        .eq("project_id", approval.project_id)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (clausesError) {
        throw new Error(
          `Gagal memuat klausul kontrak: ${clausesError.message}`,
        );
      }
      contractClauses = (clausesData ?? []) as ContractClause[];
    }

    const versionHistory = collectVersionLineage(
      approval.id,
      (projectApprovalsResult.data ?? []) as ApprovalRequest[],
    );

    return NextResponse.json({
      approval,
      project: (projectResult.data as Project | null) ?? null,
      agent_run: (agentRunResult.data as AgentRun | null) ?? null,
      tool_logs: (toolLogsResult.data ?? []) as AgentToolLog[],
      contract_clauses: contractClauses,
      version_history: versionHistory,
    });
  } catch (error) {
    console.error("GET /api/approvals/[id] error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat detail persetujuan." },
      { status: 500 },
    );
  }
}
