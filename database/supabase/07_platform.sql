-- GamHub Jobs platform, part 1 of 3: tables, columns, row security and permissions.
-- Adds to what exists. It drops no table, column or row, and keeps every permission the
-- 19 December 2026 fixes removed. Run 07, 08 and 09 in order, after 01, 02 and 05.
-- Safe to run again. Any error cancels the whole batch.
--
-- How the browser reaches the data:
--   * Public listings (approved jobs, companies, talent) and the price list: read straight from tables.
--   * Everything private or any change: only through the functions in 08_platform_functions.sql,
--     which check who is asking. The browser has no insert, update or delete permission on any table.

begin;
set local lock_timeout = '5s';

create schema if not exists ghj_private;
revoke all on schema ghj_private from public, anon, authenticated;
grant usage on schema ghj_private to anon, authenticated, service_role; -- policies call its helpers

-- ── Prices and entitlements: the only source of prices. Values match the plan cards. ──
create table if not exists public.plans (
  listing_type text not null check (listing_type in ('job', 'company', 'talent')),
  plan text not null check (plan in ('free', 'premium30', 'premium60')),
  label text not null,
  price int not null check (price >= 0),
  currency text not null default 'GMD',
  days int not null check (days > 0),
  job_posts int not null default 0 check (job_posts >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  primary key (listing_type, plan));
insert into public.plans (listing_type, plan, label, price, days, job_posts, featured) values
  ('job', 'free', 'Free Listing', 0, 7, 0, false),
  ('job', 'premium30', 'Standard Listing', 2500, 30, 5, false),
  ('job', 'premium60', 'Premium Listing', 5000, 30, 10, false),
  ('company', 'free', 'Free Listing', 0, 30, 0, false),
  ('company', 'premium30', 'Standard Listing', 2500, 182, 5, true),
  ('company', 'premium60', 'Premium Listing', 5000, 365, 10, true),
  ('talent', 'free', 'Free Profile', 0, 7, 0, false),
  ('talent', 'premium30', 'Standard Profile', 500, 30, 0, false),
  ('talent', 'premium60', 'Premium Profile', 900, 60, 0, true)
on conflict (listing_type, plan) do nothing; -- an administrator's later price change is kept

-- ── Switches an administrator can turn on and off (see PLATFORM.md) ──
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null);
insert into public.app_settings (key, value) values
  ('platform_submissions', 'true'),   -- save submissions to the database (WhatsApp still offered)
  ('whatsapp_submissions', 'true'),   -- offer the WhatsApp message after a submission
  ('platform_applications', 'true'),  -- "Apply on GamHub Jobs" on jobs that accept it
  ('online_payments', 'false'),       -- ModemPay; turn on only after the Edge Functions and new keys are set
  ('manual_payments', 'true'),        -- pay by arrangement on WhatsApp, confirmed by an administrator
  ('admin_mfa_required', 'false'),    -- administrators must use a second sign-in step
  ('email_notices', 'true')           -- send notices by email as well
on conflict (key) do nothing;

-- ── Accounts: extra fields on the existing profiles table ──
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists account_type text not null default 'job_seeker';
alter table public.profiles add column if not exists email_notices boolean not null default true;
alter table public.profiles add column if not exists disabled_at timestamptz;
alter table public.profiles add column if not exists created_at timestamptz default now();
alter table public.profiles add column if not exists updated_at timestamptz default now();
do $$ begin
  alter table public.profiles add constraint profiles_account_type_chk check (account_type in ('job_seeker', 'employer'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_full_name_len check (char_length(full_name) <= 120);
exception when duplicate_object then null; end $$;

-- ── Companies ──
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  slug text not null unique,
  name text not null check (char_length(name) between 2 and 120),
  industry text check (char_length(industry) <= 80),
  location text check (char_length(location) <= 120),
  website text check (char_length(website) <= 300),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 40),
  size text check (char_length(size) <= 40),
  description text check (char_length(description) <= 5000),
  logo_url text check (char_length(logo_url) <= 500),
  plan text not null default 'free' check (plan in ('free', 'premium30', 'premium60')),
  featured boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'hidden')),
  review_note text check (char_length(review_note) <= 1000),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_at timestamptz,
  expires_at timestamptz,
  pending_change jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

-- ── Talent profiles ──
create table if not exists public.talent_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  slug text not null unique,
  full_name text not null check (char_length(full_name) between 2 and 120),
  headline text check (char_length(headline) <= 160),
  category text check (char_length(category) <= 80),
  location text check (char_length(location) <= 120),
  experience_years int check (experience_years between 0 and 60),
  skills text[] not null default '{}' check (cardinality(skills) <= 40),
  bio text check (char_length(bio) <= 5000),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 40),
  details jsonb not null default '{}' check (pg_column_size(details) <= 100000),
  visibility text not null default 'public' check (visibility in ('public', 'hidden')),
  plan text not null default 'free' check (plan in ('free', 'premium30', 'premium60')),
  featured boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'hidden')),
  review_note text check (char_length(review_note) <= 1000),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_at timestamptz,
  expires_at timestamptz,
  pending_change jsonb,
  cv_document_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

