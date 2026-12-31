import { connection } from "next/server";

import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

type ProfileShellRow = {
  full_name: string | null;
  email: string | null;
  is_demo_account: boolean;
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

  if (user) {
    const [profileResult, pendingCountResult] = await Promise.all([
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
    ]);

    if (profileResult.data) {
      profile = profileResult.data as ProfileShellRow;
    }
    if (!pendingCountResult.error && typeof pendingCountResult.count === "number") {
      pendingApprovalsCount = pendingCountResult.count;
    }
  }

  const isDemoAccount = profile?.is_demo_account === true;
  const metadataFullName =
    typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null;

  // Hanya data tampilan non-rahasia yang dikirim ke client. Password/secret
  // demo tidak pernah ikut ke bundle maupun props client; email akun demo
  // (DEMO_ACCOUNT_EMAIL) juga tidak perlu diekspos ke client.
  const userName = profile?.full_name || metadataFullName || null;
  const rawEmail = profile?.email || user?.email || null;
  const userEmail = isDemoAccount ? null : rawEmail;

  return (
    <AppShell
      pendingApprovalsCount={pendingApprovalsCount}
      isDemoAccount={isDemoAccount}
      userName={userName}
      userEmail={userEmail}
    >
      {children}
    </AppShell>
  );
}
