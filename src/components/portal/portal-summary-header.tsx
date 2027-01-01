"use client";

import {
  ArrowDown,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Landmark,
  User,
  Wallet,
} from "lucide-react";

import { Capi } from "@/components/mascot/capi";
import { CountUp } from "@/components/motion/count-up";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PROJECT_STATUS_LABELS } from "@/lib/copy/labels";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import type { PortalData, PortalProject } from "@/lib/portal/data";
import type { ProjectStatus } from "@/types/database";

function safeFormatDate(date: string | null): string {
  if (!date) return "Belum ditentukan";
  const trimmed = date.trim();
  if (!trimmed) return "Belum ditentukan";
  try {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? new Date(`${trimmed}T00:00:00+07:00`)
      : new Date(trimmed);
    return formatDateWIB(parsed);
  } catch {
    return date;
  }
}

function getProjectStatusLabel(status: ProjectStatus): string {
  return PROJECT_STATUS_LABELS[status] ?? status;
}

export interface PortalSummaryHeaderProps {
  project: PortalProject;
  freelancer: PortalData["freelancer"];
  pendingCoCount: number;
  unpaidInvoiceCount: number;
  totalInvoicesCount: number;
  totalChangeOrdersCount: number;
}

export function PortalSummaryHeader({
  project,
  freelancer,
  pendingCoCount,
  unpaidInvoiceCount,
  totalInvoicesCount,
  totalChangeOrdersCount,
}: PortalSummaryHeaderProps) {
  const freelancerDisplay =
    freelancer.business_name || freelancer.full_name || "Mitra Proyek";
  const hasBankInfo = Boolean(
    freelancer.bank_info.bank_name ||
      freelancer.bank_info.account_number ||
      freelancer.bank_info.account_holder,
  );

  const hasCompletedActivity =
    pendingCoCount === 0 &&
    unpaidInvoiceCount === 0 &&
    (totalInvoicesCount > 0 || totalChangeOrdersCount > 0);

  return (
    <section aria-labelledby="portal-project-heading" className="space-y-4">
      <Card className="overflow-hidden border border-border/80 shadow-sm ring-0">
        <CardHeader className="space-y-3 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className="text-[11px] font-medium text-secondary-foreground"
            >
              Proyek {getProjectStatusLabel(project.status)}
            </Badge>
            {pendingCoCount > 0 ? (
              <Badge
                variant="outline"
                className="border-warning/75 bg-warning/35 text-[11px] text-warning-foreground"
              >
                {pendingCoCount} tambahan menunggu persetujuan
              </Badge>
            ) : null}
            {unpaidInvoiceCount > 0 ? (
              <Badge
                variant="outline"
                className="border-primary/25 bg-accent/65 text-[11px] text-accent-foreground"
              >
                {unpaidInvoiceCount} tagihan belum dibayar
              </Badge>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <h1
              id="portal-project-heading"
              className="font-heading text-2xl font-bold tracking-tight text-foreground break-words sm:text-3xl"
            >
              {project.name}
            </h1>
            <div className="flex flex-col gap-1 pt-0.5 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <User
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="break-words">
                  Klien:{" "}
                  <strong className="font-semibold text-foreground">
                    {project.client_name}
                  </strong>
                </span>
              </span>
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Building2
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="break-words">
                  Pelaksana:{" "}
                  <strong className="font-semibold text-foreground">
                    {freelancerDisplay}
                  </strong>
                </span>
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-0">
          {/* Ringkasan angka utama (mobile-first) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[16px] border border-border/80 bg-muted/25 p-3.5 sm:p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Wallet className="size-3.5 text-primary" aria-hidden="true" />
                Nilai kontrak saat ini
              </p>
              <p className="mt-1.5 font-heading text-xl font-extrabold tabular-nums tracking-tight text-foreground">
                <CountUp value={project.base_value_idr} />
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Mata uang {project.currency}
              </p>
            </div>

            <div className="rounded-[16px] border border-border/80 bg-muted/25 p-3.5 sm:p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Clock
                  className="size-3.5 text-warning-foreground"
                  aria-hidden="true"
                />
                Tambahan menunggu
              </p>
              <p className="mt-1.5 font-heading text-xl font-extrabold tabular-nums tracking-tight text-foreground">
                {formatRupiah(project.pending_addendum_value_idr)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Masuk ke kontrak setelah Anda setujui
              </p>
            </div>

            <div className="rounded-[16px] border border-border/80 bg-muted/25 p-3.5 sm:p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Calendar
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                Tenggat proyek
              </p>
              <p className="mt-1.5 font-heading text-xl font-bold tracking-tight text-foreground">
                {safeFormatDate(project.deadline_date)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Zona waktu WIB (UTC+7)
              </p>
            </div>
          </div>

          {/* Panduan 1 tombol utama sesuai tahap aktif (atau Capi kecil saat semua selesai) */}
          {pendingCoCount > 0 ? (
            <div className="flex flex-col gap-3 rounded-[16px] border border-warning/75 bg-warning/25 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="font-heading text-sm font-bold text-warning-foreground">
                  Tahap berikutnya: Setujui tambahan kerja
                </p>
                <p className="text-xs leading-relaxed text-warning-foreground/90">
                  Ada {pendingCoCount} rincian tambahan kerja yang menunggu
                  persetujuan Anda sebelum pekerjaan dilanjutkan.
                </p>
              </div>
              <Button
                asChild
                size="default"
                className="h-11 w-full shrink-0 rounded-full px-5 text-sm font-semibold sm:w-auto"
              >
                <a href="#tahap-setujui">
                  Tinjau &amp; setujui
                  <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          ) : unpaidInvoiceCount > 0 ? (
            <div className="flex flex-col gap-3 rounded-[16px] border border-primary/30 bg-accent/55 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="font-heading text-sm font-bold text-foreground">
                  Tahap berikutnya: Selesaikan pembayaran tagihan
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Ada {unpaidInvoiceCount} tagihan yang belum dibayar. Anda
                  dapat mengunduh PDF atau menyelesaikan pembayaran di bawah.
                </p>
              </div>
              <Button
                asChild
                size="default"
                className="h-11 w-full shrink-0 rounded-full px-5 text-sm font-semibold sm:w-auto"
              >
                <a href="#tahap-bayar">
                  Lanjut ke pembayaran
                  <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          ) : hasCompletedActivity ? (
            <div
              data-slot="portal-all-settled"
              className="flex flex-col items-center gap-3 rounded-[16px] border border-success/35 bg-success/10 p-4 text-center sm:flex-row sm:text-left"
            >
              <Capi state="happy" size={72} />
              <div className="space-y-0.5">
                <p className="inline-flex items-center gap-1.5 font-heading text-sm font-bold text-success sm:text-base">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  Semua persetujuan dan tagihan telah selesai
                </p>
                <p className="text-xs leading-relaxed text-foreground/85">
                  Terima kasih atas kerja sama Anda. Seluruh dokumen resmi dapat
                  Anda unduh kapan saja dari halaman ini.
                </p>
              </div>
            </div>
          ) : null}

          {hasBankInfo ? (
            <div className="flex flex-col gap-1 rounded-[14px] border border-border/70 bg-muted/20 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Landmark
                  className="size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                Rekening pembayaran resmi
              </span>
              <span className="tabular-nums text-muted-foreground break-words">
                {[
                  freelancer.bank_info.bank_name,
                  freelancer.bank_info.account_number,
                  freelancer.bank_info.account_holder
                    ? `a.n. ${freelancer.bank_info.account_holder}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
