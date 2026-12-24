-- GamHub Jobs: analytics that match the records, and the research report. Run after 12. Safe to run again.
-- Adds one table and two functions; changes and deletes nothing.
--
--   • claim_my_analytics(): the signed-in person's confirmed payments, refunds and published listings that Google Analytics
--     has not been told about. Each is handed out once, whatever is refreshed or opened on another device. Everything from
--     before this file was first run counts as already told.
--   • admin_research(): counts of people for labour-market research, administrators only. A group smaller than the
--     minimum is never shown. No names, contacts, files or single records.
begin;

do $$
begin
  if to_regclass('public.analytics_reports') is null then
    create table public.analytics_reports (
      kind text not null check (kind in ('purchase', 'refund', 'job', 'company', 'talent')),
      ref text not null,
      user_id uuid references auth.users(id) on delete cascade,
      amount int not null default 0,
      created_at timestamptz not null default now(),
      primary key (kind, ref));
    create index analytics_reports_user_idx on public.analytics_reports (user_id);
    insert into public.analytics_reports (kind, ref, user_id, amount)
      select 'purchase', id::text, user_id, amount from public.payments where user_id is not null and status in ('paid', 'refunded', 'partially_refunded')
      union all select 'refund', id::text || ':' || refunded_amount, user_id, refunded_amount from public.payments where user_id is not null and refunded_amount > 0
      union all select 'job', id::text, owner_id, 0 from public.jobs where owner_id is not null and approved
      union all select 'company', id::text, owner_id, 0 from public.companies where status = 'approved'
      union all select 'talent', id::text, owner_id, 0 from public.talent_profiles where status = 'approved';
  end if;
end $$;
alter table public.analytics_reports enable row level security;
revoke all on public.analytics_reports from public, anon, authenticated;

create or replace function public.claim_my_analytics() returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); r record; v_out jsonb := '[]'; v_before int;
begin
  for r in select p.*, pl.label, (select c.total from public.job_credits c where c.payment_id = p.id) as posts
      from public.payments p left join public.plans pl on pl.listing_type = p.listing_type and pl.plan = p.plan
      where p.user_id = v and p.listing_type is not null and p.status in ('paid', 'refunded', 'partially_refunded') order by p.paid_at loop
    insert into public.analytics_reports (kind, ref, user_id, amount) values ('purchase', r.id::text, v, r.amount) on conflict do nothing;
    if found then
      v_out := v_out || jsonb_build_object('kind', 'purchase', 'code', ghj_private.ref('GHJ', r.id), 'amount', r.amount, 'currency', r.currency,
        'listing_type', r.listing_type, 'plan', r.plan, 'label', r.label, 'provider', r.provider, 'job_posts', coalesce(r.posts, 0));
    end if;
    if r.refunded_amount > 0 then
      select coalesce(sum(amount), 0) into v_before from public.analytics_reports where kind = 'refund' and split_part(ref, ':', 1) = r.id::text;
      if r.refunded_amount > v_before then
        insert into public.analytics_reports (kind, ref, user_id, amount)
          values ('refund', r.id::text || ':' || r.refunded_amount, v, r.refunded_amount - v_before) on conflict do nothing;
        if found then
          v_out := v_out || jsonb_build_object('kind', 'refund', 'code', ghj_private.ref('GHJ', r.id), 'amount', r.refunded_amount - v_before,
            'currency', r.currency, 'listing_type', r.listing_type, 'plan', r.plan, 'label', r.label);
        end if;
      end if;
    end if;
  end loop;
  for r in
    select 'job' as kind, id, coalesce(category, industry) as category, location, plan from public.jobs
      where owner_id = v and approved and not coalesce(rejected, false) and deleted_at is null
    union all select 'company', id, industry, location, plan from public.companies where owner_id = v and status = 'approved'
    union all select 'talent', id, category, location, plan from public.talent_profiles where owner_id = v and status = 'approved' loop
    insert into public.analytics_reports (kind, ref, user_id) values (r.kind, r.id::text, v) on conflict do nothing;
    if found then
      v_out := v_out || jsonb_build_object('kind', r.kind, 'category', r.category, 'location', r.location, 'plan', r.plan);
    end if;
  end loop;
  return v_out;
end; $f$;

/** {"name": people, ...} as rows, largest first. Groups under the minimum are left out; p_rest adds them up in one row,
    shown only if that row reaches the minimum itself. */
create or replace function ghj_private.safe_groups(p jsonb, p_min int, p_rest boolean) returns jsonb
language sql immutable set search_path = '' as $f$
  with g as (select key as name, value::int as n from jsonb_each_text(coalesce(p, '{}'))),
  rows as (select name, n, 0 as last from g where n >= p_min
    union all select 'All other groups together', sum(n)::int, 1 from g where n < p_min and p_rest having sum(n) >= p_min)
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'people', n) order by last, n desc, name), '[]') from rows;
$f$;
create or replace function ghj_private.place(p text) returns text
language sql immutable set search_path = '' as $f$ select coalesce(nullif(initcap(trim(split_part(p, ',', 1))), ''), 'Not given'); $f$;