-- ── Jobs: extra fields on the existing table. approved, rejected and plan keep their meaning. ──
alter table public.jobs add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.jobs add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.jobs add column if not exists slug text;
alter table public.jobs add column if not exists category text;
alter table public.jobs add column if not exists application_mode text not null default 'external';
alter table public.jobs add column if not exists featured boolean not null default false;
alter table public.jobs add column if not exists review_note text;
alter table public.jobs add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table public.jobs add column if not exists reviewed_at timestamptz;
alter table public.jobs add column if not exists pending_change jsonb;
alter table public.jobs add column if not exists closed_at timestamptz;
alter table public.jobs add column if not exists credit_id uuid;
alter table public.jobs add column if not exists source text not null default 'web';
alter table public.jobs add column if not exists updated_at timestamptz default now();
alter table public.jobs add column if not exists deleted_at timestamptz;
do $$ begin
  alter table public.jobs add constraint jobs_application_mode_chk check (application_mode in ('external', 'platform', 'both'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.jobs add constraint jobs_source_chk check (source in ('web', 'admin', 'import'));
exception when duplicate_object then null; end $$;
create unique index if not exists jobs_slug_key on public.jobs (slug) where slug is not null;
create index if not exists jobs_owner_idx on public.jobs (owner_id);

-- ── Private files (the files themselves live in the private-documents storage bucket, 09_storage.sql) ──
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (mime_type in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size_bytes int not null check (size_bytes between 1 and 5242880),
  kind text not null default 'cv' check (kind in ('cv', 'other')),
  scan_status text not null default 'not_scanned' check (scan_status in ('not_scanned', 'clean', 'infected')),
  created_at timestamptz not null default now());
do $$ begin
  alter table public.talent_profiles add constraint talent_cv_fk foreign key (cv_document_id) references public.documents(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ── Applications and their history ──
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  cover_letter text not null default '' check (char_length(cover_letter) <= 6000),
  status text not null default 'submitted'
    check (status in ('submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn')),
  employer_note text not null default '' check (char_length(employer_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, applicant_id));
create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  status text not null,
  note text not null default '' check (char_length(note) <= 2000),
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now());
create index if not exists application_events_app_idx on public.application_events (application_id, created_at);

-- ── Saved jobs (static and database jobs alike, so the reference is text) and saved documents ──
create table if not exists public.saved_jobs (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_ref text not null check (char_length(job_ref) between 1 and 100),
  title text check (char_length(title) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, job_ref));
create table if not exists public.saved_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('cv', 'cover_letter')),
  title text not null check (char_length(title) between 1 and 120),
  data jsonb not null check (pg_column_size(data) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

-- ── Notices, audit log, reports, service requests ──
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'info',
  title text not null check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 2000),
  link text check (char_length(link) <= 300),
  read_at timestamptz,
  email_status text not null default 'pending' check (email_status in ('pending', 'sent', 'skipped', 'failed')),
  emailed_at timestamptz,
  created_at timestamptz not null default now());
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_email_idx on public.notifications (created_at) where email_status = 'pending';

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now());
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  target_type text not null check (target_type in ('job', 'company', 'talent')),
  target_id text not null check (char_length(target_id) <= 100),
  reason text not null check (reason in ('scam', 'wrong_information', 'offensive', 'duplicate', 'expired', 'other')),
  detail text not null default '' check (char_length(detail) <= 2000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  note text check (char_length(note) <= 1000),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now());
create unique index if not exists reports_one_open on public.reports (reporter_id, target_type, target_id) where status = 'open';

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  service text not null check (service in ('social_media')),
  message text not null check (char_length(message) between 10 and 3000),
  status text not null default 'new' check (status in ('new', 'contacted', 'done', 'cancelled')),
  admin_note text check (char_length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());

