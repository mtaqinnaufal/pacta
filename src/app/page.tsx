import Link from "next/link";
import { ArrowDown, ArrowRight, CheckCircle2 } from "lucide-react";

import { BeforeAfterSlider } from "@/components/landing/before-after-slider";
import { DemoLoginButton } from "@/components/landing/demo-login-button";
import { FeatureBento } from "@/components/landing/feature-bento";
import { HeroDemo } from "@/components/landing/hero-demo";
import { MagneticButtonWrap } from "@/components/landing/magnetic-button";
import { ScrollStory } from "@/components/landing/scroll-story";
import { FloatingLandingNav } from "@/components/layout/floating-nav";
import { Capi } from "@/components/mascot/capi";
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
        {/* Hero fit-to-screen: editorial tenang & tajam di desktop maupun mobile */}
        <section
          data-slot="landing-hero"
          className="relative flex min-h-[calc(100svh-4.5rem)] flex-col justify-between border-b border-border/60"
        >
          <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-9 px-4 pt-[clamp(4.75rem,12.5svh,7rem)] pb-10 sm:px-6 sm:pt-20 sm:pb-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:px-8 lg:pt-10 lg:pb-14">
            {/* Kolom kiri (mobile: berada di tengah area pandang awal & tetap proporsional dengan pratinjau Capi) */}
            <div className="min-w-0 space-y-5 text-center lg:text-left">
              <h1 className="font-heading text-[clamp(2.2rem,9.2vw,4rem)] leading-[1.04] font-semibold tracking-[-0.03em] text-balance text-foreground">
                Klien minta tambahan?{" "}
                <span className="block italic text-primary sm:inline">
                  Cek dulu di Pacta.
                </span>
              </h1>

              <p className="mx-auto max-w-[35ch] text-sm leading-relaxed text-muted-foreground sm:max-w-xl sm:text-base lg:mx-0 lg:text-[1.0625rem]">
                {LANDING_COPY.heroDescription}
              </p>

              {/* Baris aksi tunggal yang ringkas & sejajar */}
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2.5 pt-1 sm:gap-x-3 lg:justify-start">
                <MagneticButtonWrap className="w-auto">
                  <DemoLoginButton
                    label={LANDING_COPY.heroPrimaryCta}
                    loadingLabel={DEMO_LABELS.loginLoading}
                    size="lg"
                    showInlineError
                    className="h-11 rounded-full px-4 text-[13px] font-semibold shadow-sm sm:h-12 sm:px-6 sm:text-sm"
                  />
                </MagneticButtonWrap>

                <Link
                  href="/login"
                  className="inline-flex h-11 items-center gap-1 rounded-full px-2 text-[13px] font-semibold text-primary transition-colors hover:bg-accent/65 hover:text-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-12 sm:gap-1.5 sm:border sm:border-border/80 sm:bg-card sm:px-5 sm:text-sm sm:text-foreground sm:hover:bg-accent/40"
                >
                  <span>{LANDING_COPY.heroSecondaryCta}</span>
                  <ArrowRight className="size-3.5 sm:hidden" aria-hidden="true" />
                </Link>
              </div>

              <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-1 text-[11.5px] text-muted-foreground sm:text-xs lg:justify-start">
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

            {/* Kolom kanan: Jendela demo interaktif berlapis dengan Capi */}
            <HeroDemo />
          </div>

          {/* Jembatan alur 4 langkah di tepi bawah hero */}
          <div className="border-t border-border/60 bg-card/55 backdrop-blur-sm">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-3 px-4 py-3 sm:px-6 md:justify-between lg:px-8">
              <ol className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted-foreground sm:gap-x-5 sm:text-xs md:justify-start">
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

        {/* Tumpukan kartu fitur yang bisa digeser (#fitur) */}
        <FeatureBento />

        <Separator />

        {/* Pembanding sebelum vs sesudah (tombol geser) */}
        <BeforeAfterSlider />

        {/* Ajakan akhir + Capi melambai */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 sm:pb-20 lg:px-8">
          <div className="glass relative overflow-hidden rounded-[24px] px-6 py-9 shadow-sm sm:px-10 sm:py-11">
            <div className="flex flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
              <div className="flex flex-col items-center gap-5 md:flex-row">
                <Capi state="wave" size={104} />
                <div className="max-w-xl space-y-2">
                  <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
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
                  className="h-12 w-full rounded-full px-6 text-sm font-semibold shadow-sm sm:w-auto"
                />
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 w-full rounded-full bg-card px-6 text-sm font-semibold sm:w-auto"
                >
                  <Link href="/login">{LANDING_COPY.heroSecondaryCta}</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-card/75">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-2 px-4 py-7 text-center text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6 sm:text-left lg:px-8">
          <span
            translate="no"
            className="font-heading text-base font-semibold tracking-[-0.02em] text-foreground"
          >
            {BRAND.name}
          </span>
          <p>{BRAND.sandboxFooter}</p>
        </div>
      </footer>
    </div>
  );
}
