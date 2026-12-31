import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { tool } from "ai";
import { z } from "zod";

import { verifyClauseGrounding } from "@/lib/ai/grounding";
import { logAuditEvent } from "@/lib/audit";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import {
  isBillableClassification,
  RawAuditItemSchema,
  ToneDraftsSchema,
  type AuditItem,
  type AuditResultSummary,
  type AuditStreamEvent,
  type ClientRequestSourceValue,
  type DeterministicQuote,
  type DeterministicQuoteLineItem,
  type RawAuditItem,
  type RevisionSnapshot,
  type ToneDraftsValue,
} from "@/lib/schemas/audit";
import type {
  ApprovalRequestStatus,
  ChangeOrder,
  ContractClause,
  ContractDocument,
  Json,
  Project,
} from "@/types/database";

const MS_PER_DAY = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const WORK_HOURS_PER_DAY = 6;

const CONTRACT_DOCUMENT_COLUMNS =
  "id, project_id, user_id, storage_path, raw_text, revision_limit, revisions_used, overtime_hourly_rate_idr, payment_terms_json, status, locked_at, created_at";

const CONTRACT_CLAUSE_COLUMNS =
  "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at";

const CHANGE_ORDER_COLUMNS =
  "id, co_number, total_amount_idr, new_deadline_date, status, created_at";

export type ChangeOrderSummary = Pick<
  ChangeOrder,
  "id" | "co_number" | "total_amount_idr" | "new_deadline_date" | "status" | "created_at"
>;

export interface CalculateDeterministicQuoteInput {
  items: ReadonlyArray<RawAuditItem | AuditItem>;
  hourlyRateIdr: number;
  hourlyRateSource?: "CONTRACT_OVERTIME_RATE" | "PROFILE_DEFAULT_RATE";
  currentDeadlineDate: string | null;
}

function toJsonValue(value: unknown): Json {
  if (value === undefined || value === null) {
    return null;
  }
  return JSON.parse(JSON.stringify(value)) as Json;
}

