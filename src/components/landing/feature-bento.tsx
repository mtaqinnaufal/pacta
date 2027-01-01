"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  History,
  Mail,
  Smartphone,
  User,
} from "lucide-react";

import { Highlighter } from "@/components/motion/highlighter";
import { SpotlightCard } from "@/components/motion/spotlight-card";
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

const OVERDUE_TIERS = [
  {
    day: "Telat 1–6 hari",
    label: "Ramah",
    cls: "bg-accent text-primary",
  },
  {
    day: "Telat 7–13 hari",
    label: "Profesional",
    cls: "bg-warning/45 text-warning-foreground",
  },
  {
    day: "Telat 14+ hari",
    label: "Tegas",
    cls: "bg-[var(--luar-lembut)] text-destructive",
  },
] as const;

const FEATURE_CARDS_META = [
  { id: "cek-permintaan", title: "Cek permintaan klien" },
  { id: "jatah-revisi", title: "Jatah revisi terlihat jelas" },
  { id: "gaya-bahasa", title: "3 pilihan gaya bahasa" },
  { id: "tagihan-telat", title: "Tagihan telat bertahap" },
  { id: "halaman-klien", title: "Halaman khusus untuk klien" },
  { id: "riwayat", title: "Riwayat rapi per hari" },
] as const;

