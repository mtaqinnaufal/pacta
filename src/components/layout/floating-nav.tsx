"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import {
  ChevronDown,
  FlaskConical,
  LogOut,
  RotateCcw,
  Scale,
  SearchCheck,
  Settings,
} from "lucide-react";

import { DemoLoginButton } from "@/components/landing/demo-login-button";
import { ResetDemoDialog } from "@/components/layout/demo-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BRAND, DEMO_LABELS, NAV_LABELS } from "@/lib/copy/labels";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export type AppNavItem = {
  href: string;
  label: string;
  showPendingBadge?: boolean;
};

const APP_NAV_ITEMS: AppNavItem[] = [
  { href: "/dashboard", label: NAV_LABELS.dashboard },
  { href: "/projects", label: NAV_LABELS.projects },
  {
    href: "/approvals",
    label: NAV_LABELS.approvals,
    showPendingBadge: true,
  },
  { href: "/audit-log", label: NAV_LABELS.auditLog },
];

function getInitials(
  name: string | null | undefined,
  email: string | null | undefined,
): string {
  const source = (name?.trim() || email?.trim() || "Pacta").replace(
    /[^\p{L}\p{N}\s]/gu,
    " ",
  );
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Navbar pil kaca melayang untuk Landing page (/).
 * Mengecil lembut dan menebalkan blur saat halaman digulir turun.
 */
export function FloatingLandingNav() {
  const { scrollY } = useScroll();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [scrolled, setScrolled] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const next = latest > 24;
    if (next !== scrolled) setScrolled(next);
  });

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6 lg:px-8">
      <div
        className={cn(
          "mx-auto flex h-14 w-full items-center justify-between gap-2 rounded-full transition-[max-width,background-color,box-shadow,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          !prefersReducedMotion && scrolled
            ? "glass-scrolled max-w-4xl px-3.5 sm:px-4"
            : "glass max-w-6xl px-4 sm:px-5",
        )}
      >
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
          className="flex items-center gap-1 sm:gap-2"
          aria-label="Navigasi utama"
        >
          <Link
            href="#cara-kerja"
            className="hidden rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:inline-flex"
          >
            {NAV_LABELS.howItWorks}
          </Link>
          <Link
            href="#fitur"
            className="hidden rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:inline-flex"
          >
            {NAV_LABELS.features}
          </Link>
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
  );
}

/**
 * Navbar pil kaca melayang untuk desktop (>= 768px) di dalam aplikasi.
 */
