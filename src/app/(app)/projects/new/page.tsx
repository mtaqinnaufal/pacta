import type { Metadata } from "next";
import { connection } from "next/server";

import { NewProjectWizard } from "@/components/contracts/new-project-wizard";
import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  title: "Proyek Baru",
  description:
    "Buat proyek baru, unggah PDF kontrak atau tempel teks SOW, lalu verifikasi dan kunci baseline.",
};

export default async function NewProjectPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let defaultHourlyRateIdr: number | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("users_profiles")
      .select("default_hourly_rate_idr")
      .eq("id", user.id)
      .maybeSingle();

    const rate = (profile as { default_hourly_rate_idr?: number } | null)
      ?.default_hourly_rate_idr;
    if (typeof rate === "number" && Number.isFinite(rate)) {
      defaultHourlyRateIdr = rate;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contract Vault"
        title="Proyek Baru"
        description="Unggah kontrak kerja PDF (maks. 5 MB) atau tempel teks SOW, tinjau hasil ekstraksi berdampingan dengan dokumen asli, lalu kunci sebagai baseline aktif."
      />

      <NewProjectWizard defaultHourlyRateIdr={defaultHourlyRateIdr} />
    </div>
  );
}
