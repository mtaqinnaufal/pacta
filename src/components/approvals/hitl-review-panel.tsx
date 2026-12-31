"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GitBranch,
  History,
  Info,
  Loader2,
  MessageSquareQuote,
  PauseCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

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
  TONE_META,
} from "@/components/approvals/approval-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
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
  ExecutionStepStatus,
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

const MAX_SUBJECT_LENGTH = 200;
const MAX_BODY_LENGTH = 5000;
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

function getExecutionStatusBadge(status: ExecutionStepStatus) {
  if (status === "SUCCESS") {
    return (
      <Badge
        variant="outline"
        className="shrink-0 gap-1 border-success/35 bg-success/10 text-[11px] text-success"
      >
        <CheckCircle2 className="size-3" aria-hidden="true" />
        SUCCESS
      </Badge>
    );
  }
  if (status === "FAILED") {
    return (
      <Badge
        variant="outline"
        className="shrink-0 gap-1 border-destructive/40 bg-destructive/10 text-[11px] text-destructive"
      >
        <XCircle className="size-3" aria-hidden="true" />
        FAILED
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="shrink-0 gap-1 border-warning/45 bg-warning/20 text-[11px] text-warning-foreground"
    >
      <Clock className="size-3" aria-hidden="true" />
      PENDING
    </Badge>
  );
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

  // Sinkronkan state lokal saat server props berubah (defensif terhadap <Activity> / Router Cache).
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

  // State editor interaktif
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

  // Tone switcher & message editor state
  const [selectedTone, setSelectedTone] = useState<ToneKey>(initialTone);
  const [subject, setSubject] = useState<string>(
    toneDrafts[initialTone].subject,
  );
  const [body, setBody] = useState<string>(toneDrafts[initialTone].body);
  const [pendingTone, setPendingTone] = useState<ToneKey | null>(null);

  // Submission locks (anti klik ganda sinkron AC-4)
  const submittingRef = useRef(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Dialog Reject with Feedback & Dismiss
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [dismissDialogOpen, setDismissDialogOpen] = useState(false);
  const [dismissReason, setDismissReason] = useState("");

  const isPending = approval.status === "PENDING_APPROVAL";
  const isChangeOrder = approval.action_type === "CHANGE_ORDER";
  const isAnySubmitting = isApproving || isRejecting || isDismissing;

  // Cek apakah subjek atau isi pesan sudah diubah manual dari draf nada aktif
  const isMessageDirty = useMemo(() => {
    const activeDraft = toneDrafts[selectedTone];
    return subject !== activeDraft.subject || body !== activeDraft.body;
  }, [body, selectedTone, subject, toneDrafts]);

  // Parsing nilai diskon aman
  const numericDiscountValue = useMemo(() => {
    if (discountType === "NONE") return 0;
    const cleaned = discountValueInput.replace(/[^\d.,]/g, "").replace(",", ".");
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return discountType === "PERCENT" ? Math.min(100, parsed) : Math.round(parsed);
  }, [discountType, discountValueInput]);

  // Kalkulasi real-time deterministik menggunakan helper bersama backend (AC-2)
  const proposedTotals = useMemo(() => {
    if (!isChangeOrder) {
      return null;
    }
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
    if (!isChangeOrder) {
      return null;
    }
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

  // Cari versi anak (bila status REVISED)
  const childVersion = useMemo(() => {
    const directChild = versions.find(
      (item) => item.parent_approval_id === approval.id,
    );
    if (directChild) return directChild;
    const higher = versions.find((item) => item.version > approval.version);
    return higher ?? null;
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

  // Handler pergantian nada instan (< 100 ms, 0 API call)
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

  // Handler edit line items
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
        "Minimal 1 item harus tersisa. Gunakan Minta Agen Revisi jika ingin menghapus semua item.",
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

  // 1. Approve & Execute (AC-4 idempotent lock: useRef + state)
  async function handleApprove() {
    if (submittingRef.current || isAnySubmitting || !isPending) {
      return;
    }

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
      setActionError("Minimal satu item Change Order diperlukan.");
      toast.error("Minimal satu item Change Order diperlukan.");
      return;
    }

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
        const msg =
          data.error ??
          "Permintaan persetujuan ini sudah diproses sebelumnya.";
        setActionError(msg);
        toast.info(msg);
        await refreshApprovalFromServer();
        router.refresh();
        return;
      }

      if (!response.ok || !data.approval) {
        throw new Error(data.error ?? "Gagal menyetujui permintaan.");
      }

      setApproval(data.approval);
      setVersions((prev) =>
        prev.map((item) =>
          item.id === data.approval!.id ? data.approval! : item,
        ),
      );
      toast.success(
        "Persetujuan dicatat. Status eksekusi F4 ditampilkan di panel kiri.",
      );
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyetujui permintaan.";
      setActionError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsApproving(false);
    }
  }

  // 2. Reject with Feedback (AC-3)
  async function handleRejectSubmit() {
    if (submittingRef.current || isAnySubmitting || !isPending) return;

    const trimmed = feedbackText.trim();
    if (trimmed.length < MIN_FEEDBACK_LENGTH) {
      setFeedbackError(
        `Umpan balik revisi minimal ${MIN_FEEDBACK_LENGTH} karakter (saat ini ${trimmed.length}).`,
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
        const msg =
          data.error ?? "Permintaan sudah diputuskan dan tidak dapat direvisi.";
        setFeedbackError(msg);
        toast.info(msg);
        await refreshApprovalFromServer();
        router.refresh();
        return;
      }

      if (!response.ok || !data.new_approval) {
        throw new Error(
          data.error ?? "Gagal meminta agen menyusun revisi baru.",
        );
      }

      toast.success(
        `Revisi v${data.new_approval.version} selesai dibuat dan menunggu persetujuan.`,
      );
      setRejectDialogOpen(false);
      router.push(`/approvals/${data.new_approval.id}`);
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memproses revisi.";
      setFeedbackError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsRejecting(false);
    }
  }

  // 3. Dismiss permanently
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
        body: JSON.stringify(
          trimmedReason ? { reason: trimmedReason } : {},
        ),
      });

      const data = (await response.json()) as {
        approval?: ApprovalRequest;
        error?: string;
      };

      if (response.status === 409) {
        const msg =
          data.error ??
          "Permintaan sudah diputuskan dan tidak dapat dibatalkan.";
        toast.info(msg);
        setDismissDialogOpen(false);
        await refreshApprovalFromServer();
        router.refresh();
        return;
      }

      if (!response.ok || !data.approval) {
        throw new Error(data.error ?? "Gagal membatalkan permintaan.");
      }

      setApproval(data.approval);
      setVersions((prev) =>
        prev.map((item) =>
          item.id === data.approval!.id ? data.approval! : item,
        ),
      );
      setDismissDialogOpen(false);
      toast.success("Usulan dibatalkan permanen. Tidak ada aksi yang dikirim.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membatalkan permintaan.";
      setActionError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsDismissing(false);
    }
  }

  // Retry langkah F4 yang gagal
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
          data.error ??
            "Endpoint retry F4 belum tersedia atau gagal dijalankan.",
        );
      }
      if (data.approval) {
        setApproval(data.approval);
      } else {
        await refreshApprovalFromServer();
      }
      toast.success("Percobaan ulang langkah eksekusi selesai dijalankan.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal menjalankan ulang langkah eksekusi.",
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
    <div className="space-y-6">
      {/* Header navigasi & metadata */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
            <Link href="/approvals">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Kembali ke Antrean
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/projects/${project.id}`}>
              Buka Proyek
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn("text-[11px]", actionMeta.className)}
              >
                {actionMeta.label}
              </Badge>
              <Badge
                variant="outline"
                data-slot="detail-risk-badge"
                className={cn("gap-1 text-[11px] font-semibold", riskMeta.className)}
              >
                <RiskIcon className="size-3" aria-hidden="true" />
                {approval.risk_level} · {riskMeta.label}
              </Badge>
              <Badge
                variant="outline"
                data-slot="detail-status-badge"
                className={cn("text-[11px]", statusMeta.className)}
              >
                {statusMeta.label}
              </Badge>
              <Badge
                variant="outline"
                className="border-border bg-muted/60 font-mono text-[11px] tabular-nums"
              >
                v{approval.version}
              </Badge>
            </div>

            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl break-words">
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

          {/* Pill Switcher Riwayat Versi */}
          {versions.length > 1 ? (
            <div
              data-slot="version-switcher"
              className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card p-1.5"
            >
              <span className="flex items-center gap-1 px-1.5 text-[11px] font-medium text-muted-foreground">
                <GitBranch className="size-3.5" aria-hidden="true" />
                Riwayat Versi:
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
                      "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition-colors",
                      isCurrent
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-muted/70 text-foreground/80 hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <span>v{ver.version}</span>
                    <span
                      className={cn(
                        "hidden text-[10px] sm:inline",
                        isCurrent ? "text-primary-foreground/85" : "text-muted-foreground",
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

      {/* Split Review View */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* ================= PANEL KIRI: BUKTI & DAMPAK (5 kolom) ================= */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
          {/* Banner PAUSED_FOR_HUMAN (AC-1) */}
          {isPending ? (
            <div
              role="status"
              data-slot="paused-for-human-banner"
              className="rounded-xl border border-warning/50 bg-warning/15 p-4 text-warning-foreground"
            >
              <div className="flex items-start gap-3">
                <PauseCircle
                  className="mt-0.5 size-5 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold tracking-wide">
                      PAUSED_FOR_HUMAN
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    Belum ada dokumen Change Order, Invoice, tautan pembayaran
                    Midtrans, maupun email yang dikirim otomatis. Sistem
                    menunggu keputusan eksplisit Anda.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Callout riwayat revisi (v > 1) */}
          {approval.version > 1 && (appliedFeedback || revisionNotes) ? (
            <Card
              data-slot="revision-callout"
              className="border border-primary/30 bg-primary/5 ring-0"
            >
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 font-heading text-sm font-semibold text-primary">
                  <History className="size-4 shrink-0" aria-hidden="true" />
                  Catatan Revisi Agen (v{approval.version})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs leading-relaxed">
                {appliedFeedback ? (
                  <div className="rounded-lg border border-primary/20 bg-card/90 p-2.5">
                    <p className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase">
                      Umpan Balik Anda pada v{approval.version - 1}
                    </p>
                    <p className="break-words text-foreground">
                      &ldquo;{appliedFeedback}&rdquo;
                    </p>
                  </div>
                ) : null}
                {revisionNotes ? (
                  <div>
                    <p className="mb-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
                      Perubahan yang Diterapkan
                    </p>
                    <p className="break-words text-foreground/90">
                      {revisionNotes}
                    </p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {/* Progres Eksekusi F4 (muncul saat APPROVED) */}
          {approval.status === "APPROVED" ? (
            <Card
              data-slot="execution-status-card"
              className="border border-border/80 ring-0"
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
                      <Sparkles
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      Progres Eksekusi F4
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Status pemrosesan otomatis pasca-persetujuan manusia.
                    </CardDescription>
                  </div>
                  {executionInfo.hasFailed ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleRetryFailedSteps}
                      disabled={isRetrying}
                      className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
                    >
                      {isRetrying ? (
                        <Loader2
                          className="size-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <RefreshCw className="size-3.5" aria-hidden="true" />
                      )}
                      Retry Langkah Gagal
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {executionInfo.allPending ? (
                  <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/45 p-3 text-xs text-muted-foreground">
                    <Info
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">
                      <strong>Mode Stub Aktif:</strong> Persetujuan telah
                      tersimpan dan seluruh langkah eksekusi diinisialisasi ke{" "}
                      <span className="font-mono">PENDING</span>. Pembuatan PDF,
                      tautan Midtrans Sandbox, dan pengiriman Resend penuh
                      aktif pada tahap F4 berikutnya.
                    </p>
                  </div>
                ) : null}

                <ul className="space-y-2" data-slot="execution-steps-list">
                  {executionInfo.steps.map((step) => (
                    <li
                      key={step.key}
                      data-slot={`execution-step-${step.key}`}
                      className="rounded-lg border border-border/70 bg-card p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground">
                            {step.label}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {step.description}
                          </p>
                        </div>
                        {getExecutionStatusBadge(step.status)}
                      </div>
                      {step.errorMessage ? (
                        <p className="mt-2 rounded-md bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive break-words">
                          {step.errorMessage}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {/* Perbandingan Dampak Finansial */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
                <Wallet className="size-4 shrink-0 text-primary" aria-hidden="true" />
                Perbandingan Dampak Finansial
              </CardTitle>
              <CardDescription className="text-xs">
                {isChangeOrder
                  ? "Usulan awal agen dibandingkan dengan nilai final hasil peninjauan manusia."
                  : "Nominal tagihan invoice tetap sesuai dokumen kontrak."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isChangeOrder && liveTotals && proposedTotals ? (
                <>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-lg border border-border/70 bg-muted/35 p-3">
                      <p className="text-[11px] font-medium text-muted-foreground uppercase">
                        Usulan Awal Agen
                      </p>
                      <p
                        data-slot="proposed-total-idr"
                        className="mt-1 font-heading text-lg font-semibold tabular-nums text-foreground"
                      >
                        {formatRupiah(proposedTotals.finalTotalAmountIdr)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                        {proposedTotals.totalHours} jam · +
                        {proposedTotals.addedWorkdays} hari kerja
                      </p>
                    </div>

                    <div className="rounded-lg border border-primary/35 bg-primary/6 p-3">
                      <p className="text-[11px] font-medium text-primary uppercase">
                        {isPending ? "Total Final Anda" : "Total Final Disetujui"}
                      </p>
                      <p
                        data-slot="final-total-idr"
                        className="mt-1 font-heading text-lg font-semibold tabular-nums text-foreground"
                      >
                        {formatRupiah(displayedFinalTotalIdr)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                        {isPending
                          ? `${liveTotals.totalHours} jam · +${liveTotals.addedWorkdays} hari kerja`
                          : finalTotalsReadOnly
                            ? `${finalTotalsReadOnly.totals.totalHours} jam · +${finalTotalsReadOnly.totals.addedWorkdays} hari kerja`
                            : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-lg border border-border/70 bg-card p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Subtotal item</span>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatRupiah(
                          isPending
                            ? liveTotals.subtotalBeforeDiscountIdr
                            : (finalTotalsReadOnly?.totals
                                .subtotalBeforeDiscountIdr ?? 0),
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        Diskon
                        {isPending && discountType === "PERCENT"
                          ? ` (${numericDiscountValue}%)`
                          : !isPending &&
                              finalTotalsReadOnly?.discount.discountType ===
                                "PERCENT"
                            ? ` (${finalTotalsReadOnly.discount.discountValue}%)`
                            : ""}
                      </span>
                      <span className="font-medium tabular-nums text-destructive">
                        -{" "}
                        {formatRupiah(
                          isPending
                            ? liveTotals.discountIdr
                            : (finalTotalsReadOnly?.totals.discountIdr ?? 0),
                        )}
                      </span>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                      <span>Total Akhir</span>
                      <span className="tabular-nums text-foreground">
                        {formatRupiah(displayedFinalTotalIdr)}
                      </span>
                    </div>
                    {deltaTotalIdr !== 0 ? (
                      <p
                        className={cn(
                          "text-right text-[11px] font-medium tabular-nums",
                          deltaTotalIdr < 0
                            ? "text-success"
                            : "text-warning-foreground",
                        )}
                      >
                        {deltaTotalIdr < 0 ? "Turun " : "Naik "}
                        {formatRupiah(Math.abs(deltaTotalIdr))} dari usulan agen
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/45 px-3 py-2.5 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                      Estimasi tenggat baru
                    </span>
                    <span className="font-medium text-foreground tabular-nums text-right">
                      {safeFormatDateWIB(
                        isPending
                          ? newDeadlineDate || currentProjectDeadline
                          : finalTotalsReadOnly?.deadlineDate ||
                              currentProjectDeadline,
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-lg border border-border/70 bg-muted/35 p-3">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase">
                      Nominal Invoice
                    </p>
                    <p
                      data-slot="final-total-idr"
                      className="mt-1 font-heading text-xl font-semibold tabular-nums text-foreground"
                    >
                      {formatRupiah(proposedTotalIdr)}
                    </p>
                  </div>
                  {invoiceNumber ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Nomor Invoice</span>
                      <span className="font-mono font-medium text-foreground">
                        {invoiceNumber}
                      </span>
                    </div>
                  ) : null}
                  {invoiceDueDate ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Jatuh Tempo</span>
                      <span className="font-medium text-foreground tabular-nums">
                        {safeFormatDateWIB(invoiceDueDate)}
                      </span>
                    </div>
                  ) : null}
                  {overdueDays !== null ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Keterlambatan</span>
                      <Badge
                        variant="outline"
                        className="border-destructive/40 bg-destructive/10 text-[11px] tabular-nums text-destructive"
                      >
                        H+{overdueDays}
                      </Badge>
                    </div>
                  ) : null}
                  {reminderCount !== null ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        Pengingat Terkirim
                      </span>
                      <span className="font-medium tabular-nums">
                        {reminderCount} kali
                      </span>
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bukti Kutipan Pasal Verbatim & Grounding Check */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
                <MessageSquareQuote
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                Bukti Kutipan Pasal Kontrak
              </CardTitle>
              <CardDescription className="text-xs">
                Verifikasi grounding terhadap baseline kontrak aktif (
                {contractClauses.length} pasal terindeks).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {revisionSummary ? (
                <div className="rounded-lg border border-border/70 bg-muted/35 p-3 text-xs leading-relaxed text-foreground/90 break-words">
                  <p className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase">
                    Ringkasan Analisis Agen
                  </p>
                  {revisionSummary}
                </div>
              ) : null}

              {citedEvidence.length > 0 ? (
                <div className="space-y-2.5">
                  {citedEvidence.map((evidence, idx) => (
                    <div
                      key={`${evidence.clause_ref ?? "none"}-${idx}`}
                      className={cn(
                        "rounded-lg border p-3 text-xs",
                        evidence.grounding_verified
                          ? "border-border/80 bg-card"
                          : "border-warning/50 bg-warning/10",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-semibold text-foreground break-words">
                          {evidence.clause_ref ?? "Tanpa Nomor Pasal"}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {evidence.confidence_score !== null ? (
                            <Badge
                              variant="outline"
                              className="border-border bg-muted/70 text-[10px] tabular-nums"
                            >
                              Keyakinan{" "}
                              {Math.round(evidence.confidence_score * 100)}%
                            </Badge>
                          ) : null}
                          {evidence.grounding_verified ? (
                            <Badge
                              variant="outline"
                              className="gap-1 border-success/35 bg-success/10 text-[10px] text-success"
                            >
                              <ShieldCheck
                                className="size-3"
                                aria-hidden="true"
                              />
                              Terverifikasi
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="gap-1 border-warning/50 bg-warning/20 text-[10px] text-warning-foreground"
                            >
                              <ShieldX className="size-3" aria-hidden="true" />
                              Klausul Tidak Terverifikasi — Wajib Tinjau Manusia
                            </Badge>
                          )}
                        </div>
                      </div>

                      {evidence.source_title ? (
                        <p className="mt-1 text-[11px] text-muted-foreground break-words">
                          Terkait item: {evidence.source_title}
                        </p>
                      ) : null}

                      {evidence.verbatim_quote ? (
                        <blockquote className="mt-2 rounded-r-md border-l-2 border-primary/40 bg-muted/45 px-2.5 py-2 leading-relaxed text-muted-foreground italic break-words">
                          &ldquo;{evidence.verbatim_quote}&rdquo;
                        </blockquote>
                      ) : null}

                      {evidence.grounding_warning ? (
                        <p className="mt-2 text-[11px] font-medium text-warning-foreground break-words">
                          {evidence.grounding_warning}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border bg-muted/25 p-4 text-center text-xs text-muted-foreground">
                  Tidak ada kutipan pasal spesifik yang dilampirkan pada usulan
                  ini. Pastikan Anda meninjau konteks sebelum menyetujui.
                </div>
              )}

              {agentRun ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
                  <span>
                    Agent Run:{" "}
                    <span className="font-mono text-foreground/80">
                      {agentRun.agent_type}
                    </span>
                  </span>
                  <span className="tabular-nums">
                    {toolLogs.length} log tool tercatat
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* ================= PANEL KANAN: KENDALI & TONE CENTER (7 kolom) ================= */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          {isPending ? (
            <>
              {/* Editor Line Items, Diskon & Tenggat (khusus CHANGE_ORDER) */}
              {isChangeOrder ? (
                <Card className="border border-border/80 ring-0">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
                      <FileText
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      Parameter Change Order
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Sesuaikan estimasi jam, tarif, hapus item (min. 1 item),
                      diskon, dan tenggat baru. Total diperbarui otomatis secara
                      real-time.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      {lineItems.map((item, idx) => {
                        const rowSubtotal = Math.round(
                          Math.max(0, item.estimated_hours) *
                            Math.max(0, Math.round(item.hourly_rate_idr)),
                        );
                        const canRemove = lineItems.length > 1;
                        return (
                          <div
                            key={item.item_id}
                            data-slot={`line-item-${idx}`}
                            className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-sm font-medium text-foreground break-words">
                                  {item.title}
                                </p>
                                {item.description ? (
                                  <p className="text-xs text-muted-foreground break-words">
                                    {item.description}
                                  </p>
                                ) : null}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={!canRemove || isAnySubmitting}
                                onClick={() =>
                                  handleRemoveLineItem(item.item_id)
                                }
                                title={
                                  canRemove
                                    ? "Hapus item ini"
                                    : "Minimal 1 item harus tersisa"
                                }
                                aria-label={`Hapus item ${item.title}`}
                                className="shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-40"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                              <div className="space-y-1">
                                <Label
                                  htmlFor={`hours-${item.item_id}`}
                                  className="text-[11px] text-muted-foreground"
                                >
                                  Estimasi Jam
                                </Label>
                                <Input
                                  id={`hours-${item.item_id}`}
                                  type="number"
                                  min={0}
                                  max={1000}
                                  step={0.5}
                                  value={item.estimated_hours}
                                  disabled={isAnySubmitting}
                                  onChange={(e) =>
                                    handleLineItemChange(
                                      item.item_id,
                                      "estimated_hours",
                                      e.target.value,
                                    )
                                  }
                                  className="h-9 bg-card tabular-nums"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label
                                  htmlFor={`rate-${item.item_id}`}
                                  className="text-[11px] text-muted-foreground"
                                >
                                  Tarif / Jam (IDR)
                                </Label>
                                <Input
                                  id={`rate-${item.item_id}`}
                                  type="number"
                                  min={0}
                                  step={10000}
                                  value={item.hourly_rate_idr}
                                  disabled={isAnySubmitting}
                                  onChange={(e) =>
                                    handleLineItemChange(
                                      item.item_id,
                                      "hourly_rate_idr",
                                      e.target.value,
                                    )
                                  }
                                  className="h-9 bg-card tabular-nums"
                                />
                              </div>

                              <div className="rounded-lg border border-border/60 bg-card px-3 py-1.5 sm:text-right">
                                <p className="text-[10px] text-muted-foreground uppercase">
                                  Subtotal Item
                                </p>
                                <p className="text-sm font-semibold tabular-nums text-foreground">
                                  {formatRupiah(rowSubtotal)}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <Separator />

                    {/* Kontrol Diskon & Tanggal Tenggat Baru */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                      <div className="space-y-1.5 sm:col-span-4">
                        <Label
                          htmlFor="discount-type-select"
                          className="text-xs font-medium"
                        >
                          Jenis Diskon
                        </Label>
                        <Select
                          value={discountType}
                          onValueChange={handleDiscountTypeChange}
                          disabled={isAnySubmitting}
                        >
                          <SelectTrigger
                            id="discount-type-select"
                            className="h-9 w-full bg-card"
                          >
                            <SelectValue placeholder="Pilih diskon" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NONE">Tanpa Diskon</SelectItem>
                            <SelectItem value="FIXED_IDR">
                              Nominal (IDR)
                            </SelectItem>
                            <SelectItem value="PERCENT">
                              Persentase (%)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-4">
                        <Label
                          htmlFor="discount-value-input"
                          className="text-xs font-medium"
                        >
                          {discountType === "PERCENT"
                            ? "Nilai Diskon (%)"
                            : "Nilai Diskon (IDR)"}
                        </Label>
                        <Input
                          id="discount-value-input"
                          type="number"
                          min={0}
                          max={discountType === "PERCENT" ? 100 : undefined}
                          step={discountType === "PERCENT" ? 1 : 50000}
                          disabled={discountType === "NONE" || isAnySubmitting}
                          placeholder={
                            discountType === "PERCENT"
                              ? "Mis. 10"
                              : discountType === "FIXED_IDR"
                                ? "Mis. 400000"
                                : "0"
                          }
                          value={
                            discountType === "NONE" ? "" : discountValueInput
                          }
                          onChange={(e) =>
                            setDiscountValueInput(e.target.value)
                          }
                          className="h-9 bg-card tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-4">
                        <div className="flex items-center justify-between gap-2">
                          <Label
                            htmlFor="new-deadline-input"
                            className="text-xs font-medium"
                          >
                            Tenggat Baru
                          </Label>
                          {newDeadlineDate !== proposedDeadlineDate &&
                          proposedDeadlineDate ? (
                            <button
                              type="button"
                              onClick={() =>
                                setNewDeadlineDate(proposedDeadlineDate)
                              }
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-primary hover:underline"
                            >
                              <RotateCcw className="size-2.5" aria-hidden="true" />
                              Reset
                            </button>
                          ) : null}
                        </div>
                        <Input
                          id="new-deadline-input"
                          type="date"
                          value={newDeadlineDate}
                          disabled={isAnySubmitting}
                          onChange={(e) => setNewDeadlineDate(e.target.value)}
                          className="h-9 bg-card tabular-nums"
                        />
                      </div>
                    </div>

                    {liveTotals ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
                        <span className="text-muted-foreground">
                          Subtotal {formatRupiah(liveTotals.subtotalBeforeDiscountIdr)}
                          {liveTotals.discountIdr > 0
                            ? ` − Diskon ${formatRupiah(liveTotals.discountIdr)}`
                            : ""}
                          <span aria-hidden="true"> · </span>
                          +{liveTotals.addedWorkdays} hari kerja
                        </span>
                        <span className="font-heading text-sm font-semibold tabular-nums text-foreground">
                          Total Final: {formatRupiah(liveTotals.finalTotalAmountIdr)}
                        </span>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              {/* Tone Negotiation Center */}
              <Card className="border border-border/80 ring-0">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 font-heading text-base font-semibold">
                    <Sparkles
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    Tone Negotiation Center
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Pilih 1 dari 3 nada diplomatis Bahasa Indonesia (instan dari
                    cache tanpa memanggil API), lalu sunting pesan bebas sebelum
                    disetujui.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Segmented Tone Switcher */}
                  <div
                    role="group"
                    aria-label="Pilih nada bahasa email"
                    className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                  >
                    {TONE_META.map((tone) => {
                      const isActive = selectedTone === tone.key;
                      return (
                        <button
                          key={tone.key}
                          type="button"
                          data-slot={`tone-btn-${tone.key}`}
                          aria-pressed={isActive}
                          disabled={isAnySubmitting}
                          onClick={() => handleToneClick(tone.key)}
                          className={cn(
                            "rounded-xl border px-3 py-2.5 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
                            isActive
                              ? "border-primary bg-primary/10 text-foreground shadow-xs"
                              : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">
                              {tone.label}
                            </span>
                            {isActive ? (
                              <Check
                                className="size-3.5 text-primary"
                                aria-hidden="true"
                              />
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                            {tone.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Guard konfirmasi dirty edit */}
                  {pendingTone ? (
                    <div
                      role="alertdialog"
                      aria-label="Konfirmasi penggantian nada bahasa"
                      data-slot="tone-dirty-guard"
                      className="flex flex-col gap-3 rounded-xl border border-warning/50 bg-warning/15 p-3.5 text-xs text-warning-foreground sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <p className="leading-relaxed">
                          Anda sudah menyunting draf pesan secara manual.
                          Mengganti nada ke{" "}
                          <strong>{TONE_LABEL_MAP[pendingTone]}</strong> akan
                          menimpa suntingan Anda.
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setPendingTone(null)}
                          className="h-8 bg-card text-xs text-foreground"
                        >
                          Batal
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          data-slot="confirm-tone-overwrite"
                          onClick={() => applyToneSwitch(pendingTone)}
                          className="h-8 text-xs"
                        >
                          Ganti &amp; Timpa
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Editor Subjek */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor="final-message-subject"
                        className="text-xs font-medium"
                      >
                        Subjek Email
                      </Label>
                      <span
                        className={cn(
                          "text-[11px] tabular-nums",
                          subject.length > MAX_SUBJECT_LENGTH
                            ? "text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {subject.length}/{MAX_SUBJECT_LENGTH}
                      </span>
                    </div>
                    <Input
                      id="final-message-subject"
                      maxLength={MAX_SUBJECT_LENGTH}
                      value={subject}
                      disabled={isAnySubmitting}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Subjek email untuk klien..."
                      className="h-9 bg-card"
                    />
                  </div>

                  {/* Editor Isi Email */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor="final-message-body"
                        className="text-xs font-medium"
                      >
                        Isi Pesan Email
                        {isMessageDirty ? (
                          <Badge
                            variant="outline"
                            className="ml-2 border-warning/45 bg-warning/20 text-[10px] font-normal text-warning-foreground"
                          >
                            Disunting manual
                          </Badge>
                        ) : null}
                      </Label>
                      <span
                        className={cn(
                          "text-[11px] tabular-nums",
                          body.length > MAX_BODY_LENGTH
                            ? "text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {body.length}/{MAX_BODY_LENGTH}
                      </span>
                    </div>
                    <Textarea
                      id="final-message-body"
                      maxLength={MAX_BODY_LENGTH}
                      value={body}
                      disabled={isAnySubmitting}
                      onChange={(e) => setBody(e.target.value)}
                      rows={10}
                      placeholder="Tulis atau sesuaikan isi email kepada klien..."
                      className="min-h-52 resize-y bg-card text-sm leading-relaxed"
                    />
                  </div>

                  {actionError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
                    >
                      <XCircle
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="break-words">{actionError}</p>
                    </div>
                  ) : null}

                  <Separator />

                  {/* 3 Tombol Aksi Utama */}
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        data-slot="approve-execute-btn"
                        disabled={isAnySubmitting}
                        onClick={handleApprove}
                        className="h-10 gap-2 px-5"
                      >
                        {isApproving ? (
                          <Loader2
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                        )}
                        {isApproving ? "Memproses..." : "Approve & Execute"}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        data-slot="request-revision-btn"
                        disabled={isAnySubmitting}
                        onClick={() => {
                          setFeedbackError(null);
                          setRejectDialogOpen(true);
                        }}
                        className="h-10 gap-2"
                      >
                        <RefreshCw className="size-4" aria-hidden="true" />
                        Minta Agen Revisi
                      </Button>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      data-slot="dismiss-approval-btn"
                      disabled={isAnySubmitting}
                      onClick={() => setDismissDialogOpen(true)}
                      className="h-10 gap-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Ban className="size-4" aria-hidden="true" />
                      Batalkan Permanen
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            /* Tampilan Read-Only setelah keputusan final */
            <Card className="border border-border/80 ring-0">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="font-heading text-base font-semibold">
                    Keputusan Final Tercatat
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className={cn("text-xs", statusMeta.className)}
                  >
                    {statusMeta.label}
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  {approval.decided_at
                    ? `Diputuskan pada ${safeFormatDateTimeWIB(approval.decided_at)}.`
                    : "Status keputusan telah dikunci dan tidak dapat diubah."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {/* Bila REVISED: feedback & tautan versi baru */}
                {approval.status === "REVISED" ? (
                  <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                    <p className="text-xs font-semibold text-primary uppercase">
                      Umpan Balik Revisi Anda
                    </p>
                    <p className="text-sm leading-relaxed text-foreground break-words">
                      {approval.human_feedback
                        ? `"${approval.human_feedback}"`
                        : "Tidak ada catatan umpan balik."}
                    </p>
                    {childVersion ? (
                      <Button asChild size="sm" className="gap-1.5">
                        <Link href={`/approvals/${childVersion.id}`}>
                          Buka Versi Revisi v{childVersion.version}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {/* Bila REJECTED: alasan pembatalan */}
                {approval.status === "REJECTED" ? (
                  <div className="space-y-1.5 rounded-xl border border-border bg-muted/45 p-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      Alasan Pembatalan
                    </p>
                    <p className="text-sm leading-relaxed text-foreground break-words">
                      {approval.human_feedback ||
                        "Dibatalkan permanen oleh pengguna tanpa alasan tambahan."}
                    </p>
                  </div>
                ) : null}

                {/* Rincian Line Items Final */}
                {finalTotalsReadOnly && finalTotalsReadOnly.items.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      Rincian Item {approval.status === "APPROVED" ? "Final" : "Usulan"}
                    </p>
                    <div className="space-y-2">
                      {finalTotalsReadOnly.totals.lineItemsWithSubtotals.map(
                        (item) => (
                          <div
                            key={item.item_id}
                            className="flex flex-col justify-between gap-1 rounded-lg border border-border/70 bg-muted/25 p-3 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-foreground break-words">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {item.estimated_hours} jam ×{" "}
                                {formatRupiah(item.hourly_rate_idr)}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                              {formatRupiah(item.subtotal_idr)}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                ) : null}

                {/* Pesan Final & Nada Bahasa */}
                {readOnlyMessage &&
                (readOnlyMessage.subject || readOnlyMessage.body) ? (
                  <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase">
                        Pesan Final
                      </p>
                      {approval.selected_tone ? (
                        <Badge variant="outline" className="text-[11px]">
                          Nada: {TONE_LABEL_MAP[approval.selected_tone]}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] text-muted-foreground">
                        Subjek
                      </p>
                      <p className="text-sm font-semibold text-foreground break-words">
                        {readOnlyMessage.subject}
                      </p>
                    </div>
                    <Separator />
                    <div className="space-y-1">
                      <p className="text-[11px] text-muted-foreground">
                        Isi Pesan
                      </p>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground/90 break-words sm:text-sm">
                        {readOnlyMessage.body}
                      </p>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Dialog: Minta Agen Revisi (Reject with Feedback) */}
      <Dialog
        open={rejectDialogOpen}
        onOpenChange={(open) => {
          if (isRejecting) return;
          setRejectDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Minta Agen Revisi
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Tulis arahan revisi spesifik (minimal {MIN_FEEDBACK_LENGTH}{" "}
              karakter). Versi v{approval.version} akan ditandai sebagai{" "}
              <strong>Direvisi</strong> dan agen akan menyusun draf baru v
              {approval.version + 1} di antrean HITL.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="revision-feedback-textarea" className="text-xs font-medium">
                Umpan Balik Revisi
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
              placeholder="Contoh: Keluarkan item revisi minor dan beri diskon Rp 300.000 pada fitur baru."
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
              {isRejecting ? "Menyusun Revisi..." : "Kirim Feedback & Revisi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Batalkan Permanen (Dismiss) */}
      <Dialog
        open={dismissDialogOpen}
        onOpenChange={(open) => {
          if (isDismissing) return;
          setDismissDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold">
              Batalkan Permanen?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Usulan v{approval.version} akan ditandai{" "}
              <strong>Dibatalkan (REJECTED)</strong>. Tidak ada Change Order,
              Invoice, tautan pembayaran, maupun email yang akan dibuat atau
              dikirim.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="dismiss-reason-textarea" className="text-xs font-medium">
                Alasan Pembatalan (Opsional)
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
              placeholder="Mis. Klien membatalkan permintaan tambahan."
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
              {isDismissing ? "Membatalkan..." : "Ya, Batalkan Permanen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