create or replace function public.admin_research(p_from date default null, p_to date default null, p_min int default 10) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v_min int := greatest(coalesce(p_min, 10), 10);   -- never below 10, as the privacy policy promises
  v_from timestamptz := coalesce(p_from, date '2000-01-01'); v_to timestamptz := coalesce(p_to, current_date) + 1; r jsonb;
begin
  perform ghj_private.admin();
  with t as (
    select owner_id, coalesce(nullif(category, ''), 'Not given') as category, ghj_private.place(location) as place, skills,
      case when experience_years is null then 'Not given' when experience_years < 1 then 'Under 1 year' when experience_years < 3 then '1 to 2 years'
        when experience_years < 6 then '3 to 5 years' when experience_years < 11 then '6 to 10 years' else 'Over 10 years' end as experience,
      lower(coalesce((select string_agg(coalesce(e ->> 'degree', '') || ' ' || coalesce(e ->> 'type', ''), ' ; ')
        from jsonb_array_elements(case when jsonb_typeof(details -> 'education') = 'array' then details -> 'education' else '[]' end) e), '')) as edu
    from public.talent_profiles where status = 'approved' and created_at >= v_from and created_at < v_to),
  level as (select case when edu ~ '\m(phd|ph\.d|doctorate|doctor of)' then 'Doctorate' when edu ~ '\m(master|msc|m\.sc|mba|ma\M|m\.a)' then 'Master''s degree'
      when edu ~ '\m(bachelor|bsc|b\.sc|ba\M|b\.a|beng|bed\M|llb)' then 'Bachelor''s degree' when edu ~ '\m(hnd|hnc|diploma|associate)' then 'Diploma'
      when edu ~ '\m(certificate|certification|acca|cat\M)' then 'Certificate' when edu ~ '\m(wassce|wasce|secondary|high school|gabece)' then 'Secondary school'
      when trim(replace(edu, ';', '')) in ('', 'degree') then 'Not given' else 'Other or unclear' end as name from t),
  s as (select lower(trim(x)) as name, count(distinct owner_id) as n from t, unnest(skills) x where trim(x) <> '' group by 1),
  a as (select ap.applicant_id, ap.status, to_char(ap.created_at, 'YYYY-MM') as month, coalesce(nullif(j.category, ''), nullif(j.industry, ''), 'Not given') as category
    from public.applications ap join public.jobs j on j.id = ap.job_id where ap.created_at >= v_from and ap.created_at < v_to),
  c as (select coalesce(nullif(industry, ''), 'Not given') as industry, ghj_private.place(location) as place from public.companies
    where status = 'approved' and created_at >= v_from and created_at < v_to)
  -- Totals are rounded down to a multiple of 5, so that a hidden group cannot be worked out by subtraction.
  select jsonb_build_object('from', p_from, 'to', p_to, 'minimum', v_min, 'made_at', now(),
    'talent', jsonb_build_object(
      'enough', (select count(*) >= v_min from t),
      'people', (select case when count(*) >= v_min then count(*) / 5 * 5 end from t),
      'by_category', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select category k, count(*) n from t group by 1) x), v_min, true),
      'by_place', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select place k, count(*) n from t group by 1) x), v_min, true),
      'by_experience', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select experience k, count(*) n from t group by 1) x), v_min, true),
      'by_education', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select name k, count(*) n from level group by 1) x), v_min, true),
      'skills', ghj_private.safe_groups((select jsonb_object_agg(name, n) from s), v_min, false)),
    -- People who applied, not applications: one busy applicant must not make a small group look large.
    'applicants', jsonb_build_object(
      'people', (select case when count(distinct applicant_id) >= v_min then count(distinct applicant_id) / 5 * 5 end from a),
      'by_category', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select category k, count(distinct applicant_id) n from a group by 1) x), v_min, false),
      'by_month', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select month k, count(distinct applicant_id) n from a group by 1) x), v_min, false),
      'by_status', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select status k, count(distinct applicant_id) n from a group by 1) x), v_min, false)),
    'employers', jsonb_build_object(
      'people', (select case when count(*) >= v_min then count(*) / 5 * 5 end from c),
      'by_industry', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select industry k, count(*) n from c group by 1) x), v_min, true),
      'by_place', ghj_private.safe_groups((select jsonb_object_agg(k, n) from (select place k, count(*) n from c group by 1) x), v_min, true)))
  into r;
  return r;
end; $f$;

revoke all on function public.claim_my_analytics(), public.admin_research(date, date, int) from public, anon;
grant execute on function public.claim_my_analytics(), public.admin_research(date, date, int) to authenticated;
revoke all on function ghj_private.safe_groups(jsonb, int, boolean), ghj_private.place(text) from public, anon, authenticated, service_role;

commit;
