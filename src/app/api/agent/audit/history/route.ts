import { NextResponse } from "next/server";

import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type {
  AgentRun,
  AgentToolLog,
  ApprovalRequest,
  ClientRequest,
} from "@/types/database";

const AGENT_RUN_COLUMNS =
  "id, project_id, user_id, client_request_id, agent_type, goal, plan_json, status, result_summary_json, error_message, started_at, completed_at, created_at";

const CLIENT_REQUEST_COLUMNS =
  "id, project_id, user_id, source, raw_message, additional_context, status, created_at";

const AGENT_TOOL_LOG_COLUMNS =
  "id, agent_run_id, project_id, user_id, step_order, tool_name, args_json, result_json, duration_ms, status, error_message, created_at";

const APPROVAL_REQUEST_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

export async function GET(request: Request) {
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

    const url = new URL(request.url);
    const rawProjectId = url.searchParams.get("projectId") ?? "";
    const parsedProjectId = uuidSchema.safeParse(rawProjectId);

    if (!parsedProjectId.success) {
      return NextResponse.json(
        { error: "Query parameter projectId tidak valid atau tidak ditemukan." },
        { status: 400 },
      );
    }

    const projectId = parsedProjectId.data;

    // Verifikasi kepemilikan proyek.
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (projectError) {
      throw new Error(`Gagal memverifikasi proyek: ${projectError.message}`);
    }

    if (!project) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    const [runsResult, requestsResult, toolLogsResult, approvalsResult] =
      await Promise.all([
        supabase
          .from("agent_runs")
          .select(AGENT_RUN_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("client_requests")
          .select(CLIENT_REQUEST_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("agent_tool_logs")
          .select(AGENT_TOOL_LOG_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("step_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("approval_requests")
          .select(APPROVAL_REQUEST_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

    if (runsResult.error) {
      throw new Error(`Gagal memuat agent_runs: ${runsResult.error.message}`);
    }
    if (requestsResult.error) {
      throw new Error(
        `Gagal memuat client_requests: ${requestsResult.error.message}`,
      );
    }
    if (toolLogsResult.error) {
      throw new Error(
        `Gagal memuat agent_tool_logs: ${toolLogsResult.error.message}`,
      );
    }
    if (approvalsResult.error) {
      throw new Error(
        `Gagal memuat approval_requests: ${approvalsResult.error.message}`,
      );
    }

    const runs = (runsResult.data ?? []) as AgentRun[];
    const clientRequests = (requestsResult.data ?? []) as ClientRequest[];
    const toolLogs = (toolLogsResult.data ?? []) as AgentToolLog[];
    const approvals = (approvalsResult.data ?? []) as ApprovalRequest[];

    const clientRequestById = new Map<string, ClientRequest>();
    for (const req of clientRequests) {
      clientRequestById.set(req.id, req);
    }

    const toolLogsByRunId = new Map<string, AgentToolLog[]>();
    for (const log of toolLogs) {
      const list = toolLogsByRunId.get(log.agent_run_id) ?? [];
      list.push(log);
      toolLogsByRunId.set(log.agent_run_id, list);
    }

    const approvalsByRunId = new Map<string, ApprovalRequest[]>();
    for (const approval of approvals) {
      const list = approvalsByRunId.get(approval.agent_run_id) ?? [];
      list.push(approval);
      approvalsByRunId.set(approval.agent_run_id, list);
    }

    const enrichedRuns = runs.map((run) => ({
      ...run,
      client_request: run.client_request_id
        ? (clientRequestById.get(run.client_request_id) ?? null)
        : null,
      tool_logs: toolLogsByRunId.get(run.id) ?? [],
      approval_requests: approvalsByRunId.get(run.id) ?? [],
    }));

    const pendingClientRequests = clientRequests.filter(
      (req) => req.status === "NEW",
    );

    return NextResponse.json({
      project_id: projectId,
      runs: enrichedRuns,
      pending_client_requests: pendingClientRequests,
    });
  } catch (error) {
    console.error("GET /api/agent/audit/history error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat riwayat audit proyek." },
      { status: 500 },
    );
  }
}
