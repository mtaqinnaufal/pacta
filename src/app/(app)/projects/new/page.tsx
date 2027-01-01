import type { Metadata } from "next";
import { connection } from "next/server";

import { NewProjectWizard } from "@/components/contracts/new-project-wizard";
import { PageHeader } from "@/components/layout/page-header";
import { PAGE_METADATA } from "@/lib/copy/labels";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  title: PAGE_METADATA.newProject.title,
  description: PAGE_METADATA.newProject.description,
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
        title="Proyek baru"
        description="Unggah PDF kontrak (maks. 5 MB) atau tempel teksnya, periksa hasil bacaan berdampingan dengan dokumen asli, lalu kunci kontrak."
      />

      <NewProjectWizard defaultHourlyRateIdr={defaultHourlyRateIdr} />
    </div>
  );
}
