-- GamHub Jobs platform, part 10: public lists one page at a time. Run after 16_discover.sql.
-- Until now every visitor downloaded all approved jobs, companies and talent profiles. These functions search the whole list
-- in the database and answer with one page, the total, and the numbers beside the filters.
-- They run with the visitor's own rights (security invoker): the table policies and column rights still decide what can be
-- read, exactly as before. They only read. Nothing here changes or deletes data. Safe to run again.

begin;
set local lock_timeout = '5s';

create index if not exists jobs_public_newest on public.jobs (submitted_at desc) where approved and not rejected and slug is not null;
create index if not exists jobs_company_idx on public.jobs (company_id) where company_id is not null;
create index if not exists companies_public_newest on public.companies (approved_at desc) where status = 'approved';
create index if not exists talent_public_newest on public.talent_profiles (approved_at desc) where status = 'approved';

/** A list of short texts from the browser; anything else is an empty list. */
create or replace function ghj_private.texts(p jsonb, p_max int default 30) returns text[]
language sql immutable set search_path = '' as $f$
  select coalesce(array_agg(left(x, 120)) filter (where x <> ''), '{}')
  from (select x from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x limit p_max) t;
$f$;

/** A whole number between two limits; anything else is the usual value. */
create or replace function ghj_private.whole(p text, p_usual int, p_least int, p_most int) returns int
language sql immutable set search_path = '' as $f$
  select case when p ~ '^\d{1,6}$' then greatest(p_least, least(p_most, p::int)) else p_usual end;
$f$;

/** Premium 2, Standard or featured 1, the rest 0: the same order as ghjPlanRank in script.js. */
create or replace function ghj_private.plan_rank(p_plan text, p_featured boolean) returns int
language sql immutable set search_path = '' as $f$
  select case when p_plan = 'premium60' then 2 when p_plan = 'premium30' or p_featured then 1 else 0 end;
$f$;

/** Open jobs. p: q (every word must appear), cat[], type[], loc[], week, company (id), starts[] (a word in the title or field
    begins with one of these), any[] (at least one appears; more is better with sort "match"), sort (featured, latest, closing,
    title, match), limit (at most 50), offset, facets. With slugs[] it answers with exactly those approved jobs, closed ones too. */
