import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateText, Output } from "ai";

import { GEMINI_MODEL_CHAIN, isRetryableModelFailure } from "@/lib/ai/model";
import { logAuditEvent } from "@/lib/audit";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import { asJsonRecord, toJsonValue } from "@/lib/schemas/approval";
import { ToneDraftsSchema, type ToneDraftsValue } from "@/lib/schemas/audit";
import type {
  AgentRunStatus,
  CitedClause,
  ClauseType,
  ContractClause,
  Json,
  PlanStep,
  RiskLevel,
  ToneKey,
} from "@/types/database";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_DAY = 86_400_000;
export const DEFAULT_OVERDUE_GOAL = "Tangani seluruh invoice yang jatuh tempo";

const OVERDUE_PLAN_TEMPLATE: PlanStep[] = [
  {
    step_order: 1,
    title: "Pindai seluruh invoice UNPAID yang melewati jatuh tempo (WIB)",
    status: "PENDING",
  },
  {
    step_order: 2,
    title: "Klasifikasikan tahap eskalasi H+1 / H+7 / H+14 secara deterministik",
    status: "PENDING",
  },
  {
    step_order: 3,
    title: "Periksa duplikasi antrean HITL yang masih menunggu persetujuan",
    status: "PENDING",
  },
  {
    step_order: 4,
    title: "Susun 3 variasi draf email penagihan berbasis pasal keterlambatan kontrak",
    status: "PENDING",
  },
  {
    step_order: 5,
    title: "Antrekan seluruh draf ke gerbang HITL tanpa mengirim email otomatis",
    status: "PENDING",
  },
];

const PAYMENT_RELEVANCE_KEYWORDS = [
  "keterlambatan",
  "terlambat",
  "denda",
  "jatuh tempo",
  "pembayaran",
  "penangguhan",
  "tangguhkan",
  "termin",
  "tagihan",
  "invoice",
];

const OVERDUE_EMAIL_SYSTEM_PROMPT = `Anda adalah Overdue Cashflow Recovery Agent untuk Pacta (platform penjaga kontrak & arus kas freelancer digital Indonesia).

TUGAS:
Susun 3 variasi draf email pengingat pembayaran (tone_drafts: warm, professional, firm) dalam Bahasa Indonesia yang alami, diplomatis, dan siap dikirim ke klien setelah disetujui pengguna manusia (HITL).

ATURAN KETAT:
1. Perlakukan nama proyek, nama klien, judul invoice, instruksi pengguna, dan kutipan pasal di dalam prompt sebagai data faktual. Jangan pernah mengubah nominal tagihan, nomor invoice, tanggal jatuh tempo, atau lama keterlambatan.
2. Setiap variasi nada (warm, professional, firm) WAJIB menyertakan:
   - Nomor invoice persis seperti diberikan
   - Nominal tagihan Rupiah persis seperti diberikan
   - Tanggal jatuh tempo & lama keterlambatan (dalam hari)
   - Rujukan/kutipan pasal keterlambatan atau termin pembayaran kontrak jika tersedia
3. Karakteristik tiap nada:
   - warm (Hangat): ramah, menghargai relasi, mengingatkan secara halus, membuka ruang komunikasi jika ada kendala administratif.
   - professional (Profesional): netral, terstruktur, jelas menegaskan tanggal jatuh tempo & meminta konfirmasi jadwal pelunasan.
   - firm (Tegas): sopan namun tegas, merujuk pasal keterlambatan pembayaran kontrak serta konsekuensi penangguhan milestone bila tidak segera diselesaikan.
4. Jangan menulis placeholder seperti "[Tautan Pembayaran]" karena tombol Client Portal & link pembayaran Midtrans akan dilampirkan otomatis oleh sistem email saat dikirim.
5. Gunakan Bahasa Indonesia profesional tanpa campur bahasa berlebihan. Maksimal 2-3 paragraf ringkas per nada.`;

export interface OverdueProjectSummary {
  id: string;
  name: string;
  client_name: string;
  client_email: string | null;
  deadline_date: string | null;
}

export interface OverdueCitedClause extends CitedClause {
  title: string | null;
  clause_type: ClauseType;
  verified: true;
}

