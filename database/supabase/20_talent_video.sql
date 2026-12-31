-- GamHub Jobs platform, part 13: one TikTok video on a Premium talent profile, also shown on Discover. Run after 19_paid_days_and_changes.sql.
--
-- What it adds
--   • A person with an active Premium talent profile can add one TikTok video, replace it or remove it. It is one row in
--     discover_posts (kind 'talent_video'), so the profile and the Discover feed always show the same thing.
--   • Our team approves it first, like every video. A replacement waits for review while the present video stays.
--   • It is shown only while the profile is live and Premium. When Premium ends the row stays, hidden; it is back when Premium is renewed.
-- What it does not touch
--   • Community videos, their duplicates and the reward. A profile video belongs to a profile and has no contributor
--     (author_id is empty), so it can never count towards a credit, a level or a limit.
-- Nothing here deletes data. No price, payment, plan, credit or account is changed. Safe to run again.

begin;
set local lock_timeout = '5s';

-- ════════════════ The record ════════════════

-- Off: people cannot choose it for a community video or a post.
insert into public.discover_categories (id, label, sort, active) values ('talent-showcase', 'Talent Showcase', 105, false) on conflict (id) do nothing;

alter table public.discover_posts add column if not exists talent_id uuid references public.talent_profiles(id) on delete cascade;
alter table public.discover_posts drop constraint if exists discover_posts_kind_check, drop constraint if exists discover_posts_check, drop constraint if exists discover_posts_check1,
  drop constraint if exists discover_posts_video, drop constraint if exists discover_posts_talent;
alter table public.discover_posts
  add constraint discover_posts_kind_check check (kind in ('video', 'career', 'opportunity', 'announcement', 'community', 'talent_video')),
  add constraint discover_posts_video check ((kind in ('video', 'talent_video')) = (video_id is not null) and (video_id is null or video_url is not null)),
  add constraint discover_posts_talent check ((kind = 'talent_video') = (talent_id is not null) and (talent_id is null or author_id is null));

-- The rule "each video once" is for community videos, as before. A person may show their own video even if someone shared it.
drop index if exists public.discover_posts_one_video;
create unique index discover_posts_one_video on public.discover_posts (video_id) where kind = 'video' and status in ('pending', 'approved', 'unavailable', 'removed');
-- One shown and one waiting for each profile, never more.
create unique index if not exists discover_posts_talent_shown on public.discover_posts (talent_id) where status = 'approved' and talent_id is not null;
create unique index if not exists discover_posts_talent_waiting on public.discover_posts (talent_id) where status = 'pending' and talent_id is not null;
create index if not exists discover_posts_talent_video on public.discover_posts (video_id) where kind = 'talent_video';

-- ════════════════ Helpers ════════════════

/** Premium, paid and not ended. The same plan code that decides about the profile photo (12_premium_media.sql). */
create or replace function ghj_private.premium_now(t public.talent_profiles) returns boolean
language sql stable set search_path = '' as $f$ select t.plan = 'premium60' and (t.expires_at is null or t.expires_at > now()); $f$;

/** The one rule for the profile and for Discover: a live, public, Premium profile. */
create or replace function ghj_private.talent_video_on(p_talent uuid) returns boolean
language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.talent_profiles t where t.id = p_talent and t.status = 'approved' and t.visibility = 'public' and ghj_private.premium_now(t));
$f$;

