import "server-only";

import { generatePortalToken } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AuditActorType,
  BankInfo,
  CitedClause,
  ClauseType,
  LineItem,
  PaymentTerm,
} from "@/types/database";

const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DEMO_PROJECT_COUNT = 3;

/** Urutan aman FK: anak lebih dulu, induk terakhir. */
const DEMO_CLEANUP_TABLES = [
  "audit_logs",
  "invoices",
  "change_orders",
  "approval_requests",
  "agent_tool_logs",
  "agent_runs",
  "client_requests",
  "contract_clauses",
  "contract_documents",
  "projects",
] as const;

export interface SeedDemoResult {
  projectCount: number;
  projectIds: string[];
}

function wibDateOnly(date: Date): string {
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function daysAgo(date: Date, days: number): Date {
  return addDays(date, -days);
}

function monthStamp(date: Date): string {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, "0")}`;
}

function assertNoError(
  error: { message: string } | null,
  context: string,
): void {
  if (error) {
    throw new Error(`${context}: ${error.message}`);
  }
}

async function cleanDemoAccountRows(userId: string): Promise<void> {
  const admin = createAdminClient();

  for (const table of DEMO_CLEANUP_TABLES) {
    const { error } = await admin.from(table).delete().eq("user_id", userId);
    assertNoError(error, `Gagal membersihkan tabel ${table}`);
  }
}

interface DemoContractClauseSeed {
  clause_type: ClauseType;
  clause_ref: string;
  title: string;
  description: string;
  verbatim_quote: string;
  sort_order: number;
}

interface DemoAuditSeed {
  project_id: string;
  actor_type: AuditActorType;
  action_code: string;
  summary: string;
  metadata_json: Record<string, string | number | boolean>;
  created_at: string;
}

const DEMO_BANK_INFO: BankInfo = {
  bank_name: "Bank Sandbox Nusantara",
  account_number: "0001234567890",
  account_holder: "Studio Demo Pacta",
};

export const DEMO_PROFILE_DEFAULTS = {
  full_name: "Akun Demo Pacta",
  business_name: "Studio Demo Pacta",
  default_hourly_rate_idr: 250_000,
  bank_info_json: DEMO_BANK_INFO,
} as const;

async function runSeed(demoUserId: string): Promise<SeedDemoResult> {
  const admin = createAdminClient();

  const { data: profile, error: profileError } = await admin
    .from("users_profiles")
    .select("id, is_demo_account")
    .eq("id", demoUserId)
    .maybeSingle();

  assertNoError(profileError, "Gagal memverifikasi profil akun demo");

  if (!profile || (profile as { is_demo_account?: boolean }).is_demo_account !== true) {
    throw new Error(
      "Seed dibatalkan: akun bukan akun demo (is_demo_account harus true).",
    );
  }

  await cleanDemoAccountRows(demoUserId);

  const now = new Date();
  const stamp = monthStamp(now);
  const overdueDueDate = wibDateOnly(daysAgo(now, 9));

  try {
    // ------------------------------------------------------------------------
    // PROYEK 1 — Redesign Website Kopi Nusantara (kuota revisi 2/2 habis)
    // ------------------------------------------------------------------------
    const p1RawText = `PERJANJIAN KERJA SAMA REDESIGN WEBSITE KOPI NUSANTARA RASA

PASAL 1 — RUANG LINGKUP PEKERJAAN
Penyedia jasa merancang dan mengembangkan ulang website profil perusahaan Kopi Nusantara Rasa sebanyak 5 (lima) halaman statis: Beranda, Tentang Kami, Katalog Produk, Cerita Petani, dan Kontak.

PASAL 2 — DELIVERABLE
Deliverable mencakup desain UI responsif, implementasi halaman statis, formulir kontak, optimasi SEO dasar, serta dokumentasi serah terima.

PASAL 3 — HAL YANG TIDAK TERMASUK
Dalam lingkup pekerjaan ini, fitur e-commerce/payment gateway, ekspor laporan Excel/CSV, integrasi ERP, dan halaman multibahasa tidak termasuk dalam ruang lingkup awal. Pekerjaan tersebut hanya dapat dikerjakan melalui Change Order terpisah.

PASAL 4 — KETENTUAN REVISI
Harga mencakup maksimal 2 (dua) kali revisi desain per tahap. Revisi ketiga dan seterusnya dikenakan biaya tambahan sebesar Rp350.000 per jam.

PASAL 5 — TERMIN PEMBAYARAN
Pembayaran dilakukan dalam 2 (dua) termin: 50% di muka saat penandatanganan dan 50% pelunasan paling lambat 7 hari kalender setelah serah terima.

