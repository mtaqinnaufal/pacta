import type { Metadata } from "next";
import { connection } from "next/server";

import { AuditLogClient } from "@/components/audit/audit-log-client";
import { getAuditLogsData } from "@/lib/audit-log/data";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  title: "Audit Trail",
  description:
    "Catatan kronologis append-only atas keputusan agen dan manusia.",
};

export default async function AuditLogPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const data = user
    ? await getAuditLogsData(user.id, supabase, { limit: 100 })
    : { logs: [], projects: [] };

  return (
    <AuditLogClient
      initialLogs={data.logs}
      initialProjects={data.projects}
    />
  );
}
