import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { AuditActorType, AuditLog } from "@/types/database";

export const AUDIT_ACTOR_TYPES = [
  "AI_AGENT",
  "HUMAN_USER",
  "CLIENT_PORTAL",
  "SYSTEM",
] as const;

export interface AuditProjectOption {
  id: string;
  name: string;
}

export interface AuditLogListItem extends AuditLog {
  project_name: string | null;
}

export interface AuditLogsFilter {
  projectId?: string | null;
  actorType?: AuditActorType | null;
  limit?: number;
}

export interface AuditLogsResult {
  logs: AuditLogListItem[];
  projects: AuditProjectOption[];
}

export async function getAuditLogsData(
  userId: string,
  supabase: SupabaseClient,
  filters: AuditLogsFilter = {},
): Promise<AuditLogsResult> {
  const safeLimit = Math.min(
    200,
    Math.max(1, Math.trunc(filters.limit ?? 100)),
  );

  let logsQuery = supabase
    .from("audit_logs")
    .select(
      "id, user_id, project_id, actor_type, action_code, summary, metadata_json, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (filters.projectId) {
    logsQuery = logsQuery.eq("project_id", filters.projectId);
  }
  if (filters.actorType) {
    logsQuery = logsQuery.eq("actor_type", filters.actorType);
  }

  const [projectsRes, logsRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    logsQuery,
  ]);

  if (projectsRes.error) {
    throw new Error(
      `Gagal memuat daftar proyek audit log: ${projectsRes.error.message}`,
    );
  }
  if (logsRes.error) {
    throw new Error(`Gagal memuat audit log: ${logsRes.error.message}`);
  }

  const projects = (projectsRes.data ?? []) as AuditProjectOption[];
  const projectNameById = new Map<string, string>();
  for (const project of projects) {
    projectNameById.set(project.id, project.name);
  }

  const logs = ((logsRes.data ?? []) as AuditLog[]).map((row) => ({
    ...row,
    project_name: row.project_id
      ? (projectNameById.get(row.project_id) ?? "Proyek tidak ditemukan")
      : null,
  }));

  return { logs, projects };
}
