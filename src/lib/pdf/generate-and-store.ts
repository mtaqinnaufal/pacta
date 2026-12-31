import "server-only";

import { createElement, type ReactElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ChangeOrder, Invoice, Project, UserProfile } from "@/types/database";

import {
  ChangeOrderPdfDocument,
  type ChangeOrderPdfDocumentProps,
} from "./templates/change-order-pdf";
import {
  InvoicePdfDocument,
  type InvoicePdfDocumentProps,
} from "./templates/invoice-pdf";
import {
  normalizeBankInfo,
  normalizeCitedClauses,
  normalizeLineItems,
} from "./templates/shared";

export const GENERATED_PDFS_BUCKET = "generated-pdfs";

export interface PdfStorageResult {
  storagePath: string;
  buffer: Buffer;
  byteLength: number;
}

export interface GenerateAndStoreOptions {
  /** Opsional: injeksi Supabase client (default: createAdminClient()). */
  supabase?: SupabaseClient;
  /** Opsional: batasi query berdasarkan pemilik dokumen. */
  userId?: string;
  /** Perbarui kolom pdf_storage_path di DB setelah unggah (default: true). */
  updateDbPath?: boolean;
}

export interface GenerateChangeOrderPdfResult extends PdfStorageResult {
  changeOrder: ChangeOrder;
}

export interface GenerateInvoicePdfResult extends PdfStorageResult {
  invoice: Invoice;
}

/**
 * Membersihkan nomor dokumen (mis. CO-202612-001) agar aman dipakai sebagai
 * nama berkas di Supabase Storage dan header Content-Disposition.
 */
export function sanitizePdfDocNumber(docNumber: string): string {
  const cleaned = (docNumber || "dokumen")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 80);

  return cleaned || "dokumen";
}

/**
 * Path standar bucket privat `generated-pdfs`:
 * `{user_id}/{project_id}/{doc_number}.pdf`
 */
export function buildGeneratedPdfStoragePath(
  userId: string,
  projectId: string,
  docNumber: string,
): string {
  const safeDocNumber = sanitizePdfDocNumber(docNumber);
  return `${userId}/${projectId}/${safeDocNumber}.pdf`;
}

export function isValidPdfBuffer(buffer: Uint8Array): boolean {
  return (
    buffer.byteLength >= 5 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d // -
  );
}

/**
 * Merender dokumen Change Order / Addendum menjadi Buffer PDF di sisi server.
 */
export async function renderChangeOrderPdfBuffer(
  data: ChangeOrderPdfDocumentProps,
): Promise<Buffer> {
  const element = createElement(
    ChangeOrderPdfDocument,
    data,
  ) as unknown as ReactElement<DocumentProps>;
  const buffer = await renderToBuffer(element);
  return Buffer.from(buffer);
}

/**
 * Merender dokumen Invoice menjadi Buffer PDF di sisi server.
 */
export async function renderInvoicePdfBuffer(
  data: InvoicePdfDocumentProps,
): Promise<Buffer> {
  const element = createElement(
    InvoicePdfDocument,
    data,
  ) as unknown as ReactElement<DocumentProps>;
  const buffer = await renderToBuffer(element);
  return Buffer.from(buffer);
}

/**
 * Mengunggah Buffer PDF ke bucket privat `generated-pdfs` dengan upsert.
 */
export async function uploadGeneratedPdfBuffer(input: {
  storagePath: string;
  buffer: Buffer;
  supabase?: SupabaseClient;
}): Promise<PdfStorageResult> {
  const client = input.supabase ?? createAdminClient();
  const { error } = await client.storage
    .from(GENERATED_PDFS_BUCKET)
    .upload(input.storagePath, input.buffer, {
      upsert: true,
      contentType: "application/pdf",
      cacheControl: "3600",
    });

  if (error) {
    throw new Error(
      `Gagal mengunggah PDF ke bucket ${GENERATED_PDFS_BUCKET} (${input.storagePath}): ${error.message}`,
    );
  }

  return {
    storagePath: input.storagePath,
    buffer: input.buffer,
    byteLength: input.buffer.byteLength,
  };
}

