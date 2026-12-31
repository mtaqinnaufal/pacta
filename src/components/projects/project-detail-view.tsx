"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Link2,
  ListChecks,
  Lock,
  Mail,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import {
  ContractStatusBadge,
  getRevisionQuotaMeta,
} from "@/components/projects/contract-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  daysOverdue,
  formatDateTimeWIB,
  formatDateWIB,
  formatRupiah,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  ChangeOrder,
  ChangeOrderStatus,
  ClauseType,
  ContractClause,
  ContractDocument,
  Invoice,
  InvoiceStatus,
  PaymentTerm,
  Project,
} from "@/types/database";

export interface ProjectDetailViewProps {
  project: Project;
  activeContract: ContractDocument | null;
  clauses: ContractClause[];
  changeOrders: ChangeOrder[];
  invoices: Invoice[];
  referenceNow: string;
}

function safeFormatDate(date: string | null): string {
  if (!date) return "Belum ditentukan";
  try {
    return formatDateWIB(date);
  } catch {
    return date;
  }
}

function safeFormatDateTime(date: string | null): string {
  if (!date) return "—";
  try {
    return formatDateTimeWIB(date);
  } catch {
    return date;
  }
}

function safeDaysOverdue(dueDate: string | null, referenceNow: string): number {
  if (!dueDate) return 0;
  try {
    return daysOverdue(dueDate, referenceNow);
  } catch {
    return 0;
  }
}

function parsePaymentTerms(value: unknown): PaymentTerm[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .map((item) => ({
      milestone_name:
        typeof item.milestone_name === "string"
          ? item.milestone_name
          : "Termin Pembayaran",
      amount_idr:
        typeof item.amount_idr === "number" && Number.isFinite(item.amount_idr)
          ? item.amount_idr
          : 0,
      due_date_rule:
        typeof item.due_date_rule === "string" ? item.due_date_rule : "",
      verbatim_quote:
        typeof item.verbatim_quote === "string" ? item.verbatim_quote : "",
    }));
}

