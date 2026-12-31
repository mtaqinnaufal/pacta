import { formatDateTimeWIB, formatDateWIB } from "@/lib/format";
import { asJsonRecord, type DiscountType } from "@/lib/schemas/approval";
import type {
  ApprovalActionType,
  ApprovalRequest,
  ApprovalRequestStatus,
  ExecutionStepKey,
  ExecutionStepStatus,
  Json,
  Project,
  RiskLevel,
  ToneDraft,
  ToneDrafts,
  ToneKey,
} from "@/types/database";

export type ApprovalProjectSummary = Pick<
  Project,
  "id" | "name" | "client_name" | "client_email" | "deadline_date" | "status"
>;

export interface ApprovalListItem extends ApprovalRequest {
  project: ApprovalProjectSummary | null;
}

export interface ApprovalCounts {
  total: number;
  pending_approval: number;
  approved: number;
  revised: number;
  rejected: number;
}

export type ApprovalStatusTabValue = ApprovalRequestStatus | "ALL";
export type ApprovalActionFilterValue = ApprovalActionType | "ALL";

export const RISK_LEVEL_META: Record<
  RiskLevel,
  { label: string; description: string; className: string }
> = {
  HIGH: {
    label: "Risiko Tinggi",
    description: "Penerbitan tagihan baru atau eskalasi tegas",
    className:
      "border-destructive/40 bg-destructive/10 text-destructive",
  },
  MEDIUM: {
    label: "Risiko Sedang",
    description: "Pengingat ramah atau perubahan sedang",
    className:
      "border-warning/45 bg-warning/20 text-warning-foreground",
  },
  LOW: {
    label: "Risiko Rendah",
    description: "Dampak finansial minimal",
    className:
      "border-border bg-muted text-muted-foreground",
  },
};

export const APPROVAL_STATUS_META: Record<
  ApprovalRequestStatus,
  { label: string; shortLabel: string; className: string }
> = {
  PENDING_APPROVAL: {
    label: "Menunggu Persetujuan",
    shortLabel: "Menunggu",
    className:
      "border-warning/45 bg-warning/20 text-warning-foreground",
  },
  APPROVED: {
    label: "Disetujui",
    shortLabel: "Disetujui",
    className:
      "border-success/35 bg-success/10 text-success",
  },
  REVISED: {
    label: "Direvisi",
    shortLabel: "Direvisi",
    className:
      "border-primary/35 bg-primary/10 text-primary",
  },
  REJECTED: {
    label: "Dibatalkan",
    shortLabel: "Dibatalkan",
    className:
      "border-border bg-muted text-muted-foreground",
  },
};

export const ACTION_TYPE_META: Record<
  ApprovalActionType,
  { label: string; shortLabel: string; className: string }
> = {
  CHANGE_ORDER: {
    label: "Change Order",
    shortLabel: "Change Order",
    className:
      "border-primary/30 bg-primary/8 text-primary",
  },
  OVERDUE_REMINDER: {
    label: "Pengingat Overdue",
    shortLabel: "Overdue",
    className:
      "border-accent-foreground/20 bg-accent text-accent-foreground",
  },
};

export const TONE_META: ReadonlyArray<{
  key: ToneKey;
  label: string;
  tagline: string;
}> = [
  {
    key: "warm",
    label: "Hangat",
    tagline: "Kooperatif & menjaga relasi klien langganan",
  },
  {
    key: "professional",
    label: "Profesional",
    tagline: "Netral, terstruktur, & merujuk pasal objektif",
  },
  {
    key: "firm",
    label: "Tegas",
    tagline: "Menjaga batasan ruang lingkup & jadwal bayar",
  },
];

export const TONE_LABEL_MAP: Record<ToneKey, string> = {
  warm: "Hangat",
  professional: "Profesional",
  firm: "Tegas",
};

export const EXECUTION_STEP_LABELS: Record<
  ExecutionStepKey,
  { label: string; description: string }
