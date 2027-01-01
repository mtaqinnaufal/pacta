import { cn } from "@/lib/utils";

export type PactaLogoMarkProps = {
  size?: number;
  className?: string;
};

/**
 * Logo resmi Pacta yang diadaptasi dari siluet maskot Capi (cap stempel + stabilo),
 * disederhanakan secara optik agar tetap tajam pada ukuran kecil (20–40 px).
 */
export function PactaLogoMark({ size = 32, className }: PactaLogoMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0 select-none", className)}
    >
      {/* Alas karet stempel (#14213D) */}
      <rect x="6" y="33" width="28" height="4.5" rx="2.25" fill="#14213D" />

      {/* Bantalan stabilo kuning (#FFD84D) */}
      <rect x="8" y="27.5" width="24" height="6.8" rx="3.4" fill="#FFD84D" />
      <rect
        x="11"
        y="29"
        width="18"
        height="1.6"
        rx="0.8"
        fill="#FFFFFF"
        fillOpacity="0.45"
      />

      {/* Leher stempel */}
      <path
        d="M14.5 22 h11 q-1.3 2.8 1.6 5.8 h-14.2 q2.9-3 1.6-5.8z"
        fill="#1E38B0"
      />

      {/* Kepala Capi (#2B4FE0) dengan kilau halus */}
      <circle cx="20" cy="14" r="11.2" fill="#2B4FE0" />
      <ellipse
        cx="16.2"
        cy="8.2"
        rx="4.6"
        ry="2.5"
        transform="rotate(-22 16.2 8.2)"
        fill="#FFFFFF"
        fillOpacity="0.22"
      />

      {/* Mata ekspresif */}
      <circle cx="15.7" cy="13.8" r="2.9" fill="#FFFFFF" />
      <circle cx="24.3" cy="13.8" r="2.9" fill="#FFFFFF" />
      <circle cx="16.2" cy="14.1" r="1.5" fill="#14213D" />
      <circle cx="24.8" cy="14.1" r="1.5" fill="#14213D" />
      <circle cx="16.8" cy="13.3" r="0.55" fill="#FFFFFF" />
      <circle cx="25.4" cy="13.3" r="0.55" fill="#FFFFFF" />

      {/* Senyum ramah */}
      <path
        d="M16.8 18.6 q3.2 2.9 6.4 0"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}
