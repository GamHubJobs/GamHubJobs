-- GamHub Jobs platform, part 2 of 3: the functions that do the work. Run after 07_platform.sql.
-- Every function here checks who is calling. Browsers can call the public ones; the ones for
-- payments and emails can be called only with the service key, from the Edge Functions.
-- Errors carry a short code in "hint" (for example PAYMENT_REQUIRED) and a sentence for people.
-- Safe to run again.

begin;
set local lock_timeout = '5s';

-- ════════════════ Helpers (not callable from browsers) ════════════════

create or replace function ghj_private.fail(p_code text, p_message text) returns void
language plpgsql set search_path = '' as $f$
begin raise exception '%', p_message using errcode = 'P0001', hint = p_code; end; $f$;

/** The signed-in person, or an error. Suspended accounts can read nothing private and change nothing. */
create or replace function ghj_private.me() returns uuid
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := auth.uid();
begin
  if v is null then perform ghj_private.fail('AUTH_REQUIRED', 'Please sign in first.'); end if;
  if exists (select 1 from public.profiles where id = v and disabled_at is not null) then
    perform ghj_private.fail('ACCOUNT_DISABLED', 'This account is suspended. Please contact GamHub Jobs.');
  end if;
  return v;
end; $f$;

create or replace function ghj_private.setting_on(p_key text) returns boolean
language sql stable security definer set search_path = '' as $f$
  select coalesce((select value = 'true'::jsonb from public.app_settings where key = p_key), false);
$f$;

/** An administrator, who has also passed the second sign-in step when that is switched on. */
create or replace function ghj_private.admin() returns uuid
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if not ghj_private.is_admin(v) then perform ghj_private.fail('ADMIN_ONLY', 'This is for GamHub Jobs administrators.'); end if;
  if ghj_private.setting_on('admin_mfa_required') and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    perform ghj_private.fail('MFA_REQUIRED', 'Please confirm your sign-in with your authenticator app first.');
  end if;
  return v;
end; $f$;

create or replace function ghj_private.audit(p_actor uuid, p_action text, p_type text, p_id text, p_detail jsonb default '{}')
returns void language sql security definer set search_path = '' as $f$
  insert into public.audit_log (actor_id, action, target_type, target_id, detail) values (p_actor, p_action, p_type, p_id, coalesce(p_detail, '{}'));
$f$;

create or replace function ghj_private.notify(p_user uuid, p_kind text, p_title text, p_body text default '', p_link text default null)
returns void language sql security definer set search_path = '' as $f$
  insert into public.notifications (user_id, kind, title, body, link)
  select p_user, p_kind, left(regexp_replace(p_title, '\s+', ' ', 'g'), 200), left(coalesce(p_body, ''), 2000), p_link
  where p_user is not null;
$f$;

create or replace function ghj_private.notify_admins(p_kind text, p_title text, p_body text default '', p_link text default '/admin')
returns void language sql security definer set search_path = '' as $f$
  select ghj_private.notify(id, p_kind, p_title, p_body, p_link) from public.profiles where role = 'admin' and disabled_at is null;
$f$;

/** Trimmed text from a JSON field, or null. Too long is an error, not a silent cut. */
create or replace function ghj_private.txt(p jsonb, p_key text, p_max int, p_required boolean default false, p_label text default null)
returns text language plpgsql stable set search_path = '' as $f$
declare v text := nullif(btrim(p ->> p_key), '');
begin
  if v is null and p_required then perform ghj_private.fail('MISSING_' || upper(p_key), coalesce(p_label, p_key) || ' is required.'); end if;
  if char_length(v) > p_max then
    perform ghj_private.fail('TOO_LONG_' || upper(p_key), coalesce(p_label, p_key) || ' is too long (at most ' || p_max || ' characters).');
  end if;
  return v;
end; $f$;

create or replace function ghj_private.web_address(p_value text, p_label text) returns text
language plpgsql stable set search_path = '' as $f$
begin
  if p_value is not null and p_value !~* '^(https?://|mailto:)[^\s<>"'']+$' then
    perform ghj_private.fail('BAD_LINK', p_label || ' must start with https:// (or mailto: for an email address).');
  end if;
  return p_value;
end; $f$;

