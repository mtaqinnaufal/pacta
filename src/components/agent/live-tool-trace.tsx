"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Cpu,
  Loader2,
  PauseCircle,
  Terminal,
  Wrench,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AuditStepStatus } from "@/lib/schemas/audit";
import type { AgentRunStatus, Json, PlanStep } from "@/types/database";

export interface TraceStepItem {
  step_order: number;
  title: string;
  status: AuditStepStatus;
  detail?: string;
  timestamp?: string;
}

export interface TraceToolCallItem {
  id: string;
  step_order: number;
  tool_name: string;
  status: "SUCCESS" | "FAILED";
  args_json: Json;
  result_json: Json | null;
  duration_ms: number | null;
  error_message?: string | null;
  timestamp?: string;
}

export interface LiveToolTraceProps {
  status: AgentRunStatus | null;
  steps: TraceStepItem[];
  toolCalls: TraceToolCallItem[];
  isStreaming: boolean;
  startedAtMs?: number | null;
  durationMs?: number | null;
  ttftMs?: number | null;
  runId?: string | null;
  className?: string;
}

const TOOL_LABELS_ID: Record<string, string> = {
  query_project_contract_baseline:
    "Membaca baseline kontrak aktif dan daftar pasal verbatim dari PostgreSQL.",
  get_revision_and_change_history:
    "Memeriksa sisa kuota revisi proyek dan riwayat Change Order sebelumnya.",
  calculate_change_order_quote:
    "Menghitung estimasi biaya Rupiah dan pergeseran tenggat secara deterministik.",
  pause_for_human_approval:
    "Menjeda eksekusi ke HITL Approval Gate dan menyiapkan 3 draf nada bahasa.",
};

const DEFAULT_PLAN_STEPS: TraceStepItem[] = [
  {
    step_order: 1,
    title: "Ekstrak butir permintaan dari pesan klien",
    status: "PENDING",
  },
  {
    step_order: 2,
    title: "Kueri baseline kontrak & eksklusi dari database",
    status: "PENDING",
  },
  {
    step_order: 3,
    title: "Periksa sisa kuota revisi proyek",
    status: "PENDING",
  },
  {
    step_order: 4,
    title: "Klasifikasikan setiap butir & kaitkan kutipan pasal verbatim",
    status: "PENDING",
  },
  {
    step_order: 5,
    title: "Hitung estimasi jam, biaya Rupiah, & pergeseran tenggat",
    status: "PENDING",
  },
  {
    step_order: 6,
    title: "Tentukan aksi lanjutan: catat langsung atau jeda ke HITL Approval Gate",
    status: "PENDING",
  },
];

function getRunStatusMeta(status: AgentRunStatus | null): {
  label: string;
  className: string;
  icon: "spinner" | "pause" | "check" | "alert" | "idle";
} {
  switch (status) {
    case "PLANNING":
      return {
        label: "PLANNING",
        className: "border-primary/35 bg-primary/10 text-primary",
        icon: "spinner",
      };
    case "EXECUTING_TOOLS":
      return {
        label: "EXECUTING_TOOLS",
        className: "border-primary/35 bg-primary/10 text-primary",
        icon: "spinner",
      };
    case "PAUSED_FOR_HUMAN":
      return {
        label: "PAUSED_FOR_HUMAN",
        className:
          "border-warning/45 bg-warning/20 text-warning-foreground",
        icon: "pause",
      };
    case "COMPLETED":
      return {
        label: "COMPLETED",
        className: "border-success/35 bg-success/10 text-success",
        icon: "check",
      };
    case "FAILED":
    case "PARTIAL_FAILED":
      return {
        label: status,
        className: "border-destructive/35 bg-destructive/10 text-destructive",
        icon: "alert",
      };
    case "APPROVED_EXECUTING":
      return {
        label: "APPROVED_EXECUTING",
        className: "border-primary/35 bg-primary/10 text-primary",
        icon: "spinner",
      };
    case "REVISED":
      return {
        label: "REVISED",
        className: "border-warning/45 bg-warning/20 text-warning-foreground",
        icon: "alert",
      };
    case "REJECTED":
      return {
        label: "REJECTED",
        className: "border-border bg-muted text-muted-foreground",
        icon: "alert",
      };
    default:
      return {
        label: "IDLE",
        className: "border-border bg-muted text-muted-foreground",
        icon: "idle",
      };
  }
}