PASAL 6 — KETERLAMBATAN PEMBAYARAN
Pembayaran yang melewati jatuh tempo dikenakan denda keterlambatan 1% per bulan dari nilai tagihan dan pekerjaan dapat ditangguhkan sampai pelunasan diterima.

PASAL 7 — PERUBAHAN RUANG LINGKUP
Setiap penambahan pekerjaan di luar Pasal 1 dan Pasal 2 wajib dituangkan dalam Change Order yang disetujui kedua belah pihak sesuai tarif lembur Rp350.000 per jam.`;

    const p1PaymentTerms: PaymentTerm[] = [
      {
        milestone_name: "Uang Muka (50%)",
        amount_idr: 6_000_000,
        due_date_rule: "Dibayar saat penandatanganan kontrak",
        verbatim_quote:
          "Pembayaran dilakukan dalam 2 (dua) termin: 50% di muka saat penandatanganan",
      },
      {
        milestone_name: "Pelunasan (50%)",
        amount_idr: 6_000_000,
        due_date_rule: "7 hari kalender setelah serah terima",
        verbatim_quote:
          "dan 50% pelunasan paling lambat 7 hari kalender setelah serah terima.",
      },
    ];

    const p1Clauses: DemoContractClauseSeed[] = [
      {
        clause_type: "DELIVERABLE",
        clause_ref: "Pasal 1",
        title: "Ruang Lingkup Pekerjaan",
        description:
          "Redesign website profil Kopi Nusantara Rasa sebanyak lima halaman statis.",
        verbatim_quote:
          "Penyedia jasa merancang dan mengembangkan ulang website profil perusahaan Kopi Nusantara Rasa sebanyak 5 (lima) halaman statis: Beranda, Tentang Kami, Katalog Produk, Cerita Petani, dan Kontak.",
        sort_order: 1,
      },
      {
        clause_type: "DELIVERABLE",
        clause_ref: "Pasal 2",
        title: "Daftar Deliverable",
        description:
          "Desain UI responsif, implementasi halaman statis, formulir kontak, SEO dasar, dan dokumentasi serah terima.",
        verbatim_quote:
          "Deliverable mencakup desain UI responsif, implementasi halaman statis, formulir kontak, optimasi SEO dasar, serta dokumentasi serah terima.",
        sort_order: 2,
      },
      {
        clause_type: "EXCLUSION",
        clause_ref: "Pasal 3",
        title: "Pengecualian Ruang Lingkup",
        description:
          "Fitur e-commerce/payment gateway, ekspor laporan, integrasi ERP, dan multibahasa tidak termasuk ruang lingkup awal.",
        verbatim_quote:
          "Dalam lingkup pekerjaan ini, fitur e-commerce/payment gateway, ekspor laporan Excel/CSV, integrasi ERP, dan halaman multibahasa tidak termasuk dalam ruang lingkup awal. Pekerjaan tersebut hanya dapat dikerjakan melalui Change Order terpisah.",
        sort_order: 3,
      },
      {
        clause_type: "REVISION_RULE",
        clause_ref: "Pasal 4",
        title: "Ketentuan Revisi",
        description:
          "Maksimal 2 kali revisi desain per tahap; revisi tambahan Rp350.000 per jam.",
        verbatim_quote:
          "Harga mencakup maksimal 2 (dua) kali revisi desain per tahap. Revisi ketiga dan seterusnya dikenakan biaya tambahan sebesar Rp350.000 per jam.",
        sort_order: 4,
      },
      {
        clause_type: "PAYMENT_TERM",
        clause_ref: "Pasal 5",
        title: "Termin Pembayaran",
        description: "50% uang muka saat tanda tangan dan 50% pelunasan setelah serah terima.",
        verbatim_quote:
          "Pembayaran dilakukan dalam 2 (dua) termin: 50% di muka saat penandatanganan dan 50% pelunasan paling lambat 7 hari kalender setelah serah terima.",
        sort_order: 5,
      },
      {
        clause_type: "GENERAL",
        clause_ref: "Pasal 6",
        title: "Keterlambatan Pembayaran",
        description: "Denda 1% per bulan dan penangguhan pekerjaan bila lewat jatuh tempo.",
        verbatim_quote:
          "Pembayaran yang melewati jatuh tempo dikenakan denda keterlambatan 1% per bulan dari nilai tagihan dan pekerjaan dapat ditangguhkan sampai pelunasan diterima.",
        sort_order: 6,
      },
      {
        clause_type: "GENERAL",
        clause_ref: "Pasal 7",
        title: "Perubahan Ruang Lingkup",
        description:
          "Pekerjaan tambahan wajib melalui Change Order dengan tarif lembur Rp350.000 per jam.",
        verbatim_quote:
          "Setiap penambahan pekerjaan di luar Pasal 1 dan Pasal 2 wajib dituangkan dalam Change Order yang disetujui kedua belah pihak sesuai tarif lembur Rp350.000 per jam.",
        sort_order: 7,
      },
    ];

    const project1Result = await admin
      .from("projects")
      .insert({
        user_id: demoUserId,
        name: "Redesign Website Kopi Nusantara",
        client_name: "PT Kopi Nusantara Rasa",
        client_email: "dina.kopi@example.test",
        base_value_idr: 12_000_000,
        pending_addendum_value_idr: 0,
        deadline_date: wibDateOnly(addDays(now, 30)),
        status: "ACTIVE",
        portal_access_token: generatePortalToken(),
        created_at: daysAgo(now, 30).toISOString(),
        updated_at: daysAgo(now, 2).toISOString(),
      })
      .select("id")
      .single();
    assertNoError(project1Result.error, "Gagal membuat proyek demo 1");
    const project1Id = (project1Result.data as { id: string }).id;

    // ------------------------------------------------------------------------
    // PROYEK 2 — Aplikasi Mobile Katalog Batik Kreasi (invoice UNPAID H+9)
    // ------------------------------------------------------------------------
    const p2RawText = `PERJANJIAN PENGEMBANGAN APLIKASI MOBILE KATALOG BATIK KREASI

