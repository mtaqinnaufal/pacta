import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import type { ChangeOrderStatus, ClauseType } from "@/types/database";

import {
  PDF_COLORS,
  formatPdfDateTimeWIB,
  formatPdfDateWIB,
  formatPdfHours,
  formatPdfRupiah,
  pdfStyles,
  sanitizePdfText,
  type NormalizedPdfCitedClause,
  type NormalizedPdfLineItem,
  type PdfFreelancerInfo,
  type PdfProjectClientInfo,
} from "./shared";

export interface ChangeOrderPdfDocumentProps {
  coNumber: string;
  issuedAt: string;
  status: ChangeOrderStatus;
  freelancer: PdfFreelancerInfo;
  client: PdfProjectClientInfo;
  lineItems: NormalizedPdfLineItem[];
  discountIdr: number;
  totalAmountIdr: number;
  newDeadlineDate: string | null;
  citedClauses: NormalizedPdfCitedClause[];
  clientApprovedAt: string | null;
  clientApprovalNote: string | null;
}

const styles = StyleSheet.create({
  summaryGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  summaryCard: {
    width: "32%",
    backgroundColor: PDF_COLORS.canvas,
    borderWidth: 1,
    borderColor: PDF_COLORS.borderLight,
    borderRadius: 4,
    padding: 8,
  },
  summaryCardHighlight: {
    backgroundColor: PDF_COLORS.primaryLight,
    borderColor: PDF_COLORS.primaryBorder,
  },
  summaryLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
    color: PDF_COLORS.muted,
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  summaryValue: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    color: PDF_COLORS.ink,
  },
  summaryValuePrimary: {
    color: PDF_COLORS.primary,
  },
  summarySubtext: {
    fontSize: 7.2,
    color: PDF_COLORS.inkSecondary,
    marginTop: 2,
  },
  clauseBox: {
    borderWidth: 1,
    borderColor: PDF_COLORS.borderLight,
    borderLeftWidth: 3,
    borderLeftColor: PDF_COLORS.primary,
    backgroundColor: PDF_COLORS.canvas,
    borderRadius: 3,
    paddingVertical: 7,
    paddingHorizontal: 9,
    marginBottom: 6,
  },
  clauseHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
  },
  clauseRef: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.2,
    color: PDF_COLORS.ink,
  },
  clauseTag: {
    fontSize: 6.8,
    fontFamily: "Helvetica-Bold",
    color: PDF_COLORS.primary,
    backgroundColor: PDF_COLORS.primaryLight,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 2,
  },
  clauseQuote: {
    fontFamily: "Helvetica-Oblique",
    fontSize: 8,
    color: PDF_COLORS.inkSecondary,
    lineHeight: 1.38,
  },
  emptyBox: {
    borderWidth: 1,
    borderColor: PDF_COLORS.borderLight,
    borderStyle: "dashed",
    borderRadius: 3,
    padding: 9,
    backgroundColor: PDF_COLORS.canvas,
  },
  emptyText: {
    fontSize: 8,
    color: PDF_COLORS.muted,
  },
  colNo: { width: "6%" },
  colDesc: { width: "44%" },
  colHours: { width: "12%", textAlign: "right" },
  colRate: { width: "19%", textAlign: "right" },
  colSubtotal: { width: "19%", textAlign: "right" },
  approvalBox: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 9,
    marginTop: 2,
  },
  approvalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  approvalTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.8,
  },
  approvalDetail: {
    fontSize: 8.2,
    color: PDF_COLORS.inkSecondary,
    lineHeight: 1.4,
    marginTop: 2,
  },
  approvalNoteBox: {
    marginTop: 6,
    paddingVertical: 5,
    paddingHorizontal: 8,
    backgroundColor: PDF_COLORS.white,
    borderWidth: 1,
    borderColor: PDF_COLORS.borderLight,
    borderRadius: 3,
  },
  approvalNoteLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.2,
    color: PDF_COLORS.muted,
    marginBottom: 2,
  },
  approvalNoteText: {
    fontFamily: "Helvetica-Oblique",
    fontSize: 8,
    color: PDF_COLORS.ink,
  },
  signaturesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  signatureCard: {
    width: "47%",
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.border,
    paddingTop: 6,
  },
  signatureRole: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.4,
    color: PDF_COLORS.muted,
    letterSpacing: 0.4,
  },
  signatureName: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.8,
    color: PDF_COLORS.ink,
    marginTop: 2,
  },
  signatureMeta: {
    fontSize: 7.6,
    color: PDF_COLORS.inkSecondary,
    marginTop: 1,
  },
  legalNotice: {
    fontSize: 7.5,
    color: PDF_COLORS.muted,
    lineHeight: 1.38,
    marginTop: 10,
  },
});

