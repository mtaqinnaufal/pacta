"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  FlaskConical,
  FolderKanban,
  Home,
  LogOut,
  MoreHorizontal,
  RotateCcw,
  Scale,
  ScrollText,
  SearchCheck,
  Settings,
  ShieldCheck,
} from "lucide-react";

import { ResetDemoDialog } from "@/components/layout/demo-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { BRAND, DEMO_LABELS, NAV_LABELS } from "@/lib/copy/labels";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * Header ringkas di atas layar HP (< 768px) agar identitas Pacta
 * dan indikator mode uji coba tetap terlihat tanpa sidebar/drawer.
 */
export function MobileTopBar({ isDemoAccount }: { isDemoAccount: boolean }) {
  const [resetOpen, setResetOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-4 pt-3 md:hidden">
        <div className="glass flex h-12 w-full items-center justify-between gap-2 rounded-full px-3.5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-3.5" aria-hidden="true" />
            </span>
            <span
              translate="no"
              className="font-heading text-base font-bold tracking-tight text-foreground"
            >
              {BRAND.name}
            </span>
          </Link>

          {isDemoAccount ? (
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-warning/70 bg-warning/45 px-2.5 text-[11px] font-semibold text-warning-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <FlaskConical className="size-3 shrink-0" aria-hidden="true" />
              <span>{DEMO_LABELS.badge}</span>
            </button>
          ) : null}
        </div>
      </header>

      <ResetDemoDialog open={resetOpen} onOpenChange={setResetOpen} />
    </>
  );
}

/**
 * Dock kaca melayang di bagian bawah layar HP (< 768px):
 * Beranda, Proyek, Cek (tombol bulat besar), Disetujui, Lainnya.
 * Target sentuh minimal 44 px dan menghormati env(safe-area-inset-bottom).
 */
export function MobileDock({
  pendingApprovalsCount,
  isDemoAccount,
  userName,
  userEmail,
  onOpenCheckPicker,
}: {
  pendingApprovalsCount: number;
  isDemoAccount: boolean;
  userName: string | null;
  userEmail: string | null;
  onOpenCheckPicker: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [moreOpen, setMoreOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  const safeCount = Math.max(0, Math.trunc(pendingApprovalsCount));

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMoreOpen(false);
  }

  useLayoutEffect(() => {
    return () => setMoreOpen(false);
  }, []);

  const isDashboard = pathname === "/dashboard";
  const isProjects =
    pathname === "/projects" || pathname.startsWith("/projects/");
  const isApprovals =
    pathname === "/approvals" || pathname.startsWith("/approvals/");
  const isMoreRoute =
    pathname.startsWith("/audit-log") || pathname.startsWith("/settings");

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setMoreOpen(false);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Tetap arahkan ke /login.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const displayName =
    userName?.trim() || (isDemoAccount ? "Akun coba" : "Pengguna Pacta");
  const displayEmail =
    userEmail?.trim() || (isDemoAccount ? DEMO_LABELS.badge : "—");

  return (
    <>
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden"
      >
        <div className="glass mx-auto grid h-16 max-w-md grid-cols-5 items-center rounded-full px-1.5 shadow-xl">
          {/* 1. Beranda */}
          <DockLink
            href="/dashboard"
            label={NAV_LABELS.dashboard}
            active={isDashboard}
            reducedMotion={prefersReducedMotion}
            icon={<Home className="size-4.5" aria-hidden="true" />}
          />

          {/* 2. Proyek */}
          <DockLink
            href="/projects"
            label={NAV_LABELS.projects}
            active={isProjects}
            reducedMotion={prefersReducedMotion}
            icon={<FolderKanban className="size-4.5" aria-hidden="true" />}
          />

          {/* 3. Cek (tombol bulat besar di tengah) */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenCheckPicker}
              aria-label={NAV_LABELS.checkRequest}
              className="flex size-12 -translate-y-2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-white/80 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none active:scale-95 focus-visible:ring-ring"
            >
              <SearchCheck className="size-5" aria-hidden="true" />
            </button>
          </div>

          {/* 4. Disetujui */}
          <DockLink
            href="/approvals"
            label={NAV_LABELS.approvalsShort}
            active={isApprovals}
            reducedMotion={prefersReducedMotion}
            badgeCount={safeCount}
            icon={<ShieldCheck className="size-4.5" aria-hidden="true" />}
          />

          {/* 5. Lainnya */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={cn(
              "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isMoreRoute
                ? "text-accent-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {isMoreRoute ? (
              <motion.span
                layoutId={prefersReducedMotion ? undefined : "mobile-dock-pill"}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="absolute inset-x-1 inset-y-1.5 -z-10 rounded-full bg-accent"
              />
            ) : null}
            <MoreHorizontal className="size-4.5" aria-hidden="true" />
            <span className="truncate">{NAV_LABELS.more}</span>
          </button>
        </div>
      </nav>

      {/* Sheet menu Lainnya */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-[28px] bg-card px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="pb-2 text-left">
            <SheetTitle className="font-heading text-base font-bold">
              Menu lainnya
            </SheetTitle>
            <SheetDescription className="text-xs">
              {displayName} · {displayEmail}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-2 py-2">
            <Link
              href="/audit-log"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-[14px] border px-4 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/audit-log")
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted/40",
              )}
            >
              <ScrollText className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{NAV_LABELS.auditLog}</span>
            </Link>

            <Link
              href="/settings"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-[14px] border px-4 py-2.5 text-sm font-medium transition-colors",
                pathname.startsWith("/settings")
                  ? "border-primary/40 bg-accent text-accent-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted/40",
              )}
            >
              <Settings className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{NAV_LABELS.settings}</span>
            </Link>

            {isDemoAccount ? (
              <div className="rounded-[14px] border border-warning/70 bg-warning/25 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-warning-foreground">
                      {DEMO_LABELS.bannerTitle}
                    </p>
                    <p className="text-[11px] text-warning-foreground/85">
                      {DEMO_LABELS.badgeDescription}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMoreOpen(false);
                    setResetOpen(true);
                  }}
                  className="mt-2.5 h-9 w-full bg-card text-xs"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  {DEMO_LABELS.resetButton}
                </Button>
              </div>
            ) : null}

            <Button
              type="button"
              variant="destructive"
              onClick={handleSignOut}
              disabled={signingOut}
              className="mt-1 h-11 w-full justify-start gap-3 px-4"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>{signingOut ? "Keluar…" : NAV_LABELS.signOut}</span>
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <ResetDemoDialog open={resetOpen} onOpenChange={setResetOpen} />
    </>
  );
}

function DockLink({
  href,
  label,
  active,
  reducedMotion,
  badgeCount = 0,
  icon,
}: {
  href: string;
  label: string;
  active: boolean;
  reducedMotion: boolean;
  badgeCount?: number;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "text-accent-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          layoutId={reducedMotion ? undefined : "mobile-dock-pill"}
          transition={{ type: "spring", bounce: 0, duration: 0.3 }}
          className="absolute inset-x-1 inset-y-1.5 -z-10 rounded-full bg-accent"
        />
      ) : null}
      <span className="relative">
        {icon}
        {badgeCount > 0 ? (
          <Badge
            data-slot="pending-approvals-badge"
            aria-label={`${badgeCount} menunggu persetujuan`}
            className="absolute -top-1.5 -right-3 h-4 min-w-4 justify-center rounded-full bg-primary px-1 text-[9px] tabular-nums text-primary-foreground"
          >
            {badgeCount > 9 ? "9+" : badgeCount}
          </Badge>
        ) : null}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}
