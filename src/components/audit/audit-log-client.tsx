"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Capi } from "@/components/mascot/capi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AuditLogListItem,
  AuditProjectOption,
} from "@/lib/audit-log/data";
import {
  AUDIT_ACTOR_LABELS,
  AUDIT_COPY,
  NAV_LABELS,
  humanizeApiError,
  humanizeAuditText,
} from "@/lib/copy/labels";
import { formatDateWIB } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AuditActorType } from "@/types/database";

type ActorFilterValue = "ALL" | AuditActorType;

const ACTOR_META: Record<
  AuditActorType,
  {
    label: string;
    activeClass: string;
    textClass: string;
    dotClass: string;
    iconBg: string;
    icon: typeof User;
  }
> = {
  AI_AGENT: {
    label: AUDIT_ACTOR_LABELS.AI_AGENT,
    activeClass: "border-primary/40 bg-accent text-accent-foreground",
    textClass: "text-primary",
    dotClass: "bg-primary",
    iconBg: "bg-accent text-primary ring-1 ring-primary/25",
    icon: Sparkles,
  },
  HUMAN_USER: {
    label: AUDIT_ACTOR_LABELS.HUMAN_USER,
    activeClass: "border-success/40 bg-success/10 text-success",
    textClass: "text-success",
    dotClass: "bg-success",
    iconBg: "bg-primary text-primary-foreground",
    icon: User,
  },
  CLIENT_PORTAL: {
    label: AUDIT_ACTOR_LABELS.CLIENT_PORTAL,
    activeClass: "border-warning/75 bg-warning/35 text-warning-foreground",
    textClass: "text-amber-800",
    dotClass: "bg-amber-600",
    iconBg: "bg-warning/75 text-warning-foreground",
    icon: Building2,
  },
  SYSTEM: {
    label: AUDIT_ACTOR_LABELS.SYSTEM,
    activeClass: "border-border bg-muted text-foreground",
    textClass: "text-muted-foreground",
    dotClass: "bg-muted-foreground/60",
    iconBg: "bg-muted text-muted-foreground",
    icon: ShieldCheck,
  },
};

