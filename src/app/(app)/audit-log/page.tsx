import type { Metadata } from "next";
import { ScrollText } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Audit Trail",
  description:
    "Catatan kronologis append-only atas keputusan agen dan manusia.",
};

export default function AuditLogPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Transparansi"
        title="Audit Trail"
        description="Jejak kronologis append-only untuk setiap keputusan agen, pengguna, dan klien."
        actions={
          <Badge
            variant="outline"
            className="h-7 rounded-full px-3 text-xs text-muted-foreground"
          >
            Append-only
          </Badge>
        }
      />

      <Card className="border border-border/80 ring-0">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ScrollText className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="font-heading text-base font-semibold">
              Riwayat Aktivitas
            </CardTitle>
          </div>
          <CardDescription>
            Urut dari kejadian terbaru. Aktor meliputi AI Agent, Human User, dan
            Client Portal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="w-44 text-xs">Waktu (WIB)</TableHead>
                  <TableHead className="w-32 text-xs">Aktor</TableHead>
                  <TableHead className="w-44 text-xs">Proyek</TableHead>
                  <TableHead className="text-xs">Ringkasan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={4}
                    className="h-48 whitespace-normal text-center"
                  >
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                        <ScrollText className="size-4.5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-medium text-foreground">
                        Belum ada catatan audit
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Setiap eksekusi agen, persetujuan manusia, dan perubahan
                        dari Client Portal akan tercatat di sini secara permanen.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {["AI_AGENT", "HUMAN_USER", "CLIENT_PORTAL", "SYSTEM"].map(
              (actor) => (
                <Badge
                  key={actor}
                  variant="secondary"
                  className="font-mono text-[10px] font-normal tracking-wide text-muted-foreground"
                >
                  {actor}
                </Badge>
              ),
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
