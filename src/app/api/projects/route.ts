import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import { generatePortalToken } from "@/lib/crypto";
import { createProjectSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type { ContractDocumentStatus, Project } from "@/types/database";

const PROJECT_COLUMNS =
  "id, user_id, name, client_name, client_email, base_value_idr, pending_addendum_value_idr, deadline_date, status, portal_access_token, created_at, updated_at";

const CONTRACT_SUMMARY_COLUMNS =
  "id, project_id, status, revision_limit, revisions_used, overtime_hourly_rate_idr, locked_at, storage_path, created_at";

interface ContractSummaryRow {
  id: string;
  project_id: string;
  status: ContractDocumentStatus;
  revision_limit: number | null;
  revisions_used: number;
  overtime_hourly_rate_idr: number | null;
  locked_at: string | null;
  storage_path: string | null;
  created_at: string;
}

export async function GET() {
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

    const { data: projects, error: projectsError } = await supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (projectsError) {
      throw new Error(`Gagal memuat daftar proyek: ${projectsError.message}`);
    }

    const typedProjects = (projects ?? []) as Project[];
    if (typedProjects.length === 0) {
      return NextResponse.json({ projects: [] });
    }

    const projectIds = typedProjects.map((project) => project.id);
    const { data: contracts, error: contractsError } = await supabase
      .from("contract_documents")
      .select(CONTRACT_SUMMARY_COLUMNS)
      .eq("user_id", user.id)
      .in("project_id", projectIds)
      .order("created_at", { ascending: false });

    if (contractsError) {
      throw new Error(
        `Gagal memuat ringkasan kontrak proyek: ${contractsError.message}`,
      );
    }

    const contractByProject = new Map<string, ContractSummaryRow>();
    for (const doc of (contracts ?? []) as ContractSummaryRow[]) {
      const existing = contractByProject.get(doc.project_id);
      if (!existing) {
        contractByProject.set(doc.project_id, doc);
        continue;
      }
      // Prioritaskan ACTIVE_BASELINE terbaru dibanding DRAFT.
      if (
        existing.status !== "ACTIVE_BASELINE" &&
        doc.status === "ACTIVE_BASELINE"
      ) {
        contractByProject.set(doc.project_id, doc);
      }
    }

    const enrichedProjects = typedProjects.map((project) => {
      const summary = contractByProject.get(project.id) ?? null;
      return {
        ...project,
        contract: summary
          ? {
              id: summary.id,
              status: summary.status,
              revision_limit: summary.revision_limit,
              revisions_used: summary.revisions_used,
              overtime_hourly_rate_idr: summary.overtime_hourly_rate_idr,
              locked_at: summary.locked_at,
              storage_path: summary.storage_path,
            }
          : null,
      };
    });

    return NextResponse.json({ projects: enrichedProjects });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat daftar proyek." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan JSON tidak valid." },
        { status: 400 },
      );
    }

    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Data proyek tidak valid.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const portalAccessToken = generatePortalToken();
    const payload = {
      user_id: user.id,
      name: parsed.data.name,
      client_name: parsed.data.client_name,
      client_email: parsed.data.client_email ?? null,
      base_value_idr: parsed.data.base_value_idr,
      pending_addendum_value_idr: 0,
      deadline_date: parsed.data.deadline_date ?? null,
      status: "ACTIVE" as const,
      portal_access_token: portalAccessToken,
    };

    const { data: project, error: insertError } = await supabase
      .from("projects")
      .insert(payload)
      .select(PROJECT_COLUMNS)
      .single();

    if (insertError || !project) {
      throw new Error(
        `Gagal membuat proyek: ${insertError?.message ?? "data kosong"}`,
      );
    }

    const typedProject = project as Project;

    await logAuditEvent({
      userId: user.id,
      projectId: typedProject.id,
      actorType: "HUMAN_USER",
      actionCode: "PROJECT_CREATED",
      summary: `Proyek baru "${typedProject.name}" untuk klien ${typedProject.client_name} berhasil dibuat.`,
      metadata: {
        client_name: typedProject.client_name,
        base_value_idr: typedProject.base_value_idr,
        deadline_date: typedProject.deadline_date,
      },
      supabase,
    });

    return NextResponse.json({ project: typedProject }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat membuat proyek. Coba lagi." },
      { status: 500 },
    );
  }
}
