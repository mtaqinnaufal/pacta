"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  Highlighter as HighlighterIcon,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  ShieldBan,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Stamp } from "@/components/motion/stamp";
import { ContractStatusBadge } from "@/components/projects/contract-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { WIZARD_COPY, humanizeApiError } from "@/lib/copy/labels";
import { formatRupiah } from "@/lib/format";
import {
  lockContractSchema,
  type DeliverableClause,
  type ExclusionClause,
  type ParsedContract,
  type PaymentTermClause,
  type RawClause,
} from "@/lib/schemas/contract";
import { cn } from "@/lib/utils";

type KeyedDeliverable = DeliverableClause & { _key: string };
type KeyedExclusion = ExclusionClause & { _key: string };
type KeyedPaymentTerm = {
  _key: string;
  milestone_name: string;
  amount_idr: string;
  due_date_rule: string;
  verbatim_quote: string;
};
type KeyedRawClause = RawClause & { _key: string };

export interface ClauseVerificationEditorProps {
  projectId: string;
  projectName: string;
  clientName: string;
  contractId: string;
  rawText: string;
  initialParsed: ParsedContract;
  hourlyRateMissing: boolean;
  suggestedHourlyRateIdr: number | null;
  revisionLimitMissing: boolean;
  onBack: () => void;
}

type LockResponse = {
  error?: string;
  clauses_count?: number;
  contract?: {
    id: string;
    status: string;
  };
};

function parseNullableNonNegInt(raw: string): number | null | "invalid" {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) return "invalid";
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return "invalid";
  return parsed;
}