export function FeatureBento() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [tone, setTone] = useState<ToneKey>("warm");
  const [revUsed, setRevUsed] = useState<1 | 2>(2);
  const [activeTierIdx, setActiveTierIdx] = useState<number>(1);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragState = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [activeCardIdx, setActiveCardIdx] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setActiveTierIdx((prev) => (prev + 1) % OVERDUE_TIERS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [prefersReducedMotion]);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < maxScroll - 8);

    // Tentukan kartu aktif yang paling dekat dengan tepi kiri tampilan
    if (el.scrollLeft >= maxScroll - 12 && maxScroll > 0) {
      setActiveCardIdx(FEATURE_CARDS_META.length - 1);
      return;
    }

    const trackLeft = el.getBoundingClientRect().left;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;

    cardRefs.current.forEach((node, idx) => {
      if (!node) return;
      const dist = Math.abs(node.getBoundingClientRect().left - trackLeft - 16);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    setActiveCardIdx(closestIdx);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = trackRef.current;
    if (!el) return;

    const onResize = () => updateScrollState();
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [updateScrollState]);

  function scrollByDirection(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(290, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction * step,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  function scrollToCard(index: number) {
    const el = trackRef.current;
    const target = cardRefs.current[index];
    if (!el || !target) return;
    const targetLeft = target.offsetLeft - 16;
    el.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input, [role='button']")) return;
    const el = trackRef.current;
    if (!el) return;

    dragState.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    if (!state.active || event.pointerType !== "mouse") return;
    const el = trackRef.current;
    if (!el) return;

    const dx = event.clientX - state.startX;
    if (!state.moved && Math.abs(dx) > 6) {
      state.moved = true;
      setIsDragging(true);
      el.setPointerCapture(event.pointerId);
    }

    if (state.moved) {
      event.preventDefault();
      el.scrollLeft = state.startScrollLeft - dx;
    }
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    if (!state.active) return;
    const el = trackRef.current;
    if (el && state.pointerId !== null && el.hasPointerCapture(state.pointerId)) {
      el.releasePointerCapture(state.pointerId);
    }
    dragState.current = {
      active: false,
      pointerId: null,
      startX: 0,
      startScrollLeft: 0,
      moved: false,
    };
    if (isDragging) {
      setIsDragging(false);
    }
    void event;
  }

  function handleTrackKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollByDirection(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollByDirection(-1);
    }
  }

  return (
    <section
      id="fitur"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
    >
      {/* Header + kontrol geser kiri/kanan */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {LANDING_COPY.bentoTitle}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {LANDING_COPY.bentoDescription}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="font-mono text-xs font-semibold tabular-nums text-muted-foreground">
            {String(activeCardIdx + 1).padStart(2, "0")} /{" "}
            {String(FEATURE_CARDS_META.length).padStart(2, "0")}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByDirection(-1)}
              disabled={!canScrollLeft}
              aria-label={LANDING_COPY.bentoScrollPrevAria}
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-[10px] border border-border/85 bg-card text-foreground shadow-xs transition-[background-color,border-color,color,transform] duration-150",
                "hover:border-primary/40 hover:bg-accent/50 hover:text-primary active:scale-95",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2",
                "disabled:pointer-events-none disabled:opacity-40",
              )}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection(1)}
              disabled={!canScrollRight}
              aria-label={LANDING_COPY.bentoScrollNextAria}
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-[10px] border border-border/85 bg-card text-foreground shadow-xs transition-[background-color,border-color,color,transform] duration-150",
                "hover:border-primary/40 hover:bg-accent/50 hover:text-primary active:scale-95",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2",
                "disabled:pointer-events-none disabled:opacity-40",
              )}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Box horizontal scrollable untuk desktop & mobile */}
      <div
        data-slot="feature-bento-box"
        className="relative mt-7 overflow-hidden rounded-[24px] border border-border/80 bg-card/55 shadow-xs backdrop-blur-sm"
      >
        {/* Pudaran tepi kiri/kanan sebagai penanda konten bisa digeser */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 z-20 w-8 bg-gradient-to-r from-card/90 to-transparent transition-opacity duration-200 sm:w-12",
            canScrollLeft ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-card/90 to-transparent transition-opacity duration-200 sm:w-14",
            canScrollRight ? "opacity-100" : "opacity-0",
          )}
        />

        {/* Track scroll horizontal */}
        <div
          ref={trackRef}
          role="region"
          tabIndex={0}
          aria-label={LANDING_COPY.bentoScrollRegionAria}
          data-slot="feature-bento-track"
          onScroll={updateScrollState}
          onKeyDown={handleTrackKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className={cn(
            "pacta-h-scroll flex items-stretch gap-3.5 overflow-x-auto overscroll-x-contain scroll-pl-4 px-4 py-4 outline-none sm:gap-4 sm:scroll-pl-5 sm:px-5 sm:py-5",
            "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40",
            isDragging
              ? "cursor-grabbing select-none"
              : "cursor-grab scroll-smooth snap-x snap-mandatory",
          )}
        >
          {/* 1. Cek permintaan klien */}
          <div
            ref={(el) => {
              cardRefs.current[0] = el;
            }}
            className="w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-[410px] sm:max-w-none lg:w-[435px]"
          >
            <SpotlightCard className="h-full">
              <div className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-1">
                  <h3 className="font-heading text-lg font-bold text-foreground sm:text-xl">
                    Cek permintaan klien
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Tempel chat WhatsApp atau email. Pacta langsung mencari
                    pasal terkait dan menghitung biaya tambahannya.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-[14px] rounded-tl-[4px] border border-border/75 bg-muted/35 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                    <span className="block text-[10px] font-semibold text-muted-foreground">
                      Chat klien masuk
                    </span>
                    “Sekalian tambahin ekspor Excel sama halaman bahasa Inggris
                    ya, biar sekalian beres.”
                  </div>

                  <div className="space-y-3 rounded-[16px] border border-border/80 bg-muted/25 p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <FileText
                          className="size-3.5 text-primary"
                          aria-hidden="true"
                        />
                        Kontrak terkunci · Pasal 3
                      </span>
                      <span className="rounded-[6px] bg-[var(--luar-lembut)] px-2 py-0.5 text-[10px] font-bold text-destructive">
                        Fitur baru, bisa ditagih
                      </span>
                    </div>

                    <Highlighter
                      active
                      block
                      className="text-xs leading-relaxed"
                    >
                      “Ekspor laporan Excel dan halaman bahasa Inggris tidak
                      termasuk ruang lingkup kerja awal.”
                    </Highlighter>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/65 pt-2.5 text-xs">
                      <span className="text-muted-foreground">
                        Rp350.000/jam × 16 jam
                      </span>
                      <span className="font-heading text-base font-extrabold tabular-nums text-primary">
                        {formatRupiah(5_600_000)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </div>

          {/* 2. Jatah revisi terlihat jelas */}
          <div
            ref={(el) => {
              cardRefs.current[1] = el;
            }}
            className="w-[76vw] max-w-[290px] shrink-0 snap-start sm:w-[345px] sm:max-w-none lg:w-[355px]"
          >
            <SpotlightCard className="h-full">
              <div className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="font-heading text-base font-bold text-foreground sm:text-lg">
                      Jatah revisi terlihat jelas
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      Tidak perlu menebak lagi revisi ke berapa yang sedang
                      berjalan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRevUsed((prev) => (prev === 2 ? 1 : 2))}
                    className="shrink-0 rounded-[8px] border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground"
                  >
                    Ubah contoh
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-[14px] border border-border/80 bg-muted/25 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      {[1, 2].map((dot) => {
                        const filled = dot <= revUsed;
                        return (
                          <motion.span
                            key={dot}
                            animate={
                              prefersReducedMotion
                                ? undefined
                                : { scale: filled ? 1 : 0.85 }
                            }
                            transition={{
                              type: "spring",
                              stiffness: 360,
                              damping: 22,
                            }}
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

                    <span
                      data-slot="bento-revision-status"
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-[11px] font-bold tracking-[-0.01em]",
                        revUsed === 2
                          ? "bg-[var(--luar-lembut)] text-destructive"
                          : "bg-accent text-primary",
                      )}
                    >
                      {revUsed === 2 ? "Jatah habis" : "Sisa 1"}
                    </span>
                  </div>

                  <p className="rounded-[12px] border border-border/70 bg-muted/20 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                    {revUsed === 2
                      ? "Revisi tambahan berikutnya otomatis dihitung berdasarkan tarif di kontrak."
                      : "Masih tersisa 1 putaran revisi gratis sebelum biaya tambahan berlaku."}
                  </p>
                </div>
              </div>
            </SpotlightCard>
          </div>

          {/* 3. 3 pilihan gaya bahasa */}
          <div
            ref={(el) => {
              cardRefs.current[2] = el;
            }}
            className="w-[76vw] max-w-[290px] shrink-0 snap-start sm:w-[345px] sm:max-w-none lg:w-[355px]"
          >
            <SpotlightCard className="h-full">
              <div className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-foreground sm:text-lg">
                    3 pilihan gaya bahasa
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Pilih nada balasan paling pas dengan klienmu tanpa repot
                    merangkai dari nol.
                  </p>
                </div>

                <div className="space-y-3">
                  <div
                    role="group"
                    aria-label="Coba 3 gaya bahasa"
                    className="grid grid-cols-3 gap-1 rounded-[10px] border border-border/80 bg-muted/40 p-1"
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
                            "relative min-h-8 rounded-[7px] px-2 text-xs font-semibold transition-colors",
                            active
                              ? "text-primary"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {active ? (
                            <motion.span
                              layoutId="bento-tone-pill"
                              aria-hidden="true"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      type: "spring",
                                      stiffness: 380,
                                      damping: 30,
                                    }
                              }
                              className="absolute inset-0 rounded-[7px] bg-card shadow-xs"
                            />
                          ) : null}
                          <span className="relative z-10">
                            {TONE_LABELS[key].label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="min-h-[82px] rounded-[12px] border border-border/75 bg-muted/20 p-3 text-xs leading-relaxed text-foreground/90">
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
              </div>
            </SpotlightCard>
          </div>

          {/* 4. Tagihan telat bertahap */}
          <div
            ref={(el) => {
              cardRefs.current[3] = el;
            }}
            className="w-[76vw] max-w-[290px] shrink-0 snap-start sm:w-[345px] sm:max-w-none lg:w-[355px]"
          >
            <SpotlightCard className="h-full">
              <div className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-foreground sm:text-lg">
                    Tagihan telat bertahap
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Pengingat disiapkan sesuai lama keterlambatan dan tetap
                    menunggu izinmu.
                  </p>
                </div>

                <div className="space-y-2">
                  {OVERDUE_TIERS.map((tier, idx) => {
                    const isHighlighted = idx === activeTierIdx;
                    return (
                      <div
                        key={tier.day}
                        className={cn(
                          "flex items-center justify-between rounded-[10px] border px-3 py-2.5 text-xs transition-colors duration-200",
                          isHighlighted
                            ? "border-primary/35 bg-card shadow-xs"
                            : "border-border/70 bg-muted/20",
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <Clock
                            className={cn(
                              "size-3.5 transition-colors",
                              isHighlighted
                                ? "text-primary"
                                : "text-muted-foreground",
                            )}
                            aria-hidden="true"
                          />
                          {tier.day}
                        </span>
                        <span
                          className={cn(
                            "rounded-[6px] px-2 py-0.5 text-[10px] font-bold",
                            tier.cls,
                          )}
                        >
                          {tier.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </SpotlightCard>
          </div>

          {/* 5. Halaman khusus untuk klien */}
          <div
            ref={(el) => {
              cardRefs.current[4] = el;
            }}
            className="w-[76vw] max-w-[290px] shrink-0 snap-start sm:w-[345px] sm:max-w-none lg:w-[355px]"
          >
            <SpotlightCard className="h-full">
              <div className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-foreground sm:text-lg">
                    Halaman khusus untuk klien
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Satu tautan rapi di HP klien untuk menyetujui tambahan
                    kerja, unduh PDF, dan bayar.
                  </p>
                </div>

                <div className="space-y-2.5 rounded-[14px] border border-border/80 bg-muted/25 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Smartphone
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      CO-2027-001
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-[6px] bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                      Lunas
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-[9px] bg-card px-3 py-2">
                    <span className="text-muted-foreground">
                      1. Setujui tambahan
                    </span>
                    <CheckCircle2
                      className="size-3.5 text-success"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-[9px] bg-card px-3 py-2">
                    <span className="text-muted-foreground">
                      2. Bayar tagihan
                    </span>
                    <CheckCircle2
                      className="size-3.5 text-success"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </div>

          {/* 6. Riwayat rapi per hari */}
          <div
            ref={(el) => {
              cardRefs.current[5] = el;
            }}
            className="w-[76vw] max-w-[290px] shrink-0 snap-start sm:w-[345px] sm:max-w-none lg:w-[355px]"
          >
            <SpotlightCard className="h-full">
              <div className="flex h-full flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-bold text-foreground sm:text-lg">
                    Riwayat rapi per hari
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    Semua langkah kamu, Capi, dan klien tercatat otomatis
                    sebagai bukti kerja sama.
                  </p>
                </div>

                <ul className="relative space-y-2 pl-2 text-xs before:absolute before:bottom-3 before:left-[19px] before:top-3 before:w-px before:bg-border">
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
                      className="relative flex items-center gap-2.5 rounded-[10px] border border-border/75 bg-muted/20 px-3 py-2"
                    >
                      <span
                        className={cn(
                          "relative z-10 inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-[10px] font-bold",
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
          </div>
        </div>

        {/* Bar navigasi bawah: indikator kartu aktif & petunjuk geser */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/65 bg-card/70 px-4 py-2.5 sm:px-5">
          <div
            className="flex items-center gap-1.5"
            role="tablist"
            aria-label="Pilih kartu fitur"
          >
            {FEATURE_CARDS_META.map((item, idx) => {
              const active = idx === activeCardIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${idx + 1}. ${item.title}`}
                  onClick={() => scrollToCard(idx)}
                  className="group flex h-6 items-center px-0.5 focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      "block h-1.5 rounded-[4px] transition-[width,background-color] duration-200 group-focus-visible:ring-2 group-focus-visible:ring-primary/50",
                      active
                        ? "w-7 bg-primary"
                        : "w-2.5 bg-border group-hover:bg-primary/45",
                    )}
                  />
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-medium text-muted-foreground">
            {LANDING_COPY.bentoScrollHint}
          </span>
        </div>
      </div>
    </section>
  );
}
