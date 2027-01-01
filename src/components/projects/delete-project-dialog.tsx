"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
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
import { cn } from "@/lib/utils";

export interface DeleteProjectDialogProps {
  projectId: string;
  projectName: string;
  onDeleted?: (projectId: string) => void;
  className?: string;
}

export function DeleteProjectDialog({
  projectId,
  projectName,
  onDeleted,
  className,
}: DeleteProjectDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  async function handleDelete() {
    if (submittingRef.current || isDeleting) return;

    submittingRef.current = true;
    setIsDeleting(true);
    setErrorMessage(null);

    let didDelete = false;

    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}`,
        {
          method: "DELETE",
          headers: { Accept: "application/json" },
        },
      );

      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        id?: string;
        error?: string;
        pending_approvals_count?: number;
      } | null;

      if (!response.ok) {
        const message = humanizeApiError(
          data?.error,
          "Belum bisa menghapus proyek ini. Coba sekali lagi ya.",
        );
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      didDelete = true;
      setOpen(false);

      if (typeof data?.pending_approvals_count === "number") {
        window.dispatchEvent(
          new CustomEvent("pacta:approvals-updated", {
            detail: { count: data.pending_approvals_count },
          }),
        );
      }

      toast.success("Proyek berhasil dihapus.");

      if (onDeleted) {
        onDeleted(projectId);
      } else {
        router.push("/projects");
      }
      router.refresh();
    } catch {
      const message =
        "Belum bisa terhubung ke server untuk menghapus proyek ini.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      if (!didDelete || onDeleted) {
        setIsDeleting(false);
      }
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isDeleting) return;
        setOpen(nextOpen);
        if (!nextOpen) setErrorMessage(null);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-slot="delete-project-trigger"
          className={cn(
            "h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-[var(--luar-lembut)] hover:text-destructive",
            className,
          )}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          Hapus proyek
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-bold">
            Hapus proyek ini?
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed break-words">
            Proyek{" "}
            <span className="font-semibold text-foreground">{projectName}</span>{" "}
            akan dihapus permanen dan tindakan ini tidak bisa dibatalkan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 rounded-[14px] border border-border bg-card/90 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">
            Yang ikut dihapus permanen:
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Dokumen kontrak dan semua pasal terkait</li>
            <li>Permintaan klien, hasil cek, dan antrean Perlu disetujui</li>
            <li>Tambahan kerja dan tagihan milik proyek ini</li>
          </ul>
          <p className="pt-1 text-[11px]">
            Catatan riwayat aktivitas tetap tersimpan tanpa tautan ke proyek
            ini.
          </p>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            data-slot="delete-project-error"
            className="rounded-[14px] border border-destructive/30 bg-[var(--luar-lembut)] px-3 py-2 text-xs text-destructive"
          >
            {errorMessage}
          </p>
        ) : null}

        <DialogFooter className="-mx-5 -mb-5 rounded-b-[24px] px-5">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              className="h-9"
            >
              Batal
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            data-slot="confirm-delete-project-btn"
            disabled={isDeleting}
            onClick={handleDelete}
            className="h-9 gap-1.5"
          >
            {isDeleting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="size-4" aria-hidden="true" />
            )}
            {isDeleting ? "Menghapus..." : "Ya, hapus proyek"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
