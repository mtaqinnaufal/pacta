"use client";

import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

type StampProps = {
  label?: string;
  sublabel?: string;
  size?: "sm" | "md";
  className?: string;
};

/**
 * Cap "Disetujui" bergaya stempel tinta dengan animasi hentakan spring
 * (design.md Bagian 5: stiffness 300, damping 20). Tidak pernah memakai scale(0).
 */
export function Stamp({
  label = "Disetujui",
  sublabel,
  size = "md",
  className,
}: StampProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      data-slot="approved-stamp"
      initial={
        prefersReducedMotion
          ? { opacity: 1, scale: 1, rotate: -4 }
          : { opacity: 0, scale: 1.48, rotate: -13 }
      }
      animate={{ opacity: 1, scale: 1, rotate: -4 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 300, damping: 20, mass: 0.85 }
      }
      className={cn(
        "inline-flex select-none items-center gap-2 rounded-[14px] border-2 border-[var(--lunas)] bg-[var(--lunas)]/8 text-[var(--lunas)] shadow-xs",
        size === "sm" ? "px-2.5 py-1" : "px-4 py-2",
        className,
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border border-[var(--lunas)]/50 bg-[var(--lunas)]/12",
          size === "sm" ? "size-5" : "size-7",
        )}
      >
        <Check
          className={cn(size === "sm" ? "size-3" : "size-4")}
          strokeWidth={2.75}
          aria-hidden="true"
        />
      </span>
      <span className="leading-tight">
        <span
          className={cn(
            "block font-heading font-extrabold uppercase tracking-[0.08em]",
            size === "sm" ? "text-xs" : "text-sm sm:text-base",
          )}
        >
          {label}
        </span>
        {sublabel ? (
          <span className="block text-[10px] font-medium opacity-85 tabular-nums">
            {sublabel}
          </span>
        ) : null}
      </span>
    </motion.div>
  );
}
