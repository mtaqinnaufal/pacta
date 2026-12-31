import { NextResponse } from "next/server";
import { z } from "zod";

import {
  DEFAULT_OVERDUE_GOAL,
  runOverdueRecoveryAgent,
} from "@/lib/ai/overdue-recovery-agent";
import { createClient } from "@/lib/supabase/server";

const OverdueRequestSchema = z.object({
  goal: z
    .string()
    .trim()
    .min(1, "Tujuan agen tidak boleh kosong.")
    .max(500, "Tujuan agen maksimal 500 karakter.")
    .optional(),
});

export async function POST(request: Request) {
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

    let rawBody: unknown = {};
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        return NextResponse.json(
          { error: "Format permintaan JSON tidak valid." },
          { status: 400 },
        );
      }
    }

    const parsed = OverdueRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Parameter permintaan agen overdue tidak valid.",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        { status: 400 },
      );
    }

    const result = await runOverdueRecoveryAgent({
      userId: user.id,
      supabase,
      goal: parsed.data.goal ?? DEFAULT_OVERDUE_GOAL,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("POST /api/agent/overdue error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menjalankan agen pemulihan arus kas." },
      { status: 500 },
    );
  }
}
