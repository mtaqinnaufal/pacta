"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  Landmark,
  ListChecks,
  Loader2,
  LockKeyhole,
  MessageSquarePlus,
  Receipt,
  Scale,
  Send,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTimeWIB, formatDateWIB, formatRupiah } from "@/lib/format";
import type {
  PortalChangeOrder,
  PortalData,
  PortalInvoice,
  PortalProject,
} from "@/lib/portal/data";
import { cn } from "@/lib/utils";
import type {
  ChangeOrderStatus,
  InvoiceStatus,
  ProjectStatus,
} from "@/types/database";

const MIN_CHANGE_REQUEST_LENGTH = 10;
const MAX_CHANGE_REQUEST_LENGTH = 5000;
const MAX_APPROVAL_NOTE_LENGTH = 500;

export interface ClientPortalViewProps {
  initialData: PortalData;
  token: string;
}

function safeFormatDate(date: string | null): string {
  if (!date) return "Belum ditentukan";
  const trimmed = date.trim();
  if (!trimmed) return "Belum ditentukan";
  try {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? new Date(`${trimmed}T00:00:00+07:00`)
      : new Date(trimmed);
    return formatDateWIB(parsed);
  } catch {
    return date;
  }
}

function safeFormatDateTime(date: string | null): string {
  if (!date) return "—";
  try {
    return formatDateTimeWIB(date);
  } catch {
    return date;
  }
}

function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return "0 jam";
  return `${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(hours)} jam`;
}

function getProjectStatusLabel(status: ProjectStatus): string {
  switch (status) {
    case "ACTIVE":
      return "Aktif";
    case "COMPLETED":
      return "Selesai";
    case "ARCHIVED":
      return "Diarsipkan";
    case "CANCELLED":
      return "Dibatalkan";
    default:
      return status;
  }
}

function getCoStatusMeta(status: ChangeOrderStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "CLIENT_APPROVED":
      return {
        label: "Disetujui Klien",
        className:
          "border-success/30 bg-success/10 text-success hover:bg-success/15",
      };
    case "CANCELLED":
      return {
        label: "Dibatalkan",
        className: "border-border bg-muted text-muted-foreground",
      };
    case "ISSUED":
    default:
      return {
        label: "Menunggu Persetujuan Anda",
        className:
          "border-warning/40 bg-warning/15 text-warning-foreground hover:bg-warning/20",
      };
  }
}

function getInvoiceStatusMeta(status: InvoiceStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "PAID":
      return {
        label: "LUNAS",
        className:
          "border-success/30 bg-success/10 text-success hover:bg-success/15",
      };
    case "CANCELLED":
      return {
        label: "DIBATALKAN",
        className: "border-border bg-muted text-muted-foreground",
      };
    case "UNPAID":
    default:
      return {
        label: "BELUM LUNAS",
        className:
          "border-warning/40 bg-warning/15 text-warning-foreground hover:bg-warning/20",
      };
  }
}

