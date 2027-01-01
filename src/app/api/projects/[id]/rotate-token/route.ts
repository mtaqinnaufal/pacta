import { NextResponse } from "next/server";

import { logAuditEvent } from "@/lib/audit";
import { generatePortalToken } from "@/lib/crypto";
import { uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const;

export async function POST(_request: Request, context: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Anda harus masuk terlebih dahulu." },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const { id } = await context.params;
    const idValidation = uuidSchema.safeParse(id);
    if (!idValidation.success) {
      return NextResponse.json(
        { error: "Format ID proyek tidak valid." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const projectId = idValidation.data;
    const { data: existingProject, error: fetchError } = await supabase
      .from("projects")
      .select("id, name")
      .eq("id", projectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Gagal memeriksa proyek: ${fetchError.message}`);
    }

    if (!existingProject) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const newPortalToken = generatePortalToken();
    const rotatedAt = new Date().toISOString();

    const { data: updatedProject, error: updateError } = await supabase
      .from("projects")
      .update({
        portal_access_token: newPortalToken,
        updated_at: rotatedAt,
      })
      .eq("id", projectId)
      .eq("user_id", user.id)
      .select("id, portal_access_token, updated_at")
      .maybeSingle();

    if (updateError) {
      throw new Error(
        `Gagal memperbarui token halaman klien: ${updateError.message}`,
      );
    }

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    await logAuditEvent({
      userId: user.id,
      projectId: updatedProject.id,
      actorType: "HUMAN_USER",
      actionCode: "PORTAL_TOKEN_ROTATED",
      summary: `Tautan halaman klien untuk proyek "${existingProject.name}" diganti. Tautan lama tidak berlaku lagi.`,
      metadata: {
        project_id: updatedProject.id,
        project_name: existingProject.name,
        rotated_at: updatedProject.updated_at,
      },
      supabase,
    });

    return NextResponse.json(
      {
        project: {
          id: updatedProject.id,
          portal_access_token: updatedProject.portal_access_token,
          updated_at: updatedProject.updated_at,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error(
      "POST /api/projects/[id]/rotate-token error:",
      error instanceof Error ? error.message : "unknown error",
    );
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengganti tautan halaman klien." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
