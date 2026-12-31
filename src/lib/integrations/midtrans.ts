import "server-only";

export interface MidtransItemDetail {
  id: string;
  price: number;
  quantity: number;
  name: string;
}

export interface CreateMidtransSnapInput {
  orderId?: string;
  invoiceNumber: string;
  grossAmountIdr: number;
  title?: string;
  itemDetails?: MidtransItemDetail[];
  discountIdr?: number;
  customerName?: string | null;
  customerEmail?: string | null;
  finishRedirectUrl?: string | null;
}

export interface MidtransSnapResult {
  order_id: string;
  token: string;
  redirect_url: string;
}

const MAX_ORDER_ID_LENGTH = 50;
const MAX_ITEM_NAME_LENGTH = 50;
const MAX_ITEM_ID_LENGTH = 50;
const MIDTRANS_TIMEOUT_MS = 15_000;

function sanitizeOrderToken(value: string): string {
  const cleaned = value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  return cleaned || "INV";
}

function sanitizeMidtransText(value: string, maxLength: number, fallback: string): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const safe = cleaned || fallback;
  return safe.length > maxLength ? `${safe.slice(0, maxLength - 1).trim()}…` : safe;
}

export function buildMidtransOrderId(invoiceNumber: string, suffix?: string): string {
  const shortSuffix =
    suffix && suffix.trim()
      ? sanitizeOrderToken(suffix).slice(0, 8)
      : Date.now().toString(36).slice(-6).toUpperCase();
  const reservedLength = "PACTA-".length + 1 + shortSuffix.length;
  const maxInvoiceLength = Math.max(4, MAX_ORDER_ID_LENGTH - reservedLength);
  const safeInvoice = sanitizeOrderToken(invoiceNumber).slice(0, maxInvoiceLength);
  return `PACTA-${safeInvoice}-${shortSuffix}`.slice(0, MAX_ORDER_ID_LENGTH);
}

function getMidtransSnapEndpoint(): string {
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
  return isProduction
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";
}

function buildNormalizedItemDetails(
  input: CreateMidtransSnapInput,
  grossAmount: number,
  safeOrderId: string,
): MidtransItemDetail[] {
  const fallbackItem: MidtransItemDetail = {
    id: sanitizeOrderToken(input.invoiceNumber).slice(0, MAX_ITEM_ID_LENGTH),
    price: grossAmount,
    quantity: 1,
    name: sanitizeMidtransText(
      input.title || `Pembayaran ${input.invoiceNumber}`,
      MAX_ITEM_NAME_LENGTH,
      "Tagihan Proyek Pacta",
    ),
  };

  if (!Array.isArray(input.itemDetails) || input.itemDetails.length === 0) {
    return [fallbackItem];
  }

  const normalized: MidtransItemDetail[] = [];
  for (let i = 0; i < input.itemDetails.length; i += 1) {
    const raw = input.itemDetails[i];
    if (!raw) continue;
    const price = Math.round(raw.price);
    const quantity = Math.max(1, Math.round(raw.quantity));
    if (!Number.isFinite(price) || price === 0 || !Number.isFinite(quantity)) {
      continue;
    }
    normalized.push({
      id: sanitizeOrderToken(raw.id || `ITEM-${i + 1}`).slice(0, MAX_ITEM_ID_LENGTH),
      price,
      quantity,
      name: sanitizeMidtransText(raw.name, MAX_ITEM_NAME_LENGTH, `Item ${i + 1}`),
    });
  }

  const discount = Math.max(0, Math.round(input.discountIdr ?? 0));
  if (discount > 0) {
    normalized.push({
      id: "DISCOUNT",
      price: -discount,
      quantity: 1,
      name: "Diskon Disepakati",
    });
  }

  if (normalized.length === 0) {
    return [fallbackItem];
  }

  const sum = normalized.reduce((acc, item) => acc + item.price * item.quantity, 0);
  if (sum !== grossAmount) {
    const delta = grossAmount - sum;
    // Pastikan setiap penyesuaian kecil (akibat pembulatan jam/tarif) tetap cocok
    // dengan gross_amount; jika selisih terlalu besar, gunakan ringkasan tunggal.
    if (Math.abs(delta) <= Math.max(1000, Math.round(grossAmount * 0.05))) {
      normalized.push({
        id: sanitizeOrderToken(`ADJ-${safeOrderId}`).slice(0, MAX_ITEM_ID_LENGTH),
        price: delta,
        quantity: 1,
        name: delta > 0 ? "Penyesuaian Pembulatan" : "Potongan Pembulatan",
      });
    } else {
      return [fallbackItem];
    }
  }

  const finalSum = normalized.reduce((acc, item) => acc + item.price * item.quantity, 0);
  if (finalSum !== grossAmount) {
    return [fallbackItem];
  }

  return normalized;
}

/**
 * Membuat transaksi Midtrans Snap (Sandbox secara default) dan mengembalikan
 * `{ order_id, token, redirect_url }`.
 */
export async function createMidtransSnapTransaction(
  input: CreateMidtransSnapInput,
): Promise<MidtransSnapResult> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di server. Atur environment variable MIDTRANS_SERVER_KEY terlebih dahulu.",
    );
  }

  const grossAmount = Math.round(input.grossAmountIdr);
  if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
    throw new Error(
      `Nominal transaksi Midtrans tidak valid (gross_amount harus integer IDR > 0, diterima: ${String(input.grossAmountIdr)}).`,
    );
  }

  const orderId = input.orderId
    ? input.orderId.trim().slice(0, MAX_ORDER_ID_LENGTH)
    : buildMidtransOrderId(input.invoiceNumber);

  const itemDetails = buildNormalizedItemDetails(input, grossAmount, orderId);

  const customerFirstName = sanitizeMidtransText(
    input.customerName || "Klien Pacta",
    60,
    "Klien Pacta",
  );
  const customerEmail = input.customerEmail?.trim() || undefined;

  const payload: Record<string, unknown> = {
    transaction_details: {
      order_id: orderId,
      gross_amount: grossAmount,
    },
    item_details: itemDetails,
    customer_details: {
      first_name: customerFirstName,
      ...(customerEmail ? { email: customerEmail } : {}),
    },
  };

  if (input.finishRedirectUrl && /^https?:\/\//i.test(input.finishRedirectUrl)) {
    payload.callbacks = {
      finish: input.finishRedirectUrl,
    };
  }

  const authHeader = `Basic ${Buffer.from(`${serverKey}:`, "utf8").toString("base64")}`;
  const endpoint = getMidtransSnapEndpoint();

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(MIDTRANS_TIMEOUT_MS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Gagal menghubungi API Midtrans Snap (${endpoint}): ${message}`);
  }

  const rawText = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok) {
    const errorMessages = Array.isArray(parsed.error_messages)
      ? parsed.error_messages.map(String).join("; ")
      : typeof parsed.message === "string"
        ? parsed.message
        : rawText.slice(0, 300) || response.statusText;
    throw new Error(
      `Midtrans Snap API mengembalikan HTTP ${response.status}: ${errorMessages}`,
    );
  }

  const token = typeof parsed.token === "string" ? parsed.token.trim() : "";
  const redirectUrl =
    typeof parsed.redirect_url === "string" ? parsed.redirect_url.trim() : "";

  if (!token || !redirectUrl) {
    throw new Error(
      "Respons Midtrans Snap API tidak lengkap (token atau redirect_url kosong).",
    );
  }

  return {
    order_id: orderId,
    token,
    redirect_url: redirectUrl,
  };
}