create or replace function public.browse_jobs(p jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = '' as $f$
declare
  v_slugs text[] := ghj_private.texts(p -> 'slugs', 50);
  v_words text[] := array(select w from regexp_split_to_table(lower(left(coalesce(p ->> 'q', ''), 200)), '\s+') w where w <> '');
  v_cat text[] := ghj_private.texts(p -> 'cat'); v_type text[] := ghj_private.texts(p -> 'type'); v_loc text[] := ghj_private.texts(p -> 'loc');
  v_starts text[] := array(select ' ' || ltrim(regexp_replace(lower(x), '[^a-z0-9]+', ' ', 'g')) from unnest(ghj_private.texts(p -> 'starts')) x);
  v_any text[] := array(select lower(x) from unnest(ghj_private.texts(p -> 'any')) x);
  v_company uuid := case when p ->> 'company' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (p ->> 'company')::uuid end;
  v_week boolean := coalesce(p ->> 'week', '') = 'true';
  v_facets boolean := coalesce(p ->> 'facets', '') = 'true';
  v_sort text := case when p ->> 'sort' in ('latest', 'closing', 'title', 'match') then p ->> 'sort' else 'featured' end;
  v_limit int := ghj_private.whole(p ->> 'limit', 24, 1, 50); v_offset int := ghj_private.whole(p ->> 'offset', 0, 0, 100000);
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD'); v_soon text := to_char((now() at time zone 'utc') + interval '7 days', 'YYYY-MM-DD');
  v jsonb;
begin
  if jsonb_typeof(p -> 'slugs') = 'array' then
    select jsonb_build_object('rows', coalesce(jsonb_agg(to_jsonb(r)), '[]')) into v from (
      select id, slug, title, company, email, location, type, description, requirements, salary, deadline, experience, industry, category, website, apply_url, perks, plan,
        logo_url, expires_at, submitted_at, application_mode, featured, closed_at, company_id
      from public.jobs where approved and not rejected and slug = any(v_slugs)) r;
    return v;
  end if;

  with found as materialized (
    select j.id, j.company, j.submitted_at, j.deadline, lower(j.title) as title, k.cat, k.typ, k.loc, ghj_private.plan_rank(j.plan, j.featured) as rank,
      case when v_sort = 'match' then (select count(*) from unnest(v_any) a where position(a in t.wide) > 0) else 0 end as hits,
      (cardinality(v_cat) = 0 or k.cat = any(v_cat)) as in_cat, (cardinality(v_type) = 0 or k.typ = any(v_type)) as in_type, (cardinality(v_loc) = 0 or k.loc = any(v_loc)) as in_loc
    from public.jobs j
    cross join lateral (select coalesce(nullif(j.category, ''), j.industry, '') as cat, regexp_replace(coalesce(nullif(j.type, ''), 'Full-Time'), '^(Full|Part) Time$', '\1-Time', 'i') as typ,
      regexp_replace(coalesce(j.location, ''), ', (The )?Gambia$', '') as loc) k
    cross join lateral (select
      case when cardinality(v_words) > 0 then lower(concat_ws(' ', j.title, j.company, k.cat, j.location, j.description)) end as text,
      case when cardinality(v_any) > 0 then lower(concat_ws(' ', j.title, k.cat, j.industry, j.description, j.requirements)) end as wide,
      case when cardinality(v_starts) > 0 then ' ' || regexp_replace(lower(concat_ws(' ', j.title, k.cat, j.industry)), '[^a-z0-9]+', ' ', 'g') || ' ' end as names) t
    where j.approved and not j.rejected and j.slug is not null and j.closed_at is null and (j.expires_at is null or j.expires_at > now())
      and (coalesce(j.deadline, '') !~ '^\d{4}-\d{2}-\d{2}$' or j.deadline >= v_today)
      and (not v_week or (j.deadline ~ '^\d{4}-\d{2}-\d{2}$' and j.deadline <= v_soon))
      and (v_company is null or j.company_id = v_company)
      and (cardinality(v_words) = 0 or not exists (select 1 from unnest(v_words) w where position(w in t.text) = 0))
      and (cardinality(v_any) = 0 or exists (select 1 from unnest(v_any) a where position(a in t.wide) > 0))
      and (cardinality(v_starts) = 0 or exists (select 1 from unnest(v_starts) s where position(s in t.names) > 0))
  ), page as (
    select id, row_number() over (order by case when v_sort = 'match' then hits end desc nulls last, case when v_sort = 'featured' then rank end desc nulls last,
      case when v_sort = 'closing' then nullif(deadline, '') end nulls last, case when v_sort = 'title' then title end nulls last, submitted_at desc nulls last, id) as n
    from found where in_cat and in_type and in_loc order by n limit v_limit offset v_offset
  )
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(to_jsonb(r) - 'n' order by r.n), '[]') from (
      select page.n, j.id, j.slug, j.title, j.company, j.email, j.location, j.type, j.description, j.requirements, j.salary, j.deadline, j.experience, j.industry, j.category, j.website,
        j.apply_url, j.perks, j.plan, j.logo_url, j.expires_at, j.submitted_at, j.application_mode, j.featured, j.closed_at, j.company_id
      from page join public.jobs j on j.id = page.id) r),
    'total', (select count(*) from found where in_cat and in_type and in_loc)) ||
    case when v_facets then jsonb_build_object('facets', jsonb_build_object(
      'cat', (select coalesce(jsonb_object_agg(k, n), '{}') from (select cat as k, count(*) as n from found where in_type and in_loc and cat <> '' group by cat order by n desc, k limit 60) x),
      'type', (select coalesce(jsonb_object_agg(k, n), '{}') from (select typ as k, count(*) as n from found where in_cat and in_loc and typ <> '' group by typ order by n desc, k limit 30) x),
      'loc', (select coalesce(jsonb_object_agg(k, n), '{}') from (select loc as k, count(*) as n from found where in_cat and in_type and loc <> '' group by loc order by n desc, k limit 60) x),
      'company', (select coalesce(jsonb_object_agg(k, n), '{}') from (select company as k, count(*) as n from found where in_cat and in_type and in_loc and company <> '' group by company order by n desc, k limit 12) x)))
    else '{}'::jsonb end into v;
  return v;
