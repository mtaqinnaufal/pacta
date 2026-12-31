import type { Metadata } from "next";
import { Clock, Receipt, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata: Metadata = {
  title: "Persetujuan HITL",
  description:
    "Antrean persetujuan human-in-the-loop untuk Change Order dan pengingat overdue.",
};

const TAB_ITEMS = [
  {
    value: "all",
    label: "Semua",
    icon: ShieldCheck,
    title: "Tidak ada persetujuan tertunda",
    description:
      "Usulan Change Order dan pengingat overdue yang dibuat agen akan muncul di sini dengan status PAUSED_FOR_HUMAN.",
  },
  {
    value: "change-order",
    label: "Change Order",
    icon: Receipt,
    title: "Belum ada usulan Change Order",
    description:
      "Saat audit menemukan permintaan di luar ruang lingkup, draf Change Order beserta kutipan pasal dan estimasi biaya akan menunggu tinjauan Anda.",
  },
  {
    value: "overdue-reminder",
    label: "Pengingat Overdue",
    icon: Clock,
    title: "Belum ada pengingat overdue",
    description:
      "Invoice UNPAID yang melewati jatuh tempo akan dikelompokkan ke tahap H+1, H+7, atau H+14 sebelum email penagihan disiapkan.",
  },
] as const;

export default function ApprovalsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Human-in-the-Loop"
        title="Persetujuan HITL"
        description="Tidak ada dokumen, tautan pembayaran, atau email yang dikirim tanpa persetujuan Anda."
        actions={
          <Badge
            variant="outline"
            className="h-7 gap-1.5 rounded-full px-3 text-xs text-muted-foreground"
          >
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            0 menunggu
          </Badge>
        }
      />

      <Tabs defaultValue="all" className="gap-4">
        <TabsList className="h-9">
          {TAB_ITEMS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="px-3 text-xs">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {TAB_ITEMS.map((tab) => {
          const Icon = tab.icon;
          return (
            <TabsContent key={tab.value} value={tab.value}>
              <Card className="border border-border/80 ring-0">
                <CardHeader>
                  <CardTitle className="font-heading text-base font-semibold">
                    Antrean {tab.label}
                  </CardTitle>
                  <CardDescription>
                    Tinjau bukti pasal, sesuaikan nominal, pilih nada bahasa, lalu
                    setujui atau minta revisi.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-12 text-center">
                    <span className="flex size-12 items-center justify-center rounded-xl bg-success/12 text-success">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="space-y-1.5">
                      <p className="text-sm font-medium text-foreground">
                        {tab.title}
                      </p>
                      <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                        {tab.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
