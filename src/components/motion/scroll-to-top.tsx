"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { ArrowUp } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Tombol melayang transparan di kanan bawah untuk kembali ke paling atas halaman.
 * Muncul halus setelah halaman digulir, menghormati mobile dock pada rute aplikasi,
 * serta aman untuk prefers-reduced-motion.
 */
export function ScrollToTopButton() {
  const pathname = usePathname();
  const { scrollY } = useScroll();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [visible, setVisible] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const next = latest > 320;
    if (next !== visible) {
      setVisible(next);
    }
  });

  // Rute dengan mobile dock di < 768px menaikkan posisi tombol agar tidak bertabrakan
  const hasMobileDock =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/approvals") ||
    pathname.startsWith("/audit-log") ||
    pathname.startsWith("/settings");

  function handleScrollTop() {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          key="scroll-to-top"
          type="button"
          data-slot="scroll-to-top-btn"
          aria-label="Kembali ke atas"
          title="Kembali ke atas"
          onClick={handleScrollTop}
          initial={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 0, y: 12, scale: 0.92 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 10, scale: 0.92 }
          }
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className={cn(
            "fixed right-4 z-40 flex size-11 items-center justify-center rounded-full border border-white/75 bg-white/45 text-foreground shadow-[0_8px_24px_-6px_rgba(20,33,61,0.18)] backdrop-blur-md transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none hover:border-primary/35 hover:bg-white/78 hover:text-primary active:translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 sm:right-6",
            hasMobileDock
              ? "bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6"
              : "bottom-5 sm:bottom-6",
          )}
        >
          <ArrowUp className="size-4.5" strokeWidth={2.25} aria-hidden="true" />
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
