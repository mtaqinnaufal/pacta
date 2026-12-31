import "server-only";

import { Resend } from "resend";

import { formatDateWIB, formatRupiah } from "@/lib/format";
import type { ApprovalActionType } from "@/types/database";

export interface SendClientActionEmailInput {
  actionType: ApprovalActionType;
  recipientEmail: string | null;
  clientName: string;
  projectName: string;
  subject: string;
  body: string;
  amountIdr: number;
  invoiceId: string;
  invoiceNumber: string;
  changeOrderId?: string | null;
  coNumber?: string | null;
  dueDate?: string | null;
  newDeadlineDate?: string | null;
  portalAccessToken: string;
  midtransPaymentUrl?: string | null;
  reminderCountAfterSend?: number | null;
  freelancerBusinessName?: string | null;
}

export interface SendClientActionEmailResult {
  id: string;
  from: string;
  to: string;
  originalRecipient: string | null;
  redirectedByOverride: boolean;
  subject: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatSafeDateId(ymd: string | null | undefined): string | null {
  if (!ymd) return null;
  try {
    const normalized = ymd.includes("T") ? ymd : `${ymd}T00:00:00+07:00`;
    return formatDateWIB(normalized);
  } catch {
    return ymd;
  }
}

function getAppBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function formatMessageBodyHtml(body: string): string {
  const paragraphs = body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    return "";
  }

  return paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px;color:#1e293b;font-size:14px;line-height:1.65;">${escapeHtml(paragraph).replace(/\n/g, "<br/>")}</p>`,
    )
    .join("");
}

function mapResendErrorMessage(error: {
  message?: string;
  statusCode?: number | null;
  name?: string;
}): string {
  const rawMessage = error.message?.trim() || "Kesalahan tidak diketahui dari Resend.";
  const statusCode = error.statusCode ?? null;
  const lower = rawMessage.toLowerCase();

  if (
    statusCode === 403 ||
    lower.includes("testing emails") ||
    lower.includes("verify a domain") ||
    lower.includes("own email address")
  ) {
    return `Resend menolak pengiriman (HTTP ${statusCode ?? 403}): ${rawMessage}. Saat memakai pengirim sandbox onboarding@resend.dev, email hanya dapat dikirim ke alamat email pemilik akun Resend. Solusi: atur DEMO_EMAIL_OVERRIDE di environment server ke email akun Resend Anda, atau verifikasi domain kustom pada RESEND_FROM_EMAIL.`;
  }

  if (statusCode === 401 || lower.includes("api key")) {
    return `Autentikasi Resend gagal (HTTP ${statusCode ?? 401}): ${rawMessage}. Periksa kembali nilai RESEND_API_KEY pada environment server.`;
  }

  if (statusCode === 429 || lower.includes("rate limit")) {
    return `Batas kuota Resend tercapai sementara (HTTP ${statusCode ?? 429}): ${rawMessage}. Silakan coba klik ulang beberapa saat lagi.`;
  }

  return `Gagal mengirim email melalui Resend${statusCode ? ` (HTTP ${statusCode})` : ""}: ${rawMessage}`;
}

/**
 * Mengirim email HTML Bahasa Indonesia profesional ke klien (atau ke
 * `DEMO_EMAIL_OVERRIDE` bila diatur) menggunakan Resend SDK.
 */
