"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { DemoBanner } from "@/components/layout/demo-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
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

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  showPendingBadge?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: NAV_LABELS.dashboard, icon: LayoutDashboard },
  { href: "/projects", label: NAV_LABELS.projects, icon: FolderKanban },
  {
    href: "/approvals",
    label: NAV_LABELS.approvals,
    icon: ShieldCheck,
    showPendingBadge: true,
  },
  { href: "/audit-log", label: NAV_LABELS.auditLog, icon: ScrollText },
  { href: "/settings", label: NAV_LABELS.settings, icon: Settings },
];

type AppShellProps = {
  children: React.ReactNode;
  /** Jumlah approval berstatus PENDING_APPROVAL untuk badge di menu Persetujuan HITL. */
  pendingApprovalsCount?: number;
  /** Status akun demo dari server layout (users_profiles.is_demo_account). */
  isDemoAccount?: boolean;
  userName?: string | null;
  userEmail?: string | null;
};

function getInitials(name: string | null | undefined, email: string | null | undefined): string {
  const source = (name?.trim() || email?.trim() || "Pacta").replace(/[^\p{L}\p{N}\s]/gu, " ");
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function BrandMark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/dashboard"
      onClick={onNavigate}
      className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Scale className="size-5" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span
          translate="no"
          className="font-heading text-lg font-bold tracking-tight text-foreground"
        >
          {BRAND.name}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {BRAND.shortTagline}
        </span>
      </span>
    </Link>
  );
}

function SidebarBody({
  pendingApprovalsCount,
  isDemoAccount,
  userName,
  userEmail,
  onNavigate,
}: {
  pendingApprovalsCount: number;
  isDemoAccount: boolean;
  userName: string | null;
  userEmail: string | null;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const safeCount = Math.max(0, Math.trunc(pendingApprovalsCount));

  const displayName =
    userName?.trim() || (isDemoAccount ? "Akun coba" : "Pengguna Pacta");
  const displayEmail =
    userEmail?.trim() || (isDemoAccount ? DEMO_LABELS.badge : "—");

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Tetap arahkan ke halaman login meskipun pembersihan sesi gagal.
    } finally {
      onNavigate?.();
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <BrandMark onNavigate={onNavigate} />
      </div>

      <Separator />

      <ScrollArea className="min-h-0 flex-1">
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    isActive
                      ? "text-sidebar-primary"
                      : "text-muted-foreground group-hover:text-sidebar-foreground",
                  )}
                  aria-hidden="true"
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.showPendingBadge && safeCount > 0 ? (
                  <Badge
                    data-slot="pending-approvals-badge"
                    aria-label={`${safeCount} persetujuan menunggu`}
                    className="h-5 min-w-5 justify-center rounded-full bg-primary px-1.5 text-[11px] tabular-nums text-primary-foreground"
                  >
                    {safeCount > 99 ? "99+" : safeCount}
                  </Badge>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <Separator />

      <div className="shrink-0 space-y-3 p-4">
        {isDemoAccount ? (
          <div className="rounded-[14px] border border-sidebar-border bg-card/85 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
              {DEMO_LABELS.badge}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              {DEMO_LABELS.badgeDescription}
            </p>
          </div>
        ) : null}

        <div className="flex items-center gap-2.5 px-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            {getInitials(userName, userEmail)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {displayEmail}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Keluar dari akun"
            title="Keluar"
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  pendingApprovalsCount = 0,
  isDemoAccount = false,
  userName = null,
  userEmail = null,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [livePendingCount, setLivePendingCount] = useState(
    pendingApprovalsCount,
  );
  const [syncedPropCount, setSyncedPropCount] = useState(pendingApprovalsCount);

  if (pendingApprovalsCount !== syncedPropCount) {
    setSyncedPropCount(pendingApprovalsCount);
    setLivePendingCount(pendingApprovalsCount);
  }

  useEffect(() => {
    function handleApprovalsUpdated(event: Event) {
      const customEvent = event as CustomEvent<{
        delta?: number;
        count?: number;
      }>;
      if (typeof customEvent.detail?.count === "number") {
        setLivePendingCount(Math.max(0, customEvent.detail.count));
      } else if (typeof customEvent.detail?.delta === "number") {
        const delta = customEvent.detail.delta;
        setLivePendingCount((prev) => Math.max(0, prev + delta));
      }
    }

    window.addEventListener("pacta:approvals-updated", handleApprovalsUpdated);
    return () => {
      window.removeEventListener(
        "pacta:approvals-updated",
        handleApprovalsUpdated,
      );
    };
  }, []);

  return (
    <div className="min-h-dvh">
      {/* Sidebar desktop (>= 1024px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-sidebar-border lg:bg-sidebar lg:backdrop-blur-md">
        <SidebarBody
          pendingApprovalsCount={livePendingCount}
          isDemoAccount={isDemoAccount}
          userName={userName}
          userEmail={userEmail}
        />
      </aside>

      {/* Header mobile (< 1024px) */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border/70 bg-card/80 px-3 backdrop-blur-md lg:hidden">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Buka menu navigasi"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
        <BrandMark />
      </header>

      {/* Drawer mobile */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 max-w-[85vw] gap-0 bg-sidebar p-0 sm:max-w-xs"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Navigasi Pacta</SheetTitle>
            <SheetDescription>Menu navigasi utama aplikasi Pacta.</SheetDescription>
          </SheetHeader>
          <SidebarBody
            pendingApprovalsCount={livePendingCount}
            isDemoAccount={isDemoAccount}
            userName={userName}
            userEmail={userEmail}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {isDemoAccount ? (
            <div className="mb-5">
              <DemoBanner />
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
