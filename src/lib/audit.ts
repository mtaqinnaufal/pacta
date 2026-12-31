import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";
import type { AuditActorType, Json } from "@/types/database";

export interface LogAuditEventInput {
  userId: string;
  projectId?: string | null;
  actorType: AuditActorType;
  actionCode: string;
  summary: string;
  metadata?: Record<string, Json | undefined>;
  /** Opsional: injeksi client (mis. SSR client) agar audit memakai sesi yang sama. */
  supabase?: SupabaseClient;
}

/**
 * Mencatat satu entri append-only ke `audit_logs`.
 * Default memakai service role client karena audit kerap ditulis dari
 * konteks server/portal klien; pemanggil wajib menyertakan userId yang benar.
 */
export async function logAuditEvent({
  userId,
  projectId = null,
  actorType,
  actionCode,
  summary,
  metadata,
  supabase,
}: LogAuditEventInput): Promise<void> {
  const client = supabase ?? createAdminClient();

  const { error } = await client.from("audit_logs").insert({
    user_id: userId,
    project_id: projectId,
    actor_type: actorType,
    action_code: actionCode,
    summary,
    metadata_json: metadata ?? {},
  });

  if (error) {
    throw new Error(`Gagal mencatat audit_logs (${actionCode}): ${error.message}`);
  }
}
