"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

export type CapiState =
  | "idle"
  | "wave"
  | "reading"
  | "searching"
  | "counting"
  | "waiting"
  | "stamp"
  | "happy"
  | "confused"
  | "sleeping";

export type CapiProps = {
  state?: CapiState;
  size?: number;
  /** Saat kolom kata sandi aktif di halaman masuk, Capi menutup mata. */
  coverEyes?: boolean;
  /** Bawaan true (hiasan, `aria-hidden`). Set false hanya jika Capi berdiri sendiri sebagai gambar bermakna. */
  decorative?: boolean;
  className?: string;
};

const SPRING_BOUNCY = {
  type: "spring",
  stiffness: 300,
  damping: 20,
} as const;

const SPRING_SETTLE = {
  type: "spring",
  stiffness: 280,
  damping: 26,
} as const;

const MOUTH_PATHS: Record<CapiState, string> = {
  idle: "M89 108 q11 11 22 0",
  wave: "M87 107 q13 14 26 0",
  reading: "M93 110 q7 4 14 0",
  searching: "M92 109 q8 6 16 0",
  counting: "M90 108 q10 9 20 0",
  waiting: "M90 109 q10 7 20 0",
  stamp: "M86 106 q14 15 28 0",
  happy: "M85 105 q15 17 30 0",
  confused: "M91 113 q9 -6 18 1",
  sleeping: "M94 111 q6 4 12 0",
};