create or replace function ghj_private.slug(p_text text) returns text
language sql volatile set search_path = '' as $f$
  select left(coalesce(nullif(btrim(regexp_replace(lower(p_text), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'item'), 60)
    || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
$f$;

create or replace function ghj_private.plan_of(p_type text, p_plan text) returns public.plans
language plpgsql stable security definer set search_path = '' as $f$
declare r public.plans;
begin
  select * into r from public.plans where listing_type = p_type and plan = p_plan and active;
  if not found then perform ghj_private.fail('UNKNOWN_PLAN', 'That plan is not available.'); end if;
  return r;
end; $f$;

create or replace function ghj_private.email_of(p_user uuid) returns text
language sql stable security definer set search_path = '' as $f$
  select email from auth.users where id = p_user;
$f$;

-- ════════════════ Jobs: the existing triggers, corrected ════════════════

-- The free listing stays "one per account" as before. A post paid with a credit, or made by an
-- administrator, is not a free listing, so the one-time limit does not apply to it.
create or replace function public.trg_enforce_job_post_cooldown() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  if coalesce(current_setting('ghj.skip_free_limit', true), '') = 'on' then return new; end if;
  perform public.enforce_action_cooldown('job_post', false);
  return new;
end; $f$;
revoke execute on function public.trg_enforce_job_post_cooldown() from public, anon, authenticated;

-- Approval starts the listing period from the price list (Free 7 days, Standard and Premium 30),
-- as the plan cards say. It used to look for plan names the site never used.
create or replace function public.set_job_expiry() returns trigger language plpgsql set search_path = '' as $f$
begin
  if new.approved = true and old.approved = false then
    new.expires_at := now() + make_interval(days => coalesce(
      (select days from public.plans where listing_type = 'job' and plan = new.plan), 7));
  end if;
  return new;
end; $f$;

-- ════════════════ My account ════════════════

create or replace function public.get_my_account() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  return jsonb_build_object(
    'id', v,
    'email', ghj_private.email_of(v),
    'profile', (select jsonb_build_object('full_name', full_name, 'phone', phone, 'account_type', account_type,
        'email_notices', email_notices, 'is_admin', role = 'admin', 'created_at', created_at) from public.profiles where id = v),
    'company', (select to_jsonb(c) - 'reviewed_by' from public.companies c where owner_id = v),
    'talent', (select to_jsonb(t) - 'reviewed_by' from public.talent_profiles t where owner_id = v),
    'credits_left', (select coalesce(sum(total - used), 0) from public.job_credits
        where user_id = v and (expires_at is null or expires_at > now())),
    'free_job_used', exists (select 1 from public.user_action_limits where user_id = v and action_type = 'job_post'),
    'unread', (select count(*) from public.notifications where user_id = v and read_at is null),
    'mfa', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'settings', (select jsonb_object_agg(key, value) from public.app_settings));
end; $f$;

create or replace function public.update_my_account(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_phone text := ghj_private.txt(p, 'phone', 40);
begin
  if v_phone is not null then
    v_phone := public.ghj_clean_phone(v_phone);
    if v_phone is null or v_phone !~ '^\+[1-9][0-9]{6,14}$' then
      perform ghj_private.fail('BAD_PHONE', 'Please give the phone number with its country code, for example +220 301 2345.');
    end if;
  end if;
  if p ? 'account_type' and p ->> 'account_type' not in ('job_seeker', 'employer') then
    perform ghj_private.fail('BAD_ACCOUNT_TYPE', 'Choose job seeker or employer.');
  end if;
  update public.profiles set
    full_name = case when p ? 'full_name' then ghj_private.txt(p, 'full_name', 120) else full_name end,
    phone = case when p ? 'phone' then v_phone else phone end,
    account_type = coalesce(p ->> 'account_type', account_type),
    email_notices = coalesce((p ->> 'email_notices')::boolean, email_notices),
    updated_at = now()
  where id = v;
  return public.get_my_account();
end; $f$;

-- ════════════════ Companies and talent profiles ════════════════

create or replace function ghj_private.company_fields(p jsonb) returns jsonb
language plpgsql set search_path = '' as $f$
begin
  return jsonb_strip_nulls(jsonb_build_object(
    'name', ghj_private.txt(p, 'name', 120, true, 'Company name'),
    'industry', ghj_private.txt(p, 'industry', 80), 'location', ghj_private.txt(p, 'location', 120),
    'website', ghj_private.web_address(ghj_private.txt(p, 'website', 300), 'Website'),
    'email', ghj_private.txt(p, 'email', 200), 'phone', ghj_private.txt(p, 'phone', 40),
    'size', ghj_private.txt(p, 'size', 40), 'description', ghj_private.txt(p, 'description', 5000),
    'logo_url', ghj_private.web_address(ghj_private.txt(p, 'logo_url', 500), 'Logo address')));
end; $f$;

/** Creates or edits my company. New and rejected profiles wait for review; edits to a live profile
    are kept aside until an administrator approves them, so the live page never shows unchecked text. */
create or replace function public.save_my_company(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); f jsonb := ghj_private.company_fields(p); c public.companies;
begin
  if char_length(f ->> 'name') < 2 then perform ghj_private.fail('MISSING_NAME', 'Company name is required.'); end if;
  select * into c from public.companies where owner_id = v for update;
  if not found then
    insert into public.companies (owner_id, slug, name, industry, location, website, email, phone, size, description, logo_url)
    values (v, ghj_private.slug(f ->> 'name'), f ->> 'name', f ->> 'industry', f ->> 'location', f ->> 'website', f ->> 'email',
      f ->> 'phone', f ->> 'size', f ->> 'description', f ->> 'logo_url') returning * into c;
    update public.profiles set account_type = 'employer' where id = v;
    perform ghj_private.notify_admins('review', 'New company to review: ' || c.name, '', '/admin');
    perform ghj_private.audit(v, 'company.create', 'company', c.id::text);
  elsif c.status = 'approved' then
    update public.companies set pending_change = f, updated_at = now() where id = c.id returning * into c;
    perform ghj_private.notify_admins('review', 'Changes to review: ' || c.name, '', '/admin');
  elsif c.status = 'hidden' then
    perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.');
  else
    update public.companies set name = f ->> 'name', industry = f ->> 'industry', location = f ->> 'location',
      website = f ->> 'website', email = f ->> 'email', phone = f ->> 'phone', size = f ->> 'size',
      description = f ->> 'description', logo_url = f ->> 'logo_url', status = 'pending', review_note = null, updated_at = now()
    where id = c.id returning * into c;
  end if;
  return to_jsonb(c) - 'reviewed_by';
end; $f$;

create or replace function ghj_private.talent_fields(p jsonb) returns jsonb
language plpgsql set search_path = '' as $f$
declare v_skills text[]; v_years int;
begin
  select coalesce(array_agg(left(btrim(s), 60)) filter (where btrim(s) <> ''), '{}') into v_skills
    from jsonb_array_elements_text(case when jsonb_typeof(p -> 'skills') = 'array' then p -> 'skills' else '[]' end) s;
  if cardinality(v_skills) > 40 then perform ghj_private.fail('TOO_MANY_SKILLS', 'Please list at most 40 skills.'); end if;
  v_years := nullif(p ->> 'experience_years', '')::int;
  if v_years < 0 or v_years > 60 then perform ghj_private.fail('BAD_YEARS', 'Years of experience must be between 0 and 60.'); end if;
  if pg_column_size(p -> 'details') > 100000 then perform ghj_private.fail('TOO_LONG_DETAILS', 'The portfolio and history are too long.'); end if;
  return jsonb_build_object(
    'full_name', ghj_private.txt(p, 'full_name', 120, true, 'Full name'),
    'headline', ghj_private.txt(p, 'headline', 160), 'category', ghj_private.txt(p, 'category', 80),
    'location', ghj_private.txt(p, 'location', 120), 'experience_years', v_years, 'skills', to_jsonb(v_skills),
    'bio', ghj_private.txt(p, 'bio', 5000), 'email', ghj_private.txt(p, 'email', 200), 'phone', ghj_private.txt(p, 'phone', 40),
    'details', case when jsonb_typeof(p -> 'details') = 'object' then p -> 'details' else '{}' end);
end; $f$;

create or replace function public.save_my_talent_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); f jsonb := ghj_private.talent_fields(p); t public.talent_profiles; v_skills text[];
begin
  select coalesce(array_agg(s), '{}') into v_skills from jsonb_array_elements_text(f -> 'skills') s;
  select * into t from public.talent_profiles where owner_id = v for update;
  if not found then
    insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, experience_years, skills, bio, email, phone, details)
    values (v, ghj_private.slug(f ->> 'full_name'), f ->> 'full_name', f ->> 'headline', f ->> 'category', f ->> 'location',
      (f ->> 'experience_years')::int, v_skills, f ->> 'bio', f ->> 'email', f ->> 'phone', f -> 'details') returning * into t;
    perform ghj_private.notify_admins('review', 'New talent profile to review: ' || t.full_name, '', '/admin');
    perform ghj_private.audit(v, 'talent.create', 'talent', t.id::text);
  elsif t.status = 'approved' then
    update public.talent_profiles set pending_change = f, updated_at = now() where id = t.id returning * into t;
    perform ghj_private.notify_admins('review', 'Changes to review: ' || t.full_name, '', '/admin');
  elsif t.status = 'hidden' then
    perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.');
  else
    update public.talent_profiles set full_name = f ->> 'full_name', headline = f ->> 'headline', category = f ->> 'category',
      location = f ->> 'location', experience_years = (f ->> 'experience_years')::int, skills = v_skills, bio = f ->> 'bio',
      email = f ->> 'email', phone = f ->> 'phone', details = f -> 'details', status = 'pending', review_note = null, updated_at = now()
    where id = t.id returning * into t;
  end if;
  return to_jsonb(t) - 'reviewed_by';
end; $f$;

/** Hiding or showing my profile takes effect at once: it can only make less public, or restore what was approved. */
create or replace function public.set_my_talent_visibility(p_visible boolean) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); t public.talent_profiles;
begin
  update public.talent_profiles set visibility = case when p_visible then 'public' else 'hidden' end, updated_at = now()
  where owner_id = v returning * into t;
  if not found then perform ghj_private.fail('NOT_FOUND', 'You have no talent profile yet.'); end if;
  return to_jsonb(t) - 'reviewed_by';
end; $f$;

-- ════════════════ Jobs ════════════════

create or replace function ghj_private.job_fields(p jsonb) returns jsonb
language plpgsql stable set search_path = '' as $f$
declare v_deadline date; v_mode text := coalesce(nullif(p ->> 'application_mode', ''), 'external'); v_apply text; v_email text;
begin
  if p ->> 'deadline' is not null and p ->> 'deadline' <> '' then
    begin v_deadline := (p ->> 'deadline')::date;
    exception when others then perform ghj_private.fail('BAD_DEADLINE', 'The closing date is not a date.'); end;
    if v_deadline < current_date then perform ghj_private.fail('BAD_DEADLINE', 'The closing date has already passed.'); end if;
  end if;
  if v_mode not in ('external', 'platform', 'both') then perform ghj_private.fail('BAD_MODE', 'Choose how people should apply.'); end if;
  v_apply := ghj_private.web_address(ghj_private.txt(p, 'apply_url', 500), 'Application link');
  v_email := ghj_private.txt(p, 'email', 200, true, 'Contact email');
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform ghj_private.fail('BAD_EMAIL', 'Please give a valid contact email.'); end if;
  return jsonb_build_object(
    'title', ghj_private.txt(p, 'title', 120, true, 'Job title'), 'company', ghj_private.txt(p, 'company', 120),
    'email', v_email, 'location', ghj_private.txt(p, 'location', 120), 'type', coalesce(ghj_private.txt(p, 'type', 40), 'Full Time'),
    'description', ghj_private.txt(p, 'description', 8000), 'requirements', ghj_private.txt(p, 'requirements', 8000),
    'salary', ghj_private.txt(p, 'salary', 120), 'deadline', v_deadline::text, 'experience', ghj_private.txt(p, 'experience', 120),
    'industry', ghj_private.txt(p, 'industry', 80), 'category', ghj_private.txt(p, 'category', 80),
    'website', ghj_private.web_address(ghj_private.txt(p, 'website', 300), 'Website'), 'apply_url', v_apply,
    'perks', ghj_private.txt(p, 'perks', 2000), 'logo_url', ghj_private.web_address(ghj_private.txt(p, 'logo_url', 500), 'Logo address'),
    'application_mode', v_mode);
end; $f$;

/** Posts a job for review. Free: one per account, as before. Standard or Premium: uses one job credit. */
create or replace function public.submit_job(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare
  v uuid := ghj_private.me(); f jsonb := ghj_private.job_fields(p); v_plan text := coalesce(nullif(p ->> 'plan', ''), 'free');
  c public.companies; v_credit uuid; j public.jobs; v_admin boolean := ghj_private.is_admin(v);
begin
  if not ghj_private.setting_on('platform_submissions') then
    perform ghj_private.fail('SUBMISSIONS_OFF', 'Online posting is paused. Please send your job on WhatsApp.');
  end if;
  perform ghj_private.plan_of('job', v_plan);
  select * into c from public.companies where owner_id = v;
  if coalesce(c.name, f ->> 'company') is null then perform ghj_private.fail('MISSING_COMPANY', 'Company name is required.'); end if;
  if f ->> 'application_mode' = 'external' and f ->> 'apply_url' is null then
    f := jsonb_set(f, '{application_mode}', '"both"'); -- no outside link: people apply here, or by the email given
  end if;
  if v_plan <> 'free' then
    select id into v_credit from public.job_credits
      where user_id = v and used < total and (expires_at is null or expires_at > now()) and (plan is null or plan = v_plan)
      order by expires_at nulls last, created_at limit 1 for update;
    if v_credit is null then
      perform ghj_private.fail('PAYMENT_REQUIRED', 'You have no ' || (select label from public.plans where listing_type = 'job' and plan = v_plan)
        || ' posts left. Buy the plan first, or post the free listing.');
    end if;
    update public.job_credits set used = used + 1 where id = v_credit;
  end if;
  if v_credit is not null or v_admin then perform set_config('ghj.skip_free_limit', 'on', true); end if;
  insert into public.jobs (title, company, email, location, type, description, requirements, salary, deadline, experience,
    industry, category, website, apply_url, perks, logo_url, application_mode, plan, approved, rejected, payment_verified,
    owner_id, company_id, slug, credit_id, source, submitted_at)
  values (f ->> 'title', coalesce(c.name, f ->> 'company'), f ->> 'email', f ->> 'location', f ->> 'type', f ->> 'description',
    f ->> 'requirements', f ->> 'salary', f ->> 'deadline', f ->> 'experience', f ->> 'industry', f ->> 'category', f ->> 'website',
    f ->> 'apply_url', f ->> 'perks', coalesce(f ->> 'logo_url', c.logo_url), f ->> 'application_mode', v_plan, false, false,
    v_credit is not null, v, c.id, ghj_private.slug(f ->> 'title'), v_credit, case when v_admin then 'admin' else 'web' end, now())
  returning * into j;
  perform set_config('ghj.skip_free_limit', '', true);
  perform ghj_private.notify_admins('review', 'New job to review: ' || j.title, j.company, '/admin');
  perform ghj_private.audit(v, 'job.create', 'job', j.id::text, jsonb_build_object('plan', v_plan, 'credit', v_credit));
  return jsonb_build_object('id', j.id, 'slug', j.slug, 'status', 'pending', 'plan', v_plan);
end; $f$;

create or replace function ghj_private.own_job(p_id uuid) returns public.jobs
language plpgsql security definer set search_path = '' as $f$
declare j public.jobs;
begin
  select * into j from public.jobs where id = p_id and owner_id = ghj_private.me() and deleted_at is null for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Job not found.'); end if;
  return j;
end; $f$;

create or replace function public.update_my_job(p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare j public.jobs := ghj_private.own_job(p_id); f jsonb := ghj_private.job_fields(p);
begin
  if j.closed_at is not null then perform ghj_private.fail('CLOSED', 'This job is closed.'); end if;
  if j.company_id is not null then f := jsonb_set(f, '{company}', to_jsonb(j.company)); end if;
  if j.approved then
    update public.jobs set pending_change = f, updated_at = now() where id = j.id;
    perform ghj_private.notify_admins('review', 'Changes to review: ' || j.title, j.company, '/admin');
    return jsonb_build_object('id', j.id, 'status', 'change_pending');
  end if;
  update public.jobs set title = f ->> 'title', company = coalesce(f ->> 'company', company), email = f ->> 'email',
    location = f ->> 'location', type = f ->> 'type', description = f ->> 'description', requirements = f ->> 'requirements',
    salary = f ->> 'salary', deadline = f ->> 'deadline', experience = f ->> 'experience', industry = f ->> 'industry',
    category = f ->> 'category', website = f ->> 'website', apply_url = f ->> 'apply_url', perks = f ->> 'perks',
    logo_url = coalesce(f ->> 'logo_url', logo_url), application_mode = f ->> 'application_mode',
    rejected = false, review_note = null, updated_at = now()
  where id = j.id;
  return jsonb_build_object('id', j.id, 'status', 'pending');
end; $f$;

create or replace function public.cancel_my_job_change(p_id uuid) returns void
language sql security definer set search_path = '' as $f$
  update public.jobs set pending_change = null where id = (ghj_private.own_job(p_id)).id;
$f$;

create or replace function public.close_my_job(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $f$
declare j public.jobs := ghj_private.own_job(p_id);
begin
  update public.jobs set closed_at = coalesce(closed_at, now()), pending_change = null, updated_at = now() where id = j.id;
  perform ghj_private.audit(j.owner_id, 'job.close', 'job', j.id::text);
end; $f$;

/** A job with no applications is deleted. One with applications is taken down and kept, so applicants keep their history. */
create or replace function public.delete_my_job(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $f$
declare j public.jobs := ghj_private.own_job(p_id); a record;
begin
  if not exists (select 1 from public.applications where job_id = j.id) then
    delete from public.jobs where id = j.id;
    perform ghj_private.audit(j.owner_id, 'job.delete', 'job', j.id::text, jsonb_build_object('title', j.title));
    return 'deleted';
  end if;
  for a in update public.applications set status = 'rejected', updated_at = now()
      where job_id = j.id and status not in ('hired', 'rejected', 'withdrawn') returning id, applicant_id loop
    insert into public.application_events (application_id, status, note, actor_id) values (a.id, 'rejected', 'The employer removed this job.', j.owner_id);
    perform ghj_private.notify(a.applicant_id, 'application', 'A job you applied for was removed: ' || j.title, '', '/dashboard');
  end loop;
  update public.jobs set approved = false, deleted_at = now(), closed_at = coalesce(closed_at, now()), pending_change = null where id = j.id;
  update public.reports set status = 'resolved', note = 'The employer removed the job', decided_at = now()
    where target_type = 'job' and target_id = j.id::text and status = 'open';
  perform ghj_private.audit(j.owner_id, 'job.remove', 'job', j.id::text, jsonb_build_object('title', j.title));
  return 'removed';
end; $f$;

create or replace function public.get_my_jobs() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', j.id, 'slug', j.slug, 'title', j.title, 'company', j.company, 'plan', j.plan, 'location', j.location,
    'type', j.type, 'deadline', j.deadline, 'application_mode', j.application_mode, 'apply_url', j.apply_url,
    'email', j.email, 'description', j.description, 'requirements', j.requirements, 'salary', j.salary,
    'experience', j.experience, 'industry', j.industry, 'category', j.category, 'website', j.website, 'perks', j.perks,
    'status', case when j.closed_at is not null then 'closed' when j.approved and j.expires_at < now() then 'expired'
      when j.approved then 'live' when j.rejected then 'rejected' else 'pending' end,
    'review_note', j.review_note, 'change_pending', j.pending_change is not null, 'expires_at', j.expires_at,
    'submitted_at', j.submitted_at,
    'applications', (select jsonb_build_object('total', count(*) filter (where a.status <> 'withdrawn'),
        'new', count(*) filter (where a.status = 'submitted')) from public.applications a where a.job_id = j.id))
    order by j.submitted_at desc), '[]')
  from public.jobs j where j.owner_id = ghj_private.me() and j.deleted_at is null;
$f$;

-- ════════════════ Files (CVs). The bytes are in the private-documents bucket; see 09_storage.sql. ════════════════

create or replace function public.register_document(p_path text, p_file_name text, p_mime text, p_size int, p_kind text default 'cv')
returns jsonb language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); d public.documents;
begin
  if split_part(p_path, '/', 1) <> v::text or p_path like '%..%' then perform ghj_private.fail('BAD_PATH', 'That file is not yours.'); end if;
  if not exists (select 1 from storage.objects where bucket_id = 'private-documents' and name = p_path) then
    perform ghj_private.fail('NO_FILE', 'The upload did not finish. Please try again.');
  end if;
  if (select count(*) from public.documents where owner_id = v) >= 20 then
    perform ghj_private.fail('TOO_MANY_FILES', 'You can keep 20 files. Please delete one first.');
  end if;
  insert into public.documents (owner_id, path, file_name, mime_type, size_bytes, kind)
  values (v, p_path, left(btrim(p_file_name), 200), p_mime, p_size, coalesce(p_kind, 'cv')) returning * into d;
  return to_jsonb(d);
end; $f$;

create or replace function public.list_my_documents() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(to_jsonb(d) order by d.created_at desc), '[]') from public.documents d where owner_id = ghj_private.me();
$f$;

