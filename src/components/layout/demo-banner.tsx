"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function DemoBanner() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleReset() {
    if (resetting) return;
    setResetting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/demo/reset", {
        method: "POST",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as
        | { error?: string; message?: string }
        | null;

      if (!response.ok) {
        const message =
          data?.error ?? "Gagal mereset data sandbox. Silakan coba lagi.";
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      setOpen(false);
      toast.success(
        data?.message ?? "Data sandbox berhasil direset ke 3 proyek awal.",
      );
      router.refresh();
    } catch {
      const message =
        "Tidak dapat terhubung ke server untuk mereset data sandbox.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setResetting(false);
    }
  }

  return (
    <>
      <section
        aria-label="Mode demo sandbox"
        className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-foreground">
              Mode Demo Sandbox
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Anda sedang menggunakan akun demo dengan 3 proyek sintetis. Reset
              kapan saja untuk mengembalikan kondisi awal sebelum pengujian.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setErrorMessage(null);
            setOpen(true);
          }}
          className="h-8 w-full shrink-0 border-primary/30 bg-background px-3 text-xs sm:w-auto"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Reset Data Sandbox
        </Button>
      </section>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (resetting) return;
          setOpen(nextOpen);
          if (!nextOpen) setErrorMessage(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Data Sandbox?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              Seluruh perubahan pada akun demo—proyek, kontrak, klausul,
              permintaan klien, antrean persetujuan, Change Order, invoice, dan
              audit log—akan dihapus lalu diisi ulang dengan tepat 3 proyek
              sintetis awal.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-border bg-muted/50 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Kondisi setelah reset:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                Kopi Nusantara — kuota revisi 2/2 habis, tarif lembur Rp350.000/jam
              </li>
              <li>
                Batik Kreasi — invoice UNPAID H+9 senilai Rp4.500.000
              </li>
              <li>
                Studio Arsitek Lokal — Change Order disetujui &amp; invoice PAID
                Rp2.500.000
              </li>
            </ul>
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {errorMessage}
            </p>
          ) : null}

          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={resetting}
                className="h-9"
              >
                Batal
              </Button>
            </DialogClose>
            <Button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="h-9"
            >
              {resetting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="size-4" aria-hidden="true" />
              )}
              {resetting ? "Mereset data…" : "Ya, Reset Sekarang"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
