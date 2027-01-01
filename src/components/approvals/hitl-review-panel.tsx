"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Loader2,
  Mail,
  PauseCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { ApprovalEvidenceSection } from "@/components/approvals/approval-evidence-section";
import { ApprovalExecutionResult } from "@/components/approvals/approval-execution-result";
import { ApprovalMessageSection } from "@/components/approvals/approval-message-section";
import {
  ACTION_TYPE_META,
  APPROVAL_STATUS_META,
  extractCitedEvidence,
  extractDiscountMeta,
  extractFinalMessage,
  extractToneDrafts,
  parseExecutionSteps,
  RISK_LEVEL_META,
  safeFormatDateTimeWIB,
  safeFormatDateWIB,
  TONE_LABEL_MAP,
} from "@/components/approvals/approval-meta";
import { ApprovalPricingSection } from "@/components/approvals/approval-pricing-section";
import { CapiThinking } from "@/components/mascot/capi-thinking";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  APPROVAL_COPY,
  CAPI_THINKING_COPY,
  humanizeApiError,
} from "@/lib/copy/labels";
import { formatRupiah } from "@/lib/format";
import {
  asJsonRecord,
  calculateApprovalTotals,
  extractLineItemsFromPayload,
  type DiscountType,
  type LineItemEdit,
} from "@/lib/schemas/approval";
import { cn } from "@/lib/utils";
import type {
  AgentRun,
  AgentToolLog,
  ApprovalRequest,
  ContractClause,
  Project,
  ToneKey,
} from "@/types/database";

export interface HitlReviewPanelProps {
  initialApproval: ApprovalRequest;
  project: Project;
  agentRun: AgentRun | null;
  toolLogs: AgentToolLog[];
  contractClauses: ContractClause[];
  versionHistory: ApprovalRequest[];
}

const MIN_FEEDBACK_LENGTH = 10;
const MAX_FEEDBACK_LENGTH = 2000;
const MAX_DISMISS_REASON_LENGTH = 1000;

function pickInitialTone(approval: ApprovalRequest): ToneKey {
  if (
    approval.selected_tone === "warm" ||
    approval.selected_tone === "professional" ||
    approval.selected_tone === "firm"
  ) {
    return approval.selected_tone;
  }
  const drafts = extractToneDrafts(approval.tone_drafts_json);
  if (drafts.professional.subject || drafts.professional.body) {
    return "professional";
  }
  if (drafts.warm.subject || drafts.warm.body) return "warm";
  if (drafts.firm.subject || drafts.firm.body) return "firm";
  return "professional";
}

