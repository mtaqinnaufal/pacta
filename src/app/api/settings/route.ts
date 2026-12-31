import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const PROFILE_COLUMNS =
  "id, full_name, business_name, email, default_hourly_rate_idr, bank_info_json, is_demo_account, created_at";

const bankInfoSchema = z
  .object({
    bank_name: z
      .string()
      .trim()
      .max(100, "Nama bank maksimal 100 karakter.")
      .default(""),
    account_number: z
      .string()
      .trim()
      .max(50, "Nomor rekening maksimal 50 karakter.")
      .regex(
        /^[0-9\s-]*$/,
        "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung.",
      )
      .default(""),
    account_holder: z
      .string()
      .trim()
      .max(150, "Nama pemilik rekening maksimal 150 karakter.")
      .default(""),
  })
  .strict();

const settingsPatchSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .max(120, "Nama lengkap maksimal 120 karakter."),
    business_name: z
      .string()
      .trim()
      .max(120, "Nama bisnis maksimal 120 karakter."),
    default_hourly_rate_idr: z
      .number()
      .int("Tarif per jam harus berupa bilangan bulat.")
      .min(0, "Tarif per jam tidak boleh negatif.")
      .max(1_000_000_000, "Tarif per jam terlalu besar."),
    bank_info_json: bankInfoSchema,
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Minimal satu field harus diisi.",
  });

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Anda harus masuk terlebih dahulu." },
        { status: 401 },
      );
    }

    const { data: profile, error } = await supabase
      .from("users_profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      throw new Error(`Gagal memuat pengaturan: ${error.message}`);
    }

    if (!profile) {
      return NextResponse.json(
        { error: "Profil pengguna tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat pengaturan." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Anda harus masuk terlebih dahulu." },
        { status: 401 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid." },
        { status: 400 },
      );
    }

    const parsed = settingsPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pengaturan tidak valid.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const { data: profile, error } = await supabase
      .from("users_profiles")
      .update(parsed.data)
      .eq("id", user.id)
      .select(PROFILE_COLUMNS)
      .single();

    if (error) {
      throw new Error(`Gagal menyimpan pengaturan: ${error.message}`);
    }

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan pengaturan. Coba lagi." },
      { status: 500 },
    );
  }
}