/** Removes the record of a file. The page deletes the file itself from storage first.
    A CV that an employer is still considering cannot be removed. */
create or replace function public.delete_my_document(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_path text;
begin
  if exists (select 1 from public.applications where document_id = p_id and applicant_id = v
             and status not in ('withdrawn', 'rejected', 'hired')) then
    perform ghj_private.fail('IN_USE', 'This CV is part of an open application. Withdraw the application first.');
  end if;
  delete from public.documents where id = p_id and owner_id = v returning path into v_path;
  if v_path is null then perform ghj_private.fail('NOT_FOUND', 'File not found.'); end if;
  return v_path;
end; $f$;

/** The storage path of a file I may open: my own, an applicant's CV for my job, or any file for an administrator. */
create or replace function public.document_path(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_path text; v_owner uuid;
begin
  select d.path, d.owner_id into v_path, v_owner from public.documents d where d.id = p_id and (d.owner_id = v or ghj_private.is_admin(v)
    or exists (select 1 from public.applications a join public.jobs j on j.id = a.job_id
               where a.document_id = d.id and j.owner_id = v and a.status <> 'withdrawn'));
  if v_path is null then perform ghj_private.fail('NOT_FOUND', 'File not found.'); end if;
  -- An employer or administrator opening someone's CV is recorded; the owner opening their own is not.
  if v_owner <> v then perform ghj_private.audit(v, 'document.open', 'document', p_id::text, jsonb_build_object('owner', v_owner)); end if;
  return v_path;
end; $f$;

-- ════════════════ Applications ════════════════

create or replace function public.apply_to_job(p_job uuid, p_document uuid, p_cover_letter text default '') returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); j public.jobs; a public.applications;
begin
  if not ghj_private.setting_on('platform_applications') then
    perform ghj_private.fail('APPLICATIONS_OFF', 'Applying on GamHub Jobs is paused. Please use the instructions on the job page.');
  end if;
  select * into j from public.jobs where id = p_job and approved and not rejected and deleted_at is null;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Job not found.'); end if;
  if j.closed_at is not null or j.expires_at < now() or (j.deadline ~ '^\d{4}-\d{2}-\d{2}$' and j.deadline::date < current_date) then
    perform ghj_private.fail('JOB_CLOSED', 'Applications for this job have closed.');
  end if;
  if j.owner_id is null or j.application_mode = 'external' then
    perform ghj_private.fail('APPLY_EXTERNALLY', 'Please apply using the instructions on the job page.');
  end if;
  if j.owner_id = v then perform ghj_private.fail('OWN_JOB', 'You cannot apply for your own job.'); end if;
  if not exists (select 1 from public.documents where id = p_document and owner_id = v) then
    perform ghj_private.fail('CV_REQUIRED', 'Please choose one of your uploaded CVs.');
  end if;
  if char_length(p_cover_letter) > 6000 then perform ghj_private.fail('TOO_LONG_COVER_LETTER', 'The cover letter is too long.'); end if;
  -- Applying again after withdrawing reopens the same application.
  update public.applications set status = 'submitted', document_id = p_document, cover_letter = coalesce(p_cover_letter, ''), updated_at = now()
    where job_id = j.id and applicant_id = v and status = 'withdrawn' returning * into a;
  if not found then
    begin
      insert into public.applications (job_id, applicant_id, document_id, cover_letter)
      values (j.id, v, p_document, coalesce(p_cover_letter, '')) returning * into a;
    exception when unique_violation then
      perform ghj_private.fail('ALREADY_APPLIED', 'You have already applied for this job.');
    end;
  end if;
  insert into public.application_events (application_id, status, actor_id) values (a.id, 'submitted', v);
  perform ghj_private.notify(j.owner_id, 'application', 'New application for ' || j.title, '', '/dashboard');
  return jsonb_build_object('id', a.id, 'status', a.status);
end; $f$;

create or replace function public.withdraw_my_application(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  update public.applications set status = 'withdrawn', updated_at = now()
    where id = p_id and applicant_id = v and status not in ('withdrawn', 'hired', 'rejected');
  if not found then perform ghj_private.fail('NOT_FOUND', 'Active application not found.'); end if;
  insert into public.application_events (application_id, status, actor_id) values (p_id, 'withdrawn', v);
end; $f$;

create or replace function public.get_my_applications() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'status', a.status, 'created_at', a.created_at, 'updated_at', a.updated_at,
    'job', jsonb_build_object('id', j.id, 'slug', j.slug, 'title', j.title, 'company', j.company, 'location', j.location,
      'closed', j.closed_at is not null or j.deleted_at is not null),
    'document', (select jsonb_build_object('id', d.id, 'file_name', d.file_name) from public.documents d where d.id = a.document_id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'note', e.note, 'at', e.created_at) order by e.created_at), '[]')
                from public.application_events e where e.application_id = a.id))
    order by a.created_at desc), '[]')
  from public.applications a join public.jobs j on j.id = a.job_id where a.applicant_id = ghj_private.me();