export function Capi({
  state = "idle",
  size = 140,
  coverEyes = false,
  decorative = true,
  className,
}: CapiProps) {
  const uid = useId().replace(/:/g, "");
  const prefersReducedMotion = Boolean(useReducedMotion());
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [blinking, setBlinking] = useState(false);
  const [pupilOffset, setPupilOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  // Kedipan alami tiap 4-6 detik untuk state yang matanya terbuka.
  useEffect(() => {
    if (
      prefersReducedMotion ||
      coverEyes ||
      state === "sleeping" ||
      state === "happy"
    ) {
      return;
    }

    let timeoutId: number | null = null;
    let blinkEndId: number | null = null;
    let cancelled = false;

    const scheduleBlink = () => {
      const delay = 4000 + Math.floor(Math.random() * 2000);
      timeoutId = window.setTimeout(() => {
        if (cancelled) return;
        setBlinking(true);
        blinkEndId = window.setTimeout(() => {
          if (cancelled) return;
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();

    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (blinkEndId !== null) window.clearTimeout(blinkEndId);
      setBlinking(false);
    };
  }, [prefersReducedMotion, coverEyes, state]);

  // Pupil mengikuti kursor saat idle/waiting di perangkat dengan pointer halus.
  useEffect(() => {
    if (
      prefersReducedMotion ||
      coverEyes ||
      (state !== "idle" && state !== "waiting")
    ) {
      return;
    }

    if (
      typeof window === "undefined" ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return;
    }

    let rafId: number | null = null;
    let lastClientX = 0;
    let lastClientY = 0;

    const updatePupils = () => {
      rafId = null;
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height * 0.4;
      const dx = lastClientX - centerX;
      const dy = lastClientY - centerY;
      const distance = Math.hypot(dx, dy) || 1;
      const maxPull = 4.2;
      const ratio = Math.min(1, distance / 260);

      setPupilOffset({
        x: (dx / distance) * maxPull * ratio,
        y: (dy / distance) * maxPull * ratio,
      });
    };

    const handlePointerMove = (event: PointerEvent) => {
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updatePupils);
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion, coverEyes, state]);

  const height = Math.round((size * 220) / 200);
  const showEyesClosed = state === "sleeping" || blinking;
  const activePupilOffset =
    !prefersReducedMotion &&
    !coverEyes &&
    (state === "idle" || state === "waiting")
      ? pupilOffset
      : { x: 0, y: 0 };

  const bodyAnimate = prefersReducedMotion
    ? { y: 0, rotate: 0, scaleY: 1 }
    : state === "idle" || state === "waiting"
      ? {
          y: [0, -3.5, 0],
          rotate: 0,
          scaleY: 1,
          transition: { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const },
        }
      : state === "happy"
        ? {
            y: [0, -10, 0, -5, 0],
            rotate: [0, -2, 2, 0],
            scaleY: 1,
            transition: { duration: 1.4, repeat: Infinity, repeatDelay: 1.2 },
          }
        : state === "stamp"
          ? {
              y: [0, -14, 4, 0],
              scaleY: [1, 1.03, 0.94, 1],
              transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const },
            }
          : state === "sleeping"
            ? {
                y: [0, 1.5, 0],
                scaleY: [1, 0.985, 1],
                transition: { duration: 4.2, repeat: Infinity, ease: "easeInOut" as const },
              }
            : { y: 0, rotate: 0, scaleY: 1, transition: SPRING_SETTLE };

  const headAnimate = prefersReducedMotion
    ? { rotate: state === "confused" ? -9 : 0 }
    : state === "confused"
      ? { rotate: [-7, -11, -7], transition: { duration: 2.8, repeat: Infinity, ease: "easeInOut" as const } }
      : state === "wave"
        ? { rotate: [0, -3, 2, 0], transition: { duration: 1.8, repeat: Infinity, ease: "easeInOut" as const } }
        : { rotate: 0, transition: SPRING_SETTLE };

  const pupilsAnimate = prefersReducedMotion
    ? { x: 0, y: 0 }
    : state === "reading"
      ? {
          x: [-4.5, 4.5, -4.5],
          y: 3.5,
          transition: { duration: 2.1, repeat: Infinity, ease: "easeInOut" as const },
        }
      : state === "searching"
        ? {
            x: [3.5, -3.5, 3.5],
            y: [1, 3, 1],
            transition: { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const },
          }
        : state === "confused"
          ? { x: 2.5, y: -2.5, transition: SPRING_SETTLE }
          : {
              x: activePupilOffset.x,
              y: activePupilOffset.y,
              transition: { duration: 0.14 },
            };

  const leftArmAnimate =
    state === "waiting"
      ? { rotate: 52, x: 4, y: -12, transition: SPRING_BOUNCY }
      : state === "reading"
        ? { rotate: 46, x: 10, y: -6, transition: SPRING_SETTLE }
        : { rotate: 0, x: 0, y: 0, transition: SPRING_SETTLE };

  const rightArmAnimate =
    state === "wave"
      ? prefersReducedMotion
        ? { rotate: -48, x: 2, y: -18 }
        : {
            rotate: [-40, -68, -36, -68, -40],
            x: 2,
            y: -18,
            transition: { duration: 1.5, repeat: Infinity, ease: "easeInOut" as const },
          }
      : state === "waiting"
        ? { rotate: -52, x: -4, y: -12, transition: SPRING_BOUNCY }
        : state === "reading"
          ? { rotate: -46, x: -10, y: -6, transition: SPRING_SETTLE }
          : state === "searching"
            ? { rotate: -24, x: 2, y: -6, transition: SPRING_SETTLE }
            : { rotate: 0, x: 0, y: 0, transition: SPRING_SETTLE };

  const shadowAnimate = prefersReducedMotion
    ? { scaleX: 1, opacity: 0.12 }
    : state === "happy"
      ? {
          scaleX: [1, 0.86, 1, 0.92, 1],
          opacity: [0.12, 0.08, 0.12, 0.09, 0.12],
          transition: { duration: 1.4, repeat: Infinity, repeatDelay: 1.2 },
        }
      : state === "stamp"
        ? {
            scaleX: [1, 0.82, 1.08, 1],
            opacity: [0.12, 0.07, 0.18, 0.12],
            transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const },
          }
        : { scaleX: 1, opacity: 0.12 };

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 220"
      width={size}
      height={height}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Capi, maskot Pacta"}
      data-slot="capi-mascot"
      data-capi-state={state}
      className={cn("shrink-0 overflow-visible select-none", className)}
    >
      {/* Bayangan alas */}
      <motion.ellipse
        id={`capi-shadow-${uid}`}
        cx="100"
        cy="208"
        rx="62"
        ry="7"
        fill="#14213D"
        animate={shadowAnimate}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      />

      {/* Cap "Disetujui" saat state stamp */}
      {state === "stamp" ? (
        <motion.g
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: prefersReducedMotion ? 0 : 0.25, duration: 0.25 }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        >
          <rect
            x="118"
            y="182"
            width="72"
            height="24"
            rx="7"
            transform="rotate(-8 154 194)"
            fill="#FFFFFF"
            stroke="#0B7A5A"
            strokeWidth="2.5"
          />
          <text
            x="154"
            y="198"
            textAnchor="middle"
            transform="rotate(-8 154 194)"
            fill="#0B7A5A"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--font-heading), sans-serif"
          >
            Disetujui
          </text>
        </motion.g>
      ) : null}

      {/* Konfeti kecil saat state happy (non-reduced motion) */}
      {state === "happy" && !prefersReducedMotion ? (
        <g>
          <motion.circle
            cx="32"
            cy="52"
            r="4.5"
            fill="#FFD84D"
            animate={{ y: [-4, 4, -4], opacity: [0.9, 1, 0.9] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          />
          <motion.rect
            x="164"
            y="40"
            width="8"
            height="8"
            rx="2"
            fill="#0B7A5A"
            animate={{ y: [0, -6, 0], rotate: [12, 32, 12] }}
            transition={{ duration: 2, repeat: Infinity }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          />
          <motion.circle
            cx="172"
            cy="78"
            r="3.5"
            fill="#2B4FE0"
            animate={{ y: [2, -5, 2] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          />
        </g>
      ) : null}

      {/* Tumpukan koin untuk state counting */}
      {state === "counting" ? (
        <g transform="translate(154, 152)">
          {[0, 1, 2].map((index) => (
            <motion.g
              key={index}
              initial={
                prefersReducedMotion
                  ? { opacity: 1, y: 0 }
                  : { opacity: 0, y: -10 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: prefersReducedMotion ? 0 : index * 0.14,
                duration: 0.28,
              }}
            >
              <ellipse
                cx="14"
                cy={38 - index * 9}
                rx="15"
                ry="5.5"
                fill="#FFD84D"
                stroke="#14213D"
                strokeWidth="2.4"
              />
              <path
                d={`M0 ${38 - index * 9} v5 a15 5.5 0 0 0 28 0 v-5`}
                fill="#F5C428"
                stroke="#14213D"
                strokeWidth="2.2"
              />
            </motion.g>
          ))}
        </g>
      ) : null}

      <motion.g
        id={`capi-body-${uid}`}
        animate={bodyAnimate}
        style={{ transformBox: "fill-box", transformOrigin: "bottom center" }}
      >
        {/* Alas karet stempel + bantalan stabilo */}
        <rect x="38" y="184" width="124" height="18" rx="9" fill="#14213D" />
        <rect x="46" y="160" width="108" height="30" rx="14" fill="#FFD84D" />
        <path
          d="M76 132 h48 q-6 16 6 30 h-60 q12-14 6-30z"
          fill="#1E38B0"
        />

        {/* Kepala Capi */}
        <motion.g
          id={`capi-head-${uid}`}
          animate={headAnimate}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        >
          <circle cx="100" cy="82" r="62" fill="#2B4FE0" />
          <path
            d="M56 58 q12-26 40-30"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="7"
            strokeLinecap="round"
            opacity=".35"
          />

          <g id={`capi-eyes-${uid}`}>
            {showEyesClosed ? (
              <>
                <path
                  d="M64 84 q13 8 26 0"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M110 84 q13 8 26 0"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <ellipse cx="77" cy="82" rx="15" ry="18" fill="#FFFFFF" />
                <ellipse cx="123" cy="82" rx="15" ry="18" fill="#FFFFFF" />
                <motion.g
                  id={`capi-pupils-${uid}`}
                  animate={pupilsAnimate}
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                >
                  <circle cx="80" cy="85" r="9" fill="#14213D" />
                  <circle cx="120" cy="85" r="9" fill="#14213D" />
                  <circle cx="83" cy="81" r="3.2" fill="#FFFFFF" />
                  <circle cx="123" cy="81" r="3.2" fill="#FFFFFF" />
                </motion.g>
              </>
            )}
          </g>

          <ellipse cx="57" cy="106" rx="9" ry="5.5" fill="#FF8A80" opacity=".85" />
          <ellipse cx="143" cy="106" rx="9" ry="5.5" fill="#FF8A80" opacity=".85" />
          <path
            id={`capi-mouth-${uid}`}
            d={MOUTH_PATHS[state]}
            fill="none"
            stroke="#14213D"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </motion.g>

        {/* Lembar kertas kecil saat reading */}
        {state === "reading" ? (
          <g transform="translate(66, 134)">
            <rect
              x="0"
              y="0"
              width="68"
              height="44"
              rx="6"
              fill="#FFFFFF"
              stroke="#14213D"
              strokeWidth="2.5"
            />
            <line
              x1="12"
              y1="14"
              x2="56"
              y2="14"
              stroke="#FFD84D"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1="12"
              y1="26"
              x2="48"
              y2="26"
              stroke="#14213D"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.45"
            />
            <line
              x1="12"
              y1="34"
              x2="38"
              y2="34"
              stroke="#14213D"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.35"
            />
          </g>
        ) : null}

        {/* Lengan kiri & kanan (saat tidak menutup mata) */}
        {!coverEyes ? (
          <>
            <motion.path
              id={`capi-arm-left-${uid}`}
              d="M52 128 q-22 8-24 28"
              fill="none"
              stroke="#1E38B0"
              strokeWidth="12"
              strokeLinecap="round"
              animate={leftArmAnimate}
              style={{ transformBox: "fill-box", transformOrigin: "top right" }}
            />
            <motion.path
              id={`capi-arm-right-${uid}`}
              d="M148 128 q22 8 24 28"
              fill="none"
              stroke="#1E38B0"
              strokeWidth="12"
              strokeLinecap="round"
              animate={rightArmAnimate}
              style={{ transformBox: "fill-box", transformOrigin: "top left" }}
            />
          </>
        ) : (
          <motion.g
            initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0.4, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_BOUNCY}
          >
            <path
              id={`capi-arm-left-${uid}`}
              d="M46 128 q-8 -34 26 -46"
              fill="none"
              stroke="#1E38B0"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <circle cx="77" cy="82" r="16" fill="#1E38B0" />
            <path
              id={`capi-arm-right-${uid}`}
              d="M154 128 q8 -34 -26 -46"
              fill="none"
              stroke="#1E38B0"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <circle cx="123" cy="82" r="16" fill="#1E38B0" />
          </motion.g>
        )}
      </motion.g>

      {/* Kaca pembesar untuk state searching */}
      <motion.g
        id={`capi-lens-${uid}`}
        animate={
          state === "searching"
            ? prefersReducedMotion
              ? { opacity: 1, x: 0, y: 0 }
              : {
                  opacity: 1,
                  x: [-10, 6, -10],
                  y: [0, -6, 0],
                  transition: {
                    opacity: { duration: 0.2 },
                    x: { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const },
                    y: { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const },
                  },
                }
            : { opacity: 0, transition: { duration: 0.15 } }
        }
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        <circle
          cx="163"
          cy="135"
          r="22"
          fill="#FFFFFF"
          fillOpacity=".6"
          stroke="#14213D"
          strokeWidth="6"
        />
        <path
          d="M170 156 l8 18"
          stroke="#14213D"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </motion.g>

      {/* Tanda tanya untuk state confused */}
      {state === "confused" ? (
        <motion.text
          x="164"
          y="46"
          fill="#14213D"
          fontSize="28"
          fontWeight="700"
          fontFamily="var(--font-heading), sans-serif"
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { y: [46, 40, 46], opacity: [0.8, 1, 0.8] }
          }
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        >
          ?
        </motion.text>
      ) : null}

      {/* Huruf "z" pelan untuk state sleeping */}
      {state === "sleeping" ? (
        <g
          fill="#4A5878"
          fontFamily="var(--font-heading), sans-serif"
          fontWeight="700"
        >
          <motion.text
            x="150"
            y="52"
            fontSize="16"
            animate={
              prefersReducedMotion
                ? { opacity: 0.85 }
                : { y: [54, 42, 54], opacity: [0.4, 0.95, 0.4] }
            }
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            z
          </motion.text>
          <motion.text
            x="164"
            y="36"
            fontSize="20"
            animate={
              prefersReducedMotion
                ? { opacity: 0.7 }
                : { y: [38, 24, 38], opacity: [0.3, 0.85, 0.3] }
            }
            transition={{
              duration: 3,
              delay: 0.7,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            z
          </motion.text>
        </g>
      ) : null}
    </svg>
  );
}
