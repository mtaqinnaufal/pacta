"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type CountUpProps = {
  value: number;
  format?: "rupiah" | "number";
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
};

/**
 * Menghitung naik angka uang saat pertama terlihat.
 * Menghormati prefers-reduced-motion (langsung tampilkan nilai akhir)
 * dan membersihkan animasi saat disembunyikan oleh <Activity>.
 */
export function CountUp({
  value,
  format = "rupiah",
  prefix = "",
  suffix = "",
  duration = 0.65,
  className,
}: CountUpProps) {
  const safeTarget = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const prevTargetRef = useRef<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || !inView) {
      return;
    }

    const from = prevTargetRef.current === null ? 0 : prevTargetRef.current;
    prevTargetRef.current = safeTarget;

    if (from === safeTarget) {
      return;
    }

    const controls = animate(from, safeTarget, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayValue(Math.round(latest));
      },
      onComplete: () => {
        setDisplayValue(safeTarget);
      },
    });

    return () => {
      controls.stop();
    };
  }, [safeTarget, inView, prefersReducedMotion, duration]);

  const renderedNumber = prefersReducedMotion || !inView ? safeTarget : displayValue;
  const formatted =
    format === "rupiah"
      ? formatRupiah(renderedNumber)
      : renderedNumber.toLocaleString("id-ID");

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
