"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  FileText,
  History,
  Mail,
  Smartphone,
  User,
} from "lucide-react";

import { Highlighter } from "@/components/motion/highlighter";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { Badge } from "@/components/ui/badge";
import { LANDING_COPY, TONE_LABELS } from "@/lib/copy/labels";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ToneKey } from "@/types/database";

const MINI_TONE_SNIPPETS: Record<ToneKey, string> = {
  warm: "Halo Kak Dina! Karena fitur ekspor Excel di luar paket awal (Pasal 3), ini estimasi tambahannya ya biar tetap nyaman.",
  professional:
    "Merujuk Pasal 3 kontrak, fitur ekspor Excel termasuk tambahan kerja sebesar Rp1.400.000 (+1 hari kerja). Mohon konfirmasinya.",
  firm: "Sesuai Pasal 3 kontrak yang disepakati, pengerjaan fitur tambahan baru dimulai setelah Change Order disetujui.",
};

export function FeatureBento() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [tone, setTone] = useState<ToneKey>("warm");
  const [revUsed, setRevUsed] = useState<1 | 2>(2);

  return (
    <section
      id="fitur"
      className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="max-w-2xl space-y-2">
        <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
          {LANDING_COPY.bentoTitle}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {LANDING_COPY.bentoDescription}
        </p>
      </div>

      {/* Baris 1: Cek permintaan (besar) + Jatah revisi & 3 nada bahasa */}
      <div
        data-slot="feature-bento-grid"
        className="mt-8 grid gap-4 lg:grid-cols-12"
      >
        {/* Kotak Besar: Cek permintaan */}
        <Reveal className="lg:col-span-7">
          <SpotlightCard className="h-full">
            <div className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6">
              <div className="space-y-1">
                <h3 className="font-heading text-lg font-bold text-foreground sm:text-xl">
                  Cek permintaan klien
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Tempel chat WhatsApp atau email. Pacta langsung mencari pasal
                  terkait dan menghitung biaya tambahannya.
                </p>
              </div>

              {/* Mini pratinjau UI Cek permintaan */}
              <div className="space-y-3">
                <div className="rounded-[16px] rounded-tl-[6px] border border-border/75 bg-muted/35 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                  <span className="block text-[10px] font-semibold text-muted-foreground">
                    Chat klien masuk
                  </span>
                  “Sekalian tambahin ekspor Excel sama halaman bahasa Inggris
                  ya, biar sekalian beres.”
                </div>

                <div className="space-y-3 rounded-[18px] border border-border/80 bg-muted/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <FileText
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      Kontrak terkunci · Pasal 3
                    </span>
                    <Badge
                      variant="outline"
                      className="border-destructive/35 bg-[var(--luar-lembut)] text-[10px] text-destructive"
                    >
                      Fitur baru, bisa ditagih
                    </Badge>
                  </div>

                  <Highlighter active block className="text-xs leading-relaxed">
                    “Ekspor laporan Excel dan halaman bahasa Inggris tidak
                    termasuk ruang lingkup kerja awal.”
                  </Highlighter>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/65 pt-2.5 text-xs">
                    <span className="text-muted-foreground">
                      Tarif kontrak: Rp350.000/jam × 16 jam
                    </span>
                    <span className="font-heading text-base font-extrabold tabular-nums text-primary">
                      {formatRupiah(5_600_000)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>

        {/* Kolom kanan: Jatah revisi + 3 nada bahasa */}
        <div className="grid gap-4 lg:col-span-5">
          {/* Jatah revisi */}
          <Reveal delay={0.05}>
            <SpotlightCard>
              <div className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="font-heading text-base font-bold text-foreground">
                      Jatah revisi terlihat jelas
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Tidak perlu menebak lagi revisi ke berapa yang sedang
                      berjalan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRevUsed((prev) => (prev === 2 ? 1 : 2))}
                    className="shrink-0 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    Ubah contoh
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-[16px] border border-border/80 bg-muted/25 px-4 py-3">
                  <div className="flex items-center gap-2">
                    {[1, 2].map((dot) => {
                      const filled = dot <= revUsed;
                      return (
                        <span
                          key={dot}
                          className={cn(
                            "size-3.5 rounded-full transition-colors",
                            filled
                              ? revUsed === 2
                                ? "bg-destructive"
                                : "bg-primary"
                              : "bg-border",
                          )}
                          aria-hidden="true"
                        />
                      );
                    })}
                    <span className="ml-1 text-xs font-semibold tabular-nums text-foreground">
                      {revUsed} dari 2 terpakai
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-semibold",
                      revUsed === 2
                        ? "border-destructive/35 bg-[var(--luar-lembut)] text-destructive"
                        : "border-primary/30 bg-accent text-primary",
                    )}
                  >
                    {revUsed === 2 ? "Jatah habis" : "Sisa 1"}
                  </Badge>
                </div>
              </div>
            </SpotlightCard>
          </Reveal>

          {/* 3 nada bahasa */}
          <Reveal delay={0.1}>
            <SpotlightCard>
              <div className="space-y-3 p-5">
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-foreground">
                    3 pilihan gaya bahasa
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Pilih nada balasan paling pas dengan klienmu tanpa repot
                    merangkai dari nol.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Coba 3 gaya bahasa"
                  className="grid grid-cols-3 gap-1 rounded-[12px] border border-border/80 bg-muted/40 p-1"
                >
                  {(["warm", "professional", "firm"] as const).map((key) => {
                    const active = tone === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTone(key)}
                        className={cn(
                          "min-h-8 rounded-[9px] px-2 text-xs font-semibold transition-colors",
                          active
                            ? "bg-card text-primary shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {TONE_LABELS[key].label}
                      </button>
                    );
                  })}
                </div>

                <div className="min-h-[68px] rounded-[14px] border border-border/75 bg-muted/20 p-3 text-xs leading-relaxed text-foreground/90">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={tone}
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }
                      }
                      animate={{ opacity: 1 }}
                      exit={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }
                      }
                      transition={{ duration: 0.16 }}
                    >
                      <Mail
                        className="mr-1.5 inline size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      {MINI_TONE_SNIPPETS[tone]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>

        {/* Baris 2: Tagihan telat | Halaman klien | Riwayat */}
        <Reveal delay={0.05} className="lg:col-span-4">
          <SpotlightCard className="h-full">
            <div className="flex h-full flex-col justify-between gap-4 p-5">
              <div className="space-y-1">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Tagihan telat bertahap
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Pengingat disiapkan sesuai lama keterlambatan dan tetap
                  menunggu izinmu.
                </p>
              </div>
              <div className="space-y-2">
                {[
                  {
                    day: "Telat 1–6 hari",
                    label: "Ramah",
                    cls: "border-primary/25 bg-accent/55 text-primary",
                  },
                  {
                    day: "Telat 7–13 hari",
                    label: "Profesional",
                    cls: "border-warning/75 bg-warning/35 text-warning-foreground",
                  },
                  {
                    day: "Telat 14+ hari",
                    label: "Tegas",
                    cls: "border-destructive/35 bg-[var(--luar-lembut)] text-destructive",
                  },
                ].map((tier) => (
                  <div
                    key={tier.day}
                    className="flex items-center justify-between rounded-[12px] border border-border/75 bg-muted/20 px-3 py-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <Clock
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {tier.day}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn("text-[10px] font-semibold", tier.cls)}
                    >
                      {tier.label}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </SpotlightCard>
        </Reveal>

        <Reveal delay={0.1} className="lg:col-span-4">
          <SpotlightCard className="h-full">
            <div className="flex h-full flex-col justify-between gap-4 p-5">
              <div className="space-y-1">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Halaman khusus untuk klien
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Satu tautan rapi di HP klien untuk menyetujui tambahan kerja,
                  unduh PDF, dan bayar.
                </p>
              </div>
              <div className="space-y-2.5 rounded-[16px] border border-border/80 bg-muted/25 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <Smartphone
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    CO-2027-001
                  </span>
                  <Badge
                    variant="outline"
                    className="border-success/35 bg-success/10 text-[10px] text-success"
                  >
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    Lunas
                  </Badge>
                </div>
                <div className="flex items-center justify-between rounded-[10px] bg-card px-3 py-2">
                  <span className="text-muted-foreground">1. Setujui tambahan</span>
                  <CheckCircle2
                    className="size-3.5 text-success"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-center justify-between rounded-[10px] bg-card px-3 py-2">
                  <span className="text-muted-foreground">2. Bayar tagihan</span>
                  <CheckCircle2
                    className="size-3.5 text-success"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>

        <Reveal delay={0.15} className="lg:col-span-4">
          <SpotlightCard className="h-full">
            <div className="flex h-full flex-col justify-between gap-4 p-5">
              <div className="space-y-1">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Riwayat rapi per hari
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Semua langkah kamu, Capi, dan klien tercatat otomatis sebagai
                  bukti kerja sama.
                </p>
              </div>
              <ul className="space-y-2 text-xs">
                {[
                  {
                    actor: "Capi",
                    text: "Menemukan 2 item di luar kontrak",
                    tone: "bg-accent text-primary",
                  },
                  {
                    actor: "Kamu",
                    text: "Menyetujui & mengirim ke klien",
                    tone: "bg-primary text-primary-foreground",
                  },
                  {
                    actor: "Klien",
                    text: "Menyetujui tambahan & lunas",
                    tone: "bg-success/15 text-success",
                  },
                ].map((entry) => (
                  <li
                    key={entry.actor}
                    className="flex items-center gap-2.5 rounded-[12px] border border-border/75 bg-muted/20 px-3 py-2"
                  >
                    <span
                      className={cn(
                        "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                        entry.tone,
                      )}
                      aria-hidden="true"
                    >
                      {entry.actor === "Kamu" ? (
                        <User className="size-3" />
                      ) : (
                        <History className="size-3" />
                      )}
                    </span>
                    <span className="min-w-0 truncate text-foreground">
                      <strong>{entry.actor}:</strong> {entry.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </SpotlightCard>
        </Reveal>
      </div>
    </section>
  );
}
