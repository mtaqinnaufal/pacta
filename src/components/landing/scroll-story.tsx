"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  CheckCircle2,
  FileText,
  Mail,
  MessageSquare,
  Send,
} from "lucide-react";

import { Highlighter } from "@/components/motion/highlighter";
import { Reveal } from "@/components/motion/reveal";
import { Stamp } from "@/components/motion/stamp";
import { Badge } from "@/components/ui/badge";
import { LANDING_COPY } from "@/lib/copy/labels";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type StoryScene = {
  step: number;
  title: string;
  description: string;
};

const SCENES: readonly StoryScene[] = [
  {
    step: 1,
    title: "Chat klien masuk mendadak",
    description:
      "Klien mengirim pesan di tengah proyek meminta fitur baru seolah masih satu paket.",
  },
  {
    step: 2,
    title: "Stabilo menyapu pasal kontrak",
    description:
      "Pacta membuka kontrak yang sudah dikunci dan menyorot kalimat persis yang mengaturnya.",
  },
  {
    step: 3,
    title: "Biaya & waktu langsung terhitung",
    description:
      "Perkiraan tambahan biaya dan pergeseran tenggat dihitung langsung dari tarif di kontrakmu.",
  },
  {
    step: 4,
    title: "Kamu setujui, dokumen & email meluncur",
    description:
      "Setelah kamu klik setuju, cap Disetujui terpasang, PDF dan link bayar siap, lalu email sopan dikirim.",
  },
] as const;

