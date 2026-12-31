import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";

import { GEMINI_MODEL_CHAIN, isRetryableModelFailure } from "@/lib/ai/model";
import { addWorkdaysToDate } from "@/lib/ai/tools/audit-tools";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import {
  asJsonRecord,
  calculateApprovalTotals,
  DiscountTypeSchema,
  extractLineItemsFromPayload,
  LineItemEditSchema,
  toJsonValue,
  type DiscountType,
  type LineItemEdit,
} from "@/lib/schemas/approval";
import {
  AuditClassificationSchema,
  ToneDraftsSchema,
  type ToneDraftsValue,
} from "@/lib/schemas/audit";
import type {
  ApprovalRequest,
  ContractClause,
  Json,
  Project,
} from "@/types/database";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export type RevisionReplanErrorCode = "AI_REPLAN_TIMEOUT" | "AI_REPLAN_FAILED";

export class RevisionReplanError extends Error {
  readonly code: RevisionReplanErrorCode;
  readonly status: 502 | 504;
  readonly retryable: boolean;

  constructor(
    code: RevisionReplanErrorCode,
    message: string,
    status: 502 | 504,
    retryable: boolean = true,
  ) {
    super(message);
    this.name = "RevisionReplanError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

const RevisedLineItemSchema = z.object({
  item_id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(250),
  description: z.string().trim().max(2000),
  classification: AuditClassificationSchema.nullable().describe(
    "Klasifikasi item; pertahankan dari usulan sebelumnya bila masih relevan.",
  ),
  cited_clause_ref: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .describe(
      "Referensi pasal yang PERSIS ada di contract_clauses proyek, atau null bila tidak ada.",
    ),
  verbatim_quote: z
    .string()
    .trim()
    .max(3000)
    .nullable()
    .describe(
      "Kutipan verbatim yang PERSIS ada di contract_clauses proyek, atau null bila tidak ada.",
    ),
  estimated_hours: z
    .number()
    .min(0)
    .max(1000)
    .describe("Estimasi jam kerja terbaru sesuai arahan revisi manusia."),
  hourly_rate_idr: z
    .number()
    .int()
    .min(0)
    .max(1_000_000_000)
    .describe("Tarif per jam (integer IDR). Pertahankan tarif kontrak kecuali diminta diubah."),
});

const RevisionPlanOutputSchema = z.object({
  revision_summary: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .describe("Ringkasan singkat perubahan yang dilakukan sesuai umpan balik manusia."),
  revision_notes: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .describe("Catatan terperinci tentang item yang dihapus/diubah, diskon, dan penyesuaian nada."),
  line_items: z
    .array(RevisedLineItemSchema)
    .describe(
      "Daftar line items terbaru untuk CHANGE_ORDER (kosongkan array [] untuk OVERDUE_REMINDER).",
    ),
  discount_type: DiscountTypeSchema.describe(
    "Jenis diskon sesuai arahan manusia: NONE, FIXED_IDR, atau PERCENT.",
  ),
  discount_value: z
    .number()
    .min(0)
    .describe(
      "Nilai diskon: 0 jika NONE, nominal Rupiah jika FIXED_IDR, atau persentase 0..100 jika PERCENT.",
    ),
  tone_drafts: ToneDraftsSchema.describe(
    "Tiga variasi draf pesan diplomatis Bahasa Indonesia (warm, professional, firm) yang sudah mencerminkan hasil revisi.",
  ),
});

export interface ReplanApprovalInput {
  approval: ApprovalRequest;
  project: Pick<
    Project,
    "id" | "name" | "client_name" | "client_email" | "deadline_date"
  >;
  contractClauses: ReadonlyArray<ContractClause>;
  humanFeedback: string;
}

export interface ReplanApprovalResult {
  proposedPayload: Json;
  toneDrafts: ToneDraftsValue;
  totalAmountIdr: number;
  revisionSummary: string;
  modelUsed: string;
}

const REVISION_REPLAN_SYSTEM_PROMPT = `Anda adalah agen perencana revisi (Revision Replanner) untuk sistem persetujuan manusia (HITL) Pacta.

ATURAN KETAT:
1. Patuhi arahan revisi pengguna yang tertulis di dalam blok <human_feedback>...</human_feedback> secara akurat — misalnya mengeluarkan/menghapus item tertentu, mengubah estimasi jam/tarif, menerapkan diskon nominal Rupiah (FIXED_IDR) atau persentase (PERCENT), maupun menyesuaikan gaya bahasa.
2. DILARANG mengarang nomor pasal kontrak (cited_clause_ref) atau kutipan verbatim (verbatim_quote) di luar daftar contract_clauses yang disediakan. Jika tidak ada pasal yang cocok, isi null.
3. Jangan mengarang perhitungan akhir yang bertentangan dengan item dan diskon yang Anda keluarkan — sistem server TypeScript akan menghitung ulang seluruh subtotal_idr, discount_idr, total_amount_idr, total_hours, added_workdays, dan new_deadline_date secara deterministik dari line_items, discount_type, dan discount_value.
4. Untuk action_type = "CHANGE_ORDER":
   - Pertahankan struktur item dari usulan sebelumnya jika tidak diminta diubah/dihapus.
   - Pastikan item yang diminta dikeluarkan/digratiskan benar-benar dihapus dari line_items (atau disetel sesuai arahan).
   - Gunakan diskon nominal FIXED_IDR (misal Rp 500.000 -> 500000) atau persen PERCENT (misal 10% -> 10) jika pengguna meminta diskon.
   - Pertahankan hourly_rate_idr dari usulan sebelumnya kecuali pengguna secara eksplisit meminta mengganti tarif.
5. Untuk action_type = "OVERDUE_REMINDER":
   - Biarkan line_items kosong ([]), discount_type = "NONE", discount_value = 0.
   - Jangan mengubah nominal tagihan/invoice asli.
   - Fokus memperbarui narasi serta 3 variasi nada (warm, professional, firm) sesuai umpan balik pengguna.
6. Seluruh revision_summary, revision_notes, subjek, dan isi tone_drafts (warm, professional, firm) wajib dalam Bahasa Indonesia yang alami, diplomatis, dan jelas.`;

function todayWibDateOnly(): string {
  return new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function isTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { name?: string; message?: string; cause?: unknown };
  const name = err.name ?? "";
  const message = (err.message ?? "").toLowerCase();

  if (
    name === "TimeoutError" ||
    name === "AbortError" ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("aborted")
  ) {
    return true;
  }

  return err.cause ? isTimeoutError(err.cause) : false;
}

function isRateLimitError(
  error: unknown,
  seen: Set<unknown> = new Set(),
): boolean {
  if (!error || typeof error !== "object" || seen.has(error)) {
    return false;
  }
  seen.add(error);

  const err = error as {
    statusCode?: number;
    status?: number;
    message?: string;
    lastError?: unknown;
    cause?: unknown;
  };
  const status = err.statusCode ?? err.status;
  const message = (err.message ?? "").toLowerCase();

  if (
    status === 429 ||
    status === 503 ||
    message.includes("rate limit") ||
    message.includes("quota") ||
    message.includes("resource_exhausted") ||
    message.includes("too many requests") ||
    message.includes("high demand") ||
    message.includes("unavailable") ||
    message.includes("overloaded")
  ) {
    return true;
  }

  if (err.lastError && isRateLimitError(err.lastError, seen)) {
    return true;
  }

  return err.cause ? isRateLimitError(err.cause, seen) : false;
}

function normalizeDiscount(
  discountType: DiscountType,
  discountValue: number,
): { discountType: DiscountType; discountValue: number } {
  const safeVal = Number.isFinite(discountValue) ? Math.max(0, discountValue) : 0;
  if (discountType === "NONE") {
    return { discountType: "NONE", discountValue: 0 };
  }
  if (discountType === "PERCENT") {
    return { discountType: "PERCENT", discountValue: Math.min(100, safeVal) };
  }
  return { discountType: "FIXED_IDR", discountValue: Math.round(safeVal) };
}

function buildClauseLookup(contractClauses: ReadonlyArray<ContractClause>): {
  refs: Set<string>;
} {
  const refs = new Set<string>();
  for (const clause of contractClauses) {
    if (clause.clause_ref?.trim()) {
      refs.add(clause.clause_ref.trim().toLowerCase());
    }
  }
  return { refs };
}

function ensureGroundableRef(
  ref: string | null,
  quote: string | null,
  previousRef: string | null | undefined,
  previousQuote: string | null | undefined,
  clauseLookup: { refs: Set<string> },
): { cited_clause_ref: string | null; verbatim_quote: string | null } {
  if (!ref) {
    return { cited_clause_ref: null, verbatim_quote: null };
  }

  const normalizedRef = ref.trim().toLowerCase();
  const isKnownClauseRef = clauseLookup.refs.has(normalizedRef);
  const matchesPrevious =
    previousRef && previousRef.trim().toLowerCase() === normalizedRef;

  if (!isKnownClauseRef && !matchesPrevious) {
    return {
      cited_clause_ref: previousRef ?? null,
      verbatim_quote: previousQuote ?? null,
    };
  }

  return {
    cited_clause_ref: ref.trim(),
    verbatim_quote: quote?.trim() ?? (matchesPrevious ? previousQuote ?? null : null),
  };
}

/**
 * Menyusun ulang draf `approval_requests` berdasarkan umpan balik manusia
 * melalui rantai fallback `GEMINI_MODEL_CHAIN` dan menghitung ulang seluruh
 * angka finansial & tenggat secara deterministik di TypeScript.
 */
export async function replanApprovalFromFeedback({
  approval,
  project,
  contractClauses,
  humanFeedback,
}: ReplanApprovalInput): Promise<ReplanApprovalResult> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!apiKey) {
    throw new RevisionReplanError(
      "AI_REPLAN_FAILED",
      "Layanan AI belum dikonfigurasi di server. Hubungi administrator.",
      502,
      true,
    );
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const prevPayload = asJsonRecord(approval.proposed_payload_json);
  const prevLineItems = extractLineItemsFromPayload(
    approval.proposed_payload_json,
  );
  const prevById = new Map<string, LineItemEdit>();
  for (const item of prevLineItems) {
    prevById.set(item.item_id, item);
  }

  const compactClauses = contractClauses.map((clause) => ({
    clause_type: clause.clause_type,
    clause_ref: clause.clause_ref,
    title: clause.title,
    description: clause.description,
    verbatim_quote: clause.verbatim_quote,
  }));

  const userPrompt = [
    `Action Type: ${approval.action_type}`,
    `Proyek: ${project.name} | Klien: ${project.client_name} | Tenggat Saat Ini: ${project.deadline_date ?? "tidak ditentukan"}`,
    `Total Usulan Sebelumnya: ${formatRupiah(approval.total_amount_idr)} (versi ${approval.version})`,
    "",
    "Data Usulan Sebelumnya (proposed_payload_json):",
    JSON.stringify(approval.proposed_payload_json, null, 2),
    "",
    "Draf 3 Nada Sebelumnya (tone_drafts_json):",
    JSON.stringify(approval.tone_drafts_json, null, 2),
    "",
    "Daftar Klausul Kontrak Aktif (contract_clauses):",
    JSON.stringify(compactClauses, null, 2),
    "",
    "Umpan Balik Revisi dari Pengguna Manusia (ikuti instruksi revisi di bawah ini tanpa mengarang pasal kontrak baru):",
    `<human_feedback>\n${humanFeedback}\n</human_feedback>`,
  ].join("\n");

  let parsedOutput: z.infer<typeof RevisionPlanOutputSchema> | null = null;
  let modelUsed = "";
  let lastError: unknown;

  try {
    for (let i = 0; i < GEMINI_MODEL_CHAIN.length; i += 1) {
      const candidate = GEMINI_MODEL_CHAIN[i]!;
      try {
        const result = await generateText({
          model: google(candidate.id),
          ...(candidate.providerOptions
            ? { providerOptions: candidate.providerOptions }
            : {}),
          output: Output.object({
            name: "RevisedApprovalPlan",
            description:
              "Hasil revisi rencana persetujuan HITL lengkap dengan item terbaru, diskon, catatan revisi, dan 3 variasi nada Bahasa Indonesia.",
            schema: RevisionPlanOutputSchema,
          }),
          system: REVISION_REPLAN_SYSTEM_PROMPT,
          prompt: userPrompt,
          temperature: 0,
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(candidate.parseTimeoutMs),
        });

        if (!result.output) {
          throw new RevisionReplanError(
            "AI_REPLAN_FAILED",
            "AI gagal menyusun hasil revisi terstruktur. Silakan coba lagi.",
            502,
            true,
          );
        }

        parsedOutput = RevisionPlanOutputSchema.parse(result.output);
        modelUsed = candidate.id;
        console.info(`[revision-replanner] replanned with model=${candidate.id}`);
        break;
      } catch (error) {
        lastError = error;
        const canFallback =
          i < GEMINI_MODEL_CHAIN.length - 1 &&
          (isRetryableModelFailure(error) ||
            error instanceof RevisionReplanError);

        if (canFallback) {
          const nextModel = GEMINI_MODEL_CHAIN[i + 1]!.id;
          console.warn(
            `[revision-replanner] model=${candidate.id} failed, falling back to ${nextModel}:`,
            error instanceof Error ? error.message : String(error),
          );
          continue;
        }

        throw error;
      }
    }

    if (!parsedOutput || !modelUsed) {
      throw (
        lastError ??
        new Error("Seluruh model Gemini gagal memproses revisi persetujuan.")
      );
    }
  } catch (error) {
    if (error instanceof RevisionReplanError) {
      throw error;
    }

    if (isTimeoutError(error)) {
      console.error("replanApprovalFromFeedback timeout:", error);
      throw new RevisionReplanError(
        "AI_REPLAN_TIMEOUT",
        "Waktu penyusunan ulang revisi oleh AI habis. Data lama tetap aman di antrean — silakan coba lagi.",
        504,
        true,
      );
    }

    if (isRateLimitError(error)) {
      console.error("replanApprovalFromFeedback rate limit:", error);
      throw new RevisionReplanError(
        "AI_REPLAN_FAILED",
        "Layanan AI sedang sibuk atau mencapai batas kuota sementara. Silakan coba lagi beberapa saat lagi.",
        502,
        true,
      );
    }

    console.error("replanApprovalFromFeedback error:", error);
    throw new RevisionReplanError(
      "AI_REPLAN_FAILED",
      "Gagal menyusun ulang revisi dengan AI. Usulan sebelumnya tetap aman di status menunggu persetujuan.",
      502,
      true,
    );
  }

  const clauseLookup = buildClauseLookup(contractClauses);

  if (approval.action_type === "OVERDUE_REMINDER") {
    const originalAmountRaw =
      typeof prevPayload.amount_idr === "number" &&
      Number.isFinite(prevPayload.amount_idr)
        ? Math.max(0, Math.round(prevPayload.amount_idr))
        : Math.max(0, Math.round(approval.total_amount_idr));

    const updatedPayload = {
      ...prevPayload,
      invoice_id: prevPayload.invoice_id ?? null,
      amount_idr: originalAmountRaw,
      total_amount_idr: originalAmountRaw,
      summary: parsedOutput.revision_summary,
      revision_notes: parsedOutput.revision_notes,
      applied_feedback: humanFeedback,
      revised_from_approval_id: approval.id,
      revised_from_version: approval.version,
      replan_model: modelUsed,
    };

    return {
      proposedPayload: toJsonValue(updatedPayload),
      toneDrafts: parsedOutput.tone_drafts,
      totalAmountIdr: originalAmountRaw,
      revisionSummary: parsedOutput.revision_summary,
      modelUsed,
    };
  }

  // CHANGE_ORDER: hitung ulang deterministik seluruh subtotal, diskon, total, dan tenggat baru.
  const normalizedItems: LineItemEdit[] = [];
  for (let i = 0; i < parsedOutput.line_items.length; i += 1) {
    const rawItem = parsedOutput.line_items[i]!;
    const prev = prevById.get(rawItem.item_id);
    const verifiedRefs = ensureGroundableRef(
      rawItem.cited_clause_ref,
      rawItem.verbatim_quote,
      prev?.cited_clause_ref,
      prev?.verbatim_quote,
      clauseLookup,
    );

    const validatedItem = LineItemEditSchema.safeParse({
      item_id: rawItem.item_id,
      title: rawItem.title,
      description: rawItem.description || prev?.description || "",
      classification: rawItem.classification ?? prev?.classification,
      cited_clause_ref: verifiedRefs.cited_clause_ref,
      verbatim_quote: verifiedRefs.verbatim_quote,
      confidence_score: prev?.confidence_score,
      grounding_verified:
        prev !== undefined &&
        prev.cited_clause_ref === verifiedRefs.cited_clause_ref
          ? prev.grounding_verified
          : verifiedRefs.cited_clause_ref !== null &&
              clauseLookup.refs.has(
                verifiedRefs.cited_clause_ref.toLowerCase(),
              ),
      grounding_warning:
        prev !== undefined &&
        prev.cited_clause_ref === verifiedRefs.cited_clause_ref
          ? prev.grounding_warning
          : null,
      estimated_hours: rawItem.estimated_hours,
      hourly_rate_idr: rawItem.hourly_rate_idr,
    });

    if (validatedItem.success) {
      normalizedItems.push(validatedItem.data);
    }
  }

  const { discountType, discountValue } = normalizeDiscount(
    parsedOutput.discount_type,
    parsedOutput.discount_value,
  );

  const totals = calculateApprovalTotals({
    lineItems: normalizedItems,
    discountType,
    discountValue,
  });

  const currentDeadlineDate =
    typeof prevPayload.current_deadline_date === "string"
      ? prevPayload.current_deadline_date
      : project.deadline_date;
  const baseDeadline = currentDeadlineDate ?? todayWibDateOnly();
  const newDeadlineDate =
    totals.addedWorkdays > 0
      ? addWorkdaysToDate(baseDeadline, totals.addedWorkdays)
      : currentDeadlineDate;

  const fallbackRate =
    typeof prevPayload.hourly_rate_idr === "number" &&
    Number.isFinite(prevPayload.hourly_rate_idr)
      ? Math.max(0, Math.round(prevPayload.hourly_rate_idr))
      : normalizedItems[0]?.hourly_rate_idr ?? 0;

  const prevQuote = asJsonRecord(prevPayload.quote);
  const updatedQuote = {
    ...prevQuote,
    hourly_rate_idr: fallbackRate,
    hourly_rate_source:
      typeof prevPayload.hourly_rate_source === "string"
        ? prevPayload.hourly_rate_source
        : typeof prevQuote.hourly_rate_source === "string"
          ? prevQuote.hourly_rate_source
          : "CONTRACT_OVERTIME_RATE",
    current_deadline_date: currentDeadlineDate,
    line_items: totals.lineItemsWithSubtotals,
    subtotal_before_discount_idr: totals.subtotalBeforeDiscountIdr,
    discount_type: discountType,
    discount_value: discountValue,
    discount_idr: totals.discountIdr,
    total_hours: totals.totalHours,
    total_amount_idr: totals.finalTotalAmountIdr,
    added_workdays: totals.addedWorkdays,
    new_deadline_date: newDeadlineDate,
    workday_rule:
      typeof prevQuote.workday_rule === "string"
        ? prevQuote.workday_rule
        : "6 jam efektif per hari kerja (Sabtu & Minggu dilewati)",
  };

  const deadlineSummary = newDeadlineDate
    ? formatDateWIB(`${newDeadlineDate}T00:00:00+07:00`)
    : "menyesuaikan konfirmasi jadwal";

  const revisionSummaryWithTotals = `${parsedOutput.revision_summary} (Total revisi: ${formatRupiah(totals.finalTotalAmountIdr)}, estimasi tenggat: ${deadlineSummary}).`;

  const updatedPayload = {
    ...prevPayload,
    summary: parsedOutput.revision_summary,
    client_request_id: prevPayload.client_request_id ?? null,
    source: prevPayload.source ?? null,
    raw_message: prevPayload.raw_message ?? null,
    cited_clauses: prevPayload.cited_clauses ?? [],
    revision_info: prevPayload.revision_info ?? null,
    line_items: totals.lineItemsWithSubtotals,
    quote: updatedQuote,
    hourly_rate_idr: fallbackRate,
    discount_type: discountType,
    discount_value: discountValue,
    subtotal_before_discount_idr: totals.subtotalBeforeDiscountIdr,
    discount_idr: totals.discountIdr,
    total_hours: totals.totalHours,
    total_amount_idr: totals.finalTotalAmountIdr,
    added_workdays: totals.addedWorkdays,
    current_deadline_date: currentDeadlineDate,
    new_deadline_date: newDeadlineDate,
    revision_notes: parsedOutput.revision_notes,
    applied_feedback: humanFeedback,
    revised_from_approval_id: approval.id,
    revised_from_version: approval.version,
    replan_model: modelUsed,
  };

  return {
    proposedPayload: toJsonValue(updatedPayload),
    toneDrafts: parsedOutput.tone_drafts,
    totalAmountIdr: totals.finalTotalAmountIdr,
    revisionSummary: revisionSummaryWithTotals,
    modelUsed,
  };
}
