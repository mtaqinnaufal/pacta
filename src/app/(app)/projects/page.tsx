import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  FolderKanban,
  Mail,
  Plus,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import {
  ContractStatusBadge,
  getRevisionQuotaMeta,
} from "@/components/projects/contract-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { ContractDocumentStatus, Project } from "@/types/database";

export const instant = false;

export const metadata: Metadata = {
  title: "Proyek & Kontrak",
  description:
    "Daftar proyek aktif, status baseline kontrak, dan sisa kuota revisi.",
};

interface ContractSummaryRow {
  id: string;
  project_id: string;
  status: ContractDocumentStatus;
  revision_limit: number | null;
  revisions_used: number;
  overtime_hourly_rate_idr: number | null;
  locked_at: string | null;
  storage_path: string | null;
  created_at: string;
}

const EMPTY_STATE_POINTS = [
  "Status baseline kontrak (Draft atau Active Baseline)",
  "Sisa kuota revisi dari kontrak yang terkunci",
  "Riwayat Change Order, Invoice, dan tautan Client Portal",
];

function safeFormatDate(date: string | null): string {
  if (!date) return "Belum ditentukan";
  try {
    return formatDateWIB(date);
  } catch {
    return date;
  }
}

export default async function ProjectsPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let typedProjects: Project[] = [];
  const contractByProject = new Map<string, ContractSummaryRow>();

  if (user) {
    const { data: projects } = await supabase
      .from("projects")
      .select(
        "id, user_id, name, client_name, client_email, base_value_idr, pending_addendum_value_idr, deadline_date, status, portal_access_token, created_at, updated_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    typedProjects = (projects ?? []) as Project[];

    if (typedProjects.length > 0) {
      const projectIds = typedProjects.map((project) => project.id);
      const { data: contracts } = await supabase
        .from("contract_documents")
        .select(
          "id, project_id, status, revision_limit, revisions_used, overtime_hourly_rate_idr, locked_at, storage_path, created_at",
        )
        .eq("user_id", user.id)
        .in("project_id", projectIds)
        .order("created_at", { ascending: false });

      for (const doc of (contracts ?? []) as ContractSummaryRow[]) {
        const existing = contractByProject.get(doc.project_id);
        if (!existing) {
          contractByProject.set(doc.project_id, doc);
          continue;
        }
        // Prioritaskan ACTIVE_BASELINE terbaru dibanding DRAFT.
        if (
          existing.status !== "ACTIVE_BASELINE" &&
          doc.status === "ACTIVE_BASELINE"
        ) {
          contractByProject.set(doc.project_id, doc);
        }
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contract Vault"
        title="Proyek & Kontrak"
        description="Simpan kontrak sebagai aturan aktif: deliverable, eksklusi, kuota revisi, dan termin pembayaran."
        actions={
          <Button asChild size="lg" className="h-9 px-3.5">
            <Link href="/projects/new">
              <Plus className="size-4" aria-hidden="true" />
              Proyek Baru
            </Link>
          </Button>
        }
      />

      {typedProjects.length === 0 ? (
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <FolderKanban
                className="size-4 text-primary"
                aria-hidden="true"
              />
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
                  Buat proyek pertama Anda dengan mengunggah kontrak PDF (maks.
                  5 MB) atau menempel teks SOW. Ekstraksi pasal akan ditinjau dan
                  dikunci oleh Anda sebelum menjadi baseline.
                </p>
              </div>
              <ul className="mx-auto grid max-w-md gap-2 text-left text-xs text-muted-foreground">
                {EMPTY_STATE_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <ShieldCheck
                      className="mt-0.5 size-3.5 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Button asChild size="lg" className="mt-1 h-9 px-4">
                <Link href="/projects/new">
                  <Plus className="size-4" aria-hidden="true" />
                  Buat Proyek Pertama
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {typedProjects.map((project) => {
            const contract = contractByProject.get(project.id) ?? null;
            const quota = getRevisionQuotaMeta(
              contract?.revisions_used,
              contract?.revision_limit,
            );
            const hasPendingAddendum = project.pending_addendum_value_idr > 0;

            return (
              <Card
                key={project.id}
                className="flex flex-col border border-border/80 ring-0 transition-colors hover:border-primary/40"
              >
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ContractStatusBadge status={contract?.status ?? null} />
                    {hasPendingAddendum ? (
                      <Badge
                        variant="outline"
                        className="border-warning/40 bg-warning/20 text-[11px] text-warning-foreground"
                      >
                        +{formatRupiah(project.pending_addendum_value_idr)} pending
                      </Badge>
                    ) : null}
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="font-heading text-base leading-snug font-semibold text-foreground">
                      <Link
                        href={`/projects/${project.id}`}
                        className="outline-none hover:text-primary focus-visible:underline"
                      >
                        {project.name}
                      </Link>
                    </CardTitle>
                    <CardDescription className="space-y-0.5 text-xs">
                      <span className="block truncate font-medium text-foreground/80">
                        {project.client_name}
                      </span>
                      {project.client_email ? (
                        <span className="flex items-center gap-1.5 truncate text-muted-foreground">
                          <Mail className="size-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{project.client_email}</span>
                        </span>
                      ) : null}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-muted/30 p-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Wallet className="size-3 shrink-0" aria-hidden="true" />
                        Nilai Kontrak
                      </p>
                      <p className="truncate text-sm font-semibold tabular-nums text-foreground">
                        {formatRupiah(project.base_value_idr)}
                      </p>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Calendar className="size-3 shrink-0" aria-hidden="true" />
                        Tenggat
                      </p>
                      <p className="truncate text-xs font-medium text-foreground">
                        {safeFormatDate(project.deadline_date)}
                      </p>
                    </div>
                  </div>

                  {/* Kuota Revisi */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-muted-foreground">
                        Kuota Revisi
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "font-semibold tabular-nums",
                            quota.isExhausted
                              ? "text-destructive"
                              : quota.isNearLimit
                                ? "text-warning-foreground"
                                : "text-foreground",
                          )}
                        >
                          {quota.label}
                        </span>
                        {quota.isExhausted ? (
                          <Badge
                            variant="destructive"
                            className="h-4 px-1.5 text-[10px]"
                          >
                            <AlertTriangle className="size-2.5" aria-hidden="true" />
                            Habis
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    {quota.limit !== null ? (
                      <Progress
                        value={quota.percent}
                        aria-label={`Kuota revisi ${quota.used} dari ${quota.limit}`}
                        className={cn(
                          "h-2 bg-muted",
                          quota.isExhausted
                            ? "[&>[data-slot=progress-indicator]]:bg-destructive"
                            : quota.isNearLimit
                              ? "[&>[data-slot=progress-indicator]]:bg-warning"
                              : "[&>[data-slot=progress-indicator]]:bg-primary",
                        )}
                      />
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        {contract
                          ? "Batas revisi belum ditentukan pada kontrak."
                          : "Unggah kontrak untuk melacak kuota revisi."}
                      </p>
                    )}
                  </div>

                  {/* Tarif Ekstra per Jam */}
                  {contract?.overtime_hourly_rate_idr !== null &&
                  contract?.overtime_hourly_rate_idr !== undefined ? (
                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                        Tarif ekstra/jam
                      </span>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatRupiah(contract.overtime_hourly_rate_idr)}/jam
                      </span>
                    </div>
                  ) : null}
                </CardContent>

                <CardFooter className="border-t border-border/70 bg-muted/20 px-4 py-3">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 w-full justify-between"
                  >
                    <Link href={`/projects/${project.id}`}>
                      <span>Lihat Detail &amp; Kontrak</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