function SceneVisual({
  activeStep,
  reducedMotion,
}: {
  activeStep: number;
  reducedMotion: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-border/85 bg-card p-5 shadow-md sm:p-7">
      {/* Header status adegan */}
      <div className="mb-5 flex items-center justify-between gap-2 border-b border-border/65 pb-3">
        <span className="font-heading text-xs font-bold text-primary">
          Adegan {activeStep} dari 4
        </span>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                dot === activeStep
                  ? "w-6 bg-primary"
                  : dot < activeStep
                    ? "w-2 bg-success"
                    : "w-2 bg-border",
              )}
            />
          ))}
        </div>
      </div>

      {/* Panggung visual 4 adegan */}
      <div className="space-y-4">
        {/* Adegan 1: Gelembung chat klien */}
        <motion.div
          animate={{
            opacity: activeStep >= 1 ? 1 : 0.35,
            y: activeStep >= 1 ? 0 : 12,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
          }
          className={cn(
            "rounded-[18px] rounded-tl-[6px] border p-4 transition-colors",
            activeStep === 1
              ? "border-primary/40 bg-accent/55"
              : "border-border/75 bg-muted/35",
          )}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <MessageSquare className="size-3.5 text-primary" aria-hidden="true" />
            WhatsApp klien
          </div>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-foreground">
            “Sekalian tambahin pembayaran online ya, masih satu proyek kan?”
          </p>
        </motion.div>

        {/* Adegan 2: Lembar kontrak + sapuan stabilo */}
        <motion.div
          animate={{
            opacity: activeStep >= 2 ? 1 : 0.25,
            y: activeStep >= 2 ? 0 : 14,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
          }
          className={cn(
            "space-y-2 rounded-[18px] border p-4 transition-colors",
            activeStep === 2
              ? "border-warning/80 bg-card shadow-xs"
              : "border-border/75 bg-muted/20",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <FileText className="size-3.5" aria-hidden="true" />
              Kontrak terkunci · Pasal 3
            </span>
            {activeStep >= 2 ? (
              <Badge
                variant="outline"
                className="border-destructive/35 bg-[var(--luar-lembut)] text-[10px] text-destructive"
              >
                Tidak termasuk
              </Badge>
            ) : null}
          </div>
          <Highlighter active={activeStep >= 2} block className="text-xs leading-relaxed">
            “Fitur pembayaran online (payment gateway), ekspor Excel, dan halaman
            multibahasa tidak termasuk ruang lingkup awal.”
          </Highlighter>
        </motion.div>

        {/* Adegan 3: Label harga & tenggat */}
        <motion.div
          animate={{
            opacity: activeStep >= 3 ? 1 : 0.2,
            y: activeStep >= 3 ? 0 : 14,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
          }
          className={cn(
            "grid grid-cols-2 gap-3 rounded-[18px] border p-4 transition-colors",
            activeStep === 3
              ? "border-primary/40 bg-accent/50"
              : "border-border/75 bg-card",
          )}
        >
          <div>
            <p className="text-[11px] text-muted-foreground">
              Tambahan biaya
            </p>
            <p className="mt-0.5 font-heading text-xl font-extrabold tabular-nums text-primary">
              {formatRupiah(2_800_000)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              8 jam × Rp350.000/jam
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Tambahan waktu</p>
            <p className="mt-0.5 font-heading text-xl font-extrabold text-foreground">
              +3 hari
            </p>
            <p className="text-[11px] text-muted-foreground">
              Dihitung dari kontrakmu
            </p>
          </div>
        </motion.div>

        {/* Adegan 4: Cap Disetujui + email meluncur */}
        <motion.div
          animate={{
            opacity: activeStep >= 4 ? 1 : 0.18,
            y: activeStep >= 4 ? 0 : 14,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
          }
          className={cn(
            "flex flex-col gap-3 rounded-[18px] border p-4 sm:flex-row sm:items-center sm:justify-between",
            activeStep === 4
              ? "border-success/40 bg-success/8"
              : "border-border/75 bg-muted/20",
          )}
        >
          <div className="flex items-center gap-3">
            {activeStep >= 4 ? (
              <Stamp label="Disetujui" size="sm" />
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Siap dikirim
              </span>
            )}
            <div className="min-w-0 text-xs">
              <p className="font-semibold text-foreground">
                PDF, link bayar &amp; email
              </p>
              <p className="text-muted-foreground">
                Terkirim setelah kamu klik setuju
              </p>
            </div>
          </div>

          <motion.span
            aria-hidden="true"
            animate={
              activeStep >= 4 && !reducedMotion
                ? { x: [0, 6, 0], y: [0, -3, 0] }
                : { x: 0, y: 0 }
            }
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs"
          >
            {activeStep >= 4 ? (
              <Send className="size-4" />
            ) : (
              <Mail className="size-4" />
            )}
          </motion.span>
        </motion.div>
      </div>
    </div>
  );
}

function StickyDesktopStory() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeStep, setActiveStep] = useState(1);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const progressHeight = useTransform(scrollYProgress, [0, 1], ["12%", "100%"]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const next =
      latest < 0.28 ? 1 : latest < 0.56 ? 2 : latest < 0.82 ? 3 : 4;
    setActiveStep((prev) => (prev === next ? prev : next));
  });

  return (
    <div
      ref={containerRef}
      data-slot="scroll-story-desktop"
      className="relative mt-10 hidden md:grid md:grid-cols-[0.88fr_1.12fr] md:gap-10 lg:gap-12"
      style={{ minHeight: "195vh" }}
    >
      {/* Kolom kiri: 4 langkah narasi yang menyorot sesuai posisi scroll */}
      <div className="relative pl-6">
        <div
          aria-hidden="true"
          className="absolute bottom-6 left-1.5 top-6 w-0.5 rounded-full bg-border"
        >
          <motion.div
            style={{ height: progressHeight }}
            className="w-full rounded-full bg-primary"
          />
        </div>

        <div className="flex h-full flex-col justify-between py-6">
          {SCENES.map((scene) => {
            const isActive = scene.step === activeStep;
            return (
              <button
                key={scene.step}
                type="button"
                onClick={() => setActiveStep(scene.step)}
                className={cn(
                  "group relative rounded-[18px] border p-5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "border-primary/40 bg-card shadow-sm"
                    : "border-transparent bg-transparent opacity-70 hover:opacity-100",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -left-[25px] top-6 flex size-3.5 items-center justify-center rounded-full border-2 transition-colors",
                    isActive
                      ? "border-primary bg-primary"
                      : scene.step < activeStep
                        ? "border-success bg-success"
                        : "border-border bg-card",
                  )}
                />
                <p className="text-xs font-semibold text-primary">
                  Langkah {scene.step}
                </p>
                <h3 className="mt-1 font-heading text-lg font-bold text-foreground">
                  {scene.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {scene.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Kolom kanan: panggung visual menempel (sticky) */}
      <div className="relative">
        <div className="sticky top-24">
          <SceneVisual activeStep={activeStep} reducedMotion={false} />
        </div>
      </div>
    </div>
  );
}

export function ScrollStory() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      id="cara-kerja"
      className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="max-w-2xl space-y-2">
        <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
          {LANDING_COPY.stepsTitle}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {LANDING_COPY.stepsDescription}
        </p>
      </div>

      {/* Desktop dengan gerak normal: cerita menempel mengikuti scroll */}
      {!prefersReducedMotion ? <StickyDesktopStory /> : null}

      {/* Mobile (< 768px) atau saat reduced motion: 4 kartu bertumpuk tanpa pin */}
      <div
        data-slot="scroll-story-stacked"
        className={cn(
          "mt-8 grid gap-4",
          prefersReducedMotion ? "md:grid-cols-2" : "md:hidden",
        )}
      >
        {SCENES.map((scene, idx) => (
          <Reveal key={scene.step} delay={idx * 0.06}>
            <div className="flex h-full flex-col justify-between gap-4 rounded-[22px] border border-border/85 bg-card p-5 shadow-xs">
              <div className="space-y-1.5">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {scene.step}
                </span>
                <h3 className="font-heading text-base font-bold text-foreground">
                  {scene.title}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {scene.description}
                </p>
              </div>

              {scene.step === 1 ? (
                <div className="rounded-[14px] border border-border/75 bg-muted/35 p-3 text-xs font-medium text-foreground">
                  “Sekalian tambahin pembayaran online ya, masih satu proyek
                  kan?”
                </div>
              ) : scene.step === 2 ? (
                <Highlighter active block className="text-xs leading-relaxed">
                  “Pasal 3: Pembayaran online dan ekspor Excel tidak termasuk
                  ruang lingkup awal.”
                </Highlighter>
              ) : scene.step === 3 ? (
                <div className="flex items-center justify-between rounded-[14px] bg-accent/55 px-3.5 py-2.5">
                  <span className="font-heading text-base font-extrabold tabular-nums text-primary">
                    {formatRupiah(2_800_000)}
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    +3 hari kerja
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <Stamp label="Disetujui" size="sm" />
                  <span className="text-xs font-medium text-muted-foreground">
                    PDF &amp; email terkirim
                  </span>
                </div>
              )}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