export async function sendClientActionEmail(
  input: SendClientActionEmailInput,
): Promise<SendClientActionEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY belum dikonfigurasi di server. Atur environment variable RESEND_API_KEY terlebih dahulu.",
    );
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || "onboarding@resend.dev";
  const overrideEmail = process.env.DEMO_EMAIL_OVERRIDE?.trim() || "";
  const originalRecipient = input.recipientEmail?.trim() || null;

  const targetEmail = overrideEmail || originalRecipient;
  if (!targetEmail) {
    throw new Error(
      "Alamat email penerima klien kosong dan DEMO_EMAIL_OVERRIDE belum diatur. Lengkapi email klien pada proyek atau isi DEMO_EMAIL_OVERRIDE.",
    );
  }

  const redirectedByOverride = Boolean(
    overrideEmail && overrideEmail.toLowerCase() !== (originalRecipient ?? "").toLowerCase(),
  );

  const appUrl = getAppBaseUrl();
  const encodedToken = encodeURIComponent(input.portalAccessToken);
  const portalUrl = `${appUrl}/portal/${encodedToken}`;
  const invoicePdfUrl = `${appUrl}/api/documents/invoice/${encodeURIComponent(input.invoiceId)}/pdf?token=${encodedToken}`;
  const changeOrderPdfUrl = input.changeOrderId
    ? `${appUrl}/api/documents/change-order/${encodeURIComponent(input.changeOrderId)}/pdf?token=${encodedToken}`
    : null;

  const formattedAmount = formatRupiah(Math.max(0, Math.round(input.amountIdr)));
  const formattedDueDate = formatSafeDateId(input.dueDate);
  const formattedNewDeadline = formatSafeDateId(input.newDeadlineDate);
  const senderLabel = input.freelancerBusinessName?.trim() || "Pacta";
  const isChangeOrder = input.actionType === "CHANGE_ORDER";

  const summaryRows: Array<{ label: string; value: string }> = [];
  if (input.coNumber) {
    summaryRows.push({ label: "Nomor Change Order", value: input.coNumber });
  }
  summaryRows.push({ label: "Nomor Invoice", value: input.invoiceNumber });
  summaryRows.push({ label: "Nominal Tagihan", value: formattedAmount });
  if (formattedDueDate) {
    summaryRows.push({ label: "Jatuh Tempo Invoice", value: formattedDueDate });
  }
  if (formattedNewDeadline) {
    summaryRows.push({ label: "Tenggat Baru Proyek", value: formattedNewDeadline });
  }
  if (!isChangeOrder && typeof input.reminderCountAfterSend === "number") {
    summaryRows.push({
      label: "Pengingat Ke-",
      value: `${input.reminderCountAfterSend}`,
    });
  }

  const summaryRowsHtml = summaryRows
    .map(
      (row, idx) => `
      <tr>
        <td style="padding:8px 12px;font-size:13px;color:#475569;${idx < summaryRows.length - 1 ? "border-bottom:1px solid #e2e8f0;" : ""}">${escapeHtml(row.label)}</td>
        <td style="padding:8px 12px;font-size:13px;font-weight:600;color:#0f172a;text-align:right;${idx < summaryRows.length - 1 ? "border-bottom:1px solid #e2e8f0;" : ""}">${escapeHtml(row.value)}</td>
      </tr>`,
    )
    .join("");

  const overrideBannerHtml = redirectedByOverride
    ? `
      <div style="margin:0 0 18px;padding:10px 14px;background-color:#fffbeb;border:1px solid #fcd34d;border-radius:8px;font-size:12px;color:#92400e;line-height:1.5;">
        <strong>Mode Demo (Pengalihan Penerima):</strong> Email ini dialihkan ke
        <strong>${escapeHtml(overrideEmail)}</strong>. Penerima asli proyek:
        <strong>${escapeHtml(originalRecipient ?? "tidak diisi")}</strong>.
      </div>`
    : "";

  const pdfLinksHtml = [
    changeOrderPdfUrl
      ? `<a href="${escapeHtml(changeOrderPdfUrl)}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 14px;background-color:#eef2ff;border:1px solid #c7d2fe;border-radius:6px;color:#3730a3;font-size:13px;font-weight:600;text-decoration:none;">Unduh PDF Change Order</a>`
      : "",
    `<a href="${escapeHtml(invoicePdfUrl)}" style="display:inline-block;margin:0 8px 8px 0;padding:9px 14px;background-color:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;color:#0f172a;font-size:13px;font-weight:600;text-decoration:none;">Unduh PDF Invoice</a>`,
  ]
    .filter(Boolean)
    .join("");

  const midtransButtonHtml = input.midtransPaymentUrl
    ? `<a href="${escapeHtml(input.midtransPaymentUrl)}" style="display:inline-block;margin:0 0 8px 8px;padding:12px 20px;background-color:#047857;border-radius:8px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">Bayar via Midtrans Sandbox</a>`
    : "";

  const headingLabel = isChangeOrder
    ? "Dokumen Change Order & Tagihan"
    : "Pengingat Pembayaran Invoice";

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(input.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#4338ca;padding:20px 26px;color:#ffffff;">
              <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">${escapeHtml(senderLabel)} · melalui Pacta</div>
              <div style="margin-top:4px;font-size:19px;font-weight:700;">${escapeHtml(headingLabel)}</div>
              <div style="margin-top:2px;font-size:13px;opacity:0.92;">Proyek: ${escapeHtml(input.projectName)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 26px;">
              ${overrideBannerHtml}
              ${formatMessageBodyHtml(input.body)}

              <div style="margin:20px 0;background-color:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">
                <div style="padding:9px 12px;background-color:#eef2ff;border-bottom:1px solid #c7d2fe;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#3730a3;">
                  Ringkasan Dokumen & Nominal
                </div>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  ${summaryRowsHtml}
                </table>
              </div>

              <div style="margin:22px 0 18px;">
                <a href="${escapeHtml(portalUrl)}" style="display:inline-block;margin:0 0 8px 0;padding:12px 22px;background-color:#4338ca;border-radius:8px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">Buka Client Portal</a>
                ${midtransButtonHtml}
              </div>

              <div style="margin:14px 0 6px;font-size:12px;font-weight:600;color:#475569;">
                Tautan Unduh Dokumen Resmi (PDF)
              </div>
              <div style="margin:0 0 12px;">
                ${pdfLinksHtml}
              </div>

              <p style="margin:16px 0 0;font-size:12px;color:#64748b;line-height:1.5;">
                Kepada: ${escapeHtml(input.clientName)}${originalRecipient ? ` (${escapeHtml(originalRecipient)})` : ""}.
                Anda tidak perlu membuat akun untuk membuka Client Portal maupun mengunduh dokumen melalui tautan di atas.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 26px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
              Email transaksional ini dikirim otomatis setelah disetujui oleh pemilik proyek melalui Pacta.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    ...(redirectedByOverride
      ? [
          `[MODE DEMO] Email dialihkan ke ${overrideEmail}. Penerima asli: ${originalRecipient ?? "tidak diisi"}.`,
          "",
        ]
      : []),
    input.body.trim(),
    "",
    "--- Ringkasan ---",
    ...summaryRows.map((row) => `${row.label}: ${row.value}`),
    "",
    `Client Portal: ${portalUrl}`,
    ...(changeOrderPdfUrl ? [`PDF Change Order: ${changeOrderPdfUrl}`] : []),
    `PDF Invoice: ${invoicePdfUrl}`,
    ...(input.midtransPaymentUrl
      ? [`Pembayaran Midtrans Sandbox: ${input.midtransPaymentUrl}`]
      : []),
  ];

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from: fromEmail,
    to: [targetEmail],
    subject: input.subject.trim(),
    html,
    text: textLines.join("\n"),
  });

  if (error) {
    throw new Error(mapResendErrorMessage(error));
  }

  return {
    id: data?.id ?? "unknown",
    from: fromEmail,
    to: targetEmail,
    originalRecipient,
    redirectedByOverride,
    subject: input.subject.trim(),
  };
}
