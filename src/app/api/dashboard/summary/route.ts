import { NextResponse } from "next/server";

import { getDashboardSummary } from "@/lib/dashboard/data";
import { createClient } from "@/lib/supabase/server";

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

    const summary = await getDashboardSummary(user.id, supabase);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    console.error("GET /api/dashboard/summary error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat ringkasan dashboard." },
      { status: 500 },
    );
  }
}