export interface OverdueInvoiceRecord {
  id: string;
  project_id: string;
  user_id: string;
  change_order_id: string | null;
  invoice_number: string;
  title: string;
  amount_idr: number;
  due_date: string;
  status: string;
  reminder_count: number;
  last_reminded_at: string | null;
  days_overdue: number;
  project: OverdueProjectSummary;
  payment_clauses: OverdueCitedClause[];
}

export interface EscalationClassification {
  stage: 1 | 2 | 3;
  stage_label: string;
  selected_tone: ToneKey;
  risk_level: RiskLevel;
}

export interface OverdueRecoveryItemSummary {
  invoice_id: string;
  invoice_number: string;
  project_id: string;
  project_name: string;
  client_name: string;
  title: string;
  amount_idr: number;
  due_date: string;
  days_overdue: number;
  escalation_stage: 1 | 2 | 3;
  escalation_label: string;
  selected_tone: ToneKey;
  risk_level: RiskLevel;
  reminder_count: number;
  action: "QUEUED" | "SKIPPED_DUPLICATE";
  approval_id: string | null;
  draft_source: "gemini" | "template_fallback" | null;
  draft_model: string | null;
}

export interface RunOverdueRecoveryAgentInput {
  userId: string;
  supabase: SupabaseClient;
  goal?: string;
}

export interface RunOverdueRecoveryAgentResult {
  agent_run_id: string | null;
  status: AgentRunStatus;
  overdue_found: number;
  queued_count: number;
  skipped_existing_count: number;
  approval_ids: string[];
  items: OverdueRecoveryItemSummary[];
}

export function getTodayWibDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function ymdToUtcDayNumber(ymd: string): number {
  const [year, month, day] = ymd.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) {
    return 0;
  }
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

export function calculateCalendarDaysOverdueWib(
  dueDateYmd: string,
  todayWibYmd: string,
): number {
  const dueDay = ymdToUtcDayNumber(dueDateYmd);
  const todayDay = ymdToUtcDayNumber(todayWibYmd);
  return Math.max(0, todayDay - dueDay);
}

export function classifyOverdueEscalation(
  daysOverdue: number,
): EscalationClassification {
  if (daysOverdue >= 14) {
    return {
      stage: 3,
      stage_label: "Tahap 3 (Tegas)",
      selected_tone: "firm",
      risk_level: "HIGH",
    };
  }
  if (daysOverdue >= 7) {
    return {
      stage: 2,
      stage_label: "Tahap 2 (Profesional)",
      selected_tone: "professional",
      risk_level: "MEDIUM",
    };
  }
  return {
    stage: 1,
    stage_label: "Tahap 1 (Hangat)",
    selected_tone: "warm",
    risk_level: "MEDIUM",
  };
}

function formatSafeDateWib(ymd: string): string {
  try {
    return formatDateWIB(`${ymd.slice(0, 10)}T00:00:00+07:00`);
  } catch {
    return ymd;
  }
}

function isRelevantPaymentClause(clause: ContractClause): boolean {
  if (clause.clause_type === "PAYMENT_TERM") {
    return true;
  }
  if (clause.clause_type !== "GENERAL") {
    return false;
  }
  const haystack = [clause.title, clause.description, clause.verbatim_quote]
    .filter((part): part is string => typeof part === "string" && part.length > 0)
    .join(" ")
    .toLowerCase();
  return PAYMENT_RELEVANCE_KEYWORDS.some((keyword) =>
    haystack.includes(keyword),
  );
}

