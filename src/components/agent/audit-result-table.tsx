"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { CountUp } from "@/components/motion/count-up";
import { Highlighter } from "@/components/motion/highlighter";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AUDIT_COPY,
  CLIENT_REQUEST_STATUS_LABELS,
  SCOPE_CLASSIFICATION_LABELS,
  humanizeApiError,
  humanizeAuditText,
} from "@/lib/copy/labels";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import {
  isBillableClassification,
  requiresHumanApprovalForItems,
  type AuditClassification,
  type AuditItem,
  type DeterministicQuote,
} from "@/lib/schemas/audit";
import { cn } from "@/lib/utils";
import type { AgentRunStatus, ClientRequestStatus } from "@/types/database";

export interface AuditResultTableProps {
  runId: string | null;
  status: AgentRunStatus | null;
  clientRequestStatus: ClientRequestStatus | null;
  summary: string | null;
  items: AuditItem[];
  quote: DeterministicQuote | null;
  approvalRequestId: string | null;
  errorMessage?: string | null;
  isStreaming?: boolean;
  onRetry?: () => void;
  onConfirmed?: () => Promise<void> | void;
}

const CLASSIFICATION_META: Record<
  AuditClassification,
  { label: string; dotClass: string; textClass: string; cardTint: string }
> = {
  IN_SCOPE: {
    label: SCOPE_CLASSIFICATION_LABELS.IN_SCOPE.label,
    dotClass: "bg-success",
    textClass: "text-success",
    cardTint: "border-border/80 bg-card",
  },
  REVISION_WITHIN_QUOTA: {
    label: SCOPE_CLASSIFICATION_LABELS.REVISION_WITHIN_QUOTA.label,
    dotClass: "bg-primary",
    textClass: "text-primary",
    cardTint: "border-border/80 bg-card",
  },
  OUT_OF_SCOPE_NEW_FEATURE: {
    label: SCOPE_CLASSIFICATION_LABELS.OUT_OF_SCOPE_NEW_FEATURE.label,
    dotClass: "bg-destructive",
    textClass: "text-destructive",
    cardTint: "border-destructive/25 bg-card",
  },
  OUT_OF_SCOPE_EXCEEDED_REVISION: {
    label: SCOPE_CLASSIFICATION_LABELS.OUT_OF_SCOPE_EXCEEDED_REVISION.label,
    dotClass: "bg-destructive",
    textClass: "text-destructive",
    cardTint: "border-destructive/25 bg-card",
  },
  NEEDS_HUMAN_CLARIFICATION: {
    label: SCOPE_CLASSIFICATION_LABELS.NEEDS_HUMAN_CLARIFICATION.label,
    dotClass: "bg-amber-600",
    textClass: "text-amber-800",
    cardTint: "border-warning/60 bg-card",
  },
};

function safeFormatDeadline(dateYmd: string | null): string {
  if (!dateYmd) return "Belum ditentukan";
  try {
    const normalized = dateYmd.includes("T")
      ? dateYmd
      : `${dateYmd}T00:00:00+07:00`;
    return formatDateWIB(normalized);
  } catch {
    return dateYmd;
  }
}

function getItemQuoteNumbers(
  item: AuditItem,
  quote: DeterministicQuote | null,
): { hours: number; subtotalIdr: number; isBillable: boolean } {
  const matched = quote?.line_items.find((line) => line.item_id === item.id);
  if (matched) {
    return {
      hours: matched.estimated_hours,
      subtotalIdr: matched.subtotal_idr,
      isBillable: true,
    };
  }

  const billable =
    isBillableClassification(item.classification) && item.estimated_hours > 0;
  const rate = quote?.hourly_rate_idr ?? 0;
  return {
    hours: item.estimated_hours,
    subtotalIdr: billable ? Math.round(item.estimated_hours * rate) : 0,
    isBillable: billable,
  };
}

