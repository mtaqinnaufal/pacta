"use client";

import {
  Calendar,
  Clock,
  FileText,
  History,
  MessageSquareQuote,
  ShieldCheck,
  ShieldX,
} from "lucide-react";

import {
  safeFormatDateWIB,
  type CitedClauseEvidence,
} from "@/components/approvals/approval-meta";
import { Highlighter } from "@/components/motion/highlighter";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AUDIT_COPY,
  humanizeApiError,
  humanizeAuditText,
} from "@/lib/copy/labels";
import { cn } from "@/lib/utils";
import type { AgentRun, AgentToolLog, ContractClause } from "@/types/database";

export interface ApprovalEvidenceSectionProps {
  isChangeOrder: boolean;
  version: number;
  appliedFeedback: string | null;
  revisionNotes: string | null;
  revisionSummary: string | null;
  citedEvidence: CitedClauseEvidence[];
  contractClauses: ContractClause[];
  agentRun: AgentRun | null;
  toolLogs: AgentToolLog[];
  invoiceNumber: string | null;
  invoiceDueDate: string | null;
  overdueDays: number | null;
  reminderCount: number | null;
}

export function ApprovalEvidenceSection({
  isChangeOrder,
  version,
  appliedFeedback,
  revisionNotes,
  revisionSummary,
  citedEvidence,
  contractClauses,
  agentRun,
  toolLogs,
  invoiceNumber,
  invoiceDueDate,
  overdueDays,
  reminderCount,
}: ApprovalEvidenceSectionProps) {
  return (
    <section
      aria-labelledby="approval-section-1-heading"
      data-slot="approval-section-evidence"
      className="space-y-3"
    >
      {/* Callout riwayat perbaikan bila v > 1 */}
      {version > 1 && (appliedFeedback || revisionNotes) ? (
        <Card
          data-slot="revision-callout"
          className="border border-primary/30 bg-accent/45 ring-0"
        >
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-primary">
              <History className="size-4 shrink-0" aria-hidden="true" />
              Perbaikan pada versi {version}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs leading-relaxed">
            {appliedFeedback ? (
              <div className="rounded-[12px] border border-primary/20 bg-card/90 p-3">
                <p className="mb-1 text-[11px] font-semibold text-muted-foreground">
                  Catatanmu di versi {version - 1}
                </p>
                <p className="break-words text-foreground">
                  &ldquo;{appliedFeedback}&rdquo;
                </p>
              </div>
            ) : null}
            {revisionNotes ? (
              <div>
                <p className="mb-0.5 text-[11px] font-semibold text-muted-foreground">
                  Yang sudah disesuaikan Capi
                </p>
                <p className="break-words text-foreground/90">
                  {humanizeAuditText(revisionNotes)}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card className="border border-border/80 ring-0">
        <CardHeader className="pb-3">
          <div className="flex items-start gap-3">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
              aria-hidden="true"
            >
              1
            </span>
            <div className="min-w-0 space-y-0.5">
              <CardTitle
                id="approval-section-1-heading"
                className="font-heading text-base font-bold sm:text-lg"
              >
                {isChangeOrder ? "Kenapa ditagih" : "Kenapa diingatkan"}
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                {isChangeOrder
                  ? `Kutipan pasal dari kontrak terkunci (${contractClauses.length} pasal) yang mendasari tambahan kerja ini.`
                  : "Rincian keterlambatan tagihan berdasarkan jatuh tempo yang tercatat di proyek."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {revisionSummary ? (
            <div className="rounded-[14px] border border-border/70 bg-muted/30 p-3.5 text-xs leading-relaxed text-foreground/90 break-words sm:text-sm">
              {humanizeAuditText(revisionSummary)}
            </div>
          ) : null}

          {!isChangeOrder ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {invoiceNumber ? (
                <div className="rounded-[14px] border border-border/75 bg-muted/25 p-3">
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FileText className="size-3.5 text-primary" aria-hidden="true" />
                    Nomor tagihan
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                    {invoiceNumber}
                  </p>
                </div>
              ) : null}
              {invoiceDueDate ? (
                <div className="rounded-[14px] border border-border/75 bg-muted/25 p-3">
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="size-3.5 text-primary" aria-hidden="true" />
                    Jatuh tempo
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                    {safeFormatDateWIB(invoiceDueDate)}
                  </p>
                </div>
              ) : null}
              {overdueDays !== null ? (
                <div className="rounded-[14px] border border-destructive/30 bg-[var(--luar-lembut)]/65 p-3">
                  <p className="inline-flex items-center gap-1.5 text-xs text-destructive">
                    <Clock className="size-3.5" aria-hidden="true" />
                    Telat bayar
                  </p>
                  <p className="mt-1 font-heading text-sm font-bold tabular-nums text-destructive">
                    {overdueDays} hari lewat tenggat
                    {reminderCount !== null ? ` · Pengingat ke-${reminderCount + 1}` : ""}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {citedEvidence.length > 0 ? (
            <div className="space-y-3">
              {citedEvidence.map((evidence, idx) => (
                <div
                  key={`${evidence.clause_ref ?? "none"}-${idx}`}
                  className={cn(
                    "space-y-2 rounded-[16px] border p-3.5 text-xs",
                    evidence.grounding_verified
                      ? "border-border/80 bg-muted/20"
                      : "border-warning/75 bg-warning/20",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className="border-primary/25 bg-card text-[11px] font-semibold text-primary"
                      >
                        <MessageSquareQuote
                          className="size-3"
                          aria-hidden="true"
                        />
                        {evidence.clause_ref ?? "Tanpa nomor pasal"}
                      </Badge>
                      {evidence.source_title ? (
                        <span className="text-xs font-medium text-foreground break-words">
                          {evidence.source_title}
                        </span>
                      ) : null}
                    </div>

                    {evidence.grounding_verified ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-success/35 bg-success/10 text-[11px] text-success"
                      >
                        <ShieldCheck className="size-3" aria-hidden="true" />
                        {AUDIT_COPY.verifiedClause}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="h-auto whitespace-normal gap-1 border-warning/75 bg-warning/45 py-0.5 text-[11px] text-warning-foreground"
                      >
                        <ShieldX className="size-3 shrink-0" aria-hidden="true" />
                        {AUDIT_COPY.unverifiedClause}
                      </Badge>
                    )}
                  </div>

                  {evidence.verbatim_quote ? (
                    <Highlighter
                      active
                      block
                      delay={Math.min(idx * 0.1, 0.3)}
                      className="text-xs leading-relaxed sm:text-sm"
                    >
                      &ldquo;{evidence.verbatim_quote}&rdquo;
                    </Highlighter>
                  ) : null}

                  {evidence.grounding_warning ? (
                    <p className="text-xs font-medium text-warning-foreground break-words">
                      {humanizeApiError(
                        evidence.grounding_warning,
                        evidence.grounding_warning,
                      )}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : isChangeOrder ? (
            <div className="rounded-[14px] border border-dashed border-border bg-muted/25 p-4 text-center text-xs text-muted-foreground">
              Tidak ada kutipan pasal khusus yang dilampirkan. Cek dulu sebelum
              menyetujui.
            </div>
          ) : null}

          {agentRun ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <span>Diperiksa oleh Capi</span>
              <span className="tabular-nums">
                {toolLogs.length} langkah pemeriksaan tercatat
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
