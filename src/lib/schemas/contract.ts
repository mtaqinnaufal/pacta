import { z } from "zod";

/**
 * Skema Zod untuk Contract & SOW Vault Parser (F1) serta CRUD proyek.
 * Kompatibel dengan Zod v4 dan structured output Gemini via Vercel AI SDK.
 */

export const uuidSchema = z.string().uuid("Format ID tidak valid.");

// ============================================================================
// Skema Hasil Ekstraksi Klausul Kontrak (AI Parser)
// ============================================================================

export const DeliverableClauseSchema = z.object({
  clause_ref: z
    .string()
    .describe("Nomor atau referensi pasal, misal 'Pasal 1' atau 'Bagian 2.1'."),
  title: z.string().describe("Judul singkat deliverable."),
  description: z
    .string()
    .describe("Ringkasan faktual deliverable sesuai teks kontrak."),
  verbatim_quote: z
    .string()
    .describe("Kutipan kalimat persis (verbatim) dari dokumen asli."),
});

export const ExclusionClauseSchema = z.object({
  clause_ref: z
    .string()
    .describe("Nomor atau referensi pasal yang memuat eksklusi."),
  description: z
    .string()
    .describe("Hal yang secara eksplisit tidak termasuk ruang lingkup awal."),
  verbatim_quote: z
    .string()
    .describe("Kutipan kalimat persis (verbatim) dari dokumen asli."),
});

export const PaymentTermClauseSchema = z.object({
  milestone_name: z
    .string()
    .describe("Nama termin pembayaran, misal 'Uang Muka (50%)'."),
  amount_idr: z
    .number()
    .int()
    .min(0)
    .describe(
      "Nominal Rupiah (integer IDR). Isi 0 jika hanya persentase tertulis tanpa nominal total.",
    ),
  due_date_rule: z
    .string()
    .describe("Aturan jatuh tempo pembayaran sesuai dokumen."),
  verbatim_quote: z
    .string()
    .describe("Kutipan kalimat persis (verbatim) dari dokumen asli."),
});

export const RawClauseSchema = z.object({
  clause_ref: z
    .string()
    .describe("Nomor atau referensi pasal, misal 'Pasal 1'."),
  title: z.string().describe("Judul pasal sebagaimana tertulis di dokumen."),
  verbatim_quote: z
    .string()
    .describe("Kutipan isi pasal persis (verbatim) dari dokumen asli."),
});

export const ParsedContractSchema = z.object({
  deliverables: z
    .array(DeliverableClauseSchema)
    .describe("Daftar seluruh deliverable yang dijanjikan dalam kontrak."),
  exclusions: z
    .array(ExclusionClauseSchema)
    .describe(
      "Daftar batasan atau pekerjaan yang eksplisit dikecualikan (out-of-scope).",
    ),
  revision_limit: z
    .number()
    .int()
    .min(0)
    .nullable()
    .describe(
      "Jumlah maksimal revisi yang termasuk dalam harga kontrak. Kembalikan null jika tidak disebutkan secara eksplisit.",
    ),
  revision_rule_quote: z
    .string()
    .nullable()
    .describe(
      "Kutipan verbatim aturan revisi. Kembalikan null jika tidak ada di dokumen.",
    ),
  overtime_hourly_rate_idr: z
    .number()
    .int()
    .min(0)
    .nullable()
    .describe(
      "Tarif lembur atau revisi tambahan per jam dalam Rupiah (integer). Kembalikan null jika tidak tercantum.",
    ),
  overtime_rate_quote: z
    .string()
    .nullable()
    .describe(
      "Kutipan verbatim tarif lembur/revisi tambahan per jam. Kembalikan null jika tidak tercantum.",
    ),
  payment_terms: z
    .array(PaymentTermClauseSchema)
    .describe("Daftar termin pembayaran dan aturan jatuh temponya."),
  raw_clauses: z
    .array(RawClauseSchema)
    .describe("Indeks seluruh pasal/butir dalam kontrak beserta teks verbatim."),
});

export type ParsedContract = z.infer<typeof ParsedContractSchema>;
export type DeliverableClause = z.infer<typeof DeliverableClauseSchema>;
export type ExclusionClause = z.infer<typeof ExclusionClauseSchema>;
export type PaymentTermClause = z.infer<typeof PaymentTermClauseSchema>;
export type RawClause = z.infer<typeof RawClauseSchema>;

// ============================================================================
// Skema CRUD Proyek
// ============================================================================

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Tanggal tenggat tidak valid.");

const optionalEmailSchema = z
  .union([
    z
      .string()
      .trim()
      .email("Format email klien tidak valid.")
      .max(254, "Email klien maksimal 254 karakter."),
    z.literal("").transform(() => null),
    z.null(),
  ])
  .optional();

