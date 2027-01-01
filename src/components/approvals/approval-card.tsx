"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Receipt,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import {
  ACTION_TYPE_META,
  APPROVAL_STATUS_META,
  extractApprovalPreviewText,
  RISK_LEVEL_META,
  safeFormatDateTimeWIB,
  type ApprovalListItem,
} from "@/components/approvals/approval-meta";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { humanizeAuditText } from "@/lib/copy/labels";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface ApprovalCardProps {
  approval: ApprovalListItem;
}

export function ApprovalCard({ approval }: ApprovalCardProps) {
  const isPending = approval.status === "PENDING_APPROVAL";
  const actionMeta = ACTION_TYPE_META[approval.action_type];
  const riskMeta = RISK_LEVEL_META[approval.risk_level];
  const statusMeta = APPROVAL_STATUS_META[approval.status];
  const preview = extractApprovalPreviewText(approval);

  const projectName = approval.project?.name ?? "Proyek Tidak Diketahui";
  const clientName = approval.project?.client_name ?? "Klien";

  const ActionIcon =
    approval.action_type === "OVERDUE_REMINDER" ? Clock : Receipt;
  const RiskIcon =
    approval.risk_level === "HIGH"
      ? ShieldAlert
      : approval.risk_level === "MEDIUM"
        ? AlertTriangle
        : ShieldCheck;

  return (
    <Card
      data-slot="approval-card"
      data-approval-id={approval.id}
      data-status={approval.status}
      className={cn(
        "border bg-card ring-0 transition-colors hover:border-primary/45",
        isPending ? "border-warning/75" : "border-border/80",
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">
            {/* Baris metadata ringkas bergaya editorial */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium",
                  approval.action_type === "OVERDUE_REMINDER"
                    ? "text-amber-800"
                    : "text-primary",
                )}
              >
                <ActionIcon className="size-3.5 shrink-0" aria-hidden="true" />
                {actionMeta.label}
              </span>

              <span className="text-muted-foreground/60" aria-hidden="true">·</span>

              <span
                data-slot="risk-badge"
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
                <span>{riskMeta.label}</span>
              </span>

              <span className="text-muted-foreground/60" aria-hidden="true">·</span>

              <span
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

            {/* Nama proyek & klien */}
            <div className="min-w-0 space-y-0.5">
              <Link
                href={`/approvals/${approval.id}`}
                className="block truncate font-heading text-base font-semibold text-foreground transition-colors hover:text-primary"
              >
                {projectName}
              </Link>
              <p className="truncate text-xs text-muted-foreground">
                Klien: <span className="font-medium text-foreground/85">{clientName}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {safeFormatDateTimeWIB(approval.created_at)}
                </span>
              </p>
            </div>

            {/* Pratinjau ringkasan / catatan revisi / feedback */}
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground/80">
                {preview.label}:
              </span>{" "}
              {humanizeAuditText(preview.text)}
            </p>
          </div>

          {/* Nominal IDR & CTA */}
          <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-border/60 pt-3 md:flex-col md:items-end md:border-t-0 md:pt-0">
            <div className="md:text-right">
              <p className="text-xs font-medium text-muted-foreground">
                {approval.action_type === "CHANGE_ORDER"
                  ? isPending
                    ? "Usulan biaya"
                    : "Biaya final"
                  : "Nominal tagihan"}
              </p>
              <p className="font-heading text-lg font-bold tabular-nums text-foreground sm:text-xl">
                {formatRupiah(approval.total_amount_idr)}
              </p>
            </div>

            <Button
              asChild
              size="sm"
              variant={isPending ? "default" : "outline"}
              className="shrink-0 gap-1.5"
            >
              <Link href={`/approvals/${approval.id}`}>
                {isPending ? "Tinjau usulan" : "Lihat detail"}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