> = {
  db_commit: {
    label: "Simpan Change Order & Invoice",
    description: "Menyimpan dokumen resmi ke database proyek",
  },
  pdf_change_order: {
    label: "Buat PDF Change Order",
    description: "Menyusun addendum resmi lengkap dengan kutipan pasal",
  },
  pdf_invoice: {
    label: "Buat PDF Invoice",
    description: "Menyiapkan tagihan PDF dengan rincian biaya",
  },
  midtrans_link: {
    label: "Tautan Pembayaran Midtrans",
    description: "Membuat payment link Midtrans Sandbox",
  },
  resend_email: {
    label: "Kirim Email ke Klien",
    description: "Mengirim draf final disetujui melalui Resend",
  },
};

const CHANGE_ORDER_STEP_ORDER: readonly ExecutionStepKey[] = [
  "db_commit",
  "pdf_change_order",
  "pdf_invoice",
  "midtrans_link",
  "resend_email",
];

const OVERDUE_STEP_ORDER: readonly ExecutionStepKey[] = [
  "midtrans_link",
  "pdf_invoice",
  "resend_email",
];

export interface ParsedExecutionStep {
  key: ExecutionStepKey;
  label: string;
  description: string;
  status: ExecutionStepStatus;
  errorMessage: string | null;
  updatedAt: string | null;
}

export function parseExecutionSteps(
  actionType: ApprovalActionType,
  rawStatus: unknown,
): {
  steps: ParsedExecutionStep[];
  hasFailed: boolean;
  allPending: boolean;
} {
  const order =
    actionType === "CHANGE_ORDER"
      ? CHANGE_ORDER_STEP_ORDER
      : OVERDUE_STEP_ORDER;
  const record = asJsonRecord(rawStatus);

  const steps: ParsedExecutionStep[] = order.map((key) => {
    const rawStep = asJsonRecord(record[key]);
    const statusCandidate = rawStep.status;
    const status: ExecutionStepStatus =
      statusCandidate === "SUCCESS" || statusCandidate === "FAILED"
        ? statusCandidate
        : "PENDING";

    return {
      key,
      label: EXECUTION_STEP_LABELS[key].label,
      description: EXECUTION_STEP_LABELS[key].description,
      status,
      errorMessage:
        typeof rawStep.error_message === "string" &&
        rawStep.error_message.trim().length > 0
          ? rawStep.error_message.trim()
          : null,
      updatedAt:
        typeof rawStep.updated_at === "string" ? rawStep.updated_at : null,
    };
  });

  const hasFailed = steps.some((step) => step.status === "FAILED");
  const allPending = steps.every((step) => step.status === "PENDING");

  return { steps, hasFailed, allPending };
}

export function safeFormatDateTimeWIB(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return formatDateTimeWIB(value);
  } catch {
    return value;
  }
}

export function safeFormatDateWIB(value: string | null | undefined): string {
  if (!value) return "Belum ditentukan";
  try {
    const normalized = value.includes("T") ? value : `${value}T00:00:00+07:00`;
    return formatDateWIB(normalized);
  } catch {
    return value;
  }
}

export function extractToneDrafts(
  value: unknown,
): ToneDrafts {
  const root = asJsonRecord(value);

  const readDraft = (key: ToneKey): ToneDraft => {
    const obj = asJsonRecord(root[key]);
    return {
      subject: typeof obj.subject === "string" ? obj.subject : "",
      body: typeof obj.body === "string" ? obj.body : "",
    };
  };

  return {
    warm: readDraft("warm"),
    professional: readDraft("professional"),
    firm: readDraft("firm"),
  };
}

