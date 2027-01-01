"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";

import {
  safeFormatDateTimeWIB,
  type ParsedExecutionStep,
} from "@/components/approvals/approval-meta";
import { Capi } from "@/components/mascot/capi";
import { Stamp } from "@/components/motion/stamp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  APPROVAL_COPY,
  EXECUTION_STEP_STATUS_LABELS,
  humanizeApiError,
} from "@/lib/copy/labels";
import type { ExecutionStepStatus } from "@/types/database";

export interface ApprovalExecutionResultProps {
  decidedAt: string | null;
  portalAccessToken: string;
  steps: ParsedExecutionStep[];
  hasFailed: boolean;
  allPending: boolean;
  isRetrying: boolean;
  onRetryFailedSteps: () => void;
}

function ExecutionStatusBadge({ status }: { status: ExecutionStepStatus }) {
  if (status === "SUCCESS") {
    return (
      <Badge
        variant="outline"
        className="shrink-0 gap-1 border-success/35 bg-success/10 text-[11px] text-success"
      >
        <CheckCircle2 className="size-3" aria-hidden="true" />
        {EXECUTION_STEP_STATUS_LABELS.SUCCESS}
      </Badge>
    );
  }
  if (status === "FAILED") {
    return (
      <Badge
        variant="outline"
        className="shrink-0 gap-1 border-destructive/35 bg-[var(--luar-lembut)] text-[11px] text-destructive"
      >
        <XCircle className="size-3" aria-hidden="true" />
        {EXECUTION_STEP_STATUS_LABELS.FAILED}
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="shrink-0 gap-1 border-warning/70 bg-warning/35 text-[11px] text-warning-foreground"
    >
      <Clock className="size-3" aria-hidden="true" />
      {EXECUTION_STEP_STATUS_LABELS.PENDING}
    </Badge>
  );
}

export function ApprovalExecutionResult({
  decidedAt,
  portalAccessToken,
  steps,
  hasFailed,
  allPending,
  isRetrying,
  onRetryFailedSteps,
}: ApprovalExecutionResultProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const allSucceeded =
    steps.length > 0 && steps.every((s) => s.status === "SUCCESS");

  return (
    <Card
      data-slot="execution-status-card"
      className="overflow-hidden border border-success/35 bg-card shadow-sm ring-0"
    >
      <CardContent className="space-y-5 p-5 sm:p-6">
        {/* Header cap Disetujui + Capi + tombol Lihat seperti klien */}
        <div className="flex flex-col items-center gap-4 border-b border-border/65 pb-5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <Capi state={hasFailed ? "confused" : "stamp"} size={96} />
            <div className="space-y-2">
              <Stamp
                label={hasFailed ? "Sebagian terkirim" : "Disetujui"}
                sublabel={decidedAt ? safeFormatDateTimeWIB(decidedAt) : undefined}
              />
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {hasFailed
                  ? "Ada langkah yang gagal dijalankan. Kamu bisa mencoba kirim ulang hanya untuk langkah yang gagal."
                  : allSucceeded
                    ? "Dokumen, tautan pembayaran uji coba, dan email ke klien sudah siap."
                    : APPROVAL_COPY.executionCardDescription}
              </p>
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:items-end">
            <Button
              asChild
              size="default"
              className="h-11 w-full rounded-full px-5 text-sm font-semibold shadow-sm sm:w-auto"
            >
              <Link
                href={`/portal/${portalAccessToken}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Lihat seperti klien
                <ExternalLink className="size-4" aria-hidden="true" />
              </Link>
            </Button>

            {hasFailed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRetryFailedSteps}
                disabled={isRetrying}
                className="h-9 w-full gap-1.5 rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 sm:w-auto"
              >
                {isRetrying ? (
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                )}
                {APPROVAL_COPY.retryButton}
              </Button>
            ) : null}
          </div>
        </div>

        {allPending ? (
          <div className="flex items-start gap-2 rounded-[14px] border border-border bg-muted/45 p-3 text-xs text-muted-foreground">
            <Info
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              {APPROVAL_COPY.executionPendingNote}
            </p>
          </div>
        ) : null}

        {/* Daftar hasil langkah berurutan */}
        <ul className="space-y-2.5" data-slot="execution-steps-list">
          {steps.map((step, idx) => (
            <motion.li
              key={step.key}
              data-slot={`execution-step-${step.key}`}
              initial={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.28,
                      delay: idx * 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }
              }
              className="rounded-[14px] border border-border/75 bg-muted/20 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground sm:text-sm">
                    {step.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {step.description}
                  </p>
                </div>
                <ExecutionStatusBadge status={step.status} />
              </div>
              {step.errorMessage ? (
                <p className="mt-2 rounded-[10px] bg-[var(--luar-lembut)] px-3 py-2 text-[11px] text-destructive break-words">
                  {humanizeApiError(step.errorMessage, step.errorMessage)}
                </p>
              ) : null}
            </motion.li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
