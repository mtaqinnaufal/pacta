import { cn } from "@/lib/utils";

type FluidBackgroundProps = {
  className?: string;
};

/**
 * Latar belakang kertas kerja Pacta:
 * 1. Tiga sapuan warna lembut (pulpen, stabilo, mint) untuk kedalaman permukaan kaca.
 * 2. Ilustrasi geometris sederhana bernuansa lembar kontrak & stempel halus
 *    (grid kertas lembut + aksen ubin pastel tenang + garis stempel minimalis)
 *    agar tampilan tidak polos namun tetap sangat bersih untuk dibaca.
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
      {/* Sapuan warna ambient halus */}
      <div className="pacta-blob pacta-blob-pulpen" />
      <div className="pacta-blob pacta-blob-stabilo" />
      <div className="pacta-blob pacta-blob-mint" />

      {/* Ilustrasi grid kertas & ubin pastel lembut dengan pudaran di tengah */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.65] [mask-image:radial-gradient(ellipse_85%_75%_at_50%_38%,black_45%,transparent_100%)]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="pacta-ledger-grid"
            width="64"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 64 0 L 0 0 0 64"
              fill="none"
              stroke="rgb(20 33 61 / 0.055)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pacta-ledger-grid)" />

        {/* Beberapa kotak kertas pastel tenang di tepi kiri-atas & kanan-atas */}
        <g fillOpacity="0.34">
          <rect x="64" y="64" width="63" height="63" fill="#DCE6FF" />
          <rect x="192" y="128" width="63" height="63" fill="#E3F5EE" />
          <rect x="0" y="192" width="63" height="63" fill="#FFF2CC" />
          <rect x="128" y="256" width="63" height="63" fill="#E8EEFF" />
          <rect x="832" y="64" width="63" height="63" fill="#FFF2CC" />
          <rect x="960" y="128" width="63" height="63" fill="#DCE6FF" />
          <rect x="1088" y="192" width="63" height="63" fill="#E3F5EE" />
          <rect x="1216" y="64" width="63" height="63" fill="#E8EEFF" />
          <rect x="1280" y="256" width="63" height="63" fill="#FFF2CC" />
        </g>
      </svg>

      {/* Ilustrasi garis stempel geometris sederhana (kanan atas) */}
      <svg
        viewBox="0 0 360 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -right-24 -top-20 h-[300px] w-[300px] text-primary opacity-[0.09] sm:-right-16 sm:-top-16 sm:h-[380px] sm:w-[380px]"
      >
        <circle
          cx="180"
          cy="180"
          r="150"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <circle
          cx="180"
          cy="180"
          r="122"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="5 7"
        />
        <circle
          cx="180"
          cy="180"
          r="82"
          stroke="currentColor"
          strokeWidth="1"
        />
        <line
          x1="180"
          y1="14"
          x2="180"
          y2="46"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <line
          x1="180"
          y1="314"
          x2="180"
          y2="346"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <line
          x1="14"
          y1="180"
          x2="46"
          y2="180"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <line
          x1="314"
          y1="180"
          x2="346"
          y2="180"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M150 182L170 202L212 160"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Ilustrasi lembar pasal minimalis (kiri bawah) */}
      <svg
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -bottom-24 -left-20 h-[260px] w-[260px] text-foreground opacity-[0.065] sm:-bottom-16 sm:-left-12 sm:h-[340px] sm:w-[340px]"
      >
        <rect
          x="36"
          y="42"
          width="210"
          height="244"
          rx="18"
          stroke="currentColor"
          strokeWidth="1.25"
          transform="rotate(-5 36 42)"
        />
        <rect
          x="64"
          y="54"
          width="210"
          height="244"
          rx="18"
          stroke="currentColor"
          strokeWidth="1.25"
          fill="rgb(255 255 255 / 0.28)"
        />
        <line
          x1="96"
          y1="104"
          x2="196"
          y2="104"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <line
          x1="96"
          y1="132"
          x2="238"
          y2="132"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <line
          x1="96"
          y1="154"
          x2="224"
          y2="154"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <line
          x1="96"
          y1="176"
          x2="184"
          y2="176"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <rect
          x="96"
          y="206"
          width="112"
          height="28"
          rx="7"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeDasharray="4 4"
        />
      </svg>
    </div>
  );
}