end; $f$;

/** How many open jobs belong to each career path. p: {"nurse": ["nurs", "midwif"], ...}, matched like starts[] above. Two more answers are always there: _intern and _remote. */
create or replace function public.count_jobs(p jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $f$
  with names as materialized (
    select ' ' || regexp_replace(lower(concat_ws(' ', title, coalesce(nullif(category, ''), industry), industry)), '[^a-z0-9]+', ' ', 'g') || ' ' as t,
      coalesce(type, '') ~* 'intern' or title ~* 'intern|attachment|graduate trainee' as intern, concat_ws(' ', type, location) ~* 'remote' as remote
    from public.jobs where approved and not rejected and slug is not null and closed_at is null and (expires_at is null or expires_at > now())
      and (coalesce(deadline, '') !~ '^\d{4}-\d{2}-\d{2}$' or deadline >= to_char(now() at time zone 'utc', 'YYYY-MM-DD'))
  ), asked as (
    select key, array(select ' ' || ltrim(regexp_replace(lower(x), '[^a-z0-9]+', ' ', 'g')) from unnest(ghj_private.texts(value)) x) as starts
    from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) limit 100
  )
  select coalesce(jsonb_object_agg(key, (select count(*) from names where exists (select 1 from unnest(starts) s where position(s in t) > 0))), '{}')
    || jsonb_build_object('_intern', (select count(*) from names where intern), '_remote', (select count(*) from names where remote)) from asked;
$f$;

