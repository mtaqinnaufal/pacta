"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

type SpotlightCardProps = {
  children: React.ReactNode;
  className?: string;
};

/**
 * Kartu bento dengan sorotan cahaya mengikuti kursor dan miring halus maksimal 3 derajat
 * (khusus pointer mouse desktop, nonaktif di perangkat sentuh & reduced motion).
 */
export function SpotlightCard({ children, className }: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [hoverState, setHoverState] = useState<{
    active: boolean;
    x: number;
    y: number;
    rx: number;
    ry: number;
  }>({ active: false, x: 50, y: 50, rx: 0, ry: 0 });

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || event.pointerType !== "mouse") return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));

    // Maksimal miring 2.6 derajat (selalu <= 3 deg sesuai design.md)
    const ry = (px - 0.5) * 5.2;
    const rx = (0.5 - py) * 5.2;

    setHoverState({
      active: true,
      x: Math.round(px * 100),
      y: Math.round(py * 100),
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
    });
  }

  function handlePointerLeave() {
    setHoverState((prev) =>
      prev.active ? { active: false, x: prev.x, y: prev.y, rx: 0, ry: 0 } : prev,
    );
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transform: hoverState.active
                ? `perspective(900px) rotateX(${hoverState.rx}deg) rotateY(${hoverState.ry}deg)`
                : "perspective(900px) rotateX(0deg) rotateY(0deg)",
              transition: hoverState.active
                ? "transform 140ms cubic-bezier(0.22, 1, 0.36, 1)"
                : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }
      }
      className={cn(
        "relative overflow-hidden rounded-[22px] border border-border/85 bg-card shadow-xs",
        className,
      )}
    >
      {!prefersReducedMotion ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-200"
          style={{
            opacity: hoverState.active ? 1 : 0,
            background: `radial-gradient(360px circle at ${hoverState.x}% ${hoverState.y}%, rgba(43, 79, 224, 0.09), transparent 70%)`,
          }}
        />
      ) : null}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
