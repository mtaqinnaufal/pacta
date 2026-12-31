import { Document, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import type { InvoiceStatus } from "@/types/database";

import {
  PDF_COLORS,
  formatPdfDateTimeWIB,
  formatPdfDateWIB,
  formatPdfHours,
  formatPdfRupiah,
  pdfStyles,
  sanitizePdfText,
  type NormalizedPdfLineItem,
  type PdfFreelancerInfo,
  type PdfProjectClientInfo,
} from "./shared";

export interface InvoicePdfDocumentProps {
  invoiceNumber: string;
  title: string;
  issuedAt: string;
  dueDate: string | null;
  status: InvoiceStatus;
  amountIdr: number;
  paidAt: string | null;
  freelancer: PdfFreelancerInfo;
  client: PdfProjectClientInfo;
  relatedCoNumber: string | null;
  relatedLineItems: NormalizedPdfLineItem[];
  relatedDiscountIdr: number;
  midtransOrderId: string | null;
  midtransPaymentUrl: string | null;
}

const styles = StyleSheet.create({
  amountBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: PDF_COLORS.primaryLight,
    borderWidth: 1,
    borderColor: PDF_COLORS.primaryBorder,
    borderRadius: 4,
    paddingVertical: 10,
    paddingHorizontal: 13,
    marginBottom: 11,
  },
  amountBannerPaid: {
    backgroundColor: PDF_COLORS.successLight,
    borderColor: PDF_COLORS.successBorder,
  },
  amountBannerCancelled: {
    backgroundColor: PDF_COLORS.dangerLight,
    borderColor: PDF_COLORS.dangerBorder,
  },
  bannerLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.4,
    color: PDF_COLORS.inkSecondary,
    letterSpacing: 0.5,
  },
  bannerTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.2,
    color: PDF_COLORS.ink,
    marginTop: 2,
    maxWidth: 290,
  },
  bannerSubtext: {
    fontSize: 7.6,
    color: PDF_COLORS.inkSecondary,
    marginTop: 2,
  },
  bannerAmountWrap: {
    alignItems: "flex-end",
  },
  bannerAmount: {
    fontFamily: "Helvetica-Bold",
    fontSize: 16,
    color: PDF_COLORS.primary,
  },
  bannerAmountPaid: {
    color: PDF_COLORS.success,
  },
  bannerAmountCancelled: {
    color: PDF_COLORS.danger,
  },
  colNo: { width: "6%" },
  colDesc: { width: "52%" },
  colHours: { width: "12%", textAlign: "right" },
  colRate: { width: "15%", textAlign: "right" },
  colSubtotal: { width: "15%", textAlign: "right" },
  colDescSimple: { width: "70%" },
  colSubtotalSimple: { width: "24%", textAlign: "right" },
  paymentGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  paymentCard: {
    width: "48.5%",
    borderWidth: 1,
    borderColor: PDF_COLORS.border,
    borderRadius: 4,
    padding: 11,
    backgroundColor: PDF_COLORS.canvas,
  },
  paymentCardSandbox: {
    borderColor: PDF_COLORS.primaryBorder,
    backgroundColor: PDF_COLORS.primaryLight,
  },
  paymentTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  paymentCardTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.2,
    color: PDF_COLORS.ink,
  },
  sandboxTag: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.4,
    color: PDF_COLORS.warning,
    backgroundColor: PDF_COLORS.warningLight,
    borderWidth: 1,
    borderColor: PDF_COLORS.warningBorder,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 2,
  },
  paymentRow: {
    flexDirection: "row",
    marginBottom: 3,
  },
  paymentKey: {
    width: 68,
    fontSize: 7.8,
    color: PDF_COLORS.muted,
  },
  paymentVal: {
    flex: 1,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: PDF_COLORS.ink,
  },
  paymentNote: {
    fontSize: 7.4,
    color: PDF_COLORS.inkSecondary,
    lineHeight: 1.38,
    marginTop: 4,
  },
  paymentLinkBox: {
    marginTop: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: PDF_COLORS.white,
    borderWidth: 1,
    borderColor: PDF_COLORS.primaryBorder,
    borderRadius: 3,
  },
  paymentLinkLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
    color: PDF_COLORS.primary,
    marginBottom: 2,
  },
  paymentLinkUrl: {
    fontSize: 7.3,
    color: PDF_COLORS.primary,
    textDecoration: "underline",
  },
  disclaimerBox: {
    marginTop: 9,
    paddingVertical: 7,
    paddingHorizontal: 9,
    backgroundColor: PDF_COLORS.warningLight,
    borderWidth: 1,
    borderColor: PDF_COLORS.warningBorder,
    borderRadius: 3,
  },
  disclaimerText: {
    fontSize: 7.5,
    color: PDF_COLORS.warning,
    lineHeight: 1.38,
  },
});

