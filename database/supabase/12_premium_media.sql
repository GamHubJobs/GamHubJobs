-- GamHub Jobs platform, part 5: pictures and files are for Premium listings. Run after 10_direct_submissions.sql.
-- What it adds:
--   • Jobs: a logo or supporting files are accepted only with the Premium plan (a job still shows its company's own logo).
--   • Companies and talent profiles: a logo, pictures or a photo sent without Premium are kept aside (held_media) and
--     are not shown. They appear by themselves when the Premium plan starts, so nobody has to upload them twice.
--   • Paying for the same plan again before it ends adds the new days to the days that are left.
--   • The reminder before a listing ends says the right thing for a job, a profile and job credits.
-- Pictures that are already shown stay as they are. Nothing here deletes data. Safe to run again.
-- Plan codes: premium30 = Standard, premium60 = Premium.

begin;
set local lock_timeout = '5s';

alter table public.companies add column if not exists held_media jsonb;
alter table public.talent_profiles add column if not exists held_media jsonb;
-- Not granted to visitors: only the owner and administrators get it, through the functions.

create or replace function ghj_private.company_media_rule() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare v_logo text; v_gallery text[];
begin
  if new.plan = 'premium60' then
    if new.held_media is not null then
      new.logo_url := coalesce(new.held_media ->> 'logo_url', new.logo_url);
      if jsonb_typeof(new.held_media -> 'gallery') = 'array' then
        select coalesce(array_agg(x), '{}') into new.gallery from jsonb_array_elements_text(new.held_media -> 'gallery') x;
      end if;
      new.held_media := null;
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then v_logo := old.logo_url; v_gallery := old.gallery; end if;
  if new.logo_url is not null and new.logo_url is distinct from v_logo then
    new.held_media := coalesce(new.held_media, '{}') || jsonb_build_object('logo_url', new.logo_url);
    new.logo_url := v_logo;
  end if;
  if cardinality(new.gallery) > 0 and new.gallery is distinct from v_gallery then
    new.held_media := coalesce(new.held_media, '{}') || jsonb_build_object('gallery', to_jsonb(new.gallery));
    new.gallery := coalesce(v_gallery, '{}');
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_company_media on public.companies;
create trigger ghj_company_media before insert or update on public.companies
  for each row execute function ghj_private.company_media_rule();

create or replace function ghj_private.talent_media_rule() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare v_photo text;
begin
  if new.plan = 'premium60' then
    if new.held_media is not null then
      new.photo_url := coalesce(new.held_media ->> 'photo_url', new.photo_url);
      new.held_media := null;
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then v_photo := old.photo_url; end if;
  if new.photo_url is not null and new.photo_url is distinct from v_photo then
    new.held_media := jsonb_build_object('photo_url', new.photo_url);
    new.photo_url := v_photo;
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_talent_media on public.talent_profiles;
create trigger ghj_talent_media before insert or update on public.talent_profiles
  for each row execute function ghj_private.talent_media_rule();

create or replace function ghj_private.job_media_rule() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if new.plan is distinct from 'premium60' and new.logo_url is not null
     and (tg_op = 'INSERT' or new.logo_url is distinct from old.logo_url)
     and not exists (select 1 from public.companies where id = new.company_id and logo_url = new.logo_url) then
    perform ghj_private.fail('PREMIUM_ONLY', 'A logo can be added to a Premium job listing only. Choose the Premium plan, or remove the logo.');
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_job_media on public.jobs;
create trigger ghj_job_media before insert or update of logo_url on public.jobs
  for each row execute function ghj_private.job_media_rule();

create or replace function ghj_private.job_file_rule() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if not exists (select 1 from public.jobs where id = new.job_id and plan = 'premium60') then
    perform ghj_private.fail('PREMIUM_ONLY', 'Supporting files can be added to a Premium job listing only. Choose the Premium plan, or remove the files.');
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_job_files on public.job_attachments;
create trigger ghj_job_files before insert on public.job_attachments
  for each row execute function ghj_private.job_file_rule();

/** As in 10, and also true for a picture kept aside until Premium starts, so it cannot be deleted by accident. */
create or replace function ghj_private.media_in_use(p_name text) returns boolean
language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.jobs where deleted_at is null and logo_url like '%/public-media/' || p_name)
    or exists (select 1 from public.companies where logo_url like '%/public-media/' || p_name
               or exists (select 1 from unnest(gallery) g where g like '%/public-media/' || p_name)
               or coalesce(pending_change::text, '') like '%/public-media/' || p_name || '"%'
               or coalesce(held_media::text, '') like '%/public-media/' || p_name || '"%')
    or exists (select 1 from public.talent_profiles where photo_url like '%/public-media/' || p_name
               or coalesce(pending_change::text, '') like '%/public-media/' || p_name || '"%'
               or coalesce(held_media::text, '') like '%/public-media/' || p_name || '"%');
$f$;

/** When a paid plan ends. The same plan paid again before its end is added to the days that are left. */
create or replace function ghj_private.plan_end(p_old text, p_new text, p_expires timestamptz, p_days int) returns timestamptz
language sql stable set search_path = '' as $f$
  select case when p_old = p_new and p_expires > now() then p_expires else now() end + make_interval(days => p_days);
