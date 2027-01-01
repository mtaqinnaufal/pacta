"use client";

import { Clock, History, Inbox, Mail, MessageSquare, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AGENT_RUN_STATUS_LABELS,
  CLIENT_REQUEST_SOURCE_LABELS,
  humanizeApiError,
} from "@/lib/copy/labels";
import { formatDateTimeWIB, formatRupiah } from "@/lib/format";
import type {
  AuditResultSummary,
  ClientRequestSourceValue,
} from "@/lib/schemas/audit";
import { cn } from "@/lib/utils";
import type {
  AgentRun,
  AgentToolLog,
  ApprovalRequest,
  ClientRequest,
} from "@/types/database";

export interface EnrichedAgentRun extends AgentRun {
  client_request: ClientRequest | null;
  tool_logs: AgentToolLog[];
  approval_requests: ApprovalRequest[];
}

function getSourceIcon(source: ClientRequestSourceValue) {
  switch (source) {
    case "EMAIL":
      return <Mail className="size-3 shrink-0" aria-hidden="true" />;
    case "CLIENT_PORTAL":
      return <Inbox className="size-3 shrink-0" aria-hidden="true" />;
    default:
      return <MessageSquare className="size-3 shrink-0" aria-hidden="true" />;
  }
}

function safeFormatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return formatDateTimeWIB(iso);
  } catch {
    return iso;
  }
}

export function AuditHistoryDrawer({
  open,
  onOpenChange,
  runs,
  selectedRunId,
  loading,
  error,
  disabled,
  parseSummary,
  onSelectRun,
  onRefresh,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  runs: EnrichedAgentRun[];
  selectedRunId: string | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
  parseSummary: (value: unknown) => AuditResultSummary | null;
  onSelectRun: (run: EnrichedAgentRun) => void;
  onRefresh: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col gap-0 bg-card p-0"
      >
        <SheetHeader className="border-b border-border/70 px-5 py-4 text-left">
          <div className="flex items-center justify-between gap-2 pr-8">
            <SheetTitle className="flex items-center gap-2 font-heading text-base font-bold">
              <History className="size-4 text-primary" aria-hidden="true" />
              Riwayat pengecekan ({runs.length})
            </SheetTitle>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading || disabled}
              onClick={onRefresh}
              className="h-7 px-2 text-xs"
            >
              <RefreshCw
                className={cn("size-3.5", loading && "animate-spin")}
                aria-hidden="true"
              />
              Muat ulang
            </Button>
          </div>
          <SheetDescription className="text-xs">
            Pilih riwayat sebelumnya untuk melihat ulang hasil pengecekan dan
            kutipan pasalnya.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-4">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-20 w-full rounded-[14px]" />
              <Skeleton className="h-20 w-full rounded-[14px]" />
            </div>
          ) : error ? (
            <div className="space-y-2 rounded-[14px] border border-destructive/35 bg-[var(--luar-lembut)] p-3.5">
              <p className="text-xs text-destructive">
                {humanizeApiError(error)}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
                className="h-8 bg-card text-xs"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Coba lagi
              </Button>
            </div>
          ) : runs.length === 0 ? (
            <p className="rounded-[14px] border border-dashed border-border bg-muted/25 px-4 py-8 text-center text-xs text-muted-foreground">
              Belum ada riwayat pengecekan untuk proyek ini.
            </p>
          ) : (
            runs.map((run) => {
              const isSelected = run.id === selectedRunId;
              const parsed = parseSummary(run.result_summary_json);
              const totalIdr = parsed?.quote?.total_amount_idr ?? 0;
              const runSource = run.client_request?.source ?? "WHATSAPP";

              return (
                <button
                  key={run.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelectRun(run);
                    onOpenChange(false);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-2 rounded-[14px] border p-3.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                    isSelected
                      ? "border-primary/50 bg-accent/55"
                      : "border-border/75 bg-card hover:bg-muted/35",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-[11px] font-semibold",
                        run.status === "PAUSED_FOR_HUMAN"
                          ? "text-amber-800"
                          : run.status === "COMPLETED"
                            ? "text-success"
                            : run.status === "FAILED"
                              ? "text-destructive"
                              : "text-primary",
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          run.status === "PAUSED_FOR_HUMAN"
                            ? "bg-amber-600"
                            : run.status === "COMPLETED"
                              ? "bg-success"
                              : run.status === "FAILED"
                                ? "bg-destructive"
                                : "bg-primary",
                        )}
                        aria-hidden="true"
                      />
                      {AGENT_RUN_STATUS_LABELS[run.status]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      {getSourceIcon(runSource)}
                      {CLIENT_REQUEST_SOURCE_LABELS[runSource]}
                    </span>
                  </div>

                  <p className="line-clamp-2 break-words text-xs leading-relaxed text-foreground">
                    {run.client_request?.raw_message ??
                      parsed?.summary ??
                      "Pengecekan permintaan klien"}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="size-3" aria-hidden="true" />
                      {safeFormatDateTime(run.created_at)}
                    </span>
                    {totalIdr > 0 ? (
                      <span className="font-heading text-xs font-bold tabular-nums text-primary">
                        {formatRupiah(totalIdr)}
                      </span>
                    ) : parsed?.items.length ? (
                      <span className="font-medium text-success">
                        {parsed.items.length} termasuk kontrak
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