$f$;

/** Applications for one of my jobs (or any job, for an administrator). Withdrawn ones are left out. */
create or replace function public.get_job_applicants(p_job uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if not exists (select 1 from public.jobs where id = p_job and (owner_id = v or ghj_private.is_admin(v))) then
    perform ghj_private.fail('NOT_FOUND', 'Job not found.');
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'status', a.status, 'created_at', a.created_at, 'cover_letter', a.cover_letter, 'employer_note', a.employer_note,
    'applicant', jsonb_build_object('name', p.full_name, 'email', ghj_private.email_of(a.applicant_id), 'phone', p.phone,
      'talent_slug', (select t.slug from public.talent_profiles t where t.owner_id = a.applicant_id and t.status = 'approved')),
    'document', (select jsonb_build_object('id', d.id, 'file_name', d.file_name, 'scan_status', d.scan_status) from public.documents d where d.id = a.document_id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'note', e.note, 'at', e.created_at) order by e.created_at), '[]')
                from public.application_events e where e.application_id = a.id))
    order by a.created_at desc), '[]')
    from public.applications a left join public.profiles p on p.id = a.applicant_id
    where a.job_id = p_job and a.status <> 'withdrawn');
end; $f$;

create or replace function ghj_private.employer_application(p_id uuid) returns public.applications
language plpgsql security definer set search_path = '' as $f$
declare a public.applications;
begin
  select a2.* into a from public.applications a2 join public.jobs j on j.id = a2.job_id
    where a2.id = p_id and j.owner_id = ghj_private.me() for update of a2;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Application not found.'); end if;
  return a;
end; $f$;

/** The employer moves an application on. The message, if any, is shown to the candidate. */
create or replace function public.set_application_status(p_id uuid, p_status text, p_message text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare a public.applications := ghj_private.employer_application(p_id); v_title text;
begin
  if p_status not in ('submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected') then
    perform ghj_private.fail('BAD_STATUS', 'Unknown status.');
  end if;
  if a.status = 'withdrawn' then perform ghj_private.fail('WITHDRAWN', 'The candidate has withdrawn this application.'); end if;
  if char_length(p_message) > 2000 then perform ghj_private.fail('TOO_LONG_MESSAGE', 'The message is too long.'); end if;
  update public.applications set status = p_status, updated_at = now() where id = a.id;
  insert into public.application_events (application_id, status, note, actor_id) values (a.id, p_status, coalesce(p_message, ''), auth.uid());
  if a.status <> p_status then
    select title into v_title from public.jobs where id = a.job_id;
    perform ghj_private.notify(a.applicant_id, 'application', 'Your application for ' || v_title || ' is now: ' || replace(p_status, '_', ' '),
      coalesce(p_message, ''), '/dashboard');
  end if;
end; $f$;

/** A private note: the candidate never sees it. */
create or replace function public.set_application_note(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $f$
declare a public.applications := ghj_private.employer_application(p_id);
begin
  if char_length(p_note) > 2000 then perform ghj_private.fail('TOO_LONG_NOTE', 'The note is too long.'); end if;
  update public.applications set employer_note = coalesce(p_note, ''), updated_at = now() where id = a.id;
end; $f$;

create or replace function public.get_my_company_stats() returns jsonb
language sql stable security definer set search_path = '' as $f$
  with mine as (select id, title, approved, rejected, closed_at, expires_at from public.jobs where owner_id = ghj_private.me() and deleted_at is null),
       apps as (select a.* from public.applications a join mine on mine.id = a.job_id where a.status <> 'withdrawn')
  select jsonb_build_object(
    'jobs', jsonb_build_object('total', (select count(*) from mine),
      'live', (select count(*) from mine where approved and closed_at is null and (expires_at is null or expires_at > now())),
      'pending', (select count(*) from mine where not approved and not rejected)),
    'applications', (select count(*) from apps),
    'by_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from apps group by status) s),
    'per_job', (select coalesce(jsonb_agg(jsonb_build_object('title', m.title, 'applications',
        (select count(*) from apps where apps.job_id = m.id),
        'hired', (select count(*) from apps where apps.job_id = m.id and apps.status = 'hired'))), '[]') from mine m));
$f$;

-- ════════════════ Saved jobs and saved documents ════════════════

create or replace function public.save_job(p_ref text, p_title text default null) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if p_ref is null or char_length(p_ref) not between 1 and 100 then perform ghj_private.fail('BAD_JOB', 'Unknown job.'); end if;
  if (select count(*) from public.saved_jobs where user_id = v) >= 300 then perform ghj_private.fail('TOO_MANY', 'You can save 300 jobs.'); end if;
  insert into public.saved_jobs (user_id, job_ref, title) values (v, p_ref, left(p_title, 200)) on conflict do nothing;
end; $f$;

create or replace function public.unsave_job(p_ref text) returns void
language sql security definer set search_path = '' as $f$
  delete from public.saved_jobs where user_id = ghj_private.me() and job_ref = p_ref;
$f$;

create or replace function public.get_saved_jobs() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('job_ref', job_ref, 'title', title, 'saved_at', created_at) order by created_at desc), '[]')
  from public.saved_jobs where user_id = ghj_private.me();
$f$;

create or replace function public.save_my_document(p_kind text, p_title text, p_data jsonb, p_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); d public.saved_documents;
begin
  if p_kind not in ('cv', 'cover_letter') then perform ghj_private.fail('BAD_KIND', 'Unknown document type.'); end if;
  if pg_column_size(p_data) > 200000 then perform ghj_private.fail('TOO_BIG', 'This document is too large to save.'); end if;
  if p_id is null then
    if (select count(*) from public.saved_documents where owner_id = v) >= 50 then perform ghj_private.fail('TOO_MANY', 'You can keep 50 saved documents.'); end if;
    insert into public.saved_documents (owner_id, kind, title, data) values (v, p_kind, left(btrim(p_title), 120), p_data) returning * into d;
  else
    update public.saved_documents set title = left(btrim(p_title), 120), data = p_data, updated_at = now()
      where id = p_id and owner_id = v returning * into d;
    if not found then perform ghj_private.fail('NOT_FOUND', 'Document not found.'); end if;
  end if;
  return jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'updated_at', d.updated_at);
end; $f$;

create or replace function public.list_my_saved_documents() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(to_jsonb(d) - 'owner_id' order by d.updated_at desc), '[]') from public.saved_documents d where owner_id = ghj_private.me();
$f$;

create or replace function public.delete_my_saved_document(p_id uuid) returns void
language sql security definer set search_path = '' as $f$
  delete from public.saved_documents where id = p_id and owner_id = ghj_private.me();
$f$;

-- ════════════════ Notices, reports, service requests ════════════════

create or replace function public.get_my_notifications(p_limit int default 30) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'title', title, 'body', body, 'link', link,
    'read', read_at is not null, 'created_at', created_at) order by created_at desc), '[]')
  from (select * from public.notifications where user_id = ghj_private.me() order by created_at desc limit least(greatest(p_limit, 1), 100)) n;
$f$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = '' as $f$
  update public.notifications set read_at = now()
  where user_id = ghj_private.me() and read_at is null and (p_ids is null or id = any(p_ids));
$f$;

create or replace function public.report_content(p_type text, p_target text, p_reason text, p_detail text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if (select count(*) from public.reports where reporter_id = v and created_at > now() - interval '1 day') >= 10 then
    perform ghj_private.fail('TOO_MANY', 'You have sent many reports today. Please try again tomorrow.');
  end if;
  -- A listing of ours that is not public (in review, rejected, removed) cannot be reported. Static listings have text ids.
  if p_target ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and (
      (p_type = 'job' and exists (select 1 from public.jobs where id = p_target::uuid and not (approved and not rejected and deleted_at is null)))
      or (p_type = 'company' and exists (select 1 from public.companies where id = p_target::uuid and status <> 'approved'))
      or (p_type = 'talent' and exists (select 1 from public.talent_profiles where id = p_target::uuid and status <> 'approved'))) then
    perform ghj_private.fail('NOT_PUBLIC', 'Only published listings can be reported.');
  end if;
  insert into public.reports (reporter_id, target_type, target_id, reason, detail)
  values (v, p_type, left(p_target, 100), p_reason, left(coalesce(p_detail, ''), 2000));
  perform ghj_private.notify_admins('report', 'New report: ' || p_type || ' (' || replace(p_reason, '_', ' ') || ')', '', '/admin');
exception
  when unique_violation then perform ghj_private.fail('ALREADY_REPORTED', 'You have already reported this. We will look at it.');
  when check_violation then perform ghj_private.fail('BAD_REPORT', 'Please choose a reason.');
end; $f$;

create or replace function public.request_service(p_service text, p_message text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); r public.service_requests;
begin
  if (select count(*) from public.service_requests where requester_id = v and status = 'new') >= 3 then
    perform ghj_private.fail('TOO_MANY', 'You already have open requests. We will contact you.');
  end if;
  insert into public.service_requests (requester_id, company_id, service, message)
  values (v, (select id from public.companies where owner_id = v), p_service, btrim(p_message)) returning * into r;
  perform ghj_private.notify_admins('service', 'New service request: social media', '', '/admin');
  return jsonb_build_object('id', r.id, 'status', r.status);
exception when check_violation then
  perform ghj_private.fail('BAD_REQUEST', 'Please describe what you need in at least 10 characters.');
end; $f$;

create or replace function public.get_my_service_requests() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'service', service, 'message', message, 'status', status, 'created_at', created_at)
    order by created_at desc), '[]') from public.service_requests where requester_id = ghj_private.me();
$f$;

-- ════════════════ Payments ════════════════

/** The one place a payment becomes "paid", and everything it unlocks happens in the same step.
    Repeating it, or racing it from two places, can never grant a plan twice. */
