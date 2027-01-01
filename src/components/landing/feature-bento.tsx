"use client";

import {
  useCallback,
  useEffect,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  History,
  Mail,
  MoveHorizontal,
  Smartphone,
  User,
} from "lucide-react";

import { Highlighter } from "@/components/motion/highlighter";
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
  {
    id: "cek-permintaan",
    title: "Cek permintaan klien",
    summary: "Tempel chat klien, langsung ketemu pasal dan biaya tambahannya.",
  },
  {
    id: "jatah-revisi",
    title: "Jatah revisi terlihat jelas",
    summary: "Tahu pasti revisi ke berapa yang sedang berjalan tanpa menebak.",
  },
  {
    id: "gaya-bahasa",
    title: "3 pilihan gaya bahasa",
    summary: "Hangat, Profesional, atau Tegas — siap kirim tanpa sungkan.",
  },
  {
    id: "tagihan-telat",
    title: "Tagihan telat bertahap",
    summary: "Pengingat otomatis sesuai lama keterlambatan, tetap minta izinmu.",
  },
  {
    id: "halaman-klien",
    title: "Halaman khusus untuk klien",
    summary: "Satu tautan rapi untuk setuju, unduh PDF, dan bayar.",
  },
  {
    id: "riwayat",
    title: "Riwayat rapi per hari",
    summary: "Semua langkah kamu, Capi, dan klien tercatat otomatis.",
  },
] as const;

const TOTAL_CARDS = FEATURE_CARDS_META.length;

/**
 * Kartu teratas yang bisa digeser (swipe/drag) dengan fisika pegas Apple-style.
 * Satu kartu aktif tampil penuh di depan, sementara kartu berikutnya menumpuk di belakang.
 */
function DraggableFrontCard({
  cardKey,
  direction,
  reducedMotion,
  onSwipe,
  children,
}: {
  cardKey: string;
  direction: number;
  reducedMotion: boolean;
  onSwipe: (dir: 1 | -1) => void;
  children: ReactNode;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-9, 9]);
  const dragOpacity = useTransform(x, [-280, 0, 280], [0.78, 1, 0.78]);

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    if (info.offset.x < -75 || info.velocity.x < -420) {
      onSwipe(1);
    } else if (info.offset.x > 75 || info.velocity.x > 420) {
      onSwipe(-1);
    }
  }

  return (
    <motion.div
      key={cardKey}
      custom={direction}
      style={reducedMotion ? undefined : { x, rotate, opacity: dragOpacity }}
      drag={reducedMotion ? false : "x"}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.82}
      onDragEnd={handleDragEnd}
      initial={
        reducedMotion
          ? { opacity: 0 }
          : {
              scale: 0.94,
              y: 18,
              opacity: 0,
              rotate: direction >= 0 ? 1.5 : -1.5,
            }
      }
      animate={{
        scale: 1,
        y: 0,
        x: 0,
        rotate: 0,
        opacity: 1,
      }}
      exit={
        reducedMotion
          ? { opacity: 0, transition: { duration: 0.16 } }
          : {
              x: direction >= 0 ? -340 : 340,
              rotate: direction >= 0 ? -11 : 11,
              opacity: 0,
              transition: { duration: 0.28, ease: [0.23, 1, 0.32, 1] },
            }
      }
      transition={
        reducedMotion
          ? { duration: 0.18 }
          : { type: "spring", stiffness: 320, damping: 28, mass: 0.85 }
      }
      whileTap={reducedMotion ? undefined : { cursor: "grabbing" }}
      className={cn(
        "relative z-30 w-full touch-pan-y select-none rounded-[24px] border border-border/85 bg-card shadow-[0_24px_54px_-24px_rgba(20,33,61,0.22)]",
        !reducedMotion && "cursor-grab",
      )}
    >
      {children}
    </motion.div>
  );
}