PASAL 1 — RUANG LINGKUP DAN DELIVERABLE
Pengembang membangun aplikasi mobile katalog produk batik untuk Android dan iOS yang memuat katalog produk, pencarian, detail produk, tombol hubungi via WhatsApp, dan panel admin sederhana untuk memperbarui katalog.

PASAL 2 — HAL YANG TIDAK TERMASUK
Transaksi pembayaran dalam aplikasi, sistem ERP produksi, dan integrasi logistik pihak ketiga tidak termasuk dalam lingkup pekerjaan ini.

PASAL 3 — KETENTUAN REVISI
Setiap tahap desain mencakup maksimal 3 (tiga) kali revisi. Revisi tambahan ditagihkan sesuai tarif jam yang berlaku.

PASAL 4 — TERMIN PEMBAYARAN
Nilai kontrak sebesar Rp18.000.000 dibayarkan dalam tiga tahap: uang muka 30% sebesar Rp5.400.000 saat penandatanganan, Termin II sebesar Rp4.500.000 setelah persetujuan demo katalog, dan Termin III sebesar Rp8.100.000 setelah rilis ke toko aplikasi.

PASAL 5 — KETERLAMBATAN PEMBAYARAN
Pembayaran yang terlambat lebih dari 7 hari kalender setelah tanggal jatuh tempo dikenakan denda keterlambatan sebesar 1% per bulan dari nilai tagihan yang belum dibayar, dan pengembang berhak menangguhkan milestone berikutnya.

