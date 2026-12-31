import { NextResponse } from "next/server";

import {
  replanApprovalFromFeedback,
  RevisionReplanError,
} from "@/lib/ai/revision-replanner";
import { logAuditEvent } from "@/lib/audit";
import { formatRupiah } from "@/lib/format";
import { RejectFeedbackSchema, toJsonValue } from "@/lib/schemas/approval";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type {
  AgentRun,
  ApprovalRequest,
  ContractClause,
  Project,
} from "@/types/database";

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

const PROJECT_COLUMNS =
  "id, name, client_name, client_email, deadline_date";

const AGENT_RUN_COLUMNS =
  "id, project_id, user_id, client_request_id, agent_type, goal, plan_json, status, result_summary_json, error_message, started_at, completed_at, created_at";

const CONTRACT_CLAUSE_COLUMNS =
  "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at";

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

    const parsedFeedback = RejectFeedbackSchema.safeParse(rawBody);
    if (!parsedFeedback.success) {
      return NextResponse.json(
        {
          error:
            parsedFeedback.error.issues[0]?.message ??
            "Umpan balik revisi tidak valid.",
          issues: parsedFeedback.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const approvalId = idValidation.data;
    const { human_feedback: humanFeedback } = parsedFeedback.data;

    const { data: oldApprovalData, error: fetchApprovalError } = await supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("id", approvalId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchApprovalError) {
      throw new Error(
        `Gagal membaca approval_requests: ${fetchApprovalError.message}`,
      );
    }

    if (!oldApprovalData) {
      return NextResponse.json(
        { error: "Permintaan persetujuan tidak ditemukan." },
        { status: 404 },
      );
    }

    const oldApproval = oldApprovalData as ApprovalRequest;
    if (oldApproval.status !== "PENDING_APPROVAL") {
      return NextResponse.json(
        {
          error: `Permintaan persetujuan berstatus "${oldApproval.status}" tidak dapat direvisi.`,
          code: "INVALID_APPROVAL_STATUS",
          current_status: oldApproval.status,
        },
        { status: 409 },
      );
    }

    const [projectResult, oldRunResult, activeDocResult] = await Promise.all([
      supabase
        .from("projects")
        .select(PROJECT_COLUMNS)
        .eq("id", oldApproval.project_id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("agent_runs")
        .select("id, client_request_id, status")
        .eq("id", oldApproval.agent_run_id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("contract_documents")
        .select("id")
        .eq("project_id", oldApproval.project_id)
        .eq("user_id", user.id)
        .eq("status", "ACTIVE_BASELINE")
        .order("locked_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (projectResult.error) {
      throw new Error(`Gagal membaca proyek: ${projectResult.error.message}`);
    }
    if (oldRunResult.error) {
      throw new Error(
        `Gagal membaca agent_runs lama: ${oldRunResult.error.message}`,
      );
    }
    if (activeDocResult.error) {
      throw new Error(
        `Gagal membaca baseline kontrak aktif: ${activeDocResult.error.message}`,
      );
    }

    if (!projectResult.data) {
      return NextResponse.json(
        { error: "Proyek terkait persetujuan tidak ditemukan." },
        { status: 404 },
      );
    }

    const project = projectResult.data as Pick<
      Project,
      "id" | "name" | "client_name" | "client_email" | "deadline_date"
    >;
    const oldRun = oldRunResult.data as {
      id: string;
      client_request_id: string | null;
      status: string;
    } | null;

    let contractClauses: ContractClause[] = [];
    const activeDocId = (activeDocResult.data as { id: string } | null)?.id;
    if (activeDocId) {
      const { data: clausesData, error: clausesError } = await supabase
        .from("contract_clauses")
        .select(CONTRACT_CLAUSE_COLUMNS)
        .eq("contract_id", activeDocId)
        .eq("project_id", oldApproval.project_id)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (clausesError) {
        throw new Error(
          `Gagal membaca klausul kontrak: ${clausesError.message}`,
        );
      }
      contractClauses = (clausesData ?? []) as ContractClause[];
    }

    const decidedAt = new Date().toISOString();

    // Transisi atomik bersyarat pada approval lama: PENDING_APPROVAL -> REVISED.
    const { data: revisedOldApprovalData, error: lockError } = await supabase
      .from("approval_requests")
      .update({
        status: "REVISED",
        human_feedback: humanFeedback,
        decided_at: decidedAt,
      })
      .eq("id", oldApproval.id)
      .eq("user_id", user.id)
      .eq("status", "PENDING_APPROVAL")
      .select(APPROVAL_COLUMNS)
      .maybeSingle();

    if (lockError) {
      throw new Error(
        `Gagal mengubah status approval lama ke REVISED: ${lockError.message}`,
      );
    }

    if (!revisedOldApprovalData) {
      return NextResponse.json(
        {
          error:
            "Permintaan persetujuan sudah diproses oleh permintaan lain (konflik idempotensi).",
          code: "CONFLICT_ALREADY_DECIDED",
        },
        { status: 409 },
      );
    }

    const rollbackOldState = async () => {
      const [approvalRollback, runRollback] = await Promise.all([
        supabase
          .from("approval_requests")
          .update({
            status: "PENDING_APPROVAL",
            decided_at: null,
            human_feedback: null,
          })
          .eq("id", oldApproval.id)
          .eq("user_id", user.id),
        supabase
          .from("agent_runs")
          .update({
            status: "PAUSED_FOR_HUMAN",
            completed_at: null,
          })
          .eq("id", oldApproval.agent_run_id)
          .eq("user_id", user.id),
      ]);

      if (approvalRollback.error) {
        console.error(
          "Gagal rollback approval_requests ke PENDING_APPROVAL:",
          approvalRollback.error.message,
        );
      }
      if (runRollback.error) {
        console.error(
          "Gagal rollback agent_runs ke PAUSED_FOR_HUMAN:",
          runRollback.error.message,
        );
      }
    };

    const { error: oldRunUpdateError } = await supabase
      .from("agent_runs")
      .update({
        status: "REVISED",
        completed_at: decidedAt,
      })
      .eq("id", oldApproval.agent_run_id)
      .eq("user_id", user.id);

    if (oldRunUpdateError) {
      await rollbackOldState();
      throw new Error(
        `Gagal memperbarui status agent_runs lama ke REVISED: ${oldRunUpdateError.message}`,
      );
    }

    const { data: replanRunData, error: createRunError } = await supabase
      .from("agent_runs")
      .insert({
        project_id: oldApproval.project_id,
        user_id: user.id,
        client_request_id: oldRun?.client_request_id ?? null,
        agent_type: "REVISION_REPLAN",
        goal: `Merevisi usulan ${oldApproval.action_type} versi ${oldApproval.version} berdasarkan umpan balik manusia.`,
        plan_json: [
          {
            step_order: 1,
            title: "Tinjau usulan sebelumnya & umpan balik manusia",
            status: "COMPLETED",
          },
          {
            step_order: 2,
            title: "Susun ulang line items, diskon, & 3 nada Bahasa Indonesia",
            status: "RUNNING",
          },
          {
            step_order: 3,
            title: "Hitung ulang total deterministik & kembali ke antrean HITL",
            status: "PENDING",
          },
        ],
        status: "EXECUTING_TOOLS",
        started_at: new Date().toISOString(),
      })
      .select(AGENT_RUN_COLUMNS)
      .single();

    if (createRunError || !replanRunData) {
      await rollbackOldState();
      throw new Error(
        `Gagal membuat agent_runs REVISION_REPLAN: ${createRunError?.message ?? "data kosong"}`,
      );
    }

    const replanRun = replanRunData as AgentRun;

    const markReplanFailed = async (errorMessage: string) => {
      const { error } = await supabase
        .from("agent_runs")
        .update({
          status: "FAILED",
          error_message: errorMessage,
          completed_at: new Date().toISOString(),
        })
        .eq("id", replanRun.id)
        .eq("user_id", user.id);

      if (error) {
        console.error(
          "Gagal menandai agent_runs replan FAILED:",
          error.message,
        );
      }
    };

    try {
      const replanResult = await replanApprovalFromFeedback({
        approval: oldApproval,
        project,
        contractClauses,
        humanFeedback,
      });

      const nextVersion = oldApproval.version + 1;
      const { data: newApprovalData, error: insertApprovalError } =
        await supabase
          .from("approval_requests")
          .insert({
            agent_run_id: replanRun.id,
            project_id: oldApproval.project_id,
            user_id: user.id,
            action_type: oldApproval.action_type,
            risk_level: oldApproval.risk_level,
            status: "PENDING_APPROVAL",
            version: nextVersion,
            parent_approval_id: oldApproval.id,
            proposed_payload_json: replanResult.proposedPayload,
            final_payload_json: null,
            tone_drafts_json: toJsonValue(replanResult.toneDrafts),
            selected_tone: null,
            human_feedback: null,
            total_amount_idr: replanResult.totalAmountIdr,
            execution_status_json: {},
            decided_at: null,
          })
          .select(APPROVAL_COLUMNS)
          .single();

      if (insertApprovalError || !newApprovalData) {
        throw new Error(
          `Gagal menyimpan approval_requests versi ${nextVersion}: ${insertApprovalError?.message ?? "data kosong"}`,
        );
      }

      const newApproval = newApprovalData as ApprovalRequest;

      const updatedPlan = [
        {
          step_order: 1,
          title: "Tinjau usulan sebelumnya & umpan balik manusia",
          status: "COMPLETED",
        },
        {
          step_order: 2,
          title: "Susun ulang line items, diskon, & 3 nada Bahasa Indonesia",
          status: "COMPLETED",
          detail: `Model: ${replanResult.modelUsed}`,
        },
        {
          step_order: 3,
          title: "Hitung ulang total deterministik & kembali ke antrean HITL",
          status: "PAUSED",
          detail: `Versi ${nextVersion} menunggu persetujuan manusia.`,
        },
      ];

      const { data: pausedRunData, error: updateReplanRunError } =
        await supabase
          .from("agent_runs")
          .update({
            status: "PAUSED_FOR_HUMAN",
            plan_json: updatedPlan,
            result_summary_json: {
              approval_request_id: newApproval.id,
              approval_status: "PENDING_APPROVAL",
              parent_approval_id: oldApproval.id,
              version: nextVersion,
              revision_summary: replanResult.revisionSummary,
              total_amount_idr: replanResult.totalAmountIdr,
              model_used: replanResult.modelUsed,
              human_feedback: humanFeedback,
            },
            error_message: null,
          })
          .eq("id", replanRun.id)
          .eq("user_id", user.id)
          .select(AGENT_RUN_COLUMNS)
          .single();

      if (updateReplanRunError) {
        console.error(
          "Gagal memperbarui status agent_runs replan ke PAUSED_FOR_HUMAN:",
          updateReplanRunError.message,
        );
      }

      await Promise.all([
        logAuditEvent({
          userId: user.id,
          projectId: oldApproval.project_id,
          actorType: "HUMAN_USER",
          actionCode: "HITL_REJECTED_WITH_FEEDBACK",
          summary: `Pengguna meminta revisi atas ${oldApproval.action_type} v${oldApproval.version}: "${humanFeedback.slice(0, 120)}${humanFeedback.length > 120 ? "..." : ""}"`,
          metadata: {
            approval_request_id: oldApproval.id,
            agent_run_id: oldApproval.agent_run_id,
            version: oldApproval.version,
            human_feedback: humanFeedback,
            previous_total_idr: oldApproval.total_amount_idr,
          },
          supabase,
        }),
        logAuditEvent({
          userId: user.id,
          projectId: oldApproval.project_id,
          actorType: "AI_AGENT",
          actionCode: "APPROVAL_REVISED_CREATED",
          summary: `Agen menyusun ulang usulan ${oldApproval.action_type} menjadi v${nextVersion} (${formatRupiah(replanResult.totalAmountIdr)}) dan menjeda kembali di HITL Approval Gate.`,
          metadata: {
            previous_approval_id: oldApproval.id,
            new_approval_id: newApproval.id,
            replan_agent_run_id: replanRun.id,
            version: nextVersion,
            previous_total_idr: oldApproval.total_amount_idr,
            revised_total_idr: replanResult.totalAmountIdr,
            model_used: replanResult.modelUsed,
            revision_summary: replanResult.revisionSummary,
          },
          supabase,
        }),
      ]);

      return NextResponse.json(
        {
          previous_approval: revisedOldApprovalData as ApprovalRequest,
          new_approval: newApproval,
          agent_run: (pausedRunData as AgentRun | null) ?? replanRun,
          revision_summary: replanResult.revisionSummary,
        },
        { status: 201 },
      );
    } catch (replanError) {
      const errorMessage =
        replanError instanceof Error
          ? replanError.message
          : "Gagal menyusun ulang revisi persetujuan.";

      await markReplanFailed(errorMessage);
      await rollbackOldState();

      if (replanError instanceof RevisionReplanError) {
        return NextResponse.json(
          {
            error: replanError.message,
            code: replanError.code,
            retryable: replanError.retryable,
          },
          { status: replanError.status },
        );
      }

      console.error("POST /api/approvals/[id]/reject replan error:", replanError);
      return NextResponse.json(
        {
          error:
            "Gagal menyusun ulang revisi persetujuan. Usulan sebelumnya tetap aman menunggu persetujuan Anda.",
        },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("POST /api/approvals/[id]/reject error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses permintaan revisi." },
      { status: 500 },
    );
  }
}
