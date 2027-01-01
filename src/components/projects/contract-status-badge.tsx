import { CheckCircle2, FileClock, FileQuestion } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  CONTRACT_EMPTY_STATUS_LABEL,
  CONTRACT_STATUS_LABELS,
} from "@/lib/copy/labels";
import { cn } from "@/lib/utils";
import type { ContractDocumentStatus } from "@/types/database";

type ContractStatusBadgeProps = {
  status: ContractDocumentStatus | null | undefined;
  className?: string;
};

export function ContractStatusBadge({
  status,
  className,
}: ContractStatusBadgeProps) {
  if (status === "ACTIVE_BASELINE") {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-success/35 bg-success/10 text-success",
          className,
        )}
      >
        <CheckCircle2 className="size-3" aria-hidden="true" />
        {CONTRACT_STATUS_LABELS.ACTIVE_BASELINE}
      </Badge>
    );
  }

  if (status === "DRAFT") {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-warning/60 bg-warning/35 text-warning-foreground",
          className,
        )}
      >
        <FileClock className="size-3" aria-hidden="true" />
        {CONTRACT_STATUS_LABELS.DRAFT}
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn("border-border bg-muted/60 text-muted-foreground", className)}
    >
      <FileQuestion className="size-3" aria-hidden="true" />
      {CONTRACT_EMPTY_STATUS_LABEL}
    </Badge>
  );
}

/**
 * Menghitung persentase dan status kuota revisi dari kontrak.
 */
export function getRevisionQuotaMeta(
  revisionsUsed: number | null | undefined,
  revisionLimit: number | null | undefined,
) {
  const used = Math.max(0, Number.isFinite(revisionsUsed) ? Number(revisionsUsed) : 0);
  const hasLimit =
    typeof revisionLimit === "number" && Number.isFinite(revisionLimit) && revisionLimit >= 0;
  const limit = hasLimit ? revisionLimit : null;

  if (limit === null) {
    return {
      used,
      limit: null,
      percent: 0,
      isExhausted: false,
      isExceeded: false,
      isNearLimit: false,
      label: `${used} / —`,
    };
  }

  if (limit === 0) {
    return {
      used,
      limit: 0,
      percent: used > 0 ? 100 : 0,
      isExhausted: used >= 0,
      isExceeded: used > 0,
      isNearLimit: false,
      label: `${used} / 0`,
    };
  }

  const ratio = used / limit;
  const percent = Math.min(100, Math.round(ratio * 100));

  return {
    used,
    limit,
    percent,
    isExhausted: used >= limit,
    isExceeded: used > limit,
    isNearLimit: used < limit && ratio >= 0.75,
    label: `${used} / ${limit}`,
  };
}