function getDayKeyWIB(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function getDayLabelWIB(iso: string): string {
  try {
    const key = getDayKeyWIB(iso);
    const todayKey = getDayKeyWIB(new Date().toISOString());
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    const yesterdayKey = getDayKeyWIB(yesterday);
    const formatted = formatDateWIB(iso);
    if (key === todayKey) return `Hari ini · ${formatted}`;
    if (key === yesterdayKey) return `Kemarin · ${formatted}`;
    return formatted;
  } catch {
    return iso;
  }
}

function formatTimeWIB(iso: string): string {
  try {
    const time = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
    return `${time} WIB`;
  } catch {
    return "";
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
        throw new Error(
          humanizeApiError(data?.error, "Belum bisa memuat riwayat."),
        );
      }

      setLogs(data?.logs ?? []);
      if (data?.projects) {
        setProjects(data.projects);
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? humanizeApiError(error.message)
          : "Belum bisa terhubung ke server.",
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

  const groupedByDay = useMemo(() => {
    const groups: Array<{
      key: string;
      label: string;
      items: AuditLogListItem[];
    }> = [];
    const byKey = new Map<string, (typeof groups)[number]>();

    for (const log of logs) {
      const key = getDayKeyWIB(log.created_at);
      let group = byKey.get(key);
      if (!group) {
        group = { key, label: getDayLabelWIB(log.created_at), items: [] };
        byKey.set(key, group);
        groups.push(group);
      }
      group.items.push(log);
    }
    return groups;
  }, [logs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={NAV_LABELS.auditLog}
        description="Garis waktu semua langkah yang dilakukan kamu, Capi, dan klien."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchFilteredLogs(projectFilter, actorFilter)}
            disabled={loading}
            className="h-9 rounded-full px-4"
          >
            {loading ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-3.5" aria-hidden="true" />
            )}
            Segarkan
          </Button>
        }
      />

      <Card className="min-w-0 border border-border/80 ring-0">
        <CardHeader className="space-y-4 border-b border-border/65 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleActorChange("ALL")}
                aria-pressed={actorFilter === "ALL"}
                className={cn(
                  "min-h-8 rounded-[8px] border px-3 py-1 text-xs font-semibold transition-colors",
                  actorFilter === "ALL"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                Semua ({logs.length})
              </button>
              {(Object.keys(ACTOR_META) as AuditActorType[]).map((actorKey) => {
                const meta = ACTOR_META[actorKey];
                const Icon = meta.icon;
                const active = actorFilter === actorKey;
                return (
                  <button
                    key={actorKey}
                    type="button"
                    onClick={() =>
                      handleActorChange(active ? "ALL" : actorKey)
                    }
                    aria-pressed={active}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1.5 rounded-[8px] border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? meta.activeClass
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3" aria-hidden="true" />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <Select value={projectFilter} onValueChange={handleProjectChange}>
              <SelectTrigger
                aria-label="Filter berdasarkan proyek"
                className="h-9 w-full bg-card sm:w-60"
              >
                <SelectValue placeholder="Semua proyek" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua proyek</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="min-w-0 pt-5">
          {groupedByDay.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[18px] border border-dashed border-border bg-muted/25 px-6 py-10 text-center">
              <Capi state="sleeping" size={96} />
              <div className="space-y-1">
                <p className="font-heading text-sm font-bold text-foreground">
                  Belum ada catatan untuk filter ini
                </p>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Ubah filter pelaku atau proyek, atau cek permintaan klien
                  untuk mencatat aktivitas baru.
                </p>
              </div>
              {actorFilter !== "ALL" || projectFilter !== "ALL" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActorFilter("ALL");
                    setProjectFilter("ALL");
                    void fetchFilteredLogs("ALL", "ALL");
                  }}
                  className="rounded-full"
                >
                  Tampilkan semua catatan
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-7" data-slot="audit-timeline">
              {groupedByDay.map((group) => (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <h2 className="font-heading text-xs font-bold text-muted-foreground sm:text-sm">
                      {group.label}
                    </h2>
                    <span className="h-px flex-1 bg-border/70" aria-hidden="true" />
                  </div>

                  <ol className="relative space-y-3 pl-5 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-border/80 sm:pl-6">
                    {group.items.map((log) => {
                      const actorStyle =
                        ACTOR_META[log.actor_type] ?? ACTOR_META.SYSTEM;
                      const ActorIcon = actorStyle.icon;
                      const isExpanded = Boolean(expandedIds[log.id]);
                      const humanSummary = humanizeAuditText(
                        humanizeApiError(log.summary, log.summary),
                      );

                      return (
                        <li
                          key={log.id}
                          className="relative rounded-[16px] border border-border/75 bg-card p-3.5 transition-colors hover:border-border sm:p-4"
                        >
                          {/* Ikon pelaku pada garis waktu */}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute -left-[25px] top-4 flex size-6 items-center justify-center rounded-full shadow-xs sm:-left-[29px] sm:size-7",
                              actorStyle.iconBg,
                            )}
                          >
                            <ActorIcon className="size-3.5" />
                          </span>

                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span
                                  className={cn(
                                    "font-semibold",
                                    actorStyle.textClass,
                                  )}
                                >
                                  {actorStyle.label}
                                </span>
                                {log.project_name ? (
                                  <>
                                    <span
                                      className="text-muted-foreground/60"
                                      aria-hidden="true"
                                    >
                                      ·
                                    </span>
                                    <span className="max-w-full truncate font-medium text-foreground/80">
                                      {log.project_name}
                                    </span>
                                  </>
                                ) : null}
                                <span
                                  className="text-muted-foreground/60"
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                                <span className="text-[11px] tabular-nums text-muted-foreground">
                                  {formatTimeWIB(log.created_at)}
                                </span>
                              </div>

                              <p className="text-xs leading-relaxed text-foreground sm:text-sm break-words">
                                {humanSummary}
                              </p>
                            </div>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-expanded={isExpanded}
                              onClick={() => toggleRow(log.id)}
                              className="h-8 w-fit shrink-0 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                            >
                              <span>
                                {isExpanded
                                  ? AUDIT_COPY.hideTechnicalDetails
                                  : AUDIT_COPY.showTechnicalDetails}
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
                            <div className="mt-3 space-y-1.5 border-t border-border/65 pt-3">
                              <p className="font-mono text-[11px] font-medium text-muted-foreground">
                                {log.actor_type} · {log.action_code}
                              </p>
                              <pre className="max-h-72 overflow-x-auto rounded-[12px] border border-border bg-muted/30 p-3 font-mono text-[11px] leading-relaxed text-foreground">
                                {formatMetadataJson(log.metadata_json)}
                              </pre>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
