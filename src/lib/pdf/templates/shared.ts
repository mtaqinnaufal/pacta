import { Font, StyleSheet } from "@react-pdf/renderer";

import { formatDateTimeWIB, formatDateWIB, formatRupiah } from "@/lib/format";
import type { BankInfo, ClauseType } from "@/types/database";

// Nonaktifkan pemenggalan kata Inggris bawaan agar kata Bahasa Indonesia tidak terpotong (mis. "sig-nage").
Font.registerHyphenationCallback((word) => [word]);

/**
 * Palet warna dokumen PDF Pacta (selaras dengan tema slate, indigo, emerald di globals.css).
 * Menggunakan font bawaan PDF Type 1: Helvetica, Helvetica-Bold, Helvetica-Oblique
 * (zero external font fetch).
 */
export const PDF_COLORS = {
  white: "#FFFFFF",
  canvas: "#F8FAFC",
  surfaceSubtle: "#F1F5F9",
  border: "#CBD5E1",
  borderLight: "#E2E8F0",
  ink: "#0F172A",
  inkSecondary: "#334155",
  muted: "#64748B",
  primary: "#4338CA",
  primaryLight: "#EEF2FF",
  primaryBorder: "#C7D2FE",
  success: "#047857",
  successLight: "#ECFDF5",
  successBorder: "#A7F3D0",
  warning: "#B45309",
  warningLight: "#FFFBEB",
  warningBorder: "#FDE68A",
  danger: "#BE123C",
  dangerLight: "#FFF1F2",
  dangerBorder: "#FECDD3",
} as const;

export const pdfStyles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 8.8,
    color: PDF_COLORS.ink,
    backgroundColor: PDF_COLORS.white,
    paddingTop: 28,
    paddingBottom: 44,
    paddingHorizontal: 34,
    // CATATAN: Jangan pasang `lineHeight` pada <Page> — di @react-pdf/renderer v4
    // hal itu membuat elemen `fixed` (accentBar & footer) tidak dirender.
  },
  accentBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: PDF_COLORS.primary,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.border,
    marginBottom: 12,
  },
  brandBlock: {
    flexDirection: "column",
    maxWidth: "56%",
  },
  brandBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  brandMark: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: PDF_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
  },
  brandMarkText: {
    color: PDF_COLORS.white,
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    lineHeight: 1,
  },
  brandName: {
    fontFamily: "Helvetica-Bold",
    fontSize: 15,
    color: PDF_COLORS.ink,
    letterSpacing: 0.2,
  },
  brandTagline: {
    fontSize: 7.5,
    color: PDF_COLORS.muted,
    marginTop: 1,
  },
  docMetaBlock: {
    alignItems: "flex-end",
    maxWidth: "42%",
  },
  docTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 13,
    color: PDF_COLORS.primary,
    letterSpacing: 0.6,
    textAlign: "right",
  },
  docNumber: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    color: PDF_COLORS.ink,
    marginTop: 3,
    textAlign: "right",
  },
  docMetaText: {
    fontSize: 8,
    color: PDF_COLORS.inkSecondary,
    marginTop: 2,
    textAlign: "right",
  },
  statusBadge: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.2,
    letterSpacing: 0.4,
  },
  partiesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  partyCard: {
    width: "48.5%",
    backgroundColor: PDF_COLORS.canvas,
    borderWidth: 1,
    borderColor: PDF_COLORS.borderLight,
    borderRadius: 4,
    padding: 9,
  },
  partyLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.9,
    color: PDF_COLORS.muted,
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  partyName: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.2,
    color: PDF_COLORS.ink,
    marginBottom: 2,
  },
  partyDetail: {
    fontSize: 8,
    color: PDF_COLORS.inkSecondary,
    marginTop: 1.5,
    lineHeight: 1.25,
  },
  section: {
    marginBottom: 11,
  },
  sectionTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: PDF_COLORS.primary,
    letterSpacing: 0.6,
    marginBottom: 5,
    paddingBottom: 2.5,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.primaryBorder,
  },
  table: {
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: PDF_COLORS.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.border,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableHeaderCell: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.6,
    color: PDF_COLORS.inkSecondary,
    letterSpacing: 0.3,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.borderLight,
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: "flex-start",
  },
  tableRowLast: {
    borderBottomWidth: 0,
  },
  tableRowAlt: {
    backgroundColor: PDF_COLORS.canvas,
  },
  tableCell: {
    fontSize: 8.3,
    color: PDF_COLORS.ink,
    lineHeight: 1.35,
  },
  tableCellBold: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.3,
    color: PDF_COLORS.ink,
    lineHeight: 1.35,
  },
  tableCellMuted: {
    fontSize: 7.6,
    color: PDF_COLORS.muted,
    marginTop: 2,
    lineHeight: 1.3,
  },
  textRight: {
    textAlign: "right",
  },
  textCenter: {
    textAlign: "center",
  },
  totalsWrapper: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8,
  },
  totalsBox: {
    width: "52%",
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 4,
    overflow: "hidden",
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.borderLight,
    backgroundColor: PDF_COLORS.white,
  },
  totalLineLabel: {
    fontSize: 8.3,
    color: PDF_COLORS.inkSecondary,
  },
  totalLineValue: {
    fontSize: 8.3,
    color: PDF_COLORS.ink,
    fontFamily: "Helvetica-Bold",
  },
  totalFinalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: PDF_COLORS.primaryLight,
  },
  totalFinalLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.2,
    color: PDF_COLORS.primary,
  },
  totalFinalValue: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.2,
    color: PDF_COLORS.primary,
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 34,
    right: 34,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.borderLight,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerText: {
    fontSize: 7.2,
    color: PDF_COLORS.muted,
  },
});

