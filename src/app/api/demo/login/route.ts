import { NextResponse } from "next/server";

import { DEMO_PROFILE_DEFAULTS, seedDemoAccountData } from "@/lib/demo-seed";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type AdminUser = {
  id: string;
  email?: string | null;
};

async function findUserByEmail(email: string): Promise<AdminUser | null> {
  const admin = createAdminClient();
  const target = email.toLowerCase();
  const perPage = 1000;

  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Gagal membaca daftar pengguna: ${error.message}`);
    }

    const users = data.users as AdminUser[];
    const found = users.find((u) => u.email?.toLowerCase() === target);
    if (found) {
      return found;
    }
    if (users.length < perPage) {
      break;
    }
  }

  return null;
}

export async function POST() {
  const email = process.env.DEMO_ACCOUNT_EMAIL?.trim();
  const password = process.env.DEMO_ACCOUNT_PASSWORD;

  if (!email || !password) {
    console.error(
      "POST /api/demo/login: DEMO_ACCOUNT_EMAIL atau DEMO_ACCOUNT_PASSWORD belum diatur.",
    );
    return NextResponse.json(
      { error: "Akun demo belum dikonfigurasi di server. Hubungi penyelenggara." },
      { status: 500 },
    );
  }

  try {
    const admin = createAdminClient();
    let demoUserId: string | null = null;

    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: DEMO_PROFILE_DEFAULTS.full_name,
        business_name: DEMO_PROFILE_DEFAULTS.business_name,
      },
    });

    if (!created.error && created.data.user) {
      demoUserId = created.data.user.id;
    } else {
      // Email kemungkinan sudah terdaftar (mis. seed/demo sebelumnya). Cari user lalu
      // selaraskan kata sandi dengan env server agar login demo selalu deterministik.
      const existing = await findUserByEmail(email);
      if (!existing) {
        console.error(
          "POST /api/demo/login: gagal membuat akun demo:",
          created.error?.message,
        );
        return NextResponse.json(
          { error: "Gagal menyiapkan akun demo. Coba beberapa saat lagi." },
          { status: 500 },
        );
      }

      demoUserId = existing.id;
      const updated = await admin.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
      });
      if (updated.error) {
        console.error(
          "POST /api/demo/login: gagal menyelaraskan kredensial demo:",
          updated.error.message,
        );
        return NextResponse.json(
          { error: "Gagal menyiapkan akun demo. Coba beberapa saat lagi." },
          { status: 500 },
        );
      }
    }

    // Pastikan profil ada dan ditandai sebagai akun demo.
    const { data: existingProfile, error: profileReadError } = await admin
      .from("users_profiles")
      .select("id")
      .eq("id", demoUserId)
      .maybeSingle();

    if (profileReadError) {
      throw new Error(`Gagal membaca profil demo: ${profileReadError.message}`);
    }

    if (existingProfile) {
      const { error: profileUpdateError } = await admin
        .from("users_profiles")
        .update({ is_demo_account: true, email })
        .eq("id", demoUserId);
      if (profileUpdateError) {
        throw new Error(
          `Gagal memperbarui profil demo: ${profileUpdateError.message}`,
        );
      }
    } else {
      const { error: profileInsertError } = await admin
        .from("users_profiles")
        .insert({
          id: demoUserId,
          email,
          full_name: DEMO_PROFILE_DEFAULTS.full_name,
          business_name: DEMO_PROFILE_DEFAULTS.business_name,
          default_hourly_rate_idr:
            DEMO_PROFILE_DEFAULTS.default_hourly_rate_idr,
          bank_info_json: DEMO_PROFILE_DEFAULTS.bank_info_json,
          is_demo_account: true,
        });
      if (profileInsertError) {
        throw new Error(
          `Gagal membuat profil demo: ${profileInsertError.message}`,
        );
      }
    }

    // Seed hanya bila akun demo belum memiliki proyek.
    const { count, error: projectCountError } = await admin
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("user_id", demoUserId);

    if (projectCountError) {
      throw new Error(
        `Gagal memeriksa proyek demo: ${projectCountError.message}`,
      );
    }

    let seeded = false;
    if (!count || count === 0) {
      await seedDemoAccountData(demoUserId);
      seeded = true;
    }

    // Sign in lewat server client agar cookie sesi Supabase langsung aktif.
    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      console.error(
        "POST /api/demo/login: signInWithPassword gagal:",
        signInError.message,
      );
      return NextResponse.json(
        { error: "Gagal masuk dengan akun demo. Coba beberapa saat lagi." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      redirectTo: "/dashboard",
      seeded,
    });
  } catch (error) {
    console.error("POST /api/demo/login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat masuk dengan akun demo." },
      { status: 500 },
    );
  }
}