const CLAUSE_TYPE_LABELS: Record<ClauseType, string> = {
  DELIVERABLE: "DELIVERABLE",
  EXCLUSION: "PENGECUALIAN",
  REVISION_RULE: "ATURAN REVISI",
  PAYMENT_TERM: "TERMIN BAYAR",
  GENERAL: "KETENTUAN UMUM",
};

function getStatusBadgeConfig(status: ChangeOrderStatus) {
  switch (status) {
    case "CLIENT_APPROVED":
      return {
        label: "DISETUJUI KLIEN",
        blockLabel: "Disetujui Klien",
        bg: PDF_COLORS.successLight,
        border: PDF_COLORS.successBorder,
        text: PDF_COLORS.success,
      };
    case "CANCELLED":
      return {
        label: "DIBATALKAN",
        blockLabel: "Dibatalkan",
        bg: PDF_COLORS.dangerLight,
        border: PDF_COLORS.dangerBorder,
        text: PDF_COLORS.danger,
      };
    case "ISSUED":
    default:
      return {
        label: "MENUNGGU PERSETUJUAN KLIEN",
        blockLabel: "Menunggu Persetujuan Klien",
        bg: PDF_COLORS.warningLight,
        border: PDF_COLORS.warningBorder,
        text: PDF_COLORS.warning,
      };
  }
}