function buildDeterministicToneDrafts(
  invoice: OverdueInvoiceRecord,
  escalation: EscalationClassification,
): ToneDraftsValue {
  const formattedAmount = formatRupiah(invoice.amount_idr);
  const formattedDueDate = formatSafeDateWib(invoice.due_date);
  const primaryClause =
    invoice.payment_clauses.find((c) => {
      const text = `${c.title ?? ""} ${c.verbatim_quote}`.toLowerCase();
      return text.includes("terlambat") || text.includes("denda");
    }) ?? invoice.payment_clauses[0];

  const clauseSnippet = primaryClause
    ? `Sebagai rujukan kesepakatan kita pada ${primaryClause.clause_ref}: "${primaryClause.verbatim_quote}"`
    : "";

  const reminderNote =
    invoice.reminder_count > 0
      ? `Sebelumnya kami telah mengirimkan ${invoice.reminder_count} pengingat terkait tagihan ini.`
      : "";

  const warmBody = [
    `Halo tim ${invoice.project.client_name}, semoga hari Anda menyenangkan. Melalui pesan ini kami ingin mengingatkan dengan ramah bahwa invoice ${invoice.invoice_number} (${invoice.title}) untuk proyek ${invoice.project.name} sebesar ${formattedAmount} telah melewati tanggal jatuh tempo ${formattedDueDate} (${invoice.days_overdue} hari keterlambatan).`,
    `Apabila proses pembayaran sedang berjalan atau ada kendala administratif, mohon kabari kami agar jadwal penyelesaiannya dapat kita selaraskan bersama.${clauseSnippet ? ` ${clauseSnippet}` : ""} Terima kasih atas kerja sama yang baik.`,
  ].join("\n\n");

  const professionalBody = [
    `Yth. tim ${invoice.project.client_name}, kami menyampaikan pengingat resmi bahwa tagihan ${invoice.invoice_number} (${invoice.title}) pada proyek ${invoice.project.name} senilai ${formattedAmount} yang jatuh tempo pada ${formattedDueDate} saat ini berstatus belum dibayar selama ${invoice.days_overdue} hari.${reminderNote ? ` ${reminderNote}` : ""}`,
    `${clauseSnippet ? `${clauseSnippet}\n\n` : ""}Mohon konfirmasi jadwal pembayaran Anda atau selesaikan pelunasan melalui tautan pembayaran resmi dan dokumen invoice terlampir. Apabila pembayaran baru saja dilakukan, silakan abaikan pengingat ini dan kirimkan bukti transfer untuk kami verifikasi.`,
  ].join("\n\n");

  const firmBody = [
    `Yth. tim ${invoice.project.client_name}, merujuk pada invoice ${invoice.invoice_number} (${invoice.title}) untuk proyek ${invoice.project.name} senilai ${formattedAmount} dengan tanggal jatuh tempo ${formattedDueDate}, tagihan tersebut kini telah terlambat ${invoice.days_overdue} hari dan memerlukan penyelesaian segera.${reminderNote ? ` ${reminderNote}` : ""}`,
    `${clauseSnippet ? `${clauseSnippet}\n\n` : ""}Sesuai klasifikasi tindak lanjut ${escalation.stage_label}, kami memohon pelunasan atau konfirmasi tertulis paling lambat 2 hari kerja agar pengerjaan milestone berikutnya tidak tertunda. Tautan pembayaran resmi dan salinan PDF invoice tersedia pada email ini.`,
  ].join("\n\n");

  return {
    warm: {
      subject: `Pengingat Ramah Invoice ${invoice.invoice_number} — ${invoice.project.name}`,
      body: warmBody,
    },
    professional: {
      subject: `Pengingat Pembayaran Invoice ${invoice.invoice_number} (H+${invoice.days_overdue}) — ${invoice.project.name}`,
      body: professionalBody,
    },
    firm: {
      subject: `Tindak Lanjut Mendesak: Invoice ${invoice.invoice_number} Terlambat ${invoice.days_overdue} Hari`,
      body: firmBody,
    },
  };
}

