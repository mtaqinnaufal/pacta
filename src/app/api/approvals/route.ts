import { NextResponse } from "next/server";

import { ApprovalListQuerySchema } from "@/lib/schemas/approval";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalRequest, ApprovalRequestStatus, Project } from "@/types/database";

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

const PROJECT_SUMMARY_COLUMNS =
  "id, name, client_name, client_email, deadline_date, status";

type ProjectSummary = Pick<
  Project,
  "id" | "name" | "client_name" | "client_email" | "deadline_date" | "status"
>;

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

    const { searchParams } = new URL(request.url);
    const rawQuery = {
      status: searchParams.get("status")?.trim() || undefined,
      action_type: searchParams.get("action_type")?.trim() || undefined,
      project_id: searchParams.get("project_id")?.trim() || undefined,
    };

    const parsedQuery = ApprovalListQuerySchema.safeParse(rawQuery);
    if (!parsedQuery.success) {
      return NextResponse.json(
        {
          error:
            parsedQuery.error.issues[0]?.message ??
            "Parameter filter persetujuan tidak valid.",
          issues: parsedQuery.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const { status, action_type: actionType, project_id: projectId } =
      parsedQuery.data;

    let listQuery = supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (status) {
      listQuery = listQuery.eq("status", status);
    }
    if (actionType) {
      listQuery = listQuery.eq("action_type", actionType);
    }
    if (projectId) {
      listQuery = listQuery.eq("project_id", projectId);
    }

    const [listResult, countsResult] = await Promise.all([
      listQuery,
      supabase
        .from("approval_requests")
        .select("status")
        .eq("user_id", user.id),
    ]);

    if (listResult.error) {
      throw new Error(
        `Gagal memuat daftar approval_requests: ${listResult.error.message}`,
      );
    }
    if (countsResult.error) {
      throw new Error(
        `Gagal menghitung ringkasan approval_requests: ${countsResult.error.message}`,
      );
    }

    const rows = (listResult.data ?? []) as ApprovalRequest[];
    const uniqueProjectIds = Array.from(
      new Set(rows.map((row) => row.project_id)),
    );

    const projectMap = new Map<string, ProjectSummary>();
    if (uniqueProjectIds.length > 0) {
      const { data: projectsData, error: projectsError } = await supabase
        .from("projects")
        .select(PROJECT_SUMMARY_COLUMNS)
        .eq("user_id", user.id)
        .in("id", uniqueProjectIds);

      if (projectsError) {
        throw new Error(
          `Gagal memuat ringkasan proyek: ${projectsError.message}`,
        );
      }

      for (const proj of (projectsData ?? []) as ProjectSummary[]) {
        projectMap.set(proj.id, proj);
      }
    }

    const approvals = rows.map((row) => ({
      ...row,
      project: projectMap.get(row.project_id) ?? null,
    }));

    const counts = {
      total: 0,
      pending_approval: 0,
      approved: 0,
      revised: 0,
      rejected: 0,
    };

    for (const item of (countsResult.data ?? []) as Array<{
      status: ApprovalRequestStatus;
    }>) {
      counts.total += 1;
      if (item.status === "PENDING_APPROVAL") counts.pending_approval += 1;
      else if (item.status === "APPROVED") counts.approved += 1;
      else if (item.status === "REVISED") counts.revised += 1;
      else if (item.status === "REJECTED") counts.rejected += 1;
    }

    return NextResponse.json({
      approvals,
      counts,
    });
  } catch (error) {
    console.error("GET /api/approvals error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat daftar persetujuan HITL." },
      { status: 500 },
    );
  }
}
