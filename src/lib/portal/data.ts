import "server-only";

import { timingSafeEqual } from "node:crypto";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  BankInfo,
  ChangeOrderStatus,
  CitedClause,
  InvoiceStatus,
  Json,
  ProjectStatus,
} from "@/types/database";

export interface PortalLineItem {
  id: string | null;
  title: string;
  description: string | null;
  clause_ref: string | null;
  estimated_hours: number;
  hourly_rate_idr: number;
  subtotal_idr: number;
}

export interface PortalDeliverable {
  clause_ref: string | null;
  title: string | null;
  description: string | null;
}

export interface PortalChangeOrder {
  id: string;
  co_number: string;
  line_items_json: PortalLineItem[];
  discount_idr: number;
  total_amount_idr: number;
  new_deadline_date: string | null;
  cited_clauses_json: CitedClause[];
  status: ChangeOrderStatus;
  client_approved_at: string | null;
  client_approval_note: string | null;
  created_at: string;
  pdf_url: string;
}

export interface PortalInvoice {
  id: string;
  change_order_id: string | null;
  invoice_number: string;
  title: string;
  amount_idr: number;
  due_date: string | null;
  status: InvoiceStatus;
  midtrans_payment_url: string | null;
  paid_at: string | null;
  created_at: string;
  pdf_url: string;
}

export interface PortalProject {
  id: string;
  name: string;
  client_name: string;
  deadline_date: string | null;
  base_value_idr: number;
  pending_addendum_value_idr: number;
  status: ProjectStatus;
  currency: "IDR";
}

export interface PortalFreelancer {
  full_name: string | null;
  business_name: string | null;
  bank_info: BankInfo;
}

export interface PortalData {
  project: PortalProject;
  freelancer: PortalFreelancer;
  deliverables: PortalDeliverable[];
  change_orders: PortalChangeOrder[];
  invoices: PortalInvoice[];
  is_sandbox: boolean;
}

export interface ResolvedPortalProject {
  id: string;
  user_id: string;
  name: string;
  client_name: string;
  deadline_date: string | null;
  base_value_idr: number;
  pending_addendum_value_idr: number;
  status: ProjectStatus;
  portal_access_token: string;
}

const PORTAL_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export function getPortalResponseHeaders(): Record<string, string> {
  return { ...PORTAL_NO_STORE_HEADERS };
}

export function isPortalSandboxMode(): boolean {
  return process.env.MIDTRANS_IS_PRODUCTION !== "true";
}

function matchesTokenConstantTime(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function toOptionalText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeBankInfo(raw: unknown): BankInfo {
  const entry = asRecord(raw);
  if (!entry) {
    return {};
  }
  const bankInfo: BankInfo = {};
  const bankName = toOptionalText(entry.bank_name);
  const accountNumber = toOptionalText(entry.account_number);
  const accountHolder = toOptionalText(entry.account_holder);
  if (bankName) bankInfo.bank_name = bankName;
  if (accountNumber) bankInfo.account_number = accountNumber;
  if (accountHolder) bankInfo.account_holder = accountHolder;
  return bankInfo;
}

function sanitizeLineItems(raw: unknown): PortalLineItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry, idx): PortalLineItem | null => {
      const obj = asRecord(entry);
      if (!obj) {
        return null;
      }
      const rawTitle = toOptionalText(obj.title);
      const rawDesc = toOptionalText(obj.description);
      const title = rawTitle ?? rawDesc ?? `Item Tambahan ${idx + 1}`;
      const description =
        rawTitle && rawDesc && rawDesc !== rawTitle ? rawDesc : null;
      const estimatedHours = Math.max(0, toSafeNumber(obj.estimated_hours, 0));
      const hourlyRateIdr = Math.max(
        0,
        Math.round(toSafeNumber(obj.hourly_rate_idr, 0)),
      );
      const rawSubtotal = toSafeNumber(obj.subtotal_idr, Number.NaN);
      const subtotalIdr =
        Number.isFinite(rawSubtotal) && rawSubtotal >= 0
          ? Math.round(rawSubtotal)
          : Math.round(estimatedHours * hourlyRateIdr);

      return {
        id: toOptionalText(obj.id) ?? toOptionalText(obj.item_id),
        title,
        description,
        clause_ref:
          toOptionalText(obj.clause_ref) ??
          toOptionalText(obj.cited_clause_ref),
        estimated_hours: estimatedHours,
        hourly_rate_idr: hourlyRateIdr,
        subtotal_idr: subtotalIdr,
      };
    })
    .filter((item): item is PortalLineItem => item !== null);
}