PASAL 6 — PENYELESAIAN PERSELISIHAN
Para pihak mengutamakan musyawarah dalam menyelesaikan perselisihan yang timbul dari perjanjian ini.`;

    const p2PaymentTerms: PaymentTerm[] = [
      {
        milestone_name: "Uang Muka (30%)",
        amount_idr: 5_400_000,
        due_date_rule: "Dibayar saat penandatanganan kontrak",
        verbatim_quote:
          "uang muka 30% sebesar Rp5.400.000 saat penandatanganan",
      },
      {
        milestone_name: "Termin II — Demo Katalog",
        amount_idr: 4_500_000,
        due_date_rule: "14 hari kalender setelah persetujuan demo katalog",
        verbatim_quote:
          "Termin II sebesar Rp4.500.000 setelah persetujuan demo katalog",
      },
      {
        milestone_name: "Termin III — Rilis Toko Aplikasi",
        amount_idr: 8_100_000,
        due_date_rule: "Setelah rilis ke toko aplikasi",
        verbatim_quote:
          "Termin III sebesar Rp8.100.000 setelah rilis ke toko aplikasi.",
      },
    ];

    const p2Clauses: DemoContractClauseSeed[] = [
      {
        clause_type: "DELIVERABLE",
        clause_ref: "Pasal 1",
        title: "Ruang Lingkup dan Deliverable",
        description:
          "Aplikasi mobile katalog batik Android & iOS dengan katalog, pencarian, detail produk, tombol WhatsApp, dan panel admin.",
        verbatim_quote:
          "Pengembang membangun aplikasi mobile katalog produk batik untuk Android dan iOS yang memuat katalog produk, pencarian, detail produk, tombol hubungi via WhatsApp, dan panel admin sederhana untuk memperbarui katalog.",
        sort_order: 1,
      },
      {
        clause_type: "EXCLUSION",
        clause_ref: "Pasal 2",
        title: "Pengecualian",
        description: "Tidak mencakup pembayaran in-app, ERP produksi, dan integrasi logistik.",
        verbatim_quote:
          "Transaksi pembayaran dalam aplikasi, sistem ERP produksi, dan integrasi logistik pihak ketiga tidak termasuk dalam lingkup pekerjaan ini.",
        sort_order: 2,
      },
      {
        clause_type: "REVISION_RULE",
        clause_ref: "Pasal 3",
        title: "Ketentuan Revisi",
        description: "Maksimal 3 kali revisi per tahap desain.",
        verbatim_quote:
          "Setiap tahap desain mencakup maksimal 3 (tiga) kali revisi. Revisi tambahan ditagihkan sesuai tarif jam yang berlaku.",
        sort_order: 3,
      },
      {
        clause_type: "PAYMENT_TERM",
        clause_ref: "Pasal 4",
        title: "Termin Pembayaran",
        description:
          "Tiga tahap: 30% uang muka, Termin II Rp4.500.000 setelah demo katalog, Termin III Rp8.100.000 setelah rilis.",
        verbatim_quote:
          "Nilai kontrak sebesar Rp18.000.000 dibayarkan dalam tiga tahap: uang muka 30% sebesar Rp5.400.000 saat penandatanganan, Termin II sebesar Rp4.500.000 setelah persetujuan demo katalog, dan Termin III sebesar Rp8.100.000 setelah rilis ke toko aplikasi.",
        sort_order: 4,
      },
      {
        clause_type: "GENERAL",
        clause_ref: "Pasal 5",
        title: "Keterlambatan Pembayaran",
        description:
          "Denda 1% per bulan untuk keterlambatan lebih dari 7 hari dan hak menangguhkan milestone berikutnya.",
        verbatim_quote:
          "Pembayaran yang terlambat lebih dari 7 hari kalender setelah tanggal jatuh tempo dikenakan denda keterlambatan sebesar 1% per bulan dari nilai tagihan yang belum dibayar, dan pengembang berhak menangguhkan milestone berikutnya.",
        sort_order: 5,
      },
      {
        clause_type: "GENERAL",
        clause_ref: "Pasal 6",
        title: "Penyelesaian Perselisihan",
        description: "Musyawarah sebagai jalur utama penyelesaian perselisihan.",
        verbatim_quote:
          "Para pihak mengutamakan musyawarah dalam menyelesaikan perselisihan yang timbul dari perjanjian ini.",
        sort_order: 6,
      },
    ];

    const project2Result = await admin
      .from("projects")
      .insert({
        user_id: demoUserId,
        name: "Aplikasi Mobile Katalog Batik Kreasi",
        client_name: "CV Batik Kreasi Sejahtera",
        client_email: "hendra.batik@example.test",
        base_value_idr: 18_000_000,
        pending_addendum_value_idr: 0,
        deadline_date: wibDateOnly(addDays(now, 45)),
        status: "ACTIVE",
        portal_access_token: generatePortalToken(),
        created_at: daysAgo(now, 25).toISOString(),
        updated_at: daysAgo(now, 1).toISOString(),
      })
      .select("id")
      .single();
    assertNoError(project2Result.error, "Gagal membuat proyek demo 2");
    const project2Id = (project2Result.data as { id: string }).id;

    // ------------------------------------------------------------------------
    // PROYEK 3 — Branding & Pitch Deck Studio Arsitek Lokal (CO approved, invoice PAID)
    // ------------------------------------------------------------------------
    const p3RawText = `PERJANJIAN JASA BRANDING & PITCH DECK STUDIO ARSITEK RUANG LOKAL

PASAL 1 — RUANG LINGKUP DAN DELIVERABLE
Penyedia jasa menyusun identitas visual dasar (logo, palet warna, tipografi) dan pitch deck presentasi 12 slide untuk Studio Arsitek Ruang Lokal, termasuk 2 (dua) kali revisi menyeluruh.

PASAL 2 — HAL YANG TIDAK TERMASUK
Produksi cetak fisik, pembuatan website portofolio, dan fotografi arsitektur tidak termasuk dalam lingkup pekerjaan ini.

PASAL 3 — KETENTUAN REVISI
Setiap tahap mencakup maksimal 2 (dua) kali revisi. Revisi tambahan di luar kuota dikenakan tarif Rp300.000 per jam.

