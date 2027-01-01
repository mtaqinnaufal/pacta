import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";

import { Capi } from "@/components/mascot/capi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BRAND } from "@/lib/copy/labels";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <header className="px-4 pt-4 sm:px-6">
        <div className="glass mx-auto flex h-14 w-full max-w-4xl items-center justify-between rounded-full px-4">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Scale className="size-4" aria-hidden="true" />
            </span>
            <span
              translate="no"
              className="font-heading text-base font-bold tracking-tight"
            >
              {BRAND.name}
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12">
        <Card className="w-full border border-border/80 text-center shadow-sm ring-0">
          <CardContent className="flex flex-col items-center gap-4 p-7 sm:p-9">
            <Capi state="sleeping" size={112} />
            <div className="space-y-1.5">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                Halaman tidak ditemukan
              </h1>
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                Alamat yang kamu buka sudah pindah atau tidak ada. Kamu bisa
                kembali ke halaman utama atau beranda proyekmu.
              </p>
            </div>
            <Button asChild size="lg" className="mt-1 h-11 rounded-full px-6">
              <Link href="/">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Kembali ke halaman utama
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
