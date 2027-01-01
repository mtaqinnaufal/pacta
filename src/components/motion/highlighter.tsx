"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

type HighlighterProps = {
  children: React.ReactNode;
  /** Jika true, sapuan aktif seketika (tanpa menunggu scroll into view). */
  active?: boolean;
  /** Mode blok untuk kutipan pasal panjang multi-baris agar sapuan tetap rapi. */
  block?: boolean;
  delay?: number;
  className?: string;
};

/**
 * Sapuan stabilo khas Pacta menggunakan scaleX (transform-only, compositor-friendly).
 * Saat prefers-reduced-motion aktif, sorotan langsung terlihat penuh tanpa sapuan.
 */
export function Highlighter({
  children,
  active,
  block = false,
  delay = 0.08,
  className,
}: HighlighterProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const prefersReducedMotion = Boolean(useReducedMotion());

  const shouldReveal = active !== undefined ? active : inView;

  if (block) {
    return (
      <span
        ref={ref}
        data-slot="highlighter"
        className={cn(
          "relative isolate block overflow-hidden rounded-[10px] px-3 py-2",
          className,
        )}
      >
        <motion.span
          aria-hidden="true"
          initial={
            prefersReducedMotion
              ? { scaleX: shouldReveal ? 1 : 0 }
              : { scaleX: 0 }
          }
          animate={{ scaleX: shouldReveal ? 1 : 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }
          }
          style={{ transformOrigin: "left center" }}
          className="pointer-events-none absolute inset-0 z-0 bg-[var(--stabilo)]/45"
        />
        <span className="relative z-10 block text-[var(--tinta)]">
          {children}
        </span>
      </span>
    );
  }

  return (
    <span
      ref={ref}
      data-slot="highlighter"
      className={cn(
        "relative isolate inline-block px-1",
        className,
      )}
    >
      <motion.span
        aria-hidden="true"
        initial={
          prefersReducedMotion
            ? { scaleX: shouldReveal ? 1 : 0 }
            : { scaleX: 0 }
        }
        animate={{ scaleX: shouldReveal ? 1 : 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }
        }
        style={{ transformOrigin: "left center" }}
        className="pointer-events-none absolute inset-x-0 bottom-[0.06em] top-[0.14em] z-0 rounded-[4px] bg-[var(--stabilo)]/78"
      />
      <span className="relative z-10 text-[var(--tinta)]">{children}</span>
    </span>
  );
}