create or replace function ghj_private.activate_payment(p_id uuid, p_provider text, p_reference text, p_actor uuid)
returns public.payments language plpgsql security definer set search_path = '' as $f$
declare pay public.payments; pl public.plans; v_now timestamptz := now();
begin
  select * into pay from public.payments where id = p_id for update;
  if not found or pay.status <> 'pending' or pay.user_id is null then
    perform ghj_private.fail('ALREADY_PROCESSED', 'This payment was already processed or no longer exists.');
  end if;
  pl := ghj_private.plan_of(pay.listing_type, pay.plan);
  if pay.listing_type = 'company' then
    update public.companies set plan = pay.plan, featured = pl.featured,
      expires_at = case when approved_at is not null then v_now + make_interval(days => pl.days) else expires_at end, updated_at = v_now
    where id = pay.target_id and owner_id = pay.user_id;
    if not found then perform ghj_private.fail('LISTING_GONE', 'The company profile for this payment no longer exists. Cancel the payment instead.'); end if;
  elsif pay.listing_type = 'talent' then
    update public.talent_profiles set plan = pay.plan, featured = pl.featured,
      expires_at = case when approved_at is not null then v_now + make_interval(days => pl.days) else expires_at end, updated_at = v_now
    where id = pay.target_id and owner_id = pay.user_id;
    if not found then perform ghj_private.fail('LISTING_GONE', 'The talent profile for this payment no longer exists. Cancel the payment instead.'); end if;
  end if;
  begin
    update public.payments set status = 'paid', verified = true, paid_at = v_now, provider = p_provider, reference = p_reference,
      modempay_ref = case when p_provider = 'modempay' then p_reference else modempay_ref end,
      confirmed_by = p_actor, problem = null, updated_at = v_now
    where id = p_id returning * into pay;
  exception when unique_violation then
    perform ghj_private.fail('DUPLICATE_REFERENCE', 'That reference was already used for another payment.');
  end;
  if pl.job_posts > 0 then
    insert into public.job_credits (user_id, payment_id, plan, total, expires_at)
    values (pay.user_id, pay.id, pay.plan, pl.job_posts,
      case when pay.listing_type = 'company' then v_now + make_interval(days => pl.days) end);
  end if;
  perform ghj_private.notify(pay.user_id, 'payment', 'Payment received: ' || pl.label,
    'Thank you. Your receipt is under Payments in your dashboard.', '/dashboard?tab=payments');
  perform ghj_private.audit(p_actor, 'payment.confirm', 'payment', pay.id::text,
    jsonb_build_object('provider', p_provider, 'reference', p_reference, 'amount', pay.amount));
  return pay;
end; $f$;

/** An order to pay, online or by arrangement. Asking twice gives the same order. The price comes from the price list only. */
create or replace function public.create_payment_order(p_type text, p_plan text, p_target uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); pl public.plans := ghj_private.plan_of(p_type, p_plan); pay public.payments;
begin
  if pl.price <= 0 then perform ghj_private.fail('FREE_PLAN', 'This plan is free: no payment is needed.'); end if;
  if not (ghj_private.setting_on('manual_payments') or ghj_private.setting_on('online_payments')) then
    perform ghj_private.fail('PAYMENTS_OFF', 'Payments are paused. Please contact us on WhatsApp.');
  end if;
  if p_type = 'company' then
    select id into p_target from public.companies where owner_id = v;
    if p_target is null then perform ghj_private.fail('NO_LISTING', 'Create your company profile first.'); end if;
  elsif p_type = 'talent' then
    select id into p_target from public.talent_profiles where owner_id = v;
    if p_target is null then perform ghj_private.fail('NO_LISTING', 'Create your talent profile first.'); end if;
  else p_target := null;
  end if;
  select * into pay from public.payments where user_id = v and listing_type = p_type and plan = p_plan and status = 'pending'
    and target_id is not distinct from p_target;
  if not found then
    begin
      insert into public.payments (user_id, email, amount, currency, payment_type, listing_type, plan, target_id, status, provider)
      values (v, ghj_private.email_of(v), pl.price, pl.currency, p_type, p_type, p_plan, p_target, 'pending', 'manual') returning * into pay;
    exception when unique_violation then
      select * into pay from public.payments where user_id = v and listing_type = p_type and plan = p_plan and status = 'pending'
        and target_id is not distinct from p_target;
    end;
  end if;
  return jsonb_build_object('id', pay.id, 'amount', pay.amount, 'currency', pay.currency, 'label', pl.label, 'listing_type', p_type,
    'plan', p_plan, 'status', pay.status, 'code', 'GHJ-' || upper(substr(replace(pay.id::text, '-', ''), 1, 8)),
    'online', ghj_private.setting_on('online_payments'), 'manual', ghj_private.setting_on('manual_payments'));
end; $f$;

create or replace function public.cancel_my_payment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $f$
begin
  update public.payments set status = 'cancelled', updated_at = now() where id = p_id and user_id = ghj_private.me() and status = 'pending';
  if not found then perform ghj_private.fail('NOT_PENDING', 'Only an unpaid order can be cancelled.'); end if;
end; $f$;

create or replace function public.get_my_payments() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select jsonb_build_object(
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'amount', p.amount, 'currency', p.currency,
        'listing_type', p.listing_type, 'plan', p.plan, 'label', pl.label, 'status', p.status, 'provider', p.provider,
        'refunded_amount', p.refunded_amount, 'created_at', p.created_at, 'paid_at', p.paid_at,
        'code', 'GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8))) order by p.created_at desc), '[]')
      from public.payments p left join public.plans pl on pl.listing_type = p.listing_type and pl.plan = p.plan
      where p.user_id = ghj_private.me() and p.listing_type is not null),
    'credits', (select coalesce(jsonb_agg(jsonb_build_object('plan', plan, 'total', total, 'left', total - used,
        'expires_at', expires_at, 'note', note) order by created_at desc), '[]') from public.job_credits where user_id = ghj_private.me()),
    'subscriptions', jsonb_strip_nulls(jsonb_build_object(
      'company', (select jsonb_build_object('plan', plan, 'status', status, 'expires_at', expires_at, 'featured', featured)
                  from public.companies where owner_id = ghj_private.me()),
      'talent', (select jsonb_build_object('plan', plan, 'status', status, 'expires_at', expires_at, 'featured', featured)
                 from public.talent_profiles where owner_id = ghj_private.me()))));
$f$;

/** Receipt for a paid order: for its payer or an administrator. */
create or replace function public.get_receipt(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); r jsonb;
begin
  select jsonb_build_object('number', 'GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8)), 'paid_at', p.paid_at,
    'payer', coalesce(pr.full_name, ''), 'email', ghj_private.email_of(p.user_id), 'item', pl.label || ' (' || p.listing_type || ')',
    'amount', p.amount, 'currency', p.currency, 'refunded_amount', p.refunded_amount, 'status', p.status,
    'method', case p.provider when 'modempay' then 'ModemPay' else 'Paid by arrangement with GamHub Jobs' end, 'reference', p.reference)
  into r
  from public.payments p left join public.plans pl on pl.listing_type = p.listing_type and pl.plan = p.plan
    left join public.profiles pr on pr.id = p.user_id
  where p.id = p_id and (p.user_id = v or ghj_private.is_admin(v)) and p.status in ('paid', 'refunded', 'partially_refunded');
  if r is null then perform ghj_private.fail('NOT_FOUND', 'Receipt not found.'); end if;
  return r;
end; $f$;

-- ════════════════ Administrators ════════════════

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
begin
  perform ghj_private.admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'employers', (select count(*) from public.profiles where account_type = 'employer'),
    'job_seekers', (select count(*) from public.profiles where account_type = 'job_seeker'),
    'suspended', (select count(*) from public.profiles where disabled_at is not null),
    'jobs', jsonb_build_object('pending', (select count(*) from public.jobs where not approved and not rejected and deleted_at is null),
      'changes', (select count(*) from public.jobs where pending_change is not null),
      'live', (select count(*) from public.jobs where approved and not rejected and closed_at is null and (expires_at is null or expires_at > now()))),
    'companies', jsonb_build_object('pending', (select count(*) from public.companies where status = 'pending' or pending_change is not null),
      'approved', (select count(*) from public.companies where status = 'approved')),
    'talent', jsonb_build_object('pending', (select count(*) from public.talent_profiles where status = 'pending' or pending_change is not null),
      'approved', (select count(*) from public.talent_profiles where status = 'approved')),
    'applications', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.applications group by status) s),
    'payments', jsonb_build_object('pending', (select count(*) from public.payments where status = 'pending' and listing_type is not null),
      'problems', (select count(*) from public.payments where problem is not null),
      'paid_this_month', (select coalesce(sum(amount - refunded_amount), 0) from public.payments
        where status in ('paid', 'partially_refunded') and paid_at >= date_trunc('month', now()))),
    'reports_open', (select count(*) from public.reports where status = 'open'),
    'service_requests_new', (select count(*) from public.service_requests where status = 'new'),
    'jobs_by_month', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'jobs', n) order by m), '[]')
      from (select to_char(date_trunc('month', submitted_at), 'YYYY-MM') m, count(*) n from public.jobs
            where submitted_at > now() - interval '12 months' group by 1) x));
end; $f$;

