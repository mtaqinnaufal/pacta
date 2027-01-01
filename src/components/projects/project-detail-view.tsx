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
  ShieldBan,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { ScopeAuditPanel } from "@/components/agent/scope-audit-panel";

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
  AUDIT_COPY,
  CHANGE_ORDER_STATUS_LABELS,
  CLAUSE_TYPE_LABELS,
  CONTRACT_STATUS_LABELS,
  DEMO_LABELS,
  INVOICE_STATUS_LABELS,
} from "@/lib/copy/labels";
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
  initialTab?: "contract" | "audit" | "documents";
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
  return CLAUSE_TYPE_LABELS[type];
}

function ChangeOrderStatusBadge({ status }: { status: ChangeOrderStatus }) {
  if (status === "CLIENT_APPROVED") {
    return (
      <Badge
        variant="outline"
        className="border-success/35 bg-success/10 text-success"
      >
        <CheckCircle2 className="size-3" aria-hidden="true" />
        {CHANGE_ORDER_STATUS_LABELS.CLIENT_APPROVED}
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge
        variant="outline"
        className="border-border bg-muted text-muted-foreground"
      >
        {CHANGE_ORDER_STATUS_LABELS.CANCELLED}
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-primary/35 bg-primary/10 text-primary"
    >
      {CHANGE_ORDER_STATUS_LABELS.ISSUED}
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
        {INVOICE_STATUS_LABELS.PAID}
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge
        variant="outline"
        className="border-border bg-muted text-muted-foreground"
      >
        {INVOICE_STATUS_LABELS.CANCELLED}
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-warning/60 bg-warning/35 text-warning-foreground"
    >
      {INVOICE_STATUS_LABELS.UNPAID}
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
  initialTab = "contract",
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
      toast.success("Tautan halaman untuk klien berhasil disalin.");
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
        toast.success("Tautan halaman untuk klien berhasil disalin.");
        window.setTimeout(() => setCopiedPortal(false), 2000);
      } catch {
        toast.error(
          "Belum bisa menyalin tautan. Buka halaman klien lalu salin dari bilah alamat.",
        );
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
                Halaman klien aktif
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
              {copiedPortal ? "Tautan disalin" : "Salin tautan halaman klien"}
            </Button>
            {hasPortalActivity ? (
              <Button asChild variant="ghost" size="icon-sm" title="Buka halaman untuk klien">
                <Link
                  href={`/portal/${project.portal_access_token}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Buka halaman untuk klien di tab baru"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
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
                className="border-warning/60 bg-warning/35 text-[11px] text-warning-foreground"
              >
                +{formatRupiah(project.pending_addendum_value_idr)} menunggu
                persetujuan
              </Badge>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Belum ada tambahan kerja tertunda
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
              Jatah revisi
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
                  Jatah habis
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
                aria-label={`Jatah revisi ${quota.used} dari ${quota.limit}`}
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
              Tarif tambahan per jam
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
              Dasar hitungan tambahan kerja
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Callout jika kontrak masih DRAFT atau belum ada */}
      {!isBaselineLocked ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-[18px] border border-warning/65 bg-warning/25 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-warning-foreground"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-warning-foreground">
                {activeContract
                  ? "Kontrak masih berupa draf"
                  : "Proyek ini belum punya kontrak"}
              </p>
              <p className="text-xs leading-relaxed text-warning-foreground/90">
                {activeContract
                  ? "Kunci kontraknya dulu lewat halaman Proyek baru supaya Pacta bisa mengecek permintaan klien."
                  : "Unggah PDF kontrak atau tempel teksnya agar hasil kerja, yang tidak termasuk, dan jatah revisi bisa dikunci."}
              </p>
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 shrink-0 bg-card text-xs text-foreground"
          >
            <Link href="/projects/new">
              <Plus className="size-3.5" aria-hidden="true" />
              Unggah &amp; kunci kontrak
            </Link>
          </Button>
        </div>
      ) : null}

      {/* Tabs Utama */}
      <Tabs defaultValue={initialTab} className="gap-4">
        <TabsList className="flex w-full flex-wrap justify-start gap-1 p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
          <TabsTrigger value="contract" className="h-8 flex-none px-3 text-xs sm:text-sm">
            <FileCheck2 className="size-3.5 shrink-0" aria-hidden="true" />
            Kontrak
          </TabsTrigger>
          <TabsTrigger value="audit" className="h-8 flex-none px-3 text-xs sm:text-sm">
            <Bot className="size-3.5 shrink-0" aria-hidden="true" />
            {AUDIT_COPY.tabLabel}
          </TabsTrigger>
          <TabsTrigger value="documents" className="h-8 flex-none px-3 text-xs sm:text-sm">
            <Receipt className="size-3.5 shrink-0" aria-hidden="true" />
            Dokumen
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

        {/* Tab 1: Kontrak */}
        <TabsContent value="contract" className="space-y-4">
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-base font-semibold">
                Ringkasan isi kontrak
              </CardTitle>
              <CardDescription className="text-xs">
                {activeContract
                  ? `Menampilkan ${clauses.length} pasal dari kontrak (${CONTRACT_STATUS_LABELS[activeContract.status]}).`
                  : "Belum ada pasal kontrak yang tersimpan untuk proyek ini."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!activeContract && clauses.length === 0 ? (
                <div className="rounded-[14px] border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
                  <FileText
                    className="mx-auto mb-2 size-6 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-foreground">
                    Belum ada kontrak terpasang
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                    Unggah PDF kontrak atau tempel teksnya agar Pacta mencatat
                    hasil kerja, yang tidak termasuk, dan jadwal pembayaran.
                  </p>
                </div>
              ) : (
                <Tabs defaultValue="deliverables" className="gap-4">
                  <TabsList className="flex w-full flex-wrap justify-start gap-1 p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
                    <TabsTrigger
                      value="deliverables"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <ListChecks className="size-3.5 shrink-0" aria-hidden="true" />
                      Hasil kerja ({deliverableClauses.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="exclusions"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <ShieldBan className="size-3.5 shrink-0" aria-hidden="true" />
                      Tidak termasuk ({exclusionClauses.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="payments"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <Wallet className="size-3.5 shrink-0" aria-hidden="true" />
                      Jadwal bayar (
                      {paymentTermsJson.length || paymentTermClauses.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="all"
                      className="h-7 flex-none px-2.5 text-xs"
                    >
                      <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
                      Semua pasal ({clauses.length})
                    </TabsTrigger>
                  </TabsList>

                  {/* Sub-tab: Hasil kerja */}
                  <TabsContent value="deliverables" className="space-y-3">
                    {deliverableClauses.length === 0 ? (
                      <EmptyClauseBox text="Belum ada pasal hasil kerja yang tercatat pada kontrak ini." />
                    ) : (
                      deliverableClauses.map((clause) => (
                        <ClauseItemCard key={clause.id} clause={clause} />
                      ))
                    )}
                  </TabsContent>

                  {/* Sub-tab: Tidak termasuk */}
                  <TabsContent value="exclusions" className="space-y-3">
                    {exclusionClauses.length === 0 ? (
                      <EmptyClauseBox text="Belum ada daftar pekerjaan yang dikecualikan pada kontrak ini." />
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

        {/* Tab 2: Cek permintaan */}
        <TabsContent value="audit" data-slot="scope-audit-slot" className="min-w-0">
          <ScopeAuditPanel
            project={project}
            activeContract={activeContract}
            clauses={clauses}
            clausesCount={clauses.length}
            isBaselineLocked={isBaselineLocked}
            revisionUsed={activeContract?.revisions_used ?? 0}
            revisionLimit={activeContract?.revision_limit ?? null}
          />
        </TabsContent>

        {/* Tab 3: Dokumen */}
        <TabsContent value="documents" className="space-y-4">
          {/* Tambahan kerja */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Tambahan kerja ({changeOrders.length})
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Daftar tambahan kerja di luar kontrak awal yang sudah dikirim
                atau disetujui klien.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {changeOrders.length === 0 ? (
                <EmptyClauseBox text="Belum ada tambahan kerja yang dibuat untuk proyek ini." />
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

          {/* Tagihan */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Tagihan ({invoices.length})
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Daftar tagihan proyek beserta status pelunasan dan info telat
                bayar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {invoices.length === 0 ? (
                <EmptyClauseBox text="Belum ada tagihan yang tercatat untuk proyek ini." />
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
                              {DEMO_LABELS.sandboxPaymentLabel}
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
