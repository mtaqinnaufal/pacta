import { z } from "zod";

import { uuidSchema } from "@/lib/schemas/contract";
import type {
  AgentRunStatus,
  ApprovalRequestStatus,
  ClientRequestStatus,
  Json,
  PlanStep,
} from "@/types/database";

/**
 * Skema Zod untuk Scope-Creep Audit & Task Decomposition Agent (F2).
 * Kompatibel dengan Zod v4 dan Vercel AI SDK v7.
 */

export const AuditClassificationSchema = z.enum([
  "IN_SCOPE",
  "REVISION_WITHIN_QUOTA",
  "OUT_OF_SCOPE_NEW_FEATURE",
  "OUT_OF_SCOPE_EXCEEDED_REVISION",
  "NEEDS_HUMAN_CLARIFICATION",
]);

export type AuditClassification = z.infer<typeof AuditClassificationSchema>;

export const ClientRequestSourceSchema = z.enum([
  "WHATSAPP",
  "EMAIL",
  "MEETING_NOTES",
  "CLIENT_PORTAL",
]);

export type ClientRequestSourceValue = z.infer<typeof ClientRequestSourceSchema>;

export const RawAuditItemSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .describe("ID singkat unik untuk item, misal 'item-1', 'item-2'."),
  title: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe("Judul singkat butir permintaan klien."),
  summary: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .describe("Ringkasan faktual dari permintaan klien untuk butir ini."),
  classification: AuditClassificationSchema.describe(
    "Klasifikasi berdasarkan klausul kontrak aktif dan sisa kuota revisi.",
  ),
  cited_clause_ref: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .describe(
      "Nomor/referensi pasal kontrak yang menjadi dasar klasifikasi (mis. 'Pasal 3'), atau null jika tidak ditemukan klausul relevan.",
    ),
  verbatim_quote: z
    .string()
    .trim()
    .max(3000)
    .nullable()
    .describe(
      "Kutipan kalimat persis (verbatim) dari contract_clauses proyek, atau null jika tidak ada klausul relevan.",
    ),
  confidence_score: z
    .number()
    .min(0)
    .max(1)
    .describe("Tingkat keyakinan klasifikasi antara 0.0 sampai 1.0."),
  estimated_hours: z
    .number()
    .min(0)
    .max(1000)
    .describe(
      "Estimasi jam kerja realistis untuk item OUT_OF_SCOPE_* atau NEEDS_HUMAN_CLARIFICATION. Isi 0 untuk item IN_SCOPE / REVISION_WITHIN_QUOTA.",
    ),
  rationale: z
    .string()
    .trim()
    .min(1)
    .max(1500)
    .describe(
      "Alasan objektif dalam Bahasa Indonesia mengapa item masuk klasifikasi tersebut, merujuk pasal kontrak.",
    ),
});

export type RawAuditItem = z.infer<typeof RawAuditItemSchema>;

export const AuditItemSchema = RawAuditItemSchema.extend({
  grounding_verified: z.boolean(),
  grounding_warning: z.string().nullable(),
  matched_clause_id: z.string().uuid().nullable(),
  original_classification: AuditClassificationSchema.nullable().optional(),
});

export type AuditItem = z.infer<typeof AuditItemSchema>;

export const ToneDraftSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe("Subjek email singkat dan jelas dalam Bahasa Indonesia."),
  body: z
    .string()
    .trim()
    .min(1)
    .max(5000)
    .describe(
      "Isi pesan Bahasa Indonesia yang diplomatis dan merujuk pasal kontrak secara jelas.",
    ),
});

export type ToneDraftValue = z.infer<typeof ToneDraftSchema>;

export const ToneDraftsSchema = z.object({
  warm: ToneDraftSchema.describe(
    "Nada hangat, ramah, kolaboratif, tetap profesional dan merujuk kontrak.",
  ),
  professional: ToneDraftSchema.describe(
    "Nada profesional, objektif, netral, dan berbasis bukti pasal kontrak.",
  ),
  firm: ToneDraftSchema.describe(
    "Nada tegas, sopan, langsung ke poin kesepakatan kontrak, biaya, dan jadwal.",
  ),
});

export type ToneDraftsValue = z.infer<typeof ToneDraftsSchema>;

export const AuditRequestSchema = z
  .object({
    project_id: uuidSchema,
    source: ClientRequestSourceSchema,
    raw_message: z
      .string({ error: "Pesan klien wajib diisi." })
      .trim()
      .min(1, "Pesan klien tidak boleh kosong.")
      .max(5000, "Pesan klien maksimal 5.000 karakter."),
    additional_context: z
      .union([
        z
          .string()
          .trim()
          .max(2000, "Konteks tambahan maksimal 2.000 karakter.")
          .transform((value) => (value.length > 0 ? value : null)),
        z.null(),
      ])
      .optional(),
    client_request_id: uuidSchema.optional(),
  })
  .strict();

