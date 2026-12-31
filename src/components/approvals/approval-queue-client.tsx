"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  FolderKanban,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { ApprovalCard } from "@/components/approvals/approval-card";
import type {
  ApprovalActionFilterValue,
  ApprovalCounts,
  ApprovalListItem,
  ApprovalStatusTabValue,
} from "@/components/approvals/approval-meta";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export interface ApprovalQueueClientProps {
  initialApprovals: ApprovalListItem[];
  initialCounts: ApprovalCounts;
  initialStatusFilter: ApprovalStatusTabValue;
  initialActionFilter: ApprovalActionFilterValue;
}

const STATUS_TABS: ReadonlyArray<{
  value: ApprovalStatusTabValue;
  label: string;
  shortLabel: string;
  countKey: keyof ApprovalCounts;
}> = [
  {
    value: "PENDING_APPROVAL",
    label: "Menunggu Persetujuan",
    shortLabel: "Menunggu",
    countKey: "pending_approval",
  },
  {
    value: "APPROVED",
    label: "Disetujui",
    shortLabel: "Disetujui",
    countKey: "approved",
  },
  {
    value: "REVISED",
    label: "Direvisi",
    shortLabel: "Direvisi",
    countKey: "revised",
  },
  {
    value: "REJECTED",
    label: "Dibatalkan",
    shortLabel: "Dibatalkan",
    countKey: "rejected",
  },
  {
    value: "ALL",
    label: "Semua",
    shortLabel: "Semua",
    countKey: "total",
  },
];

const ACTION_FILTERS: ReadonlyArray<{
  value: ApprovalActionFilterValue;
  label: string;
  icon: typeof ShieldCheck;
}> = [
  { value: "ALL", label: "Semua Aksi", icon: ShieldCheck },
  { value: "CHANGE_ORDER", label: "Change Order", icon: Receipt },
  { value: "OVERDUE_REMINDER", label: "Pengingat Overdue", icon: Clock },
];

function getEmptyCopy(
  statusFilter: ApprovalStatusTabValue,
  actionFilter: ApprovalActionFilterValue,
): { title: string; description: string } {
  if (actionFilter === "CHANGE_ORDER" && statusFilter === "PENDING_APPROVAL") {
    return {
      title: "Belum ada Change Order menunggu persetujuan",
      description:
        "Saat agen audit mendeteksi permintaan di luar ruang lingkup, usulan Change Order lengkap dengan kutipan pasal akan berhenti di sini untuk Anda tinjau.",
    };
  }
  if (
    actionFilter === "OVERDUE_REMINDER" &&
    statusFilter === "PENDING_APPROVAL"
  ) {
    return {
      title: "Belum ada pengingat overdue menunggu persetujuan",
      description:
        "Invoice yang melewati jatuh tempo akan disiapkan sebagai draf pengingat berjenjang (H+1, H+7, H+14) sebelum menunggu konfirmasi Anda.",
    };
  }
  if (statusFilter === "PENDING_APPROVAL") {
    return {
      title: "Tidak ada persetujuan yang tertunda",
      description:
        "Seluruh usulan agen sudah diputuskan. Jalankan audit permintaan klien dari halaman proyek untuk membuat tinjauan HITL baru.",
    };
  }
  if (statusFilter === "APPROVED") {
    return {
      title: "Belum ada persetujuan yang disetujui",
      description:
        "Usulan yang Anda setujui melalui tombol Approve & Execute akan tercatat beserta riwayat eksekusi F4 di tab ini.",
    };
  }
  if (statusFilter === "REVISED") {
    return {
      title: "Belum ada usulan yang diminta revisi",
      description:
        "Saat Anda menggunakan Minta Agen Revisi dengan umpan balik, versi lama akan diarsipkan sebagai Direvisi di sini.",
    };
  }
  if (statusFilter === "REJECTED") {
    return {
      title: "Belum ada usulan yang dibatalkan",
      description:
        "Usulan yang dibatalkan permanen (Dismiss) tidak mengeksekusi dokumen maupun email dan tercatat rapi di tab ini.",
    };
  }
  return {
    title: "Antrean persetujuan HITL masih kosong",
    description:
      "Usulan Change Order dan pengingat overdue yang dibuat agen akan muncul di sini dengan status PAUSED_FOR_HUMAN.",
  };
}