/** One list for each admin tab. p_status and p_search narrow it; at most 500 rows a call. */
create or replace function public.admin_list(p_kind text, p_status text default null, p_search text default null,
  p_limit int default 100, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare q text := '%' || coalesce(p_search, '') || '%'; n int := least(greatest(p_limit, 1), 500); o int := greatest(p_offset, 0); r jsonb;
begin
  perform ghj_private.admin();
  if p_kind = 'users' then
    select jsonb_agg(x) into r from (select p.id, u.email, p.full_name, p.phone, p.role, p.account_type, p.disabled_at, p.created_at,
        (select coalesce(sum(total - used), 0) from public.job_credits c where c.user_id = p.id) credits_left
      from public.profiles p join auth.users u on u.id = p.id
      where (u.email ilike q or coalesce(p.full_name, '') ilike q)
        and (p_status is null or (p_status = 'suspended' and p.disabled_at is not null) or p.account_type = p_status or p.role = p_status)
      order by p.created_at desc nulls last limit n offset o) x;
  elsif p_kind = 'jobs' then
    select jsonb_agg(x) into r from (select j.id, j.slug, j.title, j.company, j.email, j.location, j.plan, j.approved, j.rejected,
        j.closed_at, j.deleted_at, j.expires_at, j.submitted_at, j.updated_at, j.review_note, j.pending_change, j.application_mode, j.source,
        j.owner_id, ghj_private.email_of(j.owner_id) owner_email, j.description, j.requirements, j.apply_url, j.deadline,
        case when j.deleted_at is not null then 'removed' when j.closed_at is not null then 'closed' when j.approved then 'live'
          when j.rejected then 'rejected' else 'pending' end status,
        (select count(*) from public.applications a where a.job_id = j.id) applications
      from public.jobs j where (j.title ilike q or j.company ilike q)
        and (p_status is null or (p_status = 'pending' and not j.approved and not j.rejected and j.deleted_at is null)
          or (p_status = 'changes' and j.pending_change is not null) or (p_status = 'live' and j.approved)
          or (p_status = 'rejected' and j.rejected))
      order by j.submitted_at desc limit n offset o) x;
  elsif p_kind = 'companies' then
    select jsonb_agg(to_jsonb(c) || jsonb_build_object('owner_email', ghj_private.email_of(c.owner_id))) into r
    from (select * from public.companies where (name ilike q) and (p_status is null or status = p_status
          or (p_status = 'changes' and pending_change is not null)) order by created_at desc limit n offset o) c;
  elsif p_kind = 'talent' then
    select jsonb_agg(to_jsonb(t) || jsonb_build_object('owner_email', ghj_private.email_of(t.owner_id))) into r
    from (select * from public.talent_profiles where (full_name ilike q) and (p_status is null or status = p_status
          or (p_status = 'changes' and pending_change is not null)) order by created_at desc limit n offset o) t;
  elsif p_kind = 'applications' then
    select jsonb_agg(x) into r from (select a.id, a.status, a.created_at, j.title job_title, j.company,
        ghj_private.email_of(a.applicant_id) applicant_email
      from public.applications a join public.jobs j on j.id = a.job_id
      where (j.title ilike q or j.company ilike q) and (p_status is null or a.status = p_status)
      order by a.created_at desc limit n offset o) x;
  elsif p_kind = 'payments' then
    select jsonb_agg(x) into r from (select p.id, 'GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8)) code, p.amount, p.currency,
        p.listing_type, p.plan, p.status, p.provider, p.reference, p.problem, p.refunded_amount, p.created_at, p.paid_at,
        coalesce(p.email, ghj_private.email_of(p.user_id)) email
      from public.payments p where coalesce(p.email, '') ilike q or coalesce(p.reference, '') ilike q
        or ('GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8))) ilike q
      and true
      order by p.created_at desc limit n offset o) x
    where p_status is null or x.status = p_status or (p_status = 'problem' and x.problem is not null);
  elsif p_kind = 'credits' then
    select jsonb_agg(x) into r from (select c.id, c.user_id, ghj_private.email_of(c.user_id) email, c.plan, c.total, c.used,
        c.expires_at, c.note, c.created_at from public.job_credits c order by c.created_at desc limit n offset o) x
    where x.email ilike q;
  elsif p_kind = 'reports' then
    select jsonb_agg(x) into r from (select r2.*, ghj_private.email_of(r2.reporter_id) reporter_email,
        case r2.target_type
          when 'job' then (select title from public.jobs where id::text = r2.target_id)
          when 'company' then (select name from public.companies where id::text = r2.target_id)
          when 'talent' then (select full_name from public.talent_profiles where id::text = r2.target_id) end target_name
      from public.reports r2 where p_status is null or r2.status = p_status order by r2.created_at desc limit n offset o) x;
  elsif p_kind = 'service_requests' then
    select jsonb_agg(x) into r from (select s.*, ghj_private.email_of(s.requester_id) email,
        (select name from public.companies c where c.id = s.company_id) company
      from public.service_requests s where p_status is null or s.status = p_status order by s.created_at desc limit n offset o) x;
  elsif p_kind = 'audit' then
    select jsonb_agg(x) into r from (select l.id, l.action, l.target_type, l.target_id, l.detail, l.created_at,
        ghj_private.email_of(l.actor_id) actor_email
      from public.audit_log l where l.action ilike q order by l.id desc limit n offset o) x;
  else
    perform ghj_private.fail('BAD_KIND', 'Unknown list.');
  end if;
  return coalesce(r, '[]');
end; $f$;

/** Approves or rejects a job, company or talent profile, or the changes waiting on a live one. */
-- p_seen: the updated_at the administrator was shown. If the owner saved since, nothing is approved unread.
drop function if exists public.admin_review(text, uuid, boolean, text);
create or replace function public.admin_review(p_kind text, p_id uuid, p_approve boolean, p_note text default null,
  p_seen timestamptz default null) returns text
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); j public.jobs; c public.companies; t public.talent_profiles; f jsonb; v_days int; v_result text;
  v_skills text[];
begin
  if char_length(p_note) > 1000 then perform ghj_private.fail('TOO_LONG_NOTE', 'The note is too long.'); end if;
  -- A rejection tells the owner what to change.
  if not p_approve and char_length(btrim(coalesce(p_note, ''))) < 3 then perform ghj_private.fail('NOTE_REQUIRED', 'Tell the owner what to change.'); end if;
  if p_kind = 'job' then
    select * into j from public.jobs where id = p_id and deleted_at is null for update;
    if not found then perform ghj_private.fail('NOT_FOUND', 'Job not found.'); end if;
    if p_seen is not null and j.updated_at > p_seen then perform ghj_private.fail('CHANGED', 'The owner changed it after you opened it. Please look again.'); end if;
    if j.approved and j.pending_change is not null then
      f := j.pending_change;
      if p_approve then
        update public.jobs set title = f ->> 'title', company = coalesce(f ->> 'company', company), email = f ->> 'email',
          location = f ->> 'location', type = f ->> 'type', description = f ->> 'description', requirements = f ->> 'requirements',
          salary = f ->> 'salary', deadline = f ->> 'deadline', experience = f ->> 'experience', industry = f ->> 'industry',
          category = f ->> 'category', website = f ->> 'website', apply_url = f ->> 'apply_url', perks = f ->> 'perks',
          logo_url = coalesce(f ->> 'logo_url', logo_url), application_mode = f ->> 'application_mode',
          pending_change = null, review_note = null, reviewed_by = v, reviewed_at = now(), updated_at = now() where id = j.id;
        v_result := 'change_approved';
      else
        update public.jobs set pending_change = null, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = j.id;
        v_result := 'change_rejected';
      end if;
    elsif p_approve then
      update public.jobs set approved = true, rejected = false, review_note = null, reviewed_by = v, reviewed_at = now() where id = j.id;
      v_result := 'approved';
    else
      update public.jobs set approved = false, rejected = true, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = j.id;
      v_result := 'rejected';
    end if;
    perform ghj_private.notify(j.owner_id, 'review', case when v_result like '%approved' then 'Your job is live: ' else 'Your job needs changes: ' end || j.title,
      coalesce(p_note, ''), '/dashboard');
  elsif p_kind in ('company', 'talent') then
    if p_kind = 'company' then
      select * into c from public.companies where id = p_id for update;
      if not found then perform ghj_private.fail('NOT_FOUND', 'Company not found.'); end if;
      if p_seen is not null and c.updated_at > p_seen then perform ghj_private.fail('CHANGED', 'The owner changed it after you opened it. Please look again.'); end if;
      f := c.pending_change; v_days := (ghj_private.plan_of('company', c.plan)).days;
      if c.status = 'approved' and f is not null then
        if p_approve then
          update public.companies set name = f ->> 'name', industry = f ->> 'industry', location = f ->> 'location', website = f ->> 'website',
            email = f ->> 'email', phone = f ->> 'phone', size = f ->> 'size', description = f ->> 'description', logo_url = f ->> 'logo_url',
            pending_change = null, review_note = null, reviewed_by = v, reviewed_at = now(), updated_at = now() where id = c.id;
          update public.jobs set company = f ->> 'name' where company_id = c.id;
          v_result := 'change_approved';
        else
          update public.companies set pending_change = null, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = c.id;
          v_result := 'change_rejected';
        end if;
      else
        update public.companies set status = case when p_approve then 'approved' else 'rejected' end,
          approved_at = case when p_approve then coalesce(approved_at, now()) else approved_at end,
          expires_at = case when p_approve and (expires_at is null or expires_at < now()) then now() + make_interval(days => v_days) else expires_at end,
          review_note = case when p_approve then null else p_note end, reviewed_by = v, reviewed_at = now() where id = c.id;
        v_result := case when p_approve then 'approved' else 'rejected' end;
      end if;
      perform ghj_private.notify(c.owner_id, 'review', case when v_result like '%approved' then 'Your company profile is live: ' else 'Your company profile needs changes: ' end || c.name,
        coalesce(p_note, ''), '/dashboard');
    else
      select * into t from public.talent_profiles where id = p_id for update;
      if not found then perform ghj_private.fail('NOT_FOUND', 'Profile not found.'); end if;
      if p_seen is not null and t.updated_at > p_seen then perform ghj_private.fail('CHANGED', 'The owner changed it after you opened it. Please look again.'); end if;
      f := t.pending_change; v_days := (ghj_private.plan_of('talent', t.plan)).days;
      if t.status = 'approved' and f is not null then
        if p_approve then
          select coalesce(array_agg(s), '{}') into v_skills from jsonb_array_elements_text(f -> 'skills') s;
          update public.talent_profiles set full_name = f ->> 'full_name', headline = f ->> 'headline', category = f ->> 'category',
            location = f ->> 'location', experience_years = (f ->> 'experience_years')::int, skills = v_skills, bio = f ->> 'bio',
            email = f ->> 'email', phone = f ->> 'phone', details = f -> 'details',
            pending_change = null, review_note = null, reviewed_by = v, reviewed_at = now(), updated_at = now() where id = t.id;
          v_result := 'change_approved';
        else
          update public.talent_profiles set pending_change = null, review_note = p_note, reviewed_by = v, reviewed_at = now() where id = t.id;
          v_result := 'change_rejected';
        end if;
      else
        update public.talent_profiles set status = case when p_approve then 'approved' else 'rejected' end,
          approved_at = case when p_approve then coalesce(approved_at, now()) else approved_at end,
          expires_at = case when p_approve and (expires_at is null or expires_at < now()) then now() + make_interval(days => v_days) else expires_at end,
          review_note = case when p_approve then null else p_note end, reviewed_by = v, reviewed_at = now() where id = t.id;
        v_result := case when p_approve then 'approved' else 'rejected' end;
      end if;
      perform ghj_private.notify(t.owner_id, 'review', case when v_result like '%approved' then 'Your talent profile is live' else 'Your talent profile needs changes' end,
        coalesce(p_note, ''), '/dashboard');
    end if;
  else
    perform ghj_private.fail('BAD_KIND', 'Unknown item.');
  end if;
  perform ghj_private.audit(v, p_kind || '.' || v_result, p_kind, p_id::text, jsonb_build_object('note', p_note));
  return v_result;
end; $f$;

create or replace function public.admin_confirm_payment(p_id uuid, p_reference text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); pay public.payments;
begin
  p_reference := btrim(p_reference);
  if char_length(p_reference) not between 3 and 100 then
    perform ghj_private.fail('BAD_REFERENCE', 'Give the payment reference (3 to 100 characters), for example the Wave or bank reference.');
  end if;
  pay := ghj_private.activate_payment(p_id, 'manual', p_reference, v);
  return jsonb_build_object('id', pay.id, 'status', pay.status);
end; $f$;

create or replace function public.admin_cancel_payment(p_id uuid, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); pay public.payments;
begin
  update public.payments set status = 'cancelled', problem = null, updated_at = now() where id = p_id and status = 'pending' returning * into pay;
  if not found then perform ghj_private.fail('NOT_PENDING', 'Only an unpaid order can be cancelled.'); end if;
  perform ghj_private.notify(pay.user_id, 'payment', 'Your order was cancelled', coalesce(p_note, ''), '/dashboard?tab=payments');
  perform ghj_private.audit(v, 'payment.cancel', 'payment', p_id::text, jsonb_build_object('note', p_note));
end; $f$;

/** Records a refund made in ModemPay or by hand. With p_revoke, unused credits are withdrawn and the listing returns to Free. */
create or replace function public.admin_record_refund(p_id uuid, p_amount int, p_note text default '', p_revoke boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); pay public.payments;
begin
  select * into pay from public.payments where id = p_id for update;
  if not found or pay.status not in ('paid', 'partially_refunded') then perform ghj_private.fail('NOT_PAID', 'Only a paid order can be refunded.'); end if;
  if p_amount is null or p_amount <= 0 or pay.refunded_amount + p_amount > pay.amount then
    perform ghj_private.fail('BAD_AMOUNT', 'The refund must be more than 0 and no more than what was paid.');
  end if;
  update public.payments set refunded_amount = refunded_amount + p_amount,
    status = case when refunded_amount + p_amount = amount then 'refunded' else 'partially_refunded' end,
    problem = null, updated_at = now() where id = p_id returning * into pay;
  if p_revoke then
    delete from public.job_credits where payment_id = p_id and used = 0;
    update public.job_credits set total = used where payment_id = p_id and used > 0;
    if pay.listing_type = 'company' then update public.companies set plan = 'free', featured = false where id = pay.target_id; end if;
    if pay.listing_type = 'talent' then update public.talent_profiles set plan = 'free', featured = false where id = pay.target_id; end if;
  end if;
  perform ghj_private.notify(pay.user_id, 'payment', 'Refund recorded: ' || p_amount || ' ' || pay.currency, coalesce(p_note, ''), '/dashboard?tab=payments');
  perform ghj_private.audit(v, 'payment.refund', 'payment', p_id::text, jsonb_build_object('amount', p_amount, 'revoke', p_revoke, 'note', p_note));
  return jsonb_build_object('id', pay.id, 'status', pay.status, 'refunded_amount', pay.refunded_amount);
end; $f$;

/** Gives or takes job credits by hand, for example after a payment made outside the site. */
create or replace function public.admin_adjust_credits(p_user uuid, p_delta int, p_note text) returns int
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); v_left int; c record; v_take int := -p_delta;
begin
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100 then perform ghj_private.fail('BAD_AMOUNT', 'Change credits by 1 to 100.'); end if;
  if char_length(btrim(p_note)) < 3 then perform ghj_private.fail('NOTE_REQUIRED', 'Say why, so the change can be traced.'); end if;
  if not exists (select 1 from public.profiles where id = p_user) then perform ghj_private.fail('NOT_FOUND', 'User not found.'); end if;
  if p_delta > 0 then
    insert into public.job_credits (user_id, plan, total, note) values (p_user, 'premium30', p_delta, left(p_note, 500));
  else
    select coalesce(sum(total - used), 0) into v_left from public.job_credits where user_id = p_user and (expires_at is null or expires_at > now());
    if v_left < v_take then perform ghj_private.fail('NOT_ENOUGH', 'This user has only ' || v_left || ' credits left.'); end if;
    for c in select id, total - used as free from public.job_credits where user_id = p_user and used < total
        and (expires_at is null or expires_at > now()) order by expires_at nulls last, created_at for update loop
      exit when v_take = 0;
      update public.job_credits set used = used + least(c.free, v_take) where id = c.id;
      v_take := v_take - least(c.free, v_take);
    end loop;
  end if;
  perform ghj_private.notify(p_user, 'credits', 'Your job posting credits changed by ' || p_delta, p_note, '/dashboard?tab=payments');
  perform ghj_private.audit(v, 'credits.adjust', 'user', p_user::text, jsonb_build_object('delta', p_delta, 'note', p_note));
  return (select coalesce(sum(total - used), 0) from public.job_credits where user_id = p_user and (expires_at is null or expires_at > now()));
