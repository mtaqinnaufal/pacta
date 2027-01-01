"use client";

import { useState, type FormEvent } from "react";
import {
  ChevronDown,
  FlaskConical,
  ListChecks,
  LockKeyhole,
  Scale,
} from "lucide-react";
import { toast } from "sonner";

import { PortalChangeOrders } from "@/components/portal/portal-change-orders";
import { PortalChangeRequestForm } from "@/components/portal/portal-change-request-form";
import { PortalInvoices } from "@/components/portal/portal-invoices";
import { PortalSummaryHeader } from "@/components/portal/portal-summary-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { BRAND, PORTAL_COPY, humanizeApiError } from "@/lib/copy/labels";
import type {
  PortalChangeOrder,
  PortalData,
  PortalInvoice,
  PortalProject,
} from "@/lib/portal/data";
import { cn } from "@/lib/utils";

const MIN_CHANGE_REQUEST_LENGTH = 10;
const MAX_CHANGE_REQUEST_LENGTH = 5000;
const MAX_APPROVAL_NOTE_LENGTH = 500;

export interface ClientPortalViewProps {
  initialData: PortalData;
  token: string;
}

function extractApiError(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return humanizeApiError((payload as { error: string }).error, fallback);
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
            "Belum dapat menyimpan persetujuan tambahan kerja. Silakan coba kembali.",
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
        toast.info(
          `Tambahan kerja ${co.co_number} sudah Anda setujui sebelumnya.`,
        );
      } else {
        toast.success(
          `Tambahan kerja ${co.co_number} berhasil Anda setujui. Nilai kontrak telah diperbarui.`,
        );
        setApprovalNotes((prev) => {
          const next = { ...prev };
          delete next[co.id];
          return next;
        });
      }
    } catch {
      toast.error(
        "Koneksi terputus saat menyimpan persetujuan. Silakan coba kembali.",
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
            "Belum dapat memproses simulasi pembayaran. Silakan coba kembali.",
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
        toast.info(`Tagihan ${invoice.invoice_number} sudah berstatus lunas.`);
      } else {
        toast.success(
          `Tagihan ${invoice.invoice_number} ditandai sudah dibayar (simulasi).`,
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
          "Belum dapat mengirim permintaan perubahan. Silakan coba kembali.",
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
      toast.success("Permintaan perubahan Anda berhasil dikirim.");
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
    <div className="flex min-h-dvh flex-col overflow-x-hidden text-foreground">
      {/* Header Halaman Klien formal (tanpa navbar aplikasi) */}
      <header className="glass-scrolled sticky top-0 z-30 border-b border-border/70">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:flex-nowrap sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p
                translate="no"
                className="font-heading text-base font-bold leading-tight tracking-tight text-foreground"
              >
                {BRAND.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {PORTAL_COPY.subtitle}
              </p>
            </div>
          </div>

          {isSandbox ? (
            <Badge
              variant="outline"
              className="h-auto max-w-full gap-1.5 whitespace-normal border-warning/75 bg-warning/35 px-3 py-1 text-[11px] leading-snug font-semibold text-warning-foreground"
            >
              <FlaskConical className="size-3 shrink-0" aria-hidden="true" />
              <span>{PORTAL_COPY.sandboxBadge}</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1.5 border-primary/25 bg-accent/60 px-3 py-1 text-[11px] text-accent-foreground"
            >
              <LockKeyhole className="size-3 shrink-0" aria-hidden="true" />
              {PORTAL_COPY.secureBadge}
            </Badge>
          )}
        </div>
      </header>

      {/* Urutan mobile-first sesuai design.md Bagian 8.7:
          Ringkasan & total -> 1. Setujui tambahan -> 2. Bayar tagihan -> Rincian kontrak -> Ajukan perubahan */}
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-7 px-4 py-6 sm:space-y-9 sm:px-6 sm:py-9">
        <PortalSummaryHeader
          project={project}
          freelancer={freelancer}
          pendingCoCount={pendingCoCount}
          unpaidInvoiceCount={unpaidInvoiceCount}
          totalInvoicesCount={invoices.length}
          totalChangeOrdersCount={changeOrders.length}
        />

        <PortalChangeOrders
          changeOrders={changeOrders}
          approvalNotes={approvalNotes}
          approvingId={approvingId}
          onNoteChange={(coId, value) =>
            setApprovalNotes((prev) => ({ ...prev, [coId]: value }))
          }
          onApprove={handleApproveChangeOrder}
        />

        <PortalInvoices
          invoices={invoices}
          isSandbox={isSandbox}
          hasPendingChangeOrders={pendingCoCount > 0}
          simulatingInvoiceId={simulatingInvoiceId}
          onSimulatePayment={handleSimulatePayment}
        />

        {/* Rincian kontrak (collapsible) */}
        <section aria-labelledby="portal-deliverables-heading">
          <Card className="gap-0 overflow-hidden border border-border/80 py-0 ring-0">
            <button
              type="button"
              onClick={() => setDeliverablesOpen((prev) => !prev)}
              aria-expanded={deliverablesOpen}
              aria-controls="portal-deliverables-panel"
              className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-accent text-accent-foreground">
                  <ListChecks className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="portal-deliverables-heading"
                    className="font-heading text-base font-bold text-foreground"
                  >
                    Rincian kontrak ({deliverables.length})
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {PORTAL_COPY.deliverablesDescription}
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
                  <p className="rounded-[14px] border border-dashed border-border bg-muted/30 px-4 py-5 text-center text-xs text-muted-foreground">
                    Ringkasan hasil kerja kontrak belum tersedia.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {deliverables.map((item, idx) => (
                      <li
                        key={`${item.clause_ref ?? "deliv"}-${idx}`}
                        className="rounded-[14px] border border-border/75 bg-muted/20 p-3.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {item.clause_ref ? (
                            <Badge
                              variant="outline"
                              className="border-primary/25 bg-card text-[11px] text-primary"
                            >
                              {item.clause_ref}
                            </Badge>
                          ) : null}
                          <p className="text-sm font-semibold text-foreground">
                            {item.title || `Hasil kerja ${idx + 1}`}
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

        <PortalChangeRequestForm
          message={changeRequestMessage}
          submitting={changeRequestSubmitting}
          error={changeRequestError}
          submittedRequest={submittedRequest}
          onMessageChange={(val) => {
            setChangeRequestMessage(val);
            if (changeRequestError) setChangeRequestError(null);
          }}
          onSubmit={handleSubmitChangeRequest}
        />
      </main>

      <footer className="border-t border-border/70 bg-card/75">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
          <p>{PORTAL_COPY.footerLeft}</p>
          <p>{PORTAL_COPY.footerRight}</p>
        </div>
      </footer>
    </div>
  );
}
