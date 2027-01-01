import type { Metadata } from "next";
import { connection } from "next/server";

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { PAGE_METADATA } from "@/lib/copy/labels";
import {
  getDashboardSummary,
  type DashboardSummary,
} from "@/lib/dashboard/data";
import { getTodayWibDateString } from "@/lib/ai/overdue-recovery-agent";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.dashboard.title,
  description: PAGE_METADATA.dashboard.description,
};

function createEmptySummary(): DashboardSummary {
  return {
    protected_revenue_idr: 0,
    protected_revenue_breakdown: {
      change_orders_idr: 0,
      paid_standalone_invoices_idr: 0,
    },
    scope_creep_detected_count: 0,
    pending_approvals_count: 0,
    overdue_invoices: {
      count: 0,
      total_amount_idr: 0,
    },
    chart_data: [],
    projects: [],
    today_wib: getTodayWibDateString(),
  };
}

export default async function DashboardPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const summary = user
    ? await getDashboardSummary(user.id, supabase)
    : createEmptySummary();

  return <DashboardClient initialSummary={summary} />;
}
