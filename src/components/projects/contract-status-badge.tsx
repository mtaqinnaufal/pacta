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

/**
 * Penanda status kontrak bergaya editorial (titik + teks semantik tanpa kotak/bingkai),
 * agar tidak memicu tumpukan kapsul pada kartu proyek dan header detail.
 */
export function ContractStatusBadge({
  status,
  className,
}: ContractStatusBadgeProps) {
  if (status === "ACTIVE_BASELINE") {
    return (
      <span
        data-slot="contract-status-indicator"
        className={cn(
          "inline-flex items-center gap-1.5 text-[11px] font-semibold text-success",
          className,
        )}
      >
        <span
          className="size-1.5 shrink-0 rounded-full bg-success"
          aria-hidden="true"
        />
        {CONTRACT_STATUS_LABELS.ACTIVE_BASELINE}
      </span>
    );
  }

  if (status === "DRAFT") {
    return (
      <span
        data-slot="contract-status-indicator"
        className={cn(
          "inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800",
          className,
        )}
      >
        <span
          className="size-1.5 shrink-0 rounded-full bg-amber-600"
          aria-hidden="true"
        />
        {CONTRACT_STATUS_LABELS.DRAFT}
      </span>
    );
  }

  return (
    <span
      data-slot="contract-status-indicator"
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground",
        className,
      )}
    >
      <span
        className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50"
        aria-hidden="true"
      />
      {CONTRACT_EMPTY_STATUS_LABEL}
    </span>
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