export interface PdfFreelancerInfo {
  fullName: string | null;
  businessName: string | null;
  email: string | null;
  bankInfo: BankInfo;
}

export interface PdfProjectClientInfo {
  projectName: string;
  clientName: string;
  clientEmail: string | null;
  contractRef?: string | null;
  originalDeadlineDate?: string | null;
}

export interface NormalizedPdfLineItem {
  title: string;
  description: string | null;
  clauseRef: string | null;
  estimatedHours: number;
  hourlyRateIdr: number;
  subtotalIdr: number;
}

export interface NormalizedPdfCitedClause {
  clauseRef: string;
  verbatimQuote: string;
  clauseType: ClauseType | null;
  verified: boolean | null;
}

const SYMBOL_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  [/[\u00A0\u202F]/g, " "],
  [/\u2192/g, "->"],
  [/\u2190/g, "<-"],
  [/\u2194/g, "<->"],
  [/[\u2713\u2714]/g, "[v]"],
  [/[\u2715\u2716\u2717\u2718]/g, "[x]"],
  [/\u2265/g, ">="],
  [/\u2264/g, "<="],
  [/\u2260/g, "!="],
  [/\u00D7/g, "x"],
  [/\u2026/g, "..."],
  [/[\u201C\u201D]/g, '"'],
  [/[\u2018\u2019]/g, "'"],
  [/[\u2013\u2014]/g, "-"],
];

/**
 * Menormalkan string agar aman dirender dengan font Type 1 Helvetica (WinAnsiEncoding)
 * tanpa karakter tofu atau spasi non-breaking yang merusak pencocokan teks.
 */
export function sanitizePdfText(
  value: string | null | undefined,
  fallback = "-",
): string {
  if (typeof value !== "string") {
    return fallback;
  }

  let normalized = value.replace(/\r\n/g, "\n");
  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }

  // Buang karakter kontrol non-newline dan simbol astral (emoji).
  normalized = normalized
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\uD800-\uDFFF]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  return normalized.length > 0 ? normalized : fallback;
}

export function formatPdfRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return sanitizePdfText(formatRupiah(safeAmount), "Rp 0");
}