-- ── Payments: extra fields on the existing table. "verified" stays, kept equal to status = 'paid'. ──
alter table public.payments add column if not exists listing_type text;
alter table public.payments add column if not exists plan text;
alter table public.payments add column if not exists target_id uuid;
alter table public.payments add column if not exists status text not null default 'pending';
alter table public.payments add column if not exists provider text not null default 'manual';
alter table public.payments add column if not exists reference text;
alter table public.payments add column if not exists paid_at timestamptz;
alter table public.payments add column if not exists confirmed_by uuid references auth.users(id) on delete set null;
alter table public.payments add column if not exists problem text;
alter table public.payments add column if not exists refunded_amount int not null default 0;
alter table public.payments add column if not exists checkout_lock_at timestamptz;
alter table public.payments add column if not exists updated_at timestamptz default now();
do $$ begin
  alter table public.payments add constraint payments_status_chk
    check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.payments add constraint payments_provider_chk check (provider in ('manual', 'modempay'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.payments add constraint payments_refund_chk check (refunded_amount >= 0 and refunded_amount <= coalesce(amount, 0));
exception when duplicate_object then null; end $$;
create unique index if not exists payments_reference_key on public.payments (provider, reference) where reference is not null;
-- Asking twice for the same order gives the same order, never two.
create unique index if not exists payments_one_pending on public.payments
  (user_id, listing_type, plan, coalesce(target_id, '00000000-0000-0000-0000-000000000000'::uuid)) where status = 'pending';

create table if not exists public.payment_intents (  -- ModemPay checkout links; server only
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  secret text not null unique,
  link text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now());
create table if not exists public.payment_events (   -- each webhook message once
  provider text not null,
  event_id text not null,
  event_type text not null,
  payment_id uuid references public.payments(id) on delete set null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id));

-- ── Job posting credits ──
create table if not exists public.job_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid unique references public.payments(id) on delete set null,
  plan text,
  total int not null check (total > 0),
  used int not null default 0,
  expires_at timestamptz,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (used between 0 and total));
create index if not exists job_credits_user_idx on public.job_credits (user_id);
do $$ begin
  alter table public.jobs add constraint jobs_credit_fk foreign key (credit_id) references public.job_credits(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ── Row security on every new table. Owners and administrators read through functions;
--    these policies are a second lock in case a permission is ever granted by mistake. ──
create or replace function ghj_private.is_admin(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.profiles where id = p_user and role = 'admin' and disabled_at is null);
$f$;
revoke all on function ghj_private.is_admin(uuid) from public;
grant execute on function ghj_private.is_admin(uuid) to anon, authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['plans', 'app_settings', 'companies', 'talent_profiles', 'documents', 'applications',
    'application_events', 'saved_jobs', 'saved_documents', 'notifications', 'audit_log', 'reports',
    'service_requests', 'payment_intents', 'payment_events', 'job_credits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
end $$;

drop policy if exists plans_read on public.plans;
-- Plans on sale for everyone; administrators also see plans taken off sale, so they can put them back.
create policy plans_read on public.plans for select to anon, authenticated using (active or ghj_private.is_admin(auth.uid()));
grant select on public.plans to anon, authenticated;

drop policy if exists app_settings_read on public.app_settings;
create policy app_settings_read on public.app_settings for select to anon, authenticated using (true);
grant select on public.app_settings to anon, authenticated;

-- Public company and talent pages: approved, live, and only the public columns (no email or phone for talent).
drop policy if exists companies_public on public.companies;
create policy companies_public on public.companies for select to anon, authenticated
  using ((status = 'approved' and (expires_at is null or expires_at > now())) or owner_id = auth.uid() or ghj_private.is_admin());
grant select (id, slug, name, industry, location, website, email, phone, size, description, logo_url, plan, featured,
  status, approved_at, expires_at, created_at) on public.companies to anon, authenticated;

drop policy if exists talent_public on public.talent_profiles;
create policy talent_public on public.talent_profiles for select to anon, authenticated
  using ((status = 'approved' and visibility = 'public' and (expires_at is null or expires_at > now()))
    or owner_id = auth.uid() or ghj_private.is_admin());
grant select (id, slug, full_name, headline, category, location, experience_years, skills, bio, details, plan, featured,
  status, approved_at, expires_at, created_at) on public.talent_profiles to anon, authenticated;

-- Jobs: browsers may read only the columns a job page shows. The new columns (owner, review notes,
-- pending edits, credits) stay private. Rows are still chosen by the existing policies.
revoke select on public.jobs from anon, authenticated;
grant select (id, created_at, title, company, email, location, type, description, requirements, salary, deadline,
  experience, industry, website, apply_url, perks, plan, approved, rejected, submitted_at, logo_url, expires_at,
  payment_verified, company_id, slug, category, application_mode, featured, closed_at, updated_at)
  on public.jobs to anon, authenticated;

-- Owners may see their own unpublished jobs too. The existing public and admin rules stay as they are.
drop policy if exists jobs_select_own on public.jobs;
create policy jobs_select_own on public.jobs for select to authenticated using (owner_id = auth.uid());

-- Own rows only, read-only (lists still come through functions with the right shape).
drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists saved_jobs_own on public.saved_jobs;
create policy saved_jobs_own on public.saved_jobs for select to authenticated using (user_id = auth.uid());
drop policy if exists documents_own on public.documents;
create policy documents_own on public.documents for select to authenticated using (owner_id = auth.uid());
drop policy if exists job_credits_own on public.job_credits;
create policy job_credits_own on public.job_credits for select to authenticated using (user_id = auth.uid());
grant select on public.notifications, public.saved_jobs, public.documents, public.job_credits to authenticated;

-- payments keeps its existing policies (own rows, service role). Browsers still have SELECT only.

commit;
