"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, Minus, MoveHorizontal } from "lucide-react";

import { LANDING_COPY } from "@/lib/copy/labels";
import { cn } from "@/lib/utils";

type ComparisonSide = "before" | "after";
type DesktopMode = "before" | "both" | "after";

function ComparisonPanel({
  side,
  wideGrid = false,
}: {
  side: ComparisonSide;
  wideGrid?: boolean;
}) {
  const isBefore = side === "before";

  return (
    <div
      data-slot={`comparison-panel-${side}`}
      className={cn(
        "space-y-3.5 rounded-[20px] border p-4 sm:p-5",
        isBefore
          ? "border-destructive/30 bg-[var(--luar-lembut)]/45"
          : "border-success/35 bg-success/8",
      )}
    >
      <p
        className={cn(
          "font-heading text-base font-semibold",
          isBefore ? "text-foreground" : "text-success",
        )}
      >
        {isBefore
          ? "Sebelum — kerja tanpa patokan rapi"
          : "Sesudah — semua mengacu ke kontrak terkunci"}
      </p>

      <ul
        className={cn(
          "grid gap-2.5",
          wideGrid ? "md:grid-cols-2 md:gap-3" : "grid-cols-1",
        )}
      >
        {LANDING_COPY.comparisons.map((row) => (
          <li
            key={`${side}-${row.aspect}`}
            className={cn(
              "flex items-start gap-2.5 rounded-[14px] p-3 text-xs leading-relaxed sm:p-3.5",
              isBefore
                ? "bg-card/90 text-muted-foreground"
                : "bg-card text-foreground/90",
            )}
          >
            {isBefore ? (
              <Minus
                className="mt-0.5 size-3.5 shrink-0 text-destructive"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="mt-0.5 size-3.5 shrink-0 text-success"
                aria-hidden="true"
              />
            )}
            <span>
              <strong className="block font-semibold text-foreground">
                {row.aspect}
              </strong>
              {isBefore ? row.without : row.withPacta}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Pembanding Sebelum vs Sesudah dengan tombol geser interaktif:
 * - Mobile: selalu tampilkan 1 sisi sesuai posisi slider dengan animasi fade + blur.
 * - Desktop: kiri hanya Sebelum, kanan hanya Sesudah, tengah tampilkan keduanya berdampingan.
 */
export function BeforeAfterSlider() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [split, setSplit] = useState<number>(50);

  const mobileSide: ComparisonSide = split < 50 ? "before" : "after";
  const desktopMode: DesktopMode =
    split <= 33 ? "before" : split >= 67 ? "after" : "both";

  const panelMotion = prefersReducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.14 },
      }
    : {
        initial: { opacity: 0, filter: "blur(6px)", y: 6 },
        animate: { opacity: 1, filter: "blur(0px)", y: 0 },
        exit: { opacity: 0, filter: "blur(6px)", y: -4 },
        transition: {
          duration: 0.24,
          ease: [0.23, 1, 0.32, 1] as const,
        },
      };

  return (
    <section className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col items-center gap-4 text-center md:flex-row md:items-end md:justify-between md:text-left">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {LANDING_COPY.beforeAfterTitle}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {LANDING_COPY.beforeAfterDescription}
          </p>
        </div>

        {/* Tombol cepat mobile (2 mode: Sebelum / Sesudah) */}
        <div
          role="group"
          aria-label="Pilih sisi perbandingan"
          className="flex w-fit items-center gap-1 rounded-[10px] border border-border/80 bg-card p-1 md:hidden"
        >
          <button
            type="button"
            aria-pressed={mobileSide === "before"}
            onClick={() => setSplit(15)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              mobileSide === "before"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Sebelum (tanpa Pacta)
          </button>
          <button
            type="button"
            aria-pressed={mobileSide === "after"}
            onClick={() => setSplit(85)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              mobileSide === "after"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Sesudah (dengan Pacta)
          </button>
        </div>

        {/* Tombol cepat desktop (3 mode: Sebelum / Bandingkan / Sesudah) */}
        <div
          role="group"
          aria-label="Pilih tampilan perbandingan"
          className="hidden w-fit items-center gap-1 rounded-[10px] border border-border/80 bg-card p-1 md:flex"
        >
          <button
            type="button"
            aria-pressed={desktopMode === "before"}
            onClick={() => setSplit(15)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              desktopMode === "before"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Sebelum
          </button>
          <button
            type="button"
            aria-pressed={desktopMode === "both"}
            onClick={() => setSplit(50)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              desktopMode === "both"
                ? "bg-accent text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Bandingkan
          </button>
          <button
            type="button"
            aria-pressed={desktopMode === "after"}
            onClick={() => setSplit(85)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              desktopMode === "after"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Sesudah
          </button>
        </div>
      </div>

      {/* Kartu pembanding dengan slider */}
      <div
        data-slot="before-after-slider"
        className="mt-8 overflow-hidden rounded-[26px] border border-border/85 bg-card p-5 shadow-sm sm:p-7"
      >
        {/* Kontrol geser visual */}
        <div className="mb-6 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span
              className={cn(
                "transition-colors",
                split < 50 ? "text-foreground" : "text-muted-foreground",
                desktopMode === "before" && "md:text-foreground",
                desktopMode !== "before" && "md:text-muted-foreground",
              )}
            >
              Tanpa Pacta
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground md:hidden">
              <MoveHorizontal className="size-3.5 text-primary" aria-hidden="true" />
              Geser pembanding
            </span>
            <span
              className={cn(
                "hidden items-center gap-1 text-[11px] font-semibold transition-colors md:inline-flex",
                desktopMode === "both"
                  ? "text-primary"
                  : "text-muted-foreground",
              )}
            >
              <MoveHorizontal className="size-3.5 text-primary" aria-hidden="true" />
              Tengah: tampilkan keduanya
            </span>

            <span
              className={cn(
                "transition-colors",
                split >= 50 ? "text-primary" : "text-muted-foreground",
                desktopMode === "after" && "md:text-primary",
                desktopMode !== "after" && "md:text-muted-foreground",
              )}
            >
              Dengan Pacta
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={split}
            aria-label="Geser untuk membandingkan sebelum dan sesudah memakai Pacta"
            onChange={(e) => setSplit(Number(e.target.value))}
            className="h-2.5 w-full cursor-ew-resize appearance-none rounded-full bg-muted accent-[var(--pulpen)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {/* Tampilan Mobile (< md): hanya 1 panel aktif, berganti dengan fade + blur */}
        <div className="md:hidden" data-slot="before-after-mobile-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mobileSide}
              initial={panelMotion.initial}
              animate={panelMotion.animate}
              exit={panelMotion.exit}
              transition={panelMotion.transition}
            >
              <ComparisonPanel side={mobileSide} />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Tampilan Desktop (>= md): kiri=Sebelum, tengah=Keduanya side by side, kanan=Sesudah */}
        <div className="hidden md:block" data-slot="before-after-desktop-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={desktopMode}
              initial={panelMotion.initial}
              animate={panelMotion.animate}
              exit={panelMotion.exit}
              transition={panelMotion.transition}
            >
              {desktopMode === "both" ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <ComparisonPanel side="before" />
                  <ComparisonPanel side="after" />
                </div>
              ) : (
                <ComparisonPanel side={desktopMode} wideGrid />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
