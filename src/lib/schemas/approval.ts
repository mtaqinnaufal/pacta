import { z } from "zod";

import { AuditClassificationSchema } from "@/lib/schemas/audit";
import { uuidSchema } from "@/lib/schemas/contract";
import type { Json } from "@/types/database";

/**
 * Skema Zod dan kalkulator deterministik untuk HITL Approval State Machine (F3).
 * Kompatibel dengan Zod v4 dan Vercel AI SDK v7.
 */

const WORK_HOURS_PER_DAY = 6;

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Tanggal tenggat tidak valid.");

export const ApprovalStatusFilterSchema = z.enum([
  "PENDING_APPROVAL",
  "APPROVED",
  "REVISED",
  "REJECTED",
]);

export type ApprovalStatusFilter = z.infer<typeof ApprovalStatusFilterSchema>;

export const ApprovalActionTypeFilterSchema = z.enum([
  "CHANGE_ORDER",
  "OVERDUE_REMINDER",
]);

export type ApprovalActionTypeFilter = z.infer<
  typeof ApprovalActionTypeFilterSchema
>;

export const ToneKeySchema = z.enum(["warm", "professional", "firm"]);

export type ToneKeyValue = z.infer<typeof ToneKeySchema>;

export const DiscountTypeSchema = z.enum(["NONE", "FIXED_IDR", "PERCENT"]);

export type DiscountType = z.infer<typeof DiscountTypeSchema>;

export const LineItemEditSchema = z.object({
  item_id: z.string().trim().min(1, "ID item wajib diisi.").max(120),
  title: z.string().trim().min(1, "Judul item wajib diisi.").max(250),
  description: z.string().trim().max(2000).default(""),
  classification: AuditClassificationSchema.optional(),
  cited_clause_ref: z.string().trim().max(120).nullable().optional(),
  verbatim_quote: z.string().trim().max(3000).nullable().optional(),
  confidence_score: z.number().finite().min(0).max(1).optional(),
  grounding_verified: z.boolean().optional(),
  grounding_warning: z.string().max(500).nullable().optional(),
  estimated_hours: z
    .number()
    .finite("Estimasi jam harus berupa angka valid.")
    .min(0, "Estimasi jam tidak boleh negatif.")
    .max(1000, "Estimasi jam maksimal 1.000."),
  hourly_rate_idr: z
    .number()
    .int("Tarif per jam harus berupa bilangan bulat (IDR).")
    .min(0, "Tarif per jam tidak boleh negatif.")
    .max(1_000_000_000, "Tarif per jam terlalu besar."),
});

export type LineItemEdit = z.infer<typeof LineItemEditSchema>;

export interface LineItemWithSubtotal extends LineItemEdit {
  subtotal_idr: number;
}

export const FinalMessageSchema = z.object({
  subject: z
    .string({ error: "Subjek pesan wajib diisi." })
    .trim()
    .min(1, "Subjek pesan tidak boleh kosong.")
    .max(200, "Subjek pesan maksimal 200 karakter."),
  body: z
    .string({ error: "Isi pesan wajib diisi." })
    .trim()
    .min(1, "Isi pesan tidak boleh kosong.")
    .max(5000, "Isi pesan maksimal 5.000 karakter."),
});

export type FinalMessage = z.infer<typeof FinalMessageSchema>;

export const ApprovePayloadSchema = z
  .object({
    selected_tone: ToneKeySchema,
    final_message: FinalMessageSchema,
    line_items: z.array(LineItemEditSchema).optional(),
    discount_type: DiscountTypeSchema.default("NONE"),
    discount_value: z
      .number()
      .finite("Nilai diskon harus berupa angka valid.")
      .min(0, "Nilai diskon tidak boleh negatif.")
      .default(0),
    new_deadline_date: z
      .union([isoDateSchema, z.literal("").transform(() => null), z.null()])
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.discount_type === "PERCENT" && value.discount_value > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["discount_value"],
        message: "Diskon persentase tidak boleh lebih dari 100%.",
      });
    }
  });

export type ApprovePayloadInput = z.infer<typeof ApprovePayloadSchema>;

export const RejectFeedbackSchema = z.object({
  human_feedback: z
    .string({ error: "Umpan balik revisi wajib diisi." })
    .trim()
    .min(10, "Umpan balik revisi minimal 10 karakter.")
    .max(2000, "Umpan balik revisi maksimal 2.000 karakter."),
});

export type RejectFeedbackInput = z.infer<typeof RejectFeedbackSchema>;

export const DismissApprovalSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(1000, "Alasan pembatalan maksimal 1.000 karakter.")
    .optional(),
});

export type DismissApprovalInput = z.infer<typeof DismissApprovalSchema>;

export const ApprovalListQuerySchema = z.object({
  status: ApprovalStatusFilterSchema.optional(),
  action_type: ApprovalActionTypeFilterSchema.optional(),
  project_id: uuidSchema.optional(),
});

export type ApprovalListQuery = z.infer<typeof ApprovalListQuerySchema>;

export interface CalculateApprovalTotalsInput {
  lineItems: ReadonlyArray<LineItemEdit>;
  discountType: DiscountType;
  discountValue: number;
}

export interface ApprovalTotalsResult {
  lineItemsWithSubtotals: LineItemWithSubtotal[];
  subtotalBeforeDiscountIdr: number;
  discountIdr: number;
  finalTotalAmountIdr: number;
  totalHours: number;
  addedWorkdays: number;
}