/** The video of a profile as visitors get it, or nothing. */
create or replace function ghj_private.talent_video(p_talent uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select jsonb_build_object('id', d.video_id, 'url', d.video_url, 'creator', d.video_creator) from public.discover_posts d
  where d.talent_id = p_talent and d.status = 'approved' and ghj_private.talent_video_on(p_talent);
$f$;

/** Runs for every decision about a profile video, whoever takes it and from whichever screen. */
create or replace function ghj_private.talent_video_rule() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if new.status = 'approved' and old.status <> 'approved' then
    -- reviewed_by is empty only when the owner removed or replaced it (below): that is their decision.
    if old.status = 'removed' and old.reviewed_by is null then
      perform ghj_private.fail('TAKEN_BACK', 'The person removed or replaced this video themselves, so it cannot be shown again.'); end if;
    if new.checked_how is null then
      perform ghj_private.fail('NOT_CHECKED', 'Watch the video first: press Preview, or open it on TikTok and tick that you have seen it.'); end if;
    update public.discover_posts set status = 'removed', review_note = 'Replaced by a newer video', reviewed_by = null, featured = false, updated_at = now()
      where talent_id = new.talent_id and status = 'approved' and id <> new.id;
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_talent_video_rule on public.discover_posts;
create trigger ghj_talent_video_rule before update of status on public.discover_posts
  for each row when (new.kind = 'talent_video') execute function ghj_private.talent_video_rule();

create or replace function ghj_private.talent_video_notice() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare t public.talent_profiles;
begin
  if new.reviewed_by is null then return null; end if;   -- done by the owner
  select * into t from public.talent_profiles where id = new.talent_id;
  if t.owner_id = new.reviewed_by then return null; end if;
  perform ghj_private.notify(t.owner_id, 'post', case new.status when 'approved' then 'Your profile video was approved' when 'rejected' then 'Your profile video was not approved'
      when 'removed' then 'Your profile video was taken down' else 'Your profile video is no longer available on TikTok' end,
    case when new.status <> 'approved' then coalesce(new.review_note, 'You can add another one.')
      when ghj_private.talent_video_on(t.id) then 'It is now on your talent profile and on Discover.'
      else 'It appears on your talent profile and on Discover as soon as your Premium profile is live.' end, '/dashboard?tab=talent');
  return null;
end; $f$;
drop trigger if exists ghj_talent_video_notice on public.discover_posts;
create trigger ghj_talent_video_notice after update of status on public.discover_posts
  for each row when (new.kind = 'talent_video' and new.status is distinct from old.status and new.status <> 'pending') execute function ghj_private.talent_video_notice();

-- ════════════════ The owner of the profile ════════════════

create or replace function ghj_private.talent_video_state(t public.talent_profiles) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select jsonb_build_object('slug', t.slug, 'premium', ghj_private.premium_now(t) and t.status <> 'hidden', 'live', ghj_private.talent_video_on(t.id),
    'video', (select jsonb_build_object('id', video_id, 'url', video_url, 'creator', video_creator) from public.discover_posts where talent_id = t.id and status = 'approved'),
    'waiting', (select jsonb_build_object('id', video_id, 'url', video_url, 'creator', video_creator) from public.discover_posts where talent_id = t.id and status = 'pending'),
    -- What our team decided about the newest one, until the owner adds or removes one.
    'note', (select jsonb_build_object('status', x.status, 'text', x.review_note) from (select * from public.discover_posts where talent_id = t.id order by created_at desc, id limit 1) x
      where x.status in ('rejected', 'removed', 'unavailable') and x.reviewed_by is not null));
$f$;

/** The caller's own profile, locked. Fails when its Premium plan does not run. */
create or replace function ghj_private.my_premium_talent() returns public.talent_profiles
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); t public.talent_profiles;
begin
  select * into t from public.talent_profiles where owner_id = v for update;
  if not found then perform ghj_private.fail('NO_PROFILE', 'Create your talent profile first.'); end if;
  if t.status = 'hidden' then perform ghj_private.fail('HIDDEN', 'This profile was hidden by GamHub Jobs. Please contact us.'); end if;
  if not ghj_private.premium_now(t) then
    perform ghj_private.fail('PREMIUM_ONLY', 'A profile video comes with an active Premium talent profile. A video you added before is kept, and it is shown again when Premium is active.'); end if;
  return t;
end; $f$;

create or replace function public.get_my_talent_video() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin return (select ghj_private.talent_video_state(t) from public.talent_profiles t where t.owner_id = v); end; $f$;

