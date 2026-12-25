-- GamHub Jobs platform, part 8: with a paid plan, payment comes before submission. Run after 14_no_free_renewal.sql.
-- Owner's decision, 25 December 2026. Jobs already waited for their payment; now companies and talent profiles do too:
--   • With a paid plan that is not paid yet, the text, pictures and files are kept safely (awaiting_plan), but nothing is
--     submitted: administrators get no notice, it is not in the review list, and approving it is refused.
--   • The confirmed payment submits it by itself. Choosing the Free plan instead submits it as a free listing.
--   • A plan that is already paid needs no second payment.
-- On the first run, a profile already waiting with an unpaid order becomes "waiting for payment".
-- Listings that are live stay live. Nothing here deletes data. Safe to run again.

begin;
set local lock_timeout = '5s';

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'companies' and column_name = 'awaiting_plan') then
    alter table public.companies add column awaiting_plan text;
    alter table public.talent_profiles add column awaiting_plan text;
    update public.companies c set awaiting_plan = (select p.plan from public.payments p where p.listing_type = 'company' and p.target_id = c.id and p.status = 'pending' order by p.created_at desc limit 1)
      where c.status = 'pending' and c.plan = 'free' and c.approved_at is null;
    update public.talent_profiles t set awaiting_plan = (select p.plan from public.payments p where p.listing_type = 'talent' and p.target_id = t.id and p.status = 'pending' order by p.created_at desc limit 1)
      where t.status = 'pending' and t.plan = 'free' and t.approved_at is null;
  end if;
end $$;
-- Not granted to visitors: only the owner and administrators get it, through the functions.

/** The plan that must be paid before a submission counts, or null when nothing is owed. */
create or replace function ghj_private.plan_to_pay(p_type text, p_plan text, p_now text, p_until timestamptz) returns text
language plpgsql stable security definer set search_path = '' as $f$
declare pl public.plans := ghj_private.plan_of(p_type, p_plan);
begin
  if pl.price <= 0 then return null; end if;
  if coalesce(p_now, 'free') <> 'free' and (p_until is null or p_until > now())
     and coalesce((select price from public.plans where listing_type = p_type and plan = p_now), 0) >= pl.price then return null; end if;
  return p_plan;
end; $f$;

/** Not paid means not submitted: approval is refused. */
create or replace function ghj_private.paid_before_review() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if old.awaiting_plan is not null and new.awaiting_plan is not null
     and ((new.status = 'approved' and old.status <> 'approved')
       or (old.pending_change is not null and new.pending_change is null and new.review_note is null and new.reviewed_at is distinct from old.reviewed_at)) then
    perform ghj_private.fail('NOT_PAID', 'This is not submitted yet: it is waiting for payment. Confirm the payment under Payments first; it then comes here for review.');
  end if;
  return new;
end; $f$;

/** A paid plan starts (a confirmed payment, or "Set plan" by an administrator): what was waiting is now submitted. */
create or replace function ghj_private.submit_when_paid() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare v_company boolean := tg_table_name = 'companies'; v_name text; v_ref text; v_tab text;
begin
  if old.awaiting_plan is null or new.plan = 'free' then return new; end if;
  new.awaiting_plan := null;
  if new.status <> 'pending' and new.pending_change is null then return new; end if;
  v_name := coalesce(to_jsonb(new) ->> 'name', to_jsonb(new) ->> 'full_name');
  v_ref := ghj_private.ref(case when v_company then 'CO' else 'TP' end, new.id);
  v_tab := case when v_company then 'company' else 'talent' end;
  perform ghj_private.notify(new.owner_id, 'review', case when v_company then 'We received your company profile: ' || v_name else 'We received your talent profile' end,
    'Reference ' || v_ref || '. Your payment is confirmed. Our team reviews it, usually within 24 hours.', '/dashboard?tab=' || v_tab);
  perform ghj_private.notify_admins('review', case when new.pending_change is not null and new.status = 'approved' then 'Paid changes to review: '
    when v_company then 'Paid company to review: ' else 'Paid talent profile to review: ' end || v_name, v_ref, '/admin?tab=' || case when v_company then 'companies' else 'talent' end);
  return new;