const optionalDateSchema = z
  .union([
    isoDateSchema,
    z.literal("").transform(() => null),
    z.null(),
  ])
  .optional();

export const projectStatusSchema = z.enum([
  "ACTIVE",
  "COMPLETED",
  "ARCHIVED",
  "CANCELLED",
]);

export const createProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama proyek wajib diisi.")
      .max(160, "Nama proyek maksimal 160 karakter."),
    client_name: z
      .string()
      .trim()
      .min(1, "Nama klien wajib diisi.")
      .max(160, "Nama klien maksimal 160 karakter."),
    client_email: optionalEmailSchema,
    base_value_idr: z
      .number()
      .int("Nilai kontrak harus berupa bilangan bulat (IDR).")
      .min(0, "Nilai kontrak tidak boleh negatif.")
      .max(1_000_000_000_000, "Nilai kontrak terlalu besar."),
    deadline_date: optionalDateSchema,
  })
  .strict();

export const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama proyek tidak boleh kosong.")
      .max(160, "Nama proyek maksimal 160 karakter."),
    client_name: z
      .string()
      .trim()
      .min(1, "Nama klien tidak boleh kosong.")
      .max(160, "Nama klien maksimal 160 karakter."),
    client_email: optionalEmailSchema,
    base_value_idr: z
      .number()
      .int("Nilai kontrak harus berupa bilangan bulat (IDR).")
      .min(0, "Nilai kontrak tidak boleh negatif.")
      .max(1_000_000_000_000, "Nilai kontrak terlalu besar."),
    deadline_date: optionalDateSchema,
    status: projectStatusSchema,
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Minimal satu field harus diperbarui.",
  });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

// ============================================================================
// Skema Kunci Baseline Kontrak (POST /api/contracts/lock)
// ============================================================================

export const lockDeliverableSchema = z.object({
  clause_ref: z.string().trim().max(100).default(""),
  title: z.string().trim().min(1, "Judul deliverable wajib diisi.").max(250),
  description: z.string().trim().max(2000).default(""),
  verbatim_quote: z.string().trim().max(5000).default(""),
});

export const lockExclusionSchema = z.object({
  clause_ref: z.string().trim().max(100).default(""),
  description: z.string().trim().min(1, "Deskripsi eksklusi wajib diisi.").max(2000),
  verbatim_quote: z.string().trim().max(5000).default(""),
});

export const lockPaymentTermSchema = z.object({
  milestone_name: z.string().trim().min(1, "Nama termin wajib diisi.").max(200),
  amount_idr: z
    .number()
    .int("Nominal termin harus berupa bilangan bulat (IDR).")
    .min(0, "Nominal termin tidak boleh negatif.")
    .max(1_000_000_000_000, "Nominal termin terlalu besar."),
  due_date_rule: z.string().trim().max(500).default(""),
  verbatim_quote: z.string().trim().max(5000).default(""),
});

export const lockRawClauseSchema = z.object({
  clause_ref: z.string().trim().max(100).default(""),
  title: z.string().trim().max(250).default(""),
  verbatim_quote: z.string().trim().min(1, "Teks verbatim pasal wajib diisi.").max(10000),
});

export const lockContractSchema = z
  .object({
    project_id: uuidSchema,
    contract_id: uuidSchema,
    revision_limit: z
      .number()
      .int("Kuota revisi harus berupa bilangan bulat.")
      .min(0, "Kuota revisi tidak boleh negatif.")
      .max(1000, "Kuota revisi terlalu besar.")
      .nullable(),
    revision_rule_quote: z.string().trim().max(5000).nullable().optional(),
    overtime_hourly_rate_idr: z
      .number()
      .int("Tarif lembur per jam harus berupa bilangan bulat (IDR).")
      .min(0, "Tarif lembur per jam tidak boleh negatif.")
      .max(1_000_000_000, "Tarif lembur per jam terlalu besar.")
      .nullable(),
    overtime_rate_quote: z.string().trim().max(5000).nullable().optional(),
    deliverables: z.array(lockDeliverableSchema).default([]),
    exclusions: z.array(lockExclusionSchema).default([]),
    payment_terms: z.array(lockPaymentTermSchema).default([]),
    raw_clauses: z.array(lockRawClauseSchema).default([]),
  })
  .strict();

export type LockContractInput = z.infer<typeof lockContractSchema>;

// ============================================================================
// Skema Parse Kontrak via Raw Text (JSON body)
// ============================================================================

export const rawTextParseSchema = z
  .object({
    project_id: uuidSchema,
    raw_text: z.string({ error: "Teks kontrak (raw_text) wajib diisi." }),
  })
  .strict();
