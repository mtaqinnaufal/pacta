"use client";

import { useState } from "react";
import { CheckCircle2, Minus, MoveHorizontal } from "lucide-react";

import { LANDING_COPY } from "@/lib/copy/labels";
import { cn } from "@/lib/utils";

/**
 * Pembanding Sebelum vs Sesudah dengan tombol geser interaktif yang mudah dipakai
 * lewat sentuhan, mouse, maupun keyboard.
 */
export function BeforeAfterSlider() {
  const [split, setSplit] = useState<number>(58);

  const showWithPactaDominant = split >= 50;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {LANDING_COPY.beforeAfterTitle}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {LANDING_COPY.beforeAfterDescription}
          </p>
        </div>

        {/* Tombol cepat untuk aksesibilitas & mobile (tab kotak lembut, bukan kapsul) */}
        <div
          role="group"
          aria-label="Pilih sisi perbandingan"
          className="flex w-fit items-center gap-1 rounded-[10px] border border-border/80 bg-card p-1"
        >
          <button
            type="button"
            onClick={() => setSplit(15)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              !showWithPactaDominant
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Sebelum (tanpa Pacta)
          </button>
          <button
            type="button"
            onClick={() => setSplit(85)}
            className={cn(
              "min-h-8 rounded-[7px] px-3 text-xs font-semibold transition-colors",
              showWithPactaDominant
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Sesudah (dengan Pacta)
          </button>
        </div>
      </div>

      {/* Kartu pembanding dengan slider */}
      <div
        data-slot="before-after-slider"
        className="mt-8 overflow-hidden rounded-[26px] border border-border/85 bg-card p-5 shadow-sm sm:p-7"
      >
        {/* Kontrol geser visual */}
        <div className="mb-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span
              className={cn(
                !showWithPactaDominant
                  ? "text-foreground"
                  : "text-muted-foreground",
              )}
            >
              Tanpa Pacta
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <MoveHorizontal className="size-3.5 text-primary" aria-hidden="true" />
              Geser pembanding
            </span>
            <span
              className={cn(
                showWithPactaDominant
                  ? "text-primary"
                  : "text-muted-foreground",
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

        {/* Grid 2 sisi yang menonjolkan sisi pilihan slider */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Sisi Sebelum */}
          <div
            className={cn(
              "space-y-3 rounded-[20px] border p-4 transition-all duration-200 sm:p-5",
              !showWithPactaDominant
                ? "border-destructive/35 bg-[var(--luar-lembut)]/55 opacity-100"
                : "border-border/70 bg-muted/35 opacity-65",
            )}
          >
            <p className="font-heading text-sm font-bold text-foreground">
              Sebelum — kerja tanpa patokan rapi
            </p>
            <ul className="space-y-2.5">
              {LANDING_COPY.comparisons.map((row) => (
                <li
                  key={`before-${row.aspect}`}
                  className="flex items-start gap-2.5 rounded-[14px] bg-card/80 p-3 text-xs leading-relaxed text-muted-foreground"
                >
                  <Minus
                    className="mt-0.5 size-3.5 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="block font-semibold text-foreground">
                      {row.aspect}
                    </strong>
                    {row.without}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Sisi Sesudah */}
          <div
            className={cn(
              "space-y-3 rounded-[20px] border p-4 transition-all duration-200 sm:p-5",
              showWithPactaDominant
                ? "border-success/40 bg-success/8 opacity-100"
                : "border-border/70 bg-muted/25 opacity-65",
            )}
          >
            <p className="font-heading text-sm font-bold text-success">
              Sesudah — semua mengacu ke kontrak terkunci
            </p>
            <ul className="space-y-2.5">
              {LANDING_COPY.comparisons.map((row) => (
                <li
                  key={`after-${row.aspect}`}
                  className="flex items-start gap-2.5 rounded-[14px] bg-card p-3 text-xs leading-relaxed text-foreground/90"
                >
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="block font-semibold text-foreground">
                      {row.aspect}
                    </strong>
                    {row.withPacta}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