export type AuditRequestInput = z.infer<typeof AuditRequestSchema>;

export const DeterministicQuoteLineItemSchema = z.object({
  item_id: z.string(),
  title: z.string(),
  description: z.string(),
  classification: AuditClassificationSchema,
  cited_clause_ref: z.string().nullable(),
  verbatim_quote: z.string().nullable(),
  confidence_score: z.number().min(0).max(1),
  grounding_verified: z.boolean(),
  grounding_warning: z.string().nullable(),
  estimated_hours: z.number().min(0),
  hourly_rate_idr: z.number().int().min(0),
  subtotal_idr: z.number().int().min(0),
});

export type DeterministicQuoteLineItem = z.infer<
  typeof DeterministicQuoteLineItemSchema
>;

export const DeterministicQuoteSchema = z.object({
  hourly_rate_idr: z.number().int().min(0),
  hourly_rate_source: z.enum(["CONTRACT_OVERTIME_RATE", "PROFILE_DEFAULT_RATE"]),
  current_deadline_date: z.string().nullable(),
  line_items: z.array(DeterministicQuoteLineItemSchema),
  total_hours: z.number().min(0),
  total_amount_idr: z.number().int().min(0),
  added_workdays: z.number().int().min(0),
  new_deadline_date: z.string().nullable(),
  workday_rule: z.string(),
});

export type DeterministicQuote = z.infer<typeof DeterministicQuoteSchema>;

export interface RevisionSnapshot {
  revision_limit: number | null;
  revisions_used: number;
  revisions_remaining: number | null;
}

export interface AuditResultSummary {
  summary: string;
  items: AuditItem[];
  quote: DeterministicQuote | null;
  revision_info: RevisionSnapshot | null;
  approval_request_id: string | null;
  approval_status: ApprovalRequestStatus | null;
  tone_drafts: ToneDraftsValue | null;
  client_request_status: ClientRequestStatus;
  requires_human_approval: boolean;
  has_unverified_grounding: boolean;
  revision_within_quota_count: number;
  duration_ms: number;
}

export type AuditStepStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "PAUSED"
  | "FAILED";

export type AuditStreamEvent =
  | {
      type: "run_started";
      agent_run_id: string;
      client_request_id: string;
      project_id: string;
      status: AgentRunStatus;
      plan: PlanStep[];
      timestamp: string;
    }
  | {
      type: "step_update";
      agent_run_id: string;
      step_order: number;
      title: string;
      status: AuditStepStatus;
      detail?: string;
      timestamp: string;
    }
  | {
      type: "tool_call";
      agent_run_id: string;
      step_order: number;
      tool_name: string;
      status: "SUCCESS" | "FAILED";
      args_json: Json;
      result_json: Json | null;
      duration_ms: number;
      error_message?: string | null;
      timestamp: string;
    }
  | {
      type: "audit_result";
      agent_run_id: string;
      client_request_id: string;
      status: AgentRunStatus;
      client_request_status: ClientRequestStatus;
      summary: string;
      items: AuditItem[];
      quote: DeterministicQuote | null;
      approval_request_id: string | null;
      approval_status: ApprovalRequestStatus | null;
      tone_drafts: ToneDraftsValue | null;
      revision_info: RevisionSnapshot | null;
      duration_ms: number;
      timestamp: string;
    }
  | {
      type: "error";
      agent_run_id: string | null;
      code: string;
      message: string;
      retryable: boolean;
      timestamp: string;
    };

export const OUT_OF_SCOPE_CLASSIFICATIONS = new Set<AuditClassification>([
  "OUT_OF_SCOPE_NEW_FEATURE",
  "OUT_OF_SCOPE_EXCEEDED_REVISION",
]);

export function isBillableClassification(
  classification: AuditClassification,
): boolean {
  return (
    classification === "OUT_OF_SCOPE_NEW_FEATURE" ||
    classification === "OUT_OF_SCOPE_EXCEEDED_REVISION" ||
    classification === "NEEDS_HUMAN_CLARIFICATION"
  );
}

export function requiresHumanApprovalForItems(items: AuditItem[]): boolean {
  return items.some(
    (item) =>
      OUT_OF_SCOPE_CLASSIFICATIONS.has(item.classification) ||
      item.classification === "NEEDS_HUMAN_CLARIFICATION" ||
      !item.grounding_verified,
  );
}
