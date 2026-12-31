"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FolderKanban,
  LayoutDashboard,
  Menu,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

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
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  showPendingBadge?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Proyek & Kontrak", icon: FolderKanban },
  {
    href: "/approvals",
    label: "Persetujuan HITL",
    icon: ShieldCheck,
    showPendingBadge: true,
  },
  { href: "/audit-log", label: "Audit Trail", icon: ScrollText },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

type AppShellProps = {
  children: React.ReactNode;
  /** Jumlah approval berstatus PENDING_APPROVAL untuk badge di menu Persetujuan HITL. */
  pendingApprovalsCount?: number;
};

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
        <span className="font-heading text-lg font-semibold tracking-tight text-foreground">
          Pacta
        </span>
        <span className="text-[11px] text-muted-foreground">
          Kontrak aktif, bayar tepat
        </span>
      </span>
    </Link>
  );
}

function SidebarBody({
  pendingApprovalsCount,
  onNavigate,
}: {
  pendingApprovalsCount: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const safeCount = Math.max(0, Math.trunc(pendingApprovalsCount));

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
        <div className="rounded-lg border border-sidebar-border bg-card/70 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
            Mode Sandbox
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Data sintetis &amp; pembayaran Midtrans Sandbox. Tidak ada uang asli.
          </p>
        </div>

        <div className="flex items-center gap-3 px-1">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            AD
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">Akun Demo</p>
            <p className="truncate text-[11px] text-muted-foreground">demo@pacta.id</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  pendingApprovalsCount = 0,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-background">
      {/* Sidebar desktop (>= 1024px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-sidebar-border lg:bg-sidebar">
        <SidebarBody pendingApprovalsCount={pendingApprovalsCount} />
      </aside>

      {/* Header mobile (< 1024px) */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur supports-backdrop-filter:bg-background/80 lg:hidden">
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
            pendingApprovalsCount={pendingApprovalsCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