export function ApprovalQueueClient({
  initialApprovals,
  initialCounts,
  initialStatusFilter,
  initialActionFilter,
}: ApprovalQueueClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [refreshedData, setRefreshedData] = useState<{
    baseApprovals: ApprovalListItem[];
    approvals: ApprovalListItem[];
    counts: ApprovalCounts;
  } | null>(null);
  const [statusFilter, setStatusFilter] =
    useState<ApprovalStatusTabValue>(initialStatusFilter);
  const [actionFilter, setActionFilter] =
    useState<ApprovalActionFilterValue>(initialActionFilter);
  const [prevInitialStatus, setPrevInitialStatus] =
    useState<ApprovalStatusTabValue>(initialStatusFilter);
  const [prevInitialAction, setPrevInitialAction] =
    useState<ApprovalActionFilterValue>(initialActionFilter);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const hasMountedRef = useRef(false);
  const baseApprovalsRef = useRef(initialApprovals);

  if (prevInitialStatus !== initialStatusFilter) {
    setPrevInitialStatus(initialStatusFilter);
    setStatusFilter(initialStatusFilter);
  }
  if (prevInitialAction !== initialActionFilter) {
    setPrevInitialAction(initialActionFilter);
    setActionFilter(initialActionFilter);
  }

  // Utamakan server props terbaru saat referensi initialApprovals berubah
  // (mis. setelah router.refresh() atau navigasi baru); selain itu pakai hasil
  // penyegaran API terbaru.
  const approvals =
    refreshedData && refreshedData.baseApprovals === initialApprovals
      ? refreshedData.approvals
      : initialApprovals;
  const counts =
    refreshedData && refreshedData.baseApprovals === initialApprovals
      ? refreshedData.counts
      : initialCounts;

  useEffect(() => {
    baseApprovalsRef.current = initialApprovals;
  }, [initialApprovals]);

  // Next.js 16 <Activity> mempertahankan komponen mounted saat disembunyikan dan
  // menjalankan ulang effect ketika halaman kembali terlihat (mis. via Link kembali
  // ke /approvals). Segarkan data secara senyap tanpa toast.
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function silentRefresh() {
      try {
        const response = await fetch("/api/approvals", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as {
          approvals?: ApprovalListItem[];
          counts?: ApprovalCounts;
        };
        if (cancelled) return;
        if (Array.isArray(data.approvals) && data.counts) {
          setRefreshedData({
            baseApprovals: baseApprovalsRef.current,
            approvals: data.approvals,
            counts: data.counts,
          });
        }
        router.refresh();
      } catch {
        // Abaikan error abort / jaringan sementara saat sinkronisasi latar belakang.
      }
    }

    void silentRefresh();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [router]);

  const syncUrl = useCallback(
    (
      nextStatus: ApprovalStatusTabValue,
      nextAction: ApprovalActionFilterValue,
    ) => {
      const params = new URLSearchParams();
      params.set("status", nextStatus);
      if (nextAction !== "ALL") {
        params.set("action_type", nextAction);
      }
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router],
  );

  const handleStatusChange = useCallback(
    (nextValue: string) => {
      const nextStatus = nextValue as ApprovalStatusTabValue;
      setStatusFilter(nextStatus);
      syncUrl(nextStatus, actionFilter);
    },
    [actionFilter, syncUrl],
  );

  const handleActionChange = useCallback(
    (nextAction: ApprovalActionFilterValue) => {
      setActionFilter(nextAction);
      syncUrl(statusFilter, nextAction);
    },
    [statusFilter, syncUrl],
  );

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/approvals", { cache: "no-store" });
      const data = (await response.json()) as {
        approvals?: ApprovalListItem[];
        counts?: ApprovalCounts;
        error?: string;
      };

      if (!response.ok || !Array.isArray(data.approvals) || !data.counts) {
        throw new Error(data.error ?? "Gagal menyegarkan antrean persetujuan.");
      }

      setRefreshedData({
        baseApprovals: baseApprovalsRef.current,
        approvals: data.approvals,
        counts: data.counts,
      });
      router.refresh();
      toast.success("Antrean persetujuan diperbarui.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal memuat ulang daftar persetujuan.",
      );
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, router]);

  const filteredApprovals = useMemo(() => {
    return approvals.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }
      if (actionFilter !== "ALL" && item.action_type !== actionFilter) {
        return false;
      }
      return true;
    });
  }, [actionFilter, approvals, statusFilter]);

  const emptyCopy = getEmptyCopy(statusFilter, actionFilter);
  const hasPending = counts.pending_approval > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Human-in-the-Loop"
        title="Persetujuan HITL"
        description="Tidak ada Change Order, tautan pembayaran, atau email yang dikirim tanpa persetujuan eksplisit Anda."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              data-slot="queue-pending-summary"
              className={cn(
                "h-8 gap-1.5 rounded-full px-3 text-xs tabular-nums",
                hasPending
                  ? "border-warning/45 bg-warning/20 text-warning-foreground"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  hasPending ? "bg-warning-foreground" : "bg-success",
                )}
                aria-hidden="true"
              />
              {counts.pending_approval} menunggu
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="gap-1.5"
            >
              {isRefreshing ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
              )}
              Segarkan
            </Button>
          </div>
        }
      />

      <div className="space-y-4">
        {/* Filter Status (Tabs responsif) */}
        <Tabs
          value={statusFilter}
          onValueChange={handleStatusChange}
          className="gap-4"
        >
          <TabsList className="w-full justify-start group-data-horizontal/tabs:h-auto flex-wrap gap-1 p-1 sm:w-fit">
            {STATUS_TABS.map((tab) => {
              const count = counts[tab.countKey];
              const isActive = statusFilter === tab.value;
              return (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  data-slot={`status-tab-${tab.value}`}
                  className="h-auto flex-none gap-1.5 px-2.5 py-1.5 text-xs sm:px-3"
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span
                    className={cn(
                      "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                      isActive
                        ? tab.value === "PENDING_APPROVAL" && count > 0
                          ? "bg-warning/25 text-warning-foreground"
                          : "bg-primary/12 text-primary"
                        : "bg-muted-foreground/15 text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {/* Filter Jenis Aksi */}
        <div
          role="group"
          aria-label="Filter jenis aksi"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="mr-1 text-xs font-medium text-muted-foreground">
            Jenis Aksi:
          </span>
          {ACTION_FILTERS.map((filter) => {
            const Icon = filter.icon;
            const isSelected = actionFilter === filter.value;
            return (
              <Button
                key={filter.value}
                type="button"
                size="sm"
                variant={isSelected ? "default" : "outline"}
                aria-pressed={isSelected}
                data-slot={`action-filter-${filter.value}`}
                onClick={() => handleActionChange(filter.value)}
                className={cn(
                  "h-8 gap-1.5 rounded-full px-3 text-xs",
                  !isSelected && "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {filter.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Daftar kartu persetujuan / Empty State */}
      {filteredApprovals.length > 0 ? (
        <div className="space-y-3" data-slot="approval-list">
          {filteredApprovals.map((approval) => (
            <ApprovalCard key={approval.id} approval={approval} />
          ))}
        </div>
      ) : (
        <Card className="border border-border/80 ring-0">
          <CardContent className="p-6 sm:p-10">
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-success/12 text-success">
                <FolderKanban className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <p className="font-heading text-sm font-semibold text-foreground sm:text-base">
                  {emptyCopy.title}
                </p>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                  {emptyCopy.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {actionFilter !== "ALL" || statusFilter !== "ALL" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setStatusFilter("ALL");
                      setActionFilter("ALL");
                      syncUrl("ALL", "ALL");
                    }}
                  >
                    Tampilkan Semua
                  </Button>
                ) : null}
                <Button asChild size="sm" className="gap-1.5">
                  <Link href="/projects">
                    Buka Proyek &amp; Kontrak
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
