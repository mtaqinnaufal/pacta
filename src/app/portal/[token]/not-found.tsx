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

export const metadata: Metadata = {
  title: "Tautan Portal Tidak Ditemukan",
  description: "Tautan portal klien yang Anda akses tidak valid atau sudah tidak aktif.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PortalNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border/80 bg-background/90">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4.5" aria-hidden="true" />
            </span>
            <span className="font-heading text-base font-semibold tracking-tight">
              Pacta
            </span>
          </div>
          <span className="text-xs text-muted-foreground">Portal Klien</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6">
        <Card className="w-full border border-border/80 text-center shadow-sm ring-0">
          <CardHeader className="justify-items-center space-y-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <FileQuestion className="size-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-heading text-xs font-semibold uppercase tracking-widest text-primary">
                404 · Tidak Ditemukan
              </p>
              <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
                <h1>Tautan Portal Tidak Valid</h1>
              </CardTitle>
            </div>
            <CardDescription className="mx-auto max-w-sm text-sm leading-relaxed">
              Tautan portal klien ini tidak ditemukan, sudah diperbarui, atau
              tidak lengkap. Mohon hubungi pelaksana proyek Anda untuk meminta
              tautan terbaru.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pt-0">
            <Button asChild variant="outline" size="sm">
              <Link href="/">Kembali ke Beranda</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
