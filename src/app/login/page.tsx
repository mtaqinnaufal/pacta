import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";

import { LoginPanel } from "@/components/auth/login-panel";
import { Button } from "@/components/ui/button";
import { BRAND, NAV_LABELS, PAGE_METADATA } from "@/lib/copy/labels";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.login.title,
  description: PAGE_METADATA.login.description,
};

function safeRedirect(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const params = await searchParams;
  const redirectTo = safeRedirect(params.redirect);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <Scale className="size-4.5" aria-hidden="true" />
          </span>
          <span
            translate="no"
            className="font-heading text-lg font-bold tracking-tight"
          >
            {BRAND.name}
          </span>
        </Link>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
        >
          <Link href="/">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{NAV_LABELS.backHome}</span>
            <span className="sm:hidden">Beranda</span>
          </Link>
        </Button>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:py-12 lg:items-center">
        <LoginPanel redirectTo={redirectTo} />
      </main>

      <footer className="border-t border-border/60 bg-card/60 px-4 py-4 text-center text-xs text-muted-foreground">
        {BRAND.sandboxFooter}
      </footer>
    </div>
  );
}
