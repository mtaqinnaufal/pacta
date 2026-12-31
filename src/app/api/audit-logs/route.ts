import { NextResponse } from "next/server";
import { z } from "zod";

import { AUDIT_ACTOR_TYPES, getAuditLogsData } from "@/lib/audit-log/data";
import { createClient } from "@/lib/supabase/server";

const AuditLogsQuerySchema = z.object({
  projectId: z.string().uuid("Parameter projectId harus berupa UUID valid.").optional(),
  actorType: z.enum(AUDIT_ACTOR_TYPES).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1, "Limit minimal 1.")
    .max(200, "Limit maksimal 200.")
    .optional(),
});

export async function GET(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const rawProjectId = searchParams.get("projectId")?.trim() || undefined;
    const rawActorType = searchParams.get("actorType")?.trim() || undefined;
    const rawLimit = searchParams.get("limit")?.trim() || undefined;

    const parsed = AuditLogsQuerySchema.safeParse({
      projectId: rawProjectId && rawProjectId !== "ALL" ? rawProjectId : undefined,
      actorType: rawActorType && rawActorType !== "ALL" ? rawActorType : undefined,
      limit: rawLimit,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Parameter filter audit log tidak valid.",
        },
        { status: 400 },
      );
    }

    const result = await getAuditLogsData(user.id, supabase, {
      projectId: parsed.data.projectId ?? null,
      actorType: parsed.data.actorType ?? null,
      limit: parsed.data.limit ?? 100,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("GET /api/audit-logs error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat catatan audit." },
      { status: 500 },
    );
  }
}