end; $f$;

/** The same notice for a job whose payment is confirmed. */
create or replace function ghj_private.job_submitted_when_paid() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if old.awaiting_payment and not new.awaiting_payment then
    perform ghj_private.notify(new.owner_id, 'review', 'We received your job: ' || new.title, 'Reference ' || ghj_private.ref('JOB', new.id)
      || '. Your payment is confirmed. Our team reviews it, usually within 24 hours.', '/dashboard?tab=jobs');
  end if;
  return new;
end; $f$;

drop trigger if exists ghj_company_paid_first on public.companies;
create trigger ghj_company_paid_first before update on public.companies for each row execute function ghj_private.paid_before_review();
drop trigger if exists ghj_talent_paid_first on public.talent_profiles;
create trigger ghj_talent_paid_first before update on public.talent_profiles for each row execute function ghj_private.paid_before_review();
drop trigger if exists ghj_company_submit_when_paid on public.companies;
create trigger ghj_company_submit_when_paid before update of plan on public.companies for each row execute function ghj_private.submit_when_paid();
drop trigger if exists ghj_talent_submit_when_paid on public.talent_profiles;
create trigger ghj_talent_submit_when_paid before update of plan on public.talent_profiles for each row execute function ghj_private.submit_when_paid();
drop trigger if exists ghj_job_submitted_when_paid on public.jobs;
create trigger ghj_job_submitted_when_paid after update of awaiting_payment on public.jobs for each row execute function ghj_private.job_submitted_when_paid();

-- As in 10, with the payment first.
create or replace function public.save_my_company(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); f jsonb := ghj_private.company_fields(p); c public.companies; v_gallery text[];
  v_new boolean; v_pay text; v_order jsonb;
begin
  if char_length(f ->> 'name') < 2 then perform ghj_private.fail('MISSING_NAME', 'Company name is required.'); end if;
  select coalesce(array_agg(x), '{}') into v_gallery from jsonb_array_elements_text(f -> 'gallery') x;
  select * into c from public.companies where owner_id = v for update;
  v_new := not found;
  -- The plan still to be paid. A form that does not name a plan (the dashboard) leaves this as it is.
  v_pay := case when nullif(p ->> 'plan', '') is null then c.awaiting_plan
    else ghj_private.plan_to_pay('company', p ->> 'plan', c.plan, c.expires_at) end;
  if v_new then
    insert into public.companies (owner_id, slug, name, industry, location, website, email, phone, size, description, logo_url, gallery)
    values (v, ghj_private.slug(f ->> 'name'), f ->> 'name', f ->> 'industry', f ->> 'location', f ->> 'website', f ->> 'email',
      f ->> 'phone', f ->> 'size', f ->> 'description', f ->> 'logo_url', v_gallery) returning * into c;
    update public.profiles set account_type = 'employer' where id = v;
    if v_pay is null then
    perform ghj_private.notify(v, 'review', 'We received your company profile: ' || c.name,
      'Reference ' || ghj_private.ref('CO', c.id) || '. Our team reviews it before it goes live.', '/dashboard?tab=company');
    perform ghj_private.notify_admins('review', 'New company to review: ' || c.name, ghj_private.ref('CO', c.id), '/admin?tab=companies');
    end if;
    perform ghj_private.audit(v, 'company.create', 'company', c.id::text);
  elsif c.status = 'approved' then
    update public.companies set pending_change = f, updated_at = now() where id = c.id returning * into c;
    if v_pay is null then perform ghj_private.notify_admins('review', 'Changes to review: ' || c.name, ghj_private.ref('CO', c.id), '/admin?tab=companies'); end if;
  elsif c.status = 'hidden' then
    perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.');
  else
    update public.companies set name = f ->> 'name', industry = f ->> 'industry', location = f ->> 'location',
      website = f ->> 'website', email = f ->> 'email', phone = f ->> 'phone', size = f ->> 'size',
      description = f ->> 'description',
      logo_url = case when f ? 'logo_url' then f ->> 'logo_url' else logo_url end,
      gallery = case when f ? 'gallery' then v_gallery else gallery end, status = 'pending', review_note = null, updated_at = now()
    where id = c.id returning * into c;
  end if;
  if v_pay is not null and nullif(p ->> 'plan', '') is not null then
    v_order := public.create_payment_order('company', v_pay, null);
  end if;
  if c.awaiting_plan is distinct from v_pay then
    update public.companies set awaiting_plan = v_pay where id = c.id returning * into c;
    if v_pay is not null then
      perform ghj_private.notify(v, 'review', 'Pay to submit your company profile', 'It is saved, but not submitted yet. It goes to our team for review when the payment for order '
        || (v_order ->> 'code') || ' is confirmed.', '/dashboard?tab=company');
    elsif not v_new and c.status = 'pending' then
      perform ghj_private.notify_admins('review', 'New company to review: ' || c.name, ghj_private.ref('CO', c.id), '/admin?tab=companies');
    end if;
  end if;
  return to_jsonb(c) - 'reviewed_by' || jsonb_build_object('order', v_order) || jsonb_build_object('reference', ghj_private.ref('CO', c.id));
