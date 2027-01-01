"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

/**
 * Efek magnetis sangat halus (maksimal 4px) khusus tombol utama di hero desktop
 * (design.md Bagian 5: "Hanya tombol utama di hero yang magnetis").
 */
export function MagneticButtonWrap({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || event.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = ((event.clientX - rect.left) / rect.width - 0.5) * 8;
    const dy = ((event.clientY - rect.top) / rect.height - 0.5) * 6;
    setOffset({
      x: Math.max(-4, Math.min(4, Number(dx.toFixed(1)))),
      y: Math.max(-3, Math.min(3, Number(dy.toFixed(1)))),
    });
  }

  function handlePointerLeave() {
    if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
  }

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
              transition: "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)",
            }
      }
      className={cn("inline-block w-full sm:w-auto", className)}
    >
      {children}
    </div>
  );
}
