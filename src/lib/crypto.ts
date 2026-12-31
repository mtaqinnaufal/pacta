import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Menghasilkan token akses Client Portal 32-byte hex (256-bit entropy).
 */
export function generatePortalToken(): string {
  return randomBytes(32).toString("hex");
}

export interface MidtransSignaturePayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
}

/**
 * Verifikasi signature webhook Midtrans.
 *
 * Sejak 28 Oktober 2026 Midtrans memakai Signature Secret Key terpisah dari
 * Server Key, dengan formula:
 * SHA512(order_id + status_code + gross_amount + MIDTRANS_SIGNATURE_KEY).
 *
 * Env dibaca saat fungsi dipanggil (bukan saat modul diimpor) agar build
 * tetap berhasil ketika environment variables belum diisi.
 */
export function verifyMidtransSignature(
  payload: MidtransSignaturePayload,
): boolean {
  const signatureSecretKey = process.env.MIDTRANS_SIGNATURE_KEY;
  if (!signatureSecretKey) {
    return false;
  }

  const raw = `${payload.order_id}${payload.status_code}${payload.gross_amount}${signatureSecretKey}`;
  const expected = createHash("sha512").update(raw).digest("hex");
  const provided = (payload.signature_key ?? "").toLowerCase();

  if (provided.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(provided, "utf8"),
    Buffer.from(expected, "utf8"),
  );
}
