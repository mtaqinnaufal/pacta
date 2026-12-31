import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logAuditEvent } from "@/lib/audit";
import { generatePortalToken } from "@/lib/crypto";
import { formatRupiah } from "@/lib/format";
import {
  createMidtransSnapTransaction,
  type MidtransItemDetail,
} from "@/lib/integrations/midtrans";
import { sendClientActionEmail } from "@/lib/integrations/resend";
import {
  generateAndStoreChangeOrderPdf,
  generateAndStoreInvoicePdf,
} from "@/lib/pdf/generate-and-store";
import { asJsonRecord, toJsonValue } from "@/lib/schemas/approval";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AgentRunStatus,
  ApprovalActionType,
  ApprovalRequest,
  ChangeOrder,
  CitedClause,
  ExecutionStatus,
  ExecutionStepKey,
  Invoice,
  Json,
  Project,
} from "@/types/database";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const DEFAULT_INVOICE_DUE_DAYS = 7;

export interface ExecutionEngineOptions {
  supabase?: SupabaseClient;
  userId?: string;
}

export interface ExecutionEngineResult {
  approvalId: string;
  actionType: ApprovalActionType;
  executionStatus: ExecutionStatus;
  agentRunStatus: AgentRunStatus;
  stubMode: boolean;
  summary: string;
  changeOrderId?: string | null;
  invoiceId?: string | null;
}

const CHANGE_ORDER_STEPS: readonly ExecutionStepKey[] = [
  "db_commit",
  "pdf_change_order",
  "pdf_invoice",
  "midtrans_link",
  "resend_email",
];

const OVERDUE_REMINDER_STEPS: readonly ExecutionStepKey[] = [
  "midtrans_link",
  "pdf_invoice",
  "resend_email",
];

const STEP_TOOL_NAMES: Record<ExecutionStepKey, string> = {
  db_commit: "commit_change_order_and_invoice",
  pdf_change_order: "generate_change_order_pdf",
  pdf_invoice: "generate_invoice_pdf",
  midtrans_link: "create_midtrans_payment_link",
  resend_email: "send_client_email",
};

const APPROVAL_COLUMNS =
  "id, agent_run_id, project_id, user_id, action_type, risk_level, status, version, parent_approval_id, proposed_payload_json, final_payload_json, tone_drafts_json, selected_tone, human_feedback, total_amount_idr, execution_status_json, decided_at, created_at";

const PROJECT_COLUMNS =
  "id, user_id, name, client_name, client_email, base_value_idr, pending_addendum_value_idr, deadline_date, status, portal_access_token, created_at, updated_at";

const CHANGE_ORDER_COLUMNS =
  "id, project_id, user_id, approval_request_id, co_number, line_items_json, discount_idr, total_amount_idr, new_deadline_date, cited_clauses_json, pdf_storage_path, status, client_approved_at, client_approval_note, created_at";

const INVOICE_COLUMNS =
  "id, project_id, user_id, change_order_id, invoice_number, title, amount_idr, due_date, status, pdf_storage_path, midtrans_order_id, midtrans_payment_url, reminder_count, last_reminded_at, paid_at, created_at";

function getStepOrder(actionType: ApprovalActionType): readonly ExecutionStepKey[] {
  return actionType === "CHANGE_ORDER"
    ? CHANGE_ORDER_STEPS
    : OVERDUE_REMINDER_STEPS;
}