export function ChangeOrderPdfDocument({
  coNumber,
  issuedAt,
  status,
  freelancer,
  client,
  lineItems,
  discountIdr,
  totalAmountIdr,
  newDeadlineDate,
  citedClauses,
  clientApprovedAt,
  clientApprovalNote,
}: ChangeOrderPdfDocumentProps) {
  const safeCoNumber = sanitizePdfText(coNumber, "CO-DRAFT");
  const statusConfig = getStatusBadgeConfig(status);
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

  const subtotalBeforeDiscount = lineItems.reduce(
    (sum, item) => sum + item.subtotalIdr,
    0,
  );
  const safeDiscount = Math.max(0, Math.round(discountIdr));
  const safeTotal = Math.max(0, Math.round(totalAmountIdr));
  const totalHours = lineItems.reduce((sum, item) => sum + item.estimatedHours, 0);

  return (
    <Document
      title={`Addendum Change Order ${safeCoNumber}`}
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
              Dokumen Addendum Resmi &amp; Perlindungan Ruang Lingkup Kontrak
            </Text>
          </View>

          <View style={pdfStyles.docMetaBlock}>
            <Text style={pdfStyles.docTitle}>ADDENDUM / CHANGE ORDER</Text>
            <Text style={pdfStyles.docNumber}>{safeCoNumber}</Text>
            <Text style={pdfStyles.docMetaText}>
              Tanggal Terbit: {formatPdfDateWIB(issuedAt)} (WIB)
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
            <Text style={pdfStyles.partyLabel}>PENYEDIA JASA (FREELANCER)</Text>
            <Text style={pdfStyles.partyName}>{freelancerDisplay}</Text>
            {freelancerPerson ? (
              <Text style={pdfStyles.partyDetail}>UP: {freelancerPerson}</Text>
            ) : null}
            <Text style={pdfStyles.partyDetail}>
              Email: {sanitizePdfText(freelancer.email, "-")}
            </Text>
          </View>

          <View style={pdfStyles.partyCard}>
            <Text style={pdfStyles.partyLabel}>KLIEN &amp; REFERENSI PROYEK</Text>
            <Text style={pdfStyles.partyName}>
              {sanitizePdfText(client.clientName, "Klien Proyek")}
            </Text>
            <Text style={pdfStyles.partyDetail}>
              Email: {sanitizePdfText(client.clientEmail, "-")}
            </Text>
            <Text style={pdfStyles.partyDetail}>
              Proyek: {sanitizePdfText(client.projectName, "-")}
            </Text>
            <Text style={pdfStyles.partyDetail}>
              Kontrak Induk: {sanitizePdfText(client.contractRef, "-")}
            </Text>
          </View>
        </View>

        {/* RINGKASAN DAMPAK */}
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCard, styles.summaryCardHighlight]}>
            <Text style={styles.summaryLabel}>TOTAL NILAI ADDENDUM</Text>
            <Text style={[styles.summaryValue, styles.summaryValuePrimary]}>
              {formatPdfRupiah(safeTotal)}
            </Text>
            <Text style={styles.summarySubtext}>
              Estimasi total: {formatPdfHours(totalHours)}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>TENGGAT AWAL PROYEK</Text>
            <Text style={styles.summaryValue}>
              {formatPdfDateWIB(client.originalDeadlineDate, "Belum ditetapkan")}
            </Text>
            <Text style={styles.summarySubtext}>Sesuai proyek / kontrak induk</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>TENGGAT BARU (ADDENDUM)</Text>
            <Text style={styles.summaryValue}>
              {formatPdfDateWIB(newDeadlineDate, "Tidak berubah")}
            </Text>
            <Text style={styles.summarySubtext}>
              {newDeadlineDate ? "Pergeseran jadwal yang diajukan" : "Mengikuti tenggat awal"}
            </Text>
          </View>
        </View>

        {/* DASAR PASAL KONTRAK RUJUKAN */}
        <View style={pdfStyles.section}>
          <Text style={pdfStyles.sectionTitle}>DASAR PASAL KONTRAK RUJUKAN</Text>
          {citedClauses.length > 0 ? (
            citedClauses.map((clause, index) => (
              <View
                key={`${clause.clauseRef}-${index}`}
                style={styles.clauseBox}
                wrap={false}
              >
                <View style={styles.clauseHeaderRow}>
                  <Text style={styles.clauseRef}>
                    {sanitizePdfText(clause.clauseRef, "Pasal Kontrak")}
                  </Text>
                  {clause.clauseType ? (
                    <Text style={styles.clauseTag}>
                      {CLAUSE_TYPE_LABELS[clause.clauseType]}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.clauseQuote}>
                  &quot;{sanitizePdfText(clause.verbatimQuote)}&quot;
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                Tidak ada kutipan pasal khusus yang dilampirkan pada Change Order ini.
              </Text>
            </View>
          )}
        </View>

        {/* TABEL RINCIAN ITEM TAMBAHAN */}
        <View style={pdfStyles.section}>
          <Text style={pdfStyles.sectionTitle}>RINCIAN PEKERJAAN TAMBAHAN</Text>
          <View style={pdfStyles.table}>
            <View style={pdfStyles.tableHeader}>
              <Text style={[pdfStyles.tableHeaderCell, styles.colNo]}>No</Text>
              <Text style={[pdfStyles.tableHeaderCell, styles.colDesc]}>
                Deskripsi Pekerjaan
              </Text>
              <Text style={[pdfStyles.tableHeaderCell, styles.colHours]}>Jam</Text>
              <Text style={[pdfStyles.tableHeaderCell, styles.colRate]}>
                Tarif / Jam
              </Text>
              <Text style={[pdfStyles.tableHeaderCell, styles.colSubtotal]}>
                Subtotal
              </Text>
            </View>

            {lineItems.length > 0 ? (
              lineItems.map((item, idx) => {
                const isLast = idx === lineItems.length - 1;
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
                      {item.clauseRef ? (
                        <Text style={pdfStyles.tableCellMuted}>
                          Rujukan: {sanitizePdfText(item.clauseRef)}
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
              })
            ) : (
              <View style={[pdfStyles.tableRow, pdfStyles.tableRowLast]}>
                <Text style={[pdfStyles.tableCell, styles.colNo]}>1</Text>
                <View style={styles.colDesc}>
                  <Text style={pdfStyles.tableCellBold}>
                    Penyesuaian Ruang Lingkup ({safeCoNumber})
                  </Text>
                </View>
                <Text style={[pdfStyles.tableCell, styles.colHours]}>-</Text>
                <Text style={[pdfStyles.tableCell, styles.colRate]}>-</Text>
                <Text style={[pdfStyles.tableCellBold, styles.colSubtotal]}>
                  {formatPdfRupiah(safeTotal)}
                </Text>
              </View>
            )}
          </View>

          <View style={pdfStyles.totalsWrapper}>
            <View style={pdfStyles.totalsBox}>
              {lineItems.length > 0 ? (
                <View style={pdfStyles.totalLine}>
                  <Text style={pdfStyles.totalLineLabel}>
                    Subtotal Sebelum Diskon
                  </Text>
                  <Text style={pdfStyles.totalLineValue}>
                    {formatPdfRupiah(subtotalBeforeDiscount)}
                  </Text>
                </View>
              ) : null}

              {safeDiscount > 0 ? (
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
                <Text style={pdfStyles.totalFinalLabel}>Total Akhir (IDR)</Text>
                <Text style={pdfStyles.totalFinalValue}>
                  {formatPdfRupiah(safeTotal)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* BLOK STATUS PERSETUJUAN */}
        <View style={pdfStyles.section} wrap={false}>
          <Text style={pdfStyles.sectionTitle}>STATUS PERSETUJUAN &amp; PENGESAHAN</Text>
          <View
            style={[
              styles.approvalBox,
              {
                backgroundColor: statusConfig.bg,
                borderColor: statusConfig.border,
              },
            ]}
          >
            <View style={styles.approvalHeaderRow}>
              <Text style={[styles.approvalTitle, { color: statusConfig.text }]}>
                Status: {statusConfig.blockLabel}
              </Text>
              <Text style={[styles.approvalDetail, { color: statusConfig.text }]}>
                {status === "CLIENT_APPROVED" && clientApprovedAt
                  ? `Disetujui pada ${formatPdfDateTimeWIB(clientApprovedAt)}`
                  : status === "CANCELLED"
                    ? "Dokumen tidak lagi berlaku"
                    : "Menunggu konfirmasi klien melalui Client Portal"}
              </Text>
            </View>

            {status === "CLIENT_APPROVED" ? (
              <Text style={styles.approvalDetail}>
                Klien telah menyetujui rincian pekerjaan tambahan, total biaya,
                serta perubahan tenggat yang tercantum dalam Addendum Change Order ini.
              </Text>
            ) : status === "CANCELLED" ? (
              <Text style={styles.approvalDetail}>
                Addendum Change Order ini telah dibatalkan dan tidak menjadi
                bagian dari tagihan aktif proyek.
              </Text>
            ) : (
              <Text style={styles.approvalDetail}>
                Pekerjaan tambahan di atas akan dilaksanakan setelah klien
                memberikan persetujuan tertulis/elektronik pada tautan Client Portal
                yang dikirimkan bersama dokumen ini.
              </Text>
            )}

            {clientApprovalNote ? (
              <View style={styles.approvalNoteBox}>
                <Text style={styles.approvalNoteLabel}>CATATAN PERSETUJUAN KLIEN</Text>
                <Text style={styles.approvalNoteText}>
                  &quot;{sanitizePdfText(clientApprovalNote)}&quot;
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.signaturesRow}>
            <View style={styles.signatureCard}>
              <Text style={styles.signatureRole}>PIHAK PERTAMA (PENYEDIA JASA)</Text>
              <Text style={styles.signatureName}>{freelancerDisplay}</Text>
              <Text style={styles.signatureMeta}>
                Diterbitkan secara elektronik pada {formatPdfDateTimeWIB(issuedAt)}
              </Text>
            </View>

            <View style={styles.signatureCard}>
              <Text style={styles.signatureRole}>PIHAK KEDUA (KLIEN)</Text>
              <Text style={styles.signatureName}>
                {sanitizePdfText(client.clientName, "Klien Proyek")}
              </Text>
              <Text style={styles.signatureMeta}>
                {status === "CLIENT_APPROVED" && clientApprovedAt
                  ? `Disetujui elektronik: ${formatPdfDateTimeWIB(clientApprovedAt)}`
                  : "Status: Menunggu Persetujuan Klien"}
              </Text>
            </View>
          </View>

          <Text style={styles.legalNotice}>
            Addendum ini merupakan bagian yang tidak terpisahkan dari kontrak induk
            ({sanitizePdfText(client.contractRef, "-")}). Seluruh ketentuan lain
            dalam kontrak induk yang tidak diubah oleh dokumen ini tetap berlaku
            sebagaimana mestinya.
          </Text>
        </View>

        {/* FOOTER */}
        <View style={pdfStyles.footer} fixed>
          <Text style={pdfStyles.footerText}>
            Pacta | Addendum Change Order {safeCoNumber} | Dokumen Elektronik Resmi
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
