"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { humanizeApiError } from "@/lib/copy/labels";

export interface RotatePortalTokenDialogProps {
  projectId: string;
  projectName: string;
  onRotated: (newToken: string) => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "absolute";
      helper.style.left = "-9999px";
      document.body.appendChild(helper);
      helper.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(helper);
      return copied;
    } catch {
      return false;
    }
  }
}

export function RotatePortalTokenDialog({
  projectId,
  projectName,
  onRotated,
}: RotatePortalTokenDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleRotate() {
    if (rotating) return;
    setRotating(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/projects/${projectId}/rotate-token`, {
        method: "POST",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as
        | {
            error?: string;
            project?: {
              id?: string;
              portal_access_token?: string;
              updated_at?: string;
            };
          }
        | null;

      if (!response.ok) {
        const message = humanizeApiError(
          data?.error,
          "Belum bisa mengganti tautan halaman klien.",
        );
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      const newToken = data?.project?.portal_access_token;
      if (!newToken || typeof newToken !== "string") {
        const message = "Respons server tidak memuat tautan baru.";
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      onRotated(newToken);
      setOpen(false);
      router.refresh();

      const newPortalUrl = `${window.location.origin}/portal/${newToken}`;
      const copied = await copyTextToClipboard(newPortalUrl);

      if (copied) {
        toast.success(
          "Tautan halaman klien diganti. Tautan lama tidak berlaku lagi, dan tautan baru sudah disalin.",
        );
      } else {
        toast.success(
          "Tautan halaman klien diganti. Tautan lama tidak berlaku lagi.",
          {
            action: {
              label: "Salin tautan baru",
              onClick: () => {
                void copyTextToClipboard(newPortalUrl).then((ok) => {
                  if (ok) {
                    toast.success("Tautan halaman klien baru berhasil disalin.");
                  } else {
                    toast.error(
                      "Belum bisa menyalin tautan. Klik tombol Salin tautan halaman klien di halaman ini.",
                    );
                  }
                });
              },
            },
          },
        );
      }
    } catch {
      const message =
        "Belum bisa terhubung ke server untuk mengganti tautan halaman klien.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setRotating(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (rotating) return;
        setOpen(nextOpen);
        if (!nextOpen) setErrorMessage(null);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Ganti tautan
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ganti tautan halaman klien?</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Tautan halaman klien untuk{" "}
            <span className="font-medium text-foreground">{projectName}</span>{" "}
            yang lama akan langsung tidak bisa dibuka lagi. Klien perlu menerima
            tautan baru untuk melihat dokumen, menyetujui tambahan kerja, atau
            membayar tagihan.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-2.5 rounded-[14px] border border-warning/60 bg-warning/20 px-3.5 py-3 text-xs leading-relaxed text-warning-foreground">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p>
            Tautan di email atau pesan yang sudah terkirim sebelumnya tidak bisa
            dipakai lagi setelah diganti. Tautan baru akan otomatis disalin agar
            bisa langsung kamu bagikan ke klien.
          </p>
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
              disabled={rotating}
              className="h-9"
            >
              Batal
            </Button>
          </DialogClose>
          <Button
            type="button"
            onClick={handleRotate}
            disabled={rotating}
            className="h-9"
          >
            {rotating ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-4" aria-hidden="true" />
            )}
            {rotating ? "Mengganti..." : "Ya, ganti tautan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