end; $f$;

create or replace function public.save_my_talent_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); f jsonb := ghj_private.talent_fields(p); t public.talent_profiles; v_skills text[];
  v_new boolean; v_pay text; v_order jsonb;
begin
  select coalesce(array_agg(s), '{}') into v_skills from jsonb_array_elements_text(f -> 'skills') s;
  select * into t from public.talent_profiles where owner_id = v for update;
  v_new := not found;
  -- The plan still to be paid. A form that does not name a plan (the dashboard) leaves this as it is.
  v_pay := case when nullif(p ->> 'plan', '') is null then t.awaiting_plan
    else ghj_private.plan_to_pay('talent', p ->> 'plan', t.plan, t.expires_at) end;
  if v_new then
    insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, experience_years, skills, bio, email, phone, photo_url, details)
    values (v, ghj_private.slug(f ->> 'full_name'), f ->> 'full_name', f ->> 'headline', f ->> 'category', f ->> 'location',
      (f ->> 'experience_years')::int, v_skills, f ->> 'bio', f ->> 'email', f ->> 'phone', f ->> 'photo_url', f -> 'details') returning * into t;
    if v_pay is null then
    perform ghj_private.notify(v, 'review', 'We received your talent profile',
      'Reference ' || ghj_private.ref('TP', t.id) || '. Our team reviews it before it goes live.', '/dashboard?tab=talent');
    perform ghj_private.notify_admins('review', 'New talent profile to review: ' || t.full_name, ghj_private.ref('TP', t.id), '/admin?tab=talent');
    end if;
    perform ghj_private.audit(v, 'talent.create', 'talent', t.id::text);
  elsif t.status = 'approved' then
    update public.talent_profiles set pending_change = f, updated_at = now() where id = t.id returning * into t;
    if v_pay is null then perform ghj_private.notify_admins('review', 'Changes to review: ' || t.full_name, ghj_private.ref('TP', t.id), '/admin?tab=talent'); end if;
  elsif t.status = 'hidden' then
    perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.');
  else
    update public.talent_profiles set full_name = f ->> 'full_name', headline = f ->> 'headline', category = f ->> 'category',
      location = f ->> 'location', experience_years = (f ->> 'experience_years')::int, skills = v_skills, bio = f ->> 'bio',
      email = f ->> 'email', phone = f ->> 'phone', photo_url = case when f ? 'photo_url' then f ->> 'photo_url' else photo_url end,
      details = f -> 'details', status = 'pending', review_note = null, updated_at = now()
    where id = t.id returning * into t;
  end if;
  if v_pay is not null and nullif(p ->> 'plan', '') is not null then
    v_order := public.create_payment_order('talent', v_pay, null);
  end if;
  if t.awaiting_plan is distinct from v_pay then
    update public.talent_profiles set awaiting_plan = v_pay where id = t.id returning * into t;
    if v_pay is not null then
      perform ghj_private.notify(v, 'review', 'Pay to submit your talent profile', 'It is saved, but not submitted yet. It goes to our team for review when the payment for order '
        || (v_order ->> 'code') || ' is confirmed.', '/dashboard?tab=talent');
    elsif not v_new and t.status = 'pending' then
      perform ghj_private.notify_admins('review', 'New talent profile to review: ' || t.full_name, ghj_private.ref('TP', t.id), '/admin?tab=talent');
    end if;
  end if;
  return to_jsonb(t) - 'reviewed_by' || jsonb_build_object('order', v_order) || jsonb_build_object('reference', ghj_private.ref('TP', t.id));
