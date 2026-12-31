"use client";

import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FileUp,
  FolderPlus,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { ClauseVerificationEditor } from "@/components/contracts/clause-verification-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/format";
import {
  createProjectSchema,
  type ParsedContract,
} from "@/lib/schemas/contract";
import { cn } from "@/lib/utils";

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MIN_TEXT_LENGTH = 50;

type InputMode = "pdf" | "text";
type WizardStep = "input" | "verify";
type ParseStage = 0 | 1 | 2 | 3;

interface ParseApiResponse {
  contract_id?: string;
  storage_path?: string | null;
  raw_text?: string;
  parsed?: ParsedContract;
  hourly_rate_missing?: boolean;
  suggested_hourly_rate_idr?: number | null;
  revision_limit_missing?: boolean;
  error?: string;
  code?: string;
  retryable?: boolean;
}

interface ParseSuccessData {
  contractId: string;
  rawText: string;
  parsed: ParsedContract;
  hourlyRateMissing: boolean;
  suggestedHourlyRateIdr: number | null;
  revisionLimitMissing: boolean;
}

interface WizardErrorState {
  code?: string;
  message: string;
  retryable?: boolean;
  suggestPasteTab?: boolean;
}

interface ProjectSnapshot {
  name: string;
  client_name: string;
  client_email: string | null;
  base_value_idr: number;
  deadline_date: string | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateClientPdfFile(file: File): WizardErrorState | null {
  const mime = (file.type ?? "").trim().toLowerCase();
  const lowerName = (file.name ?? "").trim().toLowerCase();

  if (mime !== "application/pdf" || !lowerName.endsWith(".pdf")) {
    return {
      code: "INVALID_FILE_TYPE",
      message:
        "Format berkas tidak didukung. Unggah berkas PDF (.pdf) dengan tipe application/pdf, atau pindah ke tab Tempel Teks Kontrak.",
      suggestPasteTab: true,
    };
  }

  if (file.size <= 0) {
    return {
      code: "INVALID_FILE_TYPE",
      message:
        "Berkas PDF kosong (0 byte). Pilih berkas PDF kontrak lain atau gunakan tab Tempel Teks Kontrak.",
      suggestPasteTab: true,
    };
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    return {
      code: "FILE_TOO_LARGE",
      message: `Ukuran berkas (${formatFileSize(file.size)}) melebihi batas maksimal 5 MB. Kompres berkas PDF Anda atau gunakan tab Tempel Teks Kontrak.`,
      suggestPasteTab: true,
    };
  }

  return null;
}

function snapshotsEqual(a: ProjectSnapshot | null, b: ProjectSnapshot): boolean {
  if (!a) return false;
  return (
    a.name === b.name &&
    a.client_name === b.client_name &&
    a.client_email === b.client_email &&
    a.base_value_idr === b.base_value_idr &&
    a.deadline_date === b.deadline_date
  );
}

export function NewProjectWizard({
  defaultHourlyRateIdr,
}: {
  defaultHourlyRateIdr: number | null;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageTimersRef = useRef<number[]>([]);

  const [step, setStep] = useState<WizardStep>("input");
  const [inputMode, setInputMode] = useState<InputMode>("pdf");

  // Form Proyek
  const [projectName, setProjectName] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [baseValue, setBaseValue] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");

  // Simpan ID proyek agar retry / pindah tab tidak pernah menduplikasi proyek.
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);
  const [createdSnapshot, setCreatedSnapshot] =
    useState<ProjectSnapshot | null>(null);

  // Input Kontrak
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawTextInput, setRawTextInput] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  // Status Analisis
  const [analyzing, setAnalyzing] = useState(false);
  const [parseStage, setParseStage] = useState<ParseStage>(0);
  const [errorState, setErrorState] = useState<WizardErrorState | null>(null);
  const [parseResult, setParseResult] = useState<ParseSuccessData | null>(null);

  function clearStageTimers() {
    for (const timerId of stageTimersRef.current) {
      window.clearTimeout(timerId);
    }
    stageTimersRef.current = [];
  }

