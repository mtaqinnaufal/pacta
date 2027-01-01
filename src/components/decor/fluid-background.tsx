import { cn } from "@/lib/utils";

type FluidBackgroundProps = {
  className?: string;
};

/**
 * Tiga gumpalan warna lembut (pulpen, stabilo, mint) di belakang kanvas kertas
 * agar permukaan kaca (.glass) punya kedalaman nyata.
 *
 * Bergerak pelan lewat CSS transform saja (24-30 detik) dan berhenti otomatis
 * saat prefers-reduced-motion aktif. Tidak pernah menghalangi interaksi.
 */
export function FluidBackground({ className }: FluidBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="fluid-background"
      className={cn(
        "pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none",
        className,
      )}
    >
      <div className="pacta-blob pacta-blob-pulpen" />
      <div className="pacta-blob pacta-blob-stabilo" />
      <div className="pacta-blob pacta-blob-mint" />
    </div>
  );
}
