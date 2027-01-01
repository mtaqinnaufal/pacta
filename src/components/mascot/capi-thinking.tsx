"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  PauseCircle,
  Sparkles,
} from "lucide-react";

import {
  LiveToolTrace,
  type TraceStepItem,
  type TraceToolCallItem,
} from "@/components/agent/live-tool-trace";
import { Capi, type CapiState } from "@/components/mascot/capi";
import { Highlighter } from "@/components/motion/highlighter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AGENT_RUN_STATUS_LABELS,
  AUDIT_COPY,
  CAPI_THINKING_COPY,
  CLAUSE_TYPE_LABELS,
} from "@/lib/copy/labels";
import { cn } from "@/lib/utils";
import type { AgentRunStatus, ContractClause } from "@/types/database";

export type CapiThinkingHighlight = {
  clauseRef: string | null;
  quote: string;
  label?: string;
};

type SseThinkingProps = {
  mode?: "sse";
  status: AgentRunStatus | null;
  steps: TraceStepItem[];
  toolCalls: TraceToolCallItem[];
  isStreaming: boolean;
  startedAtMs?: number | null;
  durationMs?: number | null;
  ttftMs?: number | null;
  runId?: string | null;
  /** Pasal kontrak asli untuk lembar kontrak mini di samping Capi. */
  contractClauses?: ContractClause[];
  /** Kutipan pasal yang cocok dari hasil audit untuk disapu stabilo. */
  matchedHighlights?: CapiThinkingHighlight[];
  /** Pesan kustom untuk gelembung pikiran (override dari antrean SSE). */
  thoughtText?: string | null;
  /** State Capi kustom (override dari antrean SSE). */
  capiStateOverride?: CapiState | null;
  /** True bila hasil audit sudah selesai dan seluruhnya aman termasuk kontrak. */
  allSafeInScope?: boolean;
  className?: string;
};

type IndeterminateThinkingProps = {
  mode: "indeterminate";
  messages: readonly string[];
  capiState: CapiState;
  subtitle?: string;
  className?: string;
};

export type CapiThinkingProps = SseThinkingProps | IndeterminateThinkingProps;

export function getHumanStepTitle(stepOrder: number, fallback: string): string {
  return CAPI_THINKING_COPY.sseSteps[stepOrder] ?? fallback;
}

export function deriveCapiStateForAudit(params: {
  status: AgentRunStatus | null;
  steps: TraceStepItem[];
  toolCalls: TraceToolCallItem[];
  isStreaming: boolean;
  allSafeInScope?: boolean;
}): { state: CapiState; thought: string } {
  const { status, steps, toolCalls, isStreaming, allSafeInScope } = params;

  if (status === "FAILED" || status === "PARTIAL_FAILED") {
    return { state: "confused", thought: CAPI_THINKING_COPY.sseErrorBubble };
  }

  if (status === "PAUSED_FOR_HUMAN") {
    return {
      state: "waiting",
      thought: CAPI_THINKING_COPY.sseApprovalNeededBubble,
    };
  }

  if (!isStreaming && status === "COMPLETED") {
    if (allSafeInScope) {
      return {
        state: "happy",
        thought: CAPI_THINKING_COPY.sseSafeResultBubble,
      };
    }
    return {
      state: "waiting",
      thought: CAPI_THINKING_COPY.sseApprovalNeededBubble,
    };
  }

  const runningStep = steps.find((s) => s.status === "RUNNING");
  if (runningStep) {
    const order = runningStep.step_order;
    const thought =
      CAPI_THINKING_COPY.sseSteps[order] ?? CAPI_THINKING_COPY.sseStartBubble;
    if (order === 3 || order === 5) return { state: "counting", thought };
    if (order === 4) return { state: "searching", thought };
    if (order === 6) return { state: "waiting", thought };
    return { state: "reading", thought };
  }

  const lastTool = toolCalls[toolCalls.length - 1];
  if (lastTool) {
    const toolThought = CAPI_THINKING_COPY.sseToolMessages[lastTool.tool_name];
    if (
      lastTool.tool_name === "get_revision_and_change_history" ||
      lastTool.tool_name === "calculate_change_order_quote"
    ) {
      return {
        state: "counting",
        thought: toolThought ?? CAPI_THINKING_COPY.sseSteps[3]!,
      };
    }
    if (lastTool.tool_name === "pause_for_human_approval") {
      return {
        state: "waiting",
        thought: toolThought ?? CAPI_THINKING_COPY.sseSteps[6]!,
      };
    }
    return {
      state: "reading",
      thought: toolThought ?? CAPI_THINKING_COPY.sseSteps[2]!,
    };
  }

  return { state: "reading", thought: CAPI_THINKING_COPY.sseStartBubble };
}

