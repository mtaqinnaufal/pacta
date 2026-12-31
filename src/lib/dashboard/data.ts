import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getTodayWibDateString } from "@/lib/ai/overdue-recovery-agent";
import type {
  ContractDocumentStatus,
  Json,
  LineItem,
  ProjectStatus,
} from "@/types/database";

export interface DashboardChartItem {
  project_id: string;
  project_name: string;
  short_name: string;
  base_value_idr: number;
  change_order_value_idr: number;
  pending_addendum_value_idr: number;
}

export interface DashboardProjectItem {
  id: string;
  name: string;
  client_name: string;
  base_value_idr: number;
  change_order_value_idr: number;
  pending_addendum_value_idr: number;
  revisions_used: number;
  revision_limit: number | null;
  deadline_date: string | null;
  status: ProjectStatus;
  contract_status: ContractDocumentStatus | null;
}

export interface DashboardSummary {
  protected_revenue_idr: number;
  protected_revenue_breakdown: {
    change_orders_idr: number;
    paid_standalone_invoices_idr: number;
  };
  scope_creep_detected_count: number;
  pending_approvals_count: number;
  overdue_invoices: {
    count: number;
    total_amount_idr: number;
  };
  chart_data: DashboardChartItem[];
  projects: DashboardProjectItem[];
  today_wib: string;
}

interface RawProjectRow {
  id: string;
  name: string;
  client_name: string;
  base_value_idr: number;
  pending_addendum_value_idr: number;
  deadline_date: string | null;
  status: ProjectStatus;
  created_at: string;
}

interface RawContractRow {
  project_id: string;
  revision_limit: number | null;
  revisions_used: number;
  status: ContractDocumentStatus;
  created_at: string;
}

interface RawChangeOrderRow {
  id: string;
  project_id: string;
  approval_request_id: string | null;
  total_amount_idr: number;
  status: string;
  line_items_json: Json;
}

interface RawInvoiceRow {
  id: string;
  project_id: string;
  change_order_id: string | null;
  amount_idr: number;
  due_date: string | null;
  status: string;
}

interface RawAgentRunRow {
  id: string;
  result_summary_json: Json | null;
}

function toSafeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

export function buildShortProjectName(name: string): string {
  const trimmed = name.trim();
  const prefixes = [
    /^redesign website\s+/i,
    /^aplikasi mobile katalog\s+/i,
    /^aplikasi mobile\s+/i,
    /^branding\s*&\s*pitch deck\s+/i,
    /^pengembangan website\s+/i,
    /^pembuatan website\s+/i,
    /^website\s+/i,
  ];

  let shortened = trimmed;
  for (const pattern of prefixes) {
    const replaced = shortened.replace(pattern, "").trim();
    if (replaced !== shortened && replaced.length >= 4) {
      shortened = replaced;
      break;
    }
  }

  shortened = shortened.replace(/\s+lokal$/i, "").trim();
  if (shortened.length <= 18) {
    return shortened;
  }

  const words = shortened.split(/\s+/);
  let acc = "";
  for (const word of words) {
    const candidate = acc ? `${acc} ${word}` : word;
    if (candidate.length > 18) break;
    acc = candidate;
  }
  return acc || `${shortened.slice(0, 16)}…`;
}

function countOutOfScopeInAgentRun(resultSummary: Json | null): number {
  if (!resultSummary || typeof resultSummary !== "object" || Array.isArray(resultSummary)) {
    return 0;
  }
  const items = (resultSummary as { items?: unknown }).items;
  if (!Array.isArray(items)) return 0;

  let count = 0;
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const classification = (item as { classification?: unknown }).classification;
    if (typeof classification === "string" && classification.startsWith("OUT_OF_SCOPE_")) {
      count += 1;
    }
  }
  return count;
}

function countOutOfScopeInChangeOrder(lineItemsJson: Json): number {
  if (!Array.isArray(lineItemsJson)) return 0;
  let count = 0;
  for (const item of lineItemsJson as unknown as LineItem[]) {
    if (
      item &&
      typeof item === "object" &&
      typeof item.classification === "string" &&
      item.classification.startsWith("OUT_OF_SCOPE_")
    ) {
      count += 1;
    }
  }
  return count;
}

