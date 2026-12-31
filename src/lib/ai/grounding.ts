import "server-only";

import type {
  AuditItem,
  RawAuditItem,
} from "@/lib/schemas/audit";
import type { ContractClause } from "@/types/database";

export const UNVERIFIED_GROUNDING_WARNING =
  "Klausul Tidak Terverifikasi — Wajib Tinjau Manusia";

export const CONFIDENCE_THRESHOLD = 0.7;

const MIN_SUBSTRING_QUOTE_LENGTH = 12;

/**
 * Normalisasi teks untuk perbandingan grounding:
 * lowercase, normalisasi Unicode NFKC, hapus tanda baca, rapikan spasi.
 */
export function normalizeTextForGrounding(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Ekstrak referensi pasal kanonis (mis. "Pasal 3 — Pengecualian" -> "pasal 3")
 * agar pencocokan tetap akurat meski LLM menambahkan judul pasal.
 */
export function extractCanonicalClauseRef(input: string): string {
  const normalized = normalizeTextForGrounding(input);
  const match = normalized.match(
    /\b(pasal|bagian|ayat|bab|poin|section|article|clause)\s+\d+(?:\s+\d+)*/,
  );
  if (match) {
    return match[0].trim();
  }
  return normalized;
}

function clauseRefMatches(
  citedRef: string | null,
  clause: Pick<ContractClause, "clause_ref" | "title">,
): boolean {
  if (!citedRef || !citedRef.trim()) {
    return false;
  }

  const normalizedCited = normalizeTextForGrounding(citedRef);
  if (!normalizedCited) {
    return false;
  }

  const dbRef = clause.clause_ref?.trim() ?? "";
  if (dbRef) {
    const normalizedDbRef = normalizeTextForGrounding(dbRef);
    if (normalizedCited === normalizedDbRef) {
      return true;
    }
    const canonicalCited = extractCanonicalClauseRef(citedRef);
    const canonicalDb = extractCanonicalClauseRef(dbRef);
    if (canonicalCited && canonicalDb && canonicalCited === canonicalDb) {
      return true;
    }
    return false;
  }

  // Fallback jika baris contract_clauses tidak menyimpan clause_ref (mis. hasil lock manual).
  const dbTitle = clause.title?.trim() ?? "";
  if (dbTitle) {
    const normalizedTitle = normalizeTextForGrounding(dbTitle);
    return (
      normalizedCited === normalizedTitle ||
      normalizedTitle.includes(normalizedCited) ||
      normalizedCited.includes(normalizedTitle)
    );
  }

  return false;
}

function verbatimQuoteMatches(
  citedQuote: string | null,
  clause: Pick<ContractClause, "clause_ref" | "title" | "verbatim_quote">,
): boolean {
  if (!citedQuote || !citedQuote.trim()) {
    return false;
  }

  const dbVerbatim = clause.verbatim_quote?.trim() ?? "";
  if (!dbVerbatim) {
    return false;
  }

  const normalizedCited = normalizeTextForGrounding(citedQuote);
  const normalizedDbVerbatim = normalizeTextForGrounding(dbVerbatim);

  if (!normalizedCited || !normalizedDbVerbatim) {
    return false;
  }

  if (normalizedCited === normalizedDbVerbatim) {
    return true;
  }

  if (
    normalizedCited.length >= MIN_SUBSTRING_QUOTE_LENGTH &&
    normalizedDbVerbatim.includes(normalizedCited)
  ) {
    return true;
  }

  // Jika LLM menyertakan header pasal/judul bersama kutipan verbatim penuh.
  const combinedSource = normalizeTextForGrounding(
    `${clause.clause_ref ?? ""} ${clause.title ?? ""} ${dbVerbatim}`,
  );
  if (
    normalizedCited.length >= MIN_SUBSTRING_QUOTE_LENGTH &&
    combinedSource.includes(normalizedCited)
  ) {
    return true;
  }

  // Jika kutipan DB pendek namun seluruhnya muncul di dalam kutipan LLM (tanpa teks karangan panjang).
  if (
    normalizedDbVerbatim.length >= 20 &&
    normalizedCited.includes(normalizedDbVerbatim)
  ) {
    return true;
  }

  return false;
}

function findMatchingClause(
  item: Pick<RawAuditItem, "cited_clause_ref" | "verbatim_quote">,
  contractClauses: ReadonlyArray<ContractClause>,
): ContractClause | null {
  const hasRef = Boolean(item.cited_clause_ref?.trim());
  const hasQuote = Boolean(item.verbatim_quote?.trim());

  if (!hasRef || !hasQuote) {
    // Jika salah satu kosong, tidak cukup untuk sitasi terverifikasi penuh.
    return null;
  }

  // Prioritaskan baris dengan kecocokan eksak nomor pasal + kutipan verbatim.
  for (const clause of contractClauses) {
    if (
      clauseRefMatches(item.cited_clause_ref, clause) &&
      verbatimQuoteMatches(item.verbatim_quote, clause)
    ) {
      return clause;
    }
  }

  return null;
}

/**
 * Memverifikasi sitasi pasal (`cited_clause_ref` dan `verbatim_quote`) terhadap
 * `contract_clauses` milik proyek serta menurunkan klasifikasi menjadi
 * `NEEDS_HUMAN_CLARIFICATION` jika `confidence_score < 0.7`.
 */
export function verifyClauseGrounding(
  items: ReadonlyArray<RawAuditItem>,
  contractClauses: ReadonlyArray<ContractClause>,
): AuditItem[] {
  return items.map((item, index) => {
    const matchedClause = findMatchingClause(item, contractClauses);
    const groundingVerified = matchedClause !== null;
    const lowConfidence = item.confidence_score < CONFIDENCE_THRESHOLD;

    const finalClassification = lowConfidence
      ? "NEEDS_HUMAN_CLARIFICATION"
      : item.classification;

    const originalClassification =
      finalClassification !== item.classification ? item.classification : null;

    return {
      ...item,
      id: item.id?.trim() || `item-${index + 1}`,
      cited_clause_ref: matchedClause?.clause_ref ?? item.cited_clause_ref ?? null,
      verbatim_quote: item.verbatim_quote ?? null,
      classification: finalClassification,
      grounding_verified: groundingVerified,
      grounding_warning: groundingVerified ? null : UNVERIFIED_GROUNDING_WARNING,
      matched_clause_id: matchedClause?.id ?? null,
      original_classification: originalClassification,
    };
  });
}
