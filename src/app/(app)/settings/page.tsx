import type { Metadata } from "next";
import { connection } from "next/server";

import { PageHeader } from "@/components/layout/page-header";
import {
  SettingsForm,
  type SettingsFormValues,
} from "@/components/settings/settings-form";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import type { BankInfo } from "@/types/database";

export const instant = false;

export const metadata: Metadata = {
  title: "Pengaturan",
  description:
    "Pengaturan profil bisnis, tarif per jam default, dan informasi rekening.",
};

type ProfileRow = {
  full_name: string | null;
  business_name: string | null;
  email: string | null;
  default_hourly_rate_idr: number | null;
  bank_info_json: BankInfo | null;
  is_demo_account: boolean;
};

function parseBankInfo(value: unknown): BankInfo {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  return {
    bank_name: typeof record.bank_name === "string" ? record.bank_name : "",
    account_number:
      typeof record.account_number === "string" ? record.account_number : "",
    account_holder:
      typeof record.account_holder === "string" ? record.account_holder : "",
  };
}

export default async function SettingsPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: ProfileRow | null = null;

  if (user) {
    const { data } = await supabase
      .from("users_profiles")
      .select(
        "full_name, business_name, email, default_hourly_rate_idr, bank_info_json, is_demo_account",
      )
      .eq("id", user.id)
      .maybeSingle();

    if (data) {
      profile = data as ProfileRow;
    }
  }

  const bankInfo = parseBankInfo(profile?.bank_info_json);

  const initialValues: SettingsFormValues = {
    fullName: profile?.full_name ?? "",
    businessName: profile?.business_name ?? "",
    email: profile?.email ?? user?.email ?? "",
    defaultHourlyRateIdr: profile?.default_hourly_rate_idr ?? 250_000,
    bankName: bankInfo.bank_name ?? "",
    accountNumber: bankInfo.account_number ?? "",
    accountHolder: bankInfo.account_holder ?? "",
    isDemoAccount: profile?.is_demo_account === true,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Profil"
        title="Pengaturan"
        description="Lengkapi identitas bisnis dan tarif default agar perhitungan Change Order dan Invoice konsisten."
        actions={
          <Badge
            variant="outline"
            className="h-7 rounded-full px-3 text-xs text-muted-foreground"
          >
            IDR · WIB
          </Badge>
        }
      />

      <SettingsForm initialValues={initialValues} />
    </div>
  );
}
