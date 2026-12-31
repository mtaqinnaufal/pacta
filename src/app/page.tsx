import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquare,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/lib/format";

const STEPS = [
  {
    number: "01",
    title: "Unggah kontrak",
    description:
      "Tempel PDF kontrak atau teks SOW. Pacta mengekstrak deliverable, eksklusi, kuota revisi, dan termin pembayaran.",
    icon: FileText,
  },
  {
    number: "02",
    title: "Audit permintaan klien",
    description:
      "Agen membandingkan permintaan baru dengan pasal kontrak dan menghitung estimasi biaya tambahan secara deterministik.",
    icon: MessageSquare,
  },
  {
    number: "03",
    title: "Anda yang memutuskan",
    description:
      "Setiap permintaan di luar ruang lingkup berhenti di gerbang persetujuan. Tinjau bukti pasal, ubah angka, pilih nada balasan.",
    icon: ShieldCheck,
  },
  {
    number: "04",
    title: "Terbitkan & tagih",
    description:
      "Setelah Anda setujui, Pacta menyiapkan Change Order, Invoice, tautan Midtrans Sandbox, dan email resmi ke klien.",
    icon: Receipt,
  },
];

const VALUES = [
  {
    title: "Scope creep terukur",
    description:
      "Setiap permintaan di luar kontrak disertai kutipan pasal dan estimasi biaya, sehingga negosiasi berpijak pada bukti—bukan perasaan.",
    icon: ClipboardCheck,
    tone: "bg-accent text-accent-foreground",
  },
  {
    title: "Negosiasi tanpa canggung",
    description:
      "Tiga pilihan nada bahasa Indonesia—Hangat, Profesional, Tegas—siap Anda sunting sebelum dikirim ke klien.",
    icon: Sparkles,
    tone: "bg-success/12 text-success",
  },
  {
    title: "Arus kas lebih tenang",
    description:
      "Pantau invoice jatuh tempo dan siapkan pengingat berjenjang H+1, H+7, dan H+14 yang tetap melewati persetujuan Anda.",
    icon: Wallet,
    tone: "bg-warning/15 text-warning-foreground",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-5" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">
              Pacta
            </span>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Navigasi publik">
            <Button asChild variant="ghost" size="lg" className="px-3">
              <Link href="/login">Masuk</Link>
            </Button>
            <Button asChild size="lg" className="px-4">
              <Link href="/login">
                Coba Akun Demo
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-accent/45 via-background to-background">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:py-24">
            <div className="space-y-6">
              <Badge
                variant="outline"
                className="h-6 gap-1.5 rounded-full border-primary/25 bg-background/70 px-3 text-xs text-primary"
              >
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                Untuk freelancer digital Indonesia
              </Badge>
              <h1 className="font-heading text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
                Kontrak Anda,{" "}
                <span className="text-primary">dijaga aktif.</span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Pacta mengubah kontrak PDF pasif menjadi aturan yang aktif mengaudit
                permintaan klien, menghitung biaya tambahan, dan menyiapkan tagihan
                serta email resmi—selalu dengan persetujuan Anda lebih dulu.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-11 px-5 text-sm">
                  <Link href="/login">
                    Masuk Instan dengan Akun Demo
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 px-5 text-sm"
                >
                  <Link href="/dashboard">Lihat Dasbor</Link>
                </Button>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                {[
                  "Human-in-the-loop penuh",
                  "Midtrans Sandbox",
                  "Data demo sintetis",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <CheckCircle2
                      className="size-3.5 text-success"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <Card className="relative border border-border/80 bg-card shadow-sm ring-0">
              <CardHeader className="border-b border-border/70 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <FileText className="size-3.5" aria-hidden="true" />
                    Contoh audit permintaan klien
                  </div>
                  <Badge
                    variant="outline"
                    className="border-warning/40 bg-warning/12 text-[11px] text-warning-foreground"
                  >
                    Out-of-Scope
                  </Badge>
                </div>
                <CardTitle className="text-base leading-snug font-medium">
                  &ldquo;Tambahkan juga halaman katalog produk, ya. Masih satu
                  proyek kan?&rdquo;
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                <div className="rounded-lg border border-border bg-muted/50 p-3.5">
                  <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Pasal terkait · 2.1 Ruang Lingkup
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    &ldquo;Paket mencakup 5 halaman statis. Penambahan halaman
                    katalog di luar ruang lingkup dikenakan biaya terpisah.&rdquo;
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Estimasi tambahan
                    </p>
                    <p className="mt-1 font-heading text-lg font-semibold tabular-nums">
                      {formatRupiah(1_250_000)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Dampak jadwal
                    </p>
                    <p className="mt-1 font-heading text-lg font-semibold">
                      +3 hari
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg bg-primary/8 px-3.5 py-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-primary">
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Menunggu persetujuan Anda
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Belum ada yang dikirim
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium tracking-wider text-primary uppercase">
              Alur kerja
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Dari kontrak ke tagihan dalam empat langkah
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Agen melakukan pekerjaan berat, sementara keputusan berisiko tinggi
              tetap berada di tangan Anda.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.number} className="ring-0 border border-border/80">
                  <CardHeader className="space-y-3 pb-2">
                    <div className="flex items-center justify-between">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                        <Icon className="size-4.5" aria-hidden="true" />
                      </span>
                      <span className="font-heading text-xs font-semibold tracking-wider text-muted-foreground/80 tabular-nums">
                        {step.number}
                      </span>
                    </div>
                    <CardTitle className="text-base font-semibold">
                      {step.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <Separator />

        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium tracking-wider text-primary uppercase">
              Mengapa Pacta
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Perlindungan untuk pendapatan hasil kerja Anda
            </h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {VALUES.map((value) => {
              const Icon = value.icon;
              return (
                <Card key={value.title} className="ring-0 border border-border/80">
                  <CardHeader className="space-y-3 pb-2">
                    <span
                      className={`flex size-10 items-center justify-center rounded-xl ${value.tone}`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <CardTitle className="text-base font-semibold">
                      {value.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 text-sm leading-relaxed text-muted-foreground">
                    {value.description}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/80 bg-sidebar">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-primary" aria-hidden="true" />
            <span className="font-medium text-foreground">Pacta</span>
            <span>— MVP Tech League 2026</span>
          </div>
          <p>
            Semua data dan transaksi bersifat sintetis · Midtrans Sandbox
          </p>
        </div>
      </footer>
    </div>
  );
}
