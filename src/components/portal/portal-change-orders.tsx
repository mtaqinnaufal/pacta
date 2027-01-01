"use client";

import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  ShieldCheck,
} from "lucide-react";

import { Highlighter } from "@/components/motion/highlighter";
import { Stamp } from "@/components/motion/stamp";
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
import { PORTAL_COPY } from "@/lib/copy/labels";
import { formatDateTimeWIB, formatDateWIB, formatRupiah } from "@/lib/format";
import type { PortalChangeOrder } from "@/lib/portal/data";
import { cn } from "@/lib/utils";
import type { ChangeOrderStatus } from "@/types/database";

const MAX_APPROVAL_NOTE_LENGTH = 500;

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

function getCoStatusMeta(status: ChangeOrderStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "CLIENT_APPROVED":
      return {
        label: PORTAL_COPY.coStatusLabels.CLIENT_APPROVED,
        className: "border-success/35 bg-success/10 text-success",
      };
    case "CANCELLED":
      return {
        label: PORTAL_COPY.coStatusLabels.CANCELLED,
        className: "border-border bg-muted text-muted-foreground",
      };
    case "ISSUED":
    default:
      return {
        label: PORTAL_COPY.coStatusLabels.ISSUED,
        className: "border-warning/75 bg-warning/35 text-warning-foreground",
      };
  }
}

export interface PortalChangeOrdersProps {
  changeOrders: PortalChangeOrder[];
  approvalNotes: Record<string, string>;
  approvingId: string | null;
  onNoteChange: (coId: string, value: string) => void;
  onApprove: (co: PortalChangeOrder) => void;
}

export function PortalChangeOrders({
  changeOrders,
  approvalNotes,
  approvingId,
  onNoteChange,
  onApprove,
}: PortalChangeOrdersProps) {
  return (
    <section
      id="tahap-setujui"
      aria-labelledby="portal-change-orders-heading"
      className="scroll-mt-20 space-y-3.5"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
          aria-hidden="true"
        >
          1
        </span>
        <div>
          <h2
            id="portal-change-orders-heading"
            className="font-heading text-lg font-bold tracking-tight text-foreground sm:text-xl"
          >
            Setujui tambahan ({changeOrders.length})
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            {PORTAL_COPY.changeOrdersDescription}
          </p>
        </div>
      </div>

      {changeOrders.length === 0 ? (
        <Card className="border border-dashed border-border bg-muted/20 ring-0">
          <CardContent className="px-4 py-8 text-center text-sm text-muted-foreground">
            Belum ada tambahan kerja untuk proyek ini.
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
                data-slot="portal-co-card"
                className={cn(
                  "overflow-hidden border shadow-sm ring-0",
                  co.status === "ISSUED"
                    ? "border-warning/80"
                    : "border-border/80",
                )}
              >
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="font-heading text-base font-bold tracking-tight text-foreground sm:text-lg">
                          {co.co_number}
                        </CardTitle>
                        <Badge
                          variant="outline"
                          className={cn(
                            "h-auto px-2.5 py-0.5 text-[11px] font-semibold",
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

                    <div className="flex items-center justify-between gap-3 sm:block sm:text-right">
                      <p className="text-xs font-medium text-muted-foreground">
                        Total tambahan
                      </p>
                      <p className="font-heading text-xl font-extrabold tabular-nums tracking-tight text-primary">
                        {formatRupiah(co.total_amount_idr)}
                      </p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-0">
                  {/* Rincian Pekerjaan & Biaya */}
                  <div className="overflow-hidden rounded-[14px] border border-border/80 bg-muted/20">
                    <div className="border-b border-border/70 px-3.5 py-2 text-xs font-semibold text-muted-foreground">
                      Rincian pekerjaan &amp; biaya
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
                                <p className="text-sm font-semibold text-foreground break-words">
                                  {item.title}
                                </p>
                                {item.clause_ref ? (
                                  <Badge
                                    variant="outline"
                                    className="border-primary/25 bg-card text-[10px] text-primary"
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
                            <p className="shrink-0 font-heading text-sm font-bold tabular-nums text-foreground sm:text-right">
                              {formatRupiah(item.subtotal_idr)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="space-y-1.5 border-t border-border/70 bg-muted/35 px-3.5 py-3 text-xs">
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
                              −{formatRupiah(co.discount_idr)}
                            </span>
                          </div>
                        </>
                      ) : null}
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-sm font-bold text-foreground">
                        <span>Total tambahan kerja</span>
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
                          <span className="font-semibold text-foreground">
                            {safeFormatDate(co.new_deadline_date)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Dasar Pasal Kontrak dengan stabilo */}
                  {co.cited_clauses_json.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <BookOpen
                          className="size-3.5 text-primary"
                          aria-hidden="true"
                        />
                        Dasar pasal kontrak
                      </h3>
                      <div className="space-y-2">
                        {co.cited_clauses_json.map((clause, idx) => (
                          <div
                            key={`${clause.clause_ref}-${idx}`}
                            className="space-y-1.5 rounded-[14px] border border-border/75 bg-muted/20 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className="border-primary/30 bg-card text-[10px] font-semibold text-primary"
                              >
                                {clause.clause_ref}
                              </Badge>
                              {clause.verified ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                                  <ShieldCheck
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                  Sesuai kontrak
                                </span>
                              ) : null}
                            </div>
                            <Highlighter
                              active
                              block
                              delay={Math.min(idx * 0.1, 0.25)}
                              className="text-xs leading-relaxed"
                            >
                              &ldquo;{clause.verbatim_quote}&rdquo;
                            </Highlighter>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {co.status === "CLIENT_APPROVED" && co.client_approval_note ? (
                    <div className="rounded-[14px] border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs">
                      <p className="font-semibold text-success">
                        Catatan persetujuan Anda
                      </p>
                      <p className="mt-1 break-words text-foreground/90">
                        {co.client_approval_note}
                      </p>
                    </div>
                  ) : null}

                  <Separator />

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
                            onNoteChange(co.id, event.target.value)
                          }
                          maxLength={MAX_APPROVAL_NOTE_LENGTH}
                          rows={2}
                          placeholder="Mis. Disetujui, silakan lanjutkan sesuai jadwal baru."
                          disabled={isApproving}
                          className="text-base md:text-sm"
                        />
                      </div>

                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                          asChild
                          variant="outline"
                          size="default"
                          className="h-11 w-full rounded-full sm:w-auto"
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

                        <Button
                          type="button"
                          size="default"
                          data-slot="portal-approve-co-btn"
                          onClick={() => onApprove(co)}
                          disabled={isApproving}
                          className="h-11 w-full rounded-full px-6 text-sm font-semibold shadow-sm sm:w-auto"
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
                            ? PORTAL_COPY.approvingCoButton
                            : PORTAL_COPY.approveCoButton}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <Button
                        asChild
                        variant="outline"
                        size="default"
                        className="h-11 w-full rounded-full sm:w-auto"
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
                        <div className="flex items-center justify-center sm:justify-end">
                          <Stamp label="Disetujui" size="sm" />
                        </div>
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
  );
}
