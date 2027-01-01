"use client";

import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FlaskConical,
  Loader2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { PORTAL_COPY } from "@/lib/copy/labels";
import { formatDateTimeWIB, formatDateWIB, formatRupiah } from "@/lib/format";
import type { PortalInvoice } from "@/lib/portal/data";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/database";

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

function getInvoiceStatusMeta(status: InvoiceStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "PAID":
      return {
        label: PORTAL_COPY.invoiceStatusLabels.PAID,
        className: "border-success/35 bg-success/10 text-success",
      };
    case "CANCELLED":
      return {
        label: PORTAL_COPY.invoiceStatusLabels.CANCELLED,
        className: "border-border bg-muted text-muted-foreground",
      };
    case "UNPAID":
    default:
      return {
        label: PORTAL_COPY.invoiceStatusLabels.UNPAID,
        className: "border-warning/75 bg-warning/35 text-warning-foreground",
      };
  }
}

export interface PortalInvoicesProps {
  invoices: PortalInvoice[];
  isSandbox: boolean;
  hasPendingChangeOrders: boolean;
  simulatingInvoiceId: string | null;
  onSimulatePayment: (invoice: PortalInvoice) => void;
}

export function PortalInvoices({
  invoices,
  isSandbox,
  hasPendingChangeOrders,
  simulatingInvoiceId,
  onSimulatePayment,
}: PortalInvoicesProps) {
  return (
    <section
      id="tahap-bayar"
      aria-labelledby="portal-invoices-heading"
      className="scroll-mt-20 space-y-3.5"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
            hasPendingChangeOrders
              ? "bg-muted text-muted-foreground"
              : "bg-primary text-primary-foreground",
          )}
          aria-hidden="true"
        >
          2
        </span>
        <div>
          <h2
            id="portal-invoices-heading"
            className="font-heading text-lg font-bold tracking-tight text-foreground sm:text-xl"
          >
            Bayar tagihan ({invoices.length})
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            {PORTAL_COPY.invoicesDescription}
          </p>
        </div>
      </div>

      {invoices.length === 0 ? (
        <Card className="border border-dashed border-border bg-muted/20 ring-0">
          <CardContent className="px-4 py-8 text-center text-sm text-muted-foreground">
            Belum ada tagihan yang diterbitkan untuk proyek ini.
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
                data-slot="portal-invoice-card"
                className={cn(
                  "border shadow-sm ring-0",
                  inv.status === "UNPAID" && !hasPendingChangeOrders
                    ? "border-primary/40"
                    : "border-border/80",
                )}
              >
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading text-base font-bold tracking-tight text-foreground">
                          {inv.invoice_number}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "h-auto px-2.5 py-0.5 text-[11px] font-semibold",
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
                          <span className="font-semibold text-success">
                            Dibayar {safeFormatDateTime(inv.paid_at)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:block sm:text-right">
                      <p className="text-xs font-medium text-muted-foreground">
                        Nominal tagihan
                      </p>
                      <p className="font-heading text-xl font-extrabold tabular-nums tracking-tight text-foreground">
                        {formatRupiah(inv.amount_idr)}
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Tombol aksi utama + unduh PDF */}
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                    {inv.status === "UNPAID" && inv.midtrans_payment_url ? (
                      <Button
                        asChild
                        size="default"
                        variant={hasPendingChangeOrders ? "secondary" : "default"}
                        className="h-11 w-full rounded-full px-5 text-sm font-semibold sm:w-auto"
                      >
                        <a
                          href={inv.midtrans_payment_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <CreditCard className="size-4" aria-hidden="true" />
                          {isSandbox
                            ? PORTAL_COPY.payOnlineSandbox
                            : PORTAL_COPY.payOnlineLive}
                          <ExternalLink
                            className="size-3.5 opacity-80"
                            aria-hidden="true"
                          />
                        </a>
                      </Button>
                    ) : null}

                    <Button
                      asChild
                      variant="outline"
                      size="default"
                      className="h-11 w-full rounded-full sm:w-auto"
                    >
                      <a
                        href={`${inv.pdf_url}&download=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download className="size-4" aria-hidden="true" />
                        Unduh PDF tagihan
                      </a>
                    </Button>
                  </div>

                  {/* Kotak khusus uji coba untuk simulasi lunas */}
                  {isSandbox && inv.status === "UNPAID" ? (
                    <div
                      data-slot="portal-sandbox-simulate-box"
                      className="flex flex-col gap-2.5 rounded-[16px] border border-warning/75 bg-warning/25 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-0.5">
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-warning-foreground">
                          <FlaskConical
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          {PORTAL_COPY.simulateBoxTitle}
                        </p>
                        <p className="text-[11px] leading-snug text-warning-foreground/90">
                          Tidak ada uang asli yang berpindah. Pakai tombol ini
                          untuk menguji status pelunasan secara langsung.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        data-slot="portal-simulate-pay-btn"
                        onClick={() => onSimulatePayment(inv)}
                        disabled={isSimulating}
                        className="h-11 w-full shrink-0 rounded-full border-warning/75 bg-card text-xs font-semibold text-warning-foreground hover:bg-warning/35 sm:w-auto"
                      >
                        {isSimulating ? (
                          <Loader2
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                        )}
                        {isSimulating
                          ? PORTAL_COPY.simulatingButton
                          : PORTAL_COPY.simulateButton}
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
