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
  ExternalLink,
  FolderKanban,
  Loader2,
  Radar,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { Capi } from "@/components/mascot/capi";
import { CapiThinking } from "@/components/mascot/capi-thinking";
import { CountUp } from "@/components/motion/count-up";
import { ContractStatusBadge } from "@/components/projects/contract-status-badge";
import { RevisionDotMeter } from "@/components/projects/revision-dot-meter";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CAPI_THINKING_COPY,
  DASHBOARD_COPY,
  humanizeApiError,
} from "@/lib/copy/labels";
import type { DashboardSummary } from "@/lib/dashboard/data";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

const DEMO_GUIDE_DISMISSED_KEY = "pacta_demo_guide_dismissed_v1";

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

function readGuideDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DEMO_GUIDE_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function DashboardClient({
  initialSummary,
  displayName = "Teman",
  isDemoAccount = false,
  samplePortalToken = null,
}: {
  initialSummary: DashboardSummary;
  displayName?: string;
  isDemoAccount?: boolean;
  samplePortalToken?: string | null;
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
  const [guideDismissed, setGuideDismissed] = useState<boolean>(
    readGuideDismissed,
  );

  if (initialSummary !== syncedInitial) {
    setSyncedInitial(initialSummary);
    setSummary(initialSummary);
  }

  function handleDismissGuide() {
    setGuideDismissed(true);
    try {
      window.sessionStorage.setItem(DEMO_GUIDE_DISMISSED_KEY, "1");
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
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
          humanizeApiError(
            data?.error,
            "Belum bisa memeriksa tagihan telat bayar. Coba sekali lagi.",
          ),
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
          `${result.queued_count} draf pengingat tagihan telat sudah masuk ke Perlu disetujui.`,
        );
      } else if (result.overdue_found > 0) {
        toast.info(
          `Ada ${result.overdue_found} tagihan telat bayar, semuanya sudah ada di Perlu disetujui.`,
        );
      } else {
        toast.success("Semua aman, belum ada tagihan yang lewat jatuh tempo.");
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
          ? humanizeApiError(error.message)
          : "Belum bisa terhubung ke server. Coba sekali lagi.";
      setOverdueError(message);
      toast.error(message);
    } finally {
      setRunningOverdue(false);
    }
  }

  const hasPendingApprovals = summary.pending_approvals_count > 0;
  const hasOverdue = summary.overdue_invoices.count > 0;
  const firstAuditProject =
    summary.projects.find((p) => p.contract_status === "ACTIVE_BASELINE") ??
    summary.projects[0] ??
    null;

  const greetingHeadline = hasPendingApprovals
    ? `Halo, ${displayName}. Ada ${summary.pending_approvals_count} hal yang menunggumu.`
    : hasOverdue
      ? `Halo, ${displayName}. Ada ${summary.overdue_invoices.count} tagihan yang lewat tenggat.`
      : `Halo, ${displayName}. Semua proyekmu sedang rapi.`;

  return (
    <div className="space-y-6">
      {/* Sapaan hangat + Capi (1 Capi per layar) */}
      <section className="glass flex flex-col items-start justify-between gap-4 rounded-[24px] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div className="min-w-0 space-y-1.5">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {greetingHeadline}
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {DASHBOARD_COPY.pageDescription}
          </p>
        </div>
        {!runningOverdue ? (
          <div className="hidden shrink-0 sm:block">
            <Capi state={hasPendingApprovals ? "waiting" : "idle"} size={86} />
          </div>
        ) : null}
      </section>

      {/* Panduan 3 langkah untuk akun demo (bisa ditutup) */}
      {isDemoAccount && !guideDismissed ? (
        <section
          aria-label="Panduan cepat mode coba"
          data-slot="demo-guide-checklist"
          className="rounded-[20px] border border-primary/25 bg-card p-4 shadow-xs sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              <p className="font-heading text-sm font-bold text-foreground">
                3 langkah cepat mencoba Pacta
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Tutup panduan coba"
              onClick={handleDismissGuide}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <Link
              href={
                firstAuditProject
                  ? `/projects/${firstAuditProject.id}?tab=audit`
                  : "/projects"
              }
              className="group flex items-center justify-between gap-2 rounded-[14px] border border-border/80 bg-muted/25 px-3.5 py-3 transition-colors hover:border-primary/45 hover:bg-accent/55"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">
                    Cek permintaan
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Tempel chat klien di proyek
                  </p>
                </div>
              </div>
              <ArrowRight
                className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>

            <Link
              href="/approvals"
              className="group flex items-center justify-between gap-2 rounded-[14px] border border-border/80 bg-muted/25 px-3.5 py-3 transition-colors hover:border-primary/45 hover:bg-accent/55"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">Setujui</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Ubah angka &amp; pilih gaya bahasa
                  </p>
                </div>
              </div>
              <ArrowRight
                className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>

            <Link
              href={
                samplePortalToken ? `/portal/${samplePortalToken}` : "/projects"
              }
              target={samplePortalToken ? "_blank" : undefined}
              rel={samplePortalToken ? "noopener noreferrer" : undefined}
              className="group flex items-center justify-between gap-2 rounded-[14px] border border-border/80 bg-muted/25 px-3.5 py-3 transition-colors hover:border-primary/45 hover:bg-accent/55"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  3
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">
                    Lihat sebagai klien
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Setujui &amp; coba bayar simulasi
                  </p>
                </div>
              </div>
              <ExternalLink
                className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          </div>
        </section>
      ) : null}

      {/* Proses tak tentu saat Capi mengecek tagihan telat */}
      {runningOverdue ? (
        <CapiThinking
          mode="indeterminate"
          capiState="searching"
          messages={CAPI_THINKING_COPY.indeterminate.checkOverdue}
          subtitle="Capi sedang memeriksa jatuh tempo seluruh tagihan aktif di proyekmu."
        />
      ) : null}

      {overdueError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[16px] border border-destructive/35 bg-[var(--luar-lembut)] px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{overdueError}</p>
        </div>
      ) : null}

      {overdueBanner ? (
        <section
          aria-live="polite"
          className="flex flex-col gap-3 rounded-[18px] border border-success/35 bg-success/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[12px] bg-success/15 text-success">
              <CheckCircle2 className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Pengecekan tagihan telat selesai
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Ditemukan{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {overdueBanner.overdue_found}
                </strong>{" "}
                tagihan lewat jatuh tempo ·{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {overdueBanner.queued_count}
                </strong>{" "}
                masuk ke Perlu disetujui ·{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {overdueBanner.skipped_existing_count}
                </strong>{" "}
                sudah ada sebelumnya. Belum ada email yang terkirim.
              </p>
            </div>
          </div>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-9 shrink-0 rounded-full bg-card px-4"
          >
            <Link href="/approvals?action_type=OVERDUE_REMINDER">
              Tinjau sekarang
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </section>
      ) : null}

      {/* Bento Beranda — Urutan HP: Perlu disetujui -> Tagihan telat -> Uang -> Proyek -> Grafik
          Urutan Desktop: Perlu disetujui (2 baris kiri) | Uang + Tagihan telat (kanan atas) | Grafik (kanan bawah) | Proyek (bawah penuh) */}
      <div
        aria-label="Ringkasan beranda"
        className="grid gap-4 lg:grid-cols-12"
      >
        {/* 1. Perlu kamu setujui (HP #1, Desktop kiri 2 baris) */}
        <Card
          className={cn(
            "order-1 flex flex-col justify-between border ring-0 lg:order-1 lg:col-span-4 lg:row-span-2",
            hasPendingApprovals
              ? "border-primary/40 bg-card shadow-xs"
              : "border-border/80 bg-card",
          )}
        >
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium">
              {DASHBOARD_COPY.kpiPendingApprovals}
            </CardDescription>
            <CardAction>
              <span
                className={cn(
                  "flex size-9 items-center justify-center rounded-[12px]",
                  hasPendingApprovals
                    ? "bg-warning/55 text-warning-foreground"
                    : "bg-success/12 text-success",
                )}
              >
                <ShieldCheck className="size-4.5" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-0">
            <div className="space-y-2">
              <p className="font-heading text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
                {summary.pending_approvals_count}{" "}
                <span className="text-base font-medium text-muted-foreground">
                  usulan
                </span>
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {hasPendingApprovals
                  ? "Tidak ada yang terkirim tanpa izinmu. Cek kutipan pasal, angka, dan gaya bahasanya dulu."
                  : "Semua usulan sudah kamu putuskan. Kamu bisa cek permintaan klien di halaman proyek."}
              </p>
            </div>

            <div className="space-y-2 border-t border-border/65 pt-4">
              <Button
                asChild
                variant={hasPendingApprovals ? "default" : "outline"}
                className="h-10 w-full rounded-full text-xs font-semibold sm:text-sm"
              >
                <Link href="/approvals">
                  {DASHBOARD_COPY.openQueueButton}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-8 w-full rounded-full text-xs text-muted-foreground"
              >
                <Link href="/audit-log">{DASHBOARD_COPY.openHistoryButton}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 2. Uang yang diselamatkan (HP #3, Desktop tengah atas) */}
        <Card className="order-3 border border-border/80 ring-0 lg:order-2 lg:col-span-4">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">
              {DASHBOARD_COPY.kpiSavedRevenue}
            </CardDescription>
            <CardAction>
              <span className="flex size-8 items-center justify-center rounded-[12px] bg-success/12 text-success">
                <Wallet className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-1.5 pt-0">
            <p className="font-heading text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
              <CountUp value={summary.protected_revenue_idr} />
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {DASHBOARD_COPY.kpiSavedRevenueHelper} ·{" "}
              <strong className="font-semibold text-foreground tabular-nums">
                {summary.scope_creep_detected_count}
              </strong>{" "}
              tambahan kerja terdeteksi.
            </p>
          </CardContent>
        </Card>

        {/* 3. Tagihan telat + tombol Cek sekarang (HP #2, Desktop kanan atas) */}
        <Card
          className={cn(
            "order-2 border ring-0 lg:order-3 lg:col-span-4",
            hasOverdue
              ? "border-warning/75 bg-warning/20"
              : "border-border/80 bg-card",
          )}
        >
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">
              {DASHBOARD_COPY.kpiOverdueInvoices}
            </CardDescription>
            <CardAction>
              <span className="flex size-8 items-center justify-center rounded-[12px] bg-warning/75 text-warning-foreground">
                <Clock className="size-4" aria-hidden="true" />
              </span>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <div>
              <p className="font-heading text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                <CountUp value={summary.overdue_invoices.total_amount_idr} />
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {summary.overdue_invoices.count} tagihan belum dibayar melewati
                tenggat
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={hasOverdue ? "default" : "outline"}
              onClick={handleRunOverdueAgent}
              disabled={runningOverdue}
              className="h-9 w-full rounded-full text-xs font-semibold"
            >
              {runningOverdue ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Radar className="size-3.5" aria-hidden="true" />
              )}
              {runningOverdue ? DASHBOARD_COPY.checkingOverdueButton : "Cek sekarang"}
            </Button>
          </CardContent>
        </Card>

        {/* 4. Grafik kontrak awal vs tambahan (HP #5, Desktop kanan bawah 8 col) */}
        <Card className="order-5 min-w-0 border border-border/80 ring-0 lg:order-4 lg:col-span-8">
          <CardHeader className="pb-2">
            <CardTitle className="font-heading text-base font-bold">
              {DASHBOARD_COPY.chartTitle}
            </CardTitle>
            <CardDescription className="text-xs">
              {DASHBOARD_COPY.chartDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <RevenueChart data={summary.chart_data} />
          </CardContent>
        </Card>

        {/* 5. Proyek aktif dengan meteran titik jatah revisi (HP #4, Desktop bawah 12 col) */}
        <Card className="order-4 border border-border/80 ring-0 lg:order-5 lg:col-span-12">
          <CardHeader>
            <div className="flex items-center gap-2">
              <FolderKanban className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-bold">
                Proyek aktif
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Status kontrak, meteran jatah revisi, dan tambahan kerja tiap
              proyek.
            </CardDescription>
            <CardAction>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {summary.projects.length} proyek
              </span>
            </CardAction>
          </CardHeader>
          <CardContent>
            {summary.projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-[18px] border border-dashed border-border bg-muted/25 px-6 py-10 text-center">
                <span className="flex size-11 items-center justify-center rounded-[14px] bg-accent text-accent-foreground">
                  <FolderKanban className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Belum ada proyek aktif</p>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                    Unggah PDF kontrak atau tempel teksnya untuk mengunci
                    kontrak pertamamu dan mulai memeriksa permintaan klien.
                  </p>
                </div>
                <Button asChild size="sm" className="mt-1 rounded-full px-4">
                  <Link href="/projects/new">
                    Buat proyek baru
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {summary.projects.map((project) => (
                  <div
                    key={project.id}
                    className="flex flex-col justify-between gap-4 rounded-[18px] border border-border/80 bg-card p-4 transition-colors hover:border-primary/45"
                  >
                    <div className="space-y-3">
                      {project.contract_status !== "ACTIVE_BASELINE" ||
                      project.pending_addendum_value_idr > 0 ? (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          {project.contract_status !== "ACTIVE_BASELINE" ? (
                            <ContractStatusBadge
                              status={project.contract_status}
                            />
                          ) : null}
                          {project.pending_addendum_value_idr > 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                              <span
                                className="size-1.5 shrink-0 rounded-full bg-amber-600"
                                aria-hidden="true"
                              />
                              +
                              {formatRupiah(
                                project.pending_addendum_value_idr,
                              )}{" "}
                              menunggu
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="space-y-0.5">
                        <Link
                          href={`/projects/${project.id}`}
                          className="font-heading text-sm leading-snug font-bold text-foreground outline-none hover:text-primary focus-visible:underline"
                        >
                          {project.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {project.client_name}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-[12px] border border-border/70 bg-muted/25 p-2.5 text-xs">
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
                            <Calendar
                              className="size-2.5 shrink-0"
                              aria-hidden="true"
                            />
                            Tenggat
                          </p>
                          <p className="truncate font-medium text-foreground">
                            {safeFormatDate(project.deadline_date)}
                          </p>
                        </div>
                      </div>

                      <RevisionDotMeter
                        used={project.revisions_used}
                        limit={project.revision_limit}
                        compact
                      />
                    </div>

                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-9 w-full justify-between rounded-full px-4 text-xs font-medium"
                    >
                      <Link href={`/projects/${project.id}`}>
                        <span>Buka proyek</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
