import { NextResponse } from "next/server";
import { z } from "zod";

import { logAuditEvent } from "@/lib/audit";
import {
  getPortalResponseHeaders,
  resolvePortalProjectByToken,
} from "@/lib/portal/data";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ClientRequestStatus } from "@/types/database";

const ChangeRequestSchema = z.object({
  message: z
    .string({ error: "Pesan permintaan perubahan wajib diisi." })
    .trim()
    .min(10, "Pesan permintaan perubahan minimal 10 karakter.")
    .max(5000, "Pesan permintaan perubahan maksimal 5.000 karakter."),
});

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { token } = await context.params;
    const project = await resolvePortalProjectByToken(token);

    if (!project) {
      return NextResponse.json(
        { error: "Tautan portal tidak ditemukan atau tidak valid." },
        { status: 404, headers: getPortalResponseHeaders() },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan JSON tidak valid." },
        { status: 400, headers: getPortalResponseHeaders() },
      );
    }

    const parsed = ChangeRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Permintaan perubahan tidak valid.",
        },
        { status: 400, headers: getPortalResponseHeaders() },
      );
    }

    const admin = createAdminClient();
    const { data: createdRow, error: insertError } = await admin
      .from("client_requests")
      .insert({
        project_id: project.id,
        user_id: project.user_id,
        source: "CLIENT_PORTAL",
        raw_message: parsed.data.message,
        status: "NEW",
      })
      .select("id, status, created_at")
      .single();

    if (insertError || !createdRow) {
      throw new Error(
        `Gagal menyimpan permintaan perubahan klien: ${insertError?.message ?? "unknown"}`,
      );
    }

    const saved = createdRow as {
      id: string;
      status: ClientRequestStatus;
      created_at: string;
    };

    await logAuditEvent({
      userId: project.user_id,
      projectId: project.id,
      actorType: "CLIENT_PORTAL",
      actionCode: "CLIENT_CHANGE_REQUEST_SUBMITTED",
      summary: `Klien (${project.client_name}) mengajukan permintaan perubahan baru melalui Client Portal (${parsed.data.message.length} karakter).`,
      metadata: {
        client_request_id: saved.id,
        source: "CLIENT_PORTAL",
        message_length: parsed.data.message.length,
        status: saved.status,
      },
      supabase: admin,
    });

    return NextResponse.json(
      {
        ok: true,
        request: {
          id: saved.id,
          status: saved.status,
          created_at: saved.created_at,
        },
      },
      { status: 201, headers: getPortalResponseHeaders() },
    );
  } catch (error) {
    console.error("POST /api/portal/[token]/change-request error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengirim permintaan perubahan." },
      { status: 500, headers: getPortalResponseHeaders() },
    );
  }
}
