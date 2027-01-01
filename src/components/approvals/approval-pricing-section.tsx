"use client";

import { Calendar, RotateCcw, Trash2, Wallet } from "lucide-react";

import { safeFormatDateWIB } from "@/components/approvals/approval-meta";
import { CountUp } from "@/components/motion/count-up";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/lib/format";
import {
  calculateApprovalTotals,
  type DiscountType,
  type LineItemEdit,
} from "@/lib/schemas/approval";
import { cn } from "@/lib/utils";

type ApprovalTotalsCalculation = ReturnType<typeof calculateApprovalTotals>;

export interface ApprovalPricingSectionProps {
  isPending: boolean;
  isChangeOrder: boolean;
  isAnySubmitting: boolean;
  lineItems: LineItemEdit[];
  discountType: DiscountType;
  discountValueInput: string;
  numericDiscountValue: number;
  newDeadlineDate: string;
  proposedDeadlineDate: string;
  currentProjectDeadline: string | null;
  proposedTotals: ApprovalTotalsCalculation | null;
  liveTotals: ApprovalTotalsCalculation | null;
  finalTotalsReadOnly: {
    items: LineItemEdit[];
    discount: {
      discountType: DiscountType;
      discountValue: number;
      discountIdr: number;
    };
    totals: ApprovalTotalsCalculation;
    deadlineDate: string;
  } | null;
  proposedTotalIdr: number;
  displayedFinalTotalIdr: number;
  deltaTotalIdr: number;
  onLineItemChange: (
    itemId: string,
    field: "estimated_hours" | "hourly_rate_idr",
    value: string,
  ) => void;
  onRemoveLineItem: (itemId: string) => void;
  onDiscountTypeChange: (value: string) => void;
  onDiscountValueChange: (value: string) => void;
  onNewDeadlineChange: (value: string) => void;
}