function getInvoiceStatusConfig(status: InvoiceStatus) {
  switch (status) {
    case "PAID":
      return {
        label: "LUNAS",
        bg: PDF_COLORS.successLight,
        border: PDF_COLORS.successBorder,
        text: PDF_COLORS.success,
      };
    case "CANCELLED":
      return {
        label: "DIBATALKAN",
        bg: PDF_COLORS.dangerLight,
        border: PDF_COLORS.dangerBorder,
        text: PDF_COLORS.danger,
      };
    case "UNPAID":
    default:
      return {
        label: "BELUM LUNAS",
        bg: PDF_COLORS.warningLight,
        border: PDF_COLORS.warningBorder,
        text: PDF_COLORS.warning,
      };
  }
}

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) {
    return false;
  }
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed);
}

export function InvoicePdfDocument({
  invoiceNumber,
  title,
  issuedAt,
  dueDate,
  status,
  amountIdr,
  paidAt,
  freelancer,
  client,
  relatedCoNumber,
  relatedLineItems,
  relatedDiscountIdr,
  midtransOrderId,
  midtransPaymentUrl,
}: InvoicePdfDocumentProps) {
  const safeInvoiceNumber = sanitizePdfText(invoiceNumber, "INV-DRAFT");
  const safeTitle = sanitizePdfText(title, "Tagihan Proyek");
  const statusConfig = getInvoiceStatusConfig(status);
  const freelancerDisplay = sanitizePdfText(
    freelancer.businessName ?? freelancer.fullName,
    "Penyedia Jasa Independen",
  );
  const freelancerPerson =
    freelancer.businessName &&
    freelancer.fullName &&
    freelancer.businessName.trim() !== freelancer.fullName.trim()
      ? sanitizePdfText(freelancer.fullName)
      : null;

  const safeAmount = Math.max(0, Math.round(amountIdr));
  const safeDiscount = Math.max(0, Math.round(relatedDiscountIdr));
  const hasLineItems = relatedLineItems.length > 0;
  const lineItemsSubtotal = relatedLineItems.reduce(
    (sum, item) => sum + item.subtotalIdr,
    0,
  );
  const hasBankInfo = Boolean(
    freelancer.bankInfo.bank_name ||
      freelancer.bankInfo.account_number ||
      freelancer.bankInfo.account_holder,
  );
  const validPaymentUrl = isSafeHttpUrl(midtransPaymentUrl)
    ? midtransPaymentUrl.trim()
    : null;

  return (
    <Document
      title={`Invoice ${safeInvoiceNumber}`}
      author={freelancerDisplay}
      creator="Pacta"
      producer="Pacta (@react-pdf/renderer)"
      language="id-ID"
    >
      <Page size="A4" style={pdfStyles.page}>
        <View style={pdfStyles.accentBar} fixed />

        {/* HEADER */}
        <View style={pdfStyles.headerRow}>
          <View style={pdfStyles.brandBlock}>
            <View style={pdfStyles.brandBadgeRow}>
              <View style={pdfStyles.brandMark}>
                <Text style={pdfStyles.brandMarkText}>P</Text>
              </View>
              <Text style={pdfStyles.brandName}>Pacta</Text>
            </View>
            <Text style={pdfStyles.brandTagline}>
              Tagihan Resmi &amp; Rekonsiliasi Pembayaran Proyek
            </Text>
          </View>

          <View style={pdfStyles.docMetaBlock}>
            <Text style={pdfStyles.docTitle}>INVOICE</Text>
            <Text style={pdfStyles.docNumber}>{safeInvoiceNumber}</Text>
            <Text style={pdfStyles.docMetaText}>
              Tanggal Terbit: {formatPdfDateWIB(issuedAt)} (WIB)
            </Text>
            <Text style={pdfStyles.docMetaText}>
              Jatuh Tempo: {formatPdfDateWIB(dueDate, "Sesuai kesepakatan")}
            </Text>
            <View
              style={[
                pdfStyles.statusBadge,
                {
                  backgroundColor: statusConfig.bg,
                  borderColor: statusConfig.border,
                },
              ]}
            >
              <Text
                style={[pdfStyles.statusBadgeText, { color: statusConfig.text }]}
              >
                {statusConfig.label}
              </Text>
            </View>
          </View>
        </View>

        {/* IDENTITAS PARA PIHAK */}
        <View style={pdfStyles.partiesRow}>
          <View style={pdfStyles.partyCard}>
            <Text style={pdfStyles.partyLabel}>DITERBITKAN OLEH (FREELANCER)</Text>
            <Text style={pdfStyles.partyName}>{freelancerDisplay}</Text>
            {freelancerPerson ? (
              <Text style={pdfStyles.partyDetail}>UP: {freelancerPerson}</Text>
            ) : null}
            <Text style={pdfStyles.partyDetail}>
              Email: {sanitizePdfText(freelancer.email, "-")}
            </Text>
          </View>

          <View style={pdfStyles.partyCard}>
            <Text style={pdfStyles.partyLabel}>DITAGIHKAN KEPADA (KLIEN)</Text>
            <Text style={pdfStyles.partyName}>
              {sanitizePdfText(client.clientName, "Klien Proyek")}
            </Text>
            <Text style={pdfStyles.partyDetail}>
              Email: {sanitizePdfText(client.clientEmail, "-")}
            </Text>
            <Text style={pdfStyles.partyDetail}>
              Proyek: {sanitizePdfText(client.projectName, "-")}
            </Text>
            {relatedCoNumber ? (
              <Text style={pdfStyles.partyDetail}>
                Ref. Change Order: {sanitizePdfText(relatedCoNumber)}
              </Text>
            ) : null}
          </View>
        </View>

        {/* BANNER TOTAL TAGIHAN */}
        <View
          style={[
            styles.amountBanner,
            status === "PAID" ? styles.amountBannerPaid : {},
            status === "CANCELLED" ? styles.amountBannerCancelled : {},
          ]}
          wrap={false}
        >
          <View>
            <Text style={styles.bannerLabel}>PERIHAL TAGIHAN</Text>
            <Text style={styles.bannerTitle}>{safeTitle}</Text>
            <Text style={styles.bannerSubtext}>
              {status === "PAID" && paidAt
                ? `Lunas pada ${formatPdfDateTimeWIB(paidAt)}`
                : status === "CANCELLED"
                  ? "Tagihan ini telah dibatalkan"
                  : `Batas pembayaran: ${formatPdfDateWIB(dueDate, "Sesuai kesepakatan")}`}
            </Text>
          </View>
          <View style={styles.bannerAmountWrap}>
            <Text style={styles.bannerLabel}>TOTAL TAGIHAN (IDR)</Text>
            <Text
              style={[
                styles.bannerAmount,
                status === "PAID" ? styles.bannerAmountPaid : {},
                status === "CANCELLED" ? styles.bannerAmountCancelled : {},
              ]}
            >
              {formatPdfRupiah(safeAmount)}
            </Text>
          </View>
        </View>

        {/* TABEL RINCIAN TAGIHAN */}
        <View style={pdfStyles.section}>
          <Text style={pdfStyles.sectionTitle}>RINCIAN TAGIHAN</Text>
          {hasLineItems ? (
            <View style={pdfStyles.table}>
              <View style={pdfStyles.tableHeader}>
                <Text style={[pdfStyles.tableHeaderCell, styles.colNo]}>No</Text>
                <Text style={[pdfStyles.tableHeaderCell, styles.colDesc]}>
                  Deskripsi
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, styles.colHours]}>
                  Jam
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, styles.colRate]}>
                  Tarif / Jam
                </Text>
                <Text style={[pdfStyles.tableHeaderCell, styles.colSubtotal]}>
                  Jumlah
                </Text>
              </View>

              {relatedLineItems.map((item, idx) => {
                const isLast = idx === relatedLineItems.length - 1;
                return (
                  <View
                    key={`${item.title}-${idx}`}
                    style={[
                      pdfStyles.tableRow,
                      idx % 2 === 1 ? pdfStyles.tableRowAlt : {},
                      isLast ? pdfStyles.tableRowLast : {},
                    ]}
                    wrap={false}
                  >
                    <Text style={[pdfStyles.tableCell, styles.colNo]}>
                      {idx + 1}
                    </Text>
                    <View style={styles.colDesc}>
                      <Text style={pdfStyles.tableCellBold}>
                        {sanitizePdfText(item.title)}
                      </Text>
                      {item.description ? (
                        <Text style={pdfStyles.tableCellMuted}>
                          {sanitizePdfText(item.description)}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[pdfStyles.tableCell, styles.colHours]}>
                      {formatPdfHours(item.estimatedHours)}
                    </Text>
                    <Text style={[pdfStyles.tableCell, styles.colRate]}>
                      {formatPdfRupiah(item.hourlyRateIdr)}
                    </Text>
                    <Text style={[pdfStyles.tableCellBold, styles.colSubtotal]}>
                      {formatPdfRupiah(item.subtotalIdr)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={pdfStyles.table}>
              <View style={pdfStyles.tableHeader}>
                <Text style={[pdfStyles.tableHeaderCell, styles.colNo]}>No</Text>
                <Text style={[pdfStyles.tableHeaderCell, styles.colDescSimple]}>
                  Uraian Tagihan
                </Text>
                <Text
                  style={[pdfStyles.tableHeaderCell, styles.colSubtotalSimple]}
                >
                  Nominal (IDR)
                </Text>
              </View>
              <View style={[pdfStyles.tableRow, pdfStyles.tableRowLast]}>
                <Text style={[pdfStyles.tableCell, styles.colNo]}>1</Text>
                <View style={styles.colDescSimple}>
                  <Text style={pdfStyles.tableCellBold}>{safeTitle}</Text>
                  <Text style={pdfStyles.tableCellMuted}>
                    Proyek: {sanitizePdfText(client.projectName, "-")}
                    {relatedCoNumber
                      ? ` | Change Order: ${sanitizePdfText(relatedCoNumber)}`
                      : ""}
                  </Text>
                </View>
                <Text
                  style={[pdfStyles.tableCellBold, styles.colSubtotalSimple]}
                >
                  {formatPdfRupiah(safeAmount)}
                </Text>
              </View>
            </View>
          )}

          <View style={pdfStyles.totalsWrapper}>
            <View style={pdfStyles.totalsBox}>
              {hasLineItems ? (
                <View style={pdfStyles.totalLine}>
                  <Text style={pdfStyles.totalLineLabel}>Subtotal</Text>
                  <Text style={pdfStyles.totalLineValue}>
                    {formatPdfRupiah(lineItemsSubtotal)}
                  </Text>
                </View>
              ) : null}

              {hasLineItems && safeDiscount > 0 ? (
                <View style={pdfStyles.totalLine}>
                  <Text style={pdfStyles.totalLineLabel}>Diskon / Penyesuaian</Text>
                  <Text
                    style={[
                      pdfStyles.totalLineValue,
                      { color: PDF_COLORS.success },
                    ]}
                  >
                    -{formatPdfRupiah(safeDiscount)}
                  </Text>
                </View>
              ) : null}

              <View style={pdfStyles.totalFinalRow}>
                <Text style={pdfStyles.totalFinalLabel}>Total Tagihan (IDR)</Text>
                <Text style={pdfStyles.totalFinalValue}>
                  {formatPdfRupiah(safeAmount)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* INSTRUKSI PEMBAYARAN */}
        <View style={pdfStyles.section} wrap={false}>
          <Text style={pdfStyles.sectionTitle}>INSTRUKSI PEMBAYARAN</Text>
          <View style={styles.paymentGrid}>
            <View style={styles.paymentCard}>
              <View style={styles.paymentTitleRow}>
                <Text style={styles.paymentCardTitle}>Transfer Bank</Text>
              </View>
              {hasBankInfo ? (
                <>
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentKey}>Bank</Text>
                    <Text style={styles.paymentVal}>
                      {sanitizePdfText(freelancer.bankInfo.bank_name)}
                    </Text>
                  </View>
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentKey}>No. Rekening</Text>
                    <Text style={styles.paymentVal}>
                      {sanitizePdfText(freelancer.bankInfo.account_number)}
                    </Text>
                  </View>
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentKey}>Atas Nama</Text>
                    <Text style={styles.paymentVal}>
                      {sanitizePdfText(freelancer.bankInfo.account_holder)}
                    </Text>
                  </View>
                  <Text style={styles.paymentNote}>
                    Cantumkan nomor invoice {safeInvoiceNumber} pada berita
                    transfer untuk mempercepat verifikasi pembayaran.
                  </Text>
                </>
              ) : (
                <Text style={styles.paymentNote}>
                  Informasi rekening bank belum dilengkapi pada profil penyedia
                  jasa. Silakan hubungi {sanitizePdfText(freelancer.email, "penyedia jasa")}{" "}
                  untuk konfirmasi instruksi transfer.
                </Text>
              )}
            </View>

            <View style={[styles.paymentCard, styles.paymentCardSandbox]}>
              <View style={styles.paymentTitleRow}>
                <Text style={styles.paymentCardTitle}>Midtrans Sandbox</Text>
                <Text style={styles.sandboxTag}>Mode Simulasi Sandbox</Text>
              </View>
              {midtransOrderId ? (
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentKey}>Order ID</Text>
                  <Text style={styles.paymentVal}>
                    {sanitizePdfText(midtransOrderId)}
                  </Text>
                </View>
              ) : null}

              {validPaymentUrl ? (
                <View style={styles.paymentLinkBox}>
                  <Text style={styles.paymentLinkLabel}>
                    TAUTAN PEMBAYARAN ONLINE (VA / QRIS - SANDBOX)
                  </Text>
                  <Link src={validPaymentUrl} style={styles.paymentLinkUrl}>
                    {sanitizePdfText(validPaymentUrl)}
                  </Link>
                </View>
              ) : (
                <Text style={styles.paymentNote}>
                  Tautan pembayaran online Midtrans Sandbox akan tersedia di
                  Client Portal setelah link pembayaran diterbitkan oleh sistem.
                </Text>
              )}

              <Text style={styles.paymentNote}>
                Pembayaran melalui tautan di atas berjalan dalam Mode Simulasi
                Sandbox (tidak memotong dana sungguhan).
              </Text>
            </View>
          </View>

          <View style={styles.disclaimerBox}>
            <Text style={styles.disclaimerText}>
              Catatan Penting (Mode Simulasi Sandbox): Dokumen invoice ini
              dihasilkan oleh Pacta untuk kebutuhan pencatatan proyek dan
              simulasi pembayaran sandbox. Mohon tidak melakukan transfer uang
              nyata ke rekening simulasi.
            </Text>
          </View>
        </View>

        {/* FOOTER */}
        <View style={pdfStyles.footer} fixed>
          <Text style={pdfStyles.footerText}>
            Pacta | Invoice {safeInvoiceNumber} | Mode Simulasi Sandbox
          </Text>
          <Text
            style={pdfStyles.footerText}
            render={({ pageNumber, totalPages }) =>
              `Halaman ${pageNumber} dari ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