export function FloatingAppNav({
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

  const [avatarOpen, setAvatarOpen] = useState(false);
  const [demoPopoverOpen, setDemoPopoverOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [badgeBounceKey, setBadgeBounceKey] = useState(0);

  const safeCount = Math.max(0, Math.trunc(pendingApprovalsCount));
  const [prevCount, setPrevCount] = useState(safeCount);
  const [prevPathname, setPrevPathname] = useState(pathname);

  const avatarContainerRef = useRef<HTMLDivElement | null>(null);
  const demoContainerRef = useRef<HTMLDivElement | null>(null);

  if (safeCount !== prevCount) {
    if (safeCount > prevCount) {
      setBadgeBounceKey((k) => k + 1);
    }
    setPrevCount(safeCount);
  }

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setAvatarOpen(false);
    setDemoPopoverOpen(false);
  }

  // Tutup popover saat komponen disembunyikan oleh <Activity>.
  useLayoutEffect(() => {
    return () => {
      setAvatarOpen(false);
      setDemoPopoverOpen(false);
    };
  }, []);

  useEffect(() => {
    if (!avatarOpen && !demoPopoverOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (
        avatarOpen &&
        avatarContainerRef.current &&
        !avatarContainerRef.current.contains(target)
      ) {
        setAvatarOpen(false);
      }
      if (
        demoPopoverOpen &&
        demoContainerRef.current &&
        !demoContainerRef.current.contains(target)
      ) {
        setDemoPopoverOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAvatarOpen(false);
        setDemoPopoverOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [avatarOpen, demoPopoverOpen]);

  const displayName =
    userName?.trim() || (isDemoAccount ? "Akun coba" : "Pengguna Pacta");
  const displayEmail =
    userEmail?.trim() || (isDemoAccount ? DEMO_LABELS.badge : "—");

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setAvatarOpen(false);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Tetap arahkan ke halaman masuk.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 hidden px-4 pt-4 md:block sm:px-6 lg:px-8">
        <div className="glass-scrolled mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 rounded-full px-3.5 lg:px-4">
          {/* Logo */}
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2 rounded-full pr-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4" aria-hidden="true" />
            </span>
            <span
              translate="no"
              className="font-heading text-base font-bold tracking-tight text-foreground lg:text-lg"
            >
              {BRAND.name}
            </span>
          </Link>

          {/* Tautan navigasi dengan pil aktif meluncur */}
          <nav
            aria-label="Navigasi utama"
            className="flex items-center gap-0.5 lg:gap-1"
          >
            {APP_NAV_ITEMS.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:px-3.5 lg:text-sm",
                    isActive
                      ? "text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId={
                        prefersReducedMotion ? undefined : "desktop-nav-pill"
                      }
                      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                      className="absolute inset-0 -z-10 rounded-full bg-accent shadow-xs"
                    />
                  ) : null}
                  <span className="whitespace-nowrap">{item.label}</span>
                  {item.showPendingBadge && safeCount > 0 ? (
                    <motion.span
                      key={badgeBounceKey}
                      initial={
                        prefersReducedMotion || badgeBounceKey === 0
                          ? false
                          : { scale: 1.25 }
                      }
                      animate={{ scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 320,
                        damping: 18,
                      }}
                    >
                      <Badge
                        data-slot="pending-approvals-badge"
                        aria-label={`${safeCount} usulan menunggu persetujuan`}
                        className="h-5 min-w-5 justify-center rounded-full bg-primary px-1.5 text-[11px] tabular-nums text-primary-foreground"
                      >
                        {safeCount > 99 ? "99+" : safeCount}
                      </Badge>
                    </motion.span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* Aksi kanan: chip Mode coba + Cek permintaan + Avatar */}
          <div className="flex shrink-0 items-center gap-2">
            {isDemoAccount ? (
              <div ref={demoContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAvatarOpen(false);
                    setDemoPopoverOpen((prev) => !prev);
                  }}
                  aria-expanded={demoPopoverOpen}
                  aria-haspopup="dialog"
                  aria-label={DEMO_LABELS.badge}
                  title={DEMO_LABELS.badge}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-warning/70 bg-warning/45 px-2.5 text-xs font-semibold text-warning-foreground transition-colors outline-none hover:bg-warning/65 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{DEMO_LABELS.badge}</span>
                  <ChevronDown className="size-3 opacity-80" aria-hidden="true" />
                </button>

                {demoPopoverOpen ? (
                  <div
                    role="dialog"
                    aria-label="Info mode coba"
                    className="glass absolute right-0 mt-2 w-72 origin-top-right rounded-[18px] p-4 shadow-xl"
                  >
                    <p className="text-xs font-semibold text-foreground">
                      {DEMO_LABELS.bannerTitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {DEMO_LABELS.badgeDescription}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDemoPopoverOpen(false);
                        setResetDialogOpen(true);
                      }}
                      className="mt-3 h-8 w-full bg-card text-xs"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      {DEMO_LABELS.resetButton}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <Button
              type="button"
              size="sm"
              onClick={onOpenCheckPicker}
              className="h-9 rounded-full px-3 text-xs font-semibold lg:px-3.5 lg:text-sm"
            >
              <SearchCheck className="size-4" aria-hidden="true" />
              <span className="lg:hidden">{NAV_LABELS.checkShort}</span>
              <span className="hidden lg:inline">{NAV_LABELS.checkRequest}</span>
            </Button>

            {/* Menu Avatar */}
            <div ref={avatarContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setDemoPopoverOpen(false);
                  setAvatarOpen((prev) => !prev);
                }}
                aria-expanded={avatarOpen}
                aria-haspopup="menu"
                aria-label="Menu akun"
                className="flex size-9 items-center justify-center rounded-full border border-border/80 bg-accent text-xs font-bold text-accent-foreground transition-colors outline-none hover:bg-primary/15 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {getInitials(userName, userEmail)}
              </button>

              {avatarOpen ? (
                <div
                  role="menu"
                  aria-label="Menu pengguna"
                  className="glass absolute right-0 mt-2 w-60 origin-top-right rounded-[18px] p-2 shadow-xl"
                >
                  <div className="border-b border-border/60 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {displayName}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {displayEmail}
                    </p>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setAvatarOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <Settings className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      {NAV_LABELS.settings}
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      disabled={signingOut}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-xs font-medium text-destructive transition-colors hover:bg-[var(--luar-lembut)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <LogOut className="size-3.5" aria-hidden="true" />
                      {signingOut ? "Keluar…" : NAV_LABELS.signOut}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <ResetDemoDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
      />
    </>
  );
}