  useEffect(() => {
    return () => {
      for (const timerId of stageTimersRef.current) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  function startStageProgress() {
    clearStageTimers();
    setParseStage(1);
    const t2 = window.setTimeout(() => setParseStage(2), 650);
    const t3 = window.setTimeout(() => setParseStage(3), 1600);
    stageTimersRef.current = [t2, t3];
  }

  function handleFileSelection(file: File | null) {
    setErrorState(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validationError = validateClientPdfFile(file);
    if (validationError) {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setErrorState(validationError);
      return;
    }
    setSelectedFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (analyzing) return;
    const dropped = event.dataTransfer.files?.[0] ?? null;
    handleFileSelection(dropped);
  }

  async function handleLoadSampleContract() {
    if (loadingSample || analyzing) return;
    setLoadingSample(true);
    setErrorState(null);
    try {
      const response = await fetch("/samples/contoh-kontrak-sow-sintetis.txt", {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("Berkas contoh kontrak tidak ditemukan.");
      }
      const text = await response.text();
      setRawTextInput(text);
      toast.success("Contoh kontrak SOW sintetis berhasil dimuat.");
    } catch {
      toast.error("Gagal memuat contoh kontrak sintetis. Coba lagi.");
    } finally {
      setLoadingSample(false);
    }
  }

  function switchToPasteTab() {
    setInputMode("text");
    setErrorState(null);
  }

  function validateProjectForm(): ProjectSnapshot | null {
    const rawValue = baseValue.trim();
    if (rawValue === "" || !/^\d+$/.test(rawValue)) {
      setErrorState({
        message: "Nilai kontrak awal (IDR) wajib diisi dengan angka bulat positif.",
      });
      return null;
    }

    const numericValue = Number(rawValue);
    const parsed = createProjectSchema.safeParse({
      name: projectName,
      client_name: clientName,
      client_email: clientEmail.trim() || null,
      base_value_idr: numericValue,
      deadline_date: deadlineDate.trim() || null,
    });

    if (!parsed.success) {
      setErrorState({
        message:
          parsed.error.issues[0]?.message ??
          "Periksa kembali kelengkapan data proyek.",
      });
      return null;
    }

    return {
      name: parsed.data.name,
      client_name: parsed.data.client_name,
      client_email: parsed.data.client_email ?? null,
      base_value_idr: parsed.data.base_value_idr,
      deadline_date: parsed.data.deadline_date ?? null,
    };
  }

  async function runAnalyze() {
    if (analyzing) return;
    setErrorState(null);

    const projectPayload = validateProjectForm();
    if (!projectPayload) return;

    if (inputMode === "pdf") {
      if (!selectedFile) {
        setErrorState({
          code: "INVALID_FILE_TYPE",
          message:
            "Pilih berkas PDF kontrak (maks. 5 MB) terlebih dahulu, atau pindah ke tab Tempel Teks Kontrak.",
          suggestPasteTab: true,
        });
        return;
      }
      const fileError = validateClientPdfFile(selectedFile);
      if (fileError) {
        setErrorState(fileError);
        return;
      }
    } else {
      const trimmedText = rawTextInput.trim();
      if (trimmedText.length < MIN_TEXT_LENGTH) {
        setErrorState({
          code: "TEXT_TOO_SHORT",
          message: `Teks kontrak terlalu pendek (${trimmedText.length} karakter). Minimal ${MIN_TEXT_LENGTH} karakter agar pasal dapat dianalisis dengan akurat.`,
        });
        return;
      }
    }

    setAnalyzing(true);
    startStageProgress();

    try {
      let activeProjectId = createdProjectId;

      if (!activeProjectId) {
        const projectResponse = await fetch("/api/projects", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(projectPayload),
        });

        const projectData = (await projectResponse.json().catch(() => null)) as {
          error?: string;
          project?: { id: string };
        } | null;

        if (!projectResponse.ok || !projectData?.project?.id) {
          throw new Error(
            projectData?.error ?? "Gagal membuat proyek baru. Silakan coba lagi.",
          );
        }

        activeProjectId = projectData.project.id;
        setCreatedProjectId(activeProjectId);
        setCreatedSnapshot(projectPayload);
      } else if (!snapshotsEqual(createdSnapshot, projectPayload)) {
        const patchResponse = await fetch(`/api/projects/${activeProjectId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(projectPayload),
        });
        if (patchResponse.ok) {
          setCreatedSnapshot(projectPayload);
        }
      }

      let parseResponse: Response;
      if (inputMode === "pdf" && selectedFile) {
        const formData = new FormData();
        formData.append("project_id", activeProjectId);
        formData.append("file", selectedFile);

        parseResponse = await fetch("/api/contracts/parse", {
          method: "POST",
          body: formData,
        });
      } else {
        parseResponse = await fetch("/api/contracts/parse", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            project_id: activeProjectId,
            raw_text: rawTextInput.trim(),
          }),
        });
      }

      const data = (await parseResponse.json().catch(() => null)) as
        | ParseApiResponse
        | null;

      if (!parseResponse.ok) {
        const code = data?.code;
        const message =
          data?.error ??
          "Gagal menganalisis kontrak. Data proyek Anda tetap tersimpan.";

        setErrorState({
          code,
          message,
          retryable:
            data?.retryable === true ||
            code === "AI_PARSE_TIMEOUT" ||
            code === "AI_PARSE_FAILED",
          suggestPasteTab:
            code === "SCANNED_PDF_DETECTED" ||
            code === "INVALID_FILE_TYPE" ||
            code === "FILE_TOO_LARGE",
        });
        return;
      }

      if (!data?.contract_id || !data.parsed || typeof data.raw_text !== "string") {
        setErrorState({
          code: "AI_PARSE_FAILED",
          message:
            "Respons analisis kontrak tidak lengkap. Silakan coba analisis ulang.",
          retryable: true,
        });
        return;
      }

      setParseResult({
        contractId: data.contract_id,
        rawText: data.raw_text,
        parsed: data.parsed,
        hourlyRateMissing: data.hourly_rate_missing === true,
        suggestedHourlyRateIdr:
          typeof data.suggested_hourly_rate_idr === "number"
            ? data.suggested_hourly_rate_idr
            : data.hourly_rate_missing
              ? defaultHourlyRateIdr
              : null,
        revisionLimitMissing:
          data.revision_limit_missing === true ||
          data.parsed.revision_limit === null,
      });
      setStep("verify");
      toast.success("Kontrak berhasil diekstrak. Silakan tinjau sebelum mengunci.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setErrorState({
        message:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan jaringan. Data proyek Anda tetap aman.",
        retryable: true,
      });
    } finally {
      clearStageTimers();
      setAnalyzing(false);
      setParseStage(0);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAnalyze();
  }

  const baseValueNumber = /^\d+$/.test(baseValue.trim())
    ? Number(baseValue.trim())
    : null;

  const progressSteps = [
    {
      id: 1,
      label: inputMode === "pdf" ? "1. Mengunggah PDF" : "1. Menyiapkan Dokumen",
    },
    { id: 2, label: "2. Membaca Teks" },
    { id: 3, label: "3. Mengekstrak Pasal" },
  ] as const;

  if (step === "verify" && parseResult && createdProjectId) {
    return (
      <div className="space-y-4">
        <WizardStepIndicator current="verify" />
        <ClauseVerificationEditor
          projectId={createdProjectId}
          projectName={projectName.trim()}
          clientName={clientName.trim()}
          contractId={parseResult.contractId}
          rawText={parseResult.rawText}
          initialParsed={parseResult.parsed}
          hourlyRateMissing={parseResult.hourlyRateMissing}
          suggestedHourlyRateIdr={parseResult.suggestedHourlyRateIdr}
          revisionLimitMissing={parseResult.revisionLimitMissing}
          onBack={() => {
            setStep("input");
            setErrorState(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <WizardStepIndicator current="input" />

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Kartu 1: Informasi Proyek */}
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderPlus className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Informasi Proyek
                </CardTitle>
              </div>
              {createdProjectId ? (
                <Badge
                  variant="outline"
                  className="border-success/35 bg-success/10 text-[11px] text-success"
                >
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Draf proyek tersimpan
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              Lengkapi identitas proyek dan klien sebelum menganalisis dokumen
              kontrak atau SOW.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="project-name">Nama proyek *</Label>
              <Input
                id="project-name"
                name="name"
                placeholder="Contoh: Redesign Website PT Sinar Karya"
                maxLength={160}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                disabled={analyzing}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-name">Nama klien *</Label>
              <Input
                id="client-name"
                name="client_name"
                placeholder="Contoh: PT Sinar Karya Digital"
                maxLength={160}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                disabled={analyzing}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-email">Email klien</Label>
              <Input
                id="client-email"
                name="client_email"
                type="email"
                placeholder="klien@perusahaan.id"
                maxLength={254}
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                disabled={analyzing}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="base-value">Nilai kontrak awal (IDR) *</Label>
              <Input
                id="base-value"
                name="base_value_idr"
                type="number"
                inputMode="numeric"
                min={0}
                step={100000}
                placeholder="Contoh: 18000000"
                value={baseValue}
                onChange={(e) => setBaseValue(e.target.value)}
                disabled={analyzing}
                required
              />
              {baseValueNumber !== null ? (
                <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  {formatRupiah(baseValueNumber)}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Masukkan angka bulat dalam Rupiah tanpa titik atau koma.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deadline-date">Tanggal tenggat</Label>
              <Input
                id="deadline-date"
                name="deadline_date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                disabled={analyzing}
              />
              <p className="text-[11px] text-muted-foreground">
                Opsional, format YYYY-MM-DD (zona waktu WIB).
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Kartu 2: Input Kontrak (PDF atau Paste Text) */}
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-semibold">
                Dokumen Kontrak / SOW
              </CardTitle>
            </div>
            <CardDescription>
              Unggah berkas PDF berbasis teks (maks. 5 MB) atau tempel isi
              kontrak secara langsung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs
              value={inputMode}
              onValueChange={(value) => {
                setInputMode(value as InputMode);
                setErrorState(null);
              }}
              className="gap-4"
            >
              <TabsList className="grid h-auto w-full grid-cols-2 p-1">
                <TabsTrigger
                  value="pdf"
                  disabled={analyzing}
                  className="h-8 text-xs sm:text-sm"
                >
                  <FileUp className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Unggah PDF</span>
                </TabsTrigger>
                <TabsTrigger
                  value="text"
                  disabled={analyzing}
                  className="h-8 text-xs sm:text-sm"
                >
                  <ClipboardPaste
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Tempel Teks Kontrak</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="pdf" className="space-y-3">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!analyzing) setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={cn(
                    "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                    isDragging
                      ? "border-primary bg-primary/5"
                      : "border-border bg-muted/25 hover:border-primary/50",
                  )}
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <FileUp className="size-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      Seret berkas PDF ke sini atau pilih dari perangkat
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Format .pdf (MIME application/pdf) · Maks. 5 MB · Minimal
                      50 karakter teks terbaca.
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    id="contract-pdf-input"
                    type="file"
                    accept=".pdf,application/pdf"
                    className="sr-only"
                    onChange={(e) =>
                      handleFileSelection(e.target.files?.[0] ?? null)
                    }
                    disabled={analyzing}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={analyzing}
                  >
                    Pilih Berkas PDF
                  </Button>
                </div>

                {selectedFile ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-success/35 bg-success/10 px-3.5 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText
                        className="size-4 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {selectedFile.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatFileSize(selectedFile.size)} · Siap dianalisis
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Hapus berkas terpilih"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                      disabled={analyzing}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ) : null}
              </TabsContent>

              <TabsContent value="text" className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Label htmlFor="raw-contract-text">
                    Isi teks kontrak / Statement of Work
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleLoadSampleContract}
                    disabled={loadingSample || analyzing}
                    className="h-8 w-fit text-xs"
                  >
                    {loadingSample ? (
                      <Loader2
                        className="size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Sparkles className="size-3.5" aria-hidden="true" />
                    )}
                    Muat Contoh Kontrak Sintetis
                  </Button>
                </div>
                <Textarea
                  id="raw-contract-text"
                  rows={12}
                  placeholder="Tempel isi perjanjian kerja sama, daftar deliverable, eksklusi, ketentuan revisi, dan termin pembayaran di sini…"
                  value={rawTextInput}
                  onChange={(e) => setRawTextInput(e.target.value)}
                  disabled={analyzing}
                  className="max-h-96 min-h-48 overflow-y-auto text-xs leading-relaxed"
                />
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span
                    className={cn(
                      rawTextInput.trim().length > 0 &&
                        rawTextInput.trim().length < MIN_TEXT_LENGTH
                        ? "text-warning-foreground"
                        : "",
                    )}
                  >
                    {rawTextInput.trim().length.toLocaleString("id-ID")} karakter
                    (minimal {MIN_TEXT_LENGTH})
                  </span>
                  {rawTextInput.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setRawTextInput("")}
                      disabled={analyzing}
                      className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Bersihkan teks
                    </button>
                  ) : null}
                </div>
              </TabsContent>
            </Tabs>

            {/* Alert Galat Backend / Validasi */}
            {errorState ? (
              <div
                role="alert"
                className={cn(
                  "space-y-3 rounded-lg border px-4 py-3 text-sm",
                  errorState.code === "SCANNED_PDF_DETECTED"
                    ? "border-warning/45 bg-warning/15 text-warning-foreground"
                    : "border-destructive/30 bg-destructive/10 text-destructive",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    {errorState.code ? (
                      <p className="text-[11px] font-semibold tracking-wide uppercase">
                        {errorState.code === "SCANNED_PDF_DETECTED"
                          ? "PDF Pindaian Terdeteksi"
                          : errorState.code === "INVALID_FILE_TYPE"
                            ? "Format Berkas Tidak Valid"
                            : errorState.code === "FILE_TOO_LARGE"
                              ? "Ukuran Berkas Melebihi Batas"
                              : errorState.code === "TEXT_TOO_SHORT"
                                ? "Teks Kontrak Terlalu Pendek"
                                : errorState.code === "AI_PARSE_TIMEOUT"
                                  ? "Waktu Analisis Habis"
                                  : "Analisis Gagal"}
                      </p>
                    ) : null}
                    <p className="text-xs leading-relaxed">
                      {errorState.message}
                    </p>
                  </div>
                </div>
                {(errorState.suggestPasteTab && inputMode === "pdf") ||
                errorState.retryable ? (
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    {errorState.suggestPasteTab && inputMode === "pdf" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={switchToPasteTab}
                        className="h-8 bg-background text-xs text-foreground"
                      >
                        <ClipboardPaste
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        Pindah ke Tab Tempel Teks Kontrak
                      </Button>
                    ) : null}
                    {errorState.retryable ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void runAnalyze()}
                        disabled={analyzing}
                        className="h-8 bg-background text-xs text-foreground"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        Coba Analisis Ulang
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Indikator Progres Bertahap 3 Langkah */}
            {analyzing ? (
              <div
                aria-live="polite"
                className="rounded-xl border border-primary/25 bg-primary/5 p-4"
              >
                <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-primary">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  Menganalisis dokumen kontrak…
                </p>
                <ol className="grid gap-2.5 sm:grid-cols-3">
                  {progressSteps.map((item) => {
                    const isDone = parseStage > item.id;
                    const isActive = parseStage === item.id;
                    return (
                      <li
                        key={item.id}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                          isDone
                            ? "border-success/35 bg-success/10 text-success"
                            : isActive
                              ? "border-primary/40 bg-background text-foreground shadow-xs"
                              : "border-border/70 bg-background/60 text-muted-foreground",
                        )}
                      >
                        {isDone ? (
                          <CheckCircle2
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : isActive ? (
                          <Loader2
                            className="size-3.5 shrink-0 animate-spin text-primary"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className="size-2 shrink-0 rounded-full bg-muted-foreground/40"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{item.label}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}
          </CardContent>
          <CardFooter className="flex flex-col-reverse gap-3 border-t border-border/70 bg-muted/30 sm:flex-row sm:items-center sm:justify-between">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className={cn(
                "h-9 w-full sm:w-auto",
                analyzing ? "pointer-events-none opacity-50" : "",
              )}
            >
              <Link href="/projects" aria-disabled={analyzing}>
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Kembali ke Daftar Proyek
              </Link>
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={analyzing}
              className="h-10 w-full px-5 sm:w-auto"
            >
              {analyzing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-4" aria-hidden="true" />
              )}
              {analyzing ? "Menganalisis Kontrak…" : "Analisis Kontrak"}
              {!analyzing ? (
                <ArrowRight className="size-4" aria-hidden="true" />
              ) : null}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}

function WizardStepIndicator({ current }: { current: WizardStep }) {
  const steps: { id: WizardStep; num: number; label: string }[] = [
    { id: "input", num: 1, label: "Info Proyek & Input Kontrak" },
    { id: "verify", num: 2, label: "Verifikasi & Kunci Baseline" },
  ];

  return (
    <ol
      aria-label="Tahapan pembuatan proyek"
      className="grid gap-2 sm:grid-cols-2"
    >
      {steps.map((item) => {
        const isDone = current === "verify" && item.id === "input";
        const isCurrent = current === item.id;

        return (
          <li
            key={item.id}
            aria-current={isCurrent ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium",
              isDone
                ? "border-success/35 bg-success/10 text-success"
                : isCurrent
                  ? "border-primary/40 bg-primary/5 text-foreground"
                  : "border-border/70 bg-muted/30 text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                isDone
                  ? "bg-success text-success-foreground"
                  : isCurrent
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {isDone ? (
                <CheckCircle2 className="size-3" aria-hidden="true" />
              ) : (
                item.num
              )}
            </span>
            <span className="truncate">{item.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
