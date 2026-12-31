import { NextResponse } from "next/server";

import {
  getPortalDataByToken,
  getPortalResponseHeaders,
} from "@/lib/portal/data";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { token } = await context.params;
    const data = await getPortalDataByToken(token);

    if (!data) {
      return NextResponse.json(
        { error: "Tautan portal tidak ditemukan atau tidak valid." },
        { status: 404, headers: getPortalResponseHeaders() },
      );
    }

    return NextResponse.json(data, {
      status: 200,
      headers: getPortalResponseHeaders(),
    });
  } catch (error) {
    console.error("GET /api/portal/[token] error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data portal klien." },
      { status: 500, headers: getPortalResponseHeaders() },
    );
  }
}
