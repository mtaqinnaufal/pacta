import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ProjectDetailView } from "@/components/projects/project-detail-view";
import { PAGE_METADATA } from "@/lib/copy/labels";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";
import type {
  ChangeOrder,
  ContractClause,
  ContractDocument,
  Invoice,
  Project,
} from "@/types/database";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.projectDetail.title,
  description: PAGE_METADATA.projectDetail.description,
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

export default async function ProjectDetailPage({
  params,
  searchParams,
}: PageProps) {
  await connection();
  const [{ id }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const rawTab = Array.isArray(resolvedSearchParams.tab)
    ? resolvedSearchParams.tab[0]
    : resolvedSearchParams.tab;
  const initialTab =
    rawTab === "audit" || rawTab === "documents" ? rawTab : "contract";

  const idValidation = uuidSchema.safeParse(id);
  if (!idValidation.success) {
    notFound();
  }

  const projectId = idValidation.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select(
      "id, user_id, name, client_name, client_email, base_value_idr, pending_addendum_value_idr, deadline_date, status, portal_access_token, created_at, updated_at",
    )
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (projectError || !project) {
    notFound();
  }

  const [docsResult, clausesResult, changeOrdersResult, invoicesResult] =
    await Promise.all([
      supabase
        .from("contract_documents")
        .select(
          "id, project_id, user_id, storage_path, raw_text, revision_limit, revisions_used, overtime_hourly_rate_idr, payment_terms_json, status, locked_at, created_at",
        )
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("contract_clauses")
        .select(
          "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at",
        )
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("change_orders")
        .select(
          "id, project_id, user_id, approval_request_id, co_number, line_items_json, discount_idr, total_amount_idr, new_deadline_date, cited_clauses_json, pdf_storage_path, status, client_approved_at, client_approval_note, created_at",
        )
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("invoices")
        .select(
          "id, project_id, user_id, change_order_id, invoice_number, title, amount_idr, due_date, status, pdf_storage_path, midtrans_order_id, midtrans_payment_url, reminder_count, last_reminded_at, paid_at, created_at",
        )
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const docs = (docsResult.data ?? []) as ContractDocument[];
  // Prioritaskan ACTIVE_BASELINE terbaru dibanding DRAFT terbaru.
  const activeContract =
    docs.find((doc) => doc.status === "ACTIVE_BASELINE") ?? docs[0] ?? null;

  const allClauses = (clausesResult.data ?? []) as ContractClause[];
  const clauses = activeContract
    ? allClauses.filter((clause) => clause.contract_id === activeContract.id)
    : allClauses;

  const changeOrders = (changeOrdersResult.data ?? []) as ChangeOrder[];
  const invoices = (invoicesResult.data ?? []) as Invoice[];

  return (
    <ProjectDetailView
      project={project as Project}
      activeContract={activeContract}
      clauses={clauses}
      changeOrders={changeOrders}
      invoices={invoices}
      referenceNow={new Date().toISOString()}
      initialTab={initialTab}
    />
  );
}
