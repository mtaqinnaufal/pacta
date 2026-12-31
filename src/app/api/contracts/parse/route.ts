import { NextResponse } from "next/server";

import {
  ContractParseError,
  extractContractClauses,
} from "@/lib/ai/contract-parser";
import {
  buildContractStoragePath,
  extractTextFromPdfBuffer,
  MIN_EXTRACTED_TEXT_LENGTH,
  PdfExtractionError,
  validatePdfFileMeta,
} from "@/lib/pdf/extract-text";
import { rawTextParseSchema, uuidSchema } from "@/lib/schemas/contract";
import { createClient } from "@/lib/supabase/server";

// Next.js 16 dengan cacheComponents: true menggunakan Node.js runtime secara default
// dan melarang ekspor route segment config `runtime = "nodejs"`.
const CONTRACTS_BUCKET = "contracts";

interface CleanupStorageInput {
  supabase: Awaited<ReturnType<typeof createClient>>;
  storagePath: string | null;
}

async function cleanupUploadedPdf({ supabase, storagePath }: CleanupStorageInput) {
  if (!storagePath) {
    return;
  }
  const { error } = await supabase.storage
    .from(CONTRACTS_BUCKET)
    .remove([storagePath]);
  if (error) {
    console.error("Gagal membersihkan PDF sementara di Storage:", error.message);
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  let uploadedStoragePath: string | null = null;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Anda harus masuk terlebih dahulu." },
        { status: 401 },
      );
    }

    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

    let projectId = "";
    let rawText = "";
    let pdfFile: File | null = null;
    let pdfBuffer: Uint8Array | null = null;

    if (contentType.includes("multipart/form-data")) {
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        return NextResponse.json(
          { error: "Format form-data tidak valid." },
          { status: 400 },
        );
      }

      const rawProjectId = formData.get("project_id");
      if (typeof rawProjectId !== "string") {
        return NextResponse.json(
          { error: "Field project_id wajib diisi." },
          { status: 400 },
        );
      }

      const parsedProjectId = uuidSchema.safeParse(rawProjectId.trim());
      if (!parsedProjectId.success) {
        return NextResponse.json(
          { error: "Format project_id tidak valid." },
          { status: 400 },
        );
      }
      projectId = parsedProjectId.data;

      const fileField = formData.get("file");
      const rawTextField = formData.get("raw_text");

      if (fileField instanceof File && fileField.size > 0) {
        pdfFile = fileField;
      } else if (fileField instanceof File && fileField.name) {
        // File dipilih tapi kosong (0 byte).
        pdfFile = fileField;
      } else if (typeof rawTextField === "string") {
        rawText = rawTextField.trim();
      } else {
        return NextResponse.json(
          {
            error:
              "Unggah berkas PDF kontrak atau isi teks kontrak (raw_text).",
          },
          { status: 400 },
        );
      }
    } else if (contentType.includes("application/json")) {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          { error: "Format permintaan JSON tidak valid." },
          { status: 400 },
        );
      }

      const parsedBody = rawTextParseSchema.safeParse(body);
      if (!parsedBody.success) {
        return NextResponse.json(
          {
            error:
              parsedBody.error.issues[0]?.message ??
              "Payload permintaan tidak valid.",
          },
          { status: 400 },
        );
      }

      projectId = parsedBody.data.project_id;
      rawText = parsedBody.data.raw_text.trim();
    } else {
      return NextResponse.json(
        {
          error:
            "Content-Type tidak didukung. Gunakan multipart/form-data atau application/json.",
        },
        { status: 400 },
      );
    }

    // Verifikasi kepemilikan proyek terlebih dahulu sebelum membaca/mengunggah PDF.
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (projectError) {
      throw new Error(`Gagal memverifikasi proyek: ${projectError.message}`);
    }

    if (!project) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    if (pdfFile) {
      // Validasi metadata sebelum memuat seluruh byte file ke memori.
      validatePdfFileMeta({
        name: pdfFile.name,
        type: pdfFile.type,
        size: pdfFile.size,
      });

      const arrayBuffer = await pdfFile.arrayBuffer();
      pdfBuffer = new Uint8Array(arrayBuffer);

      // Ekstrak teks dulu sebelum unggah ke Storage agar PDF pindaian/rusak
      // tidak meninggalkan objek yatim di bucket.
      const extracted = await extractTextFromPdfBuffer(
        {
          name: pdfFile.name,
          type: pdfFile.type,
          size: pdfFile.size,
        },
        pdfBuffer,
      );
      rawText = extracted.text;

      const storagePath = buildContractStoragePath(
        user.id,
        projectId,
        pdfFile.name,
      );
      const { error: uploadError } = await supabase.storage
        .from(CONTRACTS_BUCKET)
        .upload(storagePath, Buffer.from(pdfBuffer), {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          `Gagal mengunggah PDF kontrak ke Storage: ${uploadError.message}`,
        );
      }

      uploadedStoragePath = storagePath;
    } else if (rawText.length < MIN_EXTRACTED_TEXT_LENGTH) {
      return NextResponse.json(
        {
          error: `Teks kontrak terlalu pendek (${rawText.length} karakter). Minimal ${MIN_EXTRACTED_TEXT_LENGTH} karakter agar klausul dapat dianalisis.`,
          code: "TEXT_TOO_SHORT",
        },
        { status: 422 },
      );
    }

    const parsed = await extractContractClauses(rawText);

    const { data: contractDoc, error: insertError } = await supabase
      .from("contract_documents")
      .insert({
        project_id: projectId,
        user_id: user.id,
        storage_path: uploadedStoragePath,
        raw_text: rawText,
        revision_limit: parsed.revision_limit,
        revisions_used: 0,
        overtime_hourly_rate_idr: parsed.overtime_hourly_rate_idr,
        payment_terms_json: parsed.payment_terms,
        status: "DRAFT",
        locked_at: null,
      })
      .select("id")
      .single();

    if (insertError || !contractDoc) {
      throw new Error(
        `Gagal menyimpan draft kontrak: ${insertError?.message ?? "data kosong"}`,
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("users_profiles")
      .select("default_hourly_rate_idr")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error(
        "Gagal membaca default_hourly_rate_idr profil:",
        profileError.message,
      );
    }

    const hourlyRateMissing = parsed.overtime_hourly_rate_idr === null;
    const revisionLimitMissing = parsed.revision_limit === null;
    const suggestedHourlyRateIdr = hourlyRateMissing
      ? ((profile as { default_hourly_rate_idr?: number } | null)
          ?.default_hourly_rate_idr ?? null)
      : null;

    return NextResponse.json({
      contract_id: (contractDoc as { id: string }).id,
      storage_path: uploadedStoragePath,
      raw_text: rawText,
      parsed,
      hourly_rate_missing: hourlyRateMissing,
      suggested_hourly_rate_idr: suggestedHourlyRateIdr,
      revision_limit_missing: revisionLimitMissing,
    });
  } catch (error) {
    await cleanupUploadedPdf({ supabase, storagePath: uploadedStoragePath });

    if (error instanceof PdfExtractionError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status: error.status },
      );
    }

    if (error instanceof ContractParseError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          retryable: error.retryable,
        },
        { status: error.status },
      );
    }

    console.error("POST /api/contracts/parse error:", error);
    return NextResponse.json(
      {
        error: "Terjadi kesalahan saat menganalisis kontrak. Silakan coba lagi.",
        retryable: true,
      },
      { status: 500 },
    );
  }
}