/** Adds the video, or sends a replacement. It waits for review; the present one stays until the new one is approved. */
create or replace function public.set_my_talent_video(p_url text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); t public.talent_profiles := ghj_private.my_premium_talent(); l text[] := ghj_private.tiktok_link(p_url); d public.discover_posts;
begin
  perform pg_advisory_xact_lock(hashtextextended('ghj-talent-video:' || l[1], 0));
  select * into d from public.discover_posts where talent_id = t.id and video_id = l[1] and status in ('pending', 'approved') order by status limit 1;
  if d.status = 'pending' then perform ghj_private.fail('SAME_VIDEO', 'This video is already waiting for review.'); end if;
  if d.status = 'approved' then
    delete from public.discover_posts where talent_id = t.id and status = 'pending';   -- back to the present one
    if not found then perform ghj_private.fail('SAME_VIDEO', 'This video is already on your profile.'); end if;
    return ghj_private.talent_video_state(t);
  end if;
  if exists (select 1 from public.discover_posts x join public.talent_profiles o on o.id = x.talent_id where x.kind = 'talent_video' and x.video_id = l[1] and x.talent_id <> t.id
      and x.status in ('pending', 'approved') and ghj_private.premium_now(o)) then
    perform ghj_private.fail('VIDEO_TAKEN', 'This video is already on another talent profile. If it is yours, please write to us.'); end if;
  if (select count(*) from public.audit_log where actor_id = v and action = 'talent.video' and created_at > now() - interval '1 day') >= 10 then
    perform ghj_private.fail('TOO_MANY', 'You have changed your video 10 times in the last 24 hours. Please continue tomorrow.'); end if;
  delete from public.discover_posts where talent_id = t.id and status = 'pending';   -- never shown, so it leaves no trace
  insert into public.discover_posts (kind, talent_id, category, video_id, video_url, video_creator)
    values ('talent_video', t.id, 'talent-showcase', l[1], 'https://www.tiktok.com/@' || l[2] || '/' || l[3] || '/' || l[1], l[2]);
  perform ghj_private.tell_reviewers();
  perform ghj_private.audit(v, 'talent.video', 'talent', t.id::text, jsonb_build_object('video', l[1]));
  return ghj_private.talent_video_state(t);
end; $f$;

/** Removes the video from the profile and from Discover, and one that waits. Community videos are not touched. */
create or replace function public.remove_my_talent_video() returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); t public.talent_profiles := ghj_private.my_premium_talent(); n int; m int;
begin
  delete from public.discover_posts where talent_id = t.id and status = 'pending';
  get diagnostics n = row_count;
  update public.discover_posts set status = 'removed', review_note = 'Removed by the owner of the profile', reviewed_by = null, featured = false, updated_at = now()
    where talent_id = t.id and status = 'approved';
  get diagnostics m = row_count;
  if n + m = 0 then perform ghj_private.fail('NOT_FOUND', 'There is no video on your profile.'); end if;
  perform ghj_private.audit(v, 'talent.video_remove', 'talent', t.id::text);
  return ghj_private.talent_video_state(t);
end; $f$;

-- ════════════════ Where it is shown ════════════════

-- As in 17, with the video.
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
    select page.n, t.id, t.slug, t.plan, t.full_name, t.headline, t.category, t.location, t.experience_years, t.skills, t.bio, t.details, t.featured, t.photo_url, t.approved_at, t.expires_at, ghj_private.talent_video(t.id) as video
    from page join public.talent_profiles t on t.id = page.id) r)) into v;
  return v;
end; $f$;

-- As in 16. "talent" is the live Premium profile this video belongs to, also on a community card of the same video.
create or replace function ghj_private.post_card(d public.discover_posts, p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select jsonb_strip_nulls(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'body', d.body, 'link', d.link, 'category', d.category,
    'category_label', (select label from public.discover_categories where id = d.category), 'tags', to_jsonb(d.tags), 'published_at', d.published_at,
    'by', case when d.staff then 'GamHub Jobs' else (select display_name from public.contributors where user_id = d.author_id) end,
    'level', case when not d.staff then (select case when featured_at is not null then 'featured' else level end from public.contributors where user_id = d.author_id and display_name is not null) end,
    'company', (select jsonb_build_object('ref', c.slug, 'name', c.name, 'logo', c.logo_url) from public.companies c where c.id = d.company_id and c.status = 'approved'),
    'video', case when d.video_id is not null then jsonb_build_object('id', d.video_id, 'url', d.video_url, 'creator', d.video_creator) end,
    'talent', (select jsonb_build_object('ref', t.slug, 'name', t.full_name, 'headline', t.headline, 'photo', t.photo_url) from public.talent_profiles t
      where t.id = coalesce(d.talent_id, case when d.kind = 'video' then (select s.talent_id from public.discover_posts s where s.kind = 'talent_video' and s.video_id = d.video_id
          and s.status = 'approved' and ghj_private.talent_video_on(s.talent_id) limit 1) end) and ghj_private.talent_video_on(t.id)),
    'likes', d.likes, 'comments', d.comments, 'comments_on', d.comments_on and ghj_private.setting_on('discover_comments'), 'featured', d.featured,
    'sponsor', case when d.sponsor_name is not null and now() between d.sponsor_from and d.sponsor_until then d.sponsor_name end,
    'liked', exists (select 1 from public.discover_marks where user_id = p_user and post_id = d.id and mark = 'like'),
    'saved', exists (select 1 from public.discover_marks where user_id = p_user and post_id = d.id and mark = 'save'),
    'mine', coalesce(d.author_id = p_user, false)));
