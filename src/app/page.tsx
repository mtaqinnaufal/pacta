import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquare,
  Minus,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";

import { DemoLoginButton } from "@/components/landing/demo-login-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/lib/format";

const STEPS = [
  {
    number: "01",
    title: "Unggah Kontrak",
    description:
      "Unggah PDF kontrak atau tempel teks SOW. Pacta mengekstrak deliverable, eksklusi, kuota revisi, dan termin pembayaran.",
    icon: FileText,
  },
  {
    number: "02",
    title: "Agen Audit & Tool Calling",
    description:
      "Agen membandingkan permintaan klien dengan pasal kontrak, mengecek kuota revisi, lalu menghitung estimasi biaya secara deterministik.",
    icon: MessageSquare,
  },
  {
    number: "03",
    title: "Gerbang Persetujuan HITL",
    description:
      "Setiap temuan di luar ruang lingkup atau tagihan overdue berhenti untuk Anda tinjau, ubah angka, dan pilih nada balasan.",
    icon: ShieldCheck,
  },
  {
    number: "04",
    title: "PDF, Midtrans & Email",
    description:
      "Setelah Anda setujui, Pacta membuat PDF Change Order & Invoice, tautan bayar Midtrans Sandbox, dan mengirim email resmi via Resend.",
    icon: Receipt,
  },
];

const COMPARISONS = [
  {
    aspect: "Permintaan di luar lingkup",
    without: "Dikerjakan gratis karena sungkan atau lupa isi kontrak",
    withPacta: "Dikutip pasal kontraknya + estimasi biaya siap negosiasi",
  },
  {
    aspect: "Komunikasi ke klien",
    without: "Menghabiskan waktu merangkai kalimat agar tidak terdengar kaku",
    withPacta: "3 pilihan nada (Hangat, Profesional, Tegas) siap sunting",
  },
  {
    aspect: "Tagihan jatuh tempo",
    without: "Terlewat berhari-hari tanpa pengingat sistematis",
    withPacta: "Dipindai otomatis (H+1 / H+7 / H+14) lewat persetujuan HITL",
  },
  {
    aspect: "Jejak keputusan",
    without: "Tersebar di chat WhatsApp dan email pribadi",
    withPacta: "Audit Trail kronologis antara agen AI, Anda, dan klien",
  },
];