function parsePdfDateValue(value: string | Date): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  // Tangani format date-only PostgreSQL (YYYY-MM-DD) secara eksplisit pada WIB.
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00+07:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatPdfDateWIB(
  value: string | Date | null | undefined,
  fallback = "-",
): string {
  if (!value) {
    return fallback;
  }
  const parsed = parsePdfDateValue(value);
  if (!parsed) {
    return fallback;
  }
  return sanitizePdfText(formatDateWIB(parsed), fallback);
}

export function formatPdfDateTimeWIB(
  value: string | Date | null | undefined,
  fallback = "-",
): string {
  if (!value) {
    return fallback;
  }
  const parsed = parsePdfDateValue(value);
  if (!parsed) {
    return fallback;
  }
  return sanitizePdfText(formatDateTimeWIB(parsed), fallback);
}

export function formatPdfHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) {
    return "0 jam";
  }
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(hours);
  return `${sanitizePdfText(formatted, "0")} jam`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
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

function toOptionalString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const cleaned = sanitizePdfText(value, "");
  return cleaned.length > 0 ? cleaned : null;
}

const VALID_CLAUSE_TYPES = new Set<ClauseType>([
  "DELIVERABLE",
  "EXCLUSION",
  "REVISION_RULE",
  "PAYMENT_TERM",
  "GENERAL",
]);

export function normalizeLineItems(raw: unknown): NormalizedPdfLineItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const items: NormalizedPdfLineItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = asRecord(raw[i]);
    if (!entry) {
      continue;
    }

    const rawTitle = toOptionalString(entry.title);
    const rawDesc = toOptionalString(entry.description);
    const title = rawTitle ?? rawDesc ?? `Item Tambahan ${i + 1}`;
    const description =
      rawTitle && rawDesc && rawDesc !== rawTitle ? rawDesc : null;

    const clauseRef =
      toOptionalString(entry.clause_ref) ??
      toOptionalString(entry.cited_clause_ref);
    const estimatedHours = Math.max(0, toFiniteNumber(entry.estimated_hours, 0));
    const hourlyRateIdr = Math.max(
      0,
      Math.round(toFiniteNumber(entry.hourly_rate_idr, 0)),
    );
    const computedSubtotal = Math.round(estimatedHours * hourlyRateIdr);
    const rawSubtotal = toFiniteNumber(entry.subtotal_idr, Number.NaN);
    const subtotalIdr =
      Number.isFinite(rawSubtotal) && rawSubtotal >= 0
        ? Math.round(rawSubtotal)
        : computedSubtotal;

    items.push({
      title,
      description,
      clauseRef,
      estimatedHours,
      hourlyRateIdr,
      subtotalIdr,
    });
  }

  return items;
}

export function normalizeCitedClauses(raw: unknown): NormalizedPdfCitedClause[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const clauses: NormalizedPdfCitedClause[] = [];
  for (const item of raw) {
    const entry = asRecord(item);
    if (!entry) {
      continue;
    }

    const clauseRef =
      toOptionalString(entry.clause_ref) ??
      toOptionalString(entry.cited_clause_ref) ??
      "Pasal Kontrak";
    const verbatimQuote =
      toOptionalString(entry.verbatim_quote) ??
      toOptionalString(entry.quote) ??
      "Kutipan pasal belum tersedia.";
    const rawType = typeof entry.clause_type === "string" ? entry.clause_type : "";
    const clauseType = VALID_CLAUSE_TYPES.has(rawType as ClauseType)
      ? (rawType as ClauseType)
      : null;
    const verified =
      typeof entry.verified === "boolean"
        ? entry.verified
        : typeof entry.grounding_verified === "boolean"
          ? entry.grounding_verified
          : null;

    clauses.push({
      clauseRef,
      verbatimQuote,
      clauseType,
      verified,
    });
  }

  return clauses;
}

export function normalizeBankInfo(raw: unknown): BankInfo {
  const entry = asRecord(raw);
  if (!entry) {
    return {};
  }
  return {
    bank_name: toOptionalString(entry.bank_name) ?? undefined,
    account_number: toOptionalString(entry.account_number) ?? undefined,
    account_holder: toOptionalString(entry.account_holder) ?? undefined,
  };
}
