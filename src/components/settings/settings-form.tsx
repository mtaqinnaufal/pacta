"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Building2, Landmark, Loader2, RotateCcw, Save, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { SETTINGS_COPY, humanizeApiError } from "@/lib/copy/labels";

export interface SettingsFormValues {
  fullName: string;
  businessName: string;
  email: string;
  defaultHourlyRateIdr: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isDemoAccount: boolean;
}

type SavedSnapshot = {
  fullName: string;
  businessName: string;
  hourlyRate: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
};

type SettingsResponse = {
  error?: string;
  profile?: {
    full_name?: string | null;
    business_name?: string | null;
    email?: string | null;
    default_hourly_rate_idr?: number;
    bank_info_json?: {
      bank_name?: string;
      account_number?: string;
      account_holder?: string;
    } | null;
  };
};

export function SettingsForm({
  initialValues,
}: {
  initialValues: SettingsFormValues;
}) {
  const router = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [saved, setSaved] = useState<SavedSnapshot>({
    fullName: initialValues.fullName,
    businessName: initialValues.businessName,
    hourlyRate: String(initialValues.defaultHourlyRateIdr ?? 0),
    bankName: initialValues.bankName,
    accountNumber: initialValues.accountNumber,
    accountHolder: initialValues.accountHolder,
  });

  const [fullName, setFullName] = useState(saved.fullName);
  const [businessName, setBusinessName] = useState(saved.businessName);
  const [hourlyRate, setHourlyRate] = useState(saved.hourlyRate);
  const [bankName, setBankName] = useState(saved.bankName);
  const [accountNumber, setAccountNumber] = useState(saved.accountNumber);
  const [accountHolder, setAccountHolder] = useState(saved.accountHolder);
  const [saving, setSaving] = useState(false);

  const isDirty =
    fullName.trim() !== saved.fullName.trim() ||
    businessName.trim() !== saved.businessName.trim() ||
    hourlyRate.trim() !== saved.hourlyRate.trim() ||
    bankName.trim() !== saved.bankName.trim() ||
    accountNumber.trim() !== saved.accountNumber.trim() ||
    accountHolder.trim() !== saved.accountHolder.trim();

  function handleResetChanges() {
    setFullName(saved.fullName);
    setBusinessName(saved.businessName);
    setHourlyRate(saved.hourlyRate);
    setBankName(saved.bankName);
    setAccountNumber(saved.accountNumber);
    setAccountHolder(saved.accountHolder);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !isDirty) return;

    const parsedRate = Number(hourlyRate);
    if (
      hourlyRate.trim() === "" ||
      !Number.isFinite(parsedRate) ||
      !Number.isInteger(parsedRate) ||
      parsedRate < 0
    ) {
      toast.error("Tarif per jam harus berupa angka bulat 0 atau lebih.");
      return;
    }

    if (fullName.trim().length > 120) {
      toast.error("Nama lengkap maksimal 120 karakter.");
      return;
    }
    if (businessName.trim().length > 120) {
      toast.error("Nama bisnis maksimal 120 karakter.");
      return;
    }
    if (
      accountNumber.trim() !== "" &&
      !/^[0-9\s-]+$/.test(accountNumber.trim())
    ) {
      toast.error(
        "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung.",
      );
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          business_name: businessName.trim(),
          default_hourly_rate_idr: parsedRate,
          bank_info_json: {
            bank_name: bankName.trim(),
            account_number: accountNumber.trim(),
            account_holder: accountHolder.trim(),
          },
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | SettingsResponse
        | null;

      if (!response.ok) {
        toast.error(
          humanizeApiError(
            data?.error,
            "Belum bisa menyimpan pengaturan. Coba sekali lagi.",
          ),
        );
        return;
      }

      const profile = data?.profile;
      const nextSaved: SavedSnapshot = {
        fullName: profile?.full_name ?? fullName.trim(),
        businessName: profile?.business_name ?? businessName.trim(),
        hourlyRate:
          typeof profile?.default_hourly_rate_idr === "number"
            ? String(profile.default_hourly_rate_idr)
            : String(parsedRate),
        bankName: profile?.bank_info_json?.bank_name ?? bankName.trim(),
        accountNumber:
          profile?.bank_info_json?.account_number ?? accountNumber.trim(),
        accountHolder:
          profile?.bank_info_json?.account_holder ?? accountHolder.trim(),
      };

      setSaved(nextSaved);
      setFullName(nextSaved.fullName);
      setBusinessName(nextSaved.businessName);
      setHourlyRate(nextSaved.hourlyRate);
      setBankName(nextSaved.bankName);
      setAccountNumber(nextSaved.accountNumber);
      setAccountHolder(nextSaved.accountHolder);

      toast.success("Pengaturan berhasil disimpan.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba sekali lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-20" noValidate>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Kartu 1: Profil */}
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-bold">
                {SETTINGS_COPY.profileTitle}
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              {SETTINGS_COPY.profileDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="full-name">Nama lengkap</Label>
              <Input
                id="full-name"
                name="full_name"
                placeholder="Nama sesuai kontrak"
                autoComplete="name"
                maxLength={120}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                disabled={saving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="business-name">Nama bisnis / studio</Label>
              <Input
                id="business-name"
                name="business_name"
                placeholder="Contoh: Studio Nusantara"
                autoComplete="organization"
                maxLength={120}
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                disabled={saving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email akun</Label>
              <Input
                id="email"
                type="email"
                value={initialValues.email}
                readOnly
                disabled
                aria-describedby="email-help"
              />
              <p id="email-help" className="text-[11px] text-muted-foreground">
                Email masuk tidak dapat diubah dari halaman ini.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Kartu 2: Tarif per jam */}
        <Card className="border border-border/80 ring-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wallet className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-bold">
                {SETTINGS_COPY.rateTitle}
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              {SETTINGS_COPY.rateDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="hourly-rate">{SETTINGS_COPY.rateLabel}</Label>
              <Input
                id="hourly-rate"
                name="default_hourly_rate_idr"
                type="number"
                inputMode="numeric"
                min={0}
                step={5000}
                placeholder="250000"
                value={hourlyRate}
                onChange={(event) => setHourlyRate(event.target.value)}
                disabled={saving}
              />
              <p className="text-[11px] text-muted-foreground">
                {SETTINGS_COPY.rateHelper}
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
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="timezone">Zona waktu</Label>
              <Input id="timezone" value="Asia/Jakarta (WIB)" readOnly disabled />
            </div>
          </CardContent>
        </Card>

        {/* Kartu 3: Rekening */}
        <Card className="border border-border/80 ring-0 lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Landmark className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="font-heading text-base font-bold">
                {SETTINGS_COPY.bankTitle}
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              {SETTINGS_COPY.bankDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bank-name">Nama bank / penyedia</Label>
                <Input
                  id="bank-name"
                  name="bank_name"
                  placeholder="Contoh: Bank Mandiri"
                  maxLength={100}
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-number">Nomor rekening</Label>
                <Input
                  id="account-number"
                  name="account_number"
                  inputMode="numeric"
                  placeholder="0000000000000"
                  maxLength={50}
                  value={accountNumber}
                  onChange={(event) => setAccountNumber(event.target.value)}
                  disabled={saving}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account-holder">Nama pemilik rekening</Label>
              <Input
                id="account-holder"
                name="account_holder"
                placeholder="Nama sesuai buku tabungan"
                maxLength={150}
                value={accountHolder}
                onChange={(event) => setAccountHolder(event.target.value)}
                disabled={saving}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tombol simpan muncul hanya jika ada perubahan (design.md Bagian 8.9) */}
      <AnimatePresence>
        {isDirty ? (
          <motion.div
            data-slot="settings-dirty-bar"
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-3 rounded-[18px] border border-primary/35 bg-card p-4 shadow-md sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs font-medium text-foreground">
              Ada perubahan yang belum disimpan.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={handleResetChanges}
                className="h-10 rounded-full px-4 text-xs"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Batalkan
              </Button>
              <Button
                type="submit"
                size="default"
                disabled={saving}
                className="h-10 rounded-full px-5 text-xs font-semibold sm:text-sm"
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                {saving ? SETTINGS_COPY.savingButton : SETTINGS_COPY.saveButton}
              </Button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </form>
  );
}
