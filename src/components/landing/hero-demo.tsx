"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, FileText, ShieldCheck } from "lucide-react";

import { StickyNote } from "@/components/decor/sticky-note";
import { Capi, type CapiState } from "@/components/mascot/capi";
import { CountUp } from "@/components/motion/count-up";
import { Highlighter } from "@/components/motion/highlighter";
import { LANDING_COPY } from "@/lib/copy/labels";
import { cn } from "@/lib/utils";

type HeroDemoCase = {
  id: string;
  chipLabel: string;
  shortLabel: string;
  chatText: string;
  capiState: CapiState;
  capiLine: string;
  verdictLabel: string;
  verdictClass: string;
  clauseRef: string;
  clauseQuote: string;
  costIdr: number;
  addedDaysLabel: string;
  footerLabel: string;
};

const DEMO_CASES: readonly HeroDemoCase[] = [
  {
    id: "payment",
    chipLabel: "1. Pembayaran online",
    shortLabel: "1. Pembayaran",
    chatText:
      "“Sekalian tambahin pembayaran online dan ekspor Excel ya, masih satu proyek kan?”",
    capiState: "waiting",
    capiLine: "Ketemu di Pasal 3 — ini di luar kontrak awal.",
    verdictLabel: "Fitur baru, bisa ditagih",
    verdictClass: "bg-[var(--luar-lembut)] text-destructive",
    clauseRef: "Pasal 3 · Tidak termasuk",
    clauseQuote:
      "“Fitur pembayaran online dan ekspor laporan Excel/CSV tidak termasuk ruang lingkup kerja awal.”",
    costIdr: 2_800_000,
    addedDaysLabel: "+3 hari kerja",
    footerLabel: "Menunggu izinmu · belum ada email terkirim",
  },
  {
    id: "typo",
    chipLabel: "2. Perbaiki typo",
    shortLabel: "2. Typo",
    chatText:
      "“Mas, tolong benerin typo alamat toko di bagian footer ya, masih masuk revisi kan?”",
    capiState: "happy",
    capiLine: "Aman! Ini masih termasuk hasil kerja di kontrak.",
    verdictLabel: "Sudah termasuk",
    verdictClass: "bg-success/12 text-success",
    clauseRef: "Pasal 2 · Hasil kerja",
    clauseQuote:
      "“Implementasi 5 halaman website termasuk penyesuaian teks final sebelum serah terima.”",
    costIdr: 0,
    addedDaysLabel: "0 hari tambahan",
    footerLabel: "Dicatat tanpa tagihan tambahan",
  },
  {
    id: "revision",
    chipLabel: "3. Rombak desain",
    shortLabel: "3. Rombak",
    chatText:
      "“Tim kami berubah pikiran, mau rombak ulang seluruh hero dan ganti tema gelap ya.”",
    capiState: "counting",
    capiLine: "Jatah 2× revisi habis — hitung dari tarif kontrak.",
    verdictLabel: "Jatah revisi habis",
    verdictClass: "bg-[var(--luar-lembut)] text-destructive",
    clauseRef: "Pasal 4 · Aturan revisi",
    clauseQuote:
      "“Harga mencakup maksimal 2 kali revisi desain. Revisi ketiga dikenakan Rp350.000/jam.”",
    costIdr: 2_100_000,
    addedDaysLabel: "+2 hari kerja",
    footerLabel: "3 pilihan gaya bahasa siap kamu tinjau",
  },
] as const;