export function ApprovalPricingSection({
  isPending,
  isChangeOrder,
  isAnySubmitting,
  lineItems,
  discountType,
  discountValueInput,
  numericDiscountValue,
  newDeadlineDate,
  proposedDeadlineDate,
  currentProjectDeadline,
  proposedTotals,
  liveTotals,
  finalTotalsReadOnly,
  proposedTotalIdr,
  displayedFinalTotalIdr,
  deltaTotalIdr,
  onLineItemChange,
  onRemoveLineItem,
  onDiscountTypeChange,
  onDiscountValueChange,
  onNewDeadlineChange,
}: ApprovalPricingSectionProps) {
  return (
    <section
      aria-labelledby="approval-section-2-heading"
      data-slot="approval-section-pricing"
    >
      <Card className="border border-border/80 ring-0">
        <CardHeader className="pb-3">
          <div className="flex items-start gap-3">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
              aria-hidden="true"
            >
              2
            </span>
            <div className="min-w-0 space-y-0.5">
              <CardTitle
                id="approval-section-2-heading"
                className="font-heading text-base font-bold sm:text-lg"
              >
                Berapa
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                {isChangeOrder
                  ? isPending
                    ? "Kamu bisa ubah perkiraan jam, tarif per jam, beri diskon, atau geser tenggat baru. Total otomatis terhitung ulang."
                    : "Rincian biaya dan jadwal akhir yang tercatat untuk tambahan kerja ini."
                  : "Nominal tagihan mengikuti dokumen kontrak yang berlaku."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {isChangeOrder ? (
            <>
              {/* Daftar item (bisa diubah saat pending, read-only setelah diputuskan) */}
              {isPending ? (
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
                        className="space-y-3 rounded-[16px] border border-border/80 bg-muted/20 p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-heading text-sm font-bold text-foreground break-words">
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
                            onClick={() => onRemoveLineItem(item.item_id)}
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
                              className="text-xs text-muted-foreground"
                            >
                              Perkiraan jam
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
                                onLineItemChange(
                                  item.item_id,
                                  "estimated_hours",
                                  e.target.value,
                                )
                              }
                              className="h-10 bg-card tabular-nums"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor={`rate-${item.item_id}`}
                              className="text-xs text-muted-foreground"
                            >
                              Tarif / jam (IDR)
                            </Label>
                            <Input
                              id={`rate-${item.item_id}`}
                              type="number"
                              min={0}
                              step={10000}
                              value={item.hourly_rate_idr}
                              disabled={isAnySubmitting}
                              onChange={(e) =>
                                onLineItemChange(
                                  item.item_id,
                                  "hourly_rate_idr",
                                  e.target.value,
                                )
                              }
                              className="h-10 bg-card tabular-nums"
                            />
                          </div>

                          <div className="rounded-[12px] border border-border/65 bg-card px-3.5 py-2 sm:text-right">
                            <p className="text-[11px] text-muted-foreground">
                              Subtotal item
                            </p>
                            <p className="font-heading text-sm font-bold tabular-nums text-foreground">
                              {formatRupiah(rowSubtotal)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : finalTotalsReadOnly && finalTotalsReadOnly.items.length > 0 ? (
                <div className="space-y-2">
                  {finalTotalsReadOnly.totals.lineItemsWithSubtotals.map(
                    (item) => (
                      <div
                        key={item.item_id}
                        className="flex flex-col justify-between gap-1.5 rounded-[14px] border border-border/75 bg-muted/20 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground break-words">
                            {item.title}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {item.estimated_hours} jam ×{" "}
                            {formatRupiah(item.hourly_rate_idr)}/jam
                          </p>
                        </div>
                        <span className="shrink-0 font-heading text-sm font-bold tabular-nums text-foreground">
                          {formatRupiah(item.subtotal_idr)}
                        </span>
                      </div>
                    ),
                  )}
                </div>
              ) : null}

              {/* Kontrol Diskon & Tenggat Baru saat pending */}
              {isPending ? (
                <>
                  <Separator />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="space-y-1.5 sm:col-span-4">
                      <Label
                        htmlFor="discount-type-select"
                        className="text-xs font-medium"
                      >
                        Diskon
                      </Label>
                      <Select
                        value={discountType}
                        onValueChange={onDiscountTypeChange}
                        disabled={isAnySubmitting}
                      >
                        <SelectTrigger
                          id="discount-type-select"
                          className="h-10 w-full bg-card"
                        >
                          <SelectValue placeholder="Pilih diskon" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">Tanpa diskon</SelectItem>
                          <SelectItem value="FIXED_IDR">
                            Potongan nominal (IDR)
                          </SelectItem>
                          <SelectItem value="PERCENT">
                            Potongan persen (%)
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
                          ? "Nilai diskon (%)"
                          : "Nilai diskon (IDR)"}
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
                        value={discountType === "NONE" ? "" : discountValueInput}
                        onChange={(e) => onDiscountValueChange(e.target.value)}
                        className="h-10 bg-card tabular-nums"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-4">
                      <div className="flex items-center justify-between gap-2">
                        <Label
                          htmlFor="new-deadline-input"
                          className="text-xs font-medium"
                        >
                          Tenggat baru
                        </Label>
                        {newDeadlineDate !== proposedDeadlineDate &&
                        proposedDeadlineDate ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNewDeadlineChange(proposedDeadlineDate)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                          >
                            <RotateCcw className="size-3" aria-hidden="true" />
                            Kembalikan
                          </button>
                        ) : null}
                      </div>
                      <Input
                        id="new-deadline-input"
                        type="date"
                        value={newDeadlineDate}
                        disabled={isAnySubmitting}
                        onChange={(e) => onNewDeadlineChange(e.target.value)}
                        className="h-10 bg-card tabular-nums"
                      />
                    </div>
                  </div>
                </>
              ) : null}

              {/* Ringkasan perbandingan angka */}
              {liveTotals && proposedTotals ? (
                <div className="space-y-3 rounded-[18px] border border-primary/25 bg-accent/45 p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-[14px] border border-border/75 bg-card p-3.5">
                      <p className="text-xs text-muted-foreground">
                        Hitungan awal Capi
                      </p>
                      <p
                        data-slot="proposed-total-idr"
                        className="mt-1 font-heading text-lg font-bold tabular-nums text-foreground"
                      >
                        {formatRupiah(proposedTotals.finalTotalAmountIdr)}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {proposedTotals.totalHours} jam · +
                        {proposedTotals.addedWorkdays} hari kerja
                      </p>
                    </div>

                    <div className="rounded-[14px] border border-primary/35 bg-card p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-xs font-semibold text-primary">
                          {isPending ? "Total akhir kamu" : "Total akhir disetujui"}
                        </p>
                        {deltaTotalIdr !== 0 ? (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] tabular-nums",
                              deltaTotalIdr < 0
                                ? "border-success/35 bg-success/10 text-success"
                                : "border-warning/75 bg-warning/35 text-warning-foreground",
                            )}
                          >
                            {deltaTotalIdr < 0 ? "Turun " : "Naik "}
                            {formatRupiah(Math.abs(deltaTotalIdr))}
                          </Badge>
                        ) : null}
                      </div>
                      <p
                        data-slot="final-total-idr"
                        className="mt-1 font-heading text-xl font-extrabold tabular-nums text-primary"
                      >
                        <CountUp value={displayedFinalTotalIdr} />
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {isPending
                          ? `${liveTotals.totalHours} jam · +${liveTotals.addedWorkdays} hari kerja`
                          : finalTotalsReadOnly
                            ? `${finalTotalsReadOnly.totals.totalHours} jam · +${finalTotalsReadOnly.totals.addedWorkdays} hari kerja`
                            : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      Subtotal{" "}
                      <strong className="font-semibold text-foreground">
                        {formatRupiah(
                          isPending
                            ? liveTotals.subtotalBeforeDiscountIdr
                            : (finalTotalsReadOnly?.totals
                                .subtotalBeforeDiscountIdr ?? 0),
                        )}
                      </strong>
                      {(isPending
                        ? liveTotals.discountIdr
                        : (finalTotalsReadOnly?.totals.discountIdr ?? 0)) > 0 ? (
                        <>
                          {" · "}Diskon{" "}
                          <strong className="font-semibold text-destructive">
                            −
                            {formatRupiah(
                              isPending
                                ? liveTotals.discountIdr
                                : (finalTotalsReadOnly?.totals.discountIdr ?? 0),
                            )}
                          </strong>
                          {isPending && discountType === "PERCENT"
                            ? ` (${numericDiscountValue}%)`
                            : ""}
                        </>
                      ) : null}
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <Calendar
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      Tenggat baru:{" "}
                      {safeFormatDateWIB(
                        isPending
                          ? newDeadlineDate || currentProjectDeadline
                          : finalTotalsReadOnly?.deadlineDate ||
                              currentProjectDeadline,
                      )}
                    </span>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex flex-col gap-3 rounded-[18px] border border-primary/25 bg-accent/45 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Wallet className="size-3.5 text-primary" aria-hidden="true" />
                  Nominal tagihan yang diingatkan
                </p>
                <p
                  data-slot="final-total-idr"
                  className="font-heading text-2xl font-extrabold tabular-nums text-primary"
                >
                  <CountUp value={proposedTotalIdr} />
                </p>
              </div>
              <p className="text-xs text-muted-foreground sm:max-w-xs sm:text-right">
                Nilai tagihan dikunci mengikuti kontrak dan tidak dapat diubah di
                pengingat.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
