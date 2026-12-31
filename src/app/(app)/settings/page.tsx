import type { Metadata } from "next";
import { Building2, Landmark, Save, Wallet } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export const metadata: Metadata = {
  title: "Pengaturan",
  description:
    "Pengaturan profil bisnis, tarif per jam default, dan informasi rekening.",
};

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Profil"
        title="Pengaturan"
        description="Lengkapi identitas bisnis dan tarif default agar perhitungan Change Order dan Invoice konsisten."
        actions={
          <Badge variant="outline" className="h-7 rounded-full px-3 text-xs text-muted-foreground">
            IDR · WIB
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-semibold">
                Profil Bisnis
              </CardTitle>
            </div>
            <CardDescription>
              Nama ini akan digunakan pada dokumen Change Order dan Invoice.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="full-name">Nama lengkap</Label>
              <Input id="full-name" placeholder="Nama sesuai kontrak" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="business-name">Nama bisnis / studio</Label>
              <Input id="business-name" placeholder="Contoh: Studio Nusantara" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email bisnis</Label>
              <Input
                id="email"
                type="email"
                placeholder="halo@studio.id"
                autoComplete="email"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wallet className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-semibold">
                Tarif &amp; Penagihan
              </CardTitle>
            </div>
            <CardDescription>
              Tarif default menjadi fallback saat kontrak tidak mencantumkan tarif
              lembur.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="hourly-rate">Tarif per jam default (IDR)</Label>
              <Input
                id="hourly-rate"
                type="number"
                inputMode="numeric"
                min={0}
                step={5000}
                placeholder="150000"
              />
              <p className="text-[11px] text-muted-foreground">
                Digunakan sebagai fallback perhitungan biaya tambahan.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="currency">Mata uang</Label>
              <Select defaultValue="IDR" disabled>
                <SelectTrigger id="currency" className="w-full">
                  <SelectValue placeholder="Pilih mata uang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IDR">IDR — Rupiah Indonesia</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                MVP hanya mendukung Rupiah (IDR).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="timezone">Zona waktu</Label>
              <Input id="timezone" value="Asia/Jakarta (WIB)" readOnly disabled />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border/80 ring-0 lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Landmark className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-semibold">
                Informasi Rekening
              </CardTitle>
            </div>
            <CardDescription>
              Ditampilkan pada Invoice sebagai instruksi pembayaran pendukung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bank-name">Nama bank / penyedia</Label>
                <Input id="bank-name" placeholder="Contoh: Bank Mandiri" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-number">Nomor rekening</Label>
                <Input
                  id="account-number"
                  inputMode="numeric"
                  placeholder="0000000000000"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account-holder">Nama pemilik rekening</Label>
              <Textarea
                id="account-holder"
                rows={3}
                placeholder="Nama sesuai buku tabungan, serta catatan tambahan bila perlu."
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col items-start gap-3 border-t border-border/70 bg-muted/30 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Penyimpanan profil dihubungkan ke Supabase pada tahap implementasi
              F1.
            </p>
            <Button disabled size="lg" className="h-9 shrink-0 px-4">
              <Save className="size-4" aria-hidden="true" />
              Simpan Perubahan
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
