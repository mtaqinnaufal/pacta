/**
 * Tipe database Pacta — selaras dengan supabase/migrations/0001_initial_schema.sql
 * dan PRD-Pacta.md §6.3.2 [PRD-DB-SCHEMA] & §6.3.3 [PRD-STATE-MACHINE].
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// ============================================================================
// Union status & enum
// ============================================================================

export type ProjectStatus = "ACTIVE" | "COMPLETED" | "ARCHIVED" | "CANCELLED";

export type ContractDocumentStatus = "DRAFT" | "ACTIVE_BASELINE";

export type ClauseType =
  | "DELIVERABLE"
  | "EXCLUSION"
  | "REVISION_RULE"
  | "PAYMENT_TERM"
  | "GENERAL";

export type ClientRequestSource =
  | "WHATSAPP"
  | "EMAIL"
  | "MEETING_NOTES"
  | "CLIENT_PORTAL";

export type ClientRequestStatus =
  | "NEW"
  | "AUDITED"
  | "IN_SCOPE_CONFIRMED"
  | "AWAITING_APPROVAL"
  | "COMPLETED";

export type AgentType = "SCOPE_AUDIT" | "OVERDUE_RECOVERY" | "REVISION_REPLAN";

export type AgentRunStatus =
  | "PLANNING"
  | "EXECUTING_TOOLS"
  | "COMPLETED"
  | "PAUSED_FOR_HUMAN"
  | "APPROVED_EXECUTING"
  | "REVISED"
  | "REJECTED"
  | "FAILED"
  | "PARTIAL_FAILED";

export type AgentToolLogStatus = "SUCCESS" | "FAILED";

export type ApprovalActionType = "CHANGE_ORDER" | "OVERDUE_REMINDER";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export type ApprovalRequestStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REVISED"
  | "REJECTED";

export type ToneKey = "warm" | "professional" | "firm";

export type ChangeOrderStatus = "ISSUED" | "CLIENT_APPROVED" | "CANCELLED";

export type InvoiceStatus = "UNPAID" | "PAID" | "CANCELLED";

export type AuditActorType =
  | "AI_AGENT"
  | "HUMAN_USER"
  | "CLIENT_PORTAL"
  | "SYSTEM";

export type ScopeClassification =
  | "IN_SCOPE"
  | "REVISION_WITHIN_QUOTA"
  | "OUT_OF_SCOPE_NEW_FEATURE"
  | "OUT_OF_SCOPE_EXCEEDED_REVISION"
  | "NEEDS_HUMAN_CLARIFICATION";

// ============================================================================
// Tipe JSONB utama
// ============================================================================

export interface PaymentTerm {
  milestone_name: string;
  amount_idr: number;
  due_date_rule: string;
  verbatim_quote: string;
}

export interface LineItem {
  id?: string;
  description: string;
  clause_ref?: string | null;
  verbatim_quote?: string | null;
  classification?: ScopeClassification;
  confidence?: number;
  estimated_hours: number;
  hourly_rate_idr: number;
  subtotal_idr?: number;
  notes?: string | null;
}

export interface ToneDraft {
  subject: string;
  body: string;
}

export interface ToneDrafts {
  warm: ToneDraft;
  professional: ToneDraft;
  firm: ToneDraft;
}

export type ExecutionStepKey =
  | "db_commit"
  | "pdf_change_order"
  | "pdf_invoice"
  | "midtrans_link"
  | "resend_email";

export type ExecutionStepStatus = "PENDING" | "SUCCESS" | "FAILED";

export interface ExecutionStepState {
  status: ExecutionStepStatus;
  error_message?: string | null;
  updated_at?: string;
}

export type ExecutionStatus = Partial<Record<ExecutionStepKey, ExecutionStepState>>;

export interface CitedClause {
  clause_ref: string;
  verbatim_quote: string;
  clause_type?: ClauseType;
  verified?: boolean;
}

export interface BankInfo {
  bank_name?: string;
  account_number?: string;
  account_holder?: string;
}

export interface PlanStep {
  step_order?: number;
  title: string;
  status?: string;
  detail?: string;
}

export interface AuditMetadata {
  [key: string]: Json | undefined;
}

// ============================================================================
// 11 Tabel
// ============================================================================

export interface UserProfile {
  id: string;
  full_name: string | null;
  business_name: string | null;
  email: string | null;
  default_hourly_rate_idr: number;
  bank_info_json: BankInfo | Json;
  is_demo_account: boolean;
  created_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  client_name: string;
  client_email: string | null;
  base_value_idr: number;
  pending_addendum_value_idr: number;
  deadline_date: string | null;
  status: ProjectStatus;
  portal_access_token: string;
  created_at: string;
  updated_at: string;
}

export interface ContractDocument {
  id: string;
  project_id: string;
  user_id: string;
  storage_path: string | null;
  raw_text: string | null;
  revision_limit: number | null;
  revisions_used: number;
  overtime_hourly_rate_idr: number | null;
  payment_terms_json: PaymentTerm[] | Json;
  status: ContractDocumentStatus;
  locked_at: string | null;
  created_at: string;
}

export interface ContractClause {
  id: string;
  contract_id: string;
  project_id: string;
  user_id: string;
  clause_type: ClauseType;
  clause_ref: string | null;
  title: string | null;
  description: string | null;
  verbatim_quote: string | null;
  sort_order: number;
  created_at: string;
}

export interface ClientRequest {
  id: string;
  project_id: string;
  user_id: string;
  source: ClientRequestSource;
  raw_message: string;
  additional_context: string | null;
  status: ClientRequestStatus;
  created_at: string;
}

export interface AgentRun {
  id: string;
  project_id: string;
  user_id: string;
  client_request_id: string | null;
  agent_type: AgentType;
  goal: string | null;
  plan_json: PlanStep[] | Json;
  status: AgentRunStatus;
  result_summary_json: Json | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface AgentToolLog {
  id: string;
  agent_run_id: string;
  project_id: string;
  user_id: string;
  step_order: number;
  tool_name: string;
  args_json: Json;
  result_json: Json | null;
  duration_ms: number | null;
  status: AgentToolLogStatus;
  error_message: string | null;
  created_at: string;
}

export interface ApprovalRequest {
  id: string;
  agent_run_id: string;
  project_id: string;
  user_id: string;
  action_type: ApprovalActionType;
  risk_level: RiskLevel;
  status: ApprovalRequestStatus;
  version: number;
  parent_approval_id: string | null;
  proposed_payload_json: Json;
  final_payload_json: Json | null;
  tone_drafts_json: ToneDrafts | Json;
  selected_tone: ToneKey | null;
  human_feedback: string | null;
  total_amount_idr: number;
  execution_status_json: ExecutionStatus | Json;
  decided_at: string | null;
  created_at: string;
}

export interface ChangeOrder {
  id: string;
  project_id: string;
  user_id: string;
  approval_request_id: string | null;
  co_number: string;
  line_items_json: LineItem[] | Json;
  discount_idr: number;
  total_amount_idr: number;
  new_deadline_date: string | null;
  cited_clauses_json: CitedClause[] | Json;
  pdf_storage_path: string | null;
  status: ChangeOrderStatus;
  client_approved_at: string | null;
  client_approval_note: string | null;
  created_at: string;
}

export interface Invoice {
  id: string;
  project_id: string;
  user_id: string;
  change_order_id: string | null;
  invoice_number: string;
  title: string;
  amount_idr: number;
  due_date: string | null;
  status: InvoiceStatus;
  pdf_storage_path: string | null;
  midtrans_order_id: string | null;
  midtrans_payment_url: string | null;
  reminder_count: number;
  last_reminded_at: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  project_id: string | null;
  actor_type: AuditActorType;
  action_code: string;
  summary: string;
  metadata_json: AuditMetadata | Json;
  created_at: string;
}