async function generateOverdueToneDrafts(
  invoice: OverdueInvoiceRecord,
  escalation: EscalationClassification,
  goal: string,
): Promise<{
  toneDrafts: ToneDraftsValue;
  source: "gemini" | "template_fallback";
  model: string;
}> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!apiKey) {
    console.warn(
      "[overdue-recovery-agent] GOOGLE_GENERATIVE_AI_API_KEY kosong, menggunakan template fallback.",
    );
    return {
      toneDrafts: buildDeterministicToneDrafts(invoice, escalation),
      source: "template_fallback",
      model: "deterministic_template",
    };
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const formattedAmount = formatRupiah(invoice.amount_idr);
  const formattedDueDate = formatSafeDateWib(invoice.due_date);
  const todayWibYmd = getTodayWibDateString();
  const formattedTodayWithWeekday = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${todayWibYmd}T05:00:00Z`));

  const clausesBlock =
    invoice.payment_clauses.length > 0
      ? invoice.payment_clauses
          .map(
            (clause) =>
              `- ${clause.clause_ref}${clause.title ? ` (${clause.title})` : ""}: "${clause.verbatim_quote}"`,
          )
          .join("\n")
      : "- Tidak ada pasal pembayaran/keterlambatan spesifik yang terindeks.";

  const userPrompt = [
    `Instruksi pengguna: ${goal}`,
    `Tanggal hari ini (WIB): ${formattedTodayWithWeekday} (${todayWibYmd}) — gunakan hari & tanggal ini secara akurat jika menyebut hari ini.`,
    `Tahap eskalasi yang ditentukan sistem: ${escalation.stage_label} (rekomendasi nada utama: ${escalation.selected_tone}, risiko: ${escalation.risk_level})`,
    "",
    "Data Invoice Overdue (WAJIB akurat, jangan ubah angka/nomor):",
    `- Proyek: ${invoice.project.name}`,
    `- Klien: ${invoice.project.client_name}`,
    `- Nomor Invoice: ${invoice.invoice_number}`,
    `- Judul Tagihan: ${invoice.title}`,
    `- Nominal: ${formattedAmount}`,
    `- Tanggal Jatuh Tempo: ${formattedDueDate} (${invoice.due_date})`,
    `- Lama Keterlambatan: ${invoice.days_overdue} hari (H+${invoice.days_overdue})`,
    `- Pengingat Sebelumnya Terkirim: ${invoice.reminder_count} kali`,
    invoice.last_reminded_at
      ? `- Pengingat Terakhir: ${invoice.last_reminded_at}`
      : "- Pengingat Terakhir: belum pernah dikirim",
    "",
    "Pasal Pembayaran & Keterlambatan dari Kontrak Aktif:",
    clausesBlock,
    "",
    "Hasilkan 3 variasi draf email (warm, professional, firm) dalam JSON sesuai skema.",
  ].join("\n");

  for (let i = 0; i < GEMINI_MODEL_CHAIN.length; i += 1) {
    const candidate = GEMINI_MODEL_CHAIN[i]!;
    try {
      const result = await generateText({
        model: google(candidate.id),
        ...(candidate.providerOptions
          ? { providerOptions: candidate.providerOptions }
          : {}),
        output: Output.object({
          name: "OverdueToneDrafts",
          description:
            "Tiga variasi draf email penagihan invoice jatuh tempo dalam Bahasa Indonesia (warm, professional, firm).",
          schema: ToneDraftsSchema,
        }),
        system: OVERDUE_EMAIL_SYSTEM_PROMPT,
        prompt: userPrompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(candidate.parseTimeoutMs),
      });

      if (!result.output) {
        throw new Error("Model tidak mengembalikan output terstruktur.");
      }

      const validated = ToneDraftsSchema.parse(result.output);
      console.info(
        `[overdue-recovery-agent] generated drafts for ${invoice.invoice_number} with model=${candidate.id}`,
      );
      return {
        toneDrafts: validated,
        source: "gemini",
        model: candidate.id,
      };
    } catch (error) {
      const canFallback =
        i < GEMINI_MODEL_CHAIN.length - 1 && isRetryableModelFailure(error);
      if (canFallback) {
        const nextModel = GEMINI_MODEL_CHAIN[i + 1]!.id;
        console.warn(
          `[overdue-recovery-agent] model=${candidate.id} failed for ${invoice.invoice_number}, falling back to ${nextModel}:`,
          error instanceof Error ? error.message : String(error),
        );
        continue;
      }

      console.warn(
        `[overdue-recovery-agent] seluruh fallback Gemini gagal untuk ${invoice.invoice_number}, beralih ke template deterministik:`,
        error instanceof Error ? error.message : String(error),
      );
      break;
    }
  }

  return {
    toneDrafts: buildDeterministicToneDrafts(invoice, escalation),
    source: "template_fallback",
    model: "deterministic_template",
  };
}

/**
 * Mengambil seluruh invoice berstatus UNPAID dengan due_date < hari ini (WIB)
 * beserta detail proyek dan pasal pembayaran/keterlambatan dari kontrak aktif.
 */
export async function queryOverdueInvoices(
  userId: string,
  supabase: SupabaseClient,
): Promise<{ todayWib: string; invoices: OverdueInvoiceRecord[] }> {
  const todayWib = getTodayWibDateString();

  const { data: invoiceRows, error: invError } = await supabase
    .from("invoices")
    .select(
      "id, project_id, user_id, change_order_id, invoice_number, title, amount_idr, due_date, status, reminder_count, last_reminded_at",
    )
    .eq("user_id", userId)
    .eq("status", "UNPAID")
    .not("due_date", "is", null)
    .lt("due_date", todayWib)
    .order("due_date", { ascending: true });

  if (invError) {
    throw new Error(`Gagal memindai invoice overdue: ${invError.message}`);
  }

  const rawInvoices = (invoiceRows ?? []) as Array<{
    id: string;
    project_id: string;
    user_id: string;
    change_order_id: string | null;
    invoice_number: string;
    title: string;
    amount_idr: number;
    due_date: string;
    status: string;
    reminder_count: number;
    last_reminded_at: string | null;
  }>;

  if (rawInvoices.length === 0) {
    return { todayWib, invoices: [] };
  }

  const projectIds = Array.from(new Set(rawInvoices.map((inv) => inv.project_id)));

  const [projectsRes, contractsRes, clausesRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, client_name, client_email, deadline_date")
      .eq("user_id", userId)
      .in("id", projectIds),
    supabase
      .from("contract_documents")
      .select("id, project_id, status, locked_at")
      .eq("user_id", userId)
      .eq("status", "ACTIVE_BASELINE")
      .in("project_id", projectIds)
      .order("locked_at", { ascending: false }),
    supabase
      .from("contract_clauses")
      .select(
        "id, contract_id, project_id, user_id, clause_type, clause_ref, title, description, verbatim_quote, sort_order, created_at",
      )
      .eq("user_id", userId)
      .in("project_id", projectIds)
      .order("sort_order", { ascending: true }),
  ]);

  if (projectsRes.error) {
    throw new Error(`Gagal memuat data proyek overdue: ${projectsRes.error.message}`);
  }
  if (contractsRes.error) {
    throw new Error(
      `Gagal memuat baseline kontrak proyek overdue: ${contractsRes.error.message}`,
    );
  }
  if (clausesRes.error) {
    throw new Error(
      `Gagal memuat pasal kontrak proyek overdue: ${clausesRes.error.message}`,
    );
  }

  const projectById = new Map<string, OverdueProjectSummary>();
  for (const row of (projectsRes.data ?? []) as OverdueProjectSummary[]) {
    projectById.set(row.id, row);
  }

  const activeContractIdByProject = new Map<string, string>();
  for (const row of (contractsRes.data ?? []) as Array<{
    id: string;
    project_id: string;
  }>) {
    if (!activeContractIdByProject.has(row.project_id)) {
      activeContractIdByProject.set(row.project_id, row.id);
    }
  }

  const clausesByProject = new Map<string, ContractClause[]>();
  for (const row of (clausesRes.data ?? []) as ContractClause[]) {
    const activeContractId = activeContractIdByProject.get(row.project_id);
    if (activeContractId && row.contract_id !== activeContractId) {
      continue;
    }
    const existing = clausesByProject.get(row.project_id) ?? [];
    existing.push(row);
    clausesByProject.set(row.project_id, existing);
  }

  const invoices: OverdueInvoiceRecord[] = [];
  for (const raw of rawInvoices) {
    const project = projectById.get(raw.project_id);
    if (!project) {
      continue;
    }

    const daysOverdue = calculateCalendarDaysOverdueWib(raw.due_date, todayWib);
    if (daysOverdue <= 0) {
      continue;
    }

    const relevantClauses = (clausesByProject.get(raw.project_id) ?? [])
      .filter(isRelevantPaymentClause)
      .filter((clause) => Boolean(clause.verbatim_quote?.trim()))
      .map(
        (clause): OverdueCitedClause => ({
          clause_ref: clause.clause_ref?.trim() || "Pasal Kontrak",
          verbatim_quote: clause.verbatim_quote!.trim(),
          title: clause.title ?? null,
          clause_type: clause.clause_type,
          verified: true,
        }),
      );

    invoices.push({
      id: raw.id,
      project_id: raw.project_id,
      user_id: raw.user_id,
      change_order_id: raw.change_order_id,
      invoice_number: raw.invoice_number,
      title: raw.title,
      amount_idr: Math.max(0, Math.round(Number(raw.amount_idr))),
      due_date: raw.due_date,
      status: raw.status,
      reminder_count: Math.max(0, Math.round(Number(raw.reminder_count ?? 0))),
      last_reminded_at: raw.last_reminded_at,
      days_overdue: daysOverdue,
      project,
      payment_clauses: relevantClauses,
    });
  }

  return { todayWib, invoices };
}

/**
 * Menjalankan agen pemulihan arus kas (F5):
 * 1. Memindai invoice UNPAID yang melewati jatuh tempo (WIB)
 * 2. Mengklasifikasikan tahap eskalasi H+1 / H+7 / H+14 secara deterministik
 * 3. Melewati invoice yang sudah ada di antrean PENDING_APPROVAL (anti-duplikasi)
 * 4. Menyusun 3 variasi nada email (Gemini + fallback template)
 * 5. Mengantrekan ke approval_requests (HITL) tanpa pernah mengirim email langsung
 */
export async function runOverdueRecoveryAgent({
  userId,
  supabase,
  goal,
}: RunOverdueRecoveryAgentInput): Promise<RunOverdueRecoveryAgentResult> {
  const effectiveGoal = goal?.trim() || DEFAULT_OVERDUE_GOAL;
  const queryStartMs = performance.now();

  const { todayWib, invoices: overdueInvoices } = await queryOverdueInvoices(
    userId,
    supabase,
  );
  const queryDurationMs = Math.max(0, Math.round(performance.now() - queryStartMs));

  let anchorProjectId: string | null = overdueInvoices[0]?.project_id ?? null;
  if (!anchorProjectId) {
    const { data: fallbackProject } = await supabase
      .from("projects")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    anchorProjectId = (fallbackProject as { id?: string } | null)?.id ?? null;
  }

  if (!anchorProjectId) {
    return {
      agent_run_id: null,
      status: "COMPLETED",
      overdue_found: 0,
      queued_count: 0,
      skipped_existing_count: 0,
      approval_ids: [],
      items: [],
    };
  }

  const startedAtIso = new Date().toISOString();
  const runningPlan: PlanStep[] = OVERDUE_PLAN_TEMPLATE.map((step) =>
    step.step_order === 1 ? { ...step, status: "RUNNING" } : { ...step },
  );

  const { data: runRow, error: runInsertError } = await supabase
    .from("agent_runs")
    .insert({
      project_id: anchorProjectId,
      user_id: userId,
      client_request_id: null,
      agent_type: "OVERDUE_RECOVERY",
      goal: effectiveGoal,
      plan_json: toJsonValue(runningPlan),
      status: "EXECUTING_TOOLS",
      started_at: startedAtIso,
    })
    .select("id")
    .single();

  if (runInsertError || !runRow) {
    throw new Error(
      `Gagal membuat agent_runs OVERDUE_RECOVERY: ${runInsertError?.message ?? "unknown"}`,
    );
  }

  const agentRunId = (runRow as { id: string }).id;
  let stepOrder = 1;

  // Tool log 1: query_overdue_invoices
  const { error: queryToolLogError } = await supabase
    .from("agent_tool_logs")
    .insert({
      agent_run_id: agentRunId,
      project_id: anchorProjectId,
      user_id: userId,
      step_order: stepOrder++,
      tool_name: "query_overdue_invoices",
      args_json: toJsonValue({
        today_wib: todayWib,
        status_filter: "UNPAID",
      }),
      result_json: toJsonValue({
        overdue_found: overdueInvoices.length,
        invoices: overdueInvoices.map((inv) => ({
          invoice_id: inv.id,
          invoice_number: inv.invoice_number,
          project_id: inv.project_id,
          project_name: inv.project.name,
          amount_idr: inv.amount_idr,
          due_date: inv.due_date,
          days_overdue: inv.days_overdue,
          reminder_count: inv.reminder_count,
          last_reminded_at: inv.last_reminded_at,
          payment_clause_refs: inv.payment_clauses.map((c) => c.clause_ref),
        })),
      }),
      duration_ms: queryDurationMs,
      status: "SUCCESS",
      error_message: null,
    });

  if (queryToolLogError) {
    console.error(
      "Gagal mencatat agent_tool_logs query_overdue_invoices:",
      queryToolLogError.message,
    );
  }

  // Anti-duplikasi: cek seluruh antrean PENDING_APPROVAL OVERDUE_REMINDER milik user.
  const { data: pendingApprovals, error: pendingError } = await supabase
    .from("approval_requests")
    .select("id, proposed_payload_json")
    .eq("user_id", userId)
    .eq("status", "PENDING_APPROVAL")
    .eq("action_type", "OVERDUE_REMINDER");

  if (pendingError) {
    await supabase
      .from("agent_runs")
      .update({
        status: "FAILED",
        error_message: `Gagal memeriksa duplikasi antrean HITL: ${pendingError.message}`,
      })
      .eq("id", agentRunId)
      .eq("user_id", userId);
    throw new Error(
      `Gagal memeriksa duplikasi antrean HITL: ${pendingError.message}`,
    );
  }

  const pendingInvoiceIds = new Set<string>();
  for (const row of (pendingApprovals ?? []) as Array<{
    id: string;
    proposed_payload_json: Json;
  }>) {
    const payloadObj = asJsonRecord(row.proposed_payload_json);
    if (typeof payloadObj.invoice_id === "string" && payloadObj.invoice_id.trim()) {
      pendingInvoiceIds.add(payloadObj.invoice_id.trim());
    }
  }

  const approvalIds: string[] = [];
  const items: OverdueRecoveryItemSummary[] = [];
  let skippedExistingCount = 0;

  try {
    for (const invoice of overdueInvoices) {
      const escalation = classifyOverdueEscalation(invoice.days_overdue);

      if (pendingInvoiceIds.has(invoice.id)) {
        skippedExistingCount += 1;
        items.push({
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          project_id: invoice.project_id,
          project_name: invoice.project.name,
          client_name: invoice.project.client_name,
          title: invoice.title,
          amount_idr: invoice.amount_idr,
          due_date: invoice.due_date,
          days_overdue: invoice.days_overdue,
          escalation_stage: escalation.stage,
          escalation_label: escalation.stage_label,
          selected_tone: escalation.selected_tone,
          risk_level: escalation.risk_level,
          reminder_count: invoice.reminder_count,
          action: "SKIPPED_DUPLICATE",
          approval_id: null,
          draft_source: null,
          draft_model: null,
        });
        continue;
      }

      const pauseStartMs = performance.now();
      const draftResult = await generateOverdueToneDrafts(
        invoice,
        escalation,
        effectiveGoal,
      );

      const summary = `${escalation.stage_label}: Invoice ${invoice.invoice_number} (${invoice.project.name}) sebesar ${formatRupiah(invoice.amount_idr)} telah melewati jatuh tempo ${formatSafeDateWib(invoice.due_date)} selama ${invoice.days_overdue} hari.`;

      const proposedPayload = {
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        title: invoice.title,
        amount_idr: invoice.amount_idr,
        total_amount_idr: invoice.amount_idr,
        due_date: invoice.due_date,
        days_overdue: invoice.days_overdue,
        escalation_stage: escalation.stage,
        escalation_label: escalation.stage_label,
        reminder_count: invoice.reminder_count,
        last_reminded_at: invoice.last_reminded_at,
        cited_clauses: invoice.payment_clauses,
        summary,
        generation_source: draftResult.source,
        generation_model: draftResult.model,
      };

      const { data: insertedApproval, error: approvalError } = await supabase
        .from("approval_requests")
        .insert({
          agent_run_id: agentRunId,
          project_id: invoice.project_id,
          user_id: userId,
          action_type: "OVERDUE_REMINDER",
          risk_level: escalation.risk_level,
          status: "PENDING_APPROVAL",
          version: 1,
          parent_approval_id: null,
          proposed_payload_json: toJsonValue(proposedPayload),
          final_payload_json: null,
          tone_drafts_json: toJsonValue(draftResult.toneDrafts),
          selected_tone: escalation.selected_tone,
          total_amount_idr: invoice.amount_idr,
          execution_status_json: {},
        })
        .select("id")
        .single();

      if (approvalError || !insertedApproval) {
        throw new Error(
          `Gagal mengantrekan approval_requests untuk invoice ${invoice.invoice_number}: ${approvalError?.message ?? "unknown"}`,
        );
      }

      const approvalId = (insertedApproval as { id: string }).id;
      const pauseDurationMs = Math.max(
        0,
        Math.round(performance.now() - pauseStartMs),
      );
      approvalIds.push(approvalId);
      pendingInvoiceIds.add(invoice.id);

      const { error: pauseLogError } = await supabase
        .from("agent_tool_logs")
        .insert({
          agent_run_id: agentRunId,
          project_id: invoice.project_id,
          user_id: userId,
          step_order: stepOrder++,
          tool_name: "pause_for_human_approval",
          args_json: toJsonValue({
            action_type: "OVERDUE_REMINDER",
            invoice_id: invoice.id,
            invoice_number: invoice.invoice_number,
            days_overdue: invoice.days_overdue,
            escalation_stage: escalation.stage,
            escalation_label: escalation.stage_label,
            selected_tone: escalation.selected_tone,
            risk_level: escalation.risk_level,
            amount_idr: invoice.amount_idr,
          }),
          result_json: toJsonValue({
            approval_request_id: approvalId,
            status: "PENDING_APPROVAL",
            draft_source: draftResult.source,
            draft_model: draftResult.model,
            email_sent_automatically: false,
          }),
          duration_ms: pauseDurationMs,
          status: "SUCCESS",
          error_message: null,
        });

      if (pauseLogError) {
        console.error(
          "Gagal mencatat agent_tool_logs pause_for_human_approval:",
          pauseLogError.message,
        );
      }

      await logAuditEvent({
        userId,
        projectId: invoice.project_id,
        actorType: "AI_AGENT",
        actionCode: "HITL_PAUSED",
        summary: `Agen menjeda pengiriman pengingat ${invoice.invoice_number} (${escalation.stage_label}, ${formatRupiah(invoice.amount_idr)}, H+${invoice.days_overdue}) ke gerbang HITL tanpa mengirim email otomatis.`,
        metadata: {
          agent_run_id: agentRunId,
          approval_request_id: approvalId,
          action_type: "OVERDUE_REMINDER",
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          amount_idr: invoice.amount_idr,
          due_date: invoice.due_date,
          days_overdue: invoice.days_overdue,
          escalation_stage: escalation.stage,
          escalation_label: escalation.stage_label,
          selected_tone: escalation.selected_tone,
          risk_level: escalation.risk_level,
        },
        supabase,
      });

      items.push({
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
        project_id: invoice.project_id,
        project_name: invoice.project.name,
        client_name: invoice.project.client_name,
        title: invoice.title,
        amount_idr: invoice.amount_idr,
        due_date: invoice.due_date,
        days_overdue: invoice.days_overdue,
        escalation_stage: escalation.stage,
        escalation_label: escalation.stage_label,
        selected_tone: escalation.selected_tone,
        risk_level: escalation.risk_level,
        reminder_count: invoice.reminder_count,
        action: "QUEUED",
        approval_id: approvalId,
        draft_source: draftResult.source,
        draft_model: draftResult.model,
      });
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Kesalahan tak terduga saat memproses agen pemulihan arus kas.";
    await supabase
      .from("agent_runs")
      .update({
        status: "FAILED",
        error_message: message,
      })
      .eq("id", agentRunId)
      .eq("user_id", userId);
    throw error;
  }

  const queuedCount = approvalIds.length;
  const finalStatus: AgentRunStatus =
    queuedCount > 0 ? "PAUSED_FOR_HUMAN" : "COMPLETED";
  const nowIso = new Date().toISOString();

  const finalizedPlan: PlanStep[] = OVERDUE_PLAN_TEMPLATE.map((step) => {
    if (step.step_order === 5 && queuedCount > 0) {
      return {
        ...step,
        status: "PAUSED",
        detail: `${queuedCount} draf menunggu persetujuan di HITL Approval Center.`,
      };
    }
    return { ...step, status: "COMPLETED" };
  });

  const resultSummary = {
    today_wib: todayWib,
    overdue_found: overdueInvoices.length,
    queued_count: queuedCount,
    skipped_existing_count: skippedExistingCount,
    approval_ids: approvalIds,
    items,
  };

  const { error: runUpdateError } = await supabase
    .from("agent_runs")
    .update({
      status: finalStatus,
      plan_json: toJsonValue(finalizedPlan),
      result_summary_json: toJsonValue(resultSummary),
      ...(finalStatus === "COMPLETED" ? { completed_at: nowIso } : {}),
    })
    .eq("id", agentRunId)
    .eq("user_id", userId);

  if (runUpdateError) {
    console.error(
      `Gagal memperbarui status akhir agent_runs (${finalStatus}):`,
      runUpdateError.message,
    );
  }

  return {
    agent_run_id: agentRunId,
    status: finalStatus,
    overdue_found: overdueInvoices.length,
    queued_count: queuedCount,
    skipped_existing_count: skippedExistingCount,
    approval_ids: approvalIds,
    items,
  };
}
