import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";

import { FluidBackground } from "@/components/decor/fluid-background";
import { MotionProvider } from "@/components/motion/motion-provider";
import { ScrollToTopButton } from "@/components/motion/scroll-to-top";
import { PAGE_METADATA } from "@/lib/copy/labels";
import { cn } from "@/lib/utils";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-bricolage",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: {
    default: PAGE_METADATA.root.defaultTitle,
    template: PAGE_METADATA.root.template,
  },
  description: PAGE_METADATA.root.description,
};

export const viewport: Viewport = {
  themeColor: "#EEF3FF",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={cn("font-sans", bricolage.variable, plusJakarta.variable)}
    >
      <body className="relative min-h-dvh">
        <MotionProvider>
          <FluidBackground />
          {children}
          <ScrollToTopButton />
          <Toaster position="top-right" richColors closeButton />
        </MotionProvider>
      </body>
    </html>
  );
}
