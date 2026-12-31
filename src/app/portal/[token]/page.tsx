import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { FileCheck2, LockKeyhole, Scale } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Client Portal",
  description: "Portal klien Pacta untuk meninjau Change Order dan Invoice.",
};

async function PortalTokenPreview({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const previewToken =
    token.length > 12 ? `${token.slice(0, 8)}…${token.slice(-4)}` : token;

  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
      Token portal terdeteksi:{" "}
      <span className="font-mono text-foreground">{previewToken}</span>
    </div>
  );
}

export default function PortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-border/80 bg-background/90">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-5" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">
              Pacta
            </span>
          </Link>
          <Badge variant="outline" className="gap-1 text-[11px]">
            <LockKeyhole className="size-3" aria-hidden="true" />
            Tautan aman
          </Badge>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <Card className="border border-border/80 shadow-sm ring-0">
          <CardHeader className="space-y-2">
            <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <FileCheck2 className="size-5" aria-hidden="true" />
            </span>
            <CardTitle className="font-heading text-2xl font-semibold tracking-tight">
              Client Portal
            </CardTitle>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Halaman publik tanpa login ini akan menampilkan ringkasan Change
              Order, kutipan pasal kontrak, unduhan PDF, serta tombol pembayaran
              Midtrans Sandbox untuk klien Anda.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <Suspense fallback={<Skeleton className="h-11 w-full rounded-lg" />}>
              <PortalTokenPreview params={params} />
            </Suspense>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Konten portal dihubungkan ke data proyek pada tahap implementasi
              F4. Tidak ada data sensitif yang ditampilkan di halaman placeholder
              ini.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
