import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import { seedDemoAccountData } from "@/lib/demo-seed";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan. Silakan masuk dengan akun demo terlebih dahulu." },
        { status: 403 },
      );
    }

    const admin = createAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("users_profiles")
      .select("is_demo_account")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(`Gagal memeriksa profil: ${profileError.message}`);
    }

    if (
      !profile ||
      (profile as { is_demo_account?: boolean }).is_demo_account !== true
    ) {
      return NextResponse.json(
        { error: "Reset Data Sandbox hanya tersedia untuk akun demo." },
        { status: 403 },
      );
    }

    const result = await seedDemoAccountData(user.id);

    await logAuditEvent({
      userId: user.id,
      actorType: "HUMAN_USER",
      actionCode: "SANDBOX_RESET",
      summary:
        "Data sandbox demo direset ke 3 proyek sintetis awal (Kopi Nusantara, Batik Kreasi, Studio Arsitek Lokal).",
      metadata: {
        project_count: result.projectCount,
        source: "demo_reset_api",
      },
    });

    return NextResponse.json({
      ok: true,
      projectCount: result.projectCount,
      message: "Data sandbox berhasil direset ke 3 proyek awal.",
    });
  } catch (error) {
    console.error("POST /api/demo/reset error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mereset data sandbox." },
      { status: 500 },
    );
  }
}
