import type { Metadata } from "next";
import { connection } from "next/server";

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getTodayWibDateString } from "@/lib/ai/overdue-recovery-agent";
import { PAGE_METADATA } from "@/lib/copy/labels";
import {
  getDashboardSummary,
  type DashboardSummary,
} from "@/lib/dashboard/data";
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

  let summary = createEmptySummary();
  let displayName = "Teman";
  let isDemoAccount = false;
  let samplePortalToken: string | null = null;

  if (user) {
    const [summaryData, profileRes, tokenRes] = await Promise.all([
      getDashboardSummary(user.id, supabase),
      supabase
        .from("users_profiles")
        .select("full_name, business_name, is_demo_account")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("projects")
        .select("portal_access_token")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    summary = summaryData;
    const profile = profileRes.data as {
      full_name?: string | null;
      business_name?: string | null;
      is_demo_account?: boolean | null;
    } | null;

    const rawName =
      profile?.full_name?.trim() ||
      profile?.business_name?.trim() ||
      user.email?.split("@")[0] ||
      "Teman";
    displayName =
      rawName === "Akun Demo Pacta"
        ? "Demo"
        : rawName.split(/\s+/)[0] || rawName;
    isDemoAccount = Boolean(profile?.is_demo_account);
    samplePortalToken =
      (tokenRes.data as { portal_access_token?: string } | null)
        ?.portal_access_token ?? null;
  }

  return (
    <DashboardClient
      initialSummary={summary}
      displayName={displayName}
      isDemoAccount={isDemoAccount}
      samplePortalToken={samplePortalToken}
    />
  );
}