export function extractDiscountMeta(payload: Json | null | undefined): {
  discountType: DiscountType;
  discountValue: number;
  discountIdr: number;
  subtotalBeforeDiscountIdr: number | null;
} {
  const obj = asJsonRecord(payload);
  const rawType = obj.discount_type;
  const discountType: DiscountType =
    rawType === "FIXED_IDR" || rawType === "PERCENT" ? rawType : "NONE";
  const discountValue =
    typeof obj.discount_value === "number" && Number.isFinite(obj.discount_value)
      ? Math.max(0, obj.discount_value)
      : 0;
  const discountIdr =
    typeof obj.discount_idr === "number" && Number.isFinite(obj.discount_idr)
      ? Math.max(0, Math.round(obj.discount_idr))
      : 0;
  const subtotalBeforeDiscountIdr =
    typeof obj.subtotal_before_discount_idr === "number" &&
    Number.isFinite(obj.subtotal_before_discount_idr)
      ? Math.max(0, Math.round(obj.subtotal_before_discount_idr))
      : null;

  return {
    discountType,
    discountValue,
    discountIdr,
    subtotalBeforeDiscountIdr,
  };
}

export function extractFinalMessage(
  payload: Json | null | undefined,
): ToneDraft | null {
  const obj = asJsonRecord(payload);
  const message = asJsonRecord(obj.final_message);
  if (typeof message.subject === "string" || typeof message.body === "string") {
    return {
      subject: typeof message.subject === "string" ? message.subject : "",
      body: typeof message.body === "string" ? message.body : "",
    };
  }
  return null;
}

export interface CitedClauseEvidence {
  clause_ref: string | null;
  verbatim_quote: string | null;
  grounding_verified: boolean;
  grounding_warning: string | null;
  confidence_score: number | null;
  source_title: string | null;
}

