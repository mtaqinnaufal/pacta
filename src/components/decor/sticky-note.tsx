"use client";

import { motion, useReducedMotion } from "motion/react";
import { Paperclip } from "lucide-react";

import { cn } from "@/lib/utils";

type StickyNoteProps = {
  text: string;
  subtext?: string;
  rotate?: number;
  className?: string;
};

/**
 * Catatan tempel hias yang bisa digeser pelan (drag) + klip kertas berayun saat disentuh.
 * Tidak menghalangi konten penting dan tidak memindahkan elemen di mode reduced motion.
 */
export function StickyNote({
  text,
  subtext,
  rotate = -2.5,
  className,
}: StickyNoteProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      drag={!prefersReducedMotion}
      dragConstraints={{ top: -24, bottom: 24, left: -24, right: 24 }}
      dragElastic={0.2}
      whileDrag={prefersReducedMotion ? undefined : { scale: 1.03, rotate: 0 }}
      initial={{ rotate }}
      className={cn(
        "group relative select-none rounded-[14px] border border-[#E6C545]/80 bg-[#FFF5BF] px-3.5 py-2.5 text-left text-xs text-[var(--tinta)] shadow-sm",
        !prefersReducedMotion && "cursor-grab active:cursor-grabbing",
        className,
      )}
    >
      <motion.span
        aria-hidden="true"
        className="absolute -top-2.5 right-3 inline-flex size-6 items-center justify-center rounded-full bg-card/90 text-primary shadow-xs ring-1 ring-border/70"
        whileHover={prefersReducedMotion ? undefined : { rotate: 18 }}
        transition={{ type: "spring", stiffness: 320, damping: 16 }}
      >
        <Paperclip className="size-3.5" />
      </motion.span>
      <p className="font-heading text-xs font-bold leading-snug">{text}</p>
      {subtext ? (
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--tinta)]/75">
          {subtext}
        </p>
      ) : null}
    </motion.div>
  );
}
