import Link from "next/link";
import { ArrowDown, CheckCircle2 } from "lucide-react";

import { BeforeAfterSlider } from "@/components/landing/before-after-slider";
import { DemoLoginButton } from "@/components/landing/demo-login-button";
import { FeatureBento } from "@/components/landing/feature-bento";
import { HeroDemo } from "@/components/landing/hero-demo";
import { MagneticButtonWrap } from "@/components/landing/magnetic-button";
import { ScrollStory } from "@/components/landing/scroll-story";
import { FloatingLandingNav } from "@/components/layout/floating-nav";
import { Capi } from "@/components/mascot/capi";
import { PactaLogoMark } from "@/components/mascot/pacta-logo";
import { Highlighter } from "@/components/motion/highlighter";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { BRAND, DEMO_LABELS, LANDING_COPY } from "@/lib/copy/labels";

const WORKFLOW_RAIL = [
  { num: "01", label: "Kunci kontrak sekali" },
  { num: "02", label: "Tempel chat klien" },
  { num: "03", label: "Pilih 3 gaya bahasa" },
  { num: "04", label: "Setujui & lunas di halaman klien" },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <FloatingLandingNav />

      <main className="flex-1">
        {/* Hero fit-to-screen: pas di 1 layar penuh pada desktop & langsung menarik di mobile */}
        <section
          data-slot="landing-hero"
          className="relative flex min-h-[calc(100svh-4.5rem)] flex-col justify-between border-b border-border/60"
        >
          <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-6 px-4 py-5 sm:px-6 sm:py-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:px-8 lg:py-8">
            {/* Kolom kiri: Judul berstabilo + ajakan utama */}
            <div className="min-w-0 space-y-4 sm:space-y-5">
              <h1 className="font-heading text-[clamp(1.95rem,7.2vw,3.75rem)] leading-[1.06] font-extrabold tracking-[-0.03em] text-balance text-foreground">
                Klien minta tambahan?{" "}
                <Highlighter active delay={0.18} className="whitespace-nowrap">
                  Cek dulu di Pacta.
                </Highlighter>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base lg:text-lg">
                {LANDING_COPY.heroDescription}
              </p>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <MagneticButtonWrap>
                  <DemoLoginButton
                    label={LANDING_COPY.heroPrimaryCta}
                    loadingLabel={DEMO_LABELS.loginLoading}
                    size="lg"
                    showInlineError
                    className="h-11 w-full rounded-[12px] px-6 text-sm font-semibold shadow-sm sm:h-12 sm:w-auto"
                  />
                </MagneticButtonWrap>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 w-full rounded-[12px] bg-card px-5 text-sm font-semibold sm:h-12 sm:w-auto"
                >
                  <Link href="/login">{LANDING_COPY.heroSecondaryCta}</Link>
                </Button>
              </div>

              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs text-muted-foreground">
                {LANDING_COPY.heroHighlights.map((item) => (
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

            {/* Kolom kanan: Panggung demo interaktif berlapis dengan Capi & stabilo */}
            <HeroDemo />
          </div>

          {/* Jembatan alur 4 langkah di tepi bawah hero (desktop) */}
          <div className="border-t border-border/60 bg-card/55 backdrop-blur-sm">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <ol className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                {WORKFLOW_RAIL.map((step) => (
                  <li key={step.num} className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-primary">
                      {step.num}
                    </span>
                    <span className="font-medium text-foreground/85">
                      {step.label}
                    </span>
                  </li>
                ))}
              </ol>

              <a
                href="#cara-kerja"
                className="hidden items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:underline md:inline-flex"
              >
                <span>Lihat cara kerjanya</span>
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        {/* Cerita scroll 4 adegan (#cara-kerja) */}
        <ScrollStory />

        <Separator />

        {/* Bento fitur beranimasi (#fitur) */}
        <FeatureBento />

        <Separator />

        {/* Pembanding sebelum vs sesudah (tombol geser) */}
        <BeforeAfterSlider />

        {/* Ajakan akhir + Capi melambai */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 sm:pb-20 lg:px-8">
          <div className="glass relative overflow-hidden rounded-[24px] px-6 py-9 shadow-sm sm:px-10 sm:py-11">
            <div className="flex flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
              <div className="flex flex-col items-center gap-5 md:flex-row">
                <Capi state="wave" size={108} />
                <div className="max-w-xl space-y-2">
                  <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    {LANDING_COPY.finalCtaTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {LANDING_COPY.finalCtaDescription}
                  </p>
                </div>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row md:flex-col lg:flex-row">
                <DemoLoginButton
                  label={LANDING_COPY.heroPrimaryCta}
                  loadingLabel={DEMO_LABELS.loginLoading}
                  size="lg"
                  className="h-12 w-full rounded-[12px] px-6 text-sm font-semibold shadow-sm sm:w-auto"
                />
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 w-full rounded-[12px] bg-card px-6 text-sm font-semibold sm:w-auto"
                >
                  <Link href="/login">{LANDING_COPY.heroSecondaryCta}</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-card/75">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-7 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <PactaLogoMark size={24} />
            <span translate="no" className="font-semibold text-foreground">
              {BRAND.name}
            </span>
          </div>
          <p>{BRAND.sandboxFooter}</p>
        </div>
      </footer>
    </div>
  );
}
