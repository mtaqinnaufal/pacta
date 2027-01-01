"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FolderKanban,
  Loader2,
  Plus,
  SearchCheck,
} from "lucide-react";

import { ContractStatusBadge } from "@/components/projects/contract-status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ContractDocumentStatus } from "@/types/database";

export type NavProjectOption = {
  id: string;
  name: string;
  client_name: string;
  contract_status: ContractDocumentStatus | null;
};

type ApiProjectsPayload = {
  projects?: Array<{
    id: string;
    name: string;
    client_name: string;
    contract?: { status: ContractDocumentStatus } | null;
  }>;
};

export function ProjectAuditPicker({
  open,
  onOpenChange,
  initialProjects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProjects: NavProjectOption[];
}) {
  const router = useRouter();
  const [projects, setProjects] = useState<NavProjectOption[]>(initialProjects);
  const [syncedInitial, setSyncedInitial] = useState(initialProjects);
  const [loading, setLoading] = useState(false);

  if (initialProjects !== syncedInitial) {
    setSyncedInitial(initialProjects);
    setProjects(initialProjects);
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function refreshProjects() {
      setLoading(true);
      try {
        const res = await fetch("/api/projects", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json().catch(() => null)) as ApiProjectsPayload | null;
        if (!cancelled && Array.isArray(data?.projects)) {
          setProjects(
            data.projects.map((p) => ({
              id: p.id,
              name: p.name,
              client_name: p.client_name,
              contract_status: p.contract?.status ?? null,
            })),
          );
        }
      } catch {
        // Gunakan daftar proyek awal jika penyegaran latar gagal.
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void refreshProjects();
    return () => {
      cancelled = true;
    };
  }, [open]);

  function handleSelectProject(projectId: string) {
    onOpenChange(false);
    router.push(`/projects/${projectId}?tab=audit`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold">
            <SearchCheck className="size-5 text-primary" aria-hidden="true" />
            Mau cek permintaan di proyek mana?
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Pilih proyeknya dulu, lalu tempel pesan klien di tab Cek permintaan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          {loading && projects.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Memuat daftar proyek…
            </div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-border bg-card/80 px-4 py-8 text-center">
              <FolderKanban
                className="size-6 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Belum ada proyek
                </p>
                <p className="text-xs text-muted-foreground">
                  Buat proyek dan kunci kontraknya dulu supaya Capi punya patokan.
                </p>
              </div>
              <Button
                asChild
                size="sm"
                onClick={() => onOpenChange(false)}
                className="mt-1"
              >
                <Link href="/projects/new">
                  <Plus className="size-4" aria-hidden="true" />
                  Buat proyek baru
                </Link>
              </Button>
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto p-1">
              {projects.map((project) => {
                const isLocked = project.contract_status === "ACTIVE_BASELINE";
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => handleSelectProject(project.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-[14px] border bg-card p-3.5 text-left transition-colors outline-none hover:border-primary/50 hover:bg-accent/45 focus-visible:ring-3 focus-visible:ring-ring/50",
                      isLocked ? "border-border" : "border-border/70 opacity-90",
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-heading text-sm font-semibold text-foreground">
                          {project.name}
                        </span>
                        <ContractStatusBadge status={project.contract_status} />
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {project.client_name}
                      </p>
                    </div>
                    <ArrowRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