/**
 * Kalkulasi deterministik total Change Order, diskon, jam kerja, dan tambahan hari kerja.
 * Dijamin tidak pernah menghasilkan NaN atau nilai negatif.
 */
export function calculateApprovalTotals({
  lineItems,
  discountType,
  discountValue,
}: CalculateApprovalTotalsInput): ApprovalTotalsResult {
  let subtotalBeforeDiscountIdr = 0;
  let rawTotalHours = 0;

  const lineItemsWithSubtotals: LineItemWithSubtotal[] = lineItems.map(
    (item) => {
      const safeHours = Number.isFinite(item.estimated_hours)
        ? Math.max(0, item.estimated_hours)
        : 0;
      const safeRate = Number.isFinite(item.hourly_rate_idr)
        ? Math.max(0, Math.round(item.hourly_rate_idr))
        : 0;
      const subtotalIdr = Math.round(safeHours * safeRate);

      rawTotalHours += safeHours;
      subtotalBeforeDiscountIdr += subtotalIdr;

      return {
        ...item,
        estimated_hours: safeHours,
        hourly_rate_idr: safeRate,
        subtotal_idr: subtotalIdr,
      };
    },
  );

  const safeDiscountValue = Number.isFinite(discountValue)
    ? Math.max(0, discountValue)
    : 0;

  let rawDiscountIdr = 0;
  if (discountType === "PERCENT") {
    const clampedPercent = Math.min(100, Math.max(0, safeDiscountValue));
    rawDiscountIdr = Math.round(
      (subtotalBeforeDiscountIdr * clampedPercent) / 100,
    );
  } else if (discountType === "FIXED_IDR") {
    rawDiscountIdr = Math.round(safeDiscountValue);
  }

  const discountIdr = Math.min(
    Math.max(0, rawDiscountIdr),
    subtotalBeforeDiscountIdr,
  );
  const finalTotalAmountIdr = Math.max(
    0,
    subtotalBeforeDiscountIdr - discountIdr,
  );
  const totalHours = Math.round(rawTotalHours * 100) / 100;
  const addedWorkdays =
    totalHours > 0 ? Math.ceil(totalHours / WORK_HOURS_PER_DAY) : 0;

  return {
    lineItemsWithSubtotals,
    subtotalBeforeDiscountIdr,
    discountIdr,
    finalTotalAmountIdr,
    totalHours,
    addedWorkdays,
  };
}

/**
 * Normalisasi objek JSONB menjadi record aman untuk pembacaan payload tersimpan.
 */
export function asJsonRecord(value: unknown): Record<string, Json | undefined> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, Json | undefined>;
  }
  return {};
}

/**
 * Ekstrak line_items yang valid dari `proposed_payload_json` atau `final_payload_json`.
 */
export function extractLineItemsFromPayload(payload: Json | null | undefined): LineItemEdit[] {
  const obj = asJsonRecord(payload);
  const raw = obj.line_items;
  if (!Array.isArray(raw)) {
    return [];
  }

  const parsed: LineItemEdit[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const candidate = entry as Record<string, unknown>;
    const normalized = {
      item_id:
        typeof candidate.item_id === "string" && candidate.item_id.trim()
          ? candidate.item_id.trim()
          : typeof candidate.id === "string" && candidate.id.trim()
            ? candidate.id.trim()
            : `item-${i + 1}`,
      title:
        typeof candidate.title === "string" && candidate.title.trim()
          ? candidate.title.trim()
          : typeof candidate.description === "string" && candidate.description.trim()
            ? candidate.description.trim().slice(0, 120)
            : `Item ${i + 1}`,
      description:
        typeof candidate.description === "string" ? candidate.description : "",
      classification:
        typeof candidate.classification === "string"
          ? candidate.classification
          : undefined,
      cited_clause_ref:
        typeof candidate.cited_clause_ref === "string"
          ? candidate.cited_clause_ref
          : candidate.cited_clause_ref === null
            ? null
            : undefined,
      verbatim_quote:
        typeof candidate.verbatim_quote === "string"
          ? candidate.verbatim_quote
          : candidate.verbatim_quote === null
            ? null
            : undefined,
      confidence_score:
        typeof candidate.confidence_score === "number" &&
        Number.isFinite(candidate.confidence_score)
          ? Math.min(1, Math.max(0, candidate.confidence_score))
          : undefined,
      grounding_verified:
        typeof candidate.grounding_verified === "boolean"
          ? candidate.grounding_verified
          : undefined,
      grounding_warning:
        typeof candidate.grounding_warning === "string"
          ? candidate.grounding_warning
          : candidate.grounding_warning === null
            ? null
            : undefined,
      estimated_hours:
        typeof candidate.estimated_hours === "number" &&
        Number.isFinite(candidate.estimated_hours)
          ? Math.max(0, candidate.estimated_hours)
          : 0,
      hourly_rate_idr:
        typeof candidate.hourly_rate_idr === "number" &&
        Number.isFinite(candidate.hourly_rate_idr)
          ? Math.max(0, Math.round(candidate.hourly_rate_idr))
          : 0,
    };

    const validated = LineItemEditSchema.safeParse(normalized);
    if (validated.success) {
      parsed.push(validated.data);
    }
  }

  return parsed;
}

export function toJsonValue(value: unknown): Json {
  if (value === undefined || value === null) {
    return null;
  }
  return JSON.parse(JSON.stringify(value)) as Json;
}
