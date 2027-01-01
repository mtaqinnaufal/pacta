"use client";

import { RefreshCw } from "lucide-react";

import { Capi } from "@/components/mascot/capi";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-12 text-foreground">
      <Card className="w-full max-w-lg border border-border/80 text-center shadow-sm ring-0">
        <CardContent className="flex flex-col items-center gap-4 p-7 sm:p-9">
          <Capi state="confused" size={112} />
          <div className="space-y-1.5">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
              Ada kendala saat membuka halaman ini
            </h1>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
              Datamu tetap aman. Coba muat ulang halaman ini sekali lagi ya.
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={reset}
            className="mt-1 h-11 rounded-full px-6"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Muat ulang halaman
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
