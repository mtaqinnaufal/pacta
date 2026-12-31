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
  Loader2,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  { label: string; shortLabel: string; className: string }
> = {
  IN_SCOPE: {
    label: "IN_SCOPE",
    shortLabel: "Dalam Lingkup",
    className: "border-success/35 bg-success/10 text-success",
  },
  REVISION_WITHIN_QUOTA: {
    label: "REVISION_WITHIN_QUOTA",
    shortLabel: "Revisi (Dalam Kuota)",
    className: "border-primary/35 bg-primary/10 text-primary",
  },
  OUT_OF_SCOPE_NEW_FEATURE: {
    label: "OUT_OF_SCOPE_NEW_FEATURE",
    shortLabel: "Fitur Baru (Out-of-Scope)",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  OUT_OF_SCOPE_EXCEEDED_REVISION: {
    label: "OUT_OF_SCOPE_EXCEEDED_REVISION",
    shortLabel: "Revisi Lewat Kuota",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  NEEDS_HUMAN_CLARIFICATION: {
    label: "NEEDS_HUMAN_CLARIFICATION",
    shortLabel: "Perlu Klarifikasi Manusia",
    className: "border-warning/45 bg-warning/20 text-warning-foreground",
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
      <Badge
        variant="outline"
        className="border-success/35 bg-success/10 text-[11px] text-success"
      >
        <ShieldCheck className="size-3" aria-hidden="true" />
        Terverifikasi
      </Badge>
    );
  }

  return (
    <div className="space-y-1">
      <Badge
        variant="outline"
        className="h-auto whitespace-normal border-warning/45 bg-warning/20 py-0.5 text-left text-[11px] leading-snug text-warning-foreground"
      >
        <ShieldX className="size-3 shrink-0" aria-hidden="true" />
        Klausul Tidak Terverifikasi — Wajib Tinjau Manusia
      </Badge>
      {item.grounding_warning ? (
        <p className="text-[11px] leading-snug text-warning-foreground/90">
          {item.grounding_warning}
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
    <div className="flex flex-col gap-0.5">
      <Badge
        variant="outline"
        className={cn(
          "h-auto w-fit max-w-full whitespace-normal break-words font-mono text-[10px] leading-tight md:whitespace-nowrap",
          meta.className,
        )}
      >
        {meta.label}
      </Badge>
      <span className="text-[11px] text-muted-foreground">
        {meta.shortLabel}
      </span>
    </div>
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

  const showErrorState = status === "FAILED" || (Boolean(errorMessage) && !isStreaming);

  const revisionsWithinQuotaCount = items.filter(
    (item) => item.classification === "REVISION_WITHIN_QUOTA",
  ).length;

  async function handleConfirmInScope() {
    if (!runId || isConfirming) return;
    setIsConfirming(true);
    try {
      const response = await fetch(`/api/agent/audit/${runId}/confirm-in-scope`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        revisions_added?: number;
      };

      if (response.status === 409) {
        toast.warning(
          payload.error ??
            "Status audit sudah berubah sebelumnya. Memuat ulang riwayat terbaru.",
        );
        await onConfirmed?.();
        router.refresh();
        return;
      }

      if (!response.ok) {
        toast.error(
          payload.error ?? "Gagal mengonfirmasi hasil audit dalam ruang lingkup.",
        );
        return;
      }

      setConfirmedLocally(true);
      const added = payload.revisions_added ?? 0;
      toast.success(
        added > 0
          ? `Audit dikonfirmasi! Kuota revisi terpakai bertambah +${added}.`
          : "Audit in-scope berhasil dikonfirmasi tanpa pengurangan kuota revisi.",
      );
      await onConfirmed?.();
      router.refresh();
    } catch {
      toast.error(
        "Tidak dapat menghubungi server saat mengonfirmasi audit. Silakan coba lagi.",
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
          className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-destructive">
                Eksekusi Agen Audit Gagal
              </p>
              <p className="break-words text-xs leading-relaxed text-destructive/90">
                {errorMessage ??
                  "Terjadi kesalahan tak terduga saat memproses permintaan audit. Anda dapat menjalankan ulang audit."}
              </p>
            </div>
          </div>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="h-8 shrink-0 border-destructive/40 bg-background text-xs text-destructive hover:bg-destructive/10"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Jalankan Ulang Audit
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Kartu Aksi HITL ketika PAUSED_FOR_HUMAN */}
      {showHitlBanner ? (
        <div
          role="status"
          data-slot="hitl-pause-card"
          className="flex flex-col gap-4 rounded-xl border-2 border-warning/60 bg-warning/15 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning/30 text-warning-foreground">
              <PauseCircle className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-warning-foreground sm:text-base">
                Agen Berhenti di Gerbang Persetujuan Manusia (HITL)
              </p>
              <p className="text-xs leading-relaxed text-warning-foreground/90">
                Tidak ada Change Order, Invoice, tautan pembayaran, atau email yang
                dikirim otomatis. Tinjau bukti kutipan pasal, sesuaikan biaya/diskon,
                dan pilih nada balasan sebelum eksekusi.
              </p>
            </div>
          </div>
          <Button asChild size="sm" className="h-9 shrink-0 px-4 text-xs sm:text-sm">
            <Link href={`/approvals/${approvalRequestId}`}>
              Tinjau di HITL Approval Center
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}

      {/* Kartu Konfirmasi In-Scope 1-Klik / Terkonfirmasi */}
      {showConfirmInScopeButton ? (
        <div
          role="status"
          data-slot="confirm-in-scope-card"
          className="flex flex-col gap-3 rounded-xl border border-success/40 bg-success/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Seluruh Permintaan Berada di Dalam Lingkup / Kuota Revisi
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {revisionsWithinQuotaCount > 0
                  ? `Konfirmasi untuk menyelesaikan audit dan menambahkan +${revisionsWithinQuotaCount} pemakaian kuota revisi proyek.`
                  : "Konfirmasi untuk menutup audit tanpa biaya tambahan dan tanpa pengurangan kuota revisi."}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={isConfirming}
            onClick={handleConfirmInScope}
            className="h-9 shrink-0 px-4 text-xs sm:text-sm"
          >
            {isConfirming ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {isConfirming
              ? "Mengonfirmasi..."
              : "Konfirmasi & Perbarui Kuota Revisi"}
          </Button>
        </div>
      ) : null}

      {allSafeInScope && isAlreadyConfirmed ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-success/35 bg-success/10 px-4 py-3 text-xs text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="font-semibold">
            Terkonfirmasi (IN_SCOPE_CONFIRMED)
          </span>
          <span className="text-foreground/80">
            — Audit telah selesai dan kuota revisi proyek sudah disinkronkan.
          </span>
        </div>
      ) : null}

      {/* Ringkasan & Tabel Hasil Audit */}
      {(summary || hasItems) ? (
        <Card className="min-w-0 max-w-full overflow-hidden border border-border/80 ring-0">
          <CardHeader className="space-y-3 border-b border-border/60 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <CardTitle className="font-heading text-base font-semibold">
                  Hasil Audit &amp; Bukti Klausul ({items.length} Butir)
                </CardTitle>
                {summary ? (
                  <CardDescription className="text-xs leading-relaxed text-foreground/85">
                    {summary}
                  </CardDescription>
                ) : null}
              </div>
              {clientRequestStatus ? (
                <Badge
                  variant="outline"
                  className="shrink-0 font-mono text-[10px] text-muted-foreground"
                >
                  {clientRequestStatus}
                </Badge>
              ) : null}
            </div>

            {/* Ringkasan Quote Deterministik */}
            {hasQuoteBillable && quote ? (
              <div
                data-slot="deterministic-quote-summary"
                className="grid gap-2.5 rounded-lg border border-primary/25 bg-primary/5 p-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="size-3" aria-hidden="true" />
                    Total Estimasi Jam
                  </p>
                  <p className="font-heading text-base font-semibold tabular-nums text-foreground">
                    {quote.total_hours} jam
                  </p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    Tarif: {formatRupiah(quote.hourly_rate_idr)}/jam
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Wallet className="size-3" aria-hidden="true" />
                    Total Biaya Deterministik
                  </p>
                  <p className="font-heading text-base font-semibold tabular-nums text-primary">
                    {formatRupiah(quote.total_amount_idr)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {quote.hourly_rate_source === "CONTRACT_OVERTIME_RATE"
                      ? "Tarif lembur kontrak"
                      : "Default rate card profil"}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Calendar className="size-3" aria-hidden="true" />
                    Tambahan Hari Kerja
                  </p>
                  <p className="font-heading text-base font-semibold tabular-nums text-foreground">
                    +{quote.added_workdays} hari kerja
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {quote.workday_rule}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Calendar className="size-3" aria-hidden="true" />
                    Estimasi Tenggat Baru
                  </p>
                  <p className="font-heading text-base font-semibold text-foreground">
                    {safeFormatDeadline(quote.new_deadline_date)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Zona waktu WIB
                  </p>
                </div>
              </div>
            ) : null}
          </CardHeader>

          <CardContent className="min-w-0 max-w-full pt-4">
            {items.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border bg-muted/25 px-4 py-6 text-center text-xs text-muted-foreground">
                Belum ada item hasil audit untuk ditampilkan.
              </p>
            ) : (
              <>
                {/* Desktop: Tabel Penuh */}
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[22%] min-w-[190px]">
                          Butir Permintaan
                        </TableHead>
                        <TableHead className="w-[22%] min-w-[215px]">
                          Klasifikasi
                        </TableHead>
                        <TableHead className="w-[32%] min-w-[240px]">
                          Bukti Pasal &amp; Grounding
                        </TableHead>
                        <TableHead className="w-[10%] text-right">
                          Keyakinan
                        </TableHead>
                        <TableHead className="w-[14%] min-w-[120px] text-right">
                          Estimasi &amp; Biaya
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item) => {
                        const nums = getItemQuoteNumbers(item, quote);
                        const confidencePct = Math.round(
                          item.confidence_score * 100,
                        );
                        return (
                          <TableRow key={item.id} className="align-top">
                            <TableCell className="whitespace-normal">
                              <div className="space-y-1">
                                <p className="text-sm font-semibold text-foreground">
                                  {item.title}
                                </p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                  {item.summary}
                                </p>
                                <p className="text-[11px] leading-relaxed text-foreground/80">
                                  <span className="font-medium">Alasan:</span>{" "}
                                  {item.rationale}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="whitespace-normal">
                              <ClassificationBadge
                                classification={item.classification}
                              />
                            </TableCell>
                            <TableCell className="whitespace-normal">
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {item.cited_clause_ref ? (
                                    <Badge
                                      variant="outline"
                                      className="border-primary/25 text-[11px] text-primary"
                                    >
                                      {item.cited_clause_ref}
                                    </Badge>
                                  ) : (
                                    <span className="text-[11px] text-muted-foreground italic">
                                      Tanpa rujukan pasal
                                    </span>
                                  )}
                                </div>
                                {item.verbatim_quote ? (
                                  <blockquote className="rounded-r-md border-l-2 border-primary/40 bg-muted/45 px-2.5 py-1.5 text-[11px] leading-relaxed text-muted-foreground italic">
                                    &ldquo;{item.verbatim_quote}&rdquo;
                                  </blockquote>
                                ) : null}
                                <GroundingBadge item={item} />
                              </div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span
                                className={cn(
                                  "text-sm font-semibold",
                                  confidencePct < 70
                                    ? "text-warning-foreground"
                                    : "text-foreground",
                                )}
                              >
                                {confidencePct}%
                              </span>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {nums.isBillable ? (
                                <div className="space-y-0.5">
                                  <p className="text-sm font-semibold text-foreground">
                                    {formatRupiah(nums.subtotalIdr)}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {nums.hours} jam
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-0.5">
                                  <p className="text-xs font-medium text-success">
                                    Rp 0
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {nums.hours} jam
                                  </p>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile: Kartu Bertumpuk */}
                <div className="space-y-3 md:hidden">
                  {items.map((item) => {
                    const nums = getItemQuoteNumbers(item, quote);
                    const confidencePct = Math.round(
                      item.confidence_score * 100,
                    );
                    return (
                      <div
                        key={item.id}
                        className="min-w-0 max-w-full space-y-3 rounded-lg border border-border/80 bg-muted/15 p-3.5"
                      >
                        <div className="space-y-2">
                          <ClassificationBadge
                            classification={item.classification}
                          />
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-foreground">
                              {item.title}
                            </p>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {item.summary}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5 rounded-md border border-border/60 bg-background/80 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {item.cited_clause_ref ? (
                              <Badge
                                variant="outline"
                                className="border-primary/25 text-[11px] text-primary"
                              >
                                {item.cited_clause_ref}
                              </Badge>
                            ) : (
                              <span className="text-[11px] text-muted-foreground italic">
                                Tanpa rujukan pasal
                              </span>
                            )}
                            <span
                              className={cn(
                                "text-[11px] font-semibold tabular-nums",
                                confidencePct < 70
                                  ? "text-warning-foreground"
                                  : "text-foreground",
                              )}
                            >
                              Keyakinan {confidencePct}%
                            </span>
                          </div>
                          {item.verbatim_quote ? (
                            <blockquote className="rounded-r-md border-l-2 border-primary/40 bg-muted/45 px-2.5 py-1.5 text-[11px] leading-relaxed text-muted-foreground italic">
                              &ldquo;{item.verbatim_quote}&rdquo;
                            </blockquote>
                          ) : null}
                          <GroundingBadge item={item} />
                        </div>

                        <p className="text-xs leading-relaxed text-foreground/85">
                          <span className="font-semibold">Alasan:</span>{" "}
                          {item.rationale}
                        </p>

                        <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
                          <span className="text-muted-foreground">
                            Estimasi: <strong className="tabular-nums text-foreground">{nums.hours} jam</strong>
                          </span>
                          <span
                            className={cn(
                              "font-heading text-sm font-semibold tabular-nums",
                              nums.isBillable ? "text-primary" : "text-success",
                            )}
                          >
                            {nums.isBillable
                              ? formatRupiah(nums.subtotalIdr)
                              : "Rp 0"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