export function extractCitedEvidence(
  payload: Json | null | undefined,
): CitedClauseEvidence[] {
  const obj = asJsonRecord(payload);
  const results: CitedClauseEvidence[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (entry: CitedClauseEvidence) => {
    const key = `${entry.clause_ref ?? ""}::${entry.verbatim_quote ?? ""}::${entry.source_title ?? ""}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    results.push(entry);
  };

  if (Array.isArray(obj.line_items)) {
    for (const raw of obj.line_items) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const item = raw as Record<string, unknown>;
      const ref =
        typeof item.cited_clause_ref === "string" &&
        item.cited_clause_ref.trim().length > 0
          ? item.cited_clause_ref.trim()
          : null;
      const quote =
        typeof item.verbatim_quote === "string" &&
        item.verbatim_quote.trim().length > 0
          ? item.verbatim_quote.trim()
          : null;
      const verified = item.grounding_verified === true;
      const warning =
        typeof item.grounding_warning === "string" &&
        item.grounding_warning.trim().length > 0
          ? item.grounding_warning.trim()
          : null;
      const confidence =
        typeof item.confidence_score === "number" &&
        Number.isFinite(item.confidence_score)
          ? Math.min(1, Math.max(0, item.confidence_score))
          : null;
      const title =
        typeof item.title === "string" && item.title.trim().length > 0
          ? item.title.trim()
          : null;

      if (ref || quote || warning || confidence !== null || !verified) {
        pushUnique({
          clause_ref: ref,
          verbatim_quote: quote,
          grounding_verified: verified,
          grounding_warning: warning,
          confidence_score: confidence,
          source_title: title,
        });
      }
    }
  }

  if (Array.isArray(obj.cited_clauses)) {
    for (const raw of obj.cited_clauses) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const clause = raw as Record<string, unknown>;
      const ref =
        typeof clause.clause_ref === "string" &&
        clause.clause_ref.trim().length > 0
          ? clause.clause_ref.trim()
          : null;
      const quote =
        typeof clause.verbatim_quote === "string" &&
        clause.verbatim_quote.trim().length > 0
          ? clause.verbatim_quote.trim()
          : null;
      const alreadyCovered =
        ref !== null &&
        results.some(
          (r) =>
            r.clause_ref?.toLowerCase() === ref.toLowerCase() &&
            (!quote || r.verbatim_quote === quote),
        );
      if (alreadyCovered) continue;

      if (ref || quote) {
        pushUnique({
          clause_ref: ref,
          verbatim_quote: quote,
          grounding_verified: clause.verified === true,
          grounding_warning: null,
          confidence_score: null,
          source_title:
            typeof clause.title === "string" ? clause.title : null,
        });
      }
    }
  }

  return results;
}

export function extractApprovalPreviewText(approval: ApprovalRequest): {
  label: string;
  text: string;
} {
  const proposed = asJsonRecord(approval.proposed_payload_json);

  if (
    approval.status === "REVISED" &&
    typeof approval.human_feedback === "string" &&
    approval.human_feedback.trim().length > 0
  ) {
    return {
      label: "Feedback revisi",
      text: approval.human_feedback.trim(),
    };
  }

  if (
    approval.status === "REJECTED" &&
    typeof approval.human_feedback === "string" &&
    approval.human_feedback.trim().length > 0
  ) {
    return {
      label: "Alasan pembatalan",
      text: approval.human_feedback.trim(),
    };
  }

  if (
    typeof proposed.revision_notes === "string" &&
    proposed.revision_notes.trim().length > 0
  ) {
    return {
      label: `Catatan revisi v${approval.version}`,
      text: proposed.revision_notes.trim(),
    };
  }

  if (
    typeof proposed.summary === "string" &&
    proposed.summary.trim().length > 0
  ) {
    return {
      label: "Ringkasan usulan",
      text: proposed.summary.trim(),
    };
  }

  if (
    typeof proposed.raw_message === "string" &&
    proposed.raw_message.trim().length > 0
  ) {
    return {
      label: "Pesan klien",
      text: proposed.raw_message.trim(),
    };
  }

  const lineItems = Array.isArray(proposed.line_items) ? proposed.line_items : [];
  if (lineItems.length > 0) {
    return {
      label: "Rincian",
      text: `${lineItems.length} item Change Order siap ditinjau.`,
    };
  }

  return {
    label: "Ringkasan",
    text:
      approval.action_type === "OVERDUE_REMINDER"
        ? "Pengingat pembayaran jatuh tempo siap dikirim setelah persetujuan Anda."
        : "Usulan Change Order menunggu tinjauan parameter dan nada bahasa.",
  };
}

export function collectVersionLineage(
  targetId: string,
  projectApprovals: ReadonlyArray<ApprovalRequest>,
): ApprovalRequest[] {
  const byId = new Map<string, ApprovalRequest>();
  const childrenByParent = new Map<string, ApprovalRequest[]>();

  for (const row of projectApprovals) {
    byId.set(row.id, row);
    if (row.parent_approval_id) {
      const list = childrenByParent.get(row.parent_approval_id) ?? [];
      list.push(row);
      childrenByParent.set(row.parent_approval_id, list);
    }
  }

  const target = byId.get(targetId);
  if (!target) {
    return [];
  }

  const seenUp = new Set<string>([target.id]);
  let root = target;
  while (root.parent_approval_id) {
    const parent = byId.get(root.parent_approval_id);
    if (!parent || seenUp.has(parent.id)) {
      break;
    }
    seenUp.add(parent.id);
    root = parent;
  }

  const collected: ApprovalRequest[] = [];
  const visited = new Set<string>([root.id]);
  const queue: ApprovalRequest[] = [root];

  while (queue.length > 0) {
    const current = queue.shift()!;
    collected.push(current);
    const children = childrenByParent.get(current.id) ?? [];
    for (const child of children) {
      if (!visited.has(child.id)) {
        visited.add(child.id);
        queue.push(child);
      }
    }
  }

  collected.sort((a, b) => {
    if (a.version !== b.version) {
      return a.version - b.version;
    }
    return a.created_at.localeCompare(b.created_at);
  });

  return collected;
}