function wibMonthStamp(date: Date = new Date()): string {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, "0")}`;
}

function wibDatePlusDays(days: number, baseDate: Date = new Date()): string {
  const target = new Date(baseDate.getTime() + days * DAY_MS + WIB_OFFSET_MS);
  return target.toISOString().slice(0, 10);
}

function isValidYmd(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value.trim(),
    )
  );
}

function buildInitialExecutionStatus(
  actionType: ApprovalActionType,
  existingRaw: Json | null | undefined,
  preserveExisting: boolean,
  nowIso: string,
): ExecutionStatus {
  const keys = getStepOrder(actionType);
  const existingRecord = preserveExisting ? asJsonRecord(existingRaw) : {};
  const status: ExecutionStatus = {};

  for (const key of keys) {
    const prev = asJsonRecord(existingRecord[key]);
    const prevStatus = prev.status;
    if (
      preserveExisting &&
      (prevStatus === "SUCCESS" || prevStatus === "FAILED" || prevStatus === "PENDING")
    ) {
      status[key] = {
        status: prevStatus,
        error_message:
          typeof prev.error_message === "string" ? prev.error_message : null,
        updated_at:
          typeof prev.updated_at === "string" ? prev.updated_at : nowIso,
      };
    } else {
      status[key] = {
        status: "PENDING",
        error_message: null,
        updated_at: nowIso,
      };
    }
  }

  return status;
}

function normalizeChangeOrderCitedClauses(
  sourcePayload: Record<string, Json | undefined>,
): CitedClause[] {
  const collected: CitedClause[] = [];
  const seen = new Set<string>();

  const pushUnique = (clause: CitedClause) => {
    const key = `${clause.clause_ref.toLowerCase()}::${clause.verbatim_quote}`;
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(clause);
  };

  if (Array.isArray(sourcePayload.cited_clauses)) {
    for (const raw of sourcePayload.cited_clauses) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const entry = raw as Record<string, unknown>;
      const ref =
        typeof entry.clause_ref === "string" && entry.clause_ref.trim()
          ? entry.clause_ref.trim()
          : "";
      const quote =
        typeof entry.verbatim_quote === "string" && entry.verbatim_quote.trim()
          ? entry.verbatim_quote.trim()
          : "";
      if (!ref && !quote) continue;
      pushUnique({
        clause_ref: ref || "Pasal Kontrak",
        verbatim_quote: quote || "Kutipan pasal belum tersedia.",
        verified:
          typeof entry.verified === "boolean"
            ? entry.verified
            : typeof entry.grounding_verified === "boolean"
              ? entry.grounding_verified
              : undefined,
      });
    }
  }

  if (Array.isArray(sourcePayload.line_items)) {
    for (const raw of sourcePayload.line_items) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const item = raw as Record<string, unknown>;
      const ref =
        typeof item.cited_clause_ref === "string" && item.cited_clause_ref.trim()
          ? item.cited_clause_ref.trim()
          : typeof item.clause_ref === "string" && item.clause_ref.trim()
            ? item.clause_ref.trim()
            : "";
      const quote =
        typeof item.verbatim_quote === "string" && item.verbatim_quote.trim()
          ? item.verbatim_quote.trim()
          : "";
      if (!ref && !quote) continue;
      pushUnique({
        clause_ref: ref || "Pasal Kontrak",
        verbatim_quote: quote || "Kutipan pasal belum tersedia.",
        verified:
          typeof item.grounding_verified === "boolean"
            ? item.grounding_verified
            : undefined,
      });
    }
  }

  return collected;
}

function buildCoLineItemsForStorage(
  sourcePayload: Record<string, Json | undefined>,
): Json {
  if (!Array.isArray(sourcePayload.line_items)) {
    return [];
  }

  const normalized = sourcePayload.line_items
    .filter(
      (entry): entry is Record<string, Json | undefined> =>
        Boolean(entry) && typeof entry === "object" && !Array.isArray(entry),
    )
    .map((item, idx) => {
      const hoursRaw = Number(item.estimated_hours ?? 0);
      const rateRaw = Number(item.hourly_rate_idr ?? 0);
      const estimatedHours = Number.isFinite(hoursRaw) ? Math.max(0, hoursRaw) : 0;
      const hourlyRateIdr = Number.isFinite(rateRaw)
        ? Math.max(0, Math.round(rateRaw))
        : 0;
      const subtotalIdr =
        typeof item.subtotal_idr === "number" && Number.isFinite(item.subtotal_idr)
          ? Math.max(0, Math.round(item.subtotal_idr))
          : Math.round(estimatedHours * hourlyRateIdr);

      const clauseRef =
        typeof item.cited_clause_ref === "string" && item.cited_clause_ref.trim()
          ? item.cited_clause_ref.trim()
          : typeof item.clause_ref === "string" && item.clause_ref.trim()
            ? item.clause_ref.trim()
            : null;

      return {
        id:
          typeof item.item_id === "string" && item.item_id.trim()
            ? item.item_id.trim()
            : `item-${idx + 1}`,
        title:
          typeof item.title === "string" && item.title.trim()
            ? item.title.trim()
            : `Item Tambahan ${idx + 1}`,
        description:
          typeof item.description === "string" && item.description.trim()
            ? item.description.trim()
            : typeof item.title === "string" && item.title.trim()
              ? item.title.trim()
              : `Item Tambahan ${idx + 1}`,
        clause_ref: clauseRef,
        verbatim_quote:
          typeof item.verbatim_quote === "string" ? item.verbatim_quote : null,
        classification:
          typeof item.classification === "string"
            ? item.classification
            : undefined,
        confidence:
          typeof item.confidence_score === "number"
            ? item.confidence_score
            : undefined,
        estimated_hours: estimatedHours,
        hourly_rate_idr: hourlyRateIdr,
        subtotal_idr: subtotalIdr,
      };
    });

  return toJsonValue(normalized);
}

function buildMidtransItemsFromChangeOrder(
  changeOrder: ChangeOrder | null,
): MidtransItemDetail[] {
  if (!changeOrder || !Array.isArray(changeOrder.line_items_json)) {
    return [];
  }

  const items: MidtransItemDetail[] = [];
  for (let i = 0; i < changeOrder.line_items_json.length; i += 1) {
    const raw = changeOrder.line_items_json[i] as unknown as Record<string, unknown>;
    if (!raw || typeof raw !== "object") continue;
    const hours = Number(raw.estimated_hours ?? 0);
    const rate = Number(raw.hourly_rate_idr ?? 0);
    const subtotal =
      typeof raw.subtotal_idr === "number" && Number.isFinite(raw.subtotal_idr)
        ? Math.round(raw.subtotal_idr)
        : Math.round(hours * rate);
    if (!Number.isFinite(subtotal) || subtotal <= 0) continue;

    items.push({
      id:
        typeof raw.id === "string" && raw.id.trim()
          ? raw.id.trim()
          : `CO-ITEM-${i + 1}`,
      price: subtotal,
      quantity: 1,
      name:
        typeof raw.title === "string" && raw.title.trim()
          ? raw.title.trim()
          : typeof raw.description === "string" && raw.description.trim()
            ? raw.description.trim()
            : `Item ${i + 1}`,
    });
  }

  return items;
}

function extractFinalEmailMessage(
  approval: ApprovalRequest,
  projectName: string,
): { subject: string; body: string } {
  const finalObj = asJsonRecord(approval.final_payload_json);
  const finalMessageObj = asJsonRecord(finalObj.final_message);
  const toneDraftsObj = asJsonRecord(approval.tone_drafts_json);
  const toneKey = approval.selected_tone ?? "professional";
  const selectedDraftObj = asJsonRecord(toneDraftsObj[toneKey]);
  const fallbackDraftObj = asJsonRecord(toneDraftsObj.professional);

  const subject =
    (typeof finalMessageObj.subject === "string" && finalMessageObj.subject.trim()) ||
    (typeof selectedDraftObj.subject === "string" && selectedDraftObj.subject.trim()) ||
    (typeof fallbackDraftObj.subject === "string" && fallbackDraftObj.subject.trim()) ||
    (approval.action_type === "CHANGE_ORDER"
      ? `Dokumen Change Order — ${projectName}`
      : `Pengingat Pembayaran Invoice — ${projectName}`);

  const body =
    (typeof finalMessageObj.body === "string" && finalMessageObj.body.trim()) ||
    (typeof selectedDraftObj.body === "string" && selectedDraftObj.body.trim()) ||
    (typeof fallbackDraftObj.body === "string" && fallbackDraftObj.body.trim()) ||
    `Terlampir dokumen resmi untuk proyek ${projectName}. Silakan tinjau detail dan tautan Client Portal di bawah ini.`;

  return { subject, body };
}

async function generateNextSequentialDocNumber(
  admin: SupabaseClient,
  table: "change_orders" | "invoices",
  column: "co_number" | "invoice_number",
  prefix: "CO" | "INV",
  stamp: string,
  offset = 0,
): Promise<string> {
  const basePrefix = `${prefix}-${stamp}-`;
  const { data, error } = await admin
    .from(table)
    .select(column)
    .like(column, `${basePrefix}%`);

  if (error) {
    throw new Error(`Gagal membaca urutan nomor ${table}: ${error.message}`);
  }

  let maxSeq = 0;
  for (const row of (data ?? []) as Array<Record<string, unknown>>) {
    const val = typeof row[column] === "string" ? (row[column] as string) : "";
    const match = val.slice(basePrefix.length).match(/^(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1]!, 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = maxSeq + 1 + offset;
  return `${basePrefix}${String(nextSeq).padStart(3, "0")}`;
}

async function ensureProjectPortalToken(
  client: SupabaseClient,
  project: Project,
): Promise<string> {
  const existing = project.portal_access_token?.trim();
  if (existing && existing.length >= 32) {
    return existing;
  }

  const token = generatePortalToken();
  const { error } = await client
    .from("projects")
    .update({ portal_access_token: token })
    .eq("id", project.id)
    .eq("user_id", project.user_id);

  if (error) {
    throw new Error(`Gagal menyimpan portal_access_token proyek: ${error.message}`);
  }

  project.portal_access_token = token;
  return token;
}

async function persistExecutionStatus(
  client: SupabaseClient,
  approval: ApprovalRequest,
  executionStatus: ExecutionStatus,
): Promise<void> {
  const { error } = await client
    .from("approval_requests")
    .update({
      execution_status_json: executionStatus as unknown as Json,
    })
    .eq("id", approval.id)
    .eq("user_id", approval.user_id);

  if (error) {
    throw new Error(
      `Gagal memperbarui approval_requests.execution_status_json: ${error.message}`,
    );
  }
}

async function getNextToolStepOrder(
  client: SupabaseClient,
  agentRunId: string,
): Promise<number> {
  const { data } = await client
    .from("agent_tool_logs")
    .select("step_order")
    .eq("agent_run_id", agentRunId)
    .order("step_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const current = (data as { step_order?: number } | null)?.step_order ?? 0;
  return current + 1;
}

async function recordExecutionToolLog(input: {
  client: SupabaseClient;
  approval: ApprovalRequest;
  stepOrder: number;
  toolName: string;
  args: Record<string, unknown>;
  result: Record<string, unknown> | null;
  durationMs: number;
  status: "SUCCESS" | "FAILED";
  errorMessage: string | null;
}): Promise<void> {
  const { error } = await input.client.from("agent_tool_logs").insert({
    agent_run_id: input.approval.agent_run_id,
    project_id: input.approval.project_id,
    user_id: input.approval.user_id,
    step_order: input.stepOrder,
    tool_name: input.toolName,
    args_json: toJsonValue(input.args),
    result_json: input.result ? toJsonValue(input.result) : null,
    duration_ms: Math.max(0, Math.round(input.durationMs)),
    status: input.status,
    error_message: input.errorMessage,
  });

  if (error) {
    console.error(
      `Gagal mencatat agent_tool_logs (${input.toolName}):`,
      error.message,
    );
  }
}

async function runExecutionCore(
  approvalId: string,
  options: ExecutionEngineOptions | undefined,
  retryOnlyNonSuccess: boolean,
): Promise<ExecutionEngineResult> {
  const client = options?.supabase ?? createAdminClient();
  const admin = createAdminClient();

  let approvalQuery = client
    .from("approval_requests")
    .select(APPROVAL_COLUMNS)
    .eq("id", approvalId);

  if (options?.userId) {
    approvalQuery = approvalQuery.eq("user_id", options.userId);
  }

  const { data: approvalRow, error: fetchError } = await approvalQuery.maybeSingle();
  if (fetchError) {
    throw new Error(
      `Gagal membaca approval_requests untuk eksekusi: ${fetchError.message}`,
    );
  }
  if (!approvalRow) {
    throw new Error(`Approval request ${approvalId} tidak ditemukan.`);
  }

  const approval = approvalRow as ApprovalRequest;
  if (approval.status !== "APPROVED") {
    throw new Error(
      `Approval request ${approvalId} belum berstatus APPROVED (status saat ini: ${approval.status}).`,
    );
  }

  const [projectRes, profileRes] = await Promise.all([
    client
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("id", approval.project_id)
      .eq("user_id", approval.user_id)
      .maybeSingle(),
    client
      .from("users_profiles")
      .select("business_name, full_name")
      .eq("id", approval.user_id)
      .maybeSingle(),
  ]);

  if (projectRes.error) {
    throw new Error(`Gagal memuat data proyek: ${projectRes.error.message}`);
  }
  if (!projectRes.data) {
    throw new Error(`Proyek ${approval.project_id} tidak ditemukan.`);
  }

  const project = projectRes.data as Project;
  const profileRow = profileRes.data as {
    business_name?: string | null;
    full_name?: string | null;
  } | null;
  const freelancerBusinessName =
    profileRow?.business_name?.trim() || profileRow?.full_name?.trim() || null;

  const nowIso = new Date().toISOString();
  const stepOrder = getStepOrder(approval.action_type);
  const executionStatus = buildInitialExecutionStatus(
    approval.action_type,
    approval.execution_status_json as unknown as Json,
    retryOnlyNonSuccess,
    nowIso,
  );

  // Tandai awal eksekusi di DB secara atomik sebelum menjalankan langkah eksternal.
  await Promise.all([
    persistExecutionStatus(client, approval, executionStatus),
    client
      .from("agent_runs")
      .update({ status: "APPROVED_EXECUTING", error_message: null })
      .eq("id", approval.agent_run_id)
      .eq("user_id", approval.user_id),
  ]);

  let nextToolStepOrder = await getNextToolStepOrder(client, approval.agent_run_id);
  const sourcePayload = {
    ...asJsonRecord(approval.proposed_payload_json),
    ...asJsonRecord(approval.final_payload_json),
  };

  let changeOrder: ChangeOrder | null = null;
  let invoice: Invoice | null = null;
  const executedSummaryParts: string[] = [];

  const runStep = async (
    key: ExecutionStepKey,
    argsForLog: Record<string, unknown>,
    fn: () => Promise<Record<string, unknown>>,
  ): Promise<boolean> => {
    const startMs = performance.now();
    const currentStepOrder = nextToolStepOrder++;
    const toolName = STEP_TOOL_NAMES[key];

    try {
      const result = await fn();
      const durationMs = Math.max(0, Math.round(performance.now() - startMs));
      executionStatus[key] = {
        status: "SUCCESS",
        error_message: null,
        updated_at: new Date().toISOString(),
      };
      await Promise.all([
        persistExecutionStatus(client, approval, executionStatus),
        recordExecutionToolLog({
          client,
          approval,
          stepOrder: currentStepOrder,
          toolName,
          args: argsForLog,
          result,
          durationMs,
          status: "SUCCESS",
          errorMessage: null,
        }),
      ]);
      executedSummaryParts.push(`${key}: SUCCESS`);
      return true;
    } catch (error) {
      const durationMs = Math.max(0, Math.round(performance.now() - startMs));
      const message =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan yang tidak diketahui saat menjalankan langkah eksekusi.";
      executionStatus[key] = {
        status: "FAILED",
        error_message: message,
        updated_at: new Date().toISOString(),
      };
      await Promise.all([
        persistExecutionStatus(client, approval, executionStatus),
        recordExecutionToolLog({
          client,
          approval,
          stepOrder: currentStepOrder,
          toolName,
          args: argsForLog,
          result: null,
          durationMs,
          status: "FAILED",
          errorMessage: message,
        }),
      ]);
      executedSummaryParts.push(`${key}: FAILED (${message})`);
      return false;
    }
  };

  const shouldRun = (key: ExecutionStepKey): boolean => {
    if (!retryOnlyNonSuccess) return true;
    return executionStatus[key]?.status !== "SUCCESS";
  };

  // Preload entitas eksisting (penting untuk partial retry yang melompati db_commit).
  if (approval.action_type === "CHANGE_ORDER") {
    const { data: existingCo } = await client
      .from("change_orders")
      .select(CHANGE_ORDER_COLUMNS)
      .eq("approval_request_id", approval.id)
      .eq("user_id", approval.user_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingCo) {
      changeOrder = existingCo as ChangeOrder;
      const { data: existingInv } = await client
        .from("invoices")
        .select(INVOICE_COLUMNS)
        .eq("change_order_id", changeOrder.id)
        .eq("user_id", approval.user_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingInv) {
        invoice = existingInv as Invoice;
      }
    }

    // ---------- 1. db_commit ----------
    if (shouldRun("db_commit")) {
      const ok = await runStep(
        "db_commit",
        {
          approval_id: approval.id,
          project_id: project.id,
          action_type: approval.action_type,
        },
        async () => {
          const portalToken = await ensureProjectPortalToken(client, project);
          let reusedExistingCo = false;
          let reusedExistingInv = false;

          if (!changeOrder) {
            const stamp = wibMonthStamp();
            const discountRaw = Number(sourcePayload.discount_idr ?? 0);
            const discountIdr = Number.isFinite(discountRaw)
              ? Math.max(0, Math.round(discountRaw))
              : 0;
            const totalRaw = Number(
              approval.total_amount_idr ?? sourcePayload.total_amount_idr ?? 0,
            );
            const totalAmountIdr = Number.isFinite(totalRaw)
              ? Math.max(0, Math.round(totalRaw))
              : 0;
            const newDeadlineDate = isValidYmd(sourcePayload.new_deadline_date)
              ? sourcePayload.new_deadline_date.trim()
              : null;
            const lineItemsJson = buildCoLineItemsForStorage(sourcePayload);
            const citedClauses = normalizeChangeOrderCitedClauses(sourcePayload);

            let insertedCo: ChangeOrder | null = null;
            let lastCoError: string | null = null;

            for (let attempt = 0; attempt < 5; attempt += 1) {
              const coNumber = await generateNextSequentialDocNumber(
                admin,
                "change_orders",
                "co_number",
                "CO",
                stamp,
                attempt,
              );
              const { data: coData, error: coErr } = await client
                .from("change_orders")
                .insert({
                  project_id: project.id,
                  user_id: approval.user_id,
                  approval_request_id: approval.id,
                  co_number: coNumber,
                  line_items_json: lineItemsJson,
                  discount_idr: discountIdr,
                  total_amount_idr: totalAmountIdr,
                  new_deadline_date: newDeadlineDate,
                  cited_clauses_json: toJsonValue(citedClauses),
                  status: "ISSUED",
                })
                .select(CHANGE_ORDER_COLUMNS)
                .single();

              if (!coErr && coData) {
                insertedCo = coData as ChangeOrder;
                break;
              }
              lastCoError = coErr?.message ?? "Insert change_orders gagal.";
              if (coErr?.code !== "23505") {
                throw new Error(`Gagal menyimpan change_orders: ${lastCoError}`);
              }
            }

            if (!insertedCo) {
              throw new Error(
                `Gagal menghasilkan nomor unik change_orders setelah 5 percobaan: ${lastCoError ?? "unknown"}`,
              );
            }

            changeOrder = insertedCo;

            // Tambah pending_addendum_value_idr proyek secara aman hanya saat CO baru dibuat.
            const { data: latestProject } = await client
              .from("projects")
              .select("pending_addendum_value_idr")
              .eq("id", project.id)
              .eq("user_id", project.user_id)
              .maybeSingle();

            const currentPending = Math.max(
              0,
              Math.round(
                Number(
                  (latestProject as { pending_addendum_value_idr?: number } | null)
                    ?.pending_addendum_value_idr ?? project.pending_addendum_value_idr,
                ),
              ),
            );
            const nextPending = currentPending + totalAmountIdr;

            const { error: projUpdateErr } = await client
              .from("projects")
              .update({
                pending_addendum_value_idr: nextPending,
                updated_at: new Date().toISOString(),
              })
              .eq("id", project.id)
              .eq("user_id", project.user_id);

            if (projUpdateErr) {
              throw new Error(
                `Change Order tersimpan, namun gagal memperbarui pending_addendum_value_idr proyek: ${projUpdateErr.message}`,
              );
            }
            project.pending_addendum_value_idr = nextPending;
          } else {
            reusedExistingCo = true;
          }

          if (!invoice) {
            const stamp = wibMonthStamp();
            const dueDate = isValidYmd(sourcePayload.due_date)
              ? sourcePayload.due_date.trim()
              : wibDatePlusDays(DEFAULT_INVOICE_DUE_DAYS);

            let insertedInv: Invoice | null = null;
            let lastInvError: string | null = null;

            for (let attempt = 0; attempt < 5; attempt += 1) {
              const invoiceNumber = await generateNextSequentialDocNumber(
                admin,
                "invoices",
                "invoice_number",
                "INV",
                stamp,
                attempt,
              );
              const { data: invData, error: invErr } = await client
                .from("invoices")
                .insert({
                  project_id: project.id,
                  user_id: approval.user_id,
                  change_order_id: changeOrder.id,
                  invoice_number: invoiceNumber,
                  title: `Tagihan ${changeOrder.co_number} — ${project.name}`,
                  amount_idr: changeOrder.total_amount_idr,
                  due_date: dueDate,
                  status: "UNPAID",
                  reminder_count: 0,
                })
                .select(INVOICE_COLUMNS)
                .single();

              if (!invErr && invData) {
                insertedInv = invData as Invoice;
                break;
              }
              lastInvError = invErr?.message ?? "Insert invoices gagal.";
              if (invErr?.code !== "23505") {
                throw new Error(`Gagal menyimpan invoices: ${lastInvError}`);
              }
            }

            if (!insertedInv) {
              throw new Error(
                `Gagal menghasilkan nomor unik invoices setelah 5 percobaan: ${lastInvError ?? "unknown"}`,
              );
            }

            invoice = insertedInv;
          } else {
            reusedExistingInv = true;
          }

          return {
            change_order_id: changeOrder.id,
            co_number: changeOrder.co_number,
            invoice_id: invoice.id,
            invoice_number: invoice.invoice_number,
            total_amount_idr: changeOrder.total_amount_idr,
            due_date: invoice.due_date,
            reused_existing_change_order: reusedExistingCo,
            reused_existing_invoice: reusedExistingInv,
            portal_token_present: Boolean(portalToken),
          };
        },
      );

      // Langkah dependen tidak dapat berjalan jika db_commit gagal.
      if (!ok) {
        return finalizeExecution({
          client,
          approval,
          executionStatus,
          stepOrder,
          executedSummaryParts,
          changeOrderId: changeOrder?.id ?? null,
          invoiceId: invoice?.id ?? null,
        });
      }
    }

    if (!changeOrder || !invoice) {
      executionStatus.db_commit = {
        status: "FAILED",
        error_message:
          "Data Change Order atau Invoice tidak ditemukan; jalankan ulang langkah db_commit.",
        updated_at: new Date().toISOString(),
      };
      await persistExecutionStatus(client, approval, executionStatus);
      return finalizeExecution({
        client,
        approval,
        executionStatus,
        stepOrder,
        executedSummaryParts,
        changeOrderId: changeOrder?.id ?? null,
        invoiceId: invoice?.id ?? null,
      });
    }

    const activeCo = changeOrder;
    const activeInv = invoice;

    // ---------- 2. pdf_change_order ----------
    if (shouldRun("pdf_change_order")) {
      await runStep(
        "pdf_change_order",
        { change_order_id: activeCo.id, co_number: activeCo.co_number },
        async () => {
          const pdfResult = await generateAndStoreChangeOrderPdf(activeCo.id, {
            supabase: client,
            userId: approval.user_id,
          });
          activeCo.pdf_storage_path = pdfResult.storagePath;
          return {
            change_order_id: activeCo.id,
            storage_path: pdfResult.storagePath,
            byte_length: pdfResult.byteLength,
          };
        },
      );
    }

    // ---------- 3. pdf_invoice ----------
    if (shouldRun("pdf_invoice")) {
      await runStep(
        "pdf_invoice",
        { invoice_id: activeInv.id, invoice_number: activeInv.invoice_number },
        async () => {
          const pdfResult = await generateAndStoreInvoicePdf(activeInv.id, {
            supabase: client,
            userId: approval.user_id,
          });
          activeInv.pdf_storage_path = pdfResult.storagePath;
          return {
            invoice_id: activeInv.id,
            storage_path: pdfResult.storagePath,
            byte_length: pdfResult.byteLength,
          };
        },
      );
    }

    // ---------- 4. midtrans_link ----------
    if (shouldRun("midtrans_link")) {
      await runStep(
        "midtrans_link",
        {
          invoice_id: activeInv.id,
          invoice_number: activeInv.invoice_number,
          amount_idr: activeInv.amount_idr,
        },
        async () => {
          if (activeInv.midtrans_payment_url?.trim()) {
            return {
              invoice_id: activeInv.id,
              midtrans_order_id: activeInv.midtrans_order_id,
              midtrans_payment_url: activeInv.midtrans_payment_url,
              skipped_existing: true,
            };
          }

          const portalToken = await ensureProjectPortalToken(client, project);
          const appUrl = (
            process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"
          ).replace(/\/+$/, "");

          const snap = await createMidtransSnapTransaction({
            invoiceNumber: activeInv.invoice_number,
            grossAmountIdr: activeInv.amount_idr,
            title: activeInv.title,
            itemDetails: buildMidtransItemsFromChangeOrder(activeCo),
            discountIdr: activeCo.discount_idr,
            customerName: project.client_name,
            customerEmail: project.client_email,
            finishRedirectUrl: `${appUrl}/portal/${encodeURIComponent(portalToken)}`,
          });

          const { error: invUpdateErr } = await client
            .from("invoices")
            .update({
              midtrans_order_id: snap.order_id,
              midtrans_payment_url: snap.redirect_url,
            })
            .eq("id", activeInv.id)
            .eq("user_id", approval.user_id);

          if (invUpdateErr) {
            throw new Error(
              `Link Midtrans berhasil dibuat, namun gagal menyimpan ke invoices: ${invUpdateErr.message}`,
            );
          }

          activeInv.midtrans_order_id = snap.order_id;
          activeInv.midtrans_payment_url = snap.redirect_url;

          return {
            invoice_id: activeInv.id,
            midtrans_order_id: snap.order_id,
            midtrans_payment_url: snap.redirect_url,
            skipped_existing: false,
          };
        },
      );
    }

    // ---------- 5. resend_email ----------
    const coPrereqsOk =
      executionStatus.db_commit?.status === "SUCCESS" &&
      executionStatus.pdf_change_order?.status === "SUCCESS" &&
      executionStatus.pdf_invoice?.status === "SUCCESS" &&
      executionStatus.midtrans_link?.status === "SUCCESS";

    if (shouldRun("resend_email") && coPrereqsOk) {
      await runStep(
        "resend_email",
        {
          invoice_id: activeInv.id,
          change_order_id: activeCo.id,
          original_recipient: project.client_email,
        },
        async () => {
          const portalToken = await ensureProjectPortalToken(client, project);
          const { subject, body } = extractFinalEmailMessage(approval, project.name);

          const emailResult = await sendClientActionEmail({
            actionType: "CHANGE_ORDER",
            recipientEmail: project.client_email,
            clientName: project.client_name,
            projectName: project.name,
            subject,
            body,
            amountIdr: activeInv.amount_idr,
            invoiceId: activeInv.id,
            invoiceNumber: activeInv.invoice_number,
            changeOrderId: activeCo.id,
            coNumber: activeCo.co_number,
            dueDate: activeInv.due_date,
            newDeadlineDate: activeCo.new_deadline_date,
            portalAccessToken: portalToken,
            midtransPaymentUrl: activeInv.midtrans_payment_url,
            freelancerBusinessName,
          });

          await logAuditEvent({
            userId: approval.user_id,
            projectId: project.id,
            actorType: "SYSTEM",
            actionCode: "EMAIL_SENT",
            summary: `Email Change Order ${activeCo.co_number} & Invoice ${activeInv.invoice_number} terkirim ke ${emailResult.to}${emailResult.redirectedByOverride ? ` (dialihkan dari ${emailResult.originalRecipient ?? "-"})` : ""}.`,
            metadata: {
              approval_request_id: approval.id,
              change_order_id: activeCo.id,
              invoice_id: activeInv.id,
              resend_id: emailResult.id,
              to: emailResult.to,
              original_recipient: emailResult.originalRecipient,
              redirected_by_override: emailResult.redirectedByOverride,
            },
            supabase: client,
          });

          return {
            resend_id: emailResult.id,
            to: emailResult.to,
            original_recipient: emailResult.originalRecipient,
            redirected_by_override: emailResult.redirectedByOverride,
            subject: emailResult.subject,
          };
        },
      );
    }
  } else {
    // =========================================================================
    // OVERDUE_REMINDER (3 langkah: midtrans_link -> pdf_invoice -> resend_email)
    // =========================================================================
    const rawInvoiceId = sourcePayload.invoice_id;
    if (!isUuid(rawInvoiceId)) {
      const msg = "Payload OVERDUE_REMINDER tidak menyertakan invoice_id UUID yang valid.";
      executionStatus.midtrans_link = {
        status: "FAILED",
        error_message: msg,
        updated_at: new Date().toISOString(),
      };
      await persistExecutionStatus(client, approval, executionStatus);
      return finalizeExecution({
        client,
        approval,
        executionStatus,
        stepOrder,
        executedSummaryParts: [msg],
      });
    }

    const { data: invoiceRow, error: invFetchError } = await client
      .from("invoices")
      .select(INVOICE_COLUMNS)
      .eq("id", rawInvoiceId)
      .eq("project_id", project.id)
      .eq("user_id", approval.user_id)
      .maybeSingle();

    if (invFetchError || !invoiceRow) {
      const msg = invFetchError
        ? `Gagal memuat invoice overdue: ${invFetchError.message}`
        : `Invoice overdue (${rawInvoiceId}) tidak ditemukan pada proyek ini.`;
      executionStatus.midtrans_link = {
        status: "FAILED",
        error_message: msg,
        updated_at: new Date().toISOString(),
      };
      await persistExecutionStatus(client, approval, executionStatus);
      return finalizeExecution({
        client,
        approval,
        executionStatus,
        stepOrder,
        executedSummaryParts: [msg],
      });
    }

    invoice = invoiceRow as Invoice;
    const activeInv = invoice;

    // ---------- 1. midtrans_link ----------
    if (shouldRun("midtrans_link")) {
      await runStep(
        "midtrans_link",
        {
          invoice_id: activeInv.id,
          invoice_number: activeInv.invoice_number,
          amount_idr: activeInv.amount_idr,
        },
        async () => {
          if (activeInv.midtrans_payment_url?.trim()) {
            return {
              invoice_id: activeInv.id,
              midtrans_order_id: activeInv.midtrans_order_id,
              midtrans_payment_url: activeInv.midtrans_payment_url,
              skipped_existing: true,
            };
          }

          const portalToken = await ensureProjectPortalToken(client, project);
          const appUrl = (
            process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"
          ).replace(/\/+$/, "");

          const snap = await createMidtransSnapTransaction({
            invoiceNumber: activeInv.invoice_number,
            grossAmountIdr: activeInv.amount_idr,
            title: activeInv.title,
            customerName: project.client_name,
            customerEmail: project.client_email,
            finishRedirectUrl: `${appUrl}/portal/${encodeURIComponent(portalToken)}`,
          });

          const { error: invUpdateErr } = await client
            .from("invoices")
            .update({
              midtrans_order_id: snap.order_id,
              midtrans_payment_url: snap.redirect_url,
            })
            .eq("id", activeInv.id)
            .eq("user_id", approval.user_id);

          if (invUpdateErr) {
            throw new Error(
              `Link Midtrans berhasil dibuat, namun gagal menyimpan ke invoices: ${invUpdateErr.message}`,
            );
          }

          activeInv.midtrans_order_id = snap.order_id;
          activeInv.midtrans_payment_url = snap.redirect_url;

          return {
            invoice_id: activeInv.id,
            midtrans_order_id: snap.order_id,
            midtrans_payment_url: snap.redirect_url,
            skipped_existing: false,
          };
        },
      );
    }

    // ---------- 2. pdf_invoice ----------
    if (shouldRun("pdf_invoice")) {
      await runStep(
        "pdf_invoice",
        { invoice_id: activeInv.id, invoice_number: activeInv.invoice_number },
        async () => {
          const pdfResult = await generateAndStoreInvoicePdf(activeInv.id, {
            supabase: client,
            userId: approval.user_id,
          });
          activeInv.pdf_storage_path = pdfResult.storagePath;
          return {
            invoice_id: activeInv.id,
            storage_path: pdfResult.storagePath,
            byte_length: pdfResult.byteLength,
          };
        },
      );
    }

    // ---------- 3. resend_email ----------
    const overduePrereqsOk =
      executionStatus.midtrans_link?.status === "SUCCESS" &&
      executionStatus.pdf_invoice?.status === "SUCCESS";

    if (shouldRun("resend_email") && overduePrereqsOk) {
      await runStep(
        "resend_email",
        {
          invoice_id: activeInv.id,
          invoice_number: activeInv.invoice_number,
          original_recipient: project.client_email,
        },
        async () => {
          const portalToken = await ensureProjectPortalToken(client, project);
          const { subject, body } = extractFinalEmailMessage(approval, project.name);
          const nextReminderCount = Math.max(0, activeInv.reminder_count ?? 0) + 1;

          const emailResult = await sendClientActionEmail({
            actionType: "OVERDUE_REMINDER",
            recipientEmail: project.client_email,
            clientName: project.client_name,
            projectName: project.name,
            subject,
            body,
            amountIdr: activeInv.amount_idr,
            invoiceId: activeInv.id,
            invoiceNumber: activeInv.invoice_number,
            dueDate: activeInv.due_date,
            portalAccessToken: portalToken,
            midtransPaymentUrl: activeInv.midtrans_payment_url,
            reminderCountAfterSend: nextReminderCount,
            freelancerBusinessName,
          });

          const remindedAt = new Date().toISOString();
          const { error: reminderUpdateErr } = await client
            .from("invoices")
            .update({
              reminder_count: nextReminderCount,
              last_reminded_at: remindedAt,
            })
            .eq("id", activeInv.id)
            .eq("user_id", approval.user_id);

          if (reminderUpdateErr) {
            throw new Error(
              `Email pengingat terkirim, namun gagal memperbarui reminder_count pada invoice: ${reminderUpdateErr.message}`,
            );
          }

          activeInv.reminder_count = nextReminderCount;
          activeInv.last_reminded_at = remindedAt;

          await logAuditEvent({
            userId: approval.user_id,
            projectId: project.id,
            actorType: "SYSTEM",
            actionCode: "OVERDUE_REMINDER_SENT",
            summary: `Pengingat ke-${nextReminderCount} untuk invoice ${activeInv.invoice_number} (${formatRupiah(activeInv.amount_idr)}) terkirim ke ${emailResult.to}${emailResult.redirectedByOverride ? ` (dialihkan dari ${emailResult.originalRecipient ?? "-"})` : ""}.`,
            metadata: {
              approval_request_id: approval.id,
              invoice_id: activeInv.id,
              invoice_number: activeInv.invoice_number,
              reminder_count: nextReminderCount,
              last_reminded_at: remindedAt,
              resend_id: emailResult.id,
              to: emailResult.to,
              original_recipient: emailResult.originalRecipient,
              redirected_by_override: emailResult.redirectedByOverride,
            },
            supabase: client,
          });

          return {
            resend_id: emailResult.id,
            to: emailResult.to,
            original_recipient: emailResult.originalRecipient,
            redirected_by_override: emailResult.redirectedByOverride,
            reminder_count: nextReminderCount,
            last_reminded_at: remindedAt,
          };
        },
      );
    }
  }

  return finalizeExecution({
    client,
    approval,
    executionStatus,
    stepOrder,
    executedSummaryParts,
    changeOrderId: changeOrder?.id ?? null,
    invoiceId: invoice?.id ?? null,
  });
}

async function finalizeExecution(input: {
  client: SupabaseClient;
  approval: ApprovalRequest;
  executionStatus: ExecutionStatus;
  stepOrder: readonly ExecutionStepKey[];
  executedSummaryParts: string[];
  changeOrderId?: string | null;
  invoiceId?: string | null;
}): Promise<ExecutionEngineResult> {
  const { client, approval, executionStatus, stepOrder } = input;
  const completedCount = stepOrder.filter(
    (key) => executionStatus[key]?.status === "SUCCESS",
  ).length;
  const failedSteps = stepOrder.filter(
    (key) => executionStatus[key]?.status === "FAILED",
  );
  const allSucceeded = completedCount === stepOrder.length;

  const agentRunStatus: AgentRunStatus = allSucceeded
    ? "COMPLETED"
    : "PARTIAL_FAILED";
  const nowIso = new Date().toISOString();

  const summary = allSucceeded
    ? `Seluruh ${stepOrder.length} langkah eksekusi ${approval.action_type} berhasil diselesaikan.`
    : failedSteps.length > 0
      ? `Eksekusi selesai sebagian (${completedCount}/${stepOrder.length} langkah SUCCESS). Langkah gagal: ${failedSteps.join(", ")}.`
      : `Eksekusi tertahan (${completedCount}/${stepOrder.length} langkah SUCCESS).`;

  const runErrorMessage = allSucceeded
    ? null
    : failedSteps
        .map(
          (key) =>
            `${key}: ${executionStatus[key]?.error_message ?? "gagal tanpa detail"}`,
        )
        .join(" | ");

  const { error: runUpdateErr } = await client
    .from("agent_runs")
    .update({
      status: agentRunStatus,
      error_message: runErrorMessage,
      ...(allSucceeded ? { completed_at: nowIso } : {}),
    })
    .eq("id", approval.agent_run_id)
    .eq("user_id", approval.user_id);

  if (runUpdateErr) {
    console.error(
      `Gagal memperbarui status akhir agent_runs (${agentRunStatus}):`,
      runUpdateErr.message,
    );
  }

  if (allSucceeded) {
    await logAuditEvent({
      userId: approval.user_id,
      projectId: approval.project_id,
      actorType: "SYSTEM",
      actionCode: "EXECUTION_COMPLETED",
      summary: `Seluruh langkah eksekusi F4 (${approval.action_type}) selesai tanpa galat (${stepOrder.length}/${stepOrder.length} SUCCESS).`,
      metadata: {
        approval_request_id: approval.id,
        agent_run_id: approval.agent_run_id,
        action_type: approval.action_type,
        change_order_id: input.changeOrderId ?? null,
        invoice_id: input.invoiceId ?? null,
      },
      supabase: client,
    }).catch((err: unknown) => {
      console.error("Gagal mencatat audit_logs EXECUTION_COMPLETED:", err);
    });
  }

  return {
    approvalId: approval.id,
    actionType: approval.action_type,
    executionStatus,
    agentRunStatus,
    stubMode: false,
    summary,
    changeOrderId: input.changeOrderId ?? null,
    invoiceId: input.invoiceId ?? null,
  };
}

/**
 * Menjalankan seluruh rangkaian eksekusi pasca-persetujuan HITL untuk
 * `CHANGE_ORDER` (5 langkah) atau `OVERDUE_REMINDER` (3 langkah).
 */
export async function executeApprovedAction(
  approvalId: string,
  options?: ExecutionEngineOptions,
): Promise<ExecutionEngineResult> {
  return runExecutionCore(approvalId, options, false);
}

/**
 * Mengulangi hanya langkah eksekusi yang belum berstatus `SUCCESS`
 * (`FAILED` atau `PENDING`) secara berurutan tanpa menduplikasi data.
 */
export async function retryFailedExecutionSteps(
  approvalId: string,
  options?: ExecutionEngineOptions,
): Promise<ExecutionEngineResult> {
  return runExecutionCore(approvalId, options, true);
}
