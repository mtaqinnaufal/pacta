import type { Metadata } from "next";
import { FileText, FolderKanban, Plus, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Proyek & Kontrak",
  description: "Daftar proyek aktif, status baseline kontrak, dan sisa kuota revisi.",
};

const PREVIEW_POINTS = [
  "Status baseline kontrak (Draft atau Active Baseline)",
  "Sisa kuota revisi dari kontrak yang terkunci",
  "Riwayat Change Order, Invoice, dan tautan Client Portal",
];

export default function ProjectsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contract Vault"
        title="Proyek & Kontrak"
        description="Simpan kontrak sebagai aturan aktif: deliverable, eksklusi, kuota revisi, dan termin pembayaran."
        actions={
          <Button disabled size="lg" className="h-9 px-3.5" title="Tersedia pada tahap F1">
            <Plus className="size-4" aria-hidden="true" />
            Proyek Baru
          </Button>
        }
      />

      <Card className="border border-border/80 ring-0">
        <CardHeader>
          <div className="flex items-center gap-2">
            <FolderKanban className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="font-heading text-base font-semibold">
              Daftar Proyek
            </CardTitle>
          </div>
          <CardDescription>
            Proyek yang sedang berjalan beserta ringkasan kontraknya.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <FileText className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Belum ada proyek
              </p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                Buat proyek pertama Anda dengan mengunggah kontrak PDF (maks. 5 MB)
                atau menempel teks SOW. Ekstraksi pasal akan ditinjau dan dikunci
                oleh Anda sebelum menjadi baseline.
              </p>
            </div>
            <ul className="mx-auto grid max-w-md gap-2 text-left text-xs text-muted-foreground">
              {PREVIEW_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 size-3.5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <Badge variant="outline" className="text-[11px] text-muted-foreground">
              Form proyek baru tersedia pada tahap F1
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
