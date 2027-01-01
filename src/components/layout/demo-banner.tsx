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
import { DEMO_LABELS, humanizeApiError } from "@/lib/copy/labels";

export function ResetDemoDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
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
        const message = humanizeApiError(data?.error, DEMO_LABELS.resetError);
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      onOpenChange(false);
      toast.success(DEMO_LABELS.resetSuccess);
      router.refresh();
    } catch {
      const message =
        "Belum bisa terhubung ke server untuk mengulang data coba.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setResetting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (resetting) return;
        onOpenChange(nextOpen);
        if (!nextOpen) setErrorMessage(null);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{DEMO_LABELS.resetDialogTitle}</DialogTitle>
          <DialogDescription className="leading-relaxed">
            {DEMO_LABELS.resetDialogDescription}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-[14px] border border-border bg-card/90 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">
            {DEMO_LABELS.resetDialogListTitle}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {DEMO_LABELS.resetDialogItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-[14px] border border-destructive/30 bg-[var(--luar-lembut)] px-3 py-2 text-xs text-destructive"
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
            {resetting ? DEMO_LABELS.resetting : DEMO_LABELS.resetConfirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DemoBanner() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <section
        aria-label={DEMO_LABELS.bannerTitle}
        className="glass flex flex-col gap-3 rounded-[18px] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-warning/70 text-warning-foreground">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-foreground">
              {DEMO_LABELS.bannerTitle}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {DEMO_LABELS.bannerDescription}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-9 w-full shrink-0 bg-card px-3.5 text-xs sm:w-auto"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          {DEMO_LABELS.resetButton}
        </Button>
      </section>

      <ResetDemoDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