$f$;

/** As in 16, with the videos of live Premium profiles. A video that the community shared too is in the list once: the community's card, with the way to the profile. */
create or replace function public.get_discover_posts(p_tab text default null, p_category text default null, p_before timestamptz default null,
  p_before_id uuid default null, p_limit int default 12) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := auth.uid(); n int := least(greatest(coalesce(p_limit, 12), 1), 30); v_rows public.discover_posts[]; v_last public.discover_posts;
begin
  if not ghj_private.setting_on('discover') then return jsonb_build_object('items', '[]'::jsonb, 'off', true); end if;
  select array_agg(d order by d.published_at desc, d.id desc) into v_rows from (
    select * from public.discover_posts x where x.status = 'approved'
      and (p_tab is null or (p_tab = 'videos' and x.kind in ('video', 'talent_video')) or (p_tab = 'companies' and x.kind = 'announcement')
        or (p_tab = 'career' and x.kind in ('career', 'opportunity', 'community')))
      and (x.kind <> 'talent_video' or (ghj_private.talent_video_on(x.talent_id)
        and not exists (select 1 from public.discover_posts c where c.kind = 'video' and c.video_id = x.video_id and c.status = 'approved')))
      and (p_category is null or x.category = p_category)
      and (p_before is null or (x.published_at, x.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
      and (v is null or not exists (select 1 from public.discover_hides h where h.user_id = v and h.item in ('post:' || x.id, 'category:' || x.category,
        'type:' || case when x.kind in ('video', 'talent_video') then 'video' else 'post' end)))
    order by x.published_at desc, x.id desc limit n + 1) d;
  if v_rows is null then return jsonb_build_object('items', '[]'::jsonb); end if;
  if cardinality(v_rows) > n then v_last := v_rows[n]; end if;
  return jsonb_build_object('items', (select jsonb_agg(ghj_private.post_card(r, v) order by r.published_at desc, r.id desc) from unnest(v_rows[1:n]) r),
    'next', case when v_last.id is not null then jsonb_build_object('at', v_last.published_at, 'id', v_last.id) end);
end; $f$;

create or replace function public.get_discover_post(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select ghj_private.post_card(d, auth.uid()) from public.discover_posts d where d.id = p_id and d.status = 'approved' and ghj_private.setting_on('discover')
    and (d.talent_id is null or ghj_private.talent_video_on(d.talent_id));
$f$;

create or replace function public.get_saved_posts() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', coalesce(d.title, nullif(left(d.body, 90), ''), 'Video by ' || t.full_name), 'at', m.created_at) order by m.created_at desc), '[]')
    from public.discover_marks m join public.discover_posts d on d.id = m.post_id and d.status = 'approved' left join public.talent_profiles t on t.id = d.talent_id
    where m.user_id = v and m.mark = 'save' and (d.talent_id is null or ghj_private.talent_video_on(d.talent_id)));
end; $f$;

-- As in 16; only another community video makes a community video a duplicate.
create or replace function public.submit_tiktok(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); l text[]; d public.discover_posts; o public.discover_posts; v_body text; v_cat text; v_tags text[]; v_url text;
begin
  if not (ghj_private.setting_on('discover') and ghj_private.setting_on('discover_submissions')) then
    perform ghj_private.fail('SUBMISSIONS_OFF', 'Sharing videos is paused at the moment. Please try again later.'); end if;
  l := ghj_private.tiktok_link(p ->> 'url');
  v_body := ghj_private.plain(ghj_private.txt(p, 'description', 500, true, 'A short description'), 'The description');
  if char_length(v_body) < 10 then perform ghj_private.fail('MISSING_DESCRIPTION', 'Say in a few more words what the video is about.'); end if;
  v_cat := ghj_private.post_category(p ->> 'category'); v_tags := ghj_private.post_tags(p -> 'tags');
  perform ghj_private.one_at_a_time(v);
  if (select count(*) from public.discover_posts where author_id = v and kind = 'video' and created_at > now() - interval '1 day') >= 20 then
    perform ghj_private.fail('TOO_MANY', 'You have shared 20 videos in the last 24 hours. Please continue tomorrow.'); end if;
  insert into public.contributors (user_id) values (v) on conflict do nothing;
  v_url := 'https://www.tiktok.com/@' || l[2] || '/' || l[3] || '/' || l[1];
  begin
    insert into public.discover_posts (kind, author_id, body, category, tags, video_id, video_url, video_creator)
      values ('video', v, v_body, v_cat, v_tags, l[1], v_url, l[2]) returning * into d;
  exception when unique_violation then
    -- Someone was first (perhaps this second). It is kept as a duplicate: the person sees it in their list, and it never counts.
    select * into o from public.discover_posts where kind = 'video' and video_id = l[1] and status in ('pending', 'approved', 'unavailable', 'removed');
    insert into public.discover_posts (kind, author_id, body, category, tags, video_id, video_url, video_creator, status, duplicate_of)
      values ('video', v, v_body, v_cat, v_tags, l[1], v_url, l[2], 'duplicate', o.id) returning * into d;
    return jsonb_build_object('id', d.id, 'status', 'duplicate', 'mine', coalesce(o.author_id = v, false), 'category', d.category);
  end;
  perform ghj_private.tell_reviewers();
  perform ghj_private.audit(v, 'post.create', 'post', d.id::text, jsonb_build_object('kind', 'video'));
  return jsonb_build_object('id', d.id, 'status', d.status, 'category', d.category);
end; $f$;

-- ════════════════ Administrators ════════════════

-- As in 16, with whose profile it is.
create or replace function public.admin_discover_list(p_status text default null, p_kind text default null, p_category text default null, p_search text default null,
  p_limit int default 30, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare q text := '%' || coalesce(btrim(p_search), '') || '%'; n int := least(greatest(p_limit, 1), 100); v_ids uuid[]; v_total int;
begin
  perform ghj_private.admin();
  with f as (select d.id, d.created_at, d.status from public.discover_posts d left join public.talent_profiles t on t.id = d.talent_id left join auth.users u on u.id = coalesce(d.author_id, t.owner_id) left join public.contributors c on c.user_id = d.author_id
    where (p_status is null or (p_status = 'reported' and exists (select 1 from public.reports r where r.target_type = 'post' and r.target_id = d.id::text and r.status = 'open'))
        or (p_status = 'featured' and d.featured) or (p_status = 'sponsored' and d.sponsor_name is not null) or d.status = p_status)
      and (p_kind is null or d.kind = p_kind) and (p_category is null or d.category = p_category)
      and (d.title ilike q or d.body ilike q or d.video_creator ilike q or d.video_id = btrim(p_search) or u.email ilike q or c.display_name ilike q or t.full_name ilike q))
  select (select count(*) from f), (select array_agg(id) from (select id from f order by case when p_status = 'pending' then created_at end, created_at desc, id limit n offset greatest(p_offset, 0)) x)
    into v_total, v_ids;
  return jsonb_build_object('total', v_total, 'pending', (select count(*) from public.discover_posts where status = 'pending'),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'body', d.body, 'link', d.link, 'category', d.category,
        'category_label', k.label, 'tags', to_jsonb(d.tags), 'video_id', d.video_id, 'video_url', d.video_url, 'creator', d.video_creator, 'status', d.status, 'checked_how', d.checked_how,
        'review_note', d.review_note, 'internal_note', d.internal_note, 'counted', d.counted_at is not null, 'featured', d.featured, 'likes', d.likes, 'comments', d.comments,
        'sponsor', d.sponsor_name, 'sponsor_from', d.sponsor_from, 'sponsor_until', d.sponsor_until, 'created_at', d.created_at, 'published_at', d.published_at,
        'author_id', d.author_id, 'author', coalesce(ghj_private.email_of(coalesce(d.author_id, t.owner_id)), 'deleted account'),
        'talent', case when t.id is not null then jsonb_build_object('name', t.full_name, 'ref', t.slug, 'shown', ghj_private.talent_video_on(t.id)) end, 'company', (select name from public.companies where id = d.company_id),
        'duplicate_of', d.duplicate_of, 'duplicates', (select count(*) from public.discover_posts z where z.duplicate_of = d.id),
        'earlier', (select count(*) from public.discover_posts z where z.video_id = d.video_id and z.status = 'rejected' and z.id <> d.id),
        'reports', (select coalesce(jsonb_agg(jsonb_build_object('reason', r.reason, 'detail', r.detail, 'at', r.created_at)), '[]') from public.reports r where r.target_type = 'post' and r.target_id = d.id::text and r.status = 'open'),
        'history', (select coalesce(jsonb_agg(jsonb_build_object('action', a.action, 'by', ghj_private.email_of(a.actor_id), 'at', a.created_at, 'note', coalesce(a.detail ->> 'note', a.detail ->> 'reason')) order by a.id), '[]')
          from public.audit_log a where a.target_type = 'post' and a.target_id = d.id::text)) order by o.n), '[]')
      from unnest(v_ids) with ordinality o(id, n) join public.discover_posts d on d.id = o.id join public.discover_categories k on k.id = d.category left join public.talent_profiles t on t.id = d.talent_id));
