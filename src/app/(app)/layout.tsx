import { connection } from "next/server";

import { AppShell } from "@/components/layout/app-shell";
import type { NavProjectOption } from "@/components/layout/project-audit-picker";
import { createClient } from "@/lib/supabase/server";
import type { ContractDocumentStatus } from "@/types/database";

export const instant = false;

type ProfileShellRow = {
  full_name: string | null;
  email: string | null;
  is_demo_account: boolean;
};

type ProjectRow = {
  id: string;
  name: string;
  client_name: string;
};

type ContractStatusRow = {
  project_id: string;
  status: ContractDocumentStatus;
};

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Baca sesi selalu per-request; Supabase memvalidasi kedaluwarsa token
  // menggunakan waktu saat ini sehingga tidak boleh ikut prerender.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: ProfileShellRow | null = null;
  let pendingApprovalsCount = 0;
  let navProjects: NavProjectOption[] = [];

  if (user) {
    const [profileResult, pendingCountResult, projectsResult, contractsResult] =
      await Promise.all([
        supabase
          .from("users_profiles")
          .select("full_name, email, is_demo_account")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("approval_requests")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status", "PENDING_APPROVAL"),
        supabase
          .from("projects")
          .select("id, name, client_name")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("contract_documents")
          .select("project_id, status")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

    if (profileResult.data) {
      profile = profileResult.data as ProfileShellRow;
    }
    if (
      !pendingCountResult.error &&
      typeof pendingCountResult.count === "number"
    ) {
      pendingApprovalsCount = pendingCountResult.count;
    }

    const contractByProject = new Map<string, ContractDocumentStatus>();
    for (const row of (contractsResult.data ?? []) as ContractStatusRow[]) {
      const existing = contractByProject.get(row.project_id);
      if (!existing || (existing !== "ACTIVE_BASELINE" && row.status === "ACTIVE_BASELINE")) {
        contractByProject.set(row.project_id, row.status);
      }
    }

    navProjects = ((projectsResult.data ?? []) as ProjectRow[]).map((p) => ({
      id: p.id,
      name: p.name,
      client_name: p.client_name,
      contract_status: contractByProject.get(p.id) ?? null,
    }));
  }

  const isDemoAccount = profile?.is_demo_account === true;
  const metadataFullName =
    typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null;

  // Hanya data tampilan non-rahasia yang dikirim ke client.
  const userName = profile?.full_name || metadataFullName || null;
  const rawEmail = profile?.email || user?.email || null;
  const userEmail = isDemoAccount ? null : rawEmail;

  return (
    <AppShell
      pendingApprovalsCount={pendingApprovalsCount}
      isDemoAccount={isDemoAccount}
      userName={userName}
      userEmail={userEmail}
      projects={navProjects}
    >
      {children}
    </AppShell>
  );
}