export function HitlReviewPanel({
  initialApproval,
  project,
  agentRun,
  toolLogs,
  contractClauses,
  versionHistory,
}: HitlReviewPanelProps) {
  const router = useRouter();

  const [approval, setApproval] = useState<ApprovalRequest>(initialApproval);
  const [versions, setVersions] = useState<ApprovalRequest[]>(versionHistory);
  const [prevInitialApproval, setPrevInitialApproval] =
    useState<ApprovalRequest>(initialApproval);
  const [prevVersionHistory, setPrevVersionHistory] =
    useState<ApprovalRequest[]>(versionHistory);

  if (prevInitialApproval !== initialApproval) {
    setPrevInitialApproval(initialApproval);
    setApproval(initialApproval);
  }
  if (prevVersionHistory !== versionHistory) {
    setPrevVersionHistory(versionHistory);
    setVersions(versionHistory);
  }

  const proposedObj = useMemo(
    () => asJsonRecord(approval.proposed_payload_json),
    [approval.proposed_payload_json],
  );
  const finalObj = useMemo(
    () => asJsonRecord(approval.final_payload_json),
    [approval.final_payload_json],
  );
  const toneDrafts = useMemo(
    () => extractToneDrafts(approval.tone_drafts_json),
    [approval.tone_drafts_json],
  );
  const proposedLineItems = useMemo(
    () => extractLineItemsFromPayload(approval.proposed_payload_json),
    [approval.proposed_payload_json],
  );
  const initialDiscount = useMemo(
    () => extractDiscountMeta(approval.proposed_payload_json),
    [approval.proposed_payload_json],
  );
  const proposedDeadlineDate =
    typeof proposedObj.new_deadline_date === "string"
      ? proposedObj.new_deadline_date
      : "";
  const currentProjectDeadline =
    typeof proposedObj.current_deadline_date === "string"
      ? proposedObj.current_deadline_date
      : project.deadline_date;

  const initialTone = useMemo(() => pickInitialTone(approval), [approval]);

  const [lineItems, setLineItems] = useState<LineItemEdit[]>(proposedLineItems);
  const [discountType, setDiscountType] = useState<DiscountType>(
    initialDiscount.discountType,
  );
  const [discountValueInput, setDiscountValueInput] = useState<string>(
    initialDiscount.discountType === "NONE"
      ? ""
      : String(initialDiscount.discountValue),
  );
  const [newDeadlineDate, setNewDeadlineDate] =
    useState<string>(proposedDeadlineDate);

  const [selectedTone, setSelectedTone] = useState<ToneKey>(initialTone);
  const [subject, setSubject] = useState<string>(
    toneDrafts[initialTone].subject,
  );
  const [body, setBody] = useState<string>(toneDrafts[initialTone].body);
  const [pendingTone, setPendingTone] = useState<ToneKey | null>(null);

  const submittingRef = useRef(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [dismissDialogOpen, setDismissDialogOpen] = useState(false);
  const [dismissReason, setDismissReason] = useState("");

  const isPending = approval.status === "PENDING_APPROVAL";
  const isChangeOrder = approval.action_type === "CHANGE_ORDER";
  const isAnySubmitting = isApproving || isRejecting || isDismissing;

  const isMessageDirty = useMemo(() => {
    const activeDraft = toneDrafts[selectedTone];
    return subject !== activeDraft.subject || body !== activeDraft.body;
  }, [body, selectedTone, subject, toneDrafts]);

  const numericDiscountValue = useMemo(() => {
    if (discountType === "NONE") return 0;
    const cleaned = discountValueInput.replace(/[^\d.,]/g, "").replace(",", ".");
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return discountType === "PERCENT"
      ? Math.min(100, parsed)
      : Math.round(parsed);
  }, [discountType, discountValueInput]);

  const proposedTotals = useMemo(() => {
    if (!isChangeOrder) return null;
    return calculateApprovalTotals({
      lineItems: proposedLineItems,
      discountType: initialDiscount.discountType,
      discountValue: initialDiscount.discountValue,
    });
  }, [
    initialDiscount.discountType,
    initialDiscount.discountValue,
    isChangeOrder,
    proposedLineItems,
  ]);

  const liveTotals = useMemo(() => {
    if (!isChangeOrder) return null;
    return calculateApprovalTotals({
      lineItems,
      discountType,
      discountValue: numericDiscountValue,
    });
  }, [discountType, isChangeOrder, lineItems, numericDiscountValue]);

  const finalTotalsReadOnly = useMemo(() => {
    if (isPending || !isChangeOrder) return null;
    const finalItems = extractLineItemsFromPayload(
      approval.final_payload_json ?? approval.proposed_payload_json,
    );
    const finalDiscountMeta = extractDiscountMeta(
      approval.final_payload_json ?? approval.proposed_payload_json,
    );
    return {
      items: finalItems,
      discount: finalDiscountMeta,
      totals: calculateApprovalTotals({
        lineItems: finalItems,
        discountType: finalDiscountMeta.discountType,
        discountValue: finalDiscountMeta.discountValue,
      }),
      deadlineDate:
        typeof finalObj.new_deadline_date === "string"
          ? finalObj.new_deadline_date
          : proposedDeadlineDate,
    };
  }, [
    approval.final_payload_json,
    approval.proposed_payload_json,
    finalObj.new_deadline_date,
    isChangeOrder,
    isPending,
    proposedDeadlineDate,
  ]);

  const citedEvidence = useMemo(
    () => extractCitedEvidence(approval.proposed_payload_json),
    [approval.proposed_payload_json],
  );

  const executionInfo = useMemo(
    () =>
      parseExecutionSteps(approval.action_type, approval.execution_status_json),
    [approval.action_type, approval.execution_status_json],
  );

  const readOnlyMessage = useMemo(
    () =>
      extractFinalMessage(approval.final_payload_json) ??
      (approval.selected_tone ? toneDrafts[approval.selected_tone] : null),
    [approval.final_payload_json, approval.selected_tone, toneDrafts],
  );

  const appliedFeedback =
    typeof proposedObj.applied_feedback === "string" &&
    proposedObj.applied_feedback.trim().length > 0
      ? proposedObj.applied_feedback.trim()
      : null;
  const revisionNotes =
    typeof proposedObj.revision_notes === "string" &&
    proposedObj.revision_notes.trim().length > 0
      ? proposedObj.revision_notes.trim()
      : null;
  const revisionSummary =
    typeof proposedObj.summary === "string" &&
    proposedObj.summary.trim().length > 0
      ? proposedObj.summary.trim()
      : null;

  const childVersion = useMemo(() => {
    const directChild = versions.find(
      (item) => item.parent_approval_id === approval.id,
    );
    if (directChild) return directChild;
    return versions.find((item) => item.version > approval.version) ?? null;
  }, [approval.id, approval.version, versions]);

  const proposedTotalIdr = Math.max(0, Math.round(approval.total_amount_idr));
  const displayedFinalTotalIdr = isPending
    ? isChangeOrder && liveTotals
      ? liveTotals.finalTotalAmountIdr
      : proposedTotalIdr
    : Math.max(0, Math.round(approval.total_amount_idr));
  const initialProposedHeadlineIdr = isChangeOrder
    ? proposedTotals?.finalTotalAmountIdr ?? proposedTotalIdr
    : proposedTotalIdr;

  const deltaTotalIdr = displayedFinalTotalIdr - initialProposedHeadlineIdr;

  const riskMeta = RISK_LEVEL_META[approval.risk_level];
  const statusMeta = APPROVAL_STATUS_META[approval.status];
  const actionMeta = ACTION_TYPE_META[approval.action_type];
  const RiskIcon =
    approval.risk_level === "HIGH"
      ? ShieldAlert
      : approval.risk_level === "MEDIUM"
        ? AlertTriangle
        : ShieldCheck;

  function applyToneSwitch(targetTone: ToneKey) {
    const nextDraft = toneDrafts[targetTone];
    setSelectedTone(targetTone);
    setSubject(nextDraft.subject);
    setBody(nextDraft.body);
    setPendingTone(null);
  }

  function handleToneClick(targetTone: ToneKey) {
    if (targetTone === selectedTone) {
      setPendingTone(null);
      return;
    }
    if (isMessageDirty) {
      setPendingTone(targetTone);
      return;
    }
    applyToneSwitch(targetTone);
  }

  function handleLineItemChange(
    itemId: string,
    field: "estimated_hours" | "hourly_rate_idr",
    rawValue: string,
  ) {
    const parsed = rawValue === "" ? 0 : Number(rawValue);
    const safeNumber = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;

    setLineItems((prev) =>
      prev.map((item) =>
        item.item_id === itemId
          ? {
              ...item,
              [field]:
                field === "hourly_rate_idr"
                  ? Math.round(safeNumber)
                  : Math.min(1000, safeNumber),
            }
          : item,
      ),
    );
  }

  function handleRemoveLineItem(itemId: string) {
    if (lineItems.length <= 1) {
      toast.warning(
        "Minimal 1 item harus tersisa. Pakai Minta diperbaiki kalau ingin mengubah seluruh daftar.",
      );
      return;
    }
    setLineItems((prev) => prev.filter((item) => item.item_id !== itemId));
  }

  function handleDiscountTypeChange(nextValue: string) {
    const nextType = nextValue as DiscountType;
    setDiscountType(nextType);
    if (nextType === "NONE") {
      setDiscountValueInput("");
    }
  }

  async function refreshApprovalFromServer() {
    try {
      const response = await fetch(`/api/approvals/${approval.id}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        approval?: ApprovalRequest;
        version_history?: ApprovalRequest[];
      };
      if (data.approval) {
        setApproval(data.approval);
      }
      if (Array.isArray(data.version_history)) {
        setVersions(data.version_history);
      }
    } catch {
      // Abaikan kegagalan sinkronisasi sekunder
    }
  }

  function handleOpenApproveConfirm() {
    if (submittingRef.current || isAnySubmitting || !isPending) return;

    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    if (!trimmedSubject) {
      setActionError("Subjek email tidak boleh kosong.");
      toast.error("Subjek email wajib diisi.");
      return;
    }
    if (!trimmedBody) {
      setActionError("Isi pesan email tidak boleh kosong.");
      toast.error("Isi pesan email wajib diisi.");
      return;
    }
    if (isChangeOrder && lineItems.length === 0) {
      setActionError("Minimal satu item tambahan kerja diperlukan.");
      toast.error("Minimal satu item tambahan kerja diperlukan.");
      return;
    }

    setActionError(null);
    setConfirmApproveOpen(true);
  }

  async function handleApprove() {
    if (submittingRef.current || isAnySubmitting || !isPending) {
      return;
    }

    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    if (!trimmedSubject || !trimmedBody) return;

    submittingRef.current = true;
    setIsApproving(true);
    setActionError(null);

    try {
      const payload = {
        selected_tone: selectedTone,
        final_message: {
          subject: trimmedSubject,
          body: trimmedBody,
        },
        ...(isChangeOrder
          ? {
              line_items: lineItems,
              discount_type: discountType,
              discount_value: discountType === "NONE" ? 0 : numericDiscountValue,
              new_deadline_date: newDeadlineDate.trim() || null,
            }
          : {
              discount_type: "NONE" as const,
              discount_value: 0,
            }),
      };

      const response = await fetch(`/api/approvals/${approval.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        approval?: ApprovalRequest;
        error?: string;
        code?: string;
      };

      if (response.status === 409) {
        const msg = humanizeApiError(
          data.error,
          "Usulan ini sudah diproses sebelumnya.",
        );
        setActionError(msg);
        setConfirmApproveOpen(false);
        toast.info(msg);
        await refreshApprovalFromServer();
        router.refresh();
        return;
      }

      if (!response.ok || !data.approval) {
        throw new Error(
          humanizeApiError(data.error, "Belum bisa menyetujui usulan ini."),
        );
      }

      setApproval(data.approval);
      setVersions((prev) =>
        prev.map((item) =>
          item.id === data.approval!.id ? data.approval! : item,
        ),
      );
      setConfirmApproveOpen(false);
      window.dispatchEvent(
        new CustomEvent("pacta:approvals-updated", { detail: { delta: -1 } }),
      );
      toast.success("Disetujui! Semua hasil pengiriman sudah tercatat.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? humanizeApiError(error.message)
          : "Terjadi kendala saat mengirim persetujuan.";
      setActionError(message);
      setConfirmApproveOpen(false);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsApproving(false);
    }
  }

  async function handleRejectSubmit() {
    if (submittingRef.current || isAnySubmitting || !isPending) return;

    const trimmed = feedbackText.trim();
    if (trimmed.length < MIN_FEEDBACK_LENGTH) {
      setFeedbackError(
        `Catatan perbaikan minimal ${MIN_FEEDBACK_LENGTH} karakter (saat ini ${trimmed.length}).`,
      );
      return;
    }

    submittingRef.current = true;
    setIsRejecting(true);
    setFeedbackError(null);
    setActionError(null);

    try {
      const response = await fetch(`/api/approvals/${approval.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ human_feedback: trimmed }),
      });

      const data = (await response.json()) as {
        new_approval?: ApprovalRequest;
        previous_approval?: ApprovalRequest;
        error?: string;
      };

      if (response.status === 409) {
        const msg = humanizeApiError(
          data.error,
          "Usulan ini sudah diputuskan sebelumnya.",
        );
        setFeedbackError(msg);
        toast.info(msg);
        await refreshApprovalFromServer();
        router.refresh();
        return;
      }

      if (!response.ok || !data.new_approval) {
        throw new Error(
          humanizeApiError(
            data.error,
            "Belum bisa menyusun ulang usulan. Coba sekali lagi.",
          ),
        );
      }

      toast.success(
        `Versi baru v${data.new_approval.version} sudah siap untuk kamu cek.`,
      );
      setRejectDialogOpen(false);
      router.push(`/approvals/${data.new_approval.id}`);
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? humanizeApiError(error.message)
          : "Terjadi kendala saat memperbaiki usulan.";
      setFeedbackError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsRejecting(false);
    }
  }

  async function handleDismissConfirm() {
    if (submittingRef.current || isAnySubmitting || !isPending) return;

    submittingRef.current = true;
    setIsDismissing(true);
    setActionError(null);

    try {
      const trimmedReason = dismissReason.trim();
      const response = await fetch(`/api/approvals/${approval.id}/dismiss`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trimmedReason ? { reason: trimmedReason } : {}),
      });

      const data = (await response.json()) as {
        approval?: ApprovalRequest;
        error?: string;
      };

      if (response.status === 409) {
        const msg = humanizeApiError(
          data.error,
          "Usulan sudah diputuskan dan tidak dapat dibuang.",
        );
        toast.info(msg);
        setDismissDialogOpen(false);
        await refreshApprovalFromServer();
        router.refresh();
        return;
      }

      if (!response.ok || !data.approval) {
        throw new Error(
          humanizeApiError(data.error, "Belum bisa membuang usulan ini."),
        );
      }

      setApproval(data.approval);
      setVersions((prev) =>
        prev.map((item) =>
          item.id === data.approval!.id ? data.approval! : item,
        ),
      );
      setDismissDialogOpen(false);
      window.dispatchEvent(
        new CustomEvent("pacta:approvals-updated", { detail: { delta: -1 } }),
      );
      toast.success("Usulan dibuang. Tidak ada yang terkirim ke klien.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? humanizeApiError(error.message)
          : "Terjadi kendala saat membuang usulan.";
      setActionError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsDismissing(false);
    }
  }

  async function handleRetryFailedSteps() {
    if (isRetrying) return;
    setIsRetrying(true);
    try {
      const response = await fetch(`/api/approvals/${approval.id}/retry`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        approval?: ApprovalRequest;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(
          humanizeApiError(
            data.error,
            "Belum bisa mengirim ulang langkah yang gagal.",
          ),
        );
      }
      if (data.approval) {
        setApproval(data.approval);
      } else {
        await refreshApprovalFromServer();
      }
      toast.success("Langkah pengiriman yang gagal sudah dicoba ulang.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? humanizeApiError(error.message)
          : "Belum bisa mengirim ulang langkah yang gagal.",
      );
    } finally {
      setIsRetrying(false);
    }
  }

  const overdueDays =
    typeof proposedObj.days_overdue === "number"
      ? proposedObj.days_overdue
      : null;
  const invoiceNumber =
    typeof proposedObj.invoice_number === "string"
      ? proposedObj.invoice_number
      : null;
  const invoiceDueDate =
    typeof proposedObj.due_date === "string" ? proposedObj.due_date : null;
  const reminderCount =
    typeof proposedObj.reminder_count === "number"
      ? proposedObj.reminder_count
      : null;

  return (
    <div
      className={cn(
        "mx-auto max-w-4xl space-y-6",
        isPending && "pb-44 md:pb-28",
      )}
    >
      {/* Header navigasi & metadata */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
            <Link href="/approvals">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Kembali ke Perlu disetujui
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/projects/${project.id}`}>
              Buka proyek
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span
                className={cn(
                  "font-medium",
                  isChangeOrder ? "text-primary" : "text-amber-800",
                )}
              >
                {actionMeta.label}
              </span>
              <span className="text-muted-foreground/60" aria-hidden="true">·</span>
              <span
                data-slot="detail-risk-badge"
                className={cn(
                  "inline-flex items-center gap-1 font-semibold",
                  approval.risk_level === "HIGH"
                    ? "text-destructive"
                    : approval.risk_level === "MEDIUM"
                      ? "text-amber-800"
                      : "text-muted-foreground",
                )}
              >
                <RiskIcon className="size-3 shrink-0" aria-hidden="true" />
                {riskMeta.label}
              </span>
              <span className="text-muted-foreground/60" aria-hidden="true">·</span>
              <span
                data-slot="detail-status-badge"
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  approval.status === "APPROVED"
                    ? "text-success"
                    : approval.status === "PENDING_APPROVAL"
                      ? "text-amber-800"
                      : approval.status === "REVISED"
                        ? "text-primary"
                        : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    approval.status === "APPROVED"
                      ? "bg-success"
                      : approval.status === "PENDING_APPROVAL"
                        ? "bg-amber-600"
                        : approval.status === "REVISED"
                          ? "bg-primary"
                          : "bg-muted-foreground/50",
                  )}
                  aria-hidden="true"
                />
                {statusMeta.label}
              </span>
              <span className="text-muted-foreground/60" aria-hidden="true">·</span>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                v{approval.version}
              </span>
            </div>

            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground break-words sm:text-3xl">
              {project.name}
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Klien:{" "}
              <span className="font-medium text-foreground">
                {project.client_name}
              </span>
              {project.client_email ? (
                <span className="text-muted-foreground">
                  {" "}
                  ({project.client_email})
                </span>
              ) : null}
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">
                Dibuat {safeFormatDateTimeWIB(approval.created_at)}
              </span>
            </p>
          </div>

          {versions.length > 1 ? (
            <div
              data-slot="version-switcher"
              className="flex flex-wrap items-center gap-1.5 rounded-[14px] border border-border bg-card p-1.5"
            >
              <span className="flex items-center gap-1 px-1.5 text-[11px] font-medium text-muted-foreground">
                <GitBranch className="size-3.5" aria-hidden="true" />
                Versi:
              </span>
              {versions.map((ver) => {
                const isCurrent = ver.id === approval.id;
                const verStatus = APPROVAL_STATUS_META[ver.status];
                return (
                  <Link
                    key={ver.id}
                    href={`/approvals/${ver.id}`}
                    aria-current={isCurrent ? "page" : undefined}
                    data-slot={`version-pill-v${ver.version}`}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[10px] px-2.5 py-1 text-xs font-medium tabular-nums transition-colors",
                      isCurrent
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-muted/70 text-foreground/80 hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <span>v{ver.version}</span>
                    <span
                      className={cn(
                        "hidden text-[10px] sm:inline",
                        isCurrent
                          ? "text-primary-foreground/85"
                          : "text-muted-foreground",
                      )}
                    >
                      ({verStatus.shortLabel})
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {/* Banner status sesuai kondisi saat ini */}
      {isPending ? (
        <div
          role="status"
          data-slot="paused-for-human-banner"
          className="rounded-[18px] border border-warning/75 bg-warning/25 p-4 text-warning-foreground"
        >
          <div className="flex items-start gap-3">
            <PauseCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-heading text-sm font-bold">
                {APPROVAL_COPY.waitingBannerTitle}
              </p>
              <p className="text-xs leading-relaxed">
                {APPROVAL_COPY.waitingBannerDescription}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {approval.status === "APPROVED" ? (
        <ApprovalExecutionResult
          decidedAt={approval.decided_at}
          portalAccessToken={project.portal_access_token}
          steps={executionInfo.steps}
          hasFailed={executionInfo.hasFailed}
          allPending={executionInfo.allPending}
          isRetrying={isRetrying}
          onRetryFailedSteps={handleRetryFailedSteps}
        />
      ) : null}

      {approval.status === "REVISED" ? (
        <div className="flex flex-col gap-3 rounded-[18px] border border-primary/30 bg-accent/55 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="font-heading text-sm font-bold text-primary">
              Versi ini sudah diminta diperbaiki
            </p>
            <p className="text-xs leading-relaxed text-foreground/90 break-words">
              {approval.human_feedback
                ? `Catatanmu: "${approval.human_feedback}"`
                : "Versi lebih baru sudah dibuat dari usulan ini."}
            </p>
          </div>
          {childVersion ? (
            <Button
              asChild
              size="sm"
              className="h-10 shrink-0 rounded-full px-4 gap-1.5"
            >
              <Link href={`/approvals/${childVersion.id}`}>
                Buka versi v{childVersion.version}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {approval.status === "REJECTED" ? (
        <div className="rounded-[18px] border border-border bg-muted/45 p-4">
          <p className="font-heading text-sm font-bold text-foreground">
            Usulan dibuang — tidak ada yang terkirim ke klien
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground break-words">
            {approval.human_feedback || "Dibatalkan tanpa alasan tambahan."}
          </p>
        </div>
      ) : null}

      {/* 3 Bagian Berurutan sesuai design.md Bagian 8.6 */}
      <ApprovalEvidenceSection
        isChangeOrder={isChangeOrder}
        version={approval.version}
        appliedFeedback={appliedFeedback}
        revisionNotes={revisionNotes}
        revisionSummary={revisionSummary}
        citedEvidence={citedEvidence}
        contractClauses={contractClauses}
        agentRun={agentRun}
        toolLogs={toolLogs}
        invoiceNumber={invoiceNumber}
        invoiceDueDate={invoiceDueDate}
        overdueDays={overdueDays}
        reminderCount={reminderCount}
      />

      <ApprovalPricingSection
        isPending={isPending}
        isChangeOrder={isChangeOrder}
        isAnySubmitting={isAnySubmitting}
        lineItems={lineItems}
        discountType={discountType}
        discountValueInput={discountValueInput}
        numericDiscountValue={numericDiscountValue}
        newDeadlineDate={newDeadlineDate}
        proposedDeadlineDate={proposedDeadlineDate}
        currentProjectDeadline={currentProjectDeadline}
        proposedTotals={proposedTotals}
        liveTotals={liveTotals}
        finalTotalsReadOnly={finalTotalsReadOnly}
        proposedTotalIdr={proposedTotalIdr}
        displayedFinalTotalIdr={displayedFinalTotalIdr}
        deltaTotalIdr={deltaTotalIdr}
        onLineItemChange={handleLineItemChange}
        onRemoveLineItem={handleRemoveLineItem}
        onDiscountTypeChange={handleDiscountTypeChange}
        onDiscountValueChange={setDiscountValueInput}
        onNewDeadlineChange={setNewDeadlineDate}
      />

      <ApprovalMessageSection
        isPending={isPending}
        isAnySubmitting={isAnySubmitting}
        clientName={project.client_name}
        clientEmail={project.client_email}
        selectedTone={selectedTone}
        pendingTone={pendingTone}
        isMessageDirty={isMessageDirty}
        subject={subject}
        body={body}
        readOnlyMessage={readOnlyMessage}
        readOnlyTone={approval.selected_tone}
        actionError={actionError}
        onToneClick={handleToneClick}
        onConfirmToneOverwrite={applyToneSwitch}
        onCancelToneOverwrite={() => setPendingTone(null)}
        onSubjectChange={setSubject}
        onBodyChange={setBody}
      />

      {/* Bar Aksi Menempel di Bawah saat PENDING_APPROVAL */}
      {isPending ? (
        <div
          data-slot="sticky-approval-bar"
          className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 px-3 sm:px-6 md:bottom-4"
        >
          <div className="mx-auto flex max-w-4xl flex-col gap-2.5 rounded-[20px] border border-border/90 bg-card/95 px-4 py-3 shadow-lg backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline justify-between gap-2 sm:block">
              <p className="text-[11px] font-medium text-muted-foreground">
                Total akhir
                {isChangeOrder && liveTotals
                  ? ` · +${liveTotals.addedWorkdays} hari kerja`
                  : ""}
              </p>
              <p className="font-heading text-lg font-extrabold tabular-nums text-primary sm:text-xl">
                {formatRupiah(displayedFinalTotalIdr)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-slot="dismiss-approval-btn"
                disabled={isAnySubmitting}
                onClick={() => setDismissDialogOpen(true)}
                className="h-10 gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:bg-[var(--luar-lembut)] hover:text-destructive"
              >
                <Ban className="size-3.5" aria-hidden="true" />
                Buang
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                data-slot="request-revision-btn"
                disabled={isAnySubmitting}
                onClick={() => {
                  setFeedbackError(null);
                  setRejectDialogOpen(true);
                }}
                className="h-10 gap-1.5 rounded-full bg-card px-3.5 text-xs"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {APPROVAL_COPY.reviseButton}
              </Button>

              <Button
                type="button"
                size="default"
                data-slot="approve-execute-btn"
                disabled={isAnySubmitting}
                onClick={handleOpenApproveConfirm}
                className="h-10 flex-1 gap-1.5 rounded-full px-5 text-xs font-semibold shadow-sm sm:flex-none sm:text-sm"
              >
                {isApproving ? (
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                {isApproving
                  ? APPROVAL_COPY.approvingButton
                  : APPROVAL_COPY.approveButton}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Dialog Ringkas Sebelum Kirim (design.md Bagian 8.6) */}
      <Dialog
        open={confirmApproveOpen}
        onOpenChange={(open) => {
          if (isApproving) return;
          setConfirmApproveOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              Siap kirim ke klien?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Periksa penerima, total akhir, dan apa saja yang akan dikirim
              setelah kamu setujui.
            </DialogDescription>
          </DialogHeader>

          {isApproving ? (
            <div className="py-2">
              <CapiThinking
                mode="indeterminate"
                capiState="stamp"
                messages={CAPI_THINKING_COPY.indeterminate.approveAndSend}
                subtitle="Mohon tunggu sebentar, Capi sedang membuat dokumen PDF, link bayar uji coba, dan mengirim email."
              />
            </div>
          ) : (
            <div className="space-y-3 py-1 text-xs">
              <div className="space-y-2 rounded-[14px] border border-border/80 bg-muted/30 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-muted-foreground">Penerima</span>
                  <span className="text-right font-semibold text-foreground">
                    {project.client_name}
                    {project.client_email ? (
                      <span className="block font-normal text-muted-foreground">
                        {project.client_email}
                      </span>
                    ) : null}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Total akhir</span>
                  <span className="font-heading text-base font-extrabold tabular-nums text-primary">
                    {formatRupiah(displayedFinalTotalIdr)}
                  </span>
                </div>
                {isChangeOrder ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Tenggat baru</span>
                    <span className="font-medium text-foreground">
                      {safeFormatDateWIB(
                        newDeadlineDate || currentProjectDeadline,
                      )}
                    </span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Gaya bahasa</span>
                  <span className="font-medium text-foreground">
                    {TONE_LABEL_MAP[selectedTone]}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 rounded-[14px] border border-border/75 bg-card p-3.5">
                <p className="font-semibold text-foreground">
                  Yang akan disiapkan dan dikirim:
                </p>
                <ul className="space-y-1 text-muted-foreground">
                  {isChangeOrder ? (
                    <>
                      <li className="flex items-center gap-2">
                        <CheckCircle2
                          className="size-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        PDF Change Order resmi &amp; PDF tagihan
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2
                          className="size-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        Link pembayaran uji coba di halaman untuk klien
                      </li>
                      <li className="flex items-center gap-2">
                        <Mail
                          className="size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        Email dengan subjek &ldquo;{subject.trim()}&rdquo;
                      </li>
                    </>
                  ) : (
                    <>
                      <li className="flex items-center gap-2">
                        <CheckCircle2
                          className="size-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        PDF tagihan &amp; link pembayaran uji coba
                      </li>
                      <li className="flex items-center gap-2">
                        <Mail
                          className="size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        Email pengingat &ldquo;{subject.trim()}&rdquo;
                      </li>
                    </>
                  )}
                </ul>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Mode uji coba aktif: link pembayaran memakai simulasi, tidak ada
                uang asli yang berpindah.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isApproving}
              onClick={() => setConfirmApproveOpen(false)}
            >
              Cek lagi
            </Button>
            <Button
              type="button"
              data-slot="confirm-approve-send-btn"
              disabled={isApproving}
              onClick={handleApprove}
              className="gap-1.5"
            >
              {isApproving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              {isApproving
                ? APPROVAL_COPY.approvingButton
                : "Ya, setujui dan kirim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Minta diperbaiki */}
      <Dialog
        open={rejectDialogOpen}
        onOpenChange={(open) => {
          if (isRejecting) return;
          setRejectDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              {APPROVAL_COPY.reviseButton}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Tulis catatan perbaikan (minimal {MIN_FEEDBACK_LENGTH} karakter).
              Capi akan menyusun versi baru v{approval.version + 1} di Perlu
              disetujui tanpa mengirim apa pun dulu.
            </DialogDescription>
          </DialogHeader>

          {isRejecting ? (
            <div className="py-2">
              <CapiThinking
                mode="indeterminate"
                capiState="reading"
                messages={CAPI_THINKING_COPY.indeterminate.reviseProposal}
                subtitle="Capi sedang menyusun ulang angka dan pesan sesuai catatanmu."
              />
            </div>
          ) : (
            <div className="space-y-2 py-2">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="revision-feedback-textarea"
                  className="text-xs font-medium"
                >
                  Catatan perbaikan
                </Label>
                <span
                  className={cn(
                    "text-[11px] tabular-nums",
                    feedbackText.trim().length < MIN_FEEDBACK_LENGTH
                      ? "text-muted-foreground"
                      : "text-success",
                  )}
                >
                  {feedbackText.trim().length}/{MAX_FEEDBACK_LENGTH} (min.{" "}
                  {MIN_FEEDBACK_LENGTH})
                </span>
              </div>
              <Textarea
                id="revision-feedback-textarea"
                maxLength={MAX_FEEDBACK_LENGTH}
                value={feedbackText}
                disabled={isRejecting}
                onChange={(e) => {
                  setFeedbackText(e.target.value);
                  if (feedbackError) setFeedbackError(null);
                }}
                rows={4}
                placeholder="Contoh: Keluarkan revisi kecil dan beri diskon Rp300.000 untuk fitur baru…"
                className="resize-y bg-card text-sm"
              />
              {feedbackError ? (
                <p
                  role="alert"
                  data-slot="feedback-validation-error"
                  className="text-xs font-medium text-destructive"
                >
                  {feedbackError}
                </p>
              ) : null}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRejecting}
              onClick={() => setRejectDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              data-slot="submit-revision-btn"
              disabled={isRejecting}
              onClick={handleRejectSubmit}
              className="gap-1.5"
            >
              {isRejecting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
              {isRejecting
                ? APPROVAL_COPY.revisingButton
                : "Kirim catatan perbaikan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Buang usulan ini */}
      <Dialog
        open={dismissDialogOpen}
        onOpenChange={(open) => {
          if (isDismissing) return;
          setDismissDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              {APPROVAL_COPY.dismissButton}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Usulan v{approval.version} akan dibatalkan. Tidak ada dokumen
              tambahan kerja, tagihan, link pembayaran, atau email yang
              terkirim.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="dismiss-reason-textarea"
                className="text-xs font-medium"
              >
                Alasan pembatalan (opsional)
              </Label>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {dismissReason.length}/{MAX_DISMISS_REASON_LENGTH}
              </span>
            </div>
            <Textarea
              id="dismiss-reason-textarea"
              maxLength={MAX_DISMISS_REASON_LENGTH}
              value={dismissReason}
              disabled={isDismissing}
              onChange={(e) => setDismissReason(e.target.value)}
              rows={3}
              placeholder="Misalnya: klien membatalkan permintaan tambahan…"
              className="resize-y bg-card text-sm"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDismissing}
              onClick={() => setDismissDialogOpen(false)}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-slot="confirm-dismiss-btn"
              disabled={isDismissing}
              onClick={handleDismissConfirm}
              className="gap-1.5"
            >
              {isDismissing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Ban className="size-4" aria-hidden="true" />
              )}
              {isDismissing
                ? APPROVAL_COPY.dismissingButton
                : "Ya, buang usulan ini"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
