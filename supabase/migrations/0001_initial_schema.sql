-- ============================================================================
-- Pacta — Initial Database Schema (TASK-02)
-- Idempoten & aman dijalankan berulang kali via Supabase SQL Editor.
-- Mencakup: 11 tabel inti, CHECK constraint state machine, index performa,
-- trigger profil pengguna baru, RLS owner + audit_logs append-only,
-- serta 2 bucket Storage privat + policy berbasis prefiks folder user.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABEL INTI (11 TABEL)
-- ============================================================================

-- 1. users_profiles
create table if not exists public.users_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  business_name text,
  email text,
  default_hourly_rate_idr integer not null default 250000 check (default_hourly_rate_idr >= 0),
  bank_info_json jsonb not null default '{}'::jsonb,
  is_demo_account boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  client_name text not null,
  client_email text,
  base_value_idr bigint not null default 0 check (base_value_idr >= 0),
  pending_addendum_value_idr bigint not null default 0 check (pending_addendum_value_idr >= 0),
  deadline_date date,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'COMPLETED', 'ARCHIVED', 'CANCELLED')),
  portal_access_token text not null default encode(gen_random_bytes(32), 'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. contract_documents
create table if not exists public.contract_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  storage_path text,
  raw_text text,
  revision_limit integer check (revision_limit is null or revision_limit >= 0),
  revisions_used integer not null default 0 check (revisions_used >= 0),
  overtime_hourly_rate_idr integer check (overtime_hourly_rate_idr is null or overtime_hourly_rate_idr >= 0),
  payment_terms_json jsonb not null default '[]'::jsonb,
  status text not null default 'DRAFT' check (status in ('DRAFT', 'ACTIVE_BASELINE')),
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. contract_clauses
create table if not exists public.contract_clauses (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contract_documents (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  clause_type text not null check (clause_type in ('DELIVERABLE', 'EXCLUSION', 'REVISION_RULE', 'PAYMENT_TERM', 'GENERAL')),
  clause_ref text,
  title text,
  description text,
  verbatim_quote text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 5. client_requests
create table if not exists public.client_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (source in ('WHATSAPP', 'EMAIL', 'MEETING_NOTES', 'CLIENT_PORTAL')),
  raw_message text not null,
  additional_context text,
  status text not null default 'NEW' check (status in ('NEW', 'AUDITED', 'IN_SCOPE_CONFIRMED', 'AWAITING_APPROVAL', 'COMPLETED')),
  created_at timestamptz not null default now()
);

-- 6. agent_runs
create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  client_request_id uuid references public.client_requests (id) on delete set null,
  agent_type text not null check (agent_type in ('SCOPE_AUDIT', 'OVERDUE_RECOVERY', 'REVISION_REPLAN')),
  goal text,
  plan_json jsonb not null default '[]'::jsonb,
  status text not null default 'PLANNING' check (
    status in (
      'PLANNING',
      'EXECUTING_TOOLS',
      'COMPLETED',
      'PAUSED_FOR_HUMAN',
      'APPROVED_EXECUTING',
      'REVISED',
      'REJECTED',
      'FAILED',
      'PARTIAL_FAILED'
    )
  ),
  result_summary_json jsonb,
  error_message text,
  started_at timestamptz default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. agent_tool_logs
create table if not exists public.agent_tool_logs (
  id uuid primary key default gen_random_uuid(),
  agent_run_id uuid not null references public.agent_runs (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  step_order integer not null default 0,
  tool_name text not null,
  args_json jsonb not null default '{}'::jsonb,
  result_json jsonb,
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  status text not null default 'SUCCESS' check (status in ('SUCCESS', 'FAILED')),
  error_message text,
  created_at timestamptz not null default now()
);

-- 8. approval_requests
create table if not exists public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  agent_run_id uuid not null references public.agent_runs (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  action_type text not null check (action_type in ('CHANGE_ORDER', 'OVERDUE_REMINDER')),
  risk_level text not null default 'MEDIUM' check (risk_level in ('LOW', 'MEDIUM', 'HIGH')),
  status text not null default 'PENDING_APPROVAL' check (status in ('PENDING_APPROVAL', 'APPROVED', 'REVISED', 'REJECTED')),
  version integer not null default 1 check (version >= 1),
  parent_approval_id uuid references public.approval_requests (id) on delete set null,
  proposed_payload_json jsonb not null default '{}'::jsonb,
  final_payload_json jsonb,
  tone_drafts_json jsonb not null default '{}'::jsonb,
  selected_tone text check (selected_tone is null or selected_tone in ('warm', 'professional', 'firm')),
  human_feedback text,
  total_amount_idr bigint not null default 0 check (total_amount_idr >= 0),
  execution_status_json jsonb not null default '{}'::jsonb,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. change_orders
create table if not exists public.change_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  approval_request_id uuid references public.approval_requests (id) on delete set null,
  co_number text not null unique,
  line_items_json jsonb not null default '[]'::jsonb,
  discount_idr bigint not null default 0 check (discount_idr >= 0),
  total_amount_idr bigint not null default 0 check (total_amount_idr >= 0),
  new_deadline_date date,
  cited_clauses_json jsonb not null default '[]'::jsonb,
  pdf_storage_path text,
  status text not null default 'ISSUED' check (status in ('ISSUED', 'CLIENT_APPROVED', 'CANCELLED')),
  client_approved_at timestamptz,
  client_approval_note text,
  created_at timestamptz not null default now()
);

-- 10. invoices
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  change_order_id uuid references public.change_orders (id) on delete set null,
  invoice_number text not null unique,
  title text not null,
  amount_idr bigint not null default 0 check (amount_idr >= 0),
  due_date date,
  status text not null default 'UNPAID' check (status in ('UNPAID', 'PAID', 'CANCELLED')),
  pdf_storage_path text,
  midtrans_order_id text,
  midtrans_payment_url text,
  reminder_count integer not null default 0 check (reminder_count >= 0),
  last_reminded_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- 11. audit_logs (append-only)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  actor_type text not null check (actor_type in ('AI_AGENT', 'HUMAN_USER', 'CLIENT_PORTAL', 'SYSTEM')),
  action_code text not null,
  summary text not null,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEX PERFORMA
-- ============================================================================

-- users/pencarian umum
create index if not exists idx_projects_user_id on public.projects (user_id);
create index if not exists idx_projects_status on public.projects (status);
create unique index if not exists idx_projects_portal_access_token on public.projects (portal_access_token);

create index if not exists idx_contract_documents_user_id on public.contract_documents (user_id);
create index if not exists idx_contract_documents_project_id on public.contract_documents (project_id);
create index if not exists idx_contract_documents_status on public.contract_documents (status);

create index if not exists idx_contract_clauses_user_id on public.contract_clauses (user_id);
create index if not exists idx_contract_clauses_project_id on public.contract_clauses (project_id);
create index if not exists idx_contract_clauses_contract_id on public.contract_clauses (contract_id);

create index if not exists idx_client_requests_user_id on public.client_requests (user_id);
create index if not exists idx_client_requests_project_id on public.client_requests (project_id);
create index if not exists idx_client_requests_status on public.client_requests (status);

create index if not exists idx_agent_runs_user_id on public.agent_runs (user_id);
create index if not exists idx_agent_runs_project_id on public.agent_runs (project_id);
create index if not exists idx_agent_runs_status on public.agent_runs (status);
create index if not exists idx_agent_runs_client_request_id on public.agent_runs (client_request_id);

create index if not exists idx_agent_tool_logs_user_id on public.agent_tool_logs (user_id);
create index if not exists idx_agent_tool_logs_project_id on public.agent_tool_logs (project_id);
create index if not exists idx_agent_tool_logs_agent_run_id on public.agent_tool_logs (agent_run_id);
create index if not exists idx_agent_tool_logs_status on public.agent_tool_logs (status);

create index if not exists idx_approval_requests_user_id on public.approval_requests (user_id);
create index if not exists idx_approval_requests_project_id on public.approval_requests (project_id);
create index if not exists idx_approval_requests_status on public.approval_requests (status);
create index if not exists idx_approval_requests_agent_run_id on public.approval_requests (agent_run_id);

create index if not exists idx_change_orders_user_id on public.change_orders (user_id);
create index if not exists idx_change_orders_project_id on public.change_orders (project_id);
create index if not exists idx_change_orders_status on public.change_orders (status);

create index if not exists idx_invoices_user_id on public.invoices (user_id);
create index if not exists idx_invoices_project_id on public.invoices (project_id);
create index if not exists idx_invoices_status on public.invoices (status);
create index if not exists idx_invoices_due_date on public.invoices (due_date);
create index if not exists idx_invoices_change_order_id on public.invoices (change_order_id);

create index if not exists idx_audit_logs_user_id on public.audit_logs (user_id);
create index if not exists idx_audit_logs_project_id on public.audit_logs (project_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ============================================================================
-- 3. TRIGGER PROFIL PENGGUNA BARU
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users_profiles (id, full_name, email, business_name, default_hourly_rate_idr)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'business_name', ''),
    250000
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profil untuk user yang sudah terdaftar sebelum migrasi (idempoten).
insert into public.users_profiles (id, full_name, email, default_hourly_rate_idr)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  u.email,
  250000
from auth.users u
on conflict (id) do nothing;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.users_profiles enable row level security;
alter table public.projects enable row level security;
alter table public.contract_documents enable row level security;
alter table public.contract_clauses enable row level security;
alter table public.client_requests enable row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_tool_logs enable row level security;
alter table public.approval_requests enable row level security;
alter table public.change_orders enable row level security;
alter table public.invoices enable row level security;
alter table public.audit_logs enable row level security;

-- users_profiles: pemilik berdasarkan id
drop policy if exists "users_profiles_owner_all" on public.users_profiles;
create policy "users_profiles_owner_all" on public.users_profiles
  for all to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Tabel turunan: pemilik berdasarkan user_id
drop policy if exists "projects_owner_all" on public.projects;
create policy "projects_owner_all" on public.projects
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "contract_documents_owner_all" on public.contract_documents;
create policy "contract_documents_owner_all" on public.contract_documents
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "contract_clauses_owner_all" on public.contract_clauses;
create policy "contract_clauses_owner_all" on public.contract_clauses
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "client_requests_owner_all" on public.client_requests;
create policy "client_requests_owner_all" on public.client_requests
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "agent_runs_owner_all" on public.agent_runs;
create policy "agent_runs_owner_all" on public.agent_runs
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "agent_tool_logs_owner_all" on public.agent_tool_logs;
create policy "agent_tool_logs_owner_all" on public.agent_tool_logs
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "approval_requests_owner_all" on public.approval_requests;
create policy "approval_requests_owner_all" on public.approval_requests
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "change_orders_owner_all" on public.change_orders;
create policy "change_orders_owner_all" on public.change_orders
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "invoices_owner_all" on public.invoices;
create policy "invoices_owner_all" on public.invoices
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- audit_logs: append-only, hanya SELECT & INSERT (tanpa UPDATE/DELETE)
drop policy if exists "audit_logs_owner_select" on public.audit_logs;
create policy "audit_logs_owner_select" on public.audit_logs
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "audit_logs_owner_insert" on public.audit_logs;
create policy "audit_logs_owner_insert" on public.audit_logs
  for insert to authenticated
  with check (auth.uid() = user_id);

-- ============================================================================
-- 5. STORAGE BUCKETS PRIVAT & STORAGE RLS
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('contracts', 'contracts', false, 5242880, array['application/pdf']),
  ('generated-pdfs', 'generated-pdfs', false, null, array['application/pdf'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy akses berkas: prefiks folder pertama wajib sama dengan auth.uid()::text
drop policy if exists "contracts_owner_files" on storage.objects;
create policy "contracts_owner_files" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'contracts'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'contracts'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "generated_pdfs_owner_files" on storage.objects;
create policy "generated_pdfs_owner_files" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'generated-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'generated-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