$f$;

-- The same as in 10, except that the end date comes from plan_end.
create or replace function ghj_private.activate_payment(p_id uuid, p_provider text, p_reference text, p_actor uuid)
returns public.payments language plpgsql security definer set search_path = '' as $f$
declare pay public.payments; pl public.plans; v_now timestamptz := now(); v_credit uuid; r record;
begin
  select * into pay from public.payments where id = p_id for update;
  if not found or pay.status <> 'pending' or pay.user_id is null then
    perform ghj_private.fail('ALREADY_PROCESSED', 'This payment was already processed or no longer exists.');
  end if;
  pl := ghj_private.plan_of(pay.listing_type, pay.plan);
  if pay.listing_type = 'company' then
    update public.companies set plan = pay.plan, featured = pl.featured,
      expires_at = case when approved_at is not null then ghj_private.plan_end(plan, pay.plan, expires_at, pl.days) else expires_at end, updated_at = v_now
    where id = pay.target_id and owner_id = pay.user_id;
    if not found then perform ghj_private.fail('LISTING_GONE', 'The company profile for this payment no longer exists. Cancel the payment instead.'); end if;
  elsif pay.listing_type = 'talent' then
    update public.talent_profiles set plan = pay.plan, featured = pl.featured,
      expires_at = case when approved_at is not null then ghj_private.plan_end(plan, pay.plan, expires_at, pl.days) else expires_at end, updated_at = v_now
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
      case when pay.listing_type = 'company' then coalesce(
        (select expires_at from public.companies where id = pay.target_id and approved_at is not null), v_now + make_interval(days => pl.days)) end)
    returning id into v_credit;
    -- Jobs sent before paying use the new posts first, oldest first, and go to review.
    if pay.listing_type = 'job' then
      for r in select id, title, company from public.jobs where owner_id = pay.user_id and awaiting_payment and plan = pay.plan
          and deleted_at is null order by submitted_at limit pl.job_posts for update loop
        update public.jobs set awaiting_payment = false, credit_id = v_credit, payment_verified = true, updated_at = v_now where id = r.id;
        update public.job_credits set used = used + 1 where id = v_credit;
        perform ghj_private.notify_admins('review', 'Paid job to review: ' || r.title, r.company || ' · ' || ghj_private.ref('JOB', r.id), '/admin?tab=jobs');
      end loop;
    end if;
  end if;
  perform ghj_private.notify(pay.user_id, 'payment', 'Payment received: ' || pl.label,
    'Thank you. Your receipt (' || ghj_private.ref('GHJ', pay.id) || ') is under Payments in your dashboard.', '/dashboard?tab=payments');
  perform ghj_private.audit(p_actor, 'payment.confirm', 'payment', pay.id::text,
    jsonb_build_object('provider', p_provider, 'reference', p_reference, 'amount', pay.amount));
  return pay;
end; $f$;

create or replace function public.run_daily_tasks() returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare n int := 0; r record;
begin
  for r in
    select owner_id as u, 'company:' || id as k, 'Your company listing ends on ' || to_char(expires_at, 'DD Mon YYYY') as t,
        'Choose a plan under Payments in your dashboard to stay listed.' as b from public.companies
      where status = 'approved' and expires_at between now() and now() + interval '3 days'
    union all
    select owner_id, 'talent:' || id, 'Your talent profile ends on ' || to_char(expires_at, 'DD Mon YYYY'),
        'Choose a plan under Payments in your dashboard to stay listed.' from public.talent_profiles
      where status = 'approved' and expires_at between now() and now() + interval '3 days'
    union all
    select owner_id, 'job:' || id, 'Your job "' || left(title, 80) || '" ends on ' || to_char(expires_at, 'DD Mon YYYY'),
        'If the place is still open after that day, post the job again.' from public.jobs
      where approved and owner_id is not null and closed_at is null and expires_at between now() and now() + interval '3 days'
    union all
    select user_id, 'credits:' || id, (total - used) || ' job posting credits end on ' || to_char(expires_at, 'DD Mon YYYY'),
        'Post your jobs before that day to use them.' from public.job_credits
      where used < total and expires_at between now() and now() + interval '3 days'
  loop
    if not exists (select 1 from public.notifications where user_id = r.u and kind = 'renewal' and link = '/dashboard?renew=' || r.k
                   and created_at > now() - interval '7 days') then
      perform ghj_private.notify(r.u, 'renewal', r.t, r.b, '/dashboard?renew=' || r.k);
      n := n + 1;
    end if;
  end loop;
  return jsonb_build_object('reminders', n);
end; $f$;

-- Every helper stays closed to browsers; the few that row rules call as the visitor are opened again, as in 10.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'ghj_private' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
  end loop;
  grant execute on function ghj_private.is_admin(uuid) to anon, authenticated, service_role;
  grant execute on function ghj_private.may_open_document(text), ghj_private.media_count(uuid), ghj_private.media_in_use(text) to authenticated;
end $$;

commit;