end; $f$;

-- As in 10, except the notices of a job that is not paid yet.
create or replace function public.submit_job(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare
  v uuid := ghj_private.me(); f jsonb := ghj_private.job_fields(p); v_plan text := coalesce(nullif(p ->> 'plan', ''), 'free');
  c public.companies; v_credit uuid; j public.jobs; v_admin boolean := ghj_private.is_admin(v); v_docs uuid[];
  v_awaiting boolean := false; v_order jsonb; v_ref text; v_company text;
begin
  if not ghj_private.setting_on('platform_submissions') then
    perform ghj_private.fail('SUBMISSIONS_OFF', 'Online posting is paused. Please send your job on WhatsApp.');
  end if;
  perform ghj_private.plan_of('job', v_plan);
  v_docs := ghj_private.my_documents(p -> 'attachments', v, array['job_attachment', 'company_document', 'other'], 3);
  select * into c from public.companies where owner_id = v;
  v_company := coalesce(c.name, f ->> 'company');
  if v_company is null then perform ghj_private.fail('MISSING_COMPANY', 'Company name is required.'); end if;

  select * into j from public.jobs where owner_id = v and deleted_at is null and lower(title) = lower(f ->> 'title')
    and lower(company) = lower(v_company) and submitted_at > now() - interval '30 minutes' order by submitted_at desc limit 1;
  if found then
    return jsonb_build_object('id', j.id, 'slug', j.slug, 'plan', j.plan, 'reference', ghj_private.ref('JOB', j.id), 'duplicate', true,
      'status', case when j.awaiting_payment then 'awaiting_payment' when j.approved then 'live' else 'pending' end);
  end if;

  if f ->> 'application_mode' = 'external' and f ->> 'apply_url' is null then
    f := jsonb_set(f, '{application_mode}', '"both"'); -- no outside link: people apply here, or by the email given
  end if;
  if v_plan <> 'free' then
    select id into v_credit from public.job_credits
      where user_id = v and used < total and (expires_at is null or expires_at > now()) and (plan is null or plan = v_plan)
      order by expires_at nulls last, created_at limit 1 for update;
    if v_credit is null then
      if (select count(*) from public.jobs where owner_id = v and awaiting_payment and deleted_at is null) >= 3 then
        perform ghj_private.fail('TOO_MANY_UNPAID', 'You have 3 jobs waiting for payment. Pay for them, or delete one, before sending another.');
      end if;
      v_order := public.create_payment_order('job', v_plan, null);
      v_awaiting := true;
    else
      update public.job_credits set used = used + 1 where id = v_credit;
    end if;
  end if;
  if v_credit is not null or v_admin or v_awaiting then perform set_config('ghj.skip_free_limit', 'on', true); end if;
  insert into public.jobs (title, company, email, location, type, description, requirements, salary, deadline, experience,
    industry, category, website, apply_url, perks, logo_url, application_mode, plan, approved, rejected, payment_verified,
    owner_id, company_id, slug, credit_id, source, submitted_at, awaiting_payment)
  values (f ->> 'title', v_company, f ->> 'email', f ->> 'location', f ->> 'type', f ->> 'description',
    f ->> 'requirements', f ->> 'salary', f ->> 'deadline', f ->> 'experience', f ->> 'industry', f ->> 'category', f ->> 'website',
    f ->> 'apply_url', f ->> 'perks', coalesce(f ->> 'logo_url', c.logo_url), f ->> 'application_mode', v_plan, false, false,
    v_credit is not null, v, c.id, ghj_private.slug(f ->> 'title'), v_credit, case when v_admin then 'admin' else 'web' end, now(), v_awaiting)
  returning * into j;
  perform set_config('ghj.skip_free_limit', '', true);
  insert into public.job_attachments (job_id, document_id) select j.id, x from unnest(v_docs) x;
  v_ref := ghj_private.ref('JOB', j.id);
  perform ghj_private.notify(v, 'review', case when v_awaiting then 'Pay to submit your job: ' else 'We received your job: ' end || j.title,
    'Reference ' || v_ref || '. ' || case when v_awaiting
      then 'It is saved, but not submitted yet. It goes to our team for review when the payment for order ' || (v_order ->> 'code') || ' is confirmed.'
      else 'Our team reviews it, usually within 24 hours. You will get a notice when it is live or if anything needs changing.' end,
    '/dashboard?tab=jobs');
  if not v_awaiting then
    perform ghj_private.notify_admins('review', 'New job to review: ' || j.title, j.company || ' · ' || v_ref, '/admin?tab=jobs');
  end if;
  perform ghj_private.audit(v, 'job.create', 'job', j.id::text,
    jsonb_build_object('plan', v_plan, 'credit', v_credit, 'awaiting_payment', v_awaiting, 'attachments', cardinality(v_docs)));
  return jsonb_build_object('id', j.id, 'slug', j.slug, 'plan', v_plan, 'reference', v_ref, 'duplicate', false,
    'status', case when v_awaiting then 'awaiting_payment' else 'pending' end, 'order', v_order);
end; $f$;

-- As in 10, with "waiting for payment" for companies and talent profiles.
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
    select jsonb_agg(x) into r from (select j.id, j.slug, ghj_private.ref('JOB', j.id) reference, j.title, j.company, j.email, j.location,
        j.type, j.salary, j.deadline, j.experience, j.industry, j.website, j.perks, j.logo_url, j.plan, j.approved, j.rejected,
        j.awaiting_payment, j.changes_requested, j.closed_at, j.deleted_at, j.expires_at, j.submitted_at, j.updated_at, j.review_note,
        j.pending_change, j.application_mode, j.source, j.owner_id, ghj_private.email_of(j.owner_id) owner_email, j.description,
        j.requirements, j.apply_url, j.payment_verified,
        case when j.deleted_at is not null then 'removed' when j.closed_at is not null then 'closed' when j.approved then 'live'
          when j.rejected then 'rejected' when j.awaiting_payment then 'awaiting_payment' when j.changes_requested then 'changes_requested'
          else 'pending' end status,
        (select count(*) from public.applications a where a.job_id = j.id) applications,
        (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
          from public.job_attachments x join public.documents d on d.id = x.document_id where x.job_id = j.id) attachments
      from public.jobs j where (j.title ilike q or j.company ilike q or ghj_private.ref('JOB', j.id) ilike q)
        and (p_status is null
          or (p_status = 'pending' and not j.approved and not j.rejected and not j.awaiting_payment and not j.changes_requested and j.deleted_at is null)
          or (p_status = 'changes' and j.pending_change is not null) or (p_status = 'live' and j.approved)
          or (p_status = 'rejected' and j.rejected)
          or (p_status = 'awaiting_payment' and j.awaiting_payment and j.deleted_at is null)
          or (p_status = 'changes_requested' and j.changes_requested and j.deleted_at is null))
      order by j.submitted_at desc limit n offset o) x;
  elsif p_kind = 'companies' then
    select jsonb_agg(to_jsonb(c) || jsonb_build_object('owner_email', ghj_private.email_of(c.owner_id), 'reference', ghj_private.ref('CO', c.id),
        'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
          from public.documents d where d.owner_id = c.owner_id and d.kind = 'company_document'))) into r
    from (select * from public.companies where (name ilike q or ghj_private.ref('CO', id) ilike q) and (p_status is null or (status = p_status and not (p_status = 'pending' and awaiting_plan is not null))
          or (p_status = 'awaiting_payment' and awaiting_plan is not null)
          or (p_status = 'changes' and pending_change is not null and awaiting_plan is null)) order by created_at desc limit n offset o) c;
  elsif p_kind = 'talent' then
    select jsonb_agg(to_jsonb(t) || jsonb_build_object('owner_email', ghj_private.email_of(t.owner_id), 'reference', ghj_private.ref('TP', t.id),
        'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'mime_type', d.mime_type)), '[]')
          from public.documents d where d.owner_id = t.owner_id and d.kind in ('certificate', 'portfolio')))) into r
    from (select * from public.talent_profiles where (full_name ilike q or ghj_private.ref('TP', id) ilike q) and (p_status is null or (status = p_status and not (p_status = 'pending' and awaiting_plan is not null))
          or (p_status = 'awaiting_payment' and awaiting_plan is not null)
          or (p_status = 'changes' and pending_change is not null and awaiting_plan is null)) order by created_at desc limit n offset o) t;
  elsif p_kind = 'applications' then
    select jsonb_agg(x) into r from (select a.id, a.status, a.created_at, j.title job_title, j.company, ghj_private.ref('JOB', j.id) job_reference,
        ghj_private.email_of(a.applicant_id) applicant_email, a.document_id,
        (select count(*) from public.application_documents d where d.application_id = a.id) supporting_files
      from public.applications a join public.jobs j on j.id = a.job_id
      where (j.title ilike q or j.company ilike q) and (p_status is null or a.status = p_status)
      order by a.created_at desc limit n offset o) x;
  elsif p_kind = 'payments' then
    select jsonb_agg(x) into r from (select p.id, 'GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8)) code, p.amount, p.currency,
        p.listing_type, p.plan, p.status, p.provider, p.reference, p.problem, p.refunded_amount, p.created_at, p.paid_at,
        coalesce(p.email, ghj_private.email_of(p.user_id)) email,
        (select count(*) from public.jobs j where j.owner_id = p.user_id and j.awaiting_payment and j.plan = p.plan and j.deleted_at is null
           and p.listing_type = 'job' and p.status = 'pending') jobs_waiting
      from public.payments p where (coalesce(p.email, '') ilike q or coalesce(p.reference, '') ilike q
        or ('GHJ-' || upper(substr(replace(p.id::text, '-', ''), 1, 8))) ilike q)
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
    select jsonb_agg(x) into r from (select s.*, ghj_private.ref('REQ', s.id) reference, ghj_private.email_of(s.requester_id) email,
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

-- As in 08: what is not paid is not counted as waiting for review.
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
begin
  perform ghj_private.admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'employers', (select count(*) from public.profiles where account_type = 'employer'),
    'job_seekers', (select count(*) from public.profiles where account_type = 'job_seeker'),
    'suspended', (select count(*) from public.profiles where disabled_at is not null),
    'jobs', jsonb_build_object('pending', (select count(*) from public.jobs where not approved and not rejected and not awaiting_payment and deleted_at is null),
      'changes', (select count(*) from public.jobs where pending_change is not null),
      'live', (select count(*) from public.jobs where approved and not rejected and closed_at is null and (expires_at is null or expires_at > now()))),
    'companies', jsonb_build_object('pending', (select count(*) from public.companies where awaiting_plan is null and (status = 'pending' or pending_change is not null)),
      'approved', (select count(*) from public.companies where status = 'approved')),
    'talent', jsonb_build_object('pending', (select count(*) from public.talent_profiles where awaiting_plan is null and (status = 'pending' or pending_change is not null)),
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

revoke all on function ghj_private.plan_to_pay(text, text, text, timestamptz), ghj_private.paid_before_review(), ghj_private.submit_when_paid(),
  ghj_private.job_submitted_when_paid() from public, anon, authenticated, service_role;

commit;