function GroundingBadge({ item }: { item: AuditItem }) {
  const isVerified = item.grounding_verified && !item.grounding_warning;
  if (isVerified) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
        <ShieldCheck className="size-3 shrink-0" aria-hidden="true" />
        {AUDIT_COPY.verifiedClause}
      </span>
    );
  }

  return (
    <div className="space-y-1">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold leading-snug text-amber-800">
        <ShieldX className="size-3 shrink-0" aria-hidden="true" />
        {AUDIT_COPY.unverifiedClause}
      </span>
      {item.grounding_warning ? (
        <p className="text-[11px] leading-snug text-amber-900">
          {humanizeApiError(item.grounding_warning, item.grounding_warning)}
        </p>
      ) : null}
    </div>
  );
}

function ClassificationBadge({
  classification,
}: {
  classification: AuditClassification;
}) {
  const meta = CLASSIFICATION_META[classification];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-semibold leading-tight",
        meta.textClass,
      )}
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", meta.dotClass)}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}

export function AuditResultTable({
  runId,
  status,
  clientRequestStatus,
  summary,
  items,
  quote,
  approvalRequestId,
  errorMessage = null,
  isStreaming = false,
  onRetry,
  onConfirmed,
}: AuditResultTableProps) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmedLocally, setConfirmedLocally] = useState(false);

  const hasQuoteBillable =
    quote !== null &&
    quote.total_hours > 0 &&
    items.some(
      (item) =>
        isBillableClassification(item.classification) ||
        item.classification === "NEEDS_HUMAN_CLARIFICATION",
    );

  const hasItems = items.length > 0;
  const allSafeInScope = hasItems && !requiresHumanApprovalForItems(items);
  const isAlreadyConfirmed =
    confirmedLocally ||
    status === "COMPLETED" ||
    clientRequestStatus === "IN_SCOPE_CONFIRMED";
  const showConfirmInScopeButton =
    allSafeInScope &&
    Boolean(runId) &&
    clientRequestStatus === "AUDITED" &&
    !isAlreadyConfirmed &&
    status !== "FAILED";

  const showHitlBanner =
    status === "PAUSED_FOR_HUMAN" && Boolean(approvalRequestId);

  const showErrorState =
    status === "FAILED" || (Boolean(errorMessage) && !isStreaming);

  const revisionsWithinQuotaCount = items.filter(
    (item) => item.classification === "REVISION_WITHIN_QUOTA",
  ).length;

  async function handleConfirmInScope() {
    if (!runId || isConfirming) return;
    setIsConfirming(true);
    try {
      const response = await fetch(
        `/api/agent/audit/${runId}/confirm-in-scope`,
        {
          method: "POST",
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        revisions_added?: number;
      };

      if (response.status === 409) {
        toast.warning(
          humanizeApiError(
            payload.error,
            "Status pengecekan sudah berubah sebelumnya. Memuat ulang riwayat.",
          ),
        );
        await onConfirmed?.();
        router.refresh();
        return;
      }

      if (!response.ok) {
        toast.error(
          humanizeApiError(
            payload.error,
            "Belum bisa mencatat permintaan ini. Coba sekali lagi.",
          ),
        );
        return;
      }

      setConfirmedLocally(true);
      const added = payload.revisions_added ?? 0;
      toast.success(
        added > 0
          ? `Tercatat sudah termasuk. Jatah revisi terpakai bertambah +${added}.`
          : "Tercatat sudah termasuk tanpa mengurangi jatah revisi.",
      );
      await onConfirmed?.();
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server saat mencatat hasil. Coba lagi ya.",
      );
    } finally {
      setIsConfirming(false);
    }
  }

  if (!showErrorState && !hasItems && !summary) {
    return null;
  }

  return (
    <div
      data-slot="audit-result-section"
      className="min-w-0 max-w-full space-y-4"
    >
      {/* Alert Galat jika FAILED atau stream error */}
      {showErrorState ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[18px] border border-destructive/35 bg-[var(--luar-lembut)] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-destructive">
                Capi tersandung saat memeriksa
              </p>
              <p className="break-words text-xs leading-relaxed text-destructive/90">
                {humanizeApiError(
                  errorMessage,
                  "Ada kendala saat memproses permintaan ini. Coba sekali lagi ya.",
                )}
              </p>
            </div>
          </div>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="h-9 shrink-0 border-destructive/40 bg-card text-xs text-destructive hover:bg-destructive/10"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Coba cek lagi
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Kartu Konfirmasi Sudah Termasuk */}
      {showConfirmInScopeButton ? (
        <div
          role="status"
          data-slot="confirm-in-scope-card"
          className="flex flex-col gap-3 rounded-[18px] border border-success/40 bg-success/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                {AUDIT_COPY.confirmInScopeTitle}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {revisionsWithinQuotaCount > 0
                  ? `Catat permintaan ini dan tambahkan +${revisionsWithinQuotaCount} pemakaian jatah revisi.`
                  : "Catat sebagai sudah termasuk tanpa biaya tambahan dan tanpa mengurangi jatah revisi."}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={isConfirming}
            onClick={handleConfirmInScope}
            className="h-10 shrink-0 px-4 text-xs sm:text-sm"
          >
            {isConfirming ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {isConfirming
              ? AUDIT_COPY.confirmInScopeSaving
              : AUDIT_COPY.confirmInScopeButton}
          </Button>
        </div>
      ) : null}

      {allSafeInScope && isAlreadyConfirmed ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-success/35 bg-success/10 px-4 py-3 text-xs text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="font-semibold">
            {AUDIT_COPY.confirmedInScopeLabel}
          </span>
          <span className="text-foreground/85">
            — Pengecekan selesai dan jatah revisi sudah diperbarui.
          </span>
        </div>
      ) : null}

      {/* Kartu Hasil per Permintaan */}
      {summary || hasItems ? (
        <Card className="min-w-0 max-w-full overflow-hidden border border-border/80 ring-0">
          <CardHeader className="space-y-2 border-b border-border/60 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <CardTitle className="font-heading text-base font-bold sm:text-lg">
                  Hasil pengecekan ({items.length} permintaan)
                </CardTitle>
                {summary ? (
                  <CardDescription className="text-xs leading-relaxed text-foreground/85 sm:text-sm">
                    {humanizeAuditText(summary)}
                  </CardDescription>
                ) : null}
              </div>
              {clientRequestStatus ? (
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  {CLIENT_REQUEST_STATUS_LABELS[clientRequestStatus]}
                </span>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="min-w-0 max-w-full space-y-4 pt-4">
            {items.length === 0 ? (
              <p className="rounded-[14px] border border-dashed border-border bg-muted/25 px-4 py-6 text-center text-xs text-muted-foreground">
                Belum ada hasil pengecekan untuk ditampilkan.
              </p>
            ) : (
              <div className="grid gap-3">
                {items.map((item, idx) => {
                  const nums = getItemQuoteNumbers(item, quote);
                  const meta = CLASSIFICATION_META[item.classification];
                  const lowConfidence = item.confidence_score < 0.7;

                  return (
                    <article
                      key={item.id}
                      data-slot="audit-item-card"
                      className={cn(
                        "min-w-0 space-y-3 rounded-[18px] border p-4 transition-colors",
                        meta.cardTint,
                      )}
                    >
                      {/* Baris atas: Status + Biaya */}
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <ClassificationBadge
                              classification={item.classification}
                            />
                            {lowConfidence ? (
                              <>
                                <span
                                  className="text-muted-foreground/60"
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800">
                                  <AlertTriangle
                                    className="size-3 shrink-0"
                                    aria-hidden="true"
                                  />
                                  Cek lagi, Capi agak ragu
                                </span>
                              </>
                            ) : null}
                          </div>
                          <h3 className="font-heading text-sm font-bold text-foreground sm:text-base">
                            {item.title}
                          </h3>
                        </div>

                        <div className="shrink-0 sm:text-right">
                          {nums.isBillable ? (
                            <div className="inline-flex items-baseline gap-2 sm:block">
                              <p className="font-heading text-lg font-extrabold tabular-nums text-primary">
                                <CountUp value={nums.subtotalIdr} />
                              </p>
                              <p className="text-xs tabular-nums text-muted-foreground">
                                {nums.hours} jam kerja
                              </p>
                            </div>
                          ) : (
                            <div className="inline-flex items-baseline gap-2 sm:block">
                              <p className="font-heading text-sm font-bold text-success">
                                Rp 0
                              </p>
                              <p className="text-xs tabular-nums text-muted-foreground">
                                {nums.hours > 0
                                  ? `${nums.hours} jam · termasuk`
                                  : "Termasuk kontrak"}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Alasan singkat */}
                      <p className="text-xs leading-relaxed text-foreground/85 sm:text-sm">
                        {humanizeAuditText(item.rationale || item.summary)}
                      </p>

                      {/* Kutipan pasal + sapuan stabilo */}
                      <div className="space-y-2 rounded-[14px] border border-border/65 bg-muted/25 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <FileText
                              className="size-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            {item.cited_clause_ref ? (
                              <span className="text-xs font-semibold text-primary">
                                {item.cited_clause_ref}
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                Tanpa rujukan pasal
                              </span>
                            )}
                          </div>
                          <GroundingBadge item={item} />
                        </div>

                        {item.verbatim_quote ? (
                          <Highlighter
                            active
                            block
                            delay={Math.min(idx * 0.1, 0.3)}
                            className="text-xs leading-relaxed"
                          >
                            &ldquo;{item.verbatim_quote}&rdquo;
                          </Highlighter>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Ringkasan Total Biaya & Tenggat */}
            {hasQuoteBillable && quote ? (
              <div
                data-slot="deterministic-quote-summary"
                className="grid gap-3 rounded-[18px] border border-primary/25 bg-accent/55 p-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Wallet className="size-3.5 text-primary" aria-hidden="true" />
                    Total biaya tambahan
                  </p>
                  <p className="font-heading text-xl font-extrabold tabular-nums text-primary">
                    <CountUp value={quote.total_amount_idr} />
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {quote.hourly_rate_source === "CONTRACT_OVERTIME_RATE"
                      ? AUDIT_COPY.quoteSourceNote
                      : AUDIT_COPY.quoteProfileNote}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3.5 text-primary" aria-hidden="true" />
                    Perkiraan jam kerja
                  </p>
                  <p className="font-heading text-lg font-bold tabular-nums text-foreground">
                    {quote.total_hours} jam
                  </p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    Tarif {formatRupiah(quote.hourly_rate_idr)}/jam
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="size-3.5 text-primary" aria-hidden="true" />
                    Tambahan waktu
                  </p>
                  <p className="font-heading text-lg font-bold tabular-nums text-foreground">
                    +{quote.added_workdays} hari kerja
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {quote.workday_rule}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="size-3.5 text-primary" aria-hidden="true" />
                    Tenggat baru
                  </p>
                  <p className="font-heading text-lg font-bold text-foreground">
                    {safeFormatDeadline(quote.new_deadline_date)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Waktu WIB
                  </p>
                </div>
              </div>
            ) : null}

            {/* Banner Aksi Menunggu Persetujuan */}
            {showHitlBanner ? (
              <div
                role="status"
                data-slot="hitl-pause-card"
                className="flex flex-col gap-4 rounded-[18px] border-2 border-warning/80 bg-warning/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-warning text-warning-foreground">
                    <PauseCircle className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="font-heading text-sm font-bold text-warning-foreground sm:text-base">
                      {AUDIT_COPY.hitlGateTitle}
                    </p>
                    <p className="text-xs leading-relaxed text-warning-foreground/90">
                      {AUDIT_COPY.hitlGateDescription}
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="default"
                  className="h-11 shrink-0 rounded-full px-5 text-sm font-semibold shadow-sm"
                >
                  <Link href={`/approvals/${approvalRequestId}`}>
                    {AUDIT_COPY.hitlGateButton}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