export function ClauseVerificationEditor({
  projectId,
  projectName,
  clientName,
  contractId,
  rawText,
  initialParsed,
  hourlyRateMissing,
  suggestedHourlyRateIdr,
  revisionLimitMissing,
  onBack,
}: ClauseVerificationEditorProps) {
  const router = useRouter();
  const keyCounter = useRef(0);

  function nextKey(prefix: string): string {
    keyCounter.current += 1;
    return `${prefix}-${keyCounter.current}`;
  }

  const [mobilePane, setMobilePane] = useState<"document" | "editor">("editor");
  const [copiedText, setCopiedText] = useState(false);
  const [showRawClauses, setShowRawClauses] = useState(
    initialParsed.raw_clauses.length <= 6,
  );
  const [locking, setLocking] = useState(false);
  const [lockedStampVisible, setLockedStampVisible] = useState(false);
  const [highlightedQuote, setHighlightedQuote] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const markRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!highlightedQuote) return;
    const el = markRef.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedQuote, mobilePane]);

  function handleHighlightClause(quote: string) {
    const trimmed = quote.trim();
    if (!trimmed) return;
    setHighlightedQuote(trimmed);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobilePane("document");
    }
  }

  const [revisionLimit, setRevisionLimit] = useState<string>(
    initialParsed.revision_limit !== null
      ? String(initialParsed.revision_limit)
      : "",
  );
  const [revisionRuleQuote, setRevisionRuleQuote] = useState<string>(
    initialParsed.revision_rule_quote ?? "",
  );

  const hasSuggestedRate =
    hourlyRateMissing &&
    typeof suggestedHourlyRateIdr === "number" &&
    suggestedHourlyRateIdr >= 0;

  const [overtimeRate, setOvertimeRate] = useState<string>(
    initialParsed.overtime_hourly_rate_idr !== null
      ? String(initialParsed.overtime_hourly_rate_idr)
      : hasSuggestedRate
        ? String(suggestedHourlyRateIdr)
        : "",
  );
  const [overtimeRateQuote, setOvertimeRateQuote] = useState<string>(
    initialParsed.overtime_rate_quote ?? "",
  );

  const [deliverables, setDeliverables] = useState<KeyedDeliverable[]>(() =>
    initialParsed.deliverables.map((item, idx) => ({
      ...item,
      _key: `del-${idx}`,
    })),
  );
  const [exclusions, setExclusions] = useState<KeyedExclusion[]>(() =>
    initialParsed.exclusions.map((item, idx) => ({
      ...item,
      _key: `exc-${idx}`,
    })),
  );
  const [paymentTerms, setPaymentTerms] = useState<KeyedPaymentTerm[]>(() =>
    initialParsed.payment_terms.map((item, idx) => ({
      _key: `pay-${idx}`,
      milestone_name: item.milestone_name,
      amount_idr: String(item.amount_idr ?? 0),
      due_date_rule: item.due_date_rule,
      verbatim_quote: item.verbatim_quote,
    })),
  );
  const [rawClauses, setRawClauses] = useState<KeyedRawClause[]>(() =>
    initialParsed.raw_clauses.map((item, idx) => ({
      ...item,
      _key: `raw-${idx}`,
    })),
  );

  const parsedOvertimePreview = parseNullableNonNegInt(overtimeRate);
  const parsedRevisionPreview = parseNullableNonNegInt(revisionLimit);

  async function handleCopyRawText() {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopiedText(true);
      toast.success("Teks dokumen asli disalin.");
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast.error("Gagal menyalin teks. Salin manual dari panel dokumen.");
    }
  }

  function updateDeliverable(
    key: string,
    field: keyof DeliverableClause,
    value: string,
  ) {
    setDeliverables((prev) =>
      prev.map((item) => (item._key === key ? { ...item, [field]: value } : item)),
    );
  }

  function updateExclusion(
    key: string,
    field: keyof ExclusionClause,
    value: string,
  ) {
    setExclusions((prev) =>
      prev.map((item) => (item._key === key ? { ...item, [field]: value } : item)),
    );
  }

  function updatePaymentTerm(
    key: string,
    field: keyof Omit<KeyedPaymentTerm, "_key">,
    value: string,
  ) {
    setPaymentTerms((prev) =>
      prev.map((item) => (item._key === key ? { ...item, [field]: value } : item)),
    );
  }

  function updateRawClause(key: string, field: keyof RawClause, value: string) {
    setRawClauses((prev) =>
      prev.map((item) => (item._key === key ? { ...item, [field]: value } : item)),
    );
  }

  async function handleLockBaseline() {
    if (locking) return;
    setErrorMessage(null);

    if (parsedRevisionPreview === "invalid") {
      const msg = "Kuota revisi harus berupa bilangan bulat 0 atau lebih.";
      setErrorMessage(msg);
      toast.error(msg);
      setMobilePane("editor");
      return;
    }

    if (parsedOvertimePreview === "invalid") {
      const msg =
        "Tarif lembur per jam harus berupa bilangan bulat (IDR) 0 atau lebih.";
      setErrorMessage(msg);
      toast.error(msg);
      setMobilePane("editor");
      return;
    }

    const mappedPaymentTerms: PaymentTermClause[] = [];
    for (let i = 0; i < paymentTerms.length; i++) {
      const term = paymentTerms[i];
      const amountParsed = parseNullableNonNegInt(term.amount_idr);
      if (amountParsed === "invalid") {
        const msg = `Nominal termin pembayaran #${i + 1} harus berupa bilangan bulat 0 atau lebih.`;
        setErrorMessage(msg);
        toast.error(msg);
        setMobilePane("editor");
        return;
      }
      mappedPaymentTerms.push({
        milestone_name: term.milestone_name.trim(),
        amount_idr: amountParsed ?? 0,
        due_date_rule: term.due_date_rule.trim(),
        verbatim_quote: term.verbatim_quote.trim(),
      });
    }

    const payload = {
      project_id: projectId,
      contract_id: contractId,
      revision_limit: parsedRevisionPreview,
      revision_rule_quote: revisionRuleQuote.trim() || null,
      overtime_hourly_rate_idr: parsedOvertimePreview,
      overtime_rate_quote: overtimeRateQuote.trim() || null,
      deliverables: deliverables.map((item) => ({
        clause_ref: item.clause_ref.trim(),
        title: item.title.trim(),
        description: item.description.trim(),
        verbatim_quote: item.verbatim_quote.trim(),
      })),
      exclusions: exclusions.map((item) => ({
        clause_ref: item.clause_ref.trim(),
        description: item.description.trim(),
        verbatim_quote: item.verbatim_quote.trim(),
      })),
      payment_terms: mappedPaymentTerms,
      raw_clauses: rawClauses.map((item) => ({
        clause_ref: item.clause_ref.trim(),
        title: item.title.trim(),
        verbatim_quote: item.verbatim_quote.trim(),
      })),
    };

    const validation = lockContractSchema.safeParse(payload);
    if (!validation.success) {
      const msg =
        validation.error.issues[0]?.message ??
        "Periksa kembali isian klausul yang belum lengkap.";
      setErrorMessage(msg);
      toast.error(msg);
      setMobilePane("editor");
      return;
    }

    setLocking(true);
    try {
      const response = await fetch("/api/contracts/lock", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(validation.data),
      });

      const data = (await response.json().catch(() => null)) as LockResponse | null;

      if (!response.ok) {
        const msg = humanizeApiError(
          data?.error,
          "Belum bisa mengunci kontrak. Coba sekali lagi.",
        );
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      setLockedStampVisible(true);
      toast.success(
        `Kontrak berhasil dikunci (${data?.clauses_count ?? 0} pasal aktif).`,
      );
      window.setTimeout(() => {
        router.push(`/projects/${projectId}`);
        router.refresh();
      }, 750);
    } catch {
      const msg =
        "Belum bisa terhubung ke server saat mengunci kontrak. Coba lagi.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLocking(false);
    }
  }

  const totalExtractedCount =
    deliverables.length +
    exclusions.length +
    paymentTerms.length +
    rawClauses.length;

  return (
    <div className="space-y-5">
      {/* Bar Header Verifikasi */}
      <Card className="border border-border/80 ring-0">
        <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <ContractStatusBadge status="DRAFT" />
              <Badge
                variant="outline"
                className="border-primary/25 bg-primary/5 text-[11px] text-primary"
              >
                <Sparkles className="size-3" aria-hidden="true" />
                {totalExtractedCount} item terdeteksi
              </Badge>
            </div>
            <h2 className="truncate font-heading text-lg font-semibold text-foreground">
              {projectName}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              Klien: {clientName} · {WIZARD_COPY.lockHint}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onBack}
              disabled={locking}
              className="h-9"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Kembali
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={handleLockBaseline}
              disabled={locking}
              className="h-9 px-4"
            >
              {locking ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Lock className="size-4" aria-hidden="true" />
              )}
              {locking ? WIZARD_COPY.lockingButton : WIZARD_COPY.lockButton}
            </Button>
          </div>
        </CardContent>
      </Card>

      {lockedStampVisible ? (
        <div
          role="status"
          className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-success/40 bg-success/10 p-5 text-center sm:flex-row sm:justify-between sm:text-left"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-success text-success-foreground">
              <Lock className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-sm font-bold text-foreground">
                Kontrak berhasil dikunci
              </p>
              <p className="text-xs text-muted-foreground">
                {WIZARD_COPY.lockHint} Membuka halaman proyek…
              </p>
            </div>
          </div>
          <Stamp label="Kontrak terkunci" size="sm" />
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">{errorMessage}</p>
        </div>
      ) : null}

      {/* Mobile Tabs (< 1024px) */}
      <div
        role="tablist"
        aria-label="Tampilan verifikasi kontrak"
        className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "document"}
          onClick={() => setMobilePane("document")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            mobilePane === "document"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <FileText className="size-3.5 shrink-0" aria-hidden="true" />
          Dokumen Asli
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "editor"}
          onClick={() => setMobilePane("editor")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            mobilePane === "editor"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <ListChecks className="size-3.5 shrink-0" aria-hidden="true" />
          Hasil Ekstraksi
        </button>
      </div>

      {/* Split-Screen Desktop (>= 1024px) / Single Tab Pane Mobile */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Panel Kiri: Dokumen Asli */}
        <div
          className={cn(
            "min-w-0 lg:sticky lg:top-6",
            mobilePane === "document" ? "block" : "hidden lg:block",
          )}
        >
          <Card className="border border-border/80 ring-0">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <CardTitle className="font-heading text-sm font-semibold">
                      Dokumen Kontrak Asli
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    {rawText.length.toLocaleString("id-ID")} karakter · Cocokkan
                    dengan kutipan pasal di sebelah kanan.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={handleCopyRawText}
                  aria-label="Salin teks dokumen asli"
                  title="Salin teks"
                  className="shrink-0"
                >
                  {copiedText ? (
                    <Check className="size-3.5 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[65dvh] overflow-y-auto px-4 py-4 lg:max-h-[calc(100dvh-13rem)]">
                <HighlightedContractText
                  rawText={rawText}
                  activeQuote={highlightedQuote}
                  markRef={markRef}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Panel Kanan: Editor Interaktif Hasil Ekstraksi */}
        <div
          className={cn(
            "min-w-0 space-y-4",
            mobilePane === "editor" ? "block" : "hidden lg:block",
          )}
        >
          {/* 1. Aturan Revisi & Tarif Ekstra (termasuk AC-4 fallback) */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Aturan Revisi &amp; Tarif Lembur
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Aturan ini dipakai Pacta saat menghitung biaya tambahan dan sisa
                jatah revisi.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Jatah Revisi */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="verify-revision-limit">
                    Batas maksimal revisi
                  </Label>
                  {revisionLimitMissing || revisionLimit.trim() === "" ? (
                    <Badge
                      variant="outline"
                      data-testid="badge-revision-missing"
                      className="border-warning/45 bg-warning/20 text-[11px] text-warning-foreground"
                    >
                      <AlertTriangle className="size-3" aria-hidden="true" />
                      Tidak ditemukan di kontrak
                    </Badge>
                  ) : null}
                </div>
                <Input
                  id="verify-revision-limit"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  placeholder="Contoh: 2"
                  value={revisionLimit}
                  onChange={(e) => setRevisionLimit(e.target.value)}
                  disabled={locking}
                />
                <div className="space-y-1">
                  <Label
                    htmlFor="verify-revision-quote"
                    className="text-[11px] text-muted-foreground"
                  >
                    Kutipan aturan revisi dari kontrak (opsional)
                  </Label>
                  <Textarea
                    id="verify-revision-quote"
                    rows={2}
                    placeholder="Salin kalimat aturan revisi dari dokumen asli"
                    value={revisionRuleQuote}
                    onChange={(e) => setRevisionRuleQuote(e.target.value)}
                    disabled={locking}
                    className="text-xs"
                  />
                </div>
              </div>

              <Separator />

              {/* Tarif Lembur / Ekstra per Jam (AC-4) */}
              <div
                className={cn(
                  "space-y-2 rounded-lg p-3",
                  hourlyRateMissing
                    ? "border border-warning/45 bg-warning/10"
                    : "border border-transparent p-0",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="verify-overtime-rate">
                    Tarif ekstra / lembur per jam (IDR)
                  </Label>
                  {hourlyRateMissing ? (
                    <Badge
                      variant="outline"
                      data-testid="badge-hourly-rate-missing"
                      className="border-warning/50 bg-warning/25 text-[11px] text-warning-foreground"
                    >
                      <AlertTriangle className="size-3" aria-hidden="true" />
                      Tidak ditemukan di kontrak
                    </Badge>
                  ) : null}
                </div>
                <Input
                  id="verify-overtime-rate"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={5000}
                  placeholder="Contoh: 250000"
                  value={overtimeRate}
                  onChange={(e) => setOvertimeRate(e.target.value)}
                  disabled={locking}
                  className={cn(hourlyRateMissing ? "bg-background" : "")}
                />
                {typeof parsedOvertimePreview === "number" ? (
                  <p className="text-[11px] font-medium text-foreground/80">
                    Pratinjau: {formatRupiah(parsedOvertimePreview)}/jam
                  </p>
                ) : null}
                {hasSuggestedRate ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <p className="text-[11px] leading-relaxed text-warning-foreground">
                      Diisi otomatis dari tarif bawaan di Pengaturan (
                      {formatRupiah(suggestedHourlyRateIdr)}/jam). Periksa dulu
                      sebelum mengunci kontrak.
                    </p>
                    {overtimeRate !== String(suggestedHourlyRateIdr) ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          setOvertimeRate(String(suggestedHourlyRateIdr))
                        }
                        disabled={locking}
                      >
                        <RotateCcw className="size-3" aria-hidden="true" />
                        Pakai saran profil
                      </Button>
                    ) : null}
                  </div>
                ) : hourlyRateMissing ? (
                  <p className="text-[11px] leading-relaxed text-warning-foreground">
                    Isi tarif lembur per jam secara manual atau atur tarif
                    default di halaman Pengaturan.
                  </p>
                ) : null}

                <div className="space-y-1 pt-1">
                  <Label
                    htmlFor="verify-overtime-quote"
                    className="text-[11px] text-muted-foreground"
                  >
                    Kutipan tarif tambahan dari kontrak (opsional)
                  </Label>
                  <Textarea
                    id="verify-overtime-quote"
                    rows={2}
                    placeholder="Kosongkan jika tarif berasal dari profil default"
                    value={overtimeRateQuote}
                    onChange={(e) => setOvertimeRateQuote(e.target.value)}
                    disabled={locking}
                    className={cn(
                      "text-xs",
                      hourlyRateMissing ? "bg-background" : "",
                    )}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Deliverables */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <CardTitle className="font-heading text-base font-semibold">
                    Hasil kerja ({deliverables.length})
                  </CardTitle>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDeliverables((prev) => [
                      ...prev,
                      {
                        _key: nextKey("del"),
                        clause_ref: "",
                        title: "",
                        description: "",
                        verbatim_quote: "",
                      },
                    ])
                  }
                  disabled={locking}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah hasil kerja
                </Button>
              </div>
              <CardDescription className="text-xs">
                Daftar hasil kerja yang termasuk dalam ruang lingkup kerja
                kontrak.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {deliverables.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                  Belum ada hasil kerja. Klik &ldquo;Tambah hasil kerja&rdquo;
                  untuk menambahkannya secara manual.
                </p>
              ) : (
                deliverables.map((item, idx) => (
                  <div
                    key={item._key}
                    className="space-y-3 rounded-[14px] border border-border/80 bg-muted/20 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        Hasil kerja #{idx + 1}
                      </Badge>
                      <div className="flex items-center gap-1">
                        {item.verbatim_quote.trim() ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              handleHighlightClause(item.verbatim_quote)
                            }
                            className="h-7 gap-1 text-[11px] text-primary hover:bg-accent"
                          >
                            <HighlighterIcon
                              className="size-3"
                              aria-hidden="true"
                            />
                            Sorot
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Hapus hasil kerja ${idx + 1}`}
                          onClick={() =>
                            setDeliverables((prev) =>
                              prev.filter((d) => d._key !== item._key),
                            )
                          }
                          disabled={locking}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-ref`}
                          className="text-[11px] text-muted-foreground"
                        >
                          No. Pasal
                        </Label>
                        <Input
                          id={`${item._key}-ref`}
                          placeholder="Pasal 1.1"
                          value={item.clause_ref}
                          onChange={(e) =>
                            updateDeliverable(
                              item._key,
                              "clause_ref",
                              e.target.value,
                            )
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-title`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Judul hasil kerja *
                        </Label>
                        <Input
                          id={`${item._key}-title`}
                          placeholder="Judul singkat hasil kerja"
                          value={item.title}
                          onChange={(e) =>
                            updateDeliverable(item._key, "title", e.target.value)
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${item._key}-desc`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Deskripsi
                      </Label>
                      <Textarea
                        id={`${item._key}-desc`}
                        rows={2}
                        value={item.description}
                        onChange={(e) =>
                          updateDeliverable(
                            item._key,
                            "description",
                            e.target.value,
                          )
                        }
                        disabled={locking}
                        className="bg-background text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${item._key}-quote`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Kutipan dari kontrak
                      </Label>
                      <Textarea
                        id={`${item._key}-quote`}
                        rows={2}
                        value={item.verbatim_quote}
                        onChange={(e) =>
                          updateDeliverable(
                            item._key,
                            "verbatim_quote",
                            e.target.value,
                          )
                        }
                        disabled={locking}
                        className="bg-background text-xs"
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* 3. Exclusions */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldBan
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <CardTitle className="font-heading text-base font-semibold">
                    Tidak termasuk ({exclusions.length})
                  </CardTitle>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setExclusions((prev) => [
                      ...prev,
                      {
                        _key: nextKey("exc"),
                        clause_ref: "",
                        description: "",
                        verbatim_quote: "",
                      },
                    ])
                  }
                  disabled={locking}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah pengecualian
                </Button>
              </div>
              <CardDescription className="text-xs">
                Pekerjaan yang secara jelas tidak termasuk dalam kontrak awal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {exclusions.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                  Belum ada pengecualian yang terdeteksi. Tambahkan kalau ada
                  batasan pekerjaan di kontrak.
                </p>
              ) : (
                exclusions.map((item, idx) => (
                  <div
                    key={item._key}
                    className="space-y-3 rounded-[14px] border border-border/80 bg-muted/20 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        Tidak termasuk #{idx + 1}
                      </Badge>
                      <div className="flex items-center gap-1">
                        {item.verbatim_quote.trim() ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              handleHighlightClause(item.verbatim_quote)
                            }
                            className="h-7 gap-1 text-[11px] text-primary hover:bg-accent"
                          >
                            <HighlighterIcon
                              className="size-3"
                              aria-hidden="true"
                            />
                            Sorot
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Hapus pengecualian ${idx + 1}`}
                          onClick={() =>
                            setExclusions((prev) =>
                              prev.filter((d) => d._key !== item._key),
                            )
                          }
                          disabled={locking}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-ref`}
                          className="text-[11px] text-muted-foreground"
                        >
                          No. Pasal
                        </Label>
                        <Input
                          id={`${item._key}-ref`}
                          placeholder="Pasal 2.1"
                          value={item.clause_ref}
                          onChange={(e) =>
                            updateExclusion(
                              item._key,
                              "clause_ref",
                              e.target.value,
                            )
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-desc`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Hal yang tidak termasuk *
                        </Label>
                        <Input
                          id={`${item._key}-desc`}
                          placeholder="Hal yang dikecualikan"
                          value={item.description}
                          onChange={(e) =>
                            updateExclusion(
                              item._key,
                              "description",
                              e.target.value,
                            )
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${item._key}-quote`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Kutipan dari kontrak
                      </Label>
                      <Textarea
                        id={`${item._key}-quote`}
                        rows={2}
                        value={item.verbatim_quote}
                        onChange={(e) =>
                          updateExclusion(
                            item._key,
                            "verbatim_quote",
                            e.target.value,
                          )
                        }
                        disabled={locking}
                        className="bg-background text-xs"
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* 4. Termin Pembayaran */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="size-4 text-primary" aria-hidden="true" />
                  <CardTitle className="font-heading text-base font-semibold">
                    Termin Pembayaran ({paymentTerms.length})
                  </CardTitle>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPaymentTerms((prev) => [
                      ...prev,
                      {
                        _key: nextKey("pay"),
                        milestone_name: "",
                        amount_idr: "0",
                        due_date_rule: "",
                        verbatim_quote: "",
                      },
                    ])
                  }
                  disabled={locking}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah Termin
                </Button>
              </div>
              <CardDescription className="text-xs">
                Jadwal pembayaran dan nominal setiap termin sesuai kontrak.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {paymentTerms.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                  Belum ada termin pembayaran yang terdeteksi.
                </p>
              ) : (
                paymentTerms.map((item, idx) => (
                  <div
                    key={item._key}
                    className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        Termin #{idx + 1}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Hapus termin ${idx + 1}`}
                        onClick={() =>
                          setPaymentTerms((prev) =>
                            prev.filter((d) => d._key !== item._key),
                          )
                        }
                        disabled={locking}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-name`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Nama Termin *
                        </Label>
                        <Input
                          id={`${item._key}-name`}
                          placeholder="Contoh: Uang Muka (50%)"
                          value={item.milestone_name}
                          onChange={(e) =>
                            updatePaymentTerm(
                              item._key,
                              "milestone_name",
                              e.target.value,
                            )
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-amount`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Nominal (IDR)
                        </Label>
                        <Input
                          id={`${item._key}-amount`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={item.amount_idr}
                          onChange={(e) =>
                            updatePaymentTerm(
                              item._key,
                              "amount_idr",
                              e.target.value,
                            )
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${item._key}-due`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Aturan Jatuh Tempo
                      </Label>
                      <Input
                        id={`${item._key}-due`}
                        placeholder="Contoh: Maks. 3 hari kerja setelah penandatanganan"
                        value={item.due_date_rule}
                        onChange={(e) =>
                          updatePaymentTerm(
                            item._key,
                            "due_date_rule",
                            e.target.value,
                          )
                        }
                        disabled={locking}
                        className="bg-background text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${item._key}-quote`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Kutipan dari kontrak
                      </Label>
                      <Textarea
                        id={`${item._key}-quote`}
                        rows={2}
                        value={item.verbatim_quote}
                        onChange={(e) =>
                          updatePaymentTerm(
                            item._key,
                            "verbatim_quote",
                            e.target.value,
                          )
                        }
                        disabled={locking}
                        className="bg-background text-xs"
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* 5. Indeks Semua Pasal (Raw Clauses) */}
          <Card className="border border-border/80 ring-0">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowRawClauses((prev) => !prev)}
                  className="flex items-center gap-2 text-left outline-none focus-visible:underline"
                  aria-expanded={showRawClauses}
                >
                  <BookOpen
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <CardTitle className="font-heading text-base font-semibold">
                    Indeks Semua Pasal ({rawClauses.length})
                  </CardTitle>
                  {showRawClauses ? (
                    <ChevronUp
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowRawClauses(true);
                    setRawClauses((prev) => [
                      ...prev,
                      {
                        _key: nextKey("raw"),
                        clause_ref: "",
                        title: "",
                        verbatim_quote: "",
                      },
                    ]);
                  }}
                  disabled={locking}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Tambah Pasal
                </Button>
              </div>
              <CardDescription className="text-xs">
                Rujukan pasal lengkap untuk verifikasi kutipan oleh agen audit.
              </CardDescription>
            </CardHeader>
            {showRawClauses ? (
              <CardContent className="space-y-3">
                {rawClauses.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                    Belum ada indeks pasal.
                  </p>
                ) : (
                  rawClauses.map((item, idx) => (
                    <div
                      key={item._key}
                      className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          Pasal #{idx + 1}
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Hapus pasal ${idx + 1}`}
                          onClick={() =>
                            setRawClauses((prev) =>
                              prev.filter((d) => d._key !== item._key),
                            )
                          }
                          disabled={locking}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`${item._key}-ref`}
                            className="text-[11px] text-muted-foreground"
                          >
                            No. Pasal
                          </Label>
                          <Input
                            id={`${item._key}-ref`}
                            placeholder="Pasal 1"
                            value={item.clause_ref}
                            onChange={(e) =>
                              updateRawClause(
                                item._key,
                                "clause_ref",
                                e.target.value,
                              )
                            }
                            disabled={locking}
                            className="bg-background text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor={`${item._key}-title`}
                            className="text-[11px] text-muted-foreground"
                          >
                            Judul Pasal
                          </Label>
                          <Input
                            id={`${item._key}-title`}
                            placeholder="Judul pasal"
                            value={item.title}
                            onChange={(e) =>
                              updateRawClause(item._key, "title", e.target.value)
                            }
                            disabled={locking}
                            className="bg-background text-xs"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${item._key}-quote`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Isi pasal *
                        </Label>
                        <Textarea
                          id={`${item._key}-quote`}
                          rows={3}
                          value={item.verbatim_quote}
                          onChange={(e) =>
                            updateRawClause(
                              item._key,
                              "verbatim_quote",
                              e.target.value,
                            )
                          }
                          disabled={locking}
                          className="bg-background text-xs"
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            ) : null}
          </Card>

          {/* Tombol Aksi Bawah */}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={onBack}
              disabled={locking}
              className="h-10 rounded-full px-4"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Kembali ke kontrak
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={handleLockBaseline}
              disabled={locking}
              className="h-10 rounded-full px-5 font-semibold"
            >
              {locking ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Lock className="size-4" aria-hidden="true" />
              )}
              {locking ? WIZARD_COPY.lockingButton : WIZARD_COPY.lockButton}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function HighlightedContractText({
  rawText,
  activeQuote,
  markRef,
}: {
  rawText: string;
  activeQuote: string;
  markRef: React.RefObject<HTMLElement | null>;
}) {
  const needle = activeQuote.trim();
  if (!needle) {
    return (
      <pre className="font-sans text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground/90">
        {rawText}
      </pre>
    );
  }

  const lowerRaw = rawText.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  let matchIndex = lowerRaw.indexOf(lowerNeedle);
  let matchLength = needle.length;

  // Fallback jika spasi atau baris berbeda sedikit: cari 40 karakter pertama
  if (matchIndex === -1 && lowerNeedle.length > 32) {
    const shortNeedle = lowerNeedle.slice(0, 36);
    matchIndex = lowerRaw.indexOf(shortNeedle);
    matchLength = shortNeedle.length;
  }

  if (matchIndex === -1) {
    return (
      <pre className="font-sans text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground/90">
        {rawText}
      </pre>
    );
  }

  const before = rawText.slice(0, matchIndex);
  const matched = rawText.slice(matchIndex, matchIndex + matchLength);
  const after = rawText.slice(matchIndex + matchLength);

  return (
    <pre className="font-sans text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground/90">
      {before}
      <mark
        ref={markRef}
        data-slot="active-clause-highlight"
        className="stabilo-mark rounded-[4px] px-1 py-0.5 font-medium text-[var(--tinta)]"
      >
        {matched}
      </mark>
      {after}
    </pre>
  );
}
