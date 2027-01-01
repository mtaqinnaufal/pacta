"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { FileText, MessageSquare, ShieldCheck } from "lucide-react";

import { StickyNote } from "@/components/decor/sticky-note";
import { Capi, type CapiState } from "@/components/mascot/capi";
import { CountUp } from "@/components/motion/count-up";
import { Highlighter } from "@/components/motion/highlighter";
import { Badge } from "@/components/ui/badge";
import { LANDING_COPY } from "@/lib/copy/labels";
import { cn } from "@/lib/utils";

type HeroDemoCase = {
  id: string;
  chipLabel: string;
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
    chatText:
      "“Sekalian tambahin pembayaran online dan ekspor Excel ya, masih satu proyek kan?”",
    capiState: "waiting",
    capiLine: "Ketemu di Pasal 3 — ini di luar kontrak awal.",
    verdictLabel: "Fitur baru, bisa ditagih",
    verdictClass:
      "border-destructive/35 bg-[var(--luar-lembut)] text-destructive",
    clauseRef: "Pasal 3 · Tidak termasuk",
    clauseQuote:
      "“Fitur pembayaran online dan ekspor laporan Excel/CSV tidak termasuk dalam ruang lingkup kerja awal.”",
    costIdr: 2_800_000,
    addedDaysLabel: "+3 hari kerja",
    footerLabel: "Menunggu keputusanmu · belum ada email terkirim",
  },
  {
    id: "typo",
    chipLabel: "2. Perbaiki typo",
    chatText:
      "“Mas, tolong benerin typo alamat toko di bagian footer ya, masih masuk revisi kan?”",
    capiState: "happy",
    capiLine: "Aman! Ini masih termasuk hasil kerja di kontrak.",
    verdictLabel: "Sudah termasuk",
    verdictClass: "border-success/35 bg-success/10 text-success",
    clauseRef: "Pasal 2 · Hasil kerja",
    clauseQuote:
      "“Implementasi 5 halaman website termasuk penyesuaian konten teks final sebelum serah terima.”",
    costIdr: 0,
    addedDaysLabel: "0 hari tambahan",
    footerLabel: "Bisa langsung dicatat tanpa tagihan tambahan",
  },
  {
    id: "revision",
    chipLabel: "3. Rombak desain",
    chatText:
      "“Tim kami berubah pikiran, mau rombak ulang seluruh hero dan ganti tema gelap ya.”",
    capiState: "counting",
    capiLine: "Jatah 2× revisi sudah habis — hitung dari tarif lembur.",
    verdictLabel: "Jatah revisi habis, bisa ditagih",
    verdictClass:
      "border-destructive/35 bg-[var(--luar-lembut)] text-destructive",
    clauseRef: "Pasal 4 · Aturan revisi",
    clauseQuote:
      "“Harga mencakup maksimal 2 kali revisi desain. Revisi ketiga dan seterusnya dikenakan Rp350.000/jam.”",
    costIdr: 2_100_000,
    addedDaysLabel: "+2 hari kerja",
    footerLabel: "3 pilihan gaya bahasa siap kamu tinjau dulu",
  },
] as const;

export function HeroDemo() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [selectedId, setSelectedId] = useState<string>(DEMO_CASES[0]!.id);

  const activeCase =
    DEMO_CASES.find((item) => item.id === selectedId) ?? DEMO_CASES[0]!;

  return (
    <div className="relative min-w-0">
      {/* Catatan tempel hias yang bisa digeser (desktop lebar saja, duduk rapi di atas kartu tanpa menimpa badge) */}
      <div className="pointer-events-none absolute -top-12 right-5 z-20 hidden xl:block">
        <div className="pointer-events-auto">
          <StickyNote
            text="Pasal 4: maks 2× revisi"
            subtext="Geser catatan ini"
            rotate={2.5}
          />
        </div>
      </div>

      <div
        data-slot="hero-interactive-demo"
        className="overflow-hidden rounded-[26px] border border-border/85 bg-card shadow-md"
      >
        {/* Header demo + tombol pilih 3 chat contoh */}
        <div className="space-y-3 border-b border-border/70 bg-muted/30 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <MessageSquare
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              Pilih chat klien untuk lihat hasilnya
            </span>
            <Badge
              variant="outline"
              className="border-primary/25 bg-card text-[11px] font-semibold text-primary"
            >
              {LANDING_COPY.demoBadge}
            </Badge>
          </div>

          <div
            role="tablist"
            aria-label="Pilih contoh chat klien"
            className="flex flex-wrap gap-1.5"
          >
            {DEMO_CASES.map((item) => {
              const active = item.id === activeCase.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-slot={`hero-demo-tab-${item.id}`}
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    "relative min-h-9 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "text-primary-foreground"
                      : "border border-border/80 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="hero-demo-chip-bg"
                      aria-hidden="true"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 360, damping: 28 }
                      }
                      className="absolute inset-0 rounded-full bg-primary shadow-xs"
                    />
                  ) : null}
                  <span className="relative z-10">{item.chipLabel}</span>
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
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 6 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -6 }
            }
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4 p-4 sm:p-5"
          >
            {/* Gelembung chat klien */}
            <div className="rounded-[18px] rounded-tl-[6px] border border-border/75 bg-muted/45 px-4 py-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                Chat masuk dari klien
              </p>
              <p className="mt-1 text-sm font-medium leading-relaxed text-foreground">
                {activeCase.chatText}
              </p>
            </div>

            {/* Reaksi Capi + status klasifikasi */}
            <div className="flex flex-col items-center gap-3 rounded-[18px] border border-primary/20 bg-accent/45 p-3.5 text-center sm:flex-row sm:text-left">
              <Capi state={activeCase.capiState} size={76} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs font-semibold",
                    activeCase.verdictClass,
                  )}
                >
                  {activeCase.verdictLabel}
                </Badge>
                <p className="font-heading text-sm font-bold leading-snug text-foreground">
                  “{activeCase.capiLine}”
                </p>
              </div>
            </div>

            {/* Kutipan pasal dengan sapuan stabilo */}
            <div className="space-y-1.5 rounded-[16px] border border-border/80 bg-muted/20 p-3.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                {activeCase.clauseRef}
              </p>
              <Highlighter
                key={activeCase.id}
                active
                block
                delay={0.08}
                className="text-xs leading-relaxed sm:text-sm"
              >
                {activeCase.clauseQuote}
              </Highlighter>
            </div>

            {/* Estimasi biaya & tambahan hari */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[14px] border border-border/80 bg-card p-3">
                <p className="text-[11px] text-muted-foreground">
                  {LANDING_COPY.previewCostLabel}
                </p>
                <p
                  className={cn(
                    "mt-1 font-heading text-lg font-extrabold tabular-nums",
                    activeCase.costIdr > 0 ? "text-primary" : "text-success",
                  )}
                >
                  <CountUp value={activeCase.costIdr} />
                </p>
              </div>
              <div className="rounded-[14px] border border-border/80 bg-card p-3">
                <p className="text-[11px] text-muted-foreground">
                  {LANDING_COPY.previewDeadlineLabel}
                </p>
                <p className="mt-1 font-heading text-lg font-bold text-foreground">
                  {activeCase.addedDaysLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-[14px] bg-accent/65 px-3.5 py-2.5 text-xs font-semibold text-accent-foreground">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              <span>{activeCase.footerLabel}</span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
