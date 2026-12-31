import "server-only";

import path from "node:path";

import { extractText } from "unpdf";

export const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_EXTRACTED_TEXT_LENGTH = 50;

const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export type PdfExtractionErrorCode =
  | "INVALID_FILE_TYPE"
  | "FILE_TOO_LARGE"
  | "SCANNED_PDF_DETECTED";

export class PdfExtractionError extends Error {
  readonly code: PdfExtractionErrorCode;
  readonly status: number;

  constructor(code: PdfExtractionErrorCode, message: string, status: number) {
    super(message);
    this.name = "PdfExtractionError";
    this.code = code;
    this.status = status;
  }
}

export interface PdfFileMeta {
  name: string;
  type: string;
  size: number;
}

export interface ExtractedPdfResult {
  text: string;
  totalPages: number;
}

/**
 * Membersihkan nama berkas agar aman dipakai pada path Supabase Storage.
 * Menghilangkan traversal path, karakter spesial, dan ekstensi ganda.
 */
export function sanitizePdfFilename(filename: string): string {
  const base = path.basename(filename || "kontrak.pdf");
  const withoutExt = base.replace(/\.pdf$/i, "");
  const cleaned = withoutExt
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 80);

  return cleaned || "kontrak";
}

export function buildContractStoragePath(
  userId: string,
  projectId: string,
  originalFilename: string,
  timestamp: number = Date.now(),
): string {
  const safeName = sanitizePdfFilename(originalFilename);
  return `${userId}/${projectId}/${timestamp}-${safeName}.pdf`;
}

export function hasPdfMagicBytes(buffer: Uint8Array): boolean {
  if (buffer.byteLength < PDF_MAGIC_BYTES.length) {
    return false;
  }
  return PDF_MAGIC_BYTES.every((byte, idx) => buffer[idx] === byte);
}

/**
 * Validasi awal metadata file sebelum membaca seluruh byte ke memori.
 */
export function validatePdfFileMeta(file: PdfFileMeta): void {
  const mime = (file.type ?? "").trim().toLowerCase();
  const name = (file.name ?? "").trim().toLowerCase();

  if (mime !== "application/pdf" || !name.endsWith(".pdf")) {
    throw new PdfExtractionError(
      "INVALID_FILE_TYPE",
      "Format berkas tidak valid. Unggah berkas dokumen PDF (.pdf) dengan tipe MIME application/pdf.",
      400,
    );
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    throw new PdfExtractionError(
      "FILE_TOO_LARGE",
      "Ukuran berkas PDF melebihi batas maksimal 5 MB. Kompres berkas atau gunakan tab Tempel Teks Kontrak.",
      413,
    );
  }

  if (file.size <= 0) {
    throw new PdfExtractionError(
      "INVALID_FILE_TYPE",
      "Berkas PDF kosong. Pastikan Anda memilih dokumen kontrak yang valid.",
      400,
    );
  }
}

/**
 * Validasi lengkap termasuk header magic bytes %PDF-.
 */
export function validatePdfBuffer(file: PdfFileMeta, buffer: Uint8Array): void {
  validatePdfFileMeta(file);

  if (buffer.byteLength > MAX_PDF_SIZE_BYTES) {
    throw new PdfExtractionError(
      "FILE_TOO_LARGE",
      "Ukuran berkas PDF melebihi batas maksimal 5 MB. Kompres berkas atau gunakan tab Tempel Teks Kontrak.",
      413,
    );
  }

  if (!hasPdfMagicBytes(buffer)) {
    throw new PdfExtractionError(
      "INVALID_FILE_TYPE",
      "Isi berkas bukan dokumen PDF yang valid (header %PDF- tidak ditemukan). Gunakan berkas PDF asli atau tab Tempel Teks Kontrak.",
      400,
    );
  }
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Memvalidasi file PDF dan mengekstrak teks menggunakan unpdf (Node.js runtime).
 * Melempar PdfExtractionError dengan kode SCANNED_PDF_DETECTED bila teks < 50 karakter.
 */
export async function extractTextFromPdfBuffer(
  file: PdfFileMeta,
  buffer: Uint8Array,
): Promise<ExtractedPdfResult> {
  validatePdfBuffer(file, buffer);

  let rawText = "";
  let totalPages = 0;

  try {
    // Salin buffer karena pdf.js dapat men-detach ArrayBuffer saat memproses.
    const result = await extractText(buffer.slice(), { mergePages: true });
    rawText = result.text;
    totalPages = result.totalPages;
  } catch (error) {
    console.error("extractTextFromPdfBuffer error:", error);
    throw new PdfExtractionError(
      "INVALID_FILE_TYPE",
      "Berkas PDF rusak, terenkripsi, atau tidak dapat dibaca. Unggah PDF lain atau gunakan tab Tempel Teks Kontrak.",
      400,
    );
  }

  const text = normalizeExtractedText(rawText);

  if (text.length < MIN_EXTRACTED_TEXT_LENGTH) {
    throw new PdfExtractionError(
      "SCANNED_PDF_DETECTED",
      `PDF tidak memiliki teks yang dapat dibaca (hanya ${text.length} karakter ditemukan; minimal ${MIN_EXTRACTED_TEXT_LENGTH} karakter). Berkas ini kemungkinan hasil pindaian gambar atau kosong. Silakan gunakan tab Tempel Teks Kontrak.`,
      422,
    );
  }

  return { text, totalPages };
}