PASAL 4 — TERMIN PEMBAYARAN
Nilai kontrak sebesar Rp9.500.000 dibayarkan dalam 2 (dua) termin: 50% di muka saat penandatanganan dan 50% setelah presentasi final.

PASAL 5 — KETERLAMBATAN PEMBAYARAN
Pembayaran yang melewati jatuh tempo 14 hari kalender dikenakan denda keterlambatan 1% per bulan dari nilai tagihan.

PASAL 6 — PERUBAHAN RUANG LINGKUP
Penambahan slide studi kasus, mockup signage, atau deliverable lain di luar Pasal 1 wajib melalui Change Order yang disetujui tertulis oleh klien sebelum dikerjakan.`;

    const p3PaymentTerms: PaymentTerm[] = [
      {
        milestone_name: "Uang Muka (50%)",
        amount_idr: 4_750_000,
        due_date_rule: "Dibayar saat penandatanganan kontrak",
        verbatim_quote: "50% di muka saat penandatanganan",
      },
      {
        milestone_name: "Pelunasan (50%)",
        amount_idr: 4_750_000,
        due_date_rule: "Setelah presentasi final",
        verbatim_quote: "dan 50% setelah presentasi final.",
      },
    ];

    const p3Clauses: DemoContractClauseSeed[] = [
      {
        clause_type: "DELIVERABLE",
        clause_ref: "Pasal 1",
        title: "Ruang Lingkup dan Deliverable",
        description: "Identitas visual dasar dan pitch deck 12 slide dengan 2 kali revisi.",
        verbatim_quote:
          "Penyedia jasa menyusun identitas visual dasar (logo, palet warna, tipografi) dan pitch deck presentasi 12 slide untuk Studio Arsitek Ruang Lokal, termasuk 2 (dua) kali revisi menyeluruh.",
        sort_order: 1,
      },
      {
        clause_type: "EXCLUSION",
        clause_ref: "Pasal 2",
        title: "Pengecualian",
        description: "Tidak mencakup cetak fisik, website portofolio, dan fotografi arsitektur.",
        verbatim_quote:
          "Produksi cetak fisik, pembuatan website portofolio, dan fotografi arsitektur tidak termasuk dalam lingkup pekerjaan ini.",
        sort_order: 2,
      },
      {
        clause_type: "REVISION_RULE",
        clause_ref: "Pasal 3",
        title: "Ketentuan Revisi",
        description: "Maksimal 2 kali revisi per tahap; revisi tambahan Rp300.000 per jam.",
        verbatim_quote:
          "Setiap tahap mencakup maksimal 2 (dua) kali revisi. Revisi tambahan di luar kuota dikenakan tarif Rp300.000 per jam.",
        sort_order: 3,
      },
      {
        clause_type: "PAYMENT_TERM",
        clause_ref: "Pasal 4",
        title: "Termin Pembayaran",
        description: "Dua termin masing-masing 50% di muka dan setelah presentasi final.",
        verbatim_quote:
          "Nilai kontrak sebesar Rp9.500.000 dibayarkan dalam 2 (dua) termin: 50% di muka saat penandatanganan dan 50% setelah presentasi final.",
        sort_order: 4,
      },
      {
        clause_type: "GENERAL",
        clause_ref: "Pasal 5",
        title: "Keterlambatan Pembayaran",
        description: "Denda 1% per bulan bila lewat 14 hari kalender.",
        verbatim_quote:
          "Pembayaran yang melewati jatuh tempo 14 hari kalender dikenakan denda keterlambatan 1% per bulan dari nilai tagihan.",
        sort_order: 5,
      },
      {
        clause_type: "GENERAL",
        clause_ref: "Pasal 6",
        title: "Perubahan Ruang Lingkup",
        description:
          "Tambahan slide studi kasus atau mockup signage wajib melalui Change Order tertulis.",
        verbatim_quote:
          "Penambahan slide studi kasus, mockup signage, atau deliverable lain di luar Pasal 1 wajib melalui Change Order yang disetujui tertulis oleh klien sebelum dikerjakan.",
        sort_order: 6,
      },
    ];

    const project3Result = await admin
      .from("projects")
      .insert({
        user_id: demoUserId,
        name: "Branding & Pitch Deck Studio Arsitek Lokal",
        client_name: "Studio Arsitek Ruang Lokal",
        client_email: "nadia.arsitek@example.test",
        base_value_idr: 9_500_000,
        pending_addendum_value_idr: 0,
        deadline_date: wibDateOnly(addDays(now, 12)),
        status: "ACTIVE",
        portal_access_token: generatePortalToken(),
        created_at: daysAgo(now, 15).toISOString(),
        updated_at: daysAgo(now, 5).toISOString(),
      })
      .select("id")
      .single();
    assertNoError(project3Result.error, "Gagal membuat proyek demo 3");
    const project3Id = (project3Result.data as { id: string }).id;

    // ------------------------------------------------------------------------
    // CONTRACT DOCUMENTS + CLAUSES (3 baseline terkunci)
    // ------------------------------------------------------------------------
    const contractRows = [
      {
        project_id: project1Id,
        user_id: demoUserId,
        raw_text: p1RawText,
        revision_limit: 2,
        revisions_used: 2,
        overtime_hourly_rate_idr: 350_000,
        payment_terms_json: p1PaymentTerms,
        status: "ACTIVE_BASELINE",
        locked_at: daysAgo(now, 30).toISOString(),
        created_at: daysAgo(now, 30).toISOString(),
      },
      {
        project_id: project2Id,
        user_id: demoUserId,
        raw_text: p2RawText,
        revision_limit: 3,
        revisions_used: 1,
        overtime_hourly_rate_idr: 300_000,
        payment_terms_json: p2PaymentTerms,
        status: "ACTIVE_BASELINE",
        locked_at: daysAgo(now, 25).toISOString(),
        created_at: daysAgo(now, 25).toISOString(),
      },
      {
        project_id: project3Id,
        user_id: demoUserId,
        raw_text: p3RawText,
        revision_limit: 2,
        revisions_used: 1,
        overtime_hourly_rate_idr: 300_000,
        payment_terms_json: p3PaymentTerms,
        status: "ACTIVE_BASELINE",
        locked_at: daysAgo(now, 15).toISOString(),
        created_at: daysAgo(now, 15).toISOString(),
      },
    ];

    const contractsResult = await admin
      .from("contract_documents")
      .insert(contractRows)
      .select("id, project_id");
    assertNoError(contractsResult.error, "Gagal membuat dokumen kontrak demo");

    const contractIdByProject = new Map<string, string>();
    for (const row of (contractsResult.data ?? []) as Array<{
      id: string;
      project_id: string;
    }>) {
      contractIdByProject.set(row.project_id, row.id);
    }

    const contract1Id = contractIdByProject.get(project1Id);
    const contract2Id = contractIdByProject.get(project2Id);
    const contract3Id = contractIdByProject.get(project3Id);
    if (!contract1Id || !contract2Id || !contract3Id) {
      throw new Error("Gagal memetakan ID kontrak hasil seed.");
    }

    const clauseRows = [
      ...p1Clauses.map((clause) => ({
        contract_id: contract1Id,
        project_id: project1Id,
        user_id: demoUserId,
        clause_type: clause.clause_type,
        clause_ref: clause.clause_ref,
        title: clause.title,
        description: clause.description,
        verbatim_quote: clause.verbatim_quote,
        sort_order: clause.sort_order,
      })),
      ...p2Clauses.map((clause) => ({
        contract_id: contract2Id,
        project_id: project2Id,
        user_id: demoUserId,
        clause_type: clause.clause_type,
        clause_ref: clause.clause_ref,
        title: clause.title,
        description: clause.description,
        verbatim_quote: clause.verbatim_quote,
        sort_order: clause.sort_order,
      })),
      ...p3Clauses.map((clause) => ({
        contract_id: contract3Id,
        project_id: project3Id,
        user_id: demoUserId,
        clause_type: clause.clause_type,
        clause_ref: clause.clause_ref,
        title: clause.title,
        description: clause.description,
        verbatim_quote: clause.verbatim_quote,
        sort_order: clause.sort_order,
      })),
    ];

    const clausesResult = await admin.from("contract_clauses").insert(clauseRows);
    assertNoError(clausesResult.error, "Gagal membuat klausul kontrak demo");

    // ------------------------------------------------------------------------
    // CHANGE ORDER PROYEK 3 (CLIENT_APPROVED)
    // ------------------------------------------------------------------------
    const coNumber = `CO-${stamp}-001`;
    const invoiceNumberPaid = `INV-${stamp}-002`;
    const invoiceNumberOverdue = `INV-${stamp}-001`;

    const p3LineItems: LineItem[] = [
      {
        description:
          "Penambahan 3 slide studi kasus proyek dan mockup signage kantor",
        clause_ref: "Pasal 6",
        verbatim_quote:
          "Penambahan slide studi kasus, mockup signage, atau deliverable lain di luar Pasal 1 wajib melalui Change Order yang disetujui tertulis oleh klien sebelum dikerjakan.",
        classification: "OUT_OF_SCOPE_NEW_FEATURE",
        confidence: 0.92,
        estimated_hours: 10,
        hourly_rate_idr: 250_000,
        subtotal_idr: 2_500_000,
        notes: "Disetujui klien melalui Client Portal.",
      },
    ];

    const p3CitedClauses: CitedClause[] = [
      {
        clause_ref: "Pasal 6",
        verbatim_quote:
          "Penambahan slide studi kasus, mockup signage, atau deliverable lain di luar Pasal 1 wajib melalui Change Order yang disetujui tertulis oleh klien sebelum dikerjakan.",
        clause_type: "GENERAL",
        verified: true,
      },
    ];

    const changeOrderResult = await admin
      .from("change_orders")
      .insert({
        project_id: project3Id,
        user_id: demoUserId,
        approval_request_id: null,
        co_number: coNumber,
        line_items_json: p3LineItems,
        discount_idr: 0,
        total_amount_idr: 2_500_000,
        new_deadline_date: wibDateOnly(addDays(now, 19)),
        cited_clauses_json: p3CitedClauses,
        status: "CLIENT_APPROVED",
        client_approved_at: daysAgo(now, 6).toISOString(),
        client_approval_note: "Disetujui, silakan lanjutkan pengerjaan.",
        created_at: daysAgo(now, 8).toISOString(),
      })
      .select("id")
      .single();
    assertNoError(changeOrderResult.error, "Gagal membuat Change Order demo");
    const changeOrderId = (changeOrderResult.data as { id: string }).id;

    // ------------------------------------------------------------------------
    // INVOICES: 1 UNPAID H+9 (Proyek 2) + 1 PAID (Proyek 3, linked ke CO)
    // ------------------------------------------------------------------------
    const invoicesResult = await admin.from("invoices").insert([
      {
        project_id: project2Id,
        user_id: demoUserId,
        change_order_id: null,
        invoice_number: invoiceNumberOverdue,
        title: "Termin II — Demo Katalog Aplikasi Mobile Batik Kreasi",
        amount_idr: 4_500_000,
        due_date: overdueDueDate,
        status: "UNPAID",
        reminder_count: 0,
        last_reminded_at: null,
        paid_at: null,
        created_at: daysAgo(now, 23).toISOString(),
      },
      {
        project_id: project3Id,
        user_id: demoUserId,
        change_order_id: changeOrderId,
        invoice_number: invoiceNumberPaid,
        title: `Pelunasan ${coNumber} — Penambahan Slide & Mockup Signage`,
        amount_idr: 2_500_000,
        due_date: wibDateOnly(daysAgo(now, 1)),
        status: "PAID",
        reminder_count: 0,
        last_reminded_at: null,
        paid_at: daysAgo(now, 5).toISOString(),
        created_at: daysAgo(now, 7).toISOString(),
      },
    ]);
    assertNoError(invoicesResult.error, "Gagal membuat invoice demo");

    // ------------------------------------------------------------------------
    // AUDIT LOGS AWAL (kronologis)
    // ------------------------------------------------------------------------
    const auditRows: DemoAuditSeed[] = [
      {
        project_id: project1Id,
        actor_type: "HUMAN_USER",
        action_code: "CONTRACT_LOCKED",
        summary:
          "Baseline kontrak Redesign Website Kopi Nusantara dikunci dengan 7 pasal aktif.",
        metadata_json: { clause_count: 7, revision_limit: 2, revisions_used: 2 },
        created_at: daysAgo(now, 30).toISOString(),
      },
      {
        project_id: project2Id,
        actor_type: "HUMAN_USER",
        action_code: "CONTRACT_LOCKED",
        summary:
          "Baseline kontrak Aplikasi Mobile Katalog Batik Kreasi dikunci dengan 6 pasal aktif.",
        metadata_json: { clause_count: 6, revision_limit: 3, revisions_used: 1 },
        created_at: daysAgo(now, 25).toISOString(),
      },
      {
        project_id: project2Id,
        actor_type: "SYSTEM",
        action_code: "INVOICE_CREATED",
        summary: `Invoice ${invoiceNumberOverdue} (Termin II) senilai Rp4.500.000 diterbitkan dengan jatuh tempo ${overdueDueDate}.`,
        metadata_json: {
          invoice_number: invoiceNumberOverdue,
          amount_idr: 4_500_000,
          due_date: overdueDueDate,
        },
        created_at: daysAgo(now, 23).toISOString(),
      },
      {
        project_id: project3Id,
        actor_type: "HUMAN_USER",
        action_code: "CONTRACT_LOCKED",
        summary:
          "Baseline kontrak Branding & Pitch Deck Studio Arsitek Lokal dikunci dengan 6 pasal aktif.",
        metadata_json: { clause_count: 6, revision_limit: 2, revisions_used: 1 },
        created_at: daysAgo(now, 15).toISOString(),
      },
      {
        project_id: project3Id,
        actor_type: "AI_AGENT",
        action_code: "SCOPE_AUDIT_COMPLETED",
        summary:
          "Agen mengaudit permintaan 3 slide studi kasus & mockup signage dan mengklasifikasikannya sebagai pekerjaan di luar lingkup (estimasi 10 jam).",
        metadata_json: {
          classification: "OUT_OF_SCOPE_NEW_FEATURE",
          estimated_hours: 10,
          hourly_rate_idr: 250_000,
          total_amount_idr: 2_500_000,
        },
        created_at: daysAgo(now, 8).toISOString(),
      },
      {
        project_id: project3Id,
        actor_type: "HUMAN_USER",
        action_code: "HITL_APPROVED",
        summary: `Change Order ${coNumber} senilai Rp2.500.000 disetujui dan diterbitkan ke klien.`,
        metadata_json: {
          co_number: coNumber,
          total_amount_idr: 2_500_000,
          selected_tone: "professional",
        },
        created_at: daysAgo(now, 7).toISOString(),
      },
      {
        project_id: project3Id,
        actor_type: "CLIENT_PORTAL",
        action_code: "CLIENT_APPROVED",
        summary: `Klien menyetujui Change Order ${coNumber} melalui Client Portal.`,
        metadata_json: {
          co_number: coNumber,
          client_approval_note: "Disetujui, silakan lanjutkan pengerjaan.",
        },
        created_at: daysAgo(now, 6).toISOString(),
      },
      {
        project_id: project3Id,
        actor_type: "SYSTEM",
        action_code: "INVOICE_PAID",
        summary: `Invoice ${invoiceNumberPaid} senilai Rp2.500.000 ditandai PAID.`,
        metadata_json: {
          invoice_number: invoiceNumberPaid,
          amount_idr: 2_500_000,
          co_number: coNumber,
        },
        created_at: daysAgo(now, 5).toISOString(),
      },
    ];

    const auditResult = await admin.from("audit_logs").insert(
      auditRows.map((row) => ({
        user_id: demoUserId,
        project_id: row.project_id,
        actor_type: row.actor_type,
        action_code: row.action_code,
        summary: row.summary,
        metadata_json: row.metadata_json,
        created_at: row.created_at,
      })),
    );
    assertNoError(auditResult.error, "Gagal membuat audit log awal demo");

    // Pastikan user demo punya profil bank default yang informatif (tidak menimpa bila sudah ada).
    const { data: existingProfile } = await admin
      .from("users_profiles")
      .select("id, bank_info_json")
      .eq("id", demoUserId)
      .maybeSingle();
    if (existingProfile) {
      const bankInfo = (existingProfile as { bank_info_json?: BankInfo }).bank_info_json;
      if (!bankInfo || Object.keys(bankInfo).length === 0) {
        const { error: profileUpdateError } = await admin
          .from("users_profiles")
          .update({ bank_info_json: DEMO_BANK_INFO })
          .eq("id", demoUserId);
        assertNoError(profileUpdateError, "Gagal mengisi informasi rekening demo");
      }
    }

    return {
      projectCount: DEMO_PROJECT_COUNT,
      projectIds: [project1Id, project2Id, project3Id],
    };
  } catch (error) {
    // Best-effort rollback agar tidak meninggalkan data setengah jadi.
    try {
      await cleanDemoAccountRows(demoUserId);
    } catch {
      // Error asli lebih penting untuk dilaporkan ke pemanggil.
    }
    throw error;
  }
}

const seedLocks = new Map<string, Promise<SeedDemoResult>>();

/**
 * Re-seed atomik akun demo: membersihkan seluruh data proyek milik user demo,
 * lalu memasukkan tepat 3 proyek sintetis lengkap dengan kontrak, klausul,
 * Change Order, invoice, dan audit log awal.
 *
 * Hanya boleh dipanggil untuk user dengan `users_profiles.is_demo_account = true`.
 */
export async function seedDemoAccountData(
  demoUserId: string,
): Promise<SeedDemoResult> {
  if (!demoUserId) {
    throw new Error("demoUserId wajib diisi.");
  }

  const previous = seedLocks.get(demoUserId) ?? Promise.resolve();
  const current = previous.then(
    () => runSeed(demoUserId),
    () => runSeed(demoUserId),
  );
  seedLocks.set(demoUserId, current);

  try {
    return await current;
  } finally {
    if (seedLocks.get(demoUserId) === current) {
      seedLocks.delete(demoUserId);
    }
  }
}
