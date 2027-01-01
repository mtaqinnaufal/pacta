"use client";

import { useSyncExternalStore } from "react";
import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Skeleton } from "@/components/ui/skeleton";
import { DASHBOARD_COPY } from "@/lib/copy/labels";
import type { DashboardChartItem } from "@/lib/dashboard/data";
import { formatRupiah } from "@/lib/format";

const emptySubscribe = () => () => {};

function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function formatCompactRupiah(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, "")} M`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")} jt`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)} rb`;
  }
  return String(value);
}

type TooltipPayloadItem = {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: DashboardChartItem;
};

function CustomRevenueTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const row = payload[0]?.payload;
  const baseValue = row?.base_value_idr ?? 0;
  const coValue = row?.change_order_value_idr ?? 0;
  const pendingValue = row?.pending_addendum_value_idr ?? 0;

  return (
    <div className="max-w-xs rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-md">
      <p className="font-heading leading-snug font-semibold text-foreground">
        {row?.project_name ?? "Proyek"}
      </p>
      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="inline-block size-2 rounded-sm"
              style={{ backgroundColor: "var(--chart-1)" }}
              aria-hidden="true"
            />
            {DASHBOARD_COPY.chartBaseLabel}
          </span>
          <span className="font-medium tabular-nums text-foreground">
            {formatRupiah(baseValue)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="inline-block size-2 rounded-sm"
              style={{ backgroundColor: "var(--chart-2)" }}
              aria-hidden="true"
            />
            {DASHBOARD_COPY.chartAddendumLabel}
          </span>
          <span className="font-medium tabular-nums text-foreground">
            {formatRupiah(coValue)}
          </span>
        </div>
        {pendingValue > 0 ? (
          <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-1.5">
            <span className="text-muted-foreground">Tambahan menunggu</span>
            <span className="font-medium tabular-nums text-warning-foreground">
              +{formatRupiah(pendingValue)}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function RevenueChart({ data }: { data: DashboardChartItem[] }) {
  const mounted = useIsMounted();

  if (data.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <BarChart3 className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            Belum ada data untuk divisualisasikan
          </p>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
            Grafik terisi otomatis setelah kamu punya proyek, kontrak terkunci,
            dan tambahan kerja.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-72 w-full min-w-0">
      {!mounted ? (
        <Skeleton className="h-72 w-full rounded-lg" />
      ) : (
        <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={260}>
          <BarChart
            data={data}
            margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
            barGap={6}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border)"
            />
            <XAxis
              dataKey="short_name"
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              interval={0}
            />
            <YAxis
              tickFormatter={formatCompactRupiah}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={48}
            />
            <Tooltip
              content={<CustomRevenueTooltip />}
              cursor={{ fill: "var(--muted)", opacity: 0.45 }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
              iconType="circle"
              iconSize={8}
            />
            <Bar
              dataKey="base_value_idr"
              name={DASHBOARD_COPY.chartBaseLabel}
              fill="var(--chart-1)"
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
            />
            <Bar
              dataKey="change_order_value_idr"
              name={DASHBOARD_COPY.chartAddendumLabel}
              fill="var(--chart-2)"
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