function extractApiError(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export function ClientPortalView({
  initialData,
  token,
}: ClientPortalViewProps) {
  const [project, setProject] = useState<PortalProject>(initialData.project);
  const [changeOrders, setChangeOrders] = useState<PortalChangeOrder[]>(
    initialData.change_orders,
  );
  const [invoices, setInvoices] = useState<PortalInvoice[]>(
    initialData.invoices,
  );
  const [deliverablesOpen, setDeliverablesOpen] = useState(false);

  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>(
    {},
  );
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [simulatingInvoiceId, setSimulatingInvoiceId] = useState<string | null>(
    null,
  );

  const [changeRequestMessage, setChangeRequestMessage] = useState("");
  const [changeRequestSubmitting, setChangeRequestSubmitting] = useState(false);
  const [changeRequestError, setChangeRequestError] = useState<string | null>(
    null,
  );
  const [submittedRequest, setSubmittedRequest] = useState<{
    id: string;
    created_at: string;
  } | null>(null);

  const { freelancer, deliverables, is_sandbox: isSandbox } = initialData;
  const encodedToken = encodeURIComponent(token);

  const freelancerDisplay =
    freelancer.business_name || freelancer.full_name || "Mitra Proyek";
  const hasBankInfo = Boolean(
    freelancer.bank_info.bank_name ||
      freelancer.bank_info.account_number ||
      freelancer.bank_info.account_holder,
  );

  const trimmedRequestLen = changeRequestMessage.trim().length;
  const pendingCoCount = changeOrders.filter(
    (co) => co.status === "ISSUED",
  ).length;
  const unpaidInvoiceCount = invoices.filter(
    (inv) => inv.status === "UNPAID",
  ).length;

  async function handleApproveChangeOrder(co: PortalChangeOrder) {
    const rawNote = approvalNotes[co.id] ?? "";
    const trimmedNote = rawNote.trim();

    if (trimmedNote.length > MAX_APPROVAL_NOTE_LENGTH) {
      toast.error(
        `Catatan persetujuan maksimal ${MAX_APPROVAL_NOTE_LENGTH} karakter.`,
      );
      return;
    }

    setApprovingId(co.id);
    try {
      const response = await fetch(`/api/portal/${encodedToken}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          change_order_id: co.id,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        }),
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(
          extractApiError(
            payload,
            "Gagal menyetujui Change Order. Silakan coba kembali.",
          ),
        );
        return;
      }

      const result = payload as {
        idempotent?: boolean;
        changeOrder?: PortalChangeOrder;
        project?: PortalProject;
      };

      if (result.changeOrder) {
        setChangeOrders((prev) =>
          prev.map((item) =>
            item.id === result.changeOrder!.id ? result.changeOrder! : item,
          ),
        );
      }
      if (result.project) {
        setProject(result.project);
      }

      if (result.idempotent) {
        toast.info(`Change Order ${co.co_number} sudah disetujui sebelumnya.`);
      } else {
        toast.success(
          `Change Order ${co.co_number} berhasil disetujui. Nilai kontrak telah diperbarui.`,
        );
        setApprovalNotes((prev) => {
          const next = { ...prev };
          delete next[co.id];
          return next;
        });
      }
    } catch {
      toast.error(
        "Koneksi terputus saat menyetujui Change Order. Silakan coba kembali.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  async function handleSimulatePayment(invoice: PortalInvoice) {
    setSimulatingInvoiceId(invoice.id);
    try {
      const response = await fetch(
        `/api/portal/${encodedToken}/simulate-payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invoice_id: invoice.id }),
        },
      );

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(
          extractApiError(
            payload,
            "Gagal mensimulasikan pembayaran sandbox.",
          ),
        );
        return;
      }

      const result = payload as {
        idempotent?: boolean;
        invoice?: PortalInvoice;
      };

      if (result.invoice) {
        setInvoices((prev) =>
          prev.map((item) =>
            item.id === result.invoice!.id ? result.invoice! : item,
          ),
        );
      }

      if (result.idempotent) {
        toast.info(`Invoice ${invoice.invoice_number} sudah berstatus LUNAS.`);
      } else {
        toast.success(
          `Invoice ${invoice.invoice_number} ditandai LUNAS (simulasi sandbox).`,
        );
      }
    } catch {
      toast.error(
        "Koneksi terputus saat memproses simulasi pembayaran. Silakan coba kembali.",
      );
    } finally {
      setSimulatingInvoiceId(null);
    }
  }

  async function handleSubmitChangeRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChangeRequestError(null);

    const trimmed = changeRequestMessage.trim();
    if (trimmed.length < MIN_CHANGE_REQUEST_LENGTH) {
      setChangeRequestError(
        `Mohon jelaskan permintaan perubahan minimal ${MIN_CHANGE_REQUEST_LENGTH} karakter.`,
      );
      return;
    }
    if (trimmed.length > MAX_CHANGE_REQUEST_LENGTH) {
      setChangeRequestError(
        `Pesan permintaan perubahan maksimal ${MAX_CHANGE_REQUEST_LENGTH.toLocaleString("id-ID")} karakter.`,
      );
      return;
    }

    setChangeRequestSubmitting(true);
    try {
      const response = await fetch(
        `/api/portal/${encodedToken}/change-request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed }),
        },
      );

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = extractApiError(
          payload,
          "Gagal mengirim permintaan perubahan. Silakan coba kembali.",
        );
        setChangeRequestError(message);
        toast.error(message);
        return;
      }

      const result = payload as {
        request?: { id: string; status: string; created_at: string };
      };

      setChangeRequestMessage("");
      setSubmittedRequest(
        result.request
          ? {
              id: result.request.id,
              created_at: result.request.created_at,
            }
          : { id: "baru", created_at: new Date().toISOString() },
      );
      toast.success("Permintaan perubahan berhasil dikirim ke freelancer.");
    } catch {
      const message =
        "Koneksi terputus saat mengirim permintaan perubahan. Silakan coba kembali.";
      setChangeRequestError(message);
      toast.error(message);
    } finally {
      setChangeRequestSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-background text-foreground">
      {/* Header Portal Publik (tanpa sidebar internal) */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:flex-nowrap sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-heading text-base font-semibold leading-tight tracking-tight text-foreground">
                Pacta
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Portal Klien Resmi
              </p>
            </div>
          </div>

          {isSandbox ? (
            <Badge
              variant="outline"
              className="h-auto max-w-full gap-1.5 whitespace-normal border-warning/50 bg-warning/15 px-2.5 py-1 text-[11px] leading-snug font-medium text-warning-foreground"
            >
              <FlaskConical className="size-3 shrink-0" aria-hidden="true" />
              <span>Powered by Pacta — Mode Sandbox Demo</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1.5 border-primary/25 bg-accent/60 px-2.5 py-1 text-[11px] text-accent-foreground"
            >
              <LockKeyhole className="size-3 shrink-0" aria-hidden="true" />
              Tautan Aman
            </Badge>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10">
        {/* Ringkasan Identitas Proyek & KPI */}
        <section aria-labelledby="portal-project-heading">
          <Card className="overflow-hidden border border-border/80 shadow-sm ring-0">
            <div className="h-1.5 w-full bg-primary" aria-hidden="true" />
            <CardHeader className="space-y-3 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className="text-[11px] font-medium text-secondary-foreground"
                >
                  Proyek {getProjectStatusLabel(project.status)}
                </Badge>
                {pendingCoCount > 0 ? (
                  <Badge
                    variant="outline"
                    className="border-warning/40 bg-warning/15 text-[11px] text-warning-foreground"
                  >
                    {pendingCoCount} Change Order menunggu persetujuan
                  </Badge>
                ) : null}
                {unpaidInvoiceCount > 0 ? (
                  <Badge
                    variant="outline"
                    className="border-primary/25 bg-accent/50 text-[11px] text-accent-foreground"
                  >
                    {unpaidInvoiceCount} Invoice belum lunas
                  </Badge>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <h1
                  id="portal-project-heading"
                  className="font-heading text-2xl font-semibold tracking-tight text-foreground break-words sm:text-3xl"
                >
                  {project.name}
                </h1>
                <div className="flex flex-col gap-1.5 pt-1 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <User className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="break-words">
                      Klien:{" "}
                      <strong className="font-medium text-foreground">
                        {project.client_name}
                      </strong>
                    </span>
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Building2
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="break-words">
                      Pelaksana:{" "}
                      <strong className="font-medium text-foreground">
                        {freelancerDisplay}
                      </strong>
                      {freelancer.business_name &&
                      freelancer.full_name &&
                      freelancer.business_name !== freelancer.full_name
                        ? ` (${freelancer.full_name})`
                        : ""}
                    </span>
                  </span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-0">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Wallet className="size-3.5 text-primary" aria-hidden="true" />
                    Nilai Kontrak Saat Ini
                  </div>
                  <p className="mt-1.5 font-heading text-lg font-semibold tabular-nums tracking-tight text-foreground sm:text-xl">
                    {formatRupiah(project.base_value_idr)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Mata uang {project.currency}
                  </p>
                </div>

                <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Clock
                      className="size-3.5 text-warning"
                      aria-hidden="true"
                    />
                    Addendum Menunggu
                  </div>
                  <p className="mt-1.5 font-heading text-lg font-semibold tabular-nums tracking-tight text-foreground sm:text-xl">
                    {formatRupiah(project.pending_addendum_value_idr)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Masuk ke kontrak setelah disetujui
                  </p>
                </div>

                <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 sm:p-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Calendar
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    Tenggat Proyek
                  </div>
                  <p className="mt-1.5 font-heading text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    {safeFormatDate(project.deadline_date)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Zona waktu WIB (UTC+7)
                  </p>
                </div>
              </div>

              {hasBankInfo ? (
                <div className="flex flex-col gap-1.5 rounded-lg border border-border/70 bg-accent/35 px-3.5 py-2.5 text-xs text-foreground/90 sm:flex-row sm:items-center sm:justify-between">
                  <span className="inline-flex items-center gap-1.5 font-medium text-accent-foreground">
                    <Landmark className="size-3.5 shrink-0" aria-hidden="true" />
                    Rekening Pembayaran Resmi
                  </span>
                  <span className="tabular-nums text-muted-foreground break-words">
                    {[
                      freelancer.bank_info.bank_name,
                      freelancer.bank_info.account_number,
                      freelancer.bank_info.account_holder
                        ? `a.n. ${freelancer.bank_info.account_holder}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </section>

        {/* Deliverables Baseline Kontrak (Collapsible) */}
        <section aria-labelledby="portal-deliverables-heading">
          <Card className="gap-0 border border-border/80 py-0 ring-0">
            <button
              type="button"
              onClick={() => setDeliverablesOpen((prev) => !prev)}
              aria-expanded={deliverablesOpen}
              aria-controls="portal-deliverables-panel"
              className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/30 sm:px-6"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <ListChecks className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="portal-deliverables-heading"
                    className="font-heading text-base font-semibold text-foreground"
                  >
                    Ringkasan Deliverables Kontrak ({deliverables.length})
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Cakupan pekerjaan utama yang disepakati pada baseline
                    kontrak aktif.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={cn(
                  "size-4.5 shrink-0 text-muted-foreground transition-transform duration-200",
                  deliverablesOpen && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            {deliverablesOpen ? (
              <CardContent
                id="portal-deliverables-panel"
                className="border-t border-border/70 py-4 sm:py-5"
              >
                {deliverables.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                    Ringkasan deliverable baseline kontrak belum tersedia.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {deliverables.map((item, idx) => (
                      <li
                        key={`${item.clause_ref ?? "deliv"}-${idx}`}
                        className="rounded-lg border border-border/70 bg-muted/20 p-3.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {item.clause_ref ? (
                            <Badge
                              variant="outline"
                              className="border-primary/25 text-[11px] text-primary"
                            >
                              {item.clause_ref}
                            </Badge>
                          ) : null}
                          <p className="text-sm font-medium text-foreground">
                            {item.title || `Deliverable ${idx + 1}`}
                          </p>
                        </div>
                        {item.description && item.description !== item.title ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground break-words">
                            {item.description}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            ) : null}
          </Card>
        </section>

        {/* Bagian Change Order */}
        <section
          aria-labelledby="portal-change-orders-heading"
          className="space-y-3.5"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="portal-change-orders-heading"
                className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight text-foreground sm:text-xl"
              >
                <FileCheck2
                  className="size-5 text-primary"
                  aria-hidden="true"
                />
                Change Order ({changeOrders.length})
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                Tinjau rincian pekerjaan tambahan, dasar pasal kontrak, dan
                berikan persetujuan tertulis secara digital.
              </p>
            </div>
          </div>

          {changeOrders.length === 0 ? (
            <Card className="border border-dashed border-border bg-muted/20 ring-0">
              <CardContent className="px-4 py-10 text-center text-sm text-muted-foreground">
                Belum ada Change Order yang diterbitkan untuk proyek ini.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {changeOrders.map((co) => {
                const statusMeta = getCoStatusMeta(co.status);
                const subtotalBeforeDiscount = co.line_items_json.reduce(
                  (sum, item) => sum + item.subtotal_idr,
                  0,
                );
                const noteValue = approvalNotes[co.id] ?? "";
                const isApproving = approvingId === co.id;

                return (
                  <Card
                    key={co.id}
                    className="overflow-hidden border border-border/80 shadow-sm ring-0"
                  >
                    <CardHeader className="space-y-3 pb-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
                              {co.co_number}
                            </CardTitle>
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-auto px-2.5 py-0.5 text-[11px] font-medium",
                                statusMeta.className,
                              )}
                            >
                              {co.status === "CLIENT_APPROVED" ? (
                                <CheckCircle2
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : co.status === "ISSUED" ? (
                                <Clock
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : null}
                              {statusMeta.label}
                            </Badge>
                          </div>
                          <CardDescription className="text-xs">
                            Diterbitkan {safeFormatDateTime(co.created_at)}
                            {co.client_approved_at
                              ? ` · Disetujui ${safeFormatDateTime(co.client_approved_at)}`
                              : ""}
                          </CardDescription>
                        </div>

                        <div className="sm:text-right">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            Total Addendum
                          </p>
                          <p className="font-heading text-xl font-semibold tabular-nums tracking-tight text-primary">
                            {formatRupiah(co.total_amount_idr)}
                          </p>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4 pt-0">
                      {/* Rincian Item Pekerjaan */}
                      <div className="rounded-lg border border-border/80 bg-muted/20">
                        <div className="border-b border-border/70 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Rincian Pekerjaan & Biaya
                        </div>
                        {co.line_items_json.length === 0 ? (
                          <p className="px-3.5 py-3 text-xs text-muted-foreground">
                            Tidak ada rincian item tambahan.
                          </p>
                        ) : (
                          <ul className="divide-y divide-border/70">
                            {co.line_items_json.map((item, idx) => (
                              <li
                                key={`${item.id ?? idx}`}
                                className="flex flex-col gap-1.5 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="text-sm font-medium text-foreground break-words">
                                      {item.title}
                                    </p>
                                    {item.clause_ref ? (
                                      <Badge
                                        variant="outline"
                                        className="border-primary/25 text-[10px] text-primary"
                                      >
                                        {item.clause_ref}
                                      </Badge>
                                    ) : null}
                                  </div>
                                  {item.description ? (
                                    <p className="text-xs leading-relaxed text-muted-foreground break-words">
                                      {item.description}
                                    </p>
                                  ) : null}
                                  <p className="text-xs tabular-nums text-muted-foreground">
                                    {formatHours(item.estimated_hours)} ×{" "}
                                    {formatRupiah(item.hourly_rate_idr)}/jam
                                  </p>
                                </div>
                                <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground sm:text-right">
                                  {formatRupiah(item.subtotal_idr)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="space-y-1.5 border-t border-border/70 bg-muted/40 px-3.5 py-3 text-xs">
                          {co.discount_idr > 0 ? (
                            <>
                              <div className="flex items-center justify-between gap-2 text-muted-foreground">
                                <span>Subtotal</span>
                                <span className="tabular-nums">
                                  {formatRupiah(
                                    subtotalBeforeDiscount > 0
                                      ? subtotalBeforeDiscount
                                      : co.total_amount_idr + co.discount_idr,
                                  )}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-success">
                                <span>Diskon</span>
                                <span className="tabular-nums">
                                  -{formatRupiah(co.discount_idr)}
                                </span>
                              </div>
                            </>
                          ) : null}
                          <div className="flex items-center justify-between gap-2 pt-0.5 text-sm font-semibold text-foreground">
                            <span>Total Change Order</span>
                            <span className="tabular-nums text-primary">
                              {formatRupiah(co.total_amount_idr)}
                            </span>
                          </div>
                          {co.new_deadline_date ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar
                                  className="size-3.5 text-primary"
                                  aria-hidden="true"
                                />
                                Pergeseran tenggat proyek
                              </span>
                              <span className="font-medium text-foreground">
                                {safeFormatDate(co.new_deadline_date)}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Kutipan Pasal Kontrak Verbatim */}
                      {co.cited_clauses_json.length > 0 ? (
                        <div className="space-y-2">
                          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            <BookOpen
                              className="size-3.5 text-primary"
                              aria-hidden="true"
                            />
                            Dasar Pasal Kontrak (Kutipan Verbatim)
                          </h3>
                          <div className="space-y-2">
                            {co.cited_clauses_json.map((clause, idx) => (
                              <blockquote
                                key={`${clause.clause_ref}-${idx}`}
                                className="rounded-r-lg border-l-3 border-primary/60 bg-accent/35 px-3.5 py-2.5 text-xs leading-relaxed text-foreground/90"
                              >
                                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                  <Badge
                                    variant="outline"
                                    className="border-primary/30 bg-background text-[10px] font-semibold text-primary"
                                  >
                                    {clause.clause_ref}
                                  </Badge>
                                  {clause.verified ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                                      <ShieldCheck
                                        className="size-3"
                                        aria-hidden="true"
                                      />
                                      Terverifikasi dari kontrak
                                    </span>
                                  ) : null}
                                </div>
                                <p className="italic break-words text-foreground/85">
                                  &ldquo;{clause.verbatim_quote}&rdquo;
                                </p>
                              </blockquote>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Catatan Persetujuan bila sudah disetujui */}
                      {co.status === "CLIENT_APPROVED" &&
                      co.client_approval_note ? (
                        <div className="rounded-lg border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs">
                          <p className="font-semibold text-success">
                            Catatan Persetujuan Anda
                          </p>
                          <p className="mt-1 break-words text-foreground/90">
                            {co.client_approval_note}
                          </p>
                        </div>
                      ) : null}

                      <Separator />

                      {/* Aksi Unduh PDF & Persetujuan Klien */}
                      {co.status === "ISSUED" ? (
                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <Label
                                htmlFor={`co-note-${co.id}`}
                                className="text-xs font-medium text-foreground"
                              >
                                Catatan persetujuan (opsional)
                              </Label>
                              <span className="text-[11px] tabular-nums text-muted-foreground">
                                {noteValue.length}/{MAX_APPROVAL_NOTE_LENGTH}
                              </span>
                            </div>
                            <Textarea
                              id={`co-note-${co.id}`}
                              value={noteValue}
                              onChange={(event) =>
                                setApprovalNotes((prev) => ({
                                  ...prev,
                                  [co.id]: event.target.value,
                                }))
                              }
                              maxLength={MAX_APPROVAL_NOTE_LENGTH}
                              rows={2}
                              placeholder="Mis. Disetujui, silakan lanjutkan sesuai jadwal baru."
                              disabled={isApproving}
                              className="text-sm"
                            />
                          </div>

                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="w-full sm:w-auto"
                            >
                              <a
                                href={`${co.pdf_url}&download=1`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download
                                  className="size-4"
                                  aria-hidden="true"
                                />
                                Unduh PDF Change Order
                              </a>
                            </Button>

                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleApproveChangeOrder(co)}
                              disabled={isApproving}
                              className="w-full sm:w-auto"
                            >
                              {isApproving ? (
                                <Loader2
                                  className="size-4 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              )}
                              {isApproving
                                ? "Menyimpan Persetujuan..."
                                : "Setujui Change Order"}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="w-full sm:w-auto"
                          >
                            <a
                              href={`${co.pdf_url}&download=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download className="size-4" aria-hidden="true" />
                              Unduh PDF Change Order
                            </a>
                          </Button>
                          {co.status === "CLIENT_APPROVED" ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                              <CheckCircle2
                                className="size-4 shrink-0"
                                aria-hidden="true"
                              />
                              Telah tercatat dalam nilai kontrak proyek
                            </span>
                          ) : null}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Bagian Invoice & Pembayaran */}
        <section
          aria-labelledby="portal-invoices-heading"
          className="space-y-3.5"
        >
          <div>
            <h2
              id="portal-invoices-heading"
              className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight text-foreground sm:text-xl"
            >
              <Receipt className="size-5 text-primary" aria-hidden="true" />
              Invoice &amp; Pembayaran ({invoices.length})
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              Unduh dokumen tagihan resmi dan selesaikan pembayaran melalui
              tautan pembayaran yang tersedia.
            </p>
          </div>

          {invoices.length === 0 ? (
            <Card className="border border-dashed border-border bg-muted/20 ring-0">
              <CardContent className="px-4 py-10 text-center text-sm text-muted-foreground">
                Belum ada invoice yang diterbitkan untuk proyek ini.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {invoices.map((inv) => {
                const statusMeta = getInvoiceStatusMeta(inv.status);
                const isSimulating = simulatingInvoiceId === inv.id;

                return (
                  <Card
                    key={inv.id}
                    className="border border-border/80 shadow-sm ring-0"
                  >
                    <CardContent className="space-y-4 p-4 sm:p-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                              {inv.invoice_number}
                            </span>
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-auto px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
                                statusMeta.className,
                              )}
                            >
                              {inv.status === "PAID" ? (
                                <CheckCircle2
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : null}
                              {statusMeta.label}
                            </Badge>
                          </div>
                          <p className="text-sm text-foreground/90 break-words">
                            {inv.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            {inv.due_date ? (
                              <span className="inline-flex items-center gap-1">
                                <Calendar
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                Jatuh tempo: {safeFormatDate(inv.due_date)}
                              </span>
                            ) : null}
                            {inv.status === "PAID" && inv.paid_at ? (
                              <span className="font-medium text-success">
                                Dibayar {safeFormatDateTime(inv.paid_at)}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="sm:text-right">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            Nominal Tagihan
                          </p>
                          <p className="font-heading text-xl font-semibold tabular-nums tracking-tight text-foreground">
                            {formatRupiah(inv.amount_idr)}
                          </p>
                        </div>
                      </div>

                      <Separator />

                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="w-full sm:w-auto"
                        >
                          <a
                            href={`${inv.pdf_url}&download=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Download className="size-4" aria-hidden="true" />
                            Unduh PDF Invoice
                          </a>
                        </Button>

                        {inv.status === "UNPAID" && inv.midtrans_payment_url ? (
                          <Button
                            asChild
                            size="sm"
                            className="w-full sm:w-auto"
                          >
                            <a
                              href={inv.midtrans_payment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <CreditCard
                                className="size-4"
                                aria-hidden="true"
                              />
                              {isSandbox
                                ? "Bayar via Midtrans Sandbox"
                                : "Bayar Sekarang"}
                              <ExternalLink
                                className="size-3.5 opacity-80"
                                aria-hidden="true"
                              />
                            </a>
                          </Button>
                        ) : null}

                        {isSandbox && inv.status === "UNPAID" ? (
                          <div className="flex w-full flex-col gap-1 sm:ml-auto sm:w-auto sm:items-end">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => handleSimulatePayment(inv)}
                              disabled={isSimulating}
                              className="w-full border border-warning/40 bg-warning/15 text-warning-foreground hover:bg-warning/25 sm:w-auto"
                            >
                              {isSimulating ? (
                                <Loader2
                                  className="size-4 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <FlaskConical
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              )}
                              {isSimulating
                                ? "Memproses..."
                                : "Tandai Lunas (Simulasi Webhook Sandbox)"}
                            </Button>
                            <span className="text-[11px] font-medium text-warning-foreground/80">
                              Hanya Mode Demo / Sandbox
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Form Permintaan Perubahan Baru */}
        <section aria-labelledby="portal-change-request-heading">
          <Card className="border border-border/80 shadow-sm ring-0">
            <CardHeader className="pb-3">
              <CardTitle
                id="portal-change-request-heading"
                className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight text-foreground"
              >
                <MessageSquarePlus
                  className="size-5 text-primary"
                  aria-hidden="true"
                />
                Ajukan Permintaan Perubahan Baru
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed sm:text-sm">
                Ada kebutuhan fitur atau penyesuaian baru di luar ruang lingkup
                awal? Kirimkan detailnya di sini agar pelaksana dapat meninjau
                dampaknya terhadap kontrak aktif.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {submittedRequest ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 px-3.5 py-3 text-xs text-foreground"
                >
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold text-success">
                      Permintaan perubahan berhasil diterima
                    </p>
                    <p className="text-muted-foreground break-words">
                      Tercatat pada {safeFormatDateTime(submittedRequest.created_at)}{" "}
                      (ID:{" "}
                      <span className="font-mono text-foreground">
                        {submittedRequest.id.slice(0, 8)}
                      </span>
                      ). Anda dapat mengirim permintaan tambahan lain bila
                      diperlukan.
                    </p>
                  </div>
                </div>
              ) : null}

              <form onSubmit={handleSubmitChangeRequest} className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label
                      htmlFor="change-request-message"
                      className="text-xs font-medium text-foreground"
                    >
                      Deskripsi permintaan perubahan
                    </Label>
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        trimmedRequestLen > 0 &&
                          trimmedRequestLen < MIN_CHANGE_REQUEST_LENGTH
                          ? "text-destructive"
                          : "text-muted-foreground",
                      )}
                    >
                      {changeRequestMessage.length.toLocaleString("id-ID")} /{" "}
                      {MAX_CHANGE_REQUEST_LENGTH.toLocaleString("id-ID")}{" "}
                      karakter
                    </span>
                  </div>
                  <Textarea
                    id="change-request-message"
                    value={changeRequestMessage}
                    onChange={(event) => {
                      setChangeRequestMessage(event.target.value);
                      if (changeRequestError) setChangeRequestError(null);
                    }}
                    minLength={MIN_CHANGE_REQUEST_LENGTH}
                    maxLength={MAX_CHANGE_REQUEST_LENGTH}
                    rows={4}
                    placeholder="Contoh: Mohon tambahkan fitur ekspor laporan penjualan ke Excel dan integrasi notifikasi WhatsApp untuk pesanan baru..."
                    disabled={changeRequestSubmitting}
                    className="text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Minimal {MIN_CHANGE_REQUEST_LENGTH} karakter dan maksimal{" "}
                    {MAX_CHANGE_REQUEST_LENGTH.toLocaleString("id-ID")} karakter.
                  </p>
                </div>

                {changeRequestError ? (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-xs font-medium text-destructive"
                  >
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                    {changeRequestError}
                  </p>
                ) : null}

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={
                      changeRequestSubmitting ||
                      trimmedRequestLen < MIN_CHANGE_REQUEST_LENGTH
                    }
                    className="w-full sm:w-auto"
                  >
                    {changeRequestSubmitting ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Send className="size-4" aria-hidden="true" />
                    )}
                    {changeRequestSubmitting
                      ? "Mengirim Permintaan..."
                      : "Kirim Permintaan Perubahan"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-background">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
          <p>
            Dikelola melalui <strong className="font-medium text-foreground">Pacta</strong>{" "}
            — Kontrak Aktif, Bayar Tepat.
          </p>
          <p>
            Persetujuan &amp; pengajuan tercatat dalam jejak audit proyek.
          </p>
        </div>
      </footer>
    </div>
  );
}
