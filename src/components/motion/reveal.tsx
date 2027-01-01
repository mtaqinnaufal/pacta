"use client";

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

type RevealProps = {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
};

/**
 * Reveal ringan yang hanya berjalan sekali saat masuk layar.
 * Memakai opacity awal tinggi agar konten tidak pernah terjebak hilang (blank)
 * saat perpindahan viewport atau mode reduced motion.
 */
export function Reveal({
  children,
  delay = 0,
  y = 14,
  className,
}: RevealProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0.94, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : {
              duration: 0.44,
              delay,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      className={cn("min-w-0", className)}
    >
      {children}
    </motion.div>
  );
}
