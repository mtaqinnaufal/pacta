import { NextResponse } from "next/server";

import { runScopeAuditAgent } from "@/lib/ai/scope-audit-agent";
import {
  AuditRequestSchema,
  type AuditStreamEvent,
} from "@/lib/schemas/audit";
import { createClient } from "@/lib/supabase/server";
import type { ContractClause, ContractDocument, Project } from "@/types/database";

const PROJECT_COLUMNS = "id, name, client_name, deadline_date";
const CONTRACT_DOCUMENT_COLUMNS =
  "id, project_id, user_id, storage_path, raw_text, revision_limit, revisions_used, overtime_hourly_rate_idr, payment_terms_json, status, locked_at, created_at";
const CONTRACT_CLAUSE_COLUMNS =
  "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at";

function formatSseEvent(event: AuditStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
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

    const parsed = AuditRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Payload permintaan audit tidak valid.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const input = parsed.data;

    // Verifikasi kepemilikan proyek, baseline kontrak aktif, klausul, dan default rate card.
    const [projectResult, contractResult, profileResult] = await Promise.all([
      supabase
        .from("projects")
        .select(PROJECT_COLUMNS)
        .eq("id", input.project_id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("contract_documents")
        .select(CONTRACT_DOCUMENT_COLUMNS)
        .eq("project_id", input.project_id)
        .eq("user_id", user.id)
        .eq("status", "ACTIVE_BASELINE")
        .order("locked_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("users_profiles")
        .select("default_hourly_rate_idr")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (projectResult.error) {
      throw new Error(`Gagal memverifikasi proyek: ${projectResult.error.message}`);
    }
    if (contractResult.error) {
      throw new Error(
        `Gagal memuat baseline kontrak: ${contractResult.error.message}`,
      );
    }

    if (!projectResult.data) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    if (!contractResult.data) {
      return NextResponse.json(
        {
          error:
            "Proyek ini belum memiliki baseline kontrak aktif (ACTIVE_BASELINE). Kunci baseline kontrak terlebih dahulu sebelum menjalankan audit.",
          code: "NO_ACTIVE_BASELINE",
        },
        { status: 422 },
      );
    }

    const project = projectResult.data as Pick<
      Project,
      "id" | "name" | "client_name" | "deadline_date"
    >;
    const contractBaseline = contractResult.data as ContractDocument;

    if (input.client_request_id) {
      const { data: existingReq, error: reqCheckError } = await supabase
        .from("client_requests")
        .select("id")
        .eq("id", input.client_request_id)
        .eq("project_id", input.project_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (reqCheckError) {
        throw new Error(
          `Gagal memverifikasi client_request_id: ${reqCheckError.message}`,
        );
      }
      if (!existingReq) {
        return NextResponse.json(
          { error: "Permintaan klien tidak ditemukan pada proyek ini." },
          { status: 404 },
        );
      }
    }

    const { data: clausesData, error: clausesError } = await supabase
      .from("contract_clauses")
      .select(CONTRACT_CLAUSE_COLUMNS)
      .eq("contract_id", contractBaseline.id)
      .eq("project_id", input.project_id)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });

    if (clausesError) {
      throw new Error(`Gagal memuat klausul kontrak: ${clausesError.message}`);
    }

    const contractClauses = (clausesData ?? []) as ContractClause[];
    const profileDefaultHourlyRateIdr =
      (profileResult.data as { default_hourly_rate_idr?: number } | null)
        ?.default_hourly_rate_idr ?? 250_000;

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        const emit = (event: AuditStreamEvent) => {
          if (closed) {
            return;
          }
          try {
            controller.enqueue(encoder.encode(formatSseEvent(event)));
          } catch {
            closed = true;
          }
        };

        void runScopeAuditAgent({
          supabase,
          userId: user.id,
          project,
          contractBaseline,
          contractClauses,
          profileDefaultHourlyRateIdr,
          source: input.source,
          rawMessage: input.raw_message,
          additionalContext: input.additional_context ?? null,
          existingClientRequestId: input.client_request_id,
          emit,
        }).finally(() => {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Stream sudah tertutup.
            }
          }
        });
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("POST /api/agent/audit error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memulai agen audit scope." },
      { status: 500 },
    );
  }
}
