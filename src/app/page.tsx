import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  MessageSquare,
  Minus,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";

import { DemoLoginButton } from "@/components/landing/demo-login-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  BRAND,
  DEMO_LABELS,
  LANDING_COPY,
  NAV_LABELS,
} from "@/lib/copy/labels";
import { formatRupiah } from "@/lib/format";

const STEP_ICONS = [FileText, MessageSquare, ShieldCheck, Receipt] as const;

const VALUE_STYLES = [
  { icon: ClipboardCheck, tone: "bg-accent text-accent-foreground" },
  { icon: Sparkles, tone: "bg-success/12 text-success" },
  { icon: Wallet, tone: "bg-warning/45 text-warning-foreground" },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6 lg:px-8">
        <div className="glass mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 rounded-full px-4 sm:px-5">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4" aria-hidden="true" />
            </span>
            <span
              translate="no"
              className="font-heading text-lg font-bold tracking-tight text-foreground"
            >
              {BRAND.name}
            </span>
          </Link>
          <nav
            className="flex items-center gap-1.5 sm:gap-2"
            aria-label="Navigasi utama"
          >
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-9 rounded-full px-3"
            >
              <Link href="/login">{NAV_LABELS.signIn}</Link>
            </Button>
            <DemoLoginButton
              label={DEMO_LABELS.loginCtaShort}
              loadingLabel={DEMO_LABELS.loginLoading}
              size="sm"
              showSparkle={false}
              className="h-9 rounded-full px-3.5 text-xs sm:text-sm"
            />
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border/60">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:px-8 lg:py-24">
            <div className="min-w-0 space-y-6">
              <h1 className="font-heading text-[clamp(2.25rem,6vw,4.25rem)] leading-[1.08] font-bold tracking-tight text-balance text-foreground">
                {LANDING_COPY.heroHeadline}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-lg">
                {LANDING_COPY.heroDescription}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
                <DemoLoginButton
                  label={LANDING_COPY.heroPrimaryCta}
                  loadingLabel={DEMO_LABELS.loginLoading}
                  size="lg"
                  showInlineError
                  className="h-11 w-full px-5 text-sm font-semibold sm:w-auto"
                />
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 w-full px-5 text-sm sm:w-auto"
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

            <Card className="relative min-w-0 border border-border/80 bg-card shadow-sm ring-0">
              <CardHeader className="border-b border-border/70 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <FileText
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {LANDING_COPY.previewLabel}
                  </div>
                  <Badge
                    variant="outline"
                    className="border-destructive/30 bg-[var(--luar-lembut)] text-[11px] text-destructive"
                  >
                    {LANDING_COPY.previewBadge}
                  </Badge>
                </div>
                <CardTitle className="text-base leading-snug font-semibold">
                  {LANDING_COPY.previewMessage}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="rounded-[14px] border border-border bg-muted/45 p-3.5">
                  <p className="text-xs font-semibold text-foreground">
                    {LANDING_COPY.previewClauseTitle}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    <span className="stabilo-mark">
                      {LANDING_COPY.previewClauseQuote}
                    </span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0 rounded-[14px] border border-border p-3">
                    <p className="text-xs text-muted-foreground">
                      {LANDING_COPY.previewCostLabel}
                    </p>
                    <p className="mt-1 truncate font-heading text-base font-bold tabular-nums sm:text-lg">
                      {formatRupiah(2_800_000)}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-[14px] border border-border p-3">
                    <p className="text-xs text-muted-foreground">
                      {LANDING_COPY.previewDeadlineLabel}
                    </p>
                    <p className="mt-1 font-heading text-base font-bold sm:text-lg">
                      +3 hari
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-accent/70 px-3.5 py-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-accent-foreground">
                    <ShieldCheck
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                    {LANDING_COPY.previewWaiting}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {LANDING_COPY.previewNoEmail}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section
          id="cara-kerja"
          className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="max-w-2xl space-y-2">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              {LANDING_COPY.stepsTitle}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {LANDING_COPY.stepsDescription}
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LANDING_COPY.steps.map((step, index) => {
              const Icon = STEP_ICONS[index]!;
              return (
                <Card
                  key={step.title}
                  className="border border-border/80 bg-card ring-0"
                >
                  <CardHeader className="space-y-3 pb-2">
                    <span className="flex size-10 items-center justify-center rounded-[14px] bg-accent text-accent-foreground">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <CardTitle className="text-base font-semibold">
                      {step.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <Separator />

        <section
          id="fitur"
          className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="max-w-2xl space-y-2">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              {LANDING_COPY.compareTitle}
            </h2>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {LANDING_COPY.comparisons.map((row) => (
              <Card
                key={row.aspect}
                className="border border-border/80 bg-card ring-0"
              >
                <CardContent className="space-y-3 p-4 sm:p-5">
                  <p className="font-heading text-base font-semibold text-foreground">
                    {row.aspect}
                  </p>
                  <div className="grid gap-2 text-sm leading-relaxed">
                    <div className="flex items-start gap-2 rounded-[12px] bg-muted/65 px-3 py-2 text-muted-foreground">
                      <Minus
                        className="mt-1 size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-medium text-foreground">
                          Tanpa Pacta:
                        </strong>{" "}
                        {row.without}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-[12px] bg-success/10 px-3 py-2 text-foreground">
                      <CheckCircle2
                        className="mt-1 size-3.5 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-semibold text-success">
                          Dengan Pacta:
                        </strong>{" "}
                        {row.withPacta}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <Separator />

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              {LANDING_COPY.valuesTitle}
            </h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {LANDING_COPY.values.map((value, index) => {
              const style = VALUE_STYLES[index]!;
              const Icon = style.icon;
              return (
                <Card
                  key={value.title}
                  className="border border-border/80 bg-card ring-0"
                >
                  <CardHeader className="space-y-3 pb-2">
                    <span
                      className={`flex size-10 items-center justify-center rounded-[14px] ${style.tone}`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <CardTitle className="text-base font-semibold">
                      {value.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0 text-sm leading-relaxed text-muted-foreground">
                    {value.description}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-card/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-primary" aria-hidden="true" />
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
