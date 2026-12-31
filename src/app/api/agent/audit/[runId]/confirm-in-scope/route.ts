import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import {
  AuditItemSchema,
  requiresHumanApprovalForItems,
} from "@/lib/schemas/audit";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type { AgentRun, AgentRunStatus, Json } from "@/types/database";

const AGENT_RUN_COLUMNS =
  "id, project_id, user_id, client_request_id, agent_type, goal, plan_json, status, result_summary_json, error_message, started_at, completed_at, created_at";

const BLOCKED_STATUSES = new Set<AgentRunStatus>([
  "COMPLETED",
  "PAUSED_FOR_HUMAN",
  "REJECTED",
  "FAILED",
  "APPROVED_EXECUTING",
  "REVISED",
  "PARTIAL_FAILED",
]);

type RouteContext = {
  params: Promise<{ runId: string }>;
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

    const { runId } = await context.params;
    const idValidation = uuidSchema.safeParse(runId);
    if (!idValidation.success) {
      return NextResponse.json(
        { error: "Format ID agent run tidak valid." },
        { status: 400 },
      );
    }

    const { data: runData, error: runError } = await supabase
      .from("agent_runs")
      .select(AGENT_RUN_COLUMNS)
      .eq("id", idValidation.data)
      .eq("user_id", user.id)
      .maybeSingle();

    if (runError) {
      throw new Error(`Gagal memuat agent_runs: ${runError.message}`);
    }

    if (!runData) {
      return NextResponse.json(
        { error: "Riwayat audit tidak ditemukan." },
        { status: 404 },
      );
    }

    const run = runData as AgentRun;

    if (BLOCKED_STATUSES.has(run.status)) {
      return NextResponse.json(
        {
          error: `Audit dengan status "${run.status}" tidak dapat dikonfirmasi sebagai in-scope.`,
          code: "INVALID_RUN_STATUS",
          current_status: run.status,
        },
        { status: 409 },
      );
    }

    const summaryObj =
      run.result_summary_json &&
      typeof run.result_summary_json === "object" &&
      !Array.isArray(run.result_summary_json)
        ? (run.result_summary_json as Record<string, Json | undefined>)
        : null;

    const rawItems = Array.isArray(summaryObj?.items) ? summaryObj.items : [];
    const parsedItems = AuditItemSchema.array().safeParse(rawItems);

    if (!parsedItems.success || parsedItems.data.length === 0) {
      return NextResponse.json(
        {
          error: "Hasil audit tidak memiliki daftar item yang valid untuk dikonfirmasi.",
          code: "MISSING_AUDIT_ITEMS",
        },
        { status: 409 },
      );
    }

    const items = parsedItems.data;
    if (requiresHumanApprovalForItems(items)) {
      return NextResponse.json(
        {
          error:
            "Audit ini masih memuat item OUT_OF_SCOPE, NEEDS_HUMAN_CLARIFICATION, atau klausul belum terverifikasi sehingga wajib melalui HITL Approval Gate.",
          code: "CONTAINS_OUT_OF_SCOPE_ITEMS",
        },
        { status: 409 },
      );
    }

    const revisionsAdded = items.filter(
      (item) => item.classification === "REVISION_WITHIN_QUOTA",
    ).length;

    const completedAt = new Date().toISOString();
    const initialUpdatedSummary: Record<string, Json | undefined> = {
      ...(summaryObj ?? {}),
      client_request_status: "IN_SCOPE_CONFIRMED",
    };

    // Transisi atomik bersyarat pada agent_runs TERLEBIH DAHULU untuk mengunci run
    // sehingga klik ganda tidak pernah menaikkan revisions_used dua kali.
    const { data: lockedRun, error: lockRunError } = await supabase
      .from("agent_runs")
      .update({
        status: "COMPLETED",
        completed_at: completedAt,
        result_summary_json: initialUpdatedSummary,
      })
      .eq("id", run.id)
      .eq("user_id", user.id)
      .eq("status", run.status)
      .select(AGENT_RUN_COLUMNS)
      .maybeSingle();

    if (lockRunError) {
      throw new Error(
        `Gagal menyelesaikan agent_runs: ${lockRunError.message}`,
      );
    }

    if (!lockedRun) {
      return NextResponse.json(
        {
          error: "Status audit telah berubah oleh permintaan lain.",
          code: "CONFLICT_CONCURRENT_UPDATE",
        },
        { status: 409 },
      );
    }

    let updatedContract: {
      id: string;
      revision_limit: number | null;
      revisions_used: number;
    } | null = null;
    let updatedRun = lockedRun;

    if (revisionsAdded > 0) {
      const { data: activeDoc, error: docError } = await supabase
        .from("contract_documents")
        .select("id, revision_limit, revisions_used")
        .eq("project_id", run.project_id)
        .eq("user_id", user.id)
        .eq("status", "ACTIVE_BASELINE")
        .order("locked_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (docError) {
        throw new Error(
          `Gagal membaca baseline kontrak aktif: ${docError.message}`,
        );
      }

      if (activeDoc) {
        const currentUsed = (activeDoc as { revisions_used: number }).revisions_used;
        const newUsed = currentUsed + revisionsAdded;

        const { data: contractUpdate, error: contractUpdateError } =
          await supabase
            .from("contract_documents")
            .update({ revisions_used: newUsed })
            .eq("id", (activeDoc as { id: string }).id)
            .eq("user_id", user.id)
            .select("id, revision_limit, revisions_used")
            .single();

        if (contractUpdateError) {
          throw new Error(
            `Gagal memperbarui kuota revisi kontrak: ${contractUpdateError.message}`,
          );
        }

        updatedContract = contractUpdate as {
          id: string;
          revision_limit: number | null;
          revisions_used: number;
        };

        const refreshedSummary: Record<string, Json | undefined> = {
          ...initialUpdatedSummary,
          revision_info: {
            revision_limit: updatedContract.revision_limit,
            revisions_used: updatedContract.revisions_used,
            revisions_remaining:
              updatedContract.revision_limit === null
                ? null
                : Math.max(
                    0,
                    updatedContract.revision_limit -
                      updatedContract.revisions_used,
                  ),
          },
        };

        const { data: refreshedRun, error: refreshSummaryError } = await supabase
          .from("agent_runs")
          .update({ result_summary_json: refreshedSummary })
          .eq("id", run.id)
          .eq("user_id", user.id)
          .select(AGENT_RUN_COLUMNS)
          .single();

        if (refreshSummaryError) {
          throw new Error(
            `Gagal memperbarui revision_info pada agent_runs: ${refreshSummaryError.message}`,
          );
        }

        updatedRun = refreshedRun;
      }
    }

    if (run.client_request_id) {
      const { error: reqUpdateError } = await supabase
        .from("client_requests")
        .update({ status: "IN_SCOPE_CONFIRMED" })
        .eq("id", run.client_request_id)
        .eq("user_id", user.id);

      if (reqUpdateError) {
        throw new Error(
          `Gagal memperbarui status client_requests: ${reqUpdateError.message}`,
        );
      }
    }

    await logAuditEvent({
      userId: user.id,
      projectId: run.project_id,
      actorType: "HUMAN_USER",
      actionCode: "IN_SCOPE_AUDIT_CONFIRMED",
      summary:
        revisionsAdded > 0
          ? `Pengguna mengonfirmasi hasil audit dalam ruang lingkup dan menambah pemakaian revisi (+${revisionsAdded}).`
          : "Pengguna mengonfirmasi hasil audit dalam ruang lingkup (tanpa penambahan revisi/biaya).",
      metadata: {
        agent_run_id: run.id,
        client_request_id: run.client_request_id,
        item_count: items.length,
        revisions_added: revisionsAdded,
        revisions_used_after: updatedContract?.revisions_used ?? null,
      },
      supabase,
    });

    return NextResponse.json({
      agent_run: updatedRun,
      client_request_status: "IN_SCOPE_CONFIRMED",
      revisions_added: revisionsAdded,
      contract: updatedContract,
    });
  } catch (error) {
    console.error("POST /api/agent/audit/[runId]/confirm-in-scope error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengonfirmasi audit in-scope." },
      { status: 500 },
    );
  }
}
