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
  FolderKanban,
  Loader2,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { PageHeader } from "@/components/layout/page-header";
import {
  ContractStatusBadge,
  getRevisionQuotaMeta,
} from "@/components/projects/contract-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { DashboardSummary } from "@/lib/dashboard/data";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type OverdueAgentApiResponse = {
  agent_run_id?: string | null;
  status?: string;
  overdue_found?: number;
  queued_count?: number;
  skipped_existing_count?: number;
  approval_ids?: string[];
  error?: string;
};

type OverdueRunBanner = {
  overdue_found: number;
  queued_count: number;
  skipped_existing_count: number;
};

function safeFormatDate(date: string | null): string {
  if (!date) return "Belum ditentukan";
  try {
    return formatDateWIB(date);
  } catch {
    return date;
  }
}

export function DashboardClient({
  initialSummary,
}: {
  initialSummary: DashboardSummary;
}) {
  const router = useRouter();
  const [syncedInitial, setSyncedInitial] =
    useState<DashboardSummary>(initialSummary);
  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [runningOverdue, setRunningOverdue] = useState(false);
  const [overdueBanner, setOverdueBanner] = useState<OverdueRunBanner | null>(
    null,
  );
  const [overdueError, setOverdueError] = useState<string | null>(null);

  // Sync props saat router.refresh() atau kembali dari cache <Activity>.
  if (initialSummary !== syncedInitial) {
    setSyncedInitial(initialSummary);
    setSummary(initialSummary);
  }

  async function refreshSummaryClient() {
    try {
      const response = await fetch("/api/dashboard/summary", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) return;
      const fresh = (await response.json()) as DashboardSummary;
      setSummary(fresh);
    } catch {
      // Tetap gunakan data terakhir jika penyegaran latar gagal.
    }
  }

  async function handleRunOverdueAgent() {
    if (runningOverdue) return;
    setRunningOverdue(true);
    setOverdueError(null);
    setOverdueBanner(null);

    try {
      const response = await fetch("/api/agent/overdue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({}),
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as
        | OverdueAgentApiResponse
        | null;

      if (!response.ok) {
        throw new Error(
          data?.error ?? "Gagal menjalankan agen pemulihan arus kas.",
        );
      }

      const result: OverdueRunBanner = {
        overdue_found: data?.overdue_found ?? 0,
        queued_count: data?.queued_count ?? 0,
        skipped_existing_count: data?.skipped_existing_count ?? 0,
      };
      setOverdueBanner(result);

      if (result.queued_count > 0) {
        toast.success(
          `${result.queued_count} draf penagihan overdue berhasil diantrekan ke HITL.`,
        );
      } else if (result.overdue_found > 0) {
        toast.info(
          `Ditemukan ${result.overdue_found} invoice overdue, seluruhnya sudah ada di antrean HITL.`,
        );
      } else {
        toast.success("Tidak ada invoice jatuh tempo yang perlu ditindaklanjuti.");
      }

      await refreshSummaryClient();
      if (data && typeof data.queued_count === "number" && data.queued_count > 0) {
        window.dispatchEvent(
          new CustomEvent("pacta:approvals-updated", {
            detail: { delta: data.queued_count },
          }),
        );
      }
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Tidak dapat terhubung ke server saat menjalankan agen.";
      setOverdueError(message);
      toast.error(message);
    } finally {
      setRunningOverdue(false);
    }
  }

  const hasPendingApprovals = summary.pending_approvals_count > 0;
  const hasOverdue = summary.overdue_invoices.count > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Ringkasan"
        title="Dashboard"
        description="Pantau dampak bisnis dari kontrak yang terjaga dan arus kas yang lebih terkendali."
        actions={
          <Button
            type="button"
            size="lg"
            onClick={handleRunOverdueAgent}
            disabled={runningOverdue}
            className="h-9 px-3.5"
          >
            {runningOverdue ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Radar className="size-4" aria-hidden="true" />
            )}
            {runningOverdue
              ? "Memindai invoice overdue…"
              : "Jalankan Agen Pemulihan Arus Kas"}
          </Button>
        }
      />

      {overdueError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{overdueError}</p>
        </div>
      ) : null}

      {overdueBanner ? (
        <section
          aria-live="polite"
          className="flex flex-col gap-3 rounded-xl border border-success/35 bg-success/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-success/15 text-success">
              <CheckCircle2 className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Pemindaian Agen Pemulihan Arus Kas Selesai
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ditemukan{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {overdueBanner.overdue_found}
                </strong>{" "}
                invoice jatuh tempo ·{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {overdueBanner.queued_count}
                </strong>{" "}
                diantrekan ke HITL ·{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {overdueBanner.skipped_existing_count}
                </strong>{" "}
                dilewati (sudah di antrean). Email tidak dikirim otomatis.
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="h-8 shrink-0 bg-background">
            <Link href="/approvals?action_type=OVERDUE_REMINDER">
              Tinjau di Persetujuan HITL
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </section>
      ) : null}

      {/* 4 Kartu KPI */}
      <section
        aria-label="KPI dampak bisnis"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card className="border border-border/80 ring-0">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">
              Pendapatan Terlindungi
            </CardDescription>
            <CardAction>
              <span className="flex size-8 items-center justify-center rounded-lg bg-success/12 text-success">
                <Wallet className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatRupiah(summary.protected_revenue_idr)}
            </p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              CO aktif/disetujui + invoice lunas non-CO
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">
              Kasus Scope Creep Terdeteksi
            </CardDescription>
            <CardAction>
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <ShieldAlert className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.scope_creep_detected_count}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                kasus
              </span>
            </p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Total item OUT_OF_SCOPE hasil audit agen &amp; CO
            </p>
          </CardContent>
        </Card>

        <Link
          href="/approvals"
          className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Card
            className={cn(
              "h-full border transition-colors ring-0",
              hasPendingApprovals
                ? "border-primary/40 bg-primary/[0.03] group-hover:border-primary"
                : "border-border/80 group-hover:border-primary/40",
            )}
          >
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium">
                Menunggu Persetujuan Anda (HITL)
              </CardDescription>
              <CardAction>
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </span>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-1 pt-0">
              <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {summary.pending_approvals_count}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  antrean
                </span>
              </p>
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                {hasPendingApprovals
                  ? "Buka gerbang persetujuan"
                  : "Tidak ada antrean tertunda"}
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </p>
            </CardContent>
          </Card>
        </Link>

        <Card
          className={cn(
            "border ring-0",
            hasOverdue ? "border-warning/40 bg-warning/[0.04]" : "border-border/80",
          )}
        >
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">
              Tagihan Jatuh Tempo (Overdue)
            </CardDescription>
            <CardAction>
              <span className="flex size-8 items-center justify-center rounded-lg bg-warning/15 text-warning-foreground">
                <Clock className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatRupiah(summary.overdue_invoices.total_amount_idr)}
            </p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {summary.overdue_invoices.count} invoice UNPAID melewati tenggat
              (WIB)
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Grafik + Ringkasan HITL */}
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="min-w-0 border border-border/80 ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-base font-semibold">
              Kontrak Awal vs Change Order per Proyek
            </CardTitle>
            <CardDescription>
              Perbandingan nilai baseline kontrak dengan tambahan nilai Change
              Order / addendum yang telah disetujui atau diterbitkan.
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <RevenueChart data={summary.chart_data} />
          </CardContent>
        </Card>

        <Card className="flex flex-col border border-border/80 ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-base font-semibold">
              Antrean Persetujuan HITL
            </CardTitle>
            <CardDescription>
              Aksi berisiko tinggi (Change Order &amp; pengingat overdue) wajib
              disetujui sebelum dikirim.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <span
              className={cn(
                "flex size-12 items-center justify-center rounded-xl",
                hasPendingApprovals
                  ? "bg-primary/12 text-primary"
                  : "bg-success/12 text-success",
              )}
            >
              <ShieldCheck className="size-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {hasPendingApprovals
                  ? `${summary.pending_approvals_count} permintaan menunggu keputusan Anda`
                  : "Semua antrean sudah ditinjau"}
              </p>
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                {hasPendingApprovals
                  ? "Periksa kutipan pasal, sunting nominal bila perlu, pilih nada bahasa Indonesia, lalu setujui pengiriman."
                  : "Jalankan audit scope creep atau agen pemulihan arus kas untuk memantau proyek aktif Anda."}
              </p>
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <Button asChild variant={hasPendingApprovals ? "default" : "outline"} size="sm">
                <Link href="/approvals">
                  Buka Antrean HITL
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/audit-log">Lihat Audit Trail</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daftar Proyek Aktif */}
      <Card className="border border-border/80 ring-0">
        <CardHeader>
          <div className="flex items-center gap-2">
            <FolderKanban className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="font-heading text-base font-semibold">
              Proyek Aktif
            </CardTitle>
          </div>
          <CardDescription>
            Status baseline kontrak, kuota revisi, dan nilai addendum per proyek.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              {summary.projects.length} proyek
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          {summary.projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <FolderKanban className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium">Belum ada proyek aktif</p>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                  Unggah kontrak PDF atau tempel teks SOW untuk mengunci
                  baseline pertama Anda dan mulai mengaudit permintaan klien.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-1">
                <Link href="/projects/new">
                  Buat Proyek Baru
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {summary.projects.map((project) => {
                const quota = getRevisionQuotaMeta(
                  project.revisions_used,
                  project.revision_limit,
                );
                return (
                  <div
                    key={project.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border/80 bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ContractStatusBadge status={project.contract_status} />
                        {project.pending_addendum_value_idr > 0 ? (
                          <Badge
                            variant="outline"
                            className="border-warning/40 bg-warning/15 text-[10px] text-warning-foreground tabular-nums"
                          >
                            +{formatRupiah(project.pending_addendum_value_idr)}{" "}
                            pending
                          </Badge>
                        ) : null}
                      </div>

                      <div className="space-y-0.5">
                        <Link
                          href={`/projects/${project.id}`}
                          className="font-heading text-sm leading-snug font-semibold text-foreground outline-none hover:text-primary focus-visible:underline"
                        >
                          {project.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {project.client_name}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/70 bg-muted/30 p-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground">
                            Kontrak awal
                          </p>
                          <p className="truncate font-semibold tabular-nums text-foreground">
                            {formatRupiah(project.base_value_idr)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Calendar className="size-2.5 shrink-0" aria-hidden="true" />
                            Tenggat
                          </p>
                          <p className="truncate font-medium text-foreground">
                            {safeFormatDate(project.deadline_date)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Kuota revisi
                          </span>
                          <span
                            className={cn(
                              "font-semibold tabular-nums",
                              quota.isExhausted
                                ? "text-destructive"
                                : quota.isNearLimit
                                  ? "text-warning-foreground"
                                  : "text-foreground",
                            )}
                          >
                            {quota.label}
                          </span>
                        </div>
                        {quota.limit !== null ? (
                          <Progress
                            value={quota.percent}
                            aria-label={`Kuota revisi ${quota.used} dari ${quota.limit}`}
                            className={cn(
                              "h-1.5 bg-muted",
                              quota.isExhausted
                                ? "[&>[data-slot=progress-indicator]]:bg-destructive"
                                : quota.isNearLimit
                                  ? "[&>[data-slot=progress-indicator]]:bg-warning"
                                  : "[&>[data-slot=progress-indicator]]:bg-primary",
                            )}
                          />
                        ) : null}
                      </div>
                    </div>

                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 w-full justify-between text-xs"
                    >
                      <Link href={`/projects/${project.id}`}>
                        <span>Buka Proyek &amp; Audit</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
