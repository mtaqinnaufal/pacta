import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { BeforeAfterSlider } from "@/components/landing/before-after-slider";
import { DemoLoginButton } from "@/components/landing/demo-login-button";
import { FeatureBento } from "@/components/landing/feature-bento";
import { HeroDemo } from "@/components/landing/hero-demo";
import { MagneticButtonWrap } from "@/components/landing/magnetic-button";
import { ScrollStory } from "@/components/landing/scroll-story";
import { FloatingLandingNav } from "@/components/layout/floating-nav";
import { Capi } from "@/components/mascot/capi";
import { PactaLogoMark } from "@/components/mascot/pacta-logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { BRAND, DEMO_LABELS, LANDING_COPY } from "@/lib/copy/labels";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <FloatingLandingNav />

      <main className="flex-1">
        {/* Hero + demo interaktif statis 3 chat */}
        <section className="relative border-b border-border/60">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12 lg:px-8 lg:py-22">
            <div className="min-w-0 space-y-6">
              <h1 className="font-heading text-[clamp(2.25rem,5.8vw,4.15rem)] leading-[1.06] font-extrabold tracking-tight text-balance text-foreground">
                {LANDING_COPY.heroHeadline}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-lg">
                {LANDING_COPY.heroDescription}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
                <MagneticButtonWrap>
                  <DemoLoginButton
                    label={LANDING_COPY.heroPrimaryCta}
                    loadingLabel={DEMO_LABELS.loginLoading}
                    size="lg"
                    showInlineError
                    className="h-12 w-full rounded-full px-6 text-sm font-semibold shadow-sm sm:w-auto"
                  />
                </MagneticButtonWrap>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 w-full rounded-full bg-card px-6 text-sm font-semibold sm:w-auto"
                >
                  <Link href="/login">{LANDING_COPY.heroSecondaryCta}</Link>
                </Button>
              </div>

              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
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

            <HeroDemo />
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
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:px-6 sm:pb-24 lg:px-8">
          <div className="glass relative overflow-hidden rounded-[28px] px-6 py-10 shadow-sm sm:px-10 sm:py-12">
            <div className="flex flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
              <div className="flex flex-col items-center gap-5 md:flex-row">
                <Capi state="wave" size={112} />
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
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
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