function formatDurationCompact(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(1)} dtk`;
}

function formatJsonBlock(value: Json | null | undefined): string {
  if (value === undefined || value === null) return "null";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function StepStatusIcon({ status }: { status: AuditStepStatus }) {
  if (status === "RUNNING") {
    return (
      <Loader2
        className="size-4 shrink-0 animate-spin text-primary"
        aria-hidden="true"
      />
    );
  }
  if (status === "COMPLETED") {
    return (
      <CheckCircle2
        className="size-4 shrink-0 text-success"
        aria-hidden="true"
      />
    );
  }
  if (status === "PAUSED") {
    return (
      <PauseCircle
        className="size-4 shrink-0 text-warning-foreground"
        aria-hidden="true"
      />
    );
  }
  if (status === "FAILED") {
    return (
      <AlertCircle
        className="size-4 shrink-0 text-destructive"
        aria-hidden="true"
      />
    );
  }
  return (
    <Circle
      className="size-4 shrink-0 text-muted-foreground/55"
      aria-hidden="true"
    />
  );
}

function ToolCallCard({
  toolCall,
  isExpanded,
  onToggle,
}: {
  toolCall: TraceToolCallItem;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const isSuccess = toolCall.status === "SUCCESS";
  const summaryId =
    TOOL_LABELS_ID[toolCall.tool_name] ??
    "Menjalankan alat bantu sistem untuk audit kontrak proyek.";
  const panelId = `tool-call-panel-${toolCall.id}`;

  return (
    <div
      data-slot="tool-call-card"
      className={cn(
        "min-w-0 max-w-full overflow-hidden rounded-lg border transition-colors",
        isSuccess
          ? "border-border/80 bg-card"
          : "border-destructive/40 bg-destructive/5",
      )}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full min-w-0 flex-col gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:flex-row sm:items-center sm:gap-2.5 sm:px-3.5"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center sm:gap-2.5">
          <span className="mt-0.5 shrink-0 text-muted-foreground sm:mt-0">
            {isExpanded ? (
              <ChevronDown className="size-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="size-4" aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                #{toolCall.step_order}
              </span>
              <code className="break-words font-mono text-xs font-semibold text-foreground">
                {toolCall.tool_name}
              </code>
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">
              {summaryId}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
          <span
            className={cn(
              "font-mono text-[11px] font-semibold",
              isSuccess ? "text-success" : "text-destructive",
            )}
          >
            {isSuccess ? "SUCCESS" : "FAILED"}
          </span>
          <span className="text-muted-foreground/50" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-muted-foreground">
            <Clock className="size-3 shrink-0" aria-hidden="true" />
            {toolCall.duration_ms !== null && toolCall.duration_ms !== undefined
              ? `${Math.max(0, Math.round(toolCall.duration_ms))} ms`
              : "—"}
          </span>
        </div>
      </button>

      {isExpanded ? (
        <div
          id={panelId}
          className="min-w-0 max-w-full space-y-3 border-t border-border/70 bg-muted/25 px-3 py-3 sm:px-4"
        >
          {toolCall.error_message ? (
            <div className="rounded-md border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <p className="font-semibold">Pesan Galat Tool</p>
              <p className="mt-0.5 break-words">{toolCall.error_message}</p>
            </div>
          ) : null}

          <div className="min-w-0 max-w-full space-y-1">
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Input Argumen (args_json)
            </p>
            <div className="max-w-full overflow-x-auto rounded-md border border-border/70 bg-background/90">
              <pre className="p-2.5 font-mono text-[11px] leading-relaxed text-foreground/90">
                {formatJsonBlock(toolCall.args_json)}
              </pre>
            </div>
          </div>

          <div className="min-w-0 max-w-full space-y-1">
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Hasil Eksekusi (result_json)
            </p>
            <div className="max-h-72 max-w-full overflow-x-auto overflow-y-auto rounded-md border border-border/70 bg-background/90">
              <pre className="p-2.5 font-mono text-[11px] leading-relaxed text-foreground/90">
                {formatJsonBlock(toolCall.result_json)}
              </pre>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Membangun array 6 langkah awal dari `plan_json` atau template bawaan.
 */
export function buildInitialTraceSteps(plan?: PlanStep[] | Json | null): TraceStepItem[] {
  if (!Array.isArray(plan) || plan.length === 0) {
    return DEFAULT_PLAN_STEPS.map((step) => ({ ...step }));
  }

  return plan.map((raw, idx) => {
    const obj =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const stepOrder =
      typeof obj.step_order === "number" ? obj.step_order : idx + 1;
    const title =
      typeof obj.title === "string" && obj.title.trim().length > 0
        ? obj.title
        : DEFAULT_PLAN_STEPS[idx]?.title ?? `Langkah ${stepOrder}`;
    const rawStatus =
      typeof obj.status === "string" ? obj.status.toUpperCase() : "PENDING";
    const status: AuditStepStatus =
      rawStatus === "RUNNING" ||
      rawStatus === "COMPLETED" ||
      rawStatus === "PAUSED" ||
      rawStatus === "FAILED"
        ? rawStatus
        : "PENDING";
    const detail =
      typeof obj.detail === "string" && obj.detail.trim().length > 0
        ? obj.detail
        : undefined;

    return { step_order: stepOrder, title, status, detail };
  });
}

export function LiveToolTrace({
  status,
  steps,
  toolCalls,
  isStreaming,
  startedAtMs = null,
  durationMs = null,
  ttftMs = null,
  runId = null,
  className,
}: LiveToolTraceProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  useEffect(() => {
    if (!isStreaming || startedAtMs === null) {
      return;
    }

    const tick = () => {
      setElapsedMs(Math.max(0, Math.round(performance.now() - startedAtMs)));
    };
    const timer = window.setInterval(tick, 100);
    tick();

    return () => {
      window.clearInterval(timer);
    };
  }, [isStreaming, startedAtMs]);

  const statusMeta = getRunStatusMeta(status);
  const effectiveDurationMs = isStreaming ? elapsedMs : durationMs;
  const displaySteps = steps.length > 0 ? steps : DEFAULT_PLAN_STEPS;
  const completedCount = displaySteps.filter(
    (s) => s.status === "COMPLETED" || s.status === "PAUSED",
  ).length;

  function toggleToolCall(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <Card
      data-slot="live-tool-trace"
      className={cn(
        "min-w-0 max-w-full overflow-hidden border border-border/80 ring-0",
        className,
      )}
    >
      <CardHeader className="border-b border-border/60 pb-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Cpu className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-sm font-semibold sm:text-base">
                Live Agent Execution &amp; Tool-Calling Trace
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Dekomposisi tugas otonom dan jejak pemanggilan alat database/kalkulator
              deterministik.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              data-slot="agent-run-status-badge"
              className={cn(
                "inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold",
                status === "PAUSED_FOR_HUMAN" || status === "REVISED"
                  ? "text-amber-800"
                  : status === "COMPLETED"
                    ? "text-success"
                    : status === "FAILED" || status === "PARTIAL_FAILED"
                      ? "text-destructive"
                      : status === "PLANNING" ||
                          status === "EXECUTING_TOOLS" ||
                          status === "APPROVED_EXECUTING"
                        ? "text-primary"
                        : "text-muted-foreground",
              )}
            >
              {statusMeta.icon === "spinner" ? (
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              ) : statusMeta.icon === "pause" ? (
                <PauseCircle className="size-3" aria-hidden="true" />
              ) : statusMeta.icon === "check" ? (
                <CheckCircle2 className="size-3" aria-hidden="true" />
              ) : statusMeta.icon === "alert" ? (
                <AlertCircle className="size-3" aria-hidden="true" />
              ) : null}
              {statusMeta.label}
            </span>
            <span className="text-muted-foreground/50" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-muted-foreground">
              <Clock className="size-3" aria-hidden="true" />
              {formatDurationCompact(effectiveDurationMs)}
            </span>
          </div>
        </div>

        {(ttftMs !== null && ttftMs !== undefined) || runId ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            {ttftMs !== null && ttftMs !== undefined ? (
              <span className="tabular-nums">
                TTFT: <strong className="font-mono text-foreground">{Math.round(ttftMs)} ms</strong>
              </span>
            ) : null}
            <span className="tabular-nums">
              Progres:{" "}
              <strong className="text-foreground">
                {completedCount}/{displaySteps.length} langkah
              </strong>
            </span>
            <span className="tabular-nums">
              Tool calls:{" "}
              <strong className="text-foreground">{toolCalls.length}</strong>
            </span>
            {runId ? (
              <span className="truncate font-mono text-[10px]">
                Run ID: {runId.slice(0, 8)}
              </span>
            ) : null}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="min-w-0 max-w-full space-y-5 pt-4">
        {/* Timeline 6 langkah dekomposisi tugas */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Dekomposisi Tugas ({displaySteps.length} Langkah)
          </p>
          <ol className="space-y-1.5">
            {displaySteps.map((step) => (
              <li
                key={step.step_order}
                className={cn(
                  "flex min-w-0 items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors",
                  step.status === "RUNNING"
                    ? "border-primary/40 bg-primary/5"
                    : step.status === "PAUSED"
                      ? "border-warning/45 bg-warning/15"
                      : step.status === "FAILED"
                        ? "border-destructive/35 bg-destructive/5"
                        : step.status === "COMPLETED"
                          ? "border-success/25 bg-success/5"
                          : "border-border/60 bg-muted/20",
                )}
              >
                <span className="mt-0.5 shrink-0">
                  <StepStatusIcon status={step.status} />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                      {step.step_order}.
                    </span>
                    <span
                      className={cn(
                        "font-medium leading-snug",
                        step.status === "PENDING"
                          ? "text-muted-foreground"
                          : "text-foreground",
                      )}
                    >
                      {step.title}
                    </span>
                  </div>
                  {step.detail ? (
                    <p className="break-words text-[11px] leading-relaxed text-muted-foreground">
                      {step.detail}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 font-mono text-[10px] font-medium uppercase text-muted-foreground">
                  {step.status}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Kartu Tool Calls Collapsible */}
        <div className="min-w-0 max-w-full space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              <Wrench className="size-3.5" aria-hidden="true" />
              Jejak Pemanggilan Tool ({toolCalls.length})
            </p>
            {toolCalls.length > 0 ? (
              <span className="text-[11px] text-muted-foreground">
                Klik kartu untuk melihat JSON args &amp; result
              </span>
            ) : null}
          </div>

          {toolCalls.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-border bg-muted/20 px-3.5 py-4 text-xs text-muted-foreground">
              {isStreaming ? (
                <>
                  <Loader2
                    className="size-4 shrink-0 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  Menunggu pemanggilan tool pertama dari agen...
                </>
              ) : (
                <>
                  <Terminal className="size-4 shrink-0" aria-hidden="true" />
                  Belum ada pemanggilan tool tercatat pada eksekusi ini.
                </>
              )}
            </div>
          ) : (
            <div className="min-w-0 max-w-full space-y-2">
              {[...toolCalls]
                .sort((a, b) => a.step_order - b.step_order)
                .map((tc) => (
                  <ToolCallCard
                    key={tc.id}
                    toolCall={tc}
                    isExpanded={Boolean(expandedIds[tc.id])}
                    onToggle={() => toggleToolCall(tc.id)}
                  />
                ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