export async function getDashboardSummary(
  userId: string,
  supabase: SupabaseClient,
): Promise<DashboardSummary> {
  const todayWib = getTodayWibDateString();

  const [
    projectsRes,
    contractsRes,
    changeOrdersRes,
    invoicesRes,
    pendingCountRes,
    scopeRunsRes,
  ] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, name, client_name, base_value_idr, pending_addendum_value_idr, deadline_date, status, created_at",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("contract_documents")
      .select("project_id, revision_limit, revisions_used, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("change_orders")
      .select(
        "id, project_id, approval_request_id, total_amount_idr, status, line_items_json",
      )
      .eq("user_id", userId),
    supabase
      .from("invoices")
      .select("id, project_id, change_order_id, amount_idr, due_date, status")
      .eq("user_id", userId),
    supabase
      .from("approval_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "PENDING_APPROVAL"),
    supabase
      .from("agent_runs")
      .select("id, result_summary_json")
      .eq("user_id", userId)
      .eq("agent_type", "SCOPE_AUDIT"),
  ]);

  if (projectsRes.error) {
    throw new Error(`Gagal memuat proyek dashboard: ${projectsRes.error.message}`);
  }
  if (contractsRes.error) {
    throw new Error(`Gagal memuat kontrak dashboard: ${contractsRes.error.message}`);
  }
  if (changeOrdersRes.error) {
    throw new Error(
      `Gagal memuat change order dashboard: ${changeOrdersRes.error.message}`,
    );
  }
  if (invoicesRes.error) {
    throw new Error(`Gagal memuat invoice dashboard: ${invoicesRes.error.message}`);
  }
  if (pendingCountRes.error) {
    throw new Error(
      `Gagal memuat antrean HITL dashboard: ${pendingCountRes.error.message}`,
    );
  }
  if (scopeRunsRes.error) {
    throw new Error(
      `Gagal memuat riwayat audit dashboard: ${scopeRunsRes.error.message}`,
    );
  }

  const projects = (projectsRes.data ?? []) as RawProjectRow[];
  const contracts = (contractsRes.data ?? []) as RawContractRow[];
  const changeOrders = (changeOrdersRes.data ?? []) as RawChangeOrderRow[];
  const invoices = (invoicesRes.data ?? []) as RawInvoiceRow[];
  const scopeRuns = (scopeRunsRes.data ?? []) as RawAgentRunRow[];

  // Prioritaskan ACTIVE_BASELINE terbaru untuk setiap proyek.
  const contractByProject = new Map<string, RawContractRow>();
  for (const doc of contracts) {
    const existing = contractByProject.get(doc.project_id);
    if (!existing) {
      contractByProject.set(doc.project_id, doc);
      continue;
    }
    if (
      existing.status !== "ACTIVE_BASELINE" &&
      doc.status === "ACTIVE_BASELINE"
    ) {
      contractByProject.set(doc.project_id, doc);
    }
  }

  // Hitung nilai CO (ISSUED / CLIENT_APPROVED) per proyek dan total.
  const coValueByProject = new Map<string, number>();
  let totalChangeOrdersIdr = 0;
  let unlinkedChangeOrderOutOfScopeCount = 0;

  for (const co of changeOrders) {
    if (co.status === "CANCELLED") continue;
    const amount = toSafeNumber(co.total_amount_idr);
    if (co.status === "ISSUED" || co.status === "CLIENT_APPROVED") {
      totalChangeOrdersIdr += amount;
      coValueByProject.set(
        co.project_id,
        (coValueByProject.get(co.project_id) ?? 0) + amount,
      );
    }
    // CO seed/manual tanpa agent_run dihitung agar KPI awal tidak nol.
    if (!co.approval_request_id) {
      const classified = countOutOfScopeInChangeOrder(co.line_items_json);
      unlinkedChangeOrderOutOfScopeCount += classified > 0 ? classified : 1;
    }
  }

  // Hitung invoice PAID non-CO (tanpa double counting CO) & invoice UNPAID overdue (WIB).
  let paidStandaloneInvoicesIdr = 0;
  let overdueCount = 0;
  let overdueTotalIdr = 0;

  for (const inv of invoices) {
    const amount = toSafeNumber(inv.amount_idr);
    if (inv.status === "PAID" && !inv.change_order_id) {
      paidStandaloneInvoicesIdr += amount;
    }
    if (
      inv.status === "UNPAID" &&
      inv.due_date &&
      inv.due_date.slice(0, 10) < todayWib
    ) {
      overdueCount += 1;
      overdueTotalIdr += amount;
    }
  }

  // Hitung item OUT_OF_SCOPE_* dari agent_runs + CO seed tanpa approval_request_id.
  let scopeCreepFromRuns = 0;
  for (const run of scopeRuns) {
    scopeCreepFromRuns += countOutOfScopeInAgentRun(run.result_summary_json);
  }
  const scopeCreepDetectedCount =
    scopeCreepFromRuns + unlinkedChangeOrderOutOfScopeCount;

  const activeProjects = projects.filter((project) => project.status === "ACTIVE");

  const projectItems: DashboardProjectItem[] = activeProjects.map((project) => {
    const contract = contractByProject.get(project.id) ?? null;
    return {
      id: project.id,
      name: project.name,
      client_name: project.client_name,
      base_value_idr: toSafeNumber(project.base_value_idr),
      change_order_value_idr: coValueByProject.get(project.id) ?? 0,
      pending_addendum_value_idr: toSafeNumber(project.pending_addendum_value_idr),
      revisions_used: toSafeNumber(contract?.revisions_used ?? 0),
      revision_limit:
        contract?.revision_limit === null || contract?.revision_limit === undefined
          ? null
          : toSafeNumber(contract.revision_limit),
      deadline_date: project.deadline_date,
      status: project.status,
      contract_status: contract?.status ?? null,
    };
  });

  const chartData: DashboardChartItem[] = projects.map((project) => ({
    project_id: project.id,
    project_name: project.name,
    short_name: buildShortProjectName(project.name),
    base_value_idr: toSafeNumber(project.base_value_idr),
    change_order_value_idr: coValueByProject.get(project.id) ?? 0,
    pending_addendum_value_idr: toSafeNumber(project.pending_addendum_value_idr),
  }));

  return {
    protected_revenue_idr: totalChangeOrdersIdr + paidStandaloneInvoicesIdr,
    protected_revenue_breakdown: {
      change_orders_idr: totalChangeOrdersIdr,
      paid_standalone_invoices_idr: paidStandaloneInvoicesIdr,
    },
    scope_creep_detected_count: scopeCreepDetectedCount,
    pending_approvals_count: toSafeNumber(pendingCountRes.count ?? 0),
    overdue_invoices: {
      count: overdueCount,
      total_amount_idr: overdueTotalIdr,
    },
    chart_data: chartData,
    projects: projectItems,
    today_wib: todayWib,
  };
}
