"use client";

import { Fragment, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  ScrollText,
} from "lucide-react";
import { toast } from "sonner";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  AuditLogListItem,
  AuditProjectOption,
} from "@/lib/audit-log/data";
import { formatDateTimeWIB } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AuditActorType } from "@/types/database";

type ActorFilterValue = "ALL" | AuditActorType;

const ACTOR_META: Record<
  AuditActorType,
  { label: string; className: string }
> = {
  AI_AGENT: {
    label: "AI_AGENT",
    className:
      "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
  },
  HUMAN_USER: {
    label: "HUMAN_USER",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  CLIENT_PORTAL: {
    label: "CLIENT_PORTAL",
    className:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  SYSTEM: {
    label: "SYSTEM",
    className:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
  },
};

const ACTOR_FILTER_OPTIONS: ReadonlyArray<{
  value: ActorFilterValue;
  label: string;
}> = [
  { value: "ALL", label: "Semua Aktor" },
  { value: "AI_AGENT", label: "AI_AGENT" },
  { value: "HUMAN_USER", label: "HUMAN_USER" },
  { value: "CLIENT_PORTAL", label: "CLIENT_PORTAL" },
  { value: "SYSTEM", label: "SYSTEM" },
];

function safeFormatDateTimeWIB(value: string): string {
  try {
    return formatDateTimeWIB(value);
  } catch {
    return value;
  }
}

function formatMetadataJson(value: unknown): string {
  try {
    return JSON.stringify(value ?? {}, null, 2);
  } catch {
    return "{}";
  }
}

export function AuditLogClient({
  initialLogs,
  initialProjects,
}: {
  initialLogs: AuditLogListItem[];
  initialProjects: AuditProjectOption[];
}) {
  const [syncedInitialLogs, setSyncedInitialLogs] =
    useState<AuditLogListItem[]>(initialLogs);
  const [syncedInitialProjects, setSyncedInitialProjects] =
    useState<AuditProjectOption[]>(initialProjects);
  const [logs, setLogs] = useState<AuditLogListItem[]>(initialLogs);
  const [projects, setProjects] =
    useState<AuditProjectOption[]>(initialProjects);
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [actorFilter, setActorFilter] = useState<ActorFilterValue>("ALL");
  const [loading, setLoading] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Sync props saat router.refresh() atau kembali dari cache <Activity>.
  if (
    initialLogs !== syncedInitialLogs ||
    initialProjects !== syncedInitialProjects
  ) {
    setSyncedInitialLogs(initialLogs);
    setSyncedInitialProjects(initialProjects);
    setProjects(initialProjects);
    if (projectFilter === "ALL" && actorFilter === "ALL") {
      setLogs(initialLogs);
    }
  }

  function toggleRow(id: string) {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  async function fetchFilteredLogs(
    nextProjectId: string,
    nextActorType: ActorFilterValue,
  ) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("limit", "100");
      if (nextProjectId !== "ALL") {
        params.set("projectId", nextProjectId);
      }
      if (nextActorType !== "ALL") {
        params.set("actorType", nextActorType);
      }

      const response = await fetch(`/api/audit-logs?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as
        | {
            logs?: AuditLogListItem[];
            projects?: AuditProjectOption[];
            error?: string;
          }
        | null;

      if (!response.ok) {
        throw new Error(data?.error ?? "Gagal memuat catatan audit.");
      }

      setLogs(data?.logs ?? []);
      if (data?.projects) {
        setProjects(data.projects);
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Tidak dapat terhubung ke server.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleProjectChange(value: string) {
    setProjectFilter(value);
    void fetchFilteredLogs(value, actorFilter);
  }

  function handleActorChange(value: ActorFilterValue) {
    setActorFilter(value);
    void fetchFilteredLogs(projectFilter, value);
  }

  function handleRefresh() {
    void fetchFilteredLogs(projectFilter, actorFilter);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Transparansi"
        title="Audit Trail"
        description="Jejak kronologis append-only untuk setiap keputusan agen AI, pengguna manusia, Client Portal, dan sistem."
        actions={
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="h-7 rounded-full px-3 text-xs text-muted-foreground"
            >
              Append-only
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={loading}
              className="h-8"
            >
              {loading ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
              )}
              Segarkan
            </Button>
          </div>
        }
      />

      <Card className="min-w-0 border border-border/80 ring-0">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ScrollText className="size-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-heading text-base font-semibold">
                  Riwayat Aktivitas
                </CardTitle>
                <Badge variant="secondary" className="text-[11px] tabular-nums">
                  {logs.length} entri
                </Badge>
              </div>
              <CardDescription>
                Urut dari kejadian terbaru (WIB). Klik baris atau tombol Detail
                JSON untuk melihat metadata lengkap.
              </CardDescription>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select value={projectFilter} onValueChange={handleProjectChange}>
                <SelectTrigger
                  aria-label="Filter berdasarkan proyek"
                  className="h-9 w-full sm:w-56"
                >
                  <SelectValue placeholder="Semua Proyek" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Proyek</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={actorFilter}
                onValueChange={(value) =>
                  handleActorChange(value as ActorFilterValue)
                }
              >
                <SelectTrigger
                  aria-label="Filter berdasarkan aktor"
                  className="h-9 w-full sm:w-44"
                >
                  <SelectValue placeholder="Semua Aktor" />
                </SelectTrigger>
                <SelectContent>
                  {ACTOR_FILTER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(ACTOR_META) as AuditActorType[]).map((actorKey) => (
              <button
                key={actorKey}
                type="button"
                onClick={() =>
                  handleActorChange(
                    actorFilter === actorKey ? "ALL" : actorKey,
                  )
                }
                aria-pressed={actorFilter === actorKey}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wide transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  ACTOR_META[actorKey].className,
                  actorFilter !== "ALL" && actorFilter !== actorKey
                    ? "opacity-45 hover:opacity-80"
                    : "opacity-100",
                )}
              >
                {ACTOR_META[actorKey].label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="min-w-0">
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-12 text-center">
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <ScrollText className="size-4.5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-foreground">
                Tidak ada catatan audit untuk filter ini
              </p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                Ubah filter proyek atau aktor, atau jalankan audit scope creep /
                agen pemulihan arus kas untuk melihat entri baru.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table (>= md) */}
              <div className="hidden overflow-hidden rounded-lg border border-border md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="w-44 text-xs">Waktu (WIB)</TableHead>
                      <TableHead className="w-36 text-xs">Aktor</TableHead>
                      <TableHead className="w-44 text-xs">Proyek</TableHead>
                      <TableHead className="text-xs">
                        Aksi &amp; Ringkasan
                      </TableHead>
                      <TableHead className="w-24 text-right text-xs">
                        Detail
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => {
                      const actorStyle =
                        ACTOR_META[log.actor_type] ?? ACTOR_META.SYSTEM;
                      const isExpanded = Boolean(expandedIds[log.id]);

                      return (
                        <Fragment key={log.id}>
                          <TableRow className="align-top">
                            <TableCell className="text-xs whitespace-normal text-muted-foreground tabular-nums">
                              {safeFormatDateTimeWIB(log.created_at)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "font-mono text-[10px] font-medium tracking-wide",
                                  actorStyle.className,
                                )}
                              >
                                {actorStyle.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-48 text-xs whitespace-normal font-medium text-foreground">
                              {log.project_name ?? "—"}
                            </TableCell>
                            <TableCell className="max-w-md whitespace-normal">
                              <div className="space-y-1">
                                <span className="inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                                  {log.action_code}
                                </span>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                  {log.summary}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-expanded={isExpanded}
                                onClick={() => toggleRow(log.id)}
                                className="h-7 gap-1 px-2 text-xs"
                              >
                                <span>JSON</span>
                                {isExpanded ? (
                                  <ChevronUp
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ChevronDown
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>
                          {isExpanded ? (
                            <TableRow className="bg-muted/25 hover:bg-muted/25">
                              <TableCell
                                colSpan={5}
                                className="whitespace-normal p-4"
                              >
                                <div className="space-y-1.5">
                                  <p className="text-[11px] font-medium text-muted-foreground">
                                    metadata_json · {log.action_code}
                                  </p>
                                  <pre className="max-h-72 overflow-x-auto rounded-lg border border-border bg-card p-3 font-mono text-[11px] leading-relaxed text-foreground">
                                    {formatMetadataJson(log.metadata_json)}
                                  </pre>
                                </div>
                              </TableCell>
                            </TableRow>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card List (< md) — nol horizontal overflow di 375px */}
              <div className="space-y-3 md:hidden">
                {logs.map((log) => {
                  const actorStyle =
                    ACTOR_META[log.actor_type] ?? ACTOR_META.SYSTEM;
                  const isExpanded = Boolean(expandedIds[log.id]);

                  return (
                    <article
                      key={log.id}
                      className="min-w-0 space-y-2.5 rounded-xl border border-border/80 bg-card p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[10px] font-medium tracking-wide",
                            actorStyle.className,
                          )}
                        >
                          {actorStyle.label}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {safeFormatDateTimeWIB(log.created_at)}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1">
                        {log.project_name ? (
                          <p className="truncate text-xs font-semibold text-foreground">
                            {log.project_name}
                          </p>
                        ) : null}
                        <span className="inline-block max-w-full truncate rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                          {log.action_code}
                        </span>
                        <p className="text-xs leading-relaxed break-words text-muted-foreground">
                          {log.summary}
                        </p>
                      </div>

                      <div className="pt-0.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-expanded={isExpanded}
                          onClick={() => toggleRow(log.id)}
                          className="h-7 w-full justify-between px-2.5 text-xs"
                        >
                          <span>
                            {isExpanded
                              ? "Sembunyikan metadata_json"
                              : "Lihat metadata_json"}
                          </span>
                          {isExpanded ? (
                            <ChevronUp
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          )}
                        </Button>
                      </div>

                      {isExpanded ? (
                        <pre className="max-h-60 overflow-x-auto rounded-lg border border-border bg-muted/40 p-2.5 font-mono text-[10px] leading-relaxed text-foreground">
                          {formatMetadataJson(log.metadata_json)}
                        </pre>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
