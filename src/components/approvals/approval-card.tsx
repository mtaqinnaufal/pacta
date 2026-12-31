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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
        "border border-border/80 bg-card ring-0 transition-colors hover:border-primary/40",
        isPending && "border-l-[3px] border-l-warning",
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">
            {/* Baris badge utama */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn("gap-1 text-[11px]", actionMeta.className)}
              >
                <ActionIcon className="size-3" aria-hidden="true" />
                {actionMeta.label}
              </Badge>

              <Badge
                variant="outline"
                data-slot="risk-badge"
                className={cn("gap-1 text-[11px] font-semibold", riskMeta.className)}
              >
                <RiskIcon className="size-3" aria-hidden="true" />
                <span>{approval.risk_level}</span>
                <span className="hidden sm:inline font-normal opacity-90">
                  · {riskMeta.label}
                </span>
              </Badge>

              <Badge
                variant="outline"
                className={cn("text-[11px]", statusMeta.className)}
              >
                {statusMeta.label}
              </Badge>

              <Badge
                variant="outline"
                className="border-border bg-muted/60 font-mono text-[11px] tabular-nums text-foreground"
              >
                v{approval.version}
              </Badge>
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
              {preview.text}
            </p>
          </div>

          {/* Nominal IDR & CTA */}
          <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-border/60 pt-3 md:flex-col md:items-end md:border-t-0 md:pt-0">
            <div className="md:text-right">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {approval.action_type === "CHANGE_ORDER"
                  ? isPending
                    ? "Usulan Nilai"
                    : "Nilai Final"
                  : "Nominal Invoice"}
              </p>
              <p className="font-heading text-lg font-semibold tabular-nums text-foreground sm:text-xl">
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
                {isPending ? "Tinjau & Putuskan" : "Lihat Detail"}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