function sanitizeCitedClauses(raw: unknown): CitedClause[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry): CitedClause | null => {
      const obj = asRecord(entry);
      if (!obj) {
        return null;
      }
      const clauseRef =
        toOptionalText(obj.clause_ref) ??
        toOptionalText(obj.cited_clause_ref) ??
        "Pasal Kontrak";
      const verbatimQuote =
        toOptionalText(obj.verbatim_quote) ?? toOptionalText(obj.quote) ?? "";
      if (!verbatimQuote && !toOptionalText(obj.clause_ref)) {
        return null;
      }
      const result: CitedClause = {
        clause_ref: clauseRef,
        verbatim_quote: verbatimQuote || "Kutipan pasal belum tersedia.",
      };
      if (typeof obj.verified === "boolean") {
        result.verified = obj.verified;
      } else if (typeof obj.grounding_verified === "boolean") {
        result.verified = obj.grounding_verified;
      }
      return result;
    })
    .filter((item): item is CitedClause => item !== null);
}

function sanitizeHttpUrl(raw: unknown): string | null {
  const text = toOptionalText(raw);
  if (!text) {
    return null;
  }
  try {
    const parsed = new URL(text);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildPortalPdfUrl(
  type: "change-order" | "invoice",
  id: string,
  token: string,
): string {
  return `/api/documents/${type}/${id}/pdf?token=${encodeURIComponent(token)}`;
}

export function projectPortalChangeOrder(
  row: {
    id: string;
    co_number: string;
    line_items_json: Json;
    discount_idr: number;
    total_amount_idr: number;
    new_deadline_date: string | null;
    cited_clauses_json: Json;
    status: ChangeOrderStatus;
    client_approved_at: string | null;
    client_approval_note: string | null;
    created_at: string;
  },
  token: string,
): PortalChangeOrder {
  return {
    id: row.id,
    co_number: row.co_number,
    line_items_json: sanitizeLineItems(row.line_items_json),
    discount_idr: Math.max(0, Math.round(toSafeNumber(row.discount_idr, 0))),
    total_amount_idr: Math.max(
      0,
      Math.round(toSafeNumber(row.total_amount_idr, 0)),
    ),
    new_deadline_date: row.new_deadline_date,
    cited_clauses_json: sanitizeCitedClauses(row.cited_clauses_json),
    status: row.status,
    client_approved_at: row.client_approved_at,
    client_approval_note: row.client_approval_note,
    created_at: row.created_at,
    pdf_url: buildPortalPdfUrl("change-order", row.id, token),
  };
}

export function projectPortalInvoice(
  row: {
    id: string;
    change_order_id: string | null;
    invoice_number: string;
    title: string;
    amount_idr: number;
    due_date: string | null;
    status: InvoiceStatus;
    midtrans_payment_url: string | null;
    paid_at: string | null;
    created_at: string;
  },
  token: string,
): PortalInvoice {
  return {
    id: row.id,
    change_order_id: row.change_order_id,
    invoice_number: row.invoice_number,
    title: row.title,
    amount_idr: Math.max(0, Math.round(toSafeNumber(row.amount_idr, 0))),
    due_date: row.due_date,
    status: row.status,
    midtrans_payment_url: sanitizeHttpUrl(row.midtrans_payment_url),
    paid_at: row.paid_at,
    created_at: row.created_at,
    pdf_url: buildPortalPdfUrl("invoice", row.id, token),
  };
}

/**
 * Helper internal server-only untuk memvalidasi token portal secara aman
 * (termasuk perbandingan constant-time) dan mengembalikan konteks proyek
 * tunggal yang terkait. Mengembalikan `null` bila token kosong/tidak cocok.
 */
export async function resolvePortalProjectByToken(
  rawToken: string,
): Promise<ResolvedPortalProject | null> {
  const token = rawToken.trim();
  if (!token || token.length < 16 || token.length > 256) {
    return null;
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("projects")
    .select(
      "id, user_id, name, client_name, deadline_date, base_value_idr, pending_addendum_value_idr, status, portal_access_token",
    )
    .eq("portal_access_token", token)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal membaca proyek portal: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  const project = data as {
    id: string;
    user_id: string;
    name: string;
    client_name: string;
    deadline_date: string | null;
    base_value_idr: number | string;
    pending_addendum_value_idr: number | string;
    status: ProjectStatus;
    portal_access_token: string;
  };

  if (
    !project.portal_access_token ||
    !matchesTokenConstantTime(token, project.portal_access_token)
  ) {
    return null;
  }

  return {
    id: project.id,
    user_id: project.user_id,
    name: project.name,
    client_name: project.client_name,
    deadline_date: project.deadline_date,
    base_value_idr: Math.max(
      0,
      Math.round(toSafeNumber(project.base_value_idr, 0)),
    ),
    pending_addendum_value_idr: Math.max(
      0,
      Math.round(toSafeNumber(project.pending_addendum_value_idr, 0)),
    ),
    status: project.status,
    portal_access_token: project.portal_access_token,
  };
}

/**
 * Proyeksi data aman untuk Client Portal publik (`/portal/[token]` dan
 * `GET /api/portal/[token]`). Hanya mengekspos satu proyek terkait dan
 * tidak pernah mengembalikan `user_id`, email internal, `agent_tool_logs`,
 * `approval_requests`, maupun proyek lain.
 */
export async function getPortalDataByToken(
  rawToken: string,
): Promise<PortalData | null> {
  const project = await resolvePortalProjectByToken(rawToken);
  if (!project) {
    return null;
  }

  const token = project.portal_access_token;
  const admin = createAdminClient();

  const [profileResult, activeContractResult, changeOrdersResult, invoicesResult] =
    await Promise.all([
      admin
        .from("users_profiles")
        .select("full_name, business_name, bank_info_json")
        .eq("id", project.user_id)
        .maybeSingle(),
      admin
        .from("contract_documents")
        .select("id")
        .eq("project_id", project.id)
        .eq("status", "ACTIVE_BASELINE")
        .order("locked_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin
        .from("change_orders")
        .select(
          "id, co_number, line_items_json, discount_idr, total_amount_idr, new_deadline_date, cited_clauses_json, status, client_approved_at, client_approval_note, created_at",
        )
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
      admin
        .from("invoices")
        .select(
          "id, change_order_id, invoice_number, title, amount_idr, due_date, status, midtrans_payment_url, paid_at, created_at",
        )
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
    ]);

  if (profileResult.error) {
    throw new Error(
      `Gagal membaca profil freelancer portal: ${profileResult.error.message}`,
    );
  }
  if (activeContractResult.error) {
    throw new Error(
      `Gagal membaca kontrak aktif portal: ${activeContractResult.error.message}`,
    );
  }
  if (changeOrdersResult.error) {
    throw new Error(
      `Gagal membaca change order portal: ${changeOrdersResult.error.message}`,
    );
  }
  if (invoicesResult.error) {
    throw new Error(
      `Gagal membaca invoice portal: ${invoicesResult.error.message}`,
    );
  }

  let deliverables: PortalDeliverable[] = [];
  const activeContractId = (
    activeContractResult.data as { id?: string } | null
  )?.id;

  if (activeContractId) {
    const { data: clauseRows, error: clauseError } = await admin
      .from("contract_clauses")
      .select("clause_ref, title, description")
      .eq("contract_id", activeContractId)
      .eq("project_id", project.id)
      .eq("clause_type", "DELIVERABLE")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (clauseError) {
      throw new Error(
        `Gagal membaca deliverables kontrak portal: ${clauseError.message}`,
      );
    }

    deliverables = (
      (clauseRows ?? []) as Array<{
        clause_ref: string | null;
        title: string | null;
        description: string | null;
      }>
    ).map((row) => ({
      clause_ref: toOptionalText(row.clause_ref),
      title: toOptionalText(row.title),
      description: toOptionalText(row.description),
    }));
  }

  const profileRow = profileResult.data as {
    full_name?: string | null;
    business_name?: string | null;
    bank_info_json?: unknown;
  } | null;

  const changeOrders = (
    (changeOrdersResult.data ?? []) as Array<{
      id: string;
      co_number: string;
      line_items_json: Json;
      discount_idr: number;
      total_amount_idr: number;
      new_deadline_date: string | null;
      cited_clauses_json: Json;
      status: ChangeOrderStatus;
      client_approved_at: string | null;
      client_approval_note: string | null;
      created_at: string;
    }>
  ).map((row) => projectPortalChangeOrder(row, token));

  const invoices = (
    (invoicesResult.data ?? []) as Array<{
      id: string;
      change_order_id: string | null;
      invoice_number: string;
      title: string;
      amount_idr: number;
      due_date: string | null;
      status: InvoiceStatus;
      midtrans_payment_url: string | null;
      paid_at: string | null;
      created_at: string;
    }>
  ).map((row) => projectPortalInvoice(row, token));

  return {
    project: {
      id: project.id,
      name: project.name,
      client_name: project.client_name,
      deadline_date: project.deadline_date,
      base_value_idr: project.base_value_idr,
      pending_addendum_value_idr: project.pending_addendum_value_idr,
      status: project.status,
      currency: "IDR",
    },
    freelancer: {
      full_name: toOptionalText(profileRow?.full_name),
      business_name: toOptionalText(profileRow?.business_name),
      bank_info: sanitizeBankInfo(profileRow?.bank_info_json),
    },
    deliverables,
    change_orders: changeOrders,
    invoices,
    is_sandbox: isPortalSandboxMode(),
  };
}