async function fetchProjectAndProfile(
  client: SupabaseClient,
  projectId: string,
  userId: string,
): Promise<{
  project: Pick<
    Project,
    "id" | "name" | "client_name" | "client_email" | "deadline_date"
  >;
  profile: Pick<
    UserProfile,
    "id" | "full_name" | "business_name" | "email" | "bank_info_json"
  > | null;
  contractRef: string;
}> {
  const [projectRes, profileRes, contractRes] = await Promise.all([
    client
      .from("projects")
      .select("id, name, client_name, client_email, deadline_date")
      .eq("id", projectId)
      .maybeSingle(),
    client
      .from("users_profiles")
      .select("id, full_name, business_name, email, bank_info_json")
      .eq("id", userId)
      .maybeSingle(),
    client
      .from("contract_documents")
      .select("id, locked_at, status")
      .eq("project_id", projectId)
      .eq("status", "ACTIVE_BASELINE")
      .order("locked_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (projectRes.error) {
    throw new Error(`Gagal memuat data proyek: ${projectRes.error.message}`);
  }
  if (!projectRes.data) {
    throw new Error(`Proyek ${projectId} tidak ditemukan.`);
  }
  if (profileRes.error) {
    throw new Error(`Gagal memuat profil freelancer: ${profileRes.error.message}`);
  }

  const contractRow = contractRes.data as { id?: string; locked_at?: string | null } | null;
  const contractRef = contractRow?.id
    ? `KONTRAK-${contractRow.id.slice(0, 8).toUpperCase()}`
    : `PROYEK-${projectId.slice(0, 8).toUpperCase()}`;

  return {
    project: projectRes.data as Pick<
      Project,
      "id" | "name" | "client_name" | "client_email" | "deadline_date"
    >,
    profile: (profileRes.data as Pick<
      UserProfile,
      "id" | "full_name" | "business_name" | "email" | "bank_info_json"
    > | null) ?? null,
    contractRef,
  };
}

/**
 * Mengambil record Change Order dari DB, merender PDF Addendum, mengunggahnya
 * ke Supabase Storage `generated-pdfs`, dan memperbarui `pdf_storage_path`.
 */
export async function generateAndStoreChangeOrderPdf(
  changeOrderId: string,
  options?: GenerateAndStoreOptions,
): Promise<GenerateChangeOrderPdfResult> {
  const client = options?.supabase ?? createAdminClient();
  const shouldUpdateDb = options?.updateDbPath !== false;

  let query = client
    .from("change_orders")
    .select(
      "id, project_id, user_id, approval_request_id, co_number, line_items_json, discount_idr, total_amount_idr, new_deadline_date, cited_clauses_json, pdf_storage_path, status, client_approved_at, client_approval_note, created_at",
    )
    .eq("id", changeOrderId);

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }

  const { data: coData, error: coError } = await query.maybeSingle();
  if (coError) {
    throw new Error(`Gagal membaca change_orders: ${coError.message}`);
  }
  if (!coData) {
    throw new Error(`Change Order ${changeOrderId} tidak ditemukan.`);
  }

  const changeOrder = coData as ChangeOrder;
  const { project, profile, contractRef } = await fetchProjectAndProfile(
    client,
    changeOrder.project_id,
    changeOrder.user_id,
  );

  const props: ChangeOrderPdfDocumentProps = {
    coNumber: changeOrder.co_number,
    issuedAt: changeOrder.created_at,
    status: changeOrder.status,
    freelancer: {
      fullName: profile?.full_name ?? null,
      businessName: profile?.business_name ?? null,
      email: profile?.email ?? null,
      bankInfo: normalizeBankInfo(profile?.bank_info_json),
    },
    client: {
      projectName: project.name,
      clientName: project.client_name,
      clientEmail: project.client_email,
      contractRef,
      originalDeadlineDate: project.deadline_date,
    },
    lineItems: normalizeLineItems(changeOrder.line_items_json),
    discountIdr: changeOrder.discount_idr,
    totalAmountIdr: changeOrder.total_amount_idr,
    newDeadlineDate: changeOrder.new_deadline_date,
    citedClauses: normalizeCitedClauses(changeOrder.cited_clauses_json),
    clientApprovedAt: changeOrder.client_approved_at,
    clientApprovalNote: changeOrder.client_approval_note,
  };

  const buffer = await renderChangeOrderPdfBuffer(props);
  const storagePath = buildGeneratedPdfStoragePath(
    changeOrder.user_id,
    changeOrder.project_id,
    changeOrder.co_number,
  );

  const uploadResult = await uploadGeneratedPdfBuffer({
    storagePath,
    buffer,
    supabase: client,
  });

  if (shouldUpdateDb) {
    const { error: updateError } = await client
      .from("change_orders")
      .update({ pdf_storage_path: storagePath })
      .eq("id", changeOrder.id);

    if (updateError) {
      throw new Error(
        `PDF tersimpan di Storage, namun gagal memperbarui change_orders.pdf_storage_path: ${updateError.message}`,
      );
    }
    changeOrder.pdf_storage_path = storagePath;
  }

  return {
    ...uploadResult,
    changeOrder,
  };
}

/**
 * Mengambil record Invoice dari DB (+ Change Order terkait jika ada), merender
 * PDF Invoice, mengunggahnya ke Supabase Storage `generated-pdfs`, dan
 * memperbarui `pdf_storage_path`.
 */
export async function generateAndStoreInvoicePdf(
  invoiceId: string,
  options?: GenerateAndStoreOptions,
): Promise<GenerateInvoicePdfResult> {
  const client = options?.supabase ?? createAdminClient();
  const shouldUpdateDb = options?.updateDbPath !== false;

  let query = client
    .from("invoices")
    .select(
      "id, project_id, user_id, change_order_id, invoice_number, title, amount_idr, due_date, status, pdf_storage_path, midtrans_order_id, midtrans_payment_url, reminder_count, last_reminded_at, paid_at, created_at",
    )
    .eq("id", invoiceId);

  if (options?.userId) {
    query = query.eq("user_id", options.userId);
  }

  const { data: invData, error: invError } = await query.maybeSingle();
  if (invError) {
    throw new Error(`Gagal membaca invoices: ${invError.message}`);
  }
  if (!invData) {
    throw new Error(`Invoice ${invoiceId} tidak ditemukan.`);
  }

  const invoice = invData as Invoice;
  const [{ project, profile, contractRef }, relatedCoRes] = await Promise.all([
    fetchProjectAndProfile(client, invoice.project_id, invoice.user_id),
    invoice.change_order_id
      ? client
          .from("change_orders")
          .select("co_number, line_items_json, discount_idr")
          .eq("id", invoice.change_order_id)
          .eq("project_id", invoice.project_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (relatedCoRes.error) {
    throw new Error(
      `Gagal membaca Change Order terkait invoice: ${relatedCoRes.error.message}`,
    );
  }

  const relatedCo = relatedCoRes.data as {
    co_number: string;
    line_items_json: unknown;
    discount_idr: number;
  } | null;

  const props: InvoicePdfDocumentProps = {
    invoiceNumber: invoice.invoice_number,
    title: invoice.title,
    issuedAt: invoice.created_at,
    dueDate: invoice.due_date,
    status: invoice.status,
    amountIdr: invoice.amount_idr,
    paidAt: invoice.paid_at,
    freelancer: {
      fullName: profile?.full_name ?? null,
      businessName: profile?.business_name ?? null,
      email: profile?.email ?? null,
      bankInfo: normalizeBankInfo(profile?.bank_info_json),
    },
    client: {
      projectName: project.name,
      clientName: project.client_name,
      clientEmail: project.client_email,
      contractRef,
      originalDeadlineDate: project.deadline_date,
    },
    relatedCoNumber: relatedCo?.co_number ?? null,
    relatedLineItems: relatedCo ? normalizeLineItems(relatedCo.line_items_json) : [],
    relatedDiscountIdr: relatedCo?.discount_idr ?? 0,
    midtransOrderId: invoice.midtrans_order_id,
    midtransPaymentUrl: invoice.midtrans_payment_url,
  };

  const buffer = await renderInvoicePdfBuffer(props);
  const storagePath = buildGeneratedPdfStoragePath(
    invoice.user_id,
    invoice.project_id,
    invoice.invoice_number,
  );

  const uploadResult = await uploadGeneratedPdfBuffer({
    storagePath,
    buffer,
    supabase: client,
  });

  if (shouldUpdateDb) {
    const { error: updateError } = await client
      .from("invoices")
      .update({ pdf_storage_path: storagePath })
      .eq("id", invoice.id);

    if (updateError) {
      throw new Error(
        `PDF tersimpan di Storage, namun gagal memperbarui invoices.pdf_storage_path: ${updateError.message}`,
      );
    }
    invoice.pdf_storage_path = storagePath;
  }

  return {
    ...uploadResult,
    invoice,
  };
}