end; $f$;

/** Role, account type and suspension. An administrator cannot demote or suspend themselves. */
create or replace function public.admin_set_user(p_user uuid, p_role text default null, p_account_type text default null, p_disabled boolean default null)
returns void language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin();
begin
  if p_user = v and (p_role is distinct from null and p_role <> 'admin' or p_disabled) then
    perform ghj_private.fail('SELF', 'You cannot remove your own administrator access or suspend yourself.');
  end if;
  if p_role is not null and p_role not in ('user', 'admin') then perform ghj_private.fail('BAD_ROLE', 'Unknown role.'); end if;
  if p_account_type is not null and p_account_type not in ('job_seeker', 'employer') then perform ghj_private.fail('BAD_ACCOUNT_TYPE', 'Unknown account type.'); end if;
  update public.profiles set role = coalesce(p_role, role), account_type = coalesce(p_account_type, account_type),
    disabled_at = case when p_disabled is null then disabled_at when p_disabled then coalesce(disabled_at, now()) else null end,
    updated_at = now() where id = p_user;
  if not found then perform ghj_private.fail('NOT_FOUND', 'User not found.'); end if;
  perform ghj_private.audit(v, 'user.update', 'user', p_user::text,
    jsonb_strip_nulls(jsonb_build_object('role', p_role, 'account_type', p_account_type, 'disabled', p_disabled)));
end; $f$;

create or replace function public.admin_decide_report(p_id uuid, p_status text, p_hide boolean default false, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); r public.reports;
begin
  if p_status not in ('resolved', 'dismissed') then perform ghj_private.fail('BAD_STATUS', 'Choose resolved or dismissed.'); end if;
  update public.reports set status = p_status, note = left(p_note, 1000), decided_by = v, decided_at = now()
    where id = p_id and status = 'open' returning * into r;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Open report not found.'); end if;
  if p_hide then
    -- Taken down: every other open report about the same listing is settled with it.
    update public.reports set status = p_status, note = left(p_note, 1000), decided_by = v, decided_at = now()
      where target_type = r.target_type and target_id = r.target_id and status = 'open';
    if r.target_type = 'job' then update public.jobs set approved = false, review_note = 'Hidden after a report' where id::text = r.target_id;
    elsif r.target_type = 'company' then update public.companies set status = 'hidden' where id::text = r.target_id;
    else update public.talent_profiles set status = 'hidden' where id::text = r.target_id; end if;
  end if;
  perform ghj_private.audit(v, 'report.' || p_status, r.target_type, r.target_id, jsonb_build_object('hide', p_hide, 'note', p_note));
end; $f$;

create or replace function public.admin_update_service_request(p_id uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); s public.service_requests;
begin
  update public.service_requests set status = p_status, admin_note = coalesce(p_note, admin_note), updated_at = now() where id = p_id returning * into s;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Request not found.'); end if;
  perform ghj_private.notify(s.requester_id, 'service', 'Your social media service request: ' || p_status, coalesce(p_note, ''), '/dashboard');
  perform ghj_private.audit(v, 'service.' || p_status, 'service_request', p_id::text);
exception when check_violation then perform ghj_private.fail('BAD_STATUS', 'Unknown status.');
end; $f$;

