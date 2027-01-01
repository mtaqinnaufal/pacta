import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  Calendar,
  Clock,
  Mail,
  Plus,
  Wallet,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Capi } from "@/components/mascot/capi";
import { ContractStatusBadge } from "@/components/projects/contract-status-badge";
import { RevisionDotMeter } from "@/components/projects/revision-dot-meter";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PAGE_METADATA } from "@/lib/copy/labels";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ContractDocumentStatus, Project } from "@/types/database";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.projects.title,
  description: PAGE_METADATA.projects.description,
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
        title="Proyek"
        description="Simpan kontraknya sekali sebagai patokan: hasil kerja, yang tidak termasuk, jatah revisi, dan jadwal bayar."
        actions={
          <Button asChild size="lg" className="h-10 rounded-full px-5">
            <Link href="/projects/new">
              <Plus className="size-4" aria-hidden="true" />
              Proyek baru
            </Link>
          </Button>
        }
      />

      {typedProjects.length === 0 ? (
        <Card className="border border-border/80 ring-0">
          <CardContent className="p-6 sm:p-10">
            <div className="flex flex-col items-center justify-center gap-4 rounded-[18px] border border-dashed border-border bg-muted/25 px-6 py-10 text-center">
              <Capi state="sleeping" size={108} />
              <div className="space-y-1.5">
                <p className="font-heading text-base font-bold text-foreground">
                  Belum ada proyek
                </p>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Unggah PDF kontrak atau tempel teksnya. Kamu bisa memeriksa
                  hasil bacaan Capi dulu sebelum mengunci kontrak.
                </p>
              </div>
              <Button asChild size="lg" className="h-10 rounded-full px-5">
                <Link href="/projects/new">
                  <Plus className="size-4" aria-hidden="true" />
                  Buat proyek pertama
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {typedProjects.map((project) => {
            const contract = contractByProject.get(project.id) ?? null;
            const hasPendingAddendum = project.pending_addendum_value_idr > 0;

            return (
              <Card
                key={project.id}
                className="flex flex-col border border-border/80 ring-0 transition-colors hover:border-primary/45"
              >
                <CardHeader className="space-y-3 pb-3">
                  {contract?.status !== "ACTIVE_BASELINE" || hasPendingAddendum ? (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      {contract?.status !== "ACTIVE_BASELINE" ? (
                        <ContractStatusBadge status={contract?.status ?? null} />
                      ) : null}
                      {hasPendingAddendum ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                          <span
                            className="size-1.5 shrink-0 rounded-full bg-amber-600"
                            aria-hidden="true"
                          />
                          +{formatRupiah(project.pending_addendum_value_idr)}{" "}
                          menunggu
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="space-y-1">
                    <CardTitle className="font-heading text-base leading-snug font-bold text-foreground">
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
                          <span className="truncate">
                            {project.client_email}
                          </span>
                        </span>
                      ) : null}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-4">
                  <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-border/70 bg-muted/25 p-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Wallet className="size-3 shrink-0" aria-hidden="true" />
                        Nilai kontrak
                      </p>
                      <p className="truncate font-heading text-sm font-bold tabular-nums text-foreground">
                        {formatRupiah(project.base_value_idr)}
                      </p>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Calendar
                          className="size-3 shrink-0"
                          aria-hidden="true"
                        />
                        Tenggat
                      </p>
                      <p className="truncate text-xs font-semibold text-foreground">
                        {safeFormatDate(project.deadline_date)}
                      </p>
                    </div>
                  </div>

                  <RevisionDotMeter
                    used={contract?.revisions_used}
                    limit={contract?.revision_limit}
                  />

                  {contract?.overtime_hourly_rate_idr !== null &&
                  contract?.overtime_hourly_rate_idr !== undefined ? (
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3.5 text-primary" aria-hidden="true" />
                      Tarif tambahan:{" "}
                      <strong className="font-semibold tabular-nums text-foreground">
                        {formatRupiah(contract.overtime_hourly_rate_idr)}/jam
                      </strong>
                    </p>
                  ) : null}
                </CardContent>

                <CardFooter className="border-t border-border/60 pt-3">
                  <Button
                    asChild
                    variant="outline"
                    className="h-10 w-full justify-between rounded-full px-4 text-xs font-semibold"
                  >
                    <Link href={`/projects/${project.id}`}>
                      <span>Buka proyek</span>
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
