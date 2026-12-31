import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import { lockContractSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type { ClauseType, ContractDocument } from "@/types/database";

const CONTRACT_DOCUMENT_COLUMNS =
  "id, project_id, user_id, storage_path, raw_text, revision_limit, revisions_used, overtime_hourly_rate_idr, payment_terms_json, status, locked_at, created_at";

const CONTRACT_CLAUSE_COLUMNS =
  "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at";

interface ClauseInsertRow {
  contract_id: string;
  project_id: string;
  user_id: string;
  clause_type: ClauseType;
  clause_ref: string | null;
  title: string | null;
  description: string | null;
  verbatim_quote: string | null;
  sort_order: number;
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

    const parsed = lockContractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data penguncian kontrak tidak valid.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const input = parsed.data;

    // Verifikasi kepemilikan proyek dan dokumen kontrak.
    const [projectResult, contractResult] = await Promise.all([
      supabase
        .from("projects")
        .select("id, name")
        .eq("id", input.project_id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("contract_documents")
        .select("id, project_id, status")
        .eq("id", input.contract_id)
        .eq("project_id", input.project_id)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    if (projectResult.error) {
      throw new Error(
        `Gagal memverifikasi proyek: ${projectResult.error.message}`,
      );
    }
    if (contractResult.error) {
      throw new Error(
        `Gagal memverifikasi dokumen kontrak: ${contractResult.error.message}`,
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
        { error: "Dokumen kontrak tidak ditemukan pada proyek ini." },
        { status: 404 },
      );
    }

    // Turunkan ACTIVE_BASELINE sebelumnya pada proyek yang sama menjadi DRAFT
    // agar selalu hanya ada satu baseline aktif per proyek.
    const { data: demotedRows, error: demoteError } = await supabase
      .from("contract_documents")
      .update({ status: "DRAFT", locked_at: null })
      .eq("project_id", input.project_id)
      .eq("user_id", user.id)
      .eq("status", "ACTIVE_BASELINE")
      .neq("id", input.contract_id)
      .select("id");

    if (demoteError) {
      throw new Error(
        `Gagal menurunkan baseline kontrak sebelumnya: ${demoteError.message}`,
      );
    }

    const demotedIds = ((demotedRows ?? []) as Array<{ id: string }>).map(
      (row) => row.id,
    );

    // Susun baris contract_clauses ter-normalisasi dengan sort_order berurutan.
    const clauseRows: ClauseInsertRow[] = [];
    let sortOrder = 1;

    for (const item of input.deliverables) {
      clauseRows.push({
        contract_id: input.contract_id,
        project_id: input.project_id,
        user_id: user.id,
        clause_type: "DELIVERABLE",
        clause_ref: item.clause_ref || null,
        title: item.title,
        description: item.description || null,
        verbatim_quote: item.verbatim_quote || null,
        sort_order: sortOrder++,
      });
    }

    for (const item of input.exclusions) {
      clauseRows.push({
        contract_id: input.contract_id,
        project_id: input.project_id,
        user_id: user.id,
        clause_type: "EXCLUSION",
        clause_ref: item.clause_ref || null,
        title: "Pengecualian Ruang Lingkup",
        description: item.description,
        verbatim_quote: item.verbatim_quote || null,
        sort_order: sortOrder++,
      });
    }

    const revisionQuote = input.revision_rule_quote?.trim() || null;
    if (input.revision_limit !== null || revisionQuote) {
      const description =
        input.revision_limit !== null
          ? `Kuota maksimal revisi: ${input.revision_limit} kali.`
          : "Ketentuan revisi sesuai kontrak.";

      clauseRows.push({
        contract_id: input.contract_id,
        project_id: input.project_id,
        user_id: user.id,
        clause_type: "REVISION_RULE",
        clause_ref: null,
        title: "Ketentuan Revisi",
        description,
        verbatim_quote: revisionQuote,
        sort_order: sortOrder++,
      });
    }

    const overtimeQuote = input.overtime_rate_quote?.trim() || null;
    if (
      (input.overtime_hourly_rate_idr !== null || overtimeQuote) &&
      overtimeQuote !== revisionQuote
    ) {
      const description =
        input.overtime_hourly_rate_idr !== null
          ? `Tarif lembur/revisi tambahan: Rp${input.overtime_hourly_rate_idr.toLocaleString("id-ID")} per jam.`
          : "Ketentuan tarif lembur/revisi tambahan.";

      clauseRows.push({
        contract_id: input.contract_id,
        project_id: input.project_id,
        user_id: user.id,
        clause_type: "GENERAL",
        clause_ref: null,
        title: "Tarif Lembur / Revisi Tambahan",
        description,
        verbatim_quote: overtimeQuote,
        sort_order: sortOrder++,
      });
    }

    for (const term of input.payment_terms) {
      const formattedAmount = `Rp${term.amount_idr.toLocaleString("id-ID")}`;
      const description = term.due_date_rule
        ? `${term.milestone_name} — ${formattedAmount} (${term.due_date_rule})`
        : `${term.milestone_name} — ${formattedAmount}`;

      clauseRows.push({
        contract_id: input.contract_id,
        project_id: input.project_id,
        user_id: user.id,
        clause_type: "PAYMENT_TERM",
        clause_ref: null,
        title: term.milestone_name,
        description,
        verbatim_quote: term.verbatim_quote || null,
        sort_order: sortOrder++,
      });
    }

    for (const rawClause of input.raw_clauses) {
      clauseRows.push({
        contract_id: input.contract_id,
        project_id: input.project_id,
        user_id: user.id,
        clause_type: "GENERAL",
        clause_ref: rawClause.clause_ref || null,
        title: rawClause.title || null,
        description: rawClause.title || null,
        verbatim_quote: rawClause.verbatim_quote,
        sort_order: sortOrder++,
      });
    }

    // Hapus klausul lama pada contract_id ini, lalu masukkan klausul hasil verifikasi manusia.
    const { error: deleteClausesError } = await supabase
      .from("contract_clauses")
      .delete()
      .eq("contract_id", input.contract_id)
      .eq("user_id", user.id);

    if (deleteClausesError) {
      throw new Error(
        `Gagal membersihkan klausul kontrak lama: ${deleteClausesError.message}`,
      );
    }

    let insertedClauses: unknown[] = [];
    if (clauseRows.length > 0) {
      const { data: clausesData, error: insertClausesError } = await supabase
        .from("contract_clauses")
        .insert(clauseRows)
        .select(CONTRACT_CLAUSE_COLUMNS);

      if (insertClausesError) {
        throw new Error(
          `Gagal menyimpan klausul kontrak: ${insertClausesError.message}`,
        );
      }
      insertedClauses = clausesData ?? [];
    }

    const lockedAt = new Date().toISOString();
    const { data: updatedContract, error: updateContractError } = await supabase
      .from("contract_documents")
      .update({
        status: "ACTIVE_BASELINE",
        locked_at: lockedAt,
        revision_limit: input.revision_limit,
        overtime_hourly_rate_idr: input.overtime_hourly_rate_idr,
        payment_terms_json: input.payment_terms,
      })
      .eq("id", input.contract_id)
      .eq("project_id", input.project_id)
      .eq("user_id", user.id)
      .select(CONTRACT_DOCUMENT_COLUMNS)
      .single();

    if (updateContractError || !updatedContract) {
      throw new Error(
        `Gagal mengunci baseline kontrak: ${updateContractError?.message ?? "data kosong"}`,
      );
    }

    const typedContract = updatedContract as ContractDocument;
    const projectName = (projectResult.data as { name: string }).name;

    await logAuditEvent({
      userId: user.id,
      projectId: input.project_id,
      actorType: "HUMAN_USER",
      actionCode: "CONTRACT_BASELINE_LOCKED",
      summary: `Baseline kontrak untuk proyek "${projectName}" dikunci dengan ${clauseRows.length} klausul aktif.`,
      metadata: {
        contract_id: typedContract.id,
        clause_count: clauseRows.length,
        revision_limit: input.revision_limit,
        overtime_hourly_rate_idr: input.overtime_hourly_rate_idr,
        demoted_contract_ids: demotedIds,
        locked_at: lockedAt,
      },
      supabase,
    });

    return NextResponse.json({
      contract: typedContract,
      clauses_count: clauseRows.length,
      clauses: insertedClauses,
    });
  } catch (error) {
    console.error("POST /api/contracts/lock error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengunci baseline kontrak." },
      { status: 500 },
    );
  }
}