export function HeroDemo() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);

  // Putar otomatis pelan agar hero terasa hidup, berhenti langsung saat disentuh/diarahkan
  useEffect(() => {
    if (prefersReducedMotion || paused) return;
    const id = window.setInterval(() => {
      setSelectedIdx((prev) => (prev + 1) % DEMO_CASES.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [prefersReducedMotion, paused]);

  const activeCase = DEMO_CASES[selectedIdx] ?? DEMO_CASES[0]!;

  function handleSelect(index: number) {
    setPaused(true);
    setSelectedIdx(index);
  }

  return (
    <div
      className="relative mx-auto w-full max-w-[540px] min-w-0 lg:max-w-none"
      onMouseEnter={() => setPaused(true)}
      onFocusCapture={() => setPaused(true)}
    >
      {/* Lapisan kertas kontrak miring tipis di belakang (kedalaman meja kerja) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 -bottom-2.5 top-3 hidden -rotate-[1.75deg] rounded-[24px] border border-primary/15 bg-card/70 shadow-sm sm:block"
      >
        <div className="flex items-center justify-between px-5 pt-3 text-[10px] font-semibold tracking-wide text-primary/45">
          <span>KONTRAK TERKUNCI · KOPINUSANTARA.PDF</span>
          <span>PASAL 1–7</span>
        </div>
      </div>

      {/* Catatan tempel kuning yang bisa digeser (desktop lebar, tidak menimpa bar atas) */}
      <div className="pointer-events-none absolute -top-14 -right-2 z-20 hidden xl:block">
        <div className="pointer-events-auto">
          <StickyNote
            text="Pasal 4: maks 2× revisi"
            subtext="Geser catatan ini"
            rotate={2.5}
          />
        </div>
      </div>

      {/* Kartu stempel kecil mengambang lembut di bawah kartu (desktop lebar, tidak menimpa teks) */}
      {!prefersReducedMotion ? (
        <motion.div
          aria-hidden="true"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -bottom-9 left-4 z-20 hidden items-center gap-2 rounded-[10px] border border-success/30 bg-card/95 px-3 py-1.5 text-[11px] font-semibold text-success shadow-md backdrop-blur-sm xl:flex"
        >
          <span className="flex size-5 items-center justify-center rounded-[5px] bg-success/12">
            <Check className="size-3.5" strokeWidth={2.5} />
          </span>
          <span>Kutipan cocok dengan kontrak</span>
        </motion.div>
      ) : null}

      {/* Panggung Jendela Interaktif Utama */}
      <div
        data-slot="hero-interactive-demo"
        className="relative z-10 overflow-hidden rounded-[22px] border border-border/85 bg-card shadow-[0_24px_56px_-26px_rgba(20,33,61,0.24)]"
      >
        {/* Header jendela aplikasi ringkas (membuat preview mobile terasa nyata & rapi) */}
        <div className="flex items-center justify-between gap-2 border-b border-border/65 bg-card px-3.5 py-2 sm:px-4">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="size-2 rounded-full bg-destructive/60" />
              <span className="size-2 rounded-full bg-warning" />
              <span className="size-2 rounded-full bg-success/70" />
            </span>
            <span className="text-[11px] font-semibold text-foreground/85">
              Pacta · Cek permintaan
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-success">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {LANDING_COPY.demoBadge} interaktif
          </span>
        </div>

        {/* Bar tab: 3 chat contoh */}
        <div className="flex items-center justify-between gap-2 border-b border-border/65 bg-muted/30 px-3 py-2 sm:px-4 sm:py-2.5">
          <div
            role="tablist"
            aria-label="Pilih contoh chat klien"
            className="grid w-full grid-cols-3 gap-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
          >
            {DEMO_CASES.map((item, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-slot={`hero-demo-tab-${item.id}`}
                  onClick={() => handleSelect(idx)}
                  className={cn(
                    "relative min-h-8 rounded-[8px] px-2 py-1 text-[11px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 sm:text-xs",
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:bg-card hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="hero-demo-tab-bg"
                      aria-hidden="true"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 30 }
                      }
                      className="absolute inset-0 rounded-[8px] bg-primary shadow-xs"
                    />
                  ) : null}
                  <span className="relative z-10 truncate sm:hidden">
                    {item.shortLabel}
                  </span>
                  <span className="relative z-10 hidden sm:inline">
                    {item.chipLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Isi hasil interaktif */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeCase.id}
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -5 }
            }
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-2.5 p-3.5 text-left sm:space-y-3 sm:p-4"
          >
            {/* Gelembung chat masuk dari klien */}
            <div className="rounded-[14px] rounded-tl-[4px] border border-border/75 bg-muted/40 px-3.5 py-2.5">
              <p className="text-[10px] font-semibold text-muted-foreground">
                Chat masuk dari klien
              </p>
              <p className="mt-0.5 text-xs font-medium leading-relaxed text-foreground sm:text-sm">
                {activeCase.chatText}
              </p>
            </div>

            {/* Reaksi Capi + status indeks */}
            <div className="flex items-center gap-3 rounded-[16px] border border-primary/15 bg-accent/45 px-3 py-2 sm:px-3.5 sm:py-2.5">
              <Capi
                state={activeCase.capiState}
                size={60}
                className="shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <span
                  className={cn(
                    "inline-block rounded-[6px] px-2 py-0.5 text-[11px] font-bold tracking-[-0.01em]",
                    activeCase.verdictClass,
                  )}
                >
                  {activeCase.verdictLabel}
                </span>
                <p className="font-heading text-[13px] font-semibold leading-snug text-foreground sm:text-sm">
                  “{activeCase.capiLine}”
                </p>
              </div>
            </div>

            {/* Kutipan pasal + sapuan stabilo */}
            <div className="space-y-1.5 rounded-[14px] border border-border/75 bg-muted/20 p-3">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                {activeCase.clauseRef}
              </p>
              <Highlighter
                key={activeCase.id}
                active
                block
                delay={0.08}
                className="text-xs leading-relaxed"
              >
                {activeCase.clauseQuote}
              </Highlighter>
            </div>

            {/* Bar ringkasan biaya + waktu + pagar izin */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-primary/20 bg-accent/55 px-3.5 py-2.5">
              <div className="flex items-baseline gap-2.5">
                <span
                  className={cn(
                    "font-heading text-base font-bold tabular-nums sm:text-lg",
                    activeCase.costIdr > 0 ? "text-primary" : "text-success",
                  )}
                >
                  <CountUp value={activeCase.costIdr} />
                </span>
                <span className="text-xs font-semibold text-foreground/80">
                  {activeCase.addedDaysLabel}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-accent-foreground">
                <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{activeCase.footerLabel}</span>
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