function getLineItemsCount(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function getClauseTypeLabel(type: ClauseType): string {
  switch (type) {
    case "DELIVERABLE":
      return "Deliverable";
    case "EXCLUSION":
      return "Eksklusi";
    case "REVISION_RULE":
      return "Aturan Revisi";
    case "PAYMENT_TERM":
      return "Termin";
    default:
      return "Pasal Umum";
  }
}

function ChangeOrderStatusBadge({ status }: { status: ChangeOrderStatus }) {
  if (status === "CLIENT_APPROVED") {
    return (
      <Badge
        variant="outline"
        className="border-success/35 bg-success/10 text-success"
      >
        <CheckCircle2 className="size-3" aria-hidden="true" />
        CLIENT_APPROVED
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge
        variant="outline"
        className="border-border bg-muted text-muted-foreground"
      >
        CANCELLED
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-primary/35 bg-primary/10 text-primary"
    >
      ISSUED
    </Badge>
  );
}

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  if (status === "PAID") {
    return (
      <Badge
        variant="outline"
        className="border-success/35 bg-success/10 text-success"
      >
        <CheckCircle2 className="size-3" aria-hidden="true" />
        PAID
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge
        variant="outline"
        className="border-border bg-muted text-muted-foreground"
      >
        CANCELLED
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-warning/45 bg-warning/20 text-warning-foreground"
    >
      UNPAID
    </Badge>
  );
}

function VerbatimQuoteBlock({ quote }: { quote: string | null }) {
  if (!quote || quote.trim() === "") return null;
  return (
    <blockquote className="mt-2.5 rounded-r-md border-l-2 border-primary/40 bg-muted/45 px-3 py-2 text-xs leading-relaxed text-muted-foreground italic">
      &ldquo;{quote}&rdquo;
    </blockquote>
  );
}

export function ProjectDetailView({
  project,
  activeContract,
  clauses,
  changeOrders,
  invoices,
  referenceNow,
}: ProjectDetailViewProps) {
  const [copiedPortal, setCopiedPortal] = useState(false);

  const quota = getRevisionQuotaMeta(
    activeContract?.revisions_used,
    activeContract?.revision_limit,
  );
  const hasPortalActivity = changeOrders.length > 0 || invoices.length > 0;
  const isBaselineLocked = activeContract?.status === "ACTIVE_BASELINE";
  const hasPendingAddendum = project.pending_addendum_value_idr > 0;

  const deliverableClauses = clauses.filter(
    (c) => c.clause_type === "DELIVERABLE",
  );
  const exclusionClauses = clauses.filter((c) => c.clause_type === "EXCLUSION");
  const paymentTermClauses = clauses.filter(
    (c) => c.clause_type === "PAYMENT_TERM",
  );
  const paymentTermsJson = parsePaymentTerms(activeContract?.payment_terms_json);

  async function handleCopyPortalLink() {
    const portalUrl = `${window.location.origin}/portal/${project.portal_access_token}`;
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopiedPortal(true);
      toast.success("Tautan Client Portal berhasil disalin.");
      window.setTimeout(() => setCopiedPortal(false), 2000);
    } catch {
      // Fallback jika Clipboard API tidak tersedia
      try {
        const helper = document.createElement("textarea");
        helper.value = portalUrl;
        helper.setAttribute("readonly", "");
        helper.style.position = "absolute";
        helper.style.left = "-9999px";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
        setCopiedPortal(true);
        toast.success("Tautan Client Portal berhasil disalin.");
        window.setTimeout(() => setCopiedPortal(false), 2000);
      } catch {
        toast.error("Gagal menyalin tautan. Buka Client Portal lalu salin URL.");
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Proyek */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 px-2">
            <Link href="/projects">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Kembali ke Proyek
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {hasPortalActivity ? (
              <Badge
                variant="outline"
                className="border-success/35 bg-success/10 text-[11px] text-success"
              >
                <span
                  className="size-1.5 rounded-full bg-success"
                  aria-hidden="true"
                />
                Portal Aktif
              </Badge>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyPortalLink}
              className="h-8"
            >
              {copiedPortal ? (
                <Check className="size-3.5 text-success" aria-hidden="true" />
              ) : (
                <Link2 className="size-3.5" aria-hidden="true" />
              )}
              {copiedPortal ? "Tautan Disalin" : "Salin Tautan Client Portal"}
            </Button>
            {hasPortalActivity ? (
              <Button asChild variant="ghost" size="icon-sm" title="Buka Client Portal">
                <Link
                  href={`/portal/${project.portal_access_token}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Buka Client Portal di tab baru"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium tracking-wider text-primary uppercase">
              Detail Proyek
            </p>
            <ContractStatusBadge status={activeContract?.status ?? null} />
            {activeContract?.locked_at ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                Dikunci {safeFormatDateTime(activeContract.locked_at)}
              </span>
            ) : null}
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {project.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="font-medium text-foreground/85">
              {project.client_name}
            </span>
            {project.client_email ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 text-xs">
                <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{project.client_email}</span>
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* 4 Kartu Metrik Ringkasan */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border border-border/80 ring-0" size="sm">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Wallet className="size-3.5 text-primary" aria-hidden="true" />
              Nilai Kontrak
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="font-heading text-xl font-semibold tabular-nums text-foreground">
              {formatRupiah(project.base_value_idr)}
            </p>
            {hasPendingAddendum ? (
              <Badge
                variant="outline"
                className="border-warning/45 bg-warning/20 text-[11px] text-warning-foreground"
              >
                +{formatRupiah(project.pending_addendum_value_idr)} menunggu
                persetujuan
              </Badge>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Tidak ada addendum tertunda
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0" size="sm">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Calendar className="size-3.5 text-primary" aria-hidden="true" />
              Tenggat Proyek
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="font-heading text-xl font-semibold text-foreground">
              {safeFormatDate(project.deadline_date)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Zona waktu Asia/Jakarta (WIB)
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0" size="sm">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              Kuota Revisi
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className={cn(
                  "font-heading text-xl font-semibold tabular-nums",
                  quota.isExhausted
                    ? "text-destructive"
                    : quota.isNearLimit
                      ? "text-warning-foreground"
                      : "text-foreground",
                )}
              >
                {quota.label}
              </p>
              {quota.isExhausted ? (
                <Badge variant="destructive" className="h-5 text-[10px]">
                  <AlertTriangle className="size-3" aria-hidden="true" />
                  Kuota habis
                </Badge>
              ) : quota.limit !== null ? (
                <span className="text-[11px] text-muted-foreground">
                  Sisa {Math.max(0, quota.limit - quota.used)}
                </span>
              ) : null}
            </div>
            {quota.limit !== null ? (
              <Progress
                value={quota.percent}
                aria-label={`Kuota revisi ${quota.used} dari ${quota.limit}`}
                className={cn(
                  "h-2 bg-muted",
                  quota.isExhausted
                    ? "[&>[data-slot=progress-indicator]]:bg-destructive"
                    : quota.isNearLimit
                      ? "[&>[data-slot=progress-indicator]]:bg-warning"
                      : "[&>[data-slot=progress-indicator]]:bg-primary",
                )}
              />
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Batas revisi belum ditentukan
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0" size="sm">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Clock className="size-3.5 text-primary" aria-hidden="true" />
              Tarif Ekstra/Jam
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="font-heading text-xl font-semibold tabular-nums text-foreground">
              {activeContract?.overtime_hourly_rate_idr !== null &&
              activeContract?.overtime_hourly_rate_idr !== undefined
                ? `${formatRupiah(activeContract.overtime_hourly_rate_idr)}/jam`
                : "Belum ditetapkan"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Dasar perhitungan Change Order
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Callout jika kontrak masih DRAFT atau belum ada */}
      {!isBaselineLocked ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-warning/45 bg-warning/15 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-warning-foreground"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-warning-foreground">
                {activeContract
                  ? "Baseline kontrak masih berstatus DRAFT"
                  : "Proyek ini belum memiliki dokumen kontrak"}
              </p>
              <p className="text-xs leading-relaxed text-warning-foreground/90">
                {activeContract
                  ? "Klausul belum dikunci sebagai baseline aktif. Buat & kunci baseline kontrak baru melalui alur Proyek Baru sebelum menjalankan Audit Scope Creep."
                  : "Unggah berkas PDF kontrak atau tempel teks SOW agar klausul deliverable, eksklusi, dan kuota revisi dapat dikunci."}
              </p>
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 shrink-0 bg-background text-xs text-foreground"
          >
            <Link href="/projects/new">
              <Plus className="size-3.5" aria-hidden="true" />
              Unggah / Kunci Kontrak
            </Link>
          </Button>
        </div>
      ) : null}

      {/* Tabs Utama */}
      <Tabs defaultValue="contract" className="gap-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
          <TabsTrigger value="contract" className="h-8 flex-none px-3 text-xs sm:text-sm">
            <FileCheck2 className="size-3.5 shrink-0" aria-hidden="true" />
            Kontrak &amp; Pasal
          </TabsTrigger>
          <TabsTrigger value="audit" className="h-8 flex-none px-3 text-xs sm:text-sm">
            <Bot className="size-3.5 shrink-0" aria-hidden="true" />
            Audit Scope Creep
          </TabsTrigger>
          <TabsTrigger value="documents" className="h-8 flex-none px-3 text-xs sm:text-sm">
            <Receipt className="size-3.5 shrink-0" aria-hidden="true" />
            Change Order &amp; Invoice
            {changeOrders.length + invoices.length > 0 ? (
              <Badge
                variant="secondary"
                className="ml-0.5 h-4 min-w-4 px-1 text-[10px] tabular-nums"
              >
                {changeOrders.length + invoices.length}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Kontrak & Pasal */}
        <TabsContent value="contract" className="space-y-4">
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-base font-semibold">
                Ringkasan Klausul Baseline
              </CardTitle>
              <CardDescription className="text-xs">
                {activeContract
                  ? `Menampilkan ${clauses.length} pasal terstruktur dari dokumen kontrak ${activeContract.status}.`
                  : "Belum ada klausul kontrak yang tersimpan untuk proyek ini."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!activeContract && clauses.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
                  <FileText
                    className="mx-auto mb-2 size-6 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-foreground">
                    Belum ada kontrak terpasang
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                    Unggah PDF kontrak atau tempel teks SOW agar Pacta dapat
                    memecah deliverables, eksklusi, dan termin pembayaran.
                  </p>
                </div>
              ) : (
                <Tabs defaultValue="deliverables" className="gap-4">
                  <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
                    <TabsTrigger
                      value="deliverables"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <ListChecks className="size-3.5 shrink-0" aria-hidden="true" />
                      Deliverables ({deliverableClauses.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="exclusions"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <ShieldBan className="size-3.5 shrink-0" aria-hidden="true" />
                      Exclusions ({exclusionClauses.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="payments"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <Wallet className="size-3.5 shrink-0" aria-hidden="true" />
                      Termin Pembayaran (
                      {paymentTermsJson.length || paymentTermClauses.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="all"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
                      Semua Pasal ({clauses.length})
                    </TabsTrigger>
                  </TabsList>

                  {/* Sub-tab: Deliverables */}
                  <TabsContent value="deliverables" className="space-y-3">
                    {deliverableClauses.length === 0 ? (
                      <EmptyClauseBox text="Belum ada pasal deliverable yang tercatat pada kontrak ini." />
                    ) : (
                      deliverableClauses.map((clause) => (
                        <ClauseItemCard key={clause.id} clause={clause} />
                      ))
                    )}
                  </TabsContent>

                  {/* Sub-tab: Exclusions */}
                  <TabsContent value="exclusions" className="space-y-3">
                    {exclusionClauses.length === 0 ? (
                      <EmptyClauseBox text="Belum ada pasal eksklusi (out-of-scope) yang tercatat pada kontrak ini." />
                    ) : (
                      exclusionClauses.map((clause) => (
                        <ClauseItemCard key={clause.id} clause={clause} />
                      ))
                    )}
                  </TabsContent>

                  {/* Sub-tab: Termin Pembayaran */}
                  <TabsContent value="payments" className="space-y-3">
                    {paymentTermsJson.length > 0 ? (
                      paymentTermsJson.map((term, idx) => (
                        <div
                          key={`${term.milestone_name}-${idx}`}
                          className="rounded-lg border border-border/80 bg-muted/20 p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="text-[11px]">
                                  Termin #{idx + 1}
                                </Badge>
                                <p className="text-sm font-semibold text-foreground">
                                  {term.milestone_name}
                                </p>
                              </div>
                              {term.due_date_rule ? (
                                <p className="text-xs text-muted-foreground">
                                  Jatuh tempo: {term.due_date_rule}
                                </p>
                              ) : null}
                            </div>
                            <p className="shrink-0 font-heading text-sm font-semibold tabular-nums text-foreground">
                              {term.amount_idr > 0
                                ? formatRupiah(term.amount_idr)
                                : "Sesuai persentase"}
                            </p>
                          </div>
                          <VerbatimQuoteBlock quote={term.verbatim_quote} />
                        </div>
                      ))
                    ) : paymentTermClauses.length > 0 ? (
                      paymentTermClauses.map((clause) => (
                        <ClauseItemCard key={clause.id} clause={clause} />
                      ))
                    ) : (
                      <EmptyClauseBox text="Belum ada termin pembayaran yang tercatat pada kontrak ini." />
                    )}
                  </TabsContent>

                  {/* Sub-tab: Semua Pasal */}
                  <TabsContent value="all" className="space-y-3">
                    {clauses.length === 0 ? (
                      <EmptyClauseBox text="Belum ada klausul kontrak yang tersimpan." />
                    ) : (
                      clauses.map((clause) => (
                        <ClauseItemCard
                          key={clause.id}
                          clause={clause}
                          showTypeBadge
                        />
                      ))
                    )}
                  </TabsContent>
                </Tabs>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Audit Scope Creep (slot untuk TASK-07) */}
        <TabsContent value="audit">
          <Card
            data-slot="scope-audit-slot"
            className="border border-border/80 ring-0"
          >
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bot className="size-4 text-primary" aria-hidden="true" />
                  <CardTitle className="font-heading text-base font-semibold">
                    Audit Scope Creep &amp; Live Tool-Calling Trace
                  </CardTitle>
                </div>
                <ContractStatusBadge status={activeContract?.status ?? null} />
              </div>
              <CardDescription className="text-xs">
                Bandingkan permintaan klien dari WhatsApp/email terhadap klausul
                baseline kontrak secara otomatis dengan bukti kutipan verbatim.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Kesiapan Baseline
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    {isBaselineLocked ? (
                      <>
                        <CheckCircle2
                          className="size-4 text-success"
                          aria-hidden="true"
                        />
                        Siap diaudit
                      </>
                    ) : (
                      <>
                        <AlertTriangle
                          className="size-4 text-warning-foreground"
                          aria-hidden="true"
                        />
                        Belum terkunci
                      </>
                    )}
                  </p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Jumlah Pasal Rujukan
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                    {clauses.length} klausul aktif
                  </p>
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Sisa Kuota Revisi
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-sm font-semibold tabular-nums",
                      quota.isExhausted ? "text-destructive" : "text-foreground",
                    )}
                  >
                    {quota.limit !== null
                      ? `${Math.max(0, quota.limit - quota.used)} tersisa (${quota.label})`
                      : "Belum ditetapkan"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border bg-muted/25 px-6 py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <ShieldAlert className="size-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-foreground">
                  Panel Audit Scope Creep akan dipasang pada TASK-07
                </p>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                  Slot ini disiapkan untuk formulir input permintaan klien,
                  streaming trace pemanggilan tool agen AI, dan tombol konfirmasi
                  temuan menuju antrean Persetujuan HITL.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Change Order & Invoice */}
        <TabsContent value="documents" className="space-y-4">
          {/* Change Orders */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Change Order ({changeOrders.length})
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Daftar addendum ruang lingkup yang telah diterbitkan atau
                disetujui klien.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {changeOrders.length === 0 ? (
                <EmptyClauseBox text="Belum ada Change Order yang diterbitkan untuk proyek ini." />
              ) : (
                changeOrders.map((co) => {
                  const itemsCount = getLineItemsCount(co.line_items_json);
                  return (
                    <div
                      key={co.id}
                      className="flex flex-col gap-3 rounded-lg border border-border/80 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-heading text-sm font-semibold text-foreground">
                            {co.co_number}
                          </span>
                          <ChangeOrderStatusBadge status={co.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-medium tabular-nums text-foreground">
                            {formatRupiah(co.total_amount_idr)}
                          </span>
                          {itemsCount > 0 ? (
                            <span>{itemsCount} butir pekerjaan</span>
                          ) : null}
                          {co.new_deadline_date ? (
                            <span className="inline-flex items-center gap-1">
                              <Calendar
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              Tenggat baru: {safeFormatDate(co.new_deadline_date)}
                            </span>
                          ) : null}
                          {co.client_approved_at ? (
                            <span className="text-success">
                              Disetujui {safeFormatDateTime(co.client_approved_at)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {co.pdf_storage_path ? (
                          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                            <a
                              href={`/api/documents/change-order/${co.id}/pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              Unduh PDF
                            </a>
                          </Button>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[11px] text-muted-foreground"
                          >
                            PDF belum tersedia
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Invoices */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Invoice ({invoices.length})
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Tagihan termin proyek beserta status pelunasan dan indikator
                keterlambatan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {invoices.length === 0 ? (
                <EmptyClauseBox text="Belum ada invoice yang tercatat untuk proyek ini." />
              ) : (
                invoices.map((inv) => {
                  const overdueDays =
                    inv.status === "UNPAID"
                      ? safeDaysOverdue(inv.due_date, referenceNow)
                      : 0;

                  return (
                    <div
                      key={inv.id}
                      className="flex flex-col gap-3 rounded-lg border border-border/80 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-heading text-sm font-semibold text-foreground">
                            {inv.invoice_number}
                          </span>
                          <InvoiceStatusBadge status={inv.status} />
                          {overdueDays > 0 ? (
                            <Badge
                              variant="destructive"
                              className="h-5 text-[11px] tabular-nums"
                            >
                              <AlertTriangle
                                className="size-3"
                                aria-hidden="true"
                              />
                              Terlambat H+{overdueDays}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs font-medium text-foreground/90">
                          {inv.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-semibold tabular-nums text-foreground">
                            {formatRupiah(inv.amount_idr)}
                          </span>
                          {inv.due_date ? (
                            <span className="inline-flex items-center gap-1">
                              <Calendar
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              Jatuh tempo: {safeFormatDate(inv.due_date)}
                            </span>
                          ) : null}
                          {inv.status === "PAID" && inv.paid_at ? (
                            <span className="text-success">
                              Lunas {safeFormatDateTime(inv.paid_at)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {inv.midtrans_payment_url && inv.status === "UNPAID" ? (
                          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                            <a
                              href={inv.midtrans_payment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              Tautan Midtrans
                            </a>
                          </Button>
                        ) : null}
                        {inv.pdf_storage_path ? (
                          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                            <a
                              href={`/api/documents/invoice/${inv.id}/pdf`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              Unduh PDF
                            </a>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ClauseItemCard({
  clause,
  showTypeBadge = false,
}: {
  clause: ContractClause;
  showTypeBadge?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border/80 bg-muted/20 p-4">
      <div className="flex flex-wrap items-center gap-2">
        {showTypeBadge ? (
          <Badge variant="secondary" className="text-[11px]">
            {getClauseTypeLabel(clause.clause_type)}
          </Badge>
        ) : null}
        {clause.clause_ref ? (
          <Badge variant="outline" className="border-primary/25 text-[11px] text-primary">
            {clause.clause_ref}
          </Badge>
        ) : null}
        {clause.title ? (
          <p className="text-sm font-semibold text-foreground">{clause.title}</p>
        ) : null}
      </div>
      {clause.description && clause.description !== clause.title ? (
        <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">
          {clause.description}
        </p>
      ) : null}
      <VerbatimQuoteBlock quote={clause.verbatim_quote} />
    </div>
  );
}

function EmptyClauseBox({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
      {text}
    </p>
  );
}
