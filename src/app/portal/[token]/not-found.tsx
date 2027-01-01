import type { Metadata } from "next";
import Link from "next/link";
import { FileQuestion, Scale } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BRAND, PAGE_METADATA, PORTAL_COPY } from "@/lib/copy/labels";

export const metadata: Metadata = {
  title: PAGE_METADATA.portalNotFound.title,
  description: PAGE_METADATA.portalNotFound.description,
  robots: {
    index: false,
    follow: false,
  },
};

export default function PortalNotFound() {
  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <header className="border-b border-border/70 bg-card/80">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4.5" aria-hidden="true" />
            </span>
            <span
              translate="no"
              className="font-heading text-base font-bold tracking-tight"
            >
              {BRAND.name}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {PORTAL_COPY.subtitle}
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6">
        <Card className="w-full border border-border/80 text-center shadow-sm ring-0">
          <CardHeader className="justify-items-center space-y-3">
            <span className="flex size-12 items-center justify-center rounded-[14px] bg-muted text-muted-foreground">
              <FileQuestion className="size-6" aria-hidden="true" />
            </span>
            <CardTitle className="font-heading text-2xl font-bold tracking-tight">
              <h1>Tautan tidak ditemukan</h1>
            </CardTitle>
            <CardDescription className="mx-auto max-w-sm text-sm leading-relaxed">
              Tautan halaman klien ini tidak valid, sudah diperbarui, atau
              kurang lengkap. Silakan hubungi pelaksana proyek Anda untuk
              meminta tautan terbaru.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pt-0">
            <Button asChild variant="outline" size="default" className="h-10 rounded-full px-5">
              <Link href="/">Kembali ke halaman utama</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