function todayWibDateOnly(): string {
  return new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Menambahkan `workdays` hari kerja (melewati Sabtu & Minggu) ke tanggal YYYY-MM-DD.
 */
export function addWorkdaysToDate(
  startDateYmd: string,
  workdays: number,
): string {
  const safeWorkdays = Math.max(0, Math.floor(workdays));
  if (safeWorkdays === 0) {
    return startDateYmd;
  }

  const [year, month, day] = startDateYmd.split("-").map(Number);
  if (!year || !month || !day) {
    return addWorkdaysToDate(todayWibDateOnly(), safeWorkdays);
  }

  let timestamp = Date.UTC(year, month - 1, day);
  let remaining = safeWorkdays;

  while (remaining > 0) {
    timestamp += MS_PER_DAY;
    const weekday = new Date(timestamp).getUTCDay();
    // 0 = Minggu, 6 = Sabtu
    if (weekday !== 0 && weekday !== 6) {
      remaining -= 1;
    }
  }

  return new Date(timestamp).toISOString().slice(0, 10);
}

function isAuditItem(item: RawAuditItem | AuditItem): item is AuditItem {
  return "grounding_verified" in item;
}

/**
 * Perhitungan quote Change Order secara 100% deterministik di TypeScript.
 * BUKAN tebakan mental LLM.
 */
export function calculateDeterministicQuote({
  items,
  hourlyRateIdr,
  hourlyRateSource = "CONTRACT_OVERTIME_RATE",
  currentDeadlineDate,
}: CalculateDeterministicQuoteInput): DeterministicQuote {
  const safeRate = Math.max(0, Math.round(hourlyRateIdr));
  const lineItems: DeterministicQuoteLineItem[] = [];

  for (const item of items) {
    const safeHours = Number.isFinite(item.estimated_hours)
      ? Math.max(0, Math.round(item.estimated_hours * 100) / 100)
      : 0;

    if (!isBillableClassification(item.classification) || safeHours <= 0) {
      continue;
    }

    const subtotalIdr = Math.round(safeHours * safeRate);
    lineItems.push({
      item_id: item.id,
      title: item.title,
      description: item.summary,
      classification: item.classification,
      cited_clause_ref: item.cited_clause_ref,
      verbatim_quote: item.verbatim_quote,
      confidence_score: item.confidence_score,
      grounding_verified: isAuditItem(item) ? item.grounding_verified : false,
      grounding_warning: isAuditItem(item) ? item.grounding_warning : null,
      estimated_hours: safeHours,
      hourly_rate_idr: safeRate,
      subtotal_idr: subtotalIdr,
    });
  }

  const rawTotalHours = lineItems.reduce(
    (sum, line) => sum + line.estimated_hours,
    0,
  );
  const totalHours = Math.round(rawTotalHours * 100) / 100;
  const totalAmountIdr = lineItems.reduce(
    (sum, line) => sum + line.subtotal_idr,
    0,
  );
  const addedWorkdays =
    totalHours > 0 ? Math.ceil(totalHours / WORK_HOURS_PER_DAY) : 0;

  const baseDeadline = currentDeadlineDate ?? todayWibDateOnly();
  const newDeadlineDate =
    addedWorkdays > 0
      ? addWorkdaysToDate(baseDeadline, addedWorkdays)
      : currentDeadlineDate;

  return {
    hourly_rate_idr: safeRate,
    hourly_rate_source: hourlyRateSource,
    current_deadline_date: currentDeadlineDate,
    line_items: lineItems,
    total_hours: totalHours,
    total_amount_idr: totalAmountIdr,
    added_workdays: addedWorkdays,
    new_deadline_date: newDeadlineDate,
    workday_rule: `${WORK_HOURS_PER_DAY} jam efektif per hari kerja (Sabtu & Minggu dilewati)`,
  };
}

/**
 * Fallback draf 3 nada Bahasa Indonesia berbasis bukti kontrak bila safety net
 * server-side perlu membuat `approval_requests` tanpa output nada dari LLM.
 */
export function buildFallbackToneDrafts({
  projectName,
  clientName,
  items,
  quote,
}: {
  projectName: string;
  clientName: string;
  items: ReadonlyArray<AuditItem>;
  quote: DeterministicQuote;
}): ToneDraftsValue {
  const billableItems = items.filter(
    (item) =>
      isBillableClassification(item.classification) || !item.grounding_verified,
  );

  const clauseRefs = Array.from(
    new Set(
      billableItems
        .map((item) => item.cited_clause_ref?.trim())
        .filter((ref): ref is string => Boolean(ref)),
    ),
  );
  const clauseText =
    clauseRefs.length > 0 ? clauseRefs.join(", ") : "kesepakatan kontrak awal";

  const itemBullets = billableItems
    .map((item, idx) => {
      const refSuffix = item.cited_clause_ref
        ? ` (rujukan: ${item.cited_clause_ref})`
        : "";
      return `${idx + 1}. ${item.title}${refSuffix} — estimasi ${item.estimated_hours} jam`;
    })
    .join("\n");

  const deadlineText = quote.new_deadline_date
    ? formatDateWIB(`${quote.new_deadline_date}T00:00:00+07:00`)
    : "menyesuaikan konfirmasi jadwal";
  const formattedTotal = formatRupiah(quote.total_amount_idr);
  const formattedRate = formatRupiah(quote.hourly_rate_idr);

  return {
    warm: {
      subject: `Tindak Lanjut Permintaan Tambahan — ${projectName}`,
      body: `Halo ${clientName},\n\nTerima kasih banyak atas masukannya untuk proyek ${projectName}. Kami senang bisa membantu mewujudkan ide-ide baru agar hasilnya makin maksimal.\n\nSetelah kami cek bersama kesepakatan kontrak (${clauseText}), terdapat permintaan yang berada di luar ruang lingkup awal:\n${itemBullets}\n\nAgar kita tetap enak berkolaborasi dan jadwal utama terjaga, pekerjaan tambahan ini dapat kami siapkan melalui Change Order terpisah dengan estimasi ${quote.total_hours} jam (${formattedRate}/jam) = ${formattedTotal}, dan penyesuaian tenggat menjadi sekitar ${deadlineText} (+${quote.added_workdays} hari kerja).\n\nKalau sudah oke, kami bisa langsung kirimkan dokumen Change Order resminya. Terima kasih atas pengertiannya!`,
    },
    professional: {
      subject: `Usulan Change Order: ${projectName}`,
      body: `Yth. ${clientName},\n\nMenindaklanjuti permintaan terbaru pada proyek ${projectName}, kami telah melakukan evaluasi terhadap ruang lingkup kontrak aktif (${clauseText}). Berikut butir yang berada di luar lingkup awal atau memerlukan klarifikasi tambahan:\n${itemBullets}\n\nBerdasarkan tarif lembur/pekerjaan tambahan yang berlaku (${formattedRate}/jam), rincian usulan Change Order adalah:\n- Total estimasi usaha: ${quote.total_hours} jam\n- Estimasi biaya tambahan: ${formattedTotal}\n- Dampak jadwal: +${quote.added_workdays} hari kerja (estimasi tenggat baru: ${deadlineText})\n\nMohon konfirmasi apakah Anda ingin kami memproses Change Order tersebut agar pengerjaan dapat segera dijadwalkan.`,
    },
    firm: {
      subject: `Konfirmasi Perubahan Ruang Lingkup & Biaya — ${projectName}`,
      body: `Yth. ${clientName},\n\nMengacu pada ketentuan kontrak kerja proyek ${projectName} (${clauseText}), item berikut berada di luar ruang lingkup dan/atau kuota revisi yang disepakati:\n${itemBullets}\n\nSesuai perjanjian, pekerjaan di luar ruang lingkup hanya dapat dikerjakan setelah Change Order disetujui tertulis. Estimasi resmi untuk tambahan tersebut adalah ${formattedTotal} (${quote.total_hours} jam x ${formattedRate}/jam) dengan tambahan waktu +${quote.added_workdays} hari kerja (target selesai baru: ${deadlineText}).\n\nPekerjaan pada item tambahan di atas belum akan dimulai sebelum Change Order disetujui. Silakan konfirmasi keputusan Anda.`,
    },
  };
}

export interface AuditToolState {
  contractDocument: ContractDocument | null;
  contractClauses: ContractClause[];
  revisionInfo: RevisionSnapshot | null;
  changeOrderHistory: ChangeOrderSummary[];
  hourlyRateIdr: number;
  hourlyRateSource: "CONTRACT_OVERTIME_RATE" | "PROFILE_DEFAULT_RATE";
  currentDeadlineDate: string | null;
  lastQuote: DeterministicQuote | null;
  lastVerifiedItems: AuditItem[] | null;
  pausedApprovalId: string | null;
  pausedApprovalStatus: ApprovalRequestStatus | null;
  pausedToneDrafts: ToneDraftsValue | null;
  pausedSummary: string | null;
  nextStepOrder: number;
  toolLogsCount: number;
}

export interface AuditToolContext {
  supabase: SupabaseClient;
  userId: string;
  project: Pick<Project, "id" | "name" | "client_name" | "deadline_date">;
  contractBaseline: ContractDocument;
  contractClauses: ContractClause[];
  profileDefaultHourlyRateIdr: number;
  clientRequestId: string;
  source: ClientRequestSourceValue;
  rawMessage: string;
  agentRunId: string;
  startedAtMs: number;
  emit: (event: AuditStreamEvent) => void;
}

export function createInitialAuditToolState(
  ctx: AuditToolContext,
): AuditToolState {
  const hasContractRate =
    ctx.contractBaseline.overtime_hourly_rate_idr !== null &&
    ctx.contractBaseline.overtime_hourly_rate_idr > 0;

  return {
    contractDocument: ctx.contractBaseline,
    contractClauses: ctx.contractClauses,
    revisionInfo: null,
    changeOrderHistory: [],
    hourlyRateIdr: hasContractRate
      ? (ctx.contractBaseline.overtime_hourly_rate_idr as number)
      : Math.max(0, ctx.profileDefaultHourlyRateIdr),
    hourlyRateSource: hasContractRate
      ? "CONTRACT_OVERTIME_RATE"
      : "PROFILE_DEFAULT_RATE",
    currentDeadlineDate: ctx.project.deadline_date,
    lastQuote: null,
    lastVerifiedItems: null,
    pausedApprovalId: null,
    pausedApprovalStatus: null,
    pausedToneDrafts: null,
    pausedSummary: null,
    nextStepOrder: 0,
    toolLogsCount: 0,
  };
}

async function logToolExecution({
  ctx,
  state,
  stepOrder,
  toolName,
  args,
  result,
  durationMs,
  status,
  errorMessage,
}: {
  ctx: AuditToolContext;
  state: AuditToolState;
  stepOrder: number;
  toolName: string;
  args: unknown;
  result: unknown;
  durationMs: number;
  status: "SUCCESS" | "FAILED";
  errorMessage: string | null;
}): Promise<void> {
  const argsJson = toJsonValue(args) ?? {};
  const resultJson = status === "SUCCESS" ? toJsonValue(result) : null;

  const [, auditOutcome] = await Promise.all([
    ctx.supabase.from("agent_tool_logs").insert({
      agent_run_id: ctx.agentRunId,
      project_id: ctx.project.id,
      user_id: ctx.userId,
      step_order: stepOrder,
      tool_name: toolName,
      args_json: argsJson,
      result_json: resultJson,
      duration_ms: durationMs,
      status,
      error_message: errorMessage,
    }),
    logAuditEvent({
      userId: ctx.userId,
      projectId: ctx.project.id,
      actorType: "AI_AGENT",
      actionCode: "TOOL_EXECUTED",
      summary:
        status === "SUCCESS"
          ? `Tool ${toolName} berhasil dieksekusi (langkah #${stepOrder}, ${durationMs} ms).`
          : `Tool ${toolName} gagal dieksekusi (langkah #${stepOrder}): ${errorMessage ?? "kesalahan tidak diketahui"}.`,
      metadata: {
        agent_run_id: ctx.agentRunId,
        step_order: stepOrder,
        tool_name: toolName,
        status,
        duration_ms: durationMs,
        error_message: errorMessage,
      },
      supabase: ctx.supabase,
    })
      .then(() => null)
      .catch((auditErr: unknown) => auditErr),
  ]).then(([toolRes, auditErr]) => {
    if (toolRes.error) {
      console.error(`Gagal mencatat agent_tool_logs (${toolName}):`, toolRes.error.message);
    }
    return [toolRes, auditErr] as const;
  });

  if (auditOutcome) {
    console.error(
      `Gagal mencatat audit_logs TOOL_EXECUTED (${toolName}):`,
      auditOutcome,
    );
  }

  state.toolLogsCount += 1;

  ctx.emit({
    type: "tool_call",
    agent_run_id: ctx.agentRunId,
    step_order: stepOrder,
    tool_name: toolName,
    status,
    args_json: argsJson,
    result_json: resultJson,
    duration_ms: durationMs,
    error_message: errorMessage,
    timestamp: new Date().toISOString(),
  });
}

async function ensureRevisionSnapshot(
  ctx: AuditToolContext,
  state: AuditToolState,
): Promise<RevisionSnapshot> {
  if (state.revisionInfo) {
    return state.revisionInfo;
  }

  const limit = state.contractDocument?.revision_limit ?? null;
  const used = state.contractDocument?.revisions_used ?? 0;
  const snapshot: RevisionSnapshot = {
    revision_limit: limit,
    revisions_used: used,
    revisions_remaining: limit === null ? null : Math.max(0, limit - used),
  };
  state.revisionInfo = snapshot;
  return snapshot;
}

export async function persistPauseForHumanApproval({
  ctx,
  state,
  summary,
  rawItems,
  toneDrafts,
}: {
  ctx: AuditToolContext;
  state: AuditToolState;
  summary: string;
  rawItems: ReadonlyArray<RawAuditItem>;
  toneDrafts?: ToneDraftsValue | null;
}): Promise<{
  approval_request_id: string;
  status: ApprovalRequestStatus;
  quote: DeterministicQuote;
  verified_items: AuditItem[];
  tone_drafts: ToneDraftsValue;
  already_paused: boolean;
}> {
  // Guard idempotensi dalam satu run agar tidak membuat dua approval_requests.
  if (
    state.pausedApprovalId &&
    state.lastQuote &&
    state.lastVerifiedItems &&
    state.pausedToneDrafts
  ) {
    return {
      approval_request_id: state.pausedApprovalId,
      status: state.pausedApprovalStatus ?? "PENDING_APPROVAL",
      quote: state.lastQuote,
      verified_items: state.lastVerifiedItems,
      tone_drafts: state.pausedToneDrafts,
      already_paused: true,
    };
  }

  const verifiedItems = verifyClauseGrounding(rawItems, state.contractClauses);
  const quote = calculateDeterministicQuote({
    items: verifiedItems,
    hourlyRateIdr: state.hourlyRateIdr,
    hourlyRateSource: state.hourlyRateSource,
    currentDeadlineDate: state.currentDeadlineDate,
  });

  const revisionInfo = await ensureRevisionSnapshot(ctx, state);
  const hasUnverifiedGrounding = verifiedItems.some(
    (item) => !item.grounding_verified,
  );
  const revisionWithinQuotaCount = verifiedItems.filter(
    (item) => item.classification === "REVISION_WITHIN_QUOTA",
  ).length;

  const finalToneDrafts =
    toneDrafts &&
    toneDrafts.warm.body.trim().length > 0 &&
    toneDrafts.professional.body.trim().length > 0 &&
    toneDrafts.firm.body.trim().length > 0
      ? toneDrafts
      : buildFallbackToneDrafts({
          projectName: ctx.project.name,
          clientName: ctx.project.client_name,
          items: verifiedItems,
          quote,
        });

  const citedClauses = verifiedItems
    .filter((item) => Boolean(item.cited_clause_ref || item.verbatim_quote))
    .map((item) => ({
      item_id: item.id,
      clause_ref: item.cited_clause_ref,
      verbatim_quote: item.verbatim_quote,
      grounding_verified: item.grounding_verified,
      grounding_warning: item.grounding_warning,
      matched_clause_id: item.matched_clause_id,
    }));

  const proposedPayload = {
    summary,
    client_request_id: ctx.clientRequestId,
    source: ctx.source,
    raw_message: ctx.rawMessage,
    line_items: quote.line_items,
    all_audit_items: verifiedItems,
    cited_clauses: citedClauses,
    quote,
    revision_info: revisionInfo,
    hourly_rate_idr: quote.hourly_rate_idr,
    hourly_rate_source: quote.hourly_rate_source,
    total_hours: quote.total_hours,
    total_amount_idr: quote.total_amount_idr,
    added_workdays: quote.added_workdays,
    current_deadline_date: quote.current_deadline_date,
    new_deadline_date: quote.new_deadline_date,
    has_unverified_grounding: hasUnverifiedGrounding,
  };

  // Pastikan transisi agent_runs & client_requests tercatat sebelum atau seiring insert approval.
  const { data: approvalRow, error: approvalError } = await ctx.supabase
    .from("approval_requests")
    .insert({
      agent_run_id: ctx.agentRunId,
      project_id: ctx.project.id,
      user_id: ctx.userId,
      action_type: "CHANGE_ORDER",
      risk_level: "HIGH",
      status: "PENDING_APPROVAL",
      version: 1,
      parent_approval_id: null,
      proposed_payload_json: toJsonValue(proposedPayload) ?? {},
      final_payload_json: null,
      tone_drafts_json: toJsonValue(finalToneDrafts) ?? {},
      selected_tone: null,
      human_feedback: null,
      total_amount_idr: quote.total_amount_idr,
      execution_status_json: {},
      decided_at: null,
    })
    .select("id, status")
    .single();

  if (approvalError || !approvalRow) {
    throw new Error(
      `Gagal membuat approval_requests: ${approvalError?.message ?? "data kosong"}`,
    );
  }

  const approvalId = (approvalRow as { id: string }).id;
  const approvalStatus = (approvalRow as { status: ApprovalRequestStatus })
    .status;

  const durationMs = Math.max(0, Math.round(performance.now() - ctx.startedAtMs));
  const resultSummary: AuditResultSummary = {
    summary,
    items: verifiedItems,
    quote,
    revision_info: revisionInfo,
    approval_request_id: approvalId,
    approval_status: approvalStatus,
    tone_drafts: finalToneDrafts,
    client_request_status: "AWAITING_APPROVAL",
    requires_human_approval: true,
    has_unverified_grounding: hasUnverifiedGrounding,
    revision_within_quota_count: revisionWithinQuotaCount,
    duration_ms: durationMs,
  };

  const [runUpdateResult, reqUpdateResult] = await Promise.all([
    ctx.supabase
      .from("agent_runs")
      .update({
        status: "PAUSED_FOR_HUMAN",
        result_summary_json: toJsonValue(resultSummary),
        error_message: null,
      })
      .eq("id", ctx.agentRunId)
      .eq("user_id", ctx.userId),
    ctx.supabase
      .from("client_requests")
      .update({ status: "AWAITING_APPROVAL" })
      .eq("id", ctx.clientRequestId)
      .eq("user_id", ctx.userId),
  ]);

  if (runUpdateResult.error) {
    throw new Error(
      `Gagal mengubah status agent_runs ke PAUSED_FOR_HUMAN: ${runUpdateResult.error.message}`,
    );
  }
  if (reqUpdateResult.error) {
    throw new Error(
      `Gagal mengubah status client_requests ke AWAITING_APPROVAL: ${reqUpdateResult.error.message}`,
    );
  }

  await logAuditEvent({
    userId: ctx.userId,
    projectId: ctx.project.id,
    actorType: "AI_AGENT",
    actionCode: "APPROVAL_REQUEST_CREATED",
    summary: `Agen menjeda eksekusi untuk persetujuan manusia (Change Order senilai ${formatRupiah(quote.total_amount_idr)}, ${quote.line_items.length} item berbayar).`,
    metadata: {
      agent_run_id: ctx.agentRunId,
      approval_request_id: approvalId,
      client_request_id: ctx.clientRequestId,
      action_type: "CHANGE_ORDER",
      risk_level: "HIGH",
      total_hours: quote.total_hours,
      total_amount_idr: quote.total_amount_idr,
      new_deadline_date: quote.new_deadline_date,
      has_unverified_grounding: hasUnverifiedGrounding,
    },
    supabase: ctx.supabase,
  });

  state.lastQuote = quote;
  state.lastVerifiedItems = verifiedItems;
  state.pausedApprovalId = approvalId;
  state.pausedApprovalStatus = approvalStatus;
  state.pausedToneDrafts = finalToneDrafts;
  state.pausedSummary = summary;

  return {
    approval_request_id: approvalId,
    status: approvalStatus,
    quote,
    verified_items: verifiedItems,
    tone_drafts: finalToneDrafts,
    already_paused: false,
  };
}

/**
 * Membangun 4 Vercel AI SDK tools untuk Scope-Creep Audit Agent (F2).
 */
export function createAuditTools(ctx: AuditToolContext, state: AuditToolState) {
  const executeWithLogging = async <TArgs, TResult>(
    toolName: string,
    args: TArgs,
    fn: () => Promise<TResult>,
  ): Promise<TResult> => {
    const stepOrder = ++state.nextStepOrder;
    const started = performance.now();
    try {
      const result = await fn();
      const durationMs = Math.max(0, Math.round(performance.now() - started));
      await logToolExecution({
        ctx,
        state,
        stepOrder,
        toolName,
        args,
        result,
        durationMs,
        status: "SUCCESS",
        errorMessage: null,
      });
      return result;
    } catch (error) {
      const durationMs = Math.max(0, Math.round(performance.now() - started));
      const message =
        error instanceof Error ? error.message : "Kesalahan eksekusi tool.";
      await logToolExecution({
        ctx,
        state,
        stepOrder,
        toolName,
        args,
        result: null,
        durationMs,
        status: "FAILED",
        errorMessage: message,
      });
      throw error;
    }
  };

  return {
    query_project_contract_baseline: tool({
      description:
        "Membaca baseline kontrak aktif (ACTIVE_BASELINE) beserta seluruh baris klausul kontrak (contract_clauses) milik proyek dari database.",
      inputSchema: z.object({
        include_raw_text: z
          .boolean()
          .optional()
          .describe("Sertakan teks mentah kontrak bila diperlukan."),
      }),
      execute: async (args) =>
        executeWithLogging("query_project_contract_baseline", args, async () => {
          const [docResult, clausesResult] = await Promise.all([
            ctx.supabase
              .from("contract_documents")
              .select(CONTRACT_DOCUMENT_COLUMNS)
              .eq("project_id", ctx.project.id)
              .eq("user_id", ctx.userId)
              .eq("status", "ACTIVE_BASELINE")
              .order("locked_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
            ctx.supabase
              .from("contract_clauses")
              .select(CONTRACT_CLAUSE_COLUMNS)
              .eq("project_id", ctx.project.id)
              .eq("user_id", ctx.userId)
              .order("sort_order", { ascending: true }),
          ]);

          if (docResult.error) {
            throw new Error(
              `Gagal membaca contract_documents: ${docResult.error.message}`,
            );
          }
          if (clausesResult.error) {
            throw new Error(
              `Gagal membaca contract_clauses: ${clausesResult.error.message}`,
            );
          }

          const contractDoc =
            (docResult.data as ContractDocument | null) ?? ctx.contractBaseline;
          const clauses = (clausesResult.data ?? []) as ContractClause[];

          state.contractDocument = contractDoc;
          state.contractClauses = clauses;

          const hasContractRate =
            contractDoc.overtime_hourly_rate_idr !== null &&
            contractDoc.overtime_hourly_rate_idr > 0;
          state.hourlyRateIdr = hasContractRate
            ? (contractDoc.overtime_hourly_rate_idr as number)
            : Math.max(0, ctx.profileDefaultHourlyRateIdr);
          state.hourlyRateSource = hasContractRate
            ? "CONTRACT_OVERTIME_RATE"
            : "PROFILE_DEFAULT_RATE";

          ctx.emit({
            type: "step_update",
            agent_run_id: ctx.agentRunId,
            step_order: 2,
            title: "Kueri baseline kontrak & eksklusi dari database",
            status: "COMPLETED",
            detail: `${clauses.length} klausul aktif dimuat.`,
            timestamp: new Date().toISOString(),
          });

          return {
            contract_id: contractDoc.id,
            status: contractDoc.status,
            revision_limit: contractDoc.revision_limit,
            revisions_used: contractDoc.revisions_used,
            overtime_hourly_rate_idr: contractDoc.overtime_hourly_rate_idr,
            effective_hourly_rate_idr: state.hourlyRateIdr,
            hourly_rate_source: state.hourlyRateSource,
            project_deadline_date: ctx.project.deadline_date,
            clause_count: clauses.length,
            clauses: clauses.map((c) => ({
              id: c.id,
              clause_type: c.clause_type,
              clause_ref: c.clause_ref,
              title: c.title,
              description: c.description,
              verbatim_quote: c.verbatim_quote,
            })),
            ...(args.include_raw_text
              ? { raw_text: contractDoc.raw_text }
              : {}),
          };
        }),
    }),

    get_revision_and_change_history: tool({
      description:
        "Menghitung sisa kuota revisi proyek saat ini (revisions_remaining) dan mengambil riwayat Change Order proyek.",
      inputSchema: z.object({}),
      execute: async (args) =>
        executeWithLogging("get_revision_and_change_history", args, async () => {
          const [docResult, coResult] = await Promise.all([
            ctx.supabase
              .from("contract_documents")
              .select("id, revision_limit, revisions_used")
              .eq("project_id", ctx.project.id)
              .eq("user_id", ctx.userId)
              .eq("status", "ACTIVE_BASELINE")
              .order("locked_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
            ctx.supabase
              .from("change_orders")
              .select(CHANGE_ORDER_COLUMNS)
              .eq("project_id", ctx.project.id)
              .eq("user_id", ctx.userId)
              .order("created_at", { ascending: false }),
          ]);

          if (docResult.error) {
            throw new Error(
              `Gagal membaca kuota revisi: ${docResult.error.message}`,
            );
          }
          if (coResult.error) {
            throw new Error(
              `Gagal membaca riwayat change_orders: ${coResult.error.message}`,
            );
          }

          const revisionLimit =
            (docResult.data as { revision_limit: number | null } | null)
              ?.revision_limit ??
            state.contractDocument?.revision_limit ??
            null;
          const revisionsUsed =
            (docResult.data as { revisions_used: number } | null)
              ?.revisions_used ??
            state.contractDocument?.revisions_used ??
            0;
          const revisionsRemaining =
            revisionLimit === null
              ? null
              : Math.max(0, revisionLimit - revisionsUsed);

          const changeOrders = (coResult.data ?? []) as ChangeOrderSummary[];
          state.revisionInfo = {
            revision_limit: revisionLimit,
            revisions_used: revisionsUsed,
            revisions_remaining: revisionsRemaining,
          };
          state.changeOrderHistory = changeOrders;

          ctx.emit({
            type: "step_update",
            agent_run_id: ctx.agentRunId,
            step_order: 3,
            title: "Periksa sisa kuota revisi proyek",
            status: "COMPLETED",
            detail:
              revisionLimit === null
                ? `Kuota revisi tidak dibatasi eksplisit (${revisionsUsed} terpakai).`
                : `Kuota revisi: ${revisionsUsed}/${revisionLimit} (sisa ${revisionsRemaining}).`,
            timestamp: new Date().toISOString(),
          });

          return {
            revision_limit: revisionLimit,
            revisions_used: revisionsUsed,
            revisions_remaining: revisionsRemaining,
            quota_exhausted:
              revisionLimit !== null && revisionsRemaining === 0,
            change_orders_count: changeOrders.length,
            change_orders: changeOrders,
          };
        }),
    }),

    calculate_change_order_quote: tool({
      description:
        "Menghitung estimasi biaya Change Order (Rupiah) dan pergeseran tanggal tenggat secara deterministik di TypeScript berdasarkan tarif lembur kontrak/profil dan tenggat proyek di database.",
      inputSchema: z.object({
        items: z
          .array(RawAuditItemSchema)
          .min(1)
          .describe("Daftar seluruh butir hasil audit permintaan klien."),
      }),
      execute: async (args) =>
        executeWithLogging("calculate_change_order_quote", args, async () => {
          const verifiedItems = verifyClauseGrounding(
            args.items,
            state.contractClauses,
          );
          const quote = calculateDeterministicQuote({
            items: verifiedItems,
            hourlyRateIdr: state.hourlyRateIdr,
            hourlyRateSource: state.hourlyRateSource,
            currentDeadlineDate: state.currentDeadlineDate,
          });

          state.lastVerifiedItems = verifiedItems;
          state.lastQuote = quote;

          ctx.emit({
            type: "step_update",
            agent_run_id: ctx.agentRunId,
            step_order: 5,
            title: "Hitung estimasi jam, biaya Rupiah, & pergeseran tenggat",
            status: "COMPLETED",
            detail: `${quote.total_hours} jam · ${formatRupiah(quote.total_amount_idr)} · +${quote.added_workdays} hari kerja`,
            timestamp: new Date().toISOString(),
          });

          return {
            ...quote,
            verified_items: verifiedItems.map((item) => ({
              id: item.id,
              title: item.title,
              classification: item.classification,
              grounding_verified: item.grounding_verified,
              grounding_warning: item.grounding_warning,
              cited_clause_ref: item.cited_clause_ref,
              estimated_hours: item.estimated_hours,
            })),
          };
        }),
    }),

    pause_for_human_approval: tool({
      description:
        "Menjeda eksekusi agen ke status PAUSED_FOR_HUMAN dan membuat baris approval_requests (PENDING_APPROVAL) lengkap dengan 3 variasi nada bahasa Indonesia (warm, professional, firm). Wajib dipanggil jika terdapat minimal 1 item OUT_OF_SCOPE_*, NEEDS_HUMAN_CLARIFICATION, atau klausul tidak terverifikasi. JANGAN membuat Change Order, Invoice, link Midtrans, atau mengirim email. Jika calculate_change_order_quote sudah dipanggil, field `items` boleh dikosongkan karena server otomatis memakai hasil item terverifikasi terakhir.",
      inputSchema: z.object({
        summary: z
          .string()
          .trim()
          .min(1)
          .max(1500)
          .describe("Ringkasan eksekutif hasil audit dalam Bahasa Indonesia."),
        items: z
          .array(RawAuditItemSchema)
          .min(1)
          .optional()
          .describe(
            "Opsional bila calculate_change_order_quote sudah dipanggil; server akan memakai ulang item terverifikasi terakhir untuk efisiensi dan konsistensi.",
          ),
        tone_drafts: ToneDraftsSchema.describe(
          "Tiga draf balasan diplomatis ringkas (warm, professional, firm) dalam Bahasa Indonesia yang merujuk pasal kontrak dan estimasi biaya deterministik.",
        ),
      }),
      execute: async (args) =>
        executeWithLogging("pause_for_human_approval", args, async () => {
          const effectiveRawItems: RawAuditItem[] =
            args.items && args.items.length > 0
              ? args.items
              : (state.lastVerifiedItems ?? []).map((item) => ({
                  id: item.id,
                  title: item.title,
                  summary: item.summary,
                  classification:
                    item.original_classification ?? item.classification,
                  cited_clause_ref: item.cited_clause_ref,
                  verbatim_quote: item.verbatim_quote,
                  confidence_score: item.confidence_score,
                  estimated_hours: item.estimated_hours,
                  rationale: item.rationale,
                }));

          if (effectiveRawItems.length === 0) {
            throw new Error(
              "Daftar item audit kosong. Panggil calculate_change_order_quote atau kirim parameter items.",
            );
          }

          const paused = await persistPauseForHumanApproval({
            ctx,
            state,
            summary: args.summary,
            rawItems: effectiveRawItems,
            toneDrafts: args.tone_drafts,
          });

          ctx.emit({
            type: "step_update",
            agent_run_id: ctx.agentRunId,
            step_order: 6,
            title: "Tentukan aksi lanjutan (jeda ke HITL Approval Gate)",
            status: "PAUSED",
            detail: `Menunggu persetujuan manusia (${paused.approval_request_id}).`,
            timestamp: new Date().toISOString(),
          });

          return {
            approval_request_id: paused.approval_request_id,
            agent_run_status: "PAUSED_FOR_HUMAN",
            client_request_status: "AWAITING_APPROVAL",
            approval_status: paused.status,
            already_paused: paused.already_paused,
            total_hours: paused.quote.total_hours,
            total_amount_idr: paused.quote.total_amount_idr,
            added_workdays: paused.quote.added_workdays,
            new_deadline_date: paused.quote.new_deadline_date,
          };
        }),
    }),
  };
}