function AnimatedCheckIcon({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  return (
    <svg
      viewBox="0 0 18 18"
      className="size-4 shrink-0 text-success"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="8" fill="currentColor" fillOpacity="0.14" />
      <motion.path
        d="M5.4 9.3l2.4 2.4 4.8-5.1"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
        }
      />
    </svg>
  );
}

function MiniContractSheet({
  contractClauses,
  matchedHighlights,
  isOpeningContract,
  isSearching,
}: {
  contractClauses: ContractClause[];
  matchedHighlights: CapiThinkingHighlight[];
  isOpeningContract: boolean;
  isSearching: boolean;
}) {
  const hasHighlights = matchedHighlights.length > 0;
  const previewClauses = contractClauses
    .filter((c) => c.clause_type === "EXCLUSION" || c.clause_type === "DELIVERABLE")
    .slice(0, 3);
  const fallbackClauses =
    previewClauses.length > 0 ? previewClauses : contractClauses.slice(0, 3);

  return (
    <div
      data-slot="mini-contract-sheet"
      className="flex h-full flex-col justify-between rounded-[18px] border border-border/80 bg-card p-4"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-[10px] bg-accent text-accent-foreground">
              <FileText className="size-3.5" aria-hidden="true" />
            </span>
            <p className="font-heading text-sm font-semibold text-foreground">
              {CAPI_THINKING_COPY.contractSheetTitle}
            </p>
          </div>
          {hasHighlights ? (
            <Badge
              variant="outline"
              className="border-warning/75 bg-warning/45 text-[11px] text-warning-foreground"
            >
              {CAPI_THINKING_COPY.contractSheetMatched}
            </Badge>
          ) : isSearching ? (
            <Badge
              variant="outline"
              className="border-primary/30 bg-accent text-[11px] text-accent-foreground"
            >
              Menyusuri pasal…
            </Badge>
          ) : null}
        </div>

        {hasHighlights ? (
          <div className="space-y-2.5">
            {matchedHighlights.slice(0, 3).map((item, idx) => (
              <div
                key={`${item.clauseRef ?? "match"}-${idx}`}
                className="space-y-1 rounded-[12px] border border-border/65 bg-muted/25 p-3"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.clauseRef ? (
                    <Badge
                      variant="outline"
                      className="border-primary/25 bg-card text-[10px] font-semibold text-primary"
                    >
                      {item.clauseRef}
                    </Badge>
                  ) : null}
                  {item.label ? (
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {item.label}
                    </span>
                  ) : null}
                </div>
                <Highlighter
                  active
                  block
                  delay={idx * 0.14}
                  className="text-xs leading-relaxed"
                >
                  &ldquo;{item.quote}&rdquo;
                </Highlighter>
              </div>
            ))}
          </div>
        ) : fallbackClauses.length > 0 ? (
          <div className="space-y-2">
            {fallbackClauses.map((clause) => (
              <div
                key={clause.id}
                className={cn(
                  "rounded-[12px] border border-border/60 bg-muted/25 p-2.5 transition-colors",
                  isSearching && "border-primary/30 bg-accent/30",
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="text-[10px]">
                    {CLAUSE_TYPE_LABELS[clause.clause_type]}
                  </Badge>
                  {clause.clause_ref ? (
                    <span className="text-[11px] font-semibold text-primary">
                      {clause.clause_ref}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {clause.verbatim_quote || clause.description || clause.title}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-[12px] border border-dashed border-border bg-muted/25 px-3 py-6 text-center text-xs text-muted-foreground">
            {isOpeningContract
              ? CAPI_THINKING_COPY.contractSheetWaiting
              : CAPI_THINKING_COPY.contractSheetEmpty}
          </p>
        )}
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">
        {contractClauses.length > 0
          ? `${contractClauses.length} pasal terkunci dipakai sebagai patokan.`
          : "Kontrak terkunci menjadi patokan pengecekan."}
      </p>
    </div>
  );
}

function IndeterminateCapiThinking({
  messages,
  capiState,
  subtitle,
  className,
}: IndeterminateThinkingProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % messages.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  const activeMessage = messages[idx % messages.length] ?? messages[0] ?? "";

  return (
    <Card
      data-slot="capi-thinking-indeterminate"
      className={cn("border border-primary/25 bg-card shadow-sm ring-0", className)}
    >
      <CardContent className="flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:text-left">
        <Capi state={capiState} size={96} />
        <div className="min-w-0 flex-1 space-y-1.5" role="status" aria-live="polite">
          <div className="inline-flex items-center gap-2 rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-accent-foreground">
            <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={activeMessage}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22 }}
              >
                {activeMessage}
              </motion.span>
            </AnimatePresence>
          </div>
          {subtitle ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function CapiThinking(props: CapiThinkingProps) {
  if (props.mode === "indeterminate") {
    return <IndeterminateCapiThinking {...props} />;
  }
  return <SseCapiThinking {...props} />;
}

function SseCapiThinking({
  status,
  steps,
  toolCalls,
  isStreaming,
  startedAtMs = null,
  durationMs = null,
  ttftMs = null,
  runId = null,
  contractClauses = [],
  matchedHighlights = [],
  thoughtText = null,
  capiStateOverride = null,
  allSafeInScope = false,
  className,
}: SseThinkingProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [showTechnicalTrace, setShowTechnicalTrace] = useState(false);
  const [slowLevel, setSlowLevel] = useState<0 | 1 | 2>(0);

  // Peringatan sabar lewat 12 detik & 30 detik selama SSE berlangsung.
  useEffect(() => {
    if (!isStreaming) {
      return;
    }
    const t12 = window.setTimeout(() => setSlowLevel(1), 12_000);
    const t30 = window.setTimeout(() => setSlowLevel(2), 30_000);
    return () => {
      window.clearTimeout(t12);
      window.clearTimeout(t30);
      setSlowLevel(0);
    };
  }, [isStreaming]);

  const derived = deriveCapiStateForAudit({
    status,
    steps,
    toolCalls,
    isStreaming,
    allSafeInScope,
  });

  const capiState = capiStateOverride ?? derived.state;
  const activeSlowHint = isStreaming
    ? slowLevel === 2
      ? CAPI_THINKING_COPY.slowWarning30s
      : slowLevel === 1
        ? CAPI_THINKING_COPY.slowWarning12s
        : null
    : null;

  const bubbleText = thoughtText || derived.thought;
  const activeStatusLabel = status
    ? AGENT_RUN_STATUS_LABELS[status]
    : "Bersiap";

  const isSearching =
    isStreaming &&
    steps.some((s) => s.step_order === 4 && s.status === "RUNNING");
  const isOpeningContract =
    isStreaming &&
    steps.some((s) => s.step_order <= 2 && s.status === "RUNNING");

  return (
    <div
      data-slot="capi-thinking"
      className={cn("min-w-0 max-w-full space-y-3", className)}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Kartu utama Capi + gelembung pikiran + langkah ringkas */}
        <Card className="min-w-0 border border-border/80 bg-card shadow-sm ring-0">
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="shrink-0">
                <Capi state={capiState} size={108} />
              </div>

              <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
                {/* Gelembung pikiran */}
                <div
                  role="status"
                  aria-live="polite"
                  className="inline-flex max-w-full flex-col gap-1 rounded-[18px] border border-primary/20 bg-accent/65 px-4 py-2.5 text-left"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles
                      className="size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-semibold text-primary">
                      {activeStatusLabel}
                    </span>
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={bubbleText}
                      initial={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: 0.2 }}
                      className="font-heading text-base font-semibold leading-snug text-foreground"
                    >
                      “{bubbleText}”
                    </motion.p>
                  </AnimatePresence>
                </div>

                {activeSlowHint ? (
                  <p className="text-xs font-medium text-muted-foreground">
                    {activeSlowHint}
                  </p>
                ) : null}

                {/* Daftar 6 langkah ringkas manusiawi */}
                <ol className="space-y-1.5 pt-1 text-left">
                  {steps.map((step) => {
                    const humanTitle = getHumanStepTitle(
                      step.step_order,
                      step.title,
                    );
                    const isDone = step.status === "COMPLETED";
                    const isPaused = step.status === "PAUSED";
                    const isRunning = step.status === "RUNNING";
                    const isFailed = step.status === "FAILED";

                    return (
                      <li
                        key={step.step_order}
                        className={cn(
                          "flex items-center gap-2.5 rounded-[12px] px-2.5 py-1.5 text-xs transition-colors",
                          isRunning
                            ? "bg-accent/65 font-medium text-foreground"
                            : isPaused
                              ? "bg-warning/30 font-medium text-warning-foreground"
                              : isFailed
                                ? "bg-[var(--luar-lembut)] font-medium text-destructive"
                                : isDone
                                  ? "text-foreground"
                                  : "text-muted-foreground/75",
                        )}
                      >
                        {isDone ? (
                          <AnimatedCheckIcon
                            reducedMotion={prefersReducedMotion}
                          />
                        ) : isRunning ? (
                          <Loader2
                            className="size-4 shrink-0 animate-spin text-primary"
                            aria-hidden="true"
                          />
                        ) : isPaused ? (
                          <PauseCircle
                            className="size-4 shrink-0 text-warning-foreground"
                            aria-hidden="true"
                          />
                        ) : isFailed ? (
                          <AlertCircle
                            className="size-4 shrink-0 text-destructive"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className="mx-1 size-2 shrink-0 rounded-full bg-border"
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 flex-1 leading-snug">
                          {humanTitle}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            {/* Tombol disclosure "Lihat detail teknis" */}
            <div className="flex items-center justify-end border-t border-border/60 pt-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={showTechnicalTrace}
                onClick={() => setShowTechnicalTrace((prev) => !prev)}
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                {showTechnicalTrace
                  ? AUDIT_COPY.hideTechnicalDetails
                  : AUDIT_COPY.showTechnicalDetails}
                {showTechnicalTrace ? (
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Lembar kontrak mini di samping Capi */}
        <MiniContractSheet
          contractClauses={contractClauses}
          matchedHighlights={matchedHighlights}
          isOpeningContract={isOpeningContract}
          isSearching={isSearching}
        />
      </div>

      {/* Jejak teknis asli (LiveToolTrace) — tertutup secara bawaan */}
      {showTechnicalTrace ? (
        <LiveToolTrace
          status={status}
          steps={steps}
          toolCalls={toolCalls}
          isStreaming={isStreaming}
          startedAtMs={startedAtMs}
          durationMs={durationMs}
          ttftMs={ttftMs}
          runId={runId}
        />
      ) : null}
    </div>
  );
}
