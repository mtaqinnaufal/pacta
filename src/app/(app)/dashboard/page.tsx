import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Clock,
  FolderKanban,
  Radar,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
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

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Ringkasan dampak bisnis, proyek aktif, dan antrean persetujuan.",
};

const KPI_PLACEHOLDERS = [
  {
    label: "Rupiah terselamatkan",
    hint: "Nilai tambahan yang berhasil disepakati",
    icon: Wallet,
    tone: "bg-success/12 text-success",
  },
  {
    label: "Change order diterbitkan",
    hint: "Dokumen resmi pasca-persetujuan",
    icon: Receipt,
    tone: "bg-accent text-accent-foreground",
  },
  {
    label: "Invoice terlambat",
    hint: "Belum lunas melewati jatuh tempo",
    icon: Clock,
    tone: "bg-warning/15 text-warning-foreground",
  },
  {
    label: "Estimasi pemulihan",
    hint: "Potensi tagihan yang dapat ditindaklanjuti",
    icon: TrendingUp,
    tone: "bg-primary/10 text-primary",
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Ringkasan"
        title="Dashboard"
        description="Pantau dampak bisnis dari kontrak yang terjaga dan arus kas yang lebih terkendali."
        actions={
          <Button disabled size="lg" className="h-9 px-3.5" title="Tersedia pada tahap F5">
            <Radar className="size-4" aria-hidden="true" />
            Audit Arus Kas Overdue
          </Button>
        }
      />

      <section aria-label="KPI dampak bisnis" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_PLACEHOLDERS.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="border border-border/80 ring-0">
              <CardHeader className="pb-1">
                <CardDescription className="text-xs font-medium">
                  {kpi.label}
                </CardDescription>
                <CardAction>
                  <span
                    className={`flex size-8 items-center justify-center rounded-lg ${kpi.tone}`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-1 pt-0">
                <p className="font-heading text-2xl font-semibold tracking-tight text-muted-foreground/70">
                  —
                </p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {kpi.hint}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-base font-semibold">
              Dampak Bisnis
            </CardTitle>
            <CardDescription>
              Grafik batang nilai Change Order dan invoice yang berhasil dipulihkan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <BarChart3 className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Belum ada data untuk divisualisasikan
                </p>
                <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Grafik Recharts akan terisi otomatis setelah proyek, Change
                  Order, dan invoice mulai tercatat.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <CardTitle className="font-heading text-base font-semibold">
              Antrean Persetujuan
            </CardTitle>
            <CardDescription>
              Aksi berisiko tinggi menunggu keputusan Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-success/12 text-success">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium">Tidak ada persetujuan tertunda</p>
              <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
                Setiap usulan Change Order dan pengingat overdue akan berhenti di
                gerbang HITL sebelum dieksekusi.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="mt-1">
              <Link href="/approvals">
                Buka Antrean HITL
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-border/80 ring-0">
        <CardHeader>
          <div className="flex items-center gap-2">
            <FolderKanban className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="font-heading text-base font-semibold">
              Proyek Aktif
            </CardTitle>
          </div>
          <CardDescription>
            Proyek dengan baseline kontrak terkunci dan sisa kuota revisi.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary" className="text-[11px]">
              0 proyek
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <FolderKanban className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium">Belum ada proyek aktif</p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                Unggah kontrak PDF atau tempel teks SOW untuk mengunci baseline
                pertama Anda dan mulai mengaudit permintaan klien.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="mt-1">
              <Link href="/projects">
                Lihat Proyek &amp; Kontrak
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