const VALUES = [
  {
    title: "Scope creep terukur",
    description:
      "Setiap permintaan di luar kontrak disertai kutipan pasal verbatim dan kalkulasi biaya server-side, sehingga negosiasi berpijak pada bukti.",
    icon: ClipboardCheck,
    tone: "bg-accent text-accent-foreground",
  },
  {
    title: "Negosiasi tanpa canggung",
    description:
      "Pilih nada Hangat, Profesional, atau Tegas dalam Bahasa Indonesia yang alami sebelum mengirimkan Change Order maupun pengingat.",
    icon: Sparkles,
    tone: "bg-success/12 text-success",
  },
  {
    title: "Arus kas lebih tenang",
    description:
      "Pantau invoice jatuh tempo, jalankan agen pemulihan arus kas, dan lacak setiap pembayaran melalui Midtrans Sandbox.",
    icon: Wallet,
    tone: "bg-warning/15 text-warning-foreground",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-5" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">
              Pacta
            </span>
          </Link>
          <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Navigasi publik">
            <Button asChild variant="ghost" size="sm" className="h-9 px-2.5 sm:px-3">
              <Link href="/login">Masuk / Daftar</Link>
            </Button>
            <DemoLoginButton
              label="Coba Demo"
              loadingLabel="Memuat…"
              size="sm"
              showSparkle={false}
              className="h-9 px-3 text-xs sm:px-3.5 sm:text-sm"
            />
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-accent/45 via-background to-background">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:px-8 lg:py-24">
            <div className="min-w-0 space-y-6">
              <Badge
                variant="outline"
                className="h-6 gap-1.5 rounded-full border-primary/25 bg-background/80 px-3 text-xs text-primary"
              >
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                Untuk freelancer digital Indonesia
              </Badge>
              <h1 className="font-heading text-3xl leading-[1.12] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.35rem]">
                Kontrak Anda,{" "}
                <span className="text-primary">dijaga aktif.</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-lg">
                Pacta mengubah kontrak PDF pasif menjadi agen aktif yang mengaudit
                permintaan klien, menghitung biaya tambahan, dan menyiapkan
                Change Order, Invoice, serta email resmi—selalu berhenti di
                gerbang persetujuan Anda.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
                <DemoLoginButton
                  label="Coba Akun Demo Instan"
                  loadingLabel="Menyiapkan akun demo…"
                  size="lg"
                  showInlineError
                  className="h-11 w-full px-5 text-sm font-semibold sm:w-auto"
                />
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 w-full px-5 text-sm sm:w-auto"
                >
                  <Link href="/login">Masuk / Daftar</Link>
                </Button>
              </div>

              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                {[
                  "Human-in-the-loop penuh",
                  "Midtrans Sandbox",
                  "3 proyek demo sintetis siap uji",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <CheckCircle2
                      className="size-3.5 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Card className="relative min-w-0 border border-border/80 bg-card shadow-sm ring-0">
              <CardHeader className="border-b border-border/70 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                    Contoh audit permintaan klien
                  </div>
                  <Badge
                    variant="outline"
                    className="border-warning/40 bg-warning/15 text-[11px] text-warning-foreground"
                  >
                    Out-of-Scope
                  </Badge>
                </div>
                <CardTitle className="text-base leading-snug font-medium">
                  &ldquo;Tambahkan juga fitur payment gateway &amp; ekspor Excel,
                  ya. Masih satu proyek kan?&rdquo;
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="rounded-lg border border-border bg-muted/50 p-3.5">
                  <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Pasal terkait · Pasal 3 Pengecualian
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    &ldquo;Fitur e-commerce/payment gateway dan ekspor laporan
                    Excel/CSV tidak termasuk dalam ruang lingkup awal.&rdquo;
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0 rounded-lg border border-border p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Estimasi tambahan
                    </p>
                    <p className="mt-1 truncate font-heading text-base font-semibold tabular-nums sm:text-lg">
                      {formatRupiah(2_800_000)}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-lg border border-border p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Dampak jadwal
                    </p>
                    <p className="mt-1 font-heading text-base font-semibold sm:text-lg">
                      +3 hari
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/8 px-3.5 py-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-primary">
                    <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                    Menunggu persetujuan Anda
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Belum ada email terkirim
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium tracking-wider text-primary uppercase">
              Alur kerja
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Dari kontrak ke tagihan dalam empat langkah
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Agen menjalankan analisis dan tool calling secara transparan,
              sementara keputusan berisiko tinggi tetap berada di tangan Anda.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.number} className="border border-border/80 ring-0">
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

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium tracking-wider text-primary uppercase">
              Perbandingan ringkas
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Bedanya bekerja tanpa dan dengan Pacta
            </h2>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {COMPARISONS.map((row) => (
              <Card
                key={row.aspect}
                className="border border-border/80 bg-card ring-0"
              >
                <CardContent className="space-y-3 p-4 sm:p-5">
                  <p className="font-heading text-sm font-semibold text-foreground">
                    {row.aspect}
                  </p>
                  <div className="grid gap-2 text-xs leading-relaxed">
                    <div className="flex items-start gap-2 rounded-md bg-muted/60 px-3 py-2 text-muted-foreground">
                      <Minus className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <strong className="font-medium text-foreground/80">
                          Tanpa Pacta:
                        </strong>{" "}
                        {row.without}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-md bg-success/10 px-3 py-2 text-foreground">
                      <CheckCircle2
                        className="mt-0.5 size-3.5 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-medium text-success">
                          Dengan Pacta:
                        </strong>{" "}
                        {row.withPacta}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator />

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium tracking-wider text-primary uppercase">
              Mengapa Pacta
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Perlindungan nyata untuk pendapatan hasil kerja Anda
            </h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {VALUES.map((value) => {
              const Icon = value.icon;
              return (
                <Card key={value.title} className="border border-border/80 ring-0">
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
            Seluruh data, kontrak, dan transaksi bersifat sintetis · Midtrans
            Sandbox (tidak ada uang asli)
          </p>
        </div>
      </footer>
    </div>
  );
}