/** Approved companies. p: q (in the name, industry or place), industry, location, open (only with open jobs), sort (name or latest), limit, offset, slugs[]. */
create or replace function public.browse_companies(p jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = '' as $f$
declare
  v_one boolean := coalesce(jsonb_typeof(p -> 'slugs') = 'array', false); v_slugs text[] := ghj_private.texts(p -> 'slugs', 50);
  v_q text := lower(btrim(left(coalesce(p ->> 'q', ''), 200))); v_industry text := coalesce(p ->> 'industry', ''); v_location text := coalesce(p ->> 'location', '');
  v_open boolean := coalesce(p ->> 'open', '') = 'true'; v_latest boolean := coalesce(p ->> 'sort', '') = 'latest';
  v_limit int := ghj_private.whole(p ->> 'limit', 24, 1, 50); v_offset int := ghj_private.whole(p ->> 'offset', 0, 0, 100000);
  v jsonb;
begin
  with hiring as materialized (
    select company_id, count(*) as n from public.jobs
    where company_id is not null and approved and not rejected and slug is not null and closed_at is null and (expires_at is null or expires_at > now())
      and (coalesce(deadline, '') !~ '^\d{4}-\d{2}-\d{2}$' or deadline >= to_char(now() at time zone 'utc', 'YYYY-MM-DD'))
    group by company_id
  ), found as materialized (
    select c.id, c.approved_at, lower(c.name) as name, ghj_private.plan_rank(c.plan, c.featured) as rank, coalesce(h.n, 0) as jobs
    from public.companies c left join hiring h on h.company_id = c.id
    where c.status = 'approved' and (c.expires_at is null or c.expires_at > now())
      and case when v_one then c.slug = any(v_slugs) else
        (v_q = '' or position(v_q in lower(c.name)) > 0 or position(v_q in lower(coalesce(c.industry, ''))) > 0 or position(v_q in lower(coalesce(c.location, ''))) > 0)
        and (v_industry = '' or c.industry = v_industry) and (v_location = '' or c.location = v_location) and (not v_open or h.n > 0) end
  ), page as (
    select id, jobs, row_number() over (order by case when not v_latest then rank end desc nulls last, case when not v_latest then name end nulls last, approved_at desc nulls last, id) as n
    from found order by n limit case when v_one then 50 else v_limit end offset case when v_one then 0 else v_offset end
  )
  select jsonb_build_object('total', (select count(*) from found), 'rows', (select coalesce(jsonb_agg(to_jsonb(r) - 'n' order by r.n), '[]') from (
    select page.n, page.jobs, c.id, c.slug, c.plan, c.name, c.industry, c.location, c.website, c.email, c.phone, c.size, c.description, c.logo_url, c.gallery, c.featured, c.approved_at, c.expires_at
    from page join public.companies c on c.id = page.id) r)) into v;
  return v;
end; $f$;

/** Approved, public talent profiles. p: q (in the name, headline, skills or summary), cat, avail, sort (featured or latest), limit, offset, slugs[]. */
create or replace function public.browse_talent(p jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = '' as $f$
declare
  v_one boolean := coalesce(jsonb_typeof(p -> 'slugs') = 'array', false); v_slugs text[] := ghj_private.texts(p -> 'slugs', 50);
  v_q text := lower(btrim(left(coalesce(p ->> 'q', ''), 200))); v_cat text := coalesce(p ->> 'cat', ''); v_avail text := coalesce(p ->> 'avail', '');
  v_latest boolean := coalesce(p ->> 'sort', '') = 'latest';
  v_limit int := ghj_private.whole(p ->> 'limit', 24, 1, 50); v_offset int := ghj_private.whole(p ->> 'offset', 0, 0, 100000);
  v jsonb;
begin
  with found as materialized (
    select t.id, t.approved_at, ghj_private.plan_rank(t.plan, t.featured) as rank
    from public.talent_profiles t
    where t.status = 'approved' and (t.expires_at is null or t.expires_at > now())
      and case when v_one then t.slug = any(v_slugs) else
        (v_q = '' or position(v_q in lower(t.full_name)) > 0 or position(v_q in lower(coalesce(t.headline, ''))) > 0
          or position(v_q in lower(array_to_string(t.skills, ', '))) > 0 or position(v_q in lower(coalesce(t.bio, ''))) > 0)
        and (v_cat = '' or t.category = v_cat) and (v_avail = '' or t.details ->> 'availability' = v_avail) end
  ), page as (
    select id, row_number() over (order by case when not v_latest then rank end desc nulls last, approved_at desc nulls last, id) as n
    from found order by n limit case when v_one then 50 else v_limit end offset case when v_one then 0 else v_offset end
  )
  select jsonb_build_object('total', (select count(*) from found), 'rows', (select coalesce(jsonb_agg(to_jsonb(r) - 'n' order by r.n), '[]') from (
    select page.n, t.id, t.slug, t.plan, t.full_name, t.headline, t.category, t.location, t.experience_years, t.skills, t.bio, t.details, t.featured, t.photo_url, t.approved_at, t.expires_at
    from page join public.talent_profiles t on t.id = page.id) r)) into v;
  return v;
end; $f$;

revoke all on function ghj_private.texts(jsonb, int), ghj_private.whole(text, int, int, int), ghj_private.plan_rank(text, boolean),
  public.browse_jobs(jsonb), public.count_jobs(jsonb), public.browse_companies(jsonb), public.browse_talent(jsonb) from public;
grant execute on function ghj_private.texts(jsonb, int), ghj_private.whole(text, int, int, int), ghj_private.plan_rank(text, boolean),
  public.browse_jobs(jsonb), public.count_jobs(jsonb), public.browse_companies(jsonb), public.browse_talent(jsonb) to anon, authenticated;

commit;
