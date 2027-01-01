import { AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getRevisionQuotaMeta } from "@/components/projects/contract-status-badge";
import { cn } from "@/lib/utils";

export interface RevisionDotMeterProps {
  used: number | null | undefined;
  limit: number | null | undefined;
  compact?: boolean;
  className?: string;
}

/**
 * Meteran titik jatah revisi (design.md Bagian 8.3):
 * menampilkan titik terpakai vs sisa (mis. ● ● 2 dari 2 terpakai).
 */
export function RevisionDotMeter({
  used,
  limit,
  compact = false,
  className,
}: RevisionDotMeterProps) {
  const quota = getRevisionQuotaMeta(used, limit);
  const dotCount = quota.limit !== null ? Math.min(Math.max(quota.limit, 1), 6) : 0;
  const filledDots =
    quota.limit !== null && quota.limit > 0
      ? Math.min(dotCount, Math.round((quota.used / quota.limit) * dotCount))
      : 0;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted-foreground">Jatah revisi</span>
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "font-semibold tabular-nums",
              quota.isExhausted
                ? "text-destructive"
                : quota.isNearLimit
                  ? "text-warning-foreground"
                  : "text-foreground",
            )}
          >
            {quota.limit !== null
              ? `${quota.used} dari ${quota.limit} terpakai`
              : `${quota.used} terpakai`}
          </span>
          {quota.isExhausted ? (
            <Badge
              variant="outline"
              className="h-5 gap-1 border-destructive/35 bg-[var(--luar-lembut)] px-1.5 text-[10px] font-semibold text-destructive"
            >
              <AlertTriangle className="size-2.5" aria-hidden="true" />
              Habis
            </Badge>
          ) : null}
        </div>
      </div>

      {quota.limit !== null ? (
        <div
          role="meter"
          aria-label={`Jatah revisi ${quota.used} dari ${quota.limit} terpakai`}
          aria-valuemin={0}
          aria-valuemax={quota.limit}
          aria-valuenow={quota.used}
          className="flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5">
            {Array.from({ length: dotCount }).map((_, idx) => {
              const filled = idx < filledDots;
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={cn(
                    "rounded-full transition-colors",
                    compact ? "size-2.5" : "size-3",
                    filled
                      ? quota.isExhausted
                        ? "bg-destructive"
                        : quota.isNearLimit
                          ? "bg-warning ring-1 ring-warning-foreground/25"
                          : "bg-primary"
                      : "bg-border",
                  )}
                />
              );
            })}
          </div>
          {!quota.isExhausted ? (
            <span className="text-[11px] tabular-nums text-muted-foreground">
              Sisa {Math.max(0, quota.limit - quota.used)}
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          Batas revisi belum ditentukan
        </p>
      )}
    </div>
  );
}