create or replace function public.admin_set_setting(p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin();
begin
  if jsonb_typeof(p_value) <> 'boolean' then perform ghj_private.fail('BAD_VALUE', 'Switches are on or off.'); end if;
  update public.app_settings set value = p_value, updated_at = now(), updated_by = v where key = p_key;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Unknown setting.'); end if;
  perform ghj_private.audit(v, 'setting.change', 'setting', p_key, jsonb_build_object('value', p_value));
end; $f$;

create or replace function public.admin_set_plan(p_type text, p_plan text, p_price int, p_days int, p_job_posts int, p_featured boolean, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin();
begin
  if p_plan = 'free' and p_price <> 0 then perform ghj_private.fail('BAD_PRICE', 'The free plan stays free.'); end if;
  update public.plans set price = p_price, days = p_days, job_posts = p_job_posts, featured = p_featured, active = p_active
    where listing_type = p_type and plan = p_plan;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Unknown plan.'); end if;
  perform ghj_private.audit(v, 'plan.change', 'plan', p_type || '/' || p_plan,
    jsonb_build_object('price', p_price, 'days', p_days, 'job_posts', p_job_posts, 'featured', p_featured, 'active', p_active));
exception when check_violation then perform ghj_private.fail('BAD_VALUE', 'Price, days and posts must be positive.');
end; $f$;

/** Sets a company's or talent profile's plan and end date by hand (subscription management). */
create or replace function public.admin_set_subscription(p_kind text, p_id uuid, p_plan text, p_expires_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); pl public.plans := ghj_private.plan_of(p_kind, p_plan);
begin
  if p_kind = 'company' then
    update public.companies set plan = p_plan, featured = pl.featured, expires_at = p_expires_at, updated_at = now() where id = p_id;
  elsif p_kind = 'talent' then
    update public.talent_profiles set plan = p_plan, featured = pl.featured, expires_at = p_expires_at, updated_at = now() where id = p_id;
  end if;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Listing not found.'); end if;
  perform ghj_private.audit(v, 'subscription.set', p_kind, p_id::text, jsonb_build_object('plan', p_plan, 'expires_at', p_expires_at));
end; $f$;

-- ════════════════ Server only: ModemPay and emails (called by the Edge Functions with the service key) ════════════════

/** Locks an order for 30 seconds while a checkout is opened, so two clicks cannot make two payments. */
create or replace function public.payment_checkout_begin(p_id uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare pay public.payments;
begin
  if not ghj_private.setting_on('online_payments') then perform ghj_private.fail('ONLINE_OFF', 'Online payment is not switched on.'); end if;
  update public.payments set checkout_lock_at = now() where id = p_id and user_id = p_user and status = 'pending'
    and (checkout_lock_at is null or checkout_lock_at < now() - interval '30 seconds') returning * into pay;
  if not found then perform ghj_private.fail('NOT_PAYABLE', 'This order is already paid, cancelled, or being opened in another tab.'); end if;
  return jsonb_build_object('id', pay.id, 'amount', pay.amount, 'currency', pay.currency,
    'label', (select label from public.plans where listing_type = pay.listing_type and plan = pay.plan),
    'open', (select coalesce(jsonb_agg(jsonb_build_object('secret', secret, 'link', link) order by created_at desc), '[]')
             from public.payment_intents where payment_id = pay.id and expires_at > now() + interval '2 minutes'));
end; $f$;

create or replace function public.payment_checkout_end(p_id uuid, p_secret text default null, p_link text default null, p_expires_at timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $f$
begin
  if p_secret is not null then
    insert into public.payment_intents (payment_id, secret, link, expires_at) values (p_id, p_secret, p_link, p_expires_at);
    update public.payments set provider = 'modempay' where id = p_id and status = 'pending';
  end if;
  update public.payments set checkout_lock_at = null where id = p_id;
end; $f$;

create or replace function public.payment_owner(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $f$
  select user_id from public.payments where id = p_id;
$f$;

create or replace function public.payment_intent_secrets(p_id uuid) returns setof text
language sql stable security definer set search_path = '' as $f$
  select secret from public.payment_intents where payment_id = p_id order by created_at;
$f$;

/** True the first time a webhook message is seen, false for a repeat. */
create or replace function public.payment_event_seen(p_provider text, p_event_id text, p_type text, p_payment uuid) returns boolean
language plpgsql security definer set search_path = '' as $f$
begin
  insert into public.payment_events (provider, event_id, event_type, payment_id)
  values (p_provider, p_event_id, p_type, (select id from public.payments where id = p_payment));
  return true;
exception when unique_violation then return false;
end; $f$;

create or replace function public.payment_flag_problem(p_id uuid, p_problem text) returns void
language plpgsql security definer set search_path = '' as $f$
begin
  update public.payments set problem = left(p_problem, 500), updated_at = now() where id = p_id and problem is distinct from left(p_problem, 500);
  if found then
    perform ghj_private.notify_admins('payment', 'A payment needs attention', p_problem, '/admin?tab=payments');
    perform ghj_private.audit(null, 'payment.problem', 'payment', p_id::text, jsonb_build_object('problem', p_problem));
  end if;
end; $f$;

/** ModemPay said it was paid. Checks the amount, then unlocks the plan. Returns paid, already_paid, problem or ignored. */
create or replace function public.payment_confirm_online(p_id uuid, p_reference text, p_amount numeric, p_currency text) returns text
language plpgsql security definer set search_path = '' as $f$
declare pay public.payments;
begin
  select * into pay from public.payments where id = p_id;
  if not found then return 'ignored'; end if;
  if pay.status = 'paid' and pay.provider = 'modempay' and pay.reference = p_reference then return 'already_paid'; end if;
  if p_currency is distinct from pay.currency or p_amount is distinct from pay.amount then
    perform public.payment_flag_problem(p_id, 'ModemPay received ' || p_amount || ' ' || p_currency || ', but the order is ' || pay.amount || ' ' || pay.currency || '.');
    return 'problem';
  end if;
  begin
    perform ghj_private.activate_payment(p_id, 'modempay', p_reference, null);
    return 'paid';
  exception when others then
    perform public.payment_flag_problem(p_id, 'ModemPay received the money, but the order could not be completed (' || sqlerrm
      || '). Consider a refund: ModemPay allows it for 48 hours.');
    return 'problem';
  end;
end; $f$;

create or replace function public.payment_notify_failed(p_id uuid) returns void
language sql security definer set search_path = '' as $f$
  select ghj_private.notify(user_id, 'payment', 'Your payment did not go through',
    'Nothing was charged for this order. You can try again from Payments in your dashboard, or pay by arrangement on WhatsApp.',
    '/dashboard?tab=payments') from public.payments where id = p_id and status = 'pending';
$f$;

/** Emails waiting to be sent. Notices for people who turned emails off, or when emails are switched off, are marked skipped. */
create or replace function public.emails_to_send(p_limit int default 50) returns table (id uuid, email text, title text, body text, link text)
language plpgsql security definer set search_path = '' as $f$
begin
  update public.notifications n set email_status = 'skipped'
  where n.email_status = 'pending' and (not ghj_private.setting_on('email_notices')
    or exists (select 1 from public.profiles p where p.id = n.user_id and (not p.email_notices or p.disabled_at is not null))
    or n.created_at < now() - interval '2 days');
  return query select n.id, u.email::text, n.title, n.body, n.link from public.notifications n join auth.users u on u.id = n.user_id
    where n.email_status = 'pending' order by n.created_at limit least(greatest(p_limit, 1), 200);
end; $f$;

create or replace function public.email_sent(p_id uuid, p_ok boolean) returns void
language sql security definer set search_path = '' as $f$
  update public.notifications set email_status = case when p_ok then 'sent' else 'failed' end, emailed_at = now() where id = p_id;
$f$;

/** Daily: reminds owners 3 days before a listing or credits end. Each reminder is sent once. */
create or replace function public.run_daily_tasks() returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare n int := 0; r record;
begin
  for r in
    select owner_id as u, 'company:' || id as k, 'Your company listing ends on ' || to_char(expires_at, 'DD Mon YYYY') as t from public.companies
      where status = 'approved' and expires_at between now() and now() + interval '3 days'
    union all
    select owner_id, 'talent:' || id, 'Your talent profile ends on ' || to_char(expires_at, 'DD Mon YYYY') from public.talent_profiles
      where status = 'approved' and expires_at between now() and now() + interval '3 days'
    union all
    select owner_id, 'job:' || id, 'Your job "' || left(title, 80) || '" ends on ' || to_char(expires_at, 'DD Mon YYYY') from public.jobs
      where approved and owner_id is not null and closed_at is null and expires_at between now() and now() + interval '3 days'
    union all
    select user_id, 'credits:' || id, (total - used) || ' job posting credits end on ' || to_char(expires_at, 'DD Mon YYYY') from public.job_credits
      where used < total and expires_at between now() and now() + interval '3 days'
  loop
    if not exists (select 1 from public.notifications where user_id = r.u and kind = 'renewal' and link = '/dashboard?renew=' || r.k) then
      perform ghj_private.notify(r.u, 'renewal', r.t, 'Renew it from Payments in your dashboard to stay listed.', '/dashboard?renew=' || r.k);
      n := n + 1;
    end if;
  end loop;
  return jsonb_build_object('reminders', n);
end; $f$;

-- ════════════════ Who may call what ════════════════
do $$
declare f record;
  browser text[] := array['get_my_account', 'update_my_account', 'save_my_company', 'save_my_talent_profile', 'set_my_talent_visibility',
    'submit_job', 'update_my_job', 'cancel_my_job_change', 'close_my_job', 'delete_my_job', 'get_my_jobs', 'register_document',
    'list_my_documents', 'delete_my_document', 'document_path', 'apply_to_job', 'withdraw_my_application', 'get_my_applications',
    'get_job_applicants', 'set_application_status', 'set_application_note', 'get_my_company_stats', 'save_job', 'unsave_job',
    'get_saved_jobs', 'save_my_document', 'list_my_saved_documents', 'delete_my_saved_document', 'get_my_notifications',
    'mark_notifications_read', 'report_content', 'request_service', 'get_my_service_requests', 'create_payment_order',
    'cancel_my_payment', 'get_my_payments', 'get_receipt', 'admin_overview', 'admin_list', 'admin_review', 'admin_confirm_payment',
    'admin_cancel_payment', 'admin_record_refund', 'admin_adjust_credits', 'admin_set_user', 'admin_decide_report',
    'admin_update_service_request', 'admin_set_setting', 'admin_set_plan', 'admin_set_subscription'];
  server text[] := array['payment_owner', 'payment_checkout_begin', 'payment_checkout_end', 'payment_intent_secrets', 'payment_event_seen',
    'payment_flag_problem', 'payment_confirm_online', 'payment_notify_failed', 'emails_to_send', 'email_sent', 'run_daily_tasks'];
begin
  for f in select p.oid::regprocedure as sig, p.proname, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname = any(browser || server)) or n.nspname = 'ghj_private' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.proname = any(browser) and f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.proname = any(server) and f.nspname = 'public' then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
  -- Policies call this one as the visitor.
  grant execute on function ghj_private.is_admin(uuid) to anon, authenticated, service_role;
end $$;

commit;
