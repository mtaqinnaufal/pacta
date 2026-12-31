import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import {
  GENERATED_PDFS_BUCKET,
  generateAndStoreChangeOrderPdf,
  generateAndStoreInvoicePdf,
  isValidPdfBuffer,
  sanitizePdfDocNumber,
} from "@/lib/pdf/generate-and-store";
import { uuidSchema } from "@/lib/schemas/contract";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Next.js 16 dengan cacheComponents: true menggunakan Node.js runtime secara default
// dan melarang ekspor route segment config `runtime = "nodejs"`.

const DocumentTypeSchema = z.enum(["change-order", "invoice"]);

type DocumentType = z.infer<typeof DocumentTypeSchema>;

type DocumentRecordMeta = {
  id: string;
  user_id: string;
  project_id: string;
  doc_number: string;
  pdf_storage_path: string | null;
};

type RouteContext = {
  params: Promise<{ type: string; id: string }>;
};

function matchesTokenConstantTime(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

async function fetchDocumentMeta(
  admin: ReturnType<typeof createAdminClient>,
  type: DocumentType,
  id: string,
): Promise<DocumentRecordMeta | null> {
  if (type === "change-order") {
    const { data, error } = await admin
      .from("change_orders")
      .select("id, user_id, project_id, co_number, pdf_storage_path")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new Error(`Gagal membaca metadata change_orders: ${error.message}`);
    }
    if (!data) {
      return null;
    }

    const row = data as {
      id: string;
      user_id: string;
      project_id: string;
      co_number: string;
      pdf_storage_path: string | null;
    };

    return {
      id: row.id,
      user_id: row.user_id,
      project_id: row.project_id,
      doc_number: row.co_number,
      pdf_storage_path: row.pdf_storage_path,
    };
  }

  const { data, error } = await admin
    .from("invoices")
    .select("id, user_id, project_id, invoice_number, pdf_storage_path")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal membaca metadata invoices: ${error.message}`);
  }
  if (!data) {
    return null;
  }

  const row = data as {
    id: string;
    user_id: string;
    project_id: string;
    invoice_number: string;
    pdf_storage_path: string | null;
  };

  return {
    id: row.id,
    user_id: row.user_id,
    project_id: row.project_id,
    doc_number: row.invoice_number,
    pdf_storage_path: row.pdf_storage_path,
  };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { type: rawType, id: rawId } = await context.params;

    const parsedType = DocumentTypeSchema.safeParse(rawType);
    if (!parsedType.success) {
      return NextResponse.json(
        {
          error:
            "Tipe dokumen tidak valid. Gunakan 'change-order' atau 'invoice'.",
        },
        { status: 400 },
      );
    }

    const parsedId = uuidSchema.safeParse(rawId);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Format ID dokumen tidak valid." },
        { status: 400 },
      );
    }

    const url = new URL(request.url);
    const token = url.searchParams.get("token")?.trim() ?? "";
    const shouldDownload = url.searchParams.get("download") === "1";
    const shouldRegenerate = url.searchParams.get("regenerate") === "1";

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user && !token) {
      return NextResponse.json(
        { error: "Autentikasi atau token akses portal wajib disertakan." },
        { status: 401 },
      );
    }

    const admin = createAdminClient();
    const doc = await fetchDocumentMeta(admin, parsedType.data, parsedId.data);

    if (!doc) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan." },
        { status: 404 },
      );
    }

    const isOwner = Boolean(user && doc.user_id === user.id);
    let authorizedByToken = false;

    if (!isOwner && token) {
      const { data: projectData, error: projectError } = await admin
        .from("projects")
        .select("portal_access_token")
        .eq("id", doc.project_id)
        .maybeSingle();

      if (projectError) {
        throw new Error(
          `Gagal memverifikasi token portal proyek: ${projectError.message}`,
        );
      }

      const expectedToken = (
        projectData as { portal_access_token?: string } | null
      )?.portal_access_token;

      if (expectedToken && matchesTokenConstantTime(token, expectedToken)) {
        authorizedByToken = true;
      }
    }

    if (!isOwner && !authorizedByToken) {
      return NextResponse.json(
        {
          error: token
            ? "Dokumen tidak ditemukan atau tautan akses tidak valid."
            : "Anda tidak memiliki izin untuk mengakses dokumen ini.",
        },
        { status: token ? 404 : 403 },
      );
    }

    let pdfBuffer: Buffer | null = null;

    if (!shouldRegenerate && doc.pdf_storage_path) {
      const { data: downloadedBlob, error: downloadError } = await admin.storage
        .from(GENERATED_PDFS_BUCKET)
        .download(doc.pdf_storage_path);

      if (!downloadError && downloadedBlob) {
        const candidate = Buffer.from(await downloadedBlob.arrayBuffer());
        if (isValidPdfBuffer(candidate)) {
          pdfBuffer = candidate;
        }
      }
    }

    if (!pdfBuffer) {
      if (parsedType.data === "change-order") {
        const generated = await generateAndStoreChangeOrderPdf(doc.id, {
          supabase: admin,
        });
        pdfBuffer = generated.buffer;
      } else {
        const generated = await generateAndStoreInvoicePdf(doc.id, {
          supabase: admin,
        });
        pdfBuffer = generated.buffer;
      }
    }

    const safeFilename = `${sanitizePdfDocNumber(doc.doc_number)}.pdf`;
    const disposition = shouldDownload ? "attachment" : "inline";

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${safeFilename}"`,
        "Content-Length": String(pdfBuffer.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/documents/[type]/[id]/pdf error:", error);
    return NextResponse.json(
      { error: "Gagal menghasilkan atau mengambil dokumen PDF." },
      { status: 500 },
    );
  }
}