export function FeatureBento() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [tone, setTone] = useState<ToneKey>("warm");
  const [revUsed, setRevUsed] = useState<1 | 2>(2);
  const [activeTierIdx, setActiveTierIdx] = useState<number>(1);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setActiveTierIdx((prev) => (prev + 1) % OVERDUE_TIERS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [prefersReducedMotion]);

  const stepCard = useCallback((dir: 1 | -1) => {
    setDirection(dir);
    setActiveIdx((prev) => (prev + dir + TOTAL_CARDS) % TOTAL_CARDS);
  }, []);

  const jumpToCard = useCallback(
    (targetIdx: number) => {
      if (targetIdx === activeIdx) return;
      setDirection(targetIdx > activeIdx ? 1 : -1);
      setActiveIdx(targetIdx);
    },
    [activeIdx],
  );

  function handleDeckKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepCard(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepCard(-1);
    }
  }

  function renderCardBody(index: number) {
    switch (index) {
      case 0:
        return (
          <div className="flex min-h-[360px] flex-col justify-between gap-5 p-5 sm:min-h-[385px] sm:p-7">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  01 / 06
                </span>
                <span className="rounded-[6px] bg-[var(--luar-lembut)] px-2 py-0.5 text-[10.5px] font-bold text-destructive">
                  Fitur baru, bisa ditagih
                </span>
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">
                Cek permintaan klien
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Tempel chat WhatsApp atau email. Pacta langsung mencari pasal
                terkait dan menghitung biaya tambahannya.
              </p>
            </div>

            <div className="space-y-3">
              <div className="rounded-[14px] rounded-tl-[4px] border border-border/75 bg-muted/35 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                <span className="block text-[10px] font-semibold text-muted-foreground">
                  Chat klien masuk
                </span>
                “Sekalian tambahin ekspor Excel sama halaman bahasa Inggris ya,
                biar sekalian beres.”
              </div>

              <div className="space-y-2.5 rounded-[16px] border border-border/80 bg-muted/25 p-3.5 sm:p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <FileText
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  Kontrak terkunci · Pasal 3
                </span>

                <Highlighter active block className="text-xs leading-relaxed">
                  “Ekspor laporan Excel dan halaman bahasa Inggris tidak
                  termasuk ruang lingkup kerja awal.”
                </Highlighter>

                <div className="flex items-center justify-between gap-2 border-t border-border/65 pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    Rp350.000/jam × 16 jam
                  </span>
                  <span className="font-heading text-base font-bold tabular-nums text-primary sm:text-lg">
                    {formatRupiah(5_600_000)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <div className="flex min-h-[360px] flex-col justify-between gap-5 p-5 sm:min-h-[385px] sm:p-7">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  02 / 06
                </span>
                <button
                  type="button"
                  onPointerDownCapture={(e) => e.stopPropagation()}
                  onClick={() => setRevUsed((prev) => (prev === 2 ? 1 : 2))}
                  className="rounded-[8px] border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground"
                >
                  Ubah contoh
                </button>
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">
                Jatah revisi terlihat jelas
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Tidak perlu menebak lagi revisi ke berapa yang sedang berjalan.
                Semua tercatat langsung dari kontrak.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-[16px] border border-border/80 bg-muted/25 px-4 py-4">
                <div className="flex items-center gap-2.5">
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
                          "size-4 rounded-full transition-colors",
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
                  <span className="ml-1 text-sm font-semibold tabular-nums text-foreground">
                    {revUsed} dari 2 terpakai
                  </span>
                </div>

                <span
                  data-slot="bento-revision-status"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[11px] font-bold tracking-[-0.01em]",
                    revUsed === 2
                      ? "bg-[var(--luar-lembut)] text-destructive"
                      : "bg-accent text-primary",
                  )}
                >
                  {revUsed === 2 ? "Jatah habis" : "Sisa 1"}
                </span>
              </div>

              <div className="rounded-[14px] border border-border/75 bg-muted/20 p-4 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {revUsed === 2
                  ? "Revisi tambahan berikutnya otomatis dihitung berdasarkan tarif di kontrak awal — tidak ada lagi revisi tak berujung."
                  : "Masih tersisa 1 putaran revisi gratis sesuai Pasal 4 sebelum biaya tambahan mulai berlaku."}
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="flex min-h-[360px] flex-col justify-between gap-5 p-5 sm:min-h-[385px] sm:p-7">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  03 / 06
                </span>
                <span className="rounded-[6px] bg-accent px-2 py-0.5 text-[10.5px] font-bold text-primary">
                  Bisa langsung diedit
                </span>
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">
                3 pilihan gaya bahasa
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Pilih nada balasan paling pas dengan hubungan klienmu tanpa
                repot merangkai kalimat dari nol.
              </p>
            </div>

            <div
              className="space-y-3"
              onPointerDownCapture={(e) => e.stopPropagation()}
            >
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
                        "relative min-h-9 rounded-[8px] px-2 text-xs font-semibold transition-colors",
                        active
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="stack-tone-pill"
                          aria-hidden="true"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 380, damping: 30 }
                          }
                          className="absolute inset-0 rounded-[8px] bg-card shadow-xs"
                        />
                      ) : null}
                      <span className="relative z-10">
                        {TONE_LABELS[key].label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="min-h-[104px] rounded-[14px] border border-border/75 bg-muted/20 p-4 text-xs leading-relaxed text-foreground/90 sm:text-sm">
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
                      className="mr-1.5 inline size-4 text-primary"
                      aria-hidden="true"
                    />
                    {MINI_TONE_SNIPPETS[tone]}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="flex min-h-[360px] flex-col justify-between gap-5 p-5 sm:min-h-[385px] sm:p-7">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  04 / 06
                </span>
                <span className="rounded-[6px] bg-warning/45 px-2 py-0.5 text-[10.5px] font-bold text-warning-foreground">
                  Tetap butuh izinmu
                </span>
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">
                Tagihan telat bertahap
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Pengingat disiapkan sesuai lama keterlambatan dengan nada yang
                menyesuaikan secara sopan.
              </p>
            </div>

            <div className="space-y-2.5">
              {OVERDUE_TIERS.map((tier, idx) => {
                const isHighlighted = idx === activeTierIdx;
                return (
                  <div
                    key={tier.day}
                    className={cn(
                      "flex items-center justify-between rounded-[12px] border px-4 py-3 text-xs transition-colors duration-200 sm:text-sm",
                      isHighlighted
                        ? "border-primary/35 bg-card shadow-xs"
                        : "border-border/70 bg-muted/20",
                    )}
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-foreground">
                      <Clock
                        className={cn(
                          "size-4 transition-colors",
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
                        "rounded-[6px] px-2.5 py-0.5 text-[11px] font-bold",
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
        );

      case 4:
        return (
          <div className="flex min-h-[360px] flex-col justify-between gap-5 p-5 sm:min-h-[385px] sm:p-7">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  05 / 06
                </span>
                <span className="inline-flex items-center gap-1 rounded-[6px] bg-success/12 px-2 py-0.5 text-[10.5px] font-bold text-success">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Lunas
                </span>
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">
                Halaman khusus untuk klien
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Satu tautan rapi di HP klien untuk menyetujui tambahan kerja,
                unduh PDF resmi, dan melunasi tagihan.
              </p>
            </div>

            <div className="space-y-2.5 rounded-[16px] border border-border/80 bg-muted/25 p-4 text-xs sm:text-sm">
              <div className="flex items-center justify-between pb-1">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Smartphone
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  CO-2027-001 · Kopi Nusantara
                </span>
              </div>
              <div className="flex items-center justify-between rounded-[10px] bg-card px-3.5 py-2.5">
                <span className="text-muted-foreground">
                  1. Setujui tambahan kerja
                </span>
                <CheckCircle2
                  className="size-4 text-success"
                  aria-hidden="true"
                />
              </div>
              <div className="flex items-center justify-between rounded-[10px] bg-card px-3.5 py-2.5">
                <span className="text-muted-foreground">
                  2. Unduh PDF & bayar tagihan
                </span>
                <CheckCircle2
                  className="size-4 text-success"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="flex min-h-[360px] flex-col justify-between gap-5 p-5 sm:min-h-[385px] sm:p-7">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  06 / 06
                </span>
                <span className="rounded-[6px] bg-accent px-2 py-0.5 text-[10.5px] font-bold text-primary">
                  Bukti kerja sama
                </span>
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground sm:text-2xl">
                Riwayat rapi per hari
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Semua langkah kamu, Capi, dan klien tercatat otomatis secara
                kronologis agar tidak pernah salah paham.
              </p>
            </div>

            <ul className="relative space-y-2.5 pl-2 text-xs before:absolute before:bottom-4 before:left-[21px] before:top-4 before:w-px before:bg-border sm:text-sm">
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
                  text: "Menyetujui tambahan & melunasi",
                  tone: "bg-success/15 text-success",
                },
              ].map((entry) => (
                <li
                  key={entry.actor}
                  className="relative flex items-center gap-3 rounded-[12px] border border-border/75 bg-muted/20 px-3.5 py-2.5"
                >
                  <span
                    className={cn(
                      "relative z-10 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] text-[10px] font-bold",
                      entry.tone,
                    )}
                    aria-hidden="true"
                  >
                    {entry.actor === "Kamu" ? (
                      <User className="size-3.5" />
                    ) : (
                      <History className="size-3.5" />
                    )}
                  </span>
                  <span className="min-w-0 truncate text-foreground">
                    <strong>{entry.actor}:</strong> {entry.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
    }
  }

  // Dua kartu di belakang kartu aktif untuk kedalaman tumpukan fisik
  const nextIdx1 = (activeIdx + 1) % TOTAL_CARDS;
  const nextIdx2 = (activeIdx + 2) % TOTAL_CARDS;

  return (
    <section
      id="fitur"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="grid items-center gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:gap-12">
        {/* Kolom kiri: Judul + daftar indeks klik-langsung (desktop) */}
        <div className="space-y-6 text-center lg:text-left">
          <div className="space-y-2.5">
            <h2 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {LANDING_COPY.bentoTitle}
            </h2>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base lg:mx-0">
              {LANDING_COPY.bentoDescription}
            </p>
          </div>

          {/* Daftar fitur klik-langsung di desktop */}
          <ol className="hidden space-y-1.5 lg:block">
            {FEATURE_CARDS_META.map((item, idx) => {
              const active = idx === activeIdx;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => jumpToCard(idx)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-2.5 text-left transition-[background-color,border-color,color] duration-150",
                      active
                        ? "border-primary/35 bg-card text-foreground shadow-xs"
                        : "border-transparent bg-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-xs font-bold tabular-nums",
                        active ? "text-primary" : "text-muted-foreground/70",
                      )}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                      {item.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Tombol prev/next di desktop */}
          <div className="hidden items-center gap-3 lg:flex">
            <button
              type="button"
              onClick={() => stepCard(-1)}
              aria-label={LANDING_COPY.bentoScrollPrevAria}
              className="inline-flex size-11 items-center justify-center rounded-full border border-border/85 bg-card text-foreground shadow-xs transition-[background-color,border-color,color,transform] duration-150 hover:border-primary/40 hover:bg-accent/50 hover:text-primary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <ChevronLeft className="size-4.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepCard(1)}
              aria-label={LANDING_COPY.bentoScrollNextAria}
              className="inline-flex size-11 items-center justify-center rounded-full border border-border/85 bg-card text-foreground shadow-xs transition-[background-color,border-color,color,transform] duration-150 hover:border-primary/40 hover:bg-accent/50 hover:text-primary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <ChevronRight className="size-4.5" aria-hidden="true" />
            </button>
            <span className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MoveHorizontal className="size-3.5 text-primary" aria-hidden="true" />
              {LANDING_COPY.bentoScrollHint}
            </span>
          </div>
        </div>

        {/* Kolom kanan: Satu tumpukan kartu fisik (1 kartu per tampilan, bisa digeser) */}
        <div
          data-slot="feature-card-stack"
          role="region"
          tabIndex={0}
          aria-label={LANDING_COPY.bentoScrollRegionAria}
          onKeyDown={handleDeckKeyDown}
          className="mx-auto w-full max-w-[520px] outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-4 focus-visible:rounded-[26px]"
        >
          {/* Area panggung tumpukan kartu */}
          <div className="relative pb-11 pt-2">
            {/* Kartu lapisan belakang 2 */}
            <motion.div
              aria-hidden="true"
              animate={
                prefersReducedMotion
                  ? undefined
                  : { scale: 0.9, y: 28, rotate: -2 }
              }
              transition={{ type: "spring", stiffness: 280, damping: 26 }}
              className="pointer-events-none absolute inset-x-0 top-2 z-10 overflow-hidden rounded-[24px] border border-primary/18 bg-accent/45 opacity-80 shadow-xs"
            >
              <div className="h-[360px] p-5 sm:h-[385px] sm:p-7">
                <span className="font-mono text-[11px] font-bold text-primary/60">
                  {String(nextIdx2 + 1).padStart(2, "0")} / 06
                </span>
                <p className="mt-1 font-heading text-lg font-semibold text-foreground/60">
                  {FEATURE_CARDS_META[nextIdx2]?.title}
                </p>
              </div>
            </motion.div>

            {/* Kartu lapisan belakang 1 */}
            <motion.div
              aria-hidden="true"
              animate={
                prefersReducedMotion
                  ? undefined
                  : { scale: 0.95, y: 15, rotate: 1.8 }
              }
              transition={{ type: "spring", stiffness: 280, damping: 26 }}
              className="pointer-events-none absolute inset-x-0 top-2 z-20 overflow-hidden rounded-[24px] border border-primary/20 bg-card/95 opacity-95 shadow-sm"
            >
              <div className="h-[360px] p-5 sm:h-[385px] sm:p-7">
                <span className="font-mono text-[11px] font-bold text-primary/70">
                  {String(nextIdx1 + 1).padStart(2, "0")} / 06
                </span>
                <p className="mt-1 font-heading text-lg font-semibold text-foreground/75">
                  {FEATURE_CARDS_META[nextIdx1]?.title}
                </p>
              </div>
            </motion.div>

            {/* Kartu aktif paling depan (bisa di-swipe kiri & kanan) */}
            <AnimatePresence mode="popLayout" custom={direction} initial={false}>
              <DraggableFrontCard
                key={FEATURE_CARDS_META[activeIdx]?.id ?? activeIdx}
                cardKey={FEATURE_CARDS_META[activeIdx]?.id ?? String(activeIdx)}
                direction={direction}
                reducedMotion={prefersReducedMotion}
                onSwipe={stepCard}
              >
                {renderCardBody(activeIdx)}
              </DraggableFrontCard>
            </AnimatePresence>
          </div>

          {/* Kontrol & indikator kartu di bawah tumpukan (terpusat di mobile agar tidak berbenturan dengan tombol scroll-to-top) */}
          <div className="mt-1 flex items-center justify-center gap-4 px-1 lg:justify-between">
            <button
              type="button"
              onClick={() => stepCard(-1)}
              aria-label={LANDING_COPY.bentoScrollPrevAria}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border/85 bg-card text-foreground shadow-xs active:scale-95 lg:hidden"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>

            <div
              className="flex items-center gap-1.5"
              role="tablist"
              aria-label="Pilih kartu fitur"
            >
              {FEATURE_CARDS_META.map((item, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`${idx + 1}. ${item.title}`}
                    onClick={() => jumpToCard(idx)}
                    className="group flex h-7 items-center px-0.5 focus-visible:outline-none"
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

            <button
              type="button"
              onClick={() => stepCard(1)}
              aria-label={LANDING_COPY.bentoScrollNextAria}
              className="inline-flex size-9 items-center justify-center rounded-full border border-border/85 bg-card text-foreground shadow-xs active:scale-95 lg:hidden"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>

            <span className="hidden text-xs font-medium text-muted-foreground lg:inline">
              {String(activeIdx + 1).padStart(2, "0")} /{" "}
              {String(TOTAL_CARDS).padStart(2, "0")} ·{" "}
              {FEATURE_CARDS_META[activeIdx]?.title}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
