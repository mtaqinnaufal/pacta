import { NextResponse } from "next/server";

import { updateProjectSchema, uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";

const PROJECT_COLUMNS =
  "id, user_id, name, client_name, client_email, base_value_idr, pending_addendum_value_idr, deadline_date, status, portal_access_token, created_at, updated_at";

const CONTRACT_DOCUMENT_COLUMNS =
  "id, project_id, user_id, storage_path, raw_text, revision_limit, revisions_used, overtime_hourly_rate_idr, payment_terms_json, status, locked_at, created_at";

const CONTRACT_CLAUSE_COLUMNS =
  "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at";

const CHANGE_ORDER_COLUMNS =
  "id, project_id, user_id, approval_request_id, co_number, line_items_json, discount_idr, total_amount_idr, new_deadline_date, cited_clauses_json, pdf_storage_path, status, client_approved_at, client_approval_note, created_at";

const INVOICE_COLUMNS =
  "id, project_id, user_id, change_order_id, invoice_number, title, amount_idr, due_date, status, pdf_storage_path, midtrans_order_id, midtrans_payment_url, reminder_count, last_reminded_at, paid_at, created_at";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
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

    const { id } = await context.params;
    const idValidation = uuidSchema.safeParse(id);
    if (!idValidation.success) {
      return NextResponse.json(
        { error: "Format ID proyek tidak valid." },
        { status: 400 },
      );
    }

    const projectId = idValidation.data;
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("id", projectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (projectError) {
      throw new Error(`Gagal memuat proyek: ${projectError.message}`);
    }

    if (!project) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    const [docsResult, clausesResult, changeOrdersResult, invoicesResult] =
      await Promise.all([
        supabase
          .from("contract_documents")
          .select(CONTRACT_DOCUMENT_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("contract_clauses")
          .select(CONTRACT_CLAUSE_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("change_orders")
          .select(CHANGE_ORDER_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("invoices")
          .select(INVOICE_COLUMNS)
          .eq("project_id", projectId)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

    if (docsResult.error) {
      throw new Error(
        `Gagal memuat dokumen kontrak: ${docsResult.error.message}`,
      );
    }
    if (clausesResult.error) {
      throw new Error(
        `Gagal memuat klausul kontrak: ${clausesResult.error.message}`,
      );
    }
    if (changeOrdersResult.error) {
      throw new Error(
        `Gagal memuat change order: ${changeOrdersResult.error.message}`,
      );
    }
    if (invoicesResult.error) {
      throw new Error(`Gagal memuat invoice: ${invoicesResult.error.message}`);
    }

    return NextResponse.json({
      project,
      contract_documents: docsResult.data ?? [],
      contract_clauses: clausesResult.data ?? [],
      change_orders: changeOrdersResult.data ?? [],
      invoices: invoicesResult.data ?? [],
    });
  } catch (error) {
    console.error("GET /api/projects/[id] error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat detail proyek." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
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

    const { id } = await context.params;
    const idValidation = uuidSchema.safeParse(id);
    if (!idValidation.success) {
      return NextResponse.json(
        { error: "Format ID proyek tidak valid." },
        { status: 400 },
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

    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pembaruan proyek tidak valid.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const { data: project, error } = await supabase
      .from("projects")
      .update({
        ...parsed.data,
        updated_at: new Date().toISOString(),
      })
      .eq("id", idValidation.data)
      .eq("user_id", user.id)
      .select(PROJECT_COLUMNS)
      .maybeSingle();

    if (error) {
      throw new Error(`Gagal memperbarui proyek: ${error.message}`);
    }

    if (!project) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json({ project });
  } catch (error) {
    console.error("PATCH /api/projects/[id] error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memperbarui proyek." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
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

    const { id } = await context.params;
    const idValidation = uuidSchema.safeParse(id);
    if (!idValidation.success) {
      return NextResponse.json(
        { error: "Format ID proyek tidak valid." },
        { status: 400 },
      );
    }

    const { data: deleted, error } = await supabase
      .from("projects")
      .delete()
      .eq("id", idValidation.data)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      if (error.code === "23503") {
        return NextResponse.json(
          {
            error:
              "Proyek belum bisa dihapus karena masih terhubung dengan data lain.",
          },
          { status: 409 },
        );
      }
      throw new Error(`Gagal menghapus proyek: ${error.message}`);
    }

    if (!deleted) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    const { count: pendingApprovalsCount, error: pendingCountError } =
      await supabase
        .from("approval_requests")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "PENDING_APPROVAL");

    return NextResponse.json({
      ok: true,
      id: deleted.id,
      ...(!pendingCountError && typeof pendingApprovalsCount === "number"
        ? { pending_approvals_count: pendingApprovalsCount }
        : {}),
    });
  } catch (error) {
    console.error("DELETE /api/projects/[id] error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menghapus proyek." },
      { status: 500 },
    );
  }
}