end; $f$;

-- As in 16; profile videos have their own number.
create or replace function public.admin_discover_insights(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare a timestamptz := p_from; b timestamptz := p_to + 1;
begin
  perform ghj_private.admin();
  return jsonb_build_object(
    'videos', (select jsonb_build_object('submitted', count(*), 'verified', count(*) filter (where counted_at is not null), 'approved', count(*) filter (where status = 'approved'), 'pending', count(*) filter (where status = 'pending'),
        'rejected', count(*) filter (where status = 'rejected'), 'duplicate', count(*) filter (where status = 'duplicate'), 'contributors', count(distinct author_id)) from public.discover_posts where kind = 'video' and created_at >= a and created_at < b),
    'posts', (select count(*) from public.discover_posts where kind not in ('video', 'talent_video') and created_at >= a and created_at < b),
    'talent_videos', (select count(*) from public.discover_posts where kind = 'talent_video' and created_at >= a and created_at < b),
    'likes', (select count(*) from public.discover_marks where mark = 'like' and created_at >= a and created_at < b),
    'saves', (select count(*) from public.discover_marks where mark = 'save' and created_at >= a and created_at < b),
    'comments', (select count(*) from public.discover_comments where hidden_at is null and created_at >= a and created_at < b),
    'follows', (select count(*) from public.discover_follows where created_at >= a and created_at < b),
    'reports', (select count(*) from public.reports where target_type in ('post', 'comment') and created_at >= a and created_at < b),
    'credits_issued', (select count(*) from public.talent_credits where source = 'reward' and created_at >= a and created_at < b),
    'credits_given', (select count(*) from public.talent_credits where source = 'correction' and created_at >= a and created_at < b),
    'credits_used', (select count(*) from public.talent_credits where used_at >= a and used_at < b),
    'average', (select round(avg(n), 1) from (select count(*) n from public.discover_posts where counted_at >= a and counted_at < b group by author_id) x),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('label', label, 'videos', n, 'likes', l) order by n desc, label), '[]') from (select c.label, count(*) n, sum(d.likes) l from public.discover_posts d
      join public.discover_categories c on c.id = d.category where d.status = 'approved' and d.published_at >= a and d.published_at < b group by c.label) x),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('who', coalesce(display_name, email), 'videos', n)), '[]') from (select c.display_name, u.email, count(*) n from public.discover_posts d join auth.users u on u.id = d.author_id
      left join public.contributors c on c.user_id = d.author_id where d.counted_at >= a and d.counted_at < b group by 1, 2 order by n desc limit 10) x),
    'weeks', (select coalesce(jsonb_agg(jsonb_build_object('week', w, 'videos', n) order by w), '[]') from (select to_char(date_trunc('week', created_at), 'YYYY-MM-DD') w, count(*) n from public.discover_posts
      where kind = 'video' and created_at >= a and created_at < b group by 1) x));
end; $f$;

-- ════════════════ Who may call what ════════════════
revoke all on function ghj_private.premium_now(public.talent_profiles), ghj_private.talent_video_on(uuid), ghj_private.talent_video(uuid), ghj_private.talent_video_rule(), ghj_private.talent_video_notice(),
  ghj_private.talent_video_state(public.talent_profiles), ghj_private.my_premium_talent(), public.get_my_talent_video(), public.set_my_talent_video(text), public.remove_my_talent_video()
  from public, anon, authenticated, service_role;
grant execute on function ghj_private.talent_video(uuid) to anon, authenticated;   -- browse_talent runs as the visitor; this answers only for live Premium profiles
grant execute on function public.get_my_talent_video(), public.set_my_talent_video(text), public.remove_my_talent_video() to authenticated;

commit;
