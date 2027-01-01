import type { Metadata } from "next";
import { connection } from "next/server";

import type {
  ApprovalActionFilterValue,
  ApprovalCounts,
  ApprovalListItem,
  ApprovalProjectSummary,
  ApprovalStatusTabValue,
} from "@/components/approvals/approval-meta";
import { ApprovalQueueClient } from "@/components/approvals/approval-queue-client";
import { PAGE_METADATA } from "@/lib/copy/labels";
import {
  ApprovalActionTypeFilterSchema,
  ApprovalStatusFilterSchema,
} from "@/lib/schemas/approval";
import { createClient } from "@/lib/supabase/server";
import type { ApprovalRequest } from "@/types/database";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.approvals.title,
  description: PAGE_METADATA.approvals.description,
};

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

const PROJECT_SUMMARY_COLUMNS =
  "id, name, client_name, client_email, deadline_date, status";

type PageProps = {
  searchParams: Promise<{
    status?: string | string[];
    action_type?: string | string[];
  }>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ApprovalsPage({ searchParams }: PageProps) {
  await connection();
  const resolvedParams = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let approvals: ApprovalListItem[] = [];
  const counts: ApprovalCounts = {
    total: 0,
    pending_approval: 0,
    approved: 0,
    revised: 0,
    rejected: 0,
  };

  if (user) {
    const { data: approvalRows } = await supabase
      .from("approval_requests")
      .select(APPROVAL_COLUMNS)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    const rows = (approvalRows ?? []) as ApprovalRequest[];
    const uniqueProjectIds = Array.from(
      new Set(rows.map((row) => row.project_id)),
    );

    const projectMap = new Map<string, ApprovalProjectSummary>();
    if (uniqueProjectIds.length > 0) {
      const { data: projectsData } = await supabase
        .from("projects")
        .select(PROJECT_SUMMARY_COLUMNS)
        .eq("user_id", user.id)
        .in("id", uniqueProjectIds);

      for (const project of (projectsData ?? []) as ApprovalProjectSummary[]) {
        projectMap.set(project.id, project);
      }
    }

    approvals = rows.map((row) => ({
      ...row,
      project: projectMap.get(row.project_id) ?? null,
    }));

    for (const row of rows) {
      counts.total += 1;
      if (row.status === "PENDING_APPROVAL") counts.pending_approval += 1;
      else if (row.status === "APPROVED") counts.approved += 1;
      else if (row.status === "REVISED") counts.revised += 1;
      else if (row.status === "REJECTED") counts.rejected += 1;
    }
  }

  const rawStatus = firstParam(resolvedParams.status)?.trim();
  const parsedStatus = ApprovalStatusFilterSchema.safeParse(rawStatus);
  const initialStatusFilter: ApprovalStatusTabValue =
    rawStatus === "ALL"
      ? "ALL"
      : parsedStatus.success
        ? parsedStatus.data
        : counts.pending_approval > 0
          ? "PENDING_APPROVAL"
          : "ALL";

  const rawAction = firstParam(resolvedParams.action_type)?.trim();
  const parsedAction = ApprovalActionTypeFilterSchema.safeParse(rawAction);
  const initialActionFilter: ApprovalActionFilterValue = parsedAction.success
    ? parsedAction.data
    : "ALL";

  return (
    <ApprovalQueueClient
      initialApprovals={approvals}
      initialCounts={counts}
      initialStatusFilter={initialStatusFilter}
      initialActionFilter={initialActionFilter}
    />
  );
}
