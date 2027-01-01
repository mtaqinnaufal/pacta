"use client";

import { useEffect, useState } from "react";

import { FloatingAppNav } from "@/components/layout/floating-nav";
import { MobileDock, MobileTopBar } from "@/components/layout/mobile-dock";
import {
  ProjectAuditPicker,
  type NavProjectOption,
} from "@/components/layout/project-audit-picker";

type AppShellProps = {
  children: React.ReactNode;
  /** Jumlah approval berstatus PENDING_APPROVAL untuk badge di menu Perlu disetujui. */
  pendingApprovalsCount?: number;
  /** Status akun demo dari server layout (users_profiles.is_demo_account). */
  isDemoAccount?: boolean;
  userName?: string | null;
  userEmail?: string | null;
  projects?: NavProjectOption[];
};

export function AppShell({
  children,
  pendingApprovalsCount = 0,
  isDemoAccount = false,
  userName = null,
  userEmail = null,
  projects = [],
}: AppShellProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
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
      <FloatingAppNav
        pendingApprovalsCount={livePendingCount}
        isDemoAccount={isDemoAccount}
        userName={userName}
        userEmail={userEmail}
        onOpenCheckPicker={() => setPickerOpen(true)}
      />

      <MobileTopBar isDemoAccount={isDemoAccount} />

      <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 sm:px-6 md:pt-8 md:pb-12 lg:px-8">
        {children}
      </main>

      <MobileDock
        pendingApprovalsCount={livePendingCount}
        isDemoAccount={isDemoAccount}
        userName={userName}
        userEmail={userEmail}
        onOpenCheckPicker={() => setPickerOpen(true)}
      />

      <ProjectAuditPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        initialProjects={projects}
      />
    </div>
  );
}
