-- GamHub Jobs platform, part 9: Discover (the feed) and the contributor programme. Run after 15_pay_before_submission.sql.
--
-- What it adds
--   • Posts for the Discover page: links to TikTok videos sent by the community, career posts, company announcements,
--     opportunities. Nothing is shown before an administrator approves it. Only the link of a video is kept: no video, picture
--     or copy of one is stored.
--   • Likes, saves, comments (switched off to begin with), follows, interests and "not interested".
--   • Contributor programme. Owner's rule, 26 December 2026: 10 unique, verified and approved TikTok videos = 1 free talent
--     listing credit. The database counts, issues and spends the credits; no number sent by a browser is used.
-- What it changes in what is there
--   • reports: a post or a comment can be reported, and "unavailable" is a new reason.
--   • analytics_reports: four new kinds, for results that Google Analytics is told about once.
--   • submit_when_paid(): the notice says "free listing credit" when a credit was used instead of a payment.
-- Nothing here deletes data, and no price, payment, job credit, listing or account is changed. Safe to run again.

begin;
set local lock_timeout = '5s';

-- ════════════════ Tables ════════════════

insert into public.app_settings (key, value) values
  ('discover', 'true'),               -- the community posts on the Discover page
  ('discover_submissions', 'true'),   -- people can send TikTok links and posts
  ('discover_comments', 'false'),     -- comments under posts: they appear at once, so switch on only when someone can watch them
  ('contributor_rewards', 'true')     -- approved videos count towards free talent listing credits
on conflict (key) do nothing;

create table if not exists public.discover_categories (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  label text not null check (char_length(label) between 2 and 60),
  sort int not null default 100,
  active boolean not null default true);
insert into public.discover_categories (id, label, sort) values
  ('jobs-opportunities', 'Jobs and Opportunities', 10), ('career-advice', 'Career Advice', 20), ('education-training', 'Education and Training', 30),
  ('scholarships', 'Scholarships', 40), ('entrepreneurship', 'Entrepreneurship', 50), ('gambian-businesses', 'Gambian Businesses', 60),
  ('workplace-experiences', 'Workplace Experiences', 70), ('professional-development', 'Professional Development', 80),
  ('technology-innovation', 'Technology and Innovation', 90), ('community-discoveries', 'Interesting Community Discoveries', 100), ('other', 'Other', 110)
on conflict (id) do nothing;

create table if not exists public.discover_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('video', 'career', 'opportunity', 'announcement', 'community')),
  author_id uuid references auth.users(id) on delete set null,
  staff boolean not null default false,                 -- written by the GamHub Jobs team
  company_id uuid references public.companies(id) on delete set null,
  title text check (char_length(title) <= 140),
  body text not null default '' check (char_length(body) <= 3000),
  link text check (char_length(link) <= 500),
  category text not null references public.discover_categories(id),
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  video_id text check (video_id ~ '^[0-9]{15,20}$'),    -- TikTok's own number: the same video is the same number in every link
  video_url text,
  video_creator text,                                   -- the @name in the TikTok link: the person who made the video
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'unavailable', 'removed', 'duplicate')),
  duplicate_of uuid references public.discover_posts(id) on delete set null,
  checked_how text check (checked_how in ('player', 'by_hand')),   -- how the reviewer saw that the video plays
  review_note text check (char_length(review_note) <= 1000),       -- the person who sent it sees this
  internal_note text check (char_length(internal_note) <= 2000),   -- administrators only
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  published_at timestamptz,
  counted_at timestamptz,                               -- counts towards a reward since
  uncounted_at timestamptz,
  featured boolean not null default false,
  comments_on boolean not null default true,
  likes int not null default 0,
  comments int not null default 0,
  sponsor_name text check (char_length(sponsor_name) <= 80),
  sponsor_from timestamptz,
  sponsor_until timestamptz,
  sponsor_payment uuid references public.payments(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'video') = (video_id is not null)),
  check (kind <> 'video' or video_url is not null));
-- One entry for each video, whoever sends it and however the link is written. A rejected one may be sent again, better described.
create unique index if not exists discover_posts_one_video on public.discover_posts (video_id) where status in ('pending', 'approved', 'unavailable', 'removed');
-- One video is counted for one person, ever.
create unique index if not exists discover_posts_counted_once on public.discover_posts (video_id) where counted_at is not null;
create index if not exists discover_posts_feed on public.discover_posts (published_at desc, id desc) where status = 'approved';
create index if not exists discover_posts_author on public.discover_posts (author_id, created_at desc);
create index if not exists discover_posts_queue on public.discover_posts (status, created_at);

create table if not exists public.discover_marks (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.discover_posts(id) on delete cascade,
  mark text not null check (mark in ('like', 'save')),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id, mark));
create index if not exists discover_marks_post on public.discover_marks (post_id, mark);

create table if not exists public.discover_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.discover_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden_at timestamptz,
  created_at timestamptz not null default now());
create index if not exists discover_comments_post on public.discover_comments (post_id, created_at);

create table if not exists public.discover_follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  company_ref text not null check (company_ref ~ '^[A-Za-z0-9_-]{1,100}$'),   -- the company's page address
  created_at timestamptz not null default now(),
  primary key (user_id, company_ref));
create table if not exists public.discover_hides (
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null check (item ~ '^(post|job|company|talent|type|category):.{1,120}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, item));
create table if not exists public.discover_interests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  categories text[] not null default '{}',
  fields text[] not null default '{}',
  job_types text[] not null default '{}',
  location text,
  updated_at timestamptz not null default now());

create table if not exists public.contributors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) between 2 and 40),   -- shown beside their posts only if they choose one
  level text check (level in ('community', 'active', 'trusted')),
  featured_at timestamptz,
  suspended_at timestamptz,
  suspended_reason text check (char_length(suspended_reason) <= 500),
  created_at timestamptz not null default now());
-- Everything about the programme that an administrator can change. The 10 videos are the rule itself: reward_step() below.
create table if not exists public.contributor_rules (
  id boolean primary key default true check (id),
  plan text not null default 'premium30',               -- what one credit buys: this talent plan, for its own number of days
  active_at int not null default 30 check (active_at > 0),
  trusted_at int not null default 50 check (trusted_at > 0),
  trusted_max_rejected int not null default 10 check (trusted_max_rejected between 0 and 100));   -- in percent
insert into public.contributor_rules (id) values (true) on conflict do nothing;

/* Credits for a talent listing. Kept apart from job_credits, so one can never be used as the other. One row is one credit. */
create table if not exists public.talent_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('reward', 'correction')),
  milestone int check (milestone > 0),                  -- 1 for the first 10 videos, 2 for 20, ...
  plan text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  used_for uuid references public.talent_profiles(id) on delete set null,
  withdrawn_at timestamptz,
  check ((source = 'reward') = (milestone is not null)),
  check (used_at is null or withdrawn_at is null));
create unique index if not exists talent_credits_milestone on public.talent_credits (user_id, milestone) where source = 'reward';
/* What happened to the credits, in order. Rows are only ever added. */
create table if not exists public.talent_credit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  credit_id uuid not null references public.talent_credits(id) on delete cascade,
  event text not null check (event in ('earned', 'used', 'given', 'withdrawn')),
  milestone int,
  post_id uuid references public.discover_posts(id) on delete set null,   -- the approval that completed the milestone
  actor_id uuid references auth.users(id) on delete set null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now());
create index if not exists talent_credit_log_user on public.talent_credit_log (user_id, id desc);

do $$
declare t text;
begin
  foreach t in array array['discover_categories', 'discover_posts', 'discover_marks', 'discover_comments', 'discover_follows', 'discover_hides',
    'discover_interests', 'contributors', 'contributor_rules', 'talent_credits', 'talent_credit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);   -- browsers use the functions below, nothing else
  end loop;
end $$;

alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check check (target_type in ('job', 'company', 'talent', 'post', 'comment'));
alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check check (reason in ('scam', 'wrong_information', 'offensive', 'duplicate', 'expired', 'unavailable', 'other'));
alter table public.analytics_reports drop constraint if exists analytics_reports_kind_check;
alter table public.analytics_reports add constraint analytics_reports_kind_check
  check (kind in ('purchase', 'refund', 'job', 'company', 'talent', 'video_approved', 'video_rejected', 'credit', 'level'));

-- ════════════════ Helpers (not callable from browsers) ════════════════

/** The rule of the programme: this many approved videos earn one credit. */
create or replace function ghj_private.reward_step() returns int language sql immutable set search_path = '' as $f$ select 10; $f$;

/** The number and maker of a video from a full TikTok link, or an error. Nothing but tiktok.com is accepted. */
create or replace function ghj_private.tiktok_link(p_url text) returns text[]
language plpgsql immutable set search_path = '' as $f$
declare u text := btrim(coalesce(p_url, '')); m text[];
begin
  m := regexp_match(u, '^https?://(?:www\.|m\.)?tiktok\.com/@([A-Za-z0-9._]{2,30})/(video|photo)/([0-9]{15,20})/?(?:[?#][^\s<>"'']*)?$', 'i');
  if m is not null then return array[m[3], lower(m[1]), lower(m[2])]; end if;
  if u ~ '[<>]' then perform ghj_private.fail('BAD_VIDEO_LINK', 'Paste only the link of the video, not the embed code.'); end if;
  if u ~* '^https?://(vm|vt|www|m)?\.?tiktok\.com(/|$)' then
    perform ghj_private.fail('NOT_A_VIDEO', 'That is a TikTok link, but not the full link of one video. It should look like https://www.tiktok.com/@name/video/1234567890123456789.');
  end if;
  perform ghj_private.fail('NOT_TIKTOK', 'Only TikTok video links can be shared here.');
end; $f$;

/** Short text typed by people: one line, no web addresses, email addresses or phone numbers. */
create or replace function ghj_private.plain(p_text text, p_label text) returns text
language plpgsql immutable set search_path = '' as $f$
begin
  if p_text ~* '(https?://|www\.|[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z])' or p_text ~ '\+?\d([\s().-]?\d){6,}' then
    perform ghj_private.fail('NO_CONTACTS', p_label || ' cannot hold web addresses, email addresses or phone numbers.');
  end if;
  return regexp_replace(p_text, '[[:cntrl:]]+', ' ', 'g');
end; $f$;

create or replace function ghj_private.post_tags(p jsonb) returns text[]
language plpgsql immutable set search_path = '' as $f$
declare v text[];
begin
  if p is null or jsonb_typeof(p) <> 'array' then return '{}'; end if;
  select coalesce(array_agg(distinct x), '{}') into v from (
    select lower(btrim(regexp_replace(t, '[^[:alnum:] -]+', '', 'g'))) x from jsonb_array_elements_text(p) t) s where char_length(x) between 2 and 30;
  if cardinality(v) > 5 then perform ghj_private.fail('TOO_MANY_TAGS', 'Use at most 5 tags.'); end if;
  return v;
end; $f$;

create or replace function ghj_private.post_category(p_id text) returns text
language plpgsql stable security definer set search_path = '' as $f$
begin
  if not exists (select 1 from public.discover_categories where id = p_id and active) then perform ghj_private.fail('MISSING_CATEGORY', 'Choose a category.'); end if;
  return p_id;
end; $f$;

/** One thing at a time for each person, so that two requests at the same moment cannot both pass a limit or take one credit. */
create or replace function ghj_private.one_at_a_time(p_user uuid) returns void
language sql volatile set search_path = '' as $f$ select pg_advisory_xact_lock(hashtextextended('ghj-discover:' || p_user, 0)); $f$;

/** One notice a day is enough: the list in the dashboard shows the rest. */
create or replace function ghj_private.tell_reviewers() returns void
language sql security definer set search_path = '' as $f$
  select ghj_private.notify(p.id, 'review', 'New posts to review for Discover', 'Open Discover in the admin dashboard to see them.', '/admin?tab=discover') from public.profiles p
  where p.role = 'admin' and p.disabled_at is null and not exists (select 1 from public.notifications n where n.user_id = p.id
    and n.link = '/admin?tab=discover' and n.read_at is null and n.created_at > now() - interval '1 day');
$f$;

create or replace function ghj_private.verified_videos(p_user uuid) returns int
language sql stable security definer set search_path = '' as $f$
  select count(*)::int from public.discover_posts where author_id = p_user and counted_at is not null;
$f$;

/** Recognition from the record: 'community' at the first credit, then 'active' and 'trusted' as the rules say. */
create or replace function ghj_private.level_of(p_user uuid) returns text
language sql stable security definer set search_path = '' as $f$
  select case when s.n >= r.trusted_at and s.bad * 100 <= r.trusted_max_rejected * (s.n + s.bad) then 'trusted'
    when s.n >= r.active_at then 'active' when s.n >= ghj_private.reward_step() then 'community' end
  from public.contributor_rules r, (select count(*) filter (where counted_at is not null) n,
    count(*) filter (where status in ('rejected', 'removed')) bad from public.discover_posts where author_id = p_user and kind = 'video') s;
$f$;
create or replace function ghj_private.level_name(p_level text) returns text language sql immutable set search_path = '' as $f$
  select case p_level when 'community' then 'Community Contributor' when 'active' then 'Active Contributor' when 'trusted' then 'Trusted Contributor' end; $f$;

/** Counts an approved video for the person who sent it, and gives the credits that are due. Runs inside the approval, so both happen or neither. */
create or replace function ghj_private.count_video(p_post uuid, p_reviewer uuid) returns int
language plpgsql security definer set search_path = '' as $f$
declare d public.discover_posts; c public.contributors; n int; m int; v_credit uuid; v_new int := 0; v_plan text; v_level text; v_total int;
begin
  select * into d from public.discover_posts where id = p_post;
  if d.kind <> 'video' or d.status <> 'approved' or d.author_id is null or d.staff or d.counted_at is not null or d.uncounted_at is not null
     or d.author_id = p_reviewer                             -- nobody approves their own reward
     or not ghj_private.setting_on('contributor_rewards') then return 0; end if;
  perform ghj_private.one_at_a_time(d.author_id);
  insert into public.contributors (user_id) values (d.author_id) on conflict do nothing;
  select * into c from public.contributors where user_id = d.author_id for update;
  if c.suspended_at is not null or exists (select 1 from public.profiles where id = d.author_id and disabled_at is not null) then return 0; end if;
  if exists (select 1 from public.discover_posts where video_id = d.video_id and counted_at is not null) then return 0; end if;
  update public.discover_posts set counted_at = now() where id = p_post;
  n := ghj_private.verified_videos(d.author_id);
  select plan into v_plan from public.contributor_rules;
  for m in 1 .. n / ghj_private.reward_step() loop
    insert into public.talent_credits (user_id, source, milestone, plan) values (d.author_id, 'reward', m, v_plan) on conflict do nothing returning id into v_credit;
    if found then
      v_new := v_new + 1;
      insert into public.talent_credit_log (user_id, credit_id, event, milestone, post_id, actor_id) values (d.author_id, v_credit, 'earned', m, p_post, null);
      perform ghj_private.audit(null, 'contributor.credit', 'credit', v_credit::text, jsonb_build_object('user', d.author_id, 'milestone', m, 'post', p_post));
      select count(*) into v_total from public.talent_credits where user_id = d.author_id and source = 'reward';
      perform ghj_private.notify(d.author_id, 'reward', 'You earned a free talent listing credit',
        'Congratulations! You''ve contributed ' || m * ghj_private.reward_step() || ' verified TikTok videos to the GamHub Jobs community. You''ve earned '
        || v_total || ' free talent listing credit' || case when v_total = 1 then '' else 's' end || '.', '/dashboard?tab=contributor');
    end if;
  end loop;
  v_level := ghj_private.level_of(d.author_id);
  if v_level is distinct from c.level then
    update public.contributors set level = v_level where user_id = d.author_id;
    if v_level is not null and coalesce(array_position(array['community', 'active', 'trusted'], c.level), 0) < array_position(array['community', 'active', 'trusted'], v_level) then
      perform ghj_private.notify(d.author_id, 'reward', 'You are now a ' || ghj_private.level_name(v_level), 'Thank you for sharing useful videos with the community.', '/dashboard?tab=contributor');
    end if;
  end if;
  return v_new;
end; $f$;

/** A post as visitors see it. Nothing here tells who sent it, unless they chose a name to show. */
create or replace function ghj_private.post_card(d public.discover_posts, p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select jsonb_strip_nulls(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'body', d.body, 'link', d.link, 'category', d.category,
    'category_label', (select label from public.discover_categories where id = d.category), 'tags', to_jsonb(d.tags), 'published_at', d.published_at,
    'by', case when d.staff then 'GamHub Jobs' else (select display_name from public.contributors where user_id = d.author_id) end,
    'level', case when not d.staff then (select case when featured_at is not null then 'featured' else level end from public.contributors where user_id = d.author_id and display_name is not null) end,
    'company', (select jsonb_build_object('ref', c.slug, 'name', c.name, 'logo', c.logo_url) from public.companies c where c.id = d.company_id and c.status = 'approved'),
    'video', case when d.kind = 'video' then jsonb_build_object('id', d.video_id, 'url', d.video_url, 'creator', d.video_creator) end,
    'likes', d.likes, 'comments', d.comments, 'comments_on', d.comments_on and ghj_private.setting_on('discover_comments'), 'featured', d.featured,
    'sponsor', case when d.sponsor_name is not null and now() between d.sponsor_from and d.sponsor_until then d.sponsor_name end,
    'liked', exists (select 1 from public.discover_marks where user_id = p_user and post_id = d.id and mark = 'like'),
    'saved', exists (select 1 from public.discover_marks where user_id = p_user and post_id = d.id and mark = 'save'),
    'mine', coalesce(d.author_id = p_user, false)));
$f$;

-- ════════════════ Reading the feed (everyone) ════════════════

/** Approved posts, newest first. p_before and p_before_id come from "next" of the page before, so nothing is repeated or skipped when new posts arrive. */
create or replace function public.get_discover_posts(p_tab text default null, p_category text default null, p_before timestamptz default null,
  p_before_id uuid default null, p_limit int default 12) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := auth.uid(); n int := least(greatest(coalesce(p_limit, 12), 1), 30); v_rows public.discover_posts[]; v_last public.discover_posts;
begin
  if not ghj_private.setting_on('discover') then return jsonb_build_object('items', '[]'::jsonb, 'off', true); end if;
  select array_agg(d order by d.published_at desc, d.id desc) into v_rows from (
    select * from public.discover_posts x where x.status = 'approved'
      and (p_tab is null or (p_tab = 'videos' and x.kind = 'video') or (p_tab = 'companies' and x.kind = 'announcement')
        or (p_tab = 'career' and x.kind in ('career', 'opportunity', 'community')))
      and (p_category is null or x.category = p_category)
      and (p_before is null or (x.published_at, x.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
      and (v is null or not exists (select 1 from public.discover_hides h where h.user_id = v and h.item in ('post:' || x.id, 'category:' || x.category,
        'type:' || case when x.kind = 'video' then 'video' else 'post' end)))
    order by x.published_at desc, x.id desc limit n + 1) d;
  if v_rows is null then return jsonb_build_object('items', '[]'::jsonb); end if;
  if cardinality(v_rows) > n then v_last := v_rows[n]; end if;
  return jsonb_build_object('items', (select jsonb_agg(ghj_private.post_card(r, v) order by r.published_at desc, r.id desc) from unnest(v_rows[1:n]) r),
    'next', case when v_last.id is not null then jsonb_build_object('at', v_last.published_at, 'id', v_last.id) end);
end; $f$;

create or replace function public.get_discover_post(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select ghj_private.post_card(d, auth.uid()) from public.discover_posts d where d.id = p_id and d.status = 'approved' and ghj_private.setting_on('discover');
$f$;

create or replace function public.get_discover_options() returns jsonb
language sql stable security definer set search_path = '' as $f$
  select jsonb_build_object('categories', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label) order by sort, label), '[]') from public.discover_categories where active),
    'on', ghj_private.setting_on('discover'), 'submissions', ghj_private.setting_on('discover_submissions'), 'rewards', ghj_private.setting_on('contributor_rewards'),
    'step', ghj_private.reward_step(), 'credit', (select jsonb_build_object('label', p.label, 'days', p.days) from public.contributor_rules r
      join public.plans p on p.listing_type = 'talent' and p.plan = r.plan),
    'top', (select jsonb_build_object('name', c.display_name, 'videos', s.n) from (select author_id, count(*) n from public.discover_posts
        where counted_at > now() - interval '30 days' group by author_id having count(*) >= 3) s
      join public.contributors c on c.user_id = s.author_id and c.display_name is not null and c.suspended_at is null order by s.n desc, c.display_name limit 1));
$f$;

create or replace function public.get_discover_comments(p_post uuid) returns jsonb
language sql stable security definer set search_path = '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'body', x.body, 'at', x.created_at, 'by', coalesce(x.display_name, 'Community member'), 'mine', coalesce(x.user_id = auth.uid(), false)) order by x.created_at), '[]')
  from (select k.*, c.display_name from public.discover_comments k join public.discover_posts d on d.id = k.post_id and d.status = 'approved' and d.comments_on
    left join public.contributors c on c.user_id = k.user_id where k.post_id = p_post and k.hidden_at is null and ghj_private.setting_on('discover_comments')
    order by k.created_at desc limit 100) x;
$f$;

-- ════════════════ What a signed-in person can do ════════════════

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
    select * into o from public.discover_posts where video_id = l[1] and status in ('pending', 'approved', 'unavailable', 'removed');
    insert into public.discover_posts (kind, author_id, body, category, tags, video_id, video_url, video_creator, status, duplicate_of)
      values ('video', v, v_body, v_cat, v_tags, l[1], v_url, l[2], 'duplicate', o.id) returning * into d;
    return jsonb_build_object('id', d.id, 'status', 'duplicate', 'mine', coalesce(o.author_id = v, false), 'category', d.category);
  end;
  perform ghj_private.tell_reviewers();
  perform ghj_private.audit(v, 'post.create', 'post', d.id::text, jsonb_build_object('kind', 'video'));
  return jsonb_build_object('id', d.id, 'status', d.status, 'category', d.category);
end; $f$;

/** A written post. A company announcement needs an approved company. What the team writes is published at once; the rest is reviewed. */
create or replace function public.submit_post(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_admin boolean := ghj_private.is_admin(v); v_kind text := p ->> 'kind'; v_company uuid; d public.discover_posts;
begin
  if v_admin then perform ghj_private.admin(); end if;
  if not v_admin and not (ghj_private.setting_on('discover') and ghj_private.setting_on('discover_submissions')) then
    perform ghj_private.fail('SUBMISSIONS_OFF', 'Posting is paused at the moment. Please try again later.'); end if;
  if v_kind is null or v_kind not in ('career', 'opportunity', 'announcement', 'community') then perform ghj_private.fail('MISSING_KIND', 'Choose the kind of post.'); end if;
  if v_kind = 'announcement' then
    select id into v_company from public.companies where owner_id = v and status = 'approved' and (expires_at is null or expires_at > now());
    if v_company is null then perform ghj_private.fail('NO_COMPANY', 'Announcements are for companies listed on GamHub Jobs. Add your company first; you can post when it is live.'); end if;
  end if;
  perform ghj_private.one_at_a_time(v);
  if not v_admin and (select count(*) from public.discover_posts where author_id = v and kind <> 'video' and created_at > now() - interval '1 day') >= 5 then
    perform ghj_private.fail('TOO_MANY', 'You have sent 5 posts in the last 24 hours. Please continue tomorrow.'); end if;
  insert into public.discover_posts (kind, author_id, staff, company_id, title, body, link, category, tags, status, published_at, reviewed_by, reviewed_at)
  values (v_kind, v, v_admin and v_company is null, v_company, ghj_private.plain(ghj_private.txt(p, 'title', 140, true, 'A title'), 'The title'), ghj_private.txt(p, 'body', 3000, true, 'The text'),
    ghj_private.web_address(ghj_private.txt(p, 'link', 500, false, 'The link'), 'The link'), ghj_private.post_category(p ->> 'category'), ghj_private.post_tags(p -> 'tags'),
    case when v_admin then 'approved' else 'pending' end, case when v_admin then now() end, case when v_admin then v end, case when v_admin then now() end) returning * into d;
  if not v_admin then perform ghj_private.tell_reviewers(); end if;
  perform ghj_private.audit(v, 'post.create', 'post', d.id::text, jsonb_build_object('kind', v_kind));
  return jsonb_build_object('id', d.id, 'status', d.status, 'category', d.category);
end; $f$;

create or replace function public.withdraw_my_post(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  -- One that was never shown leaves no trace, so the video can be sent by someone else. A written post that is live is taken down.
  delete from public.discover_posts where id = p_id and author_id = v and status = 'pending';
  if not found then
    update public.discover_posts set status = 'removed', review_note = 'Taken back by the person who sent it', updated_at = now()
      where id = p_id and author_id = v and status = 'approved' and kind <> 'video';
  end if;
  if not found then perform ghj_private.fail('NOT_FOUND', 'This can no longer be taken back. Write to us and we remove it.'); end if;
  perform ghj_private.audit(v, 'post.withdraw', 'post', p_id::text);
end; $f$;

create or replace function public.mark_post(p_id uuid, p_mark text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); n int;
begin
  if p_mark is null or p_mark not in ('like', 'save') then perform ghj_private.fail('BAD_MARK', 'Unknown action.'); end if;
  if p_on then
    perform 1 from public.discover_posts where id = p_id and status = 'approved' for update;
    if not found then perform ghj_private.fail('NOT_FOUND', 'This post is no longer available.'); end if;
    if (select count(*) from public.discover_marks where user_id = v and created_at > now() - interval '1 hour') >= 200 then
      perform ghj_private.fail('TOO_MANY', 'That is a lot in one hour. Please try again later.'); end if;
    insert into public.discover_marks (user_id, post_id, mark) values (v, p_id, p_mark) on conflict do nothing;
  else delete from public.discover_marks where user_id = v and post_id = p_id and mark = p_mark; end if;
  if p_mark = 'like' then
    update public.discover_posts set likes = (select count(*) from public.discover_marks where post_id = p_id and mark = 'like') where id = p_id returning likes into n;
  end if;
  return jsonb_build_object('on', p_on, 'likes', n);
end; $f$;

create or replace function public.follow_company(p_ref text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if not p_on then delete from public.discover_follows where user_id = v and company_ref = p_ref; return; end if;
  if (select count(*) from public.discover_follows where user_id = v) >= 300 then perform ghj_private.fail('TOO_MANY', 'You follow 300 companies already.'); end if;
  insert into public.discover_follows (user_id, company_ref) values (v, p_ref) on conflict do nothing;
exception when check_violation or not_null_violation then perform ghj_private.fail('NOT_FOUND', 'Company not found.');
end; $f$;

/** p_item null: show everything again. */
create or replace function public.hide_in_discover(p_item text) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if p_item is null then delete from public.discover_hides where user_id = v; return; end if;
  if (select count(*) from public.discover_hides where user_id = v) >= 1000 then   -- the oldest makes room
    delete from public.discover_hides where user_id = v and item = (select item from public.discover_hides where user_id = v order by created_at limit 1); end if;
  insert into public.discover_hides (user_id, item) values (v, p_item) on conflict do nothing;
exception when check_violation then perform ghj_private.fail('BAD_ITEM', 'That cannot be hidden.');
end; $f$;

create or replace function public.save_my_interests(p jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  insert into public.discover_interests (user_id, categories, fields, job_types, location, updated_at)
  select v, l.c, l.f, l.t, ghj_private.txt(p, 'location', 100), now() from (select
    array(select left(x, 60) from jsonb_array_elements_text(coalesce(p -> 'categories', '[]')) x limit 20) c,
    array(select left(x, 80) from jsonb_array_elements_text(coalesce(p -> 'fields', '[]')) x limit 20) f,
    array(select left(x, 40) from jsonb_array_elements_text(coalesce(p -> 'job_types', '[]')) x limit 10) t) l
  on conflict (user_id) do update set categories = excluded.categories, fields = excluded.fields, job_types = excluded.job_types, location = excluded.location, updated_at = now();
end; $f$;

/** What the "For You" order is made from: only what this person chose or did on GamHub Jobs. */
create or replace function public.get_my_discover() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  return jsonb_build_object(
    'interests', (select to_jsonb(i) - 'user_id' - 'updated_at' from public.discover_interests i where user_id = v),
    'follows', (select coalesce(jsonb_agg(company_ref), '[]') from public.discover_follows where user_id = v),
    'hidden', (select coalesce(jsonb_agg(item), '[]') from public.discover_hides where user_id = v),
    'talent', (select jsonb_build_object('category', category, 'skills', to_jsonb(skills), 'location', location) from public.talent_profiles where owner_id = v),
    'applied', (select coalesce(jsonb_agg(distinct j.category), '[]') from public.applications a join public.jobs j on j.id = a.job_id where a.applicant_id = v and j.category is not null),
    'marked', (select coalesce(jsonb_agg(distinct d.category), '[]') from public.discover_marks m join public.discover_posts d on d.id = m.post_id where m.user_id = v),
    'company', (select status = 'approved' from public.companies where owner_id = v));
end; $f$;

create or replace function public.get_saved_posts() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', coalesce(d.title, left(d.body, 90)), 'at', m.created_at) order by m.created_at desc), '[]')
    from public.discover_marks m join public.discover_posts d on d.id = m.post_id and d.status = 'approved' where m.user_id = v and m.mark = 'save');
end; $f$;

create or replace function public.add_discover_comment(p_post uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_body text := btrim(coalesce(p_body, '')); k public.discover_comments;
begin
  if not ghj_private.setting_on('discover_comments') then perform ghj_private.fail('COMMENTS_OFF', 'Comments are switched off.'); end if;
  if v_body = '' then perform ghj_private.fail('MISSING_BODY', 'Write your comment first.'); end if;
  if char_length(v_body) > 500 then perform ghj_private.fail('TOO_LONG_BODY', 'A comment can have at most 500 characters.'); end if;
  v_body := ghj_private.plain(v_body, 'A comment');
  perform ghj_private.one_at_a_time(v);
  if (select count(*) from public.discover_comments where user_id = v and created_at > now() - interval '1 hour') >= 10 then
    perform ghj_private.fail('TOO_MANY', 'You have written 10 comments in the last hour. Please try again later.'); end if;
  if exists (select 1 from public.discover_comments where user_id = v and post_id = p_post and body = v_body) then
    perform ghj_private.fail('ALREADY_SAID', 'You have already written this here.'); end if;
  perform 1 from public.discover_posts where id = p_post and status = 'approved' and comments_on for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Comments are closed here.'); end if;
  insert into public.discover_comments (post_id, user_id, body) values (p_post, v, v_body) returning * into k;
  update public.discover_posts set comments = (select count(*) from public.discover_comments where post_id = p_post and hidden_at is null) where id = p_post;
  return jsonb_build_object('id', k.id);
end; $f$;

create or replace function public.delete_my_comment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); v_post uuid;
begin
  delete from public.discover_comments where id = p_id and user_id = v returning post_id into v_post;
  update public.discover_posts set comments = (select count(*) from public.discover_comments where post_id = v_post and hidden_at is null) where id = v_post;
end; $f$;

-- As in 08, with posts and comments.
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
  if (p_type = 'post' and not exists (select 1 from public.discover_posts where id::text = p_target and status = 'approved'))
     or (p_type = 'comment' and not exists (select 1 from public.discover_comments where id::text = p_target and hidden_at is null)) then
    perform ghj_private.fail('NOT_PUBLIC', 'This is no longer shown.');
  end if;
  insert into public.reports (reporter_id, target_type, target_id, reason, detail)
  values (v, p_type, left(p_target, 100), p_reason, left(coalesce(p_detail, ''), 2000));
  perform ghj_private.notify_admins('report', 'New report: ' || p_type || ' (' || replace(p_reason, '_', ' ') || ')', '', '/admin?tab=reports');
exception
  when unique_violation then perform ghj_private.fail('ALREADY_REPORTED', 'You have already reported this. We will look at it.');
  when check_violation then perform ghj_private.fail('BAD_REPORT', 'Please choose a reason.');
end; $f$;

-- ════════════════ The contributor's own page ════════════════

create or replace function public.get_my_contributor() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); n int := ghj_private.verified_videos(v); s int := ghj_private.reward_step(); c public.contributors;
begin
  select * into c from public.contributors where user_id = v;
  return jsonb_build_object('step', s, 'verified', n, 'into_step', n % s, 'next_at', (n / s + 1) * s,
    'submitted', (select count(*) from public.discover_posts where author_id = v and kind = 'video'),
    'by_status', (select coalesce(jsonb_object_agg(status, k), '{}') from (select status, count(*) k from public.discover_posts where author_id = v and kind = 'video' group by status) x),
    'earned', (select count(*) from public.talent_credits where user_id = v and withdrawn_at is null),
    'used', (select count(*) from public.talent_credits where user_id = v and used_at is not null),
    'left', (select count(*) from public.talent_credits where user_id = v and used_at is null and withdrawn_at is null),
    'credit', (select jsonb_build_object('label', p.label, 'days', p.days) from public.contributor_rules r join public.plans p on p.listing_type = 'talent' and p.plan = r.plan),
    'name', c.display_name, 'level', ghj_private.level_name(c.level), 'featured', c.featured_at is not null, 'suspended', c.suspended_at is not null, 'suspended_reason', c.suspended_reason,
    'rewards_on', ghj_private.setting_on('contributor_rewards'),
    'videos', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'text', coalesce(x.title, x.body), 'url', x.video_url, 'creator', x.video_creator, 'status', x.status,
        'counted', x.counted_at is not null, 'note', case when x.status in ('rejected', 'removed', 'unavailable') then x.review_note end, 'at', x.created_at) order by x.created_at desc), '[]')
      from (select * from public.discover_posts where author_id = v order by created_at desc limit 100) x),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('event', l.event, 'milestone', l.milestone, 'videos', l.milestone * s, 'note', case when l.event in ('given', 'withdrawn') then l.note end,
        'ref', ghj_private.ref('TC', l.credit_id), 'at', l.created_at) order by l.id desc), '[]') from public.talent_credit_log l where l.user_id = v));
end; $f$;

create or replace function public.set_my_contributor_name(p_name text) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); n text := nullif(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'), '');
begin
  if n is not null then
    if n !~ '^[[:alnum:]][[:alnum:] .''-]{1,39}$' then perform ghj_private.fail('BAD_NAME', 'Use 2 to 40 letters or numbers.'); end if;
    if n ~* 'gam\s*hub|admin|official|moderator' then perform ghj_private.fail('BAD_NAME', 'Please choose another name: this one looks like the GamHub Jobs team.'); end if;
    n := ghj_private.plain(n, 'The name');
  end if;
  insert into public.contributors (user_id, display_name) values (v, n) on conflict (user_id) do update set display_name = excluded.display_name;
end; $f$;

/** Free talent listing credits this person can use now, and what one gives. */
create or replace function public.get_my_talent_credits() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  return (select jsonb_build_object('left', count(*), 'plan', min(c.plan), 'label', min(p.label), 'days', min(p.days)) from (select * from public.talent_credits
      where user_id = v and used_at is null and withdrawn_at is null order by created_at, id) c
    left join public.plans p on p.listing_type = 'talent' and p.plan = c.plan);
end; $f$;

-- As in 15; the notice names the credit when one was used.
create or replace function ghj_private.submit_when_paid() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare v_company boolean := tg_table_name = 'companies'; v_name text; v_ref text; v_tab text; v_credit boolean := coalesce(current_setting('ghj.talent_credit', true), '') = 'on';
begin
  if old.awaiting_plan is null or new.plan = 'free' then return new; end if;
  new.awaiting_plan := null;
  if new.status <> 'pending' and new.pending_change is null then return new; end if;
  v_name := coalesce(to_jsonb(new) ->> 'name', to_jsonb(new) ->> 'full_name');
  v_ref := ghj_private.ref(case when v_company then 'CO' else 'TP' end, new.id);
  v_tab := case when v_company then 'company' else 'talent' end;
  perform ghj_private.notify(new.owner_id, 'review', case when v_company then 'We received your company profile: ' || v_name else 'We received your talent profile' end,
    'Reference ' || v_ref || case when v_credit then '. Your free listing credit is used instead of a payment.' else '. Your payment is confirmed.' end
    || ' Our team reviews it, usually within 24 hours.', '/dashboard?tab=' || v_tab);
  perform ghj_private.notify_admins('review', case when new.pending_change is not null and new.status = 'approved' then 'Paid changes to review: '
    when v_company then 'Paid company to review: ' when v_credit then 'Talent profile (free credit) to review: ' else 'Paid talent profile to review: ' end || v_name, v_ref, '/admin?tab=' || case when v_company then 'companies' else 'talent' end);
  return new;
end; $f$;

/** Uses one free credit instead of a payment. p is the talent form; without it, the profile already saved is used.
    Saving the profile, starting the plan and spending the credit are one step: if any part is refused, the credit is still there. */
create or replace function public.use_talent_credit(p jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); c public.talent_credits; t public.talent_profiles; pl public.plans; v_saved jsonb; r record;
begin
  perform ghj_private.one_at_a_time(v);
  select * into c from public.talent_credits where user_id = v and used_at is null and withdrawn_at is null order by created_at, id limit 1 for update;
  if not found then perform ghj_private.fail('NO_CREDIT', 'You have no free talent listing credit left.'); end if;
  pl := ghj_private.plan_of('talent', c.plan);
  select * into t from public.talent_profiles where owner_id = v for update;
  if found and t.plan <> 'free' and (t.expires_at is null or t.expires_at > now()) then
    if t.approved_at is null then perform ghj_private.fail('ALREADY_PAID', 'Your profile already has a plan and is waiting for review. Your credit is kept.'); end if;
    if t.plan <> c.plan and coalesce((select price from public.plans where listing_type = 'talent' and plan = t.plan), 0) >= pl.price then
      perform ghj_private.fail('BETTER_PLAN', 'Your profile already has a higher plan until ' || coalesce(to_char(t.expires_at, 'DD Mon YYYY'), 'further notice') || '. Your credit is kept: use it after that day.');
    end if;
  end if;
  perform set_config('ghj.talent_credit', 'on', true);
  if p is not null then v_saved := public.save_my_talent_profile(p - 'plan');
  elsif t.id is null then perform ghj_private.fail('NO_PROFILE', 'Create your talent profile first.');
  elsif t.status in ('hidden', 'rejected') then perform ghj_private.fail('NEEDS_CHANGES', 'Your profile was not approved. Correct it and save it first, then use your credit.'); end if;
  update public.talent_profiles set plan = c.plan, featured = pl.featured,
    expires_at = case when approved_at is not null then ghj_private.plan_end(plan, c.plan, expires_at, pl.days) else expires_at end, updated_at = now()
    where owner_id = v returning * into t;
  update public.talent_credits set used_at = now(), used_for = t.id where id = c.id;
  insert into public.talent_credit_log (user_id, credit_id, event, milestone, actor_id, note) values (v, c.id, 'used', c.milestone, v, ghj_private.ref('TP', t.id));
  -- An order for this profile that nobody has begun to pay is not needed any more. One that was opened at ModemPay stays, in case it is being paid.
  for r in update public.payments y set status = 'cancelled', updated_at = now() where y.user_id = v and y.listing_type = 'talent' and y.target_id = t.id and y.status = 'pending'
      and not exists (select 1 from public.payment_intents i where i.payment_id = y.id) returning y.id loop
    perform ghj_private.audit(v, 'payment.cancel', 'payment', r.id::text, jsonb_build_object('note', 'A free credit was used instead'));
  end loop;
  perform set_config('ghj.talent_credit', '', true);
  perform ghj_private.notify(v, 'reward', 'Free talent listing credit used', 'Credit ' || ghj_private.ref('TC', c.id) || ' was used for your talent profile: ' || pl.label || ', ' || pl.days || ' days'
    || case when t.approved_at is null then ' from the day it is approved.' else '.' end, '/dashboard?tab=contributor');
  perform ghj_private.audit(v, 'contributor.credit_used', 'credit', c.id::text, jsonb_build_object('talent', t.id, 'plan', c.plan));
  return to_jsonb(t) - 'reviewed_by' || jsonb_build_object('reference', ghj_private.ref('TP', t.id), 'credit', ghj_private.ref('TC', c.id),
    'credits_left', (select count(*) from public.talent_credits where user_id = v and used_at is null and withdrawn_at is null));
end; $f$;

/** Results decided by a reviewer or by the database that Google Analytics has not been told about; each is handed out once. */
create or replace function public.claim_my_discover_analytics() returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.me(); r record; v_out jsonb := '[]';
begin
  for r in
    select 'video_approved' as kind, id::text as ref, category as what from public.discover_posts where author_id = v and kind = 'video' and status = 'approved'
    union all select 'video_rejected', id::text, category from public.discover_posts where author_id = v and kind = 'video' and status = 'rejected'
    union all select 'credit', id::text, milestone::text from public.talent_credits where user_id = v and source = 'reward'
    union all select 'level', user_id || ':' || level, level from public.contributors where user_id = v and level is not null loop
    insert into public.analytics_reports (kind, ref, user_id) values (r.kind, r.ref, v) on conflict do nothing;
    if found then v_out := v_out || jsonb_build_object('kind', r.kind, 'what', r.what); end if;
  end loop;
  return v_out;
end; $f$;

-- ════════════════ Administrators ════════════════

/** A post is no longer shown. Whether it counted before is a separate decision: admin_uncount_video(). */
create or replace function ghj_private.take_down(p_id uuid, p_status text, p_note text, p_actor uuid) returns public.discover_posts
language plpgsql security definer set search_path = '' as $f$
declare d public.discover_posts;
begin
  update public.discover_posts set status = p_status, review_note = left(nullif(btrim(p_note), ''), 1000), featured = false, reviewed_by = p_actor, reviewed_at = now(), updated_at = now()
    where id = p_id returning * into d;
  update public.reports set status = 'resolved', note = left(p_note, 1000), decided_by = p_actor, decided_at = now() where target_type = 'post' and target_id = p_id::text and status = 'open';
  return d;
end; $f$;

/** p_decision: approve, reject, remove or unavailable. p_checked says how the reviewer saw the video: 'player' (it loaded in TikTok's player here)
    or 'by_hand' (opened on TikTok). A video cannot be approved without one of them. */
create or replace function public.admin_review_post(p_id uuid, p_decision text, p_note text default null, p_checked text default null) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); d public.discover_posts; v_credits int := 0; v_was text; n int; s int := ghj_private.reward_step();
begin
  select * into d from public.discover_posts where id = p_id for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Post not found.'); end if;
  v_was := d.status;
  if d.status = 'duplicate' then perform ghj_private.fail('DUPLICATE', 'This video was already shared by someone else, so it cannot be reviewed again.'); end if;
  if p_decision = 'approve' then
    if d.status = 'approved' then return jsonb_build_object('status', 'approved', 'credits', 0, 'already', true); end if;   -- pressed twice
    if d.kind = 'video' and (p_checked is null or p_checked not in ('player', 'by_hand')) then
      perform ghj_private.fail('NOT_CHECKED', 'Watch the video first: press Preview, or open it on TikTok and tick that you have seen it.'); end if;
    begin
      update public.discover_posts set status = 'approved', checked_how = p_checked, review_note = null, reviewed_by = v, reviewed_at = now(), published_at = coalesce(published_at, now()), updated_at = now()
        where id = p_id returning * into d;
    exception when unique_violation then perform ghj_private.fail('DUPLICATE', 'The same video was sent again and is already in the list. Review that one.'); end;
    v_credits := ghj_private.count_video(p_id, v);
    select * into d from public.discover_posts where id = p_id;
    n := ghj_private.verified_videos(d.author_id);
    if d.author_id is distinct from v then
      perform ghj_private.notify(d.author_id, 'post', case when d.kind = 'video' then 'Your TikTok video was approved' else 'Your post is live: ' || d.title end,
        case when d.counted_at is not null and v_credits = 0 then 'It is now on Discover. Verified videos: ' || n || ' of ' || (n / s + 1) * s || ' for your next free talent listing credit.' else 'It is now on Discover.' end,
        case when d.kind = 'video' then '/dashboard?tab=contributor' else '/discover?post=' || d.id end);
    end if;
  elsif p_decision in ('reject', 'remove', 'unavailable') then
    if p_decision in ('reject', 'remove') and nullif(btrim(p_note), '') is null then perform ghj_private.fail('MISSING_NOTE', 'Write the reason. The person who sent it sees it.'); end if;
    if p_decision = 'reject' and d.status <> 'pending' then perform ghj_private.fail('NOT_PENDING', 'This was already decided. Use Remove to take it down.'); end if;
    d := ghj_private.take_down(p_id, case p_decision when 'reject' then 'rejected' when 'remove' then 'removed' else 'unavailable' end, p_note, v);
    if d.author_id is distinct from v and d.status <> v_was then
      perform ghj_private.notify(d.author_id, 'post', case d.status when 'rejected' then 'Not approved for Discover' when 'removed' then 'Taken down from Discover' else 'A video you shared is no longer available on TikTok' end
        || case when d.title is null then '' else ': ' || d.title end, coalesce(d.review_note, ''), '/dashboard?tab=contributor');
    end if;
  else perform ghj_private.fail('BAD_DECISION', 'Choose approve, reject, remove or unavailable.'); end if;
  perform ghj_private.audit(v, 'post.' || p_decision, 'post', p_id::text, jsonb_strip_nulls(jsonb_build_object('from', v_was, 'note', p_note, 'checked', p_checked, 'credits', nullif(v_credits, 0))));
  return jsonb_build_object('status', d.status, 'counted', d.counted_at is not null, 'credits', v_credits);
end; $f$;

/** Reversal: the video no longer counts for its contributor, with the reason kept. Credits already given stay; whether one is taken back is decided by hand. */
create or replace function public.admin_uncount_video(p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); d public.discover_posts; n int; s int := ghj_private.reward_step(); v_due int; v_given int; v_unused int;
begin
  if nullif(btrim(p_reason), '') is null then perform ghj_private.fail('MISSING_NOTE', 'Write the reason. It is kept in the activity log.'); end if;
  select * into d from public.discover_posts where id = p_id and counted_at is not null for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'This video does not count for a reward.'); end if;
  perform ghj_private.one_at_a_time(d.author_id);
  n := ghj_private.verified_videos(d.author_id);
  update public.discover_posts set counted_at = null, uncounted_at = now(), updated_at = now() where id = p_id;
  update public.contributors set level = ghj_private.level_of(user_id) where user_id = d.author_id;
  v_due := (n - 1) / s;
  select count(*), count(*) filter (where used_at is null and withdrawn_at is null) into v_given, v_unused from public.talent_credits where user_id = d.author_id and source = 'reward' and withdrawn_at is null;
  perform ghj_private.notify(d.author_id, 'reward', 'A video no longer counts towards your reward', left(p_reason, 1000), '/dashboard?tab=contributor');
  perform ghj_private.audit(v, 'contributor.uncount', 'post', p_id::text, jsonb_build_object('reason', p_reason, 'user', d.author_id, 'counted_since', d.counted_at, 'milestone', (n - 1) / s + 1, 'verified_now', n - 1));
  return jsonb_build_object('verified', n - 1, 'credits_over', greatest(v_given - v_due, 0), 'credits_unused', v_unused);
end; $f$;

/** A correction by hand, kept apart from the automatic credits: give one, or withdraw one that is not used. */
create or replace function public.admin_correct_talent_credit(p_user uuid, p_give boolean, p_note text) returns int
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); c public.talent_credits;
begin
  if nullif(btrim(p_note), '') is null then perform ghj_private.fail('MISSING_NOTE', 'Write the reason. It is kept with the credit.'); end if;
  if p_user = v then perform ghj_private.fail('NOT_YOURSELF', 'Another administrator must change your own credits.'); end if;
  if not exists (select 1 from public.profiles where id = p_user) then perform ghj_private.fail('NOT_FOUND', 'Account not found.'); end if;
  perform ghj_private.one_at_a_time(p_user);
  if p_give then
    insert into public.talent_credits (user_id, source, plan) select p_user, 'correction', plan from public.contributor_rules returning * into c;
  else
    update public.talent_credits set withdrawn_at = now() where id = (select id from public.talent_credits where user_id = p_user and used_at is null and withdrawn_at is null
      order by created_at desc, id desc limit 1) returning * into c;
    if not found then perform ghj_private.fail('NO_CREDIT', 'There is no unused credit to withdraw. Credits that were used are not taken back.'); end if;
  end if;
  insert into public.talent_credit_log (user_id, credit_id, event, milestone, actor_id, note) values (p_user, c.id, case when p_give then 'given' else 'withdrawn' end, c.milestone, v, left(p_note, 500));
  perform ghj_private.notify(p_user, 'reward', case when p_give then 'You received a free talent listing credit' else 'A free talent listing credit was withdrawn' end, left(p_note, 500), '/dashboard?tab=contributor');
  perform ghj_private.audit(v, case when p_give then 'contributor.credit_given' else 'contributor.credit_withdrawn' end, 'credit', c.id::text, jsonb_build_object('user', p_user, 'note', p_note));
  return (select count(*)::int from public.talent_credits where user_id = p_user and used_at is null and withdrawn_at is null);
end; $f$;

create or replace function public.admin_discover_list(p_status text default null, p_kind text default null, p_category text default null, p_search text default null,
  p_limit int default 30, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare q text := '%' || coalesce(btrim(p_search), '') || '%'; n int := least(greatest(p_limit, 1), 100); v_ids uuid[]; v_total int;
begin
  perform ghj_private.admin();
  with f as (select d.id, d.created_at, d.status from public.discover_posts d left join auth.users u on u.id = d.author_id left join public.contributors c on c.user_id = d.author_id
    where (p_status is null or (p_status = 'reported' and exists (select 1 from public.reports r where r.target_type = 'post' and r.target_id = d.id::text and r.status = 'open'))
        or (p_status = 'featured' and d.featured) or (p_status = 'sponsored' and d.sponsor_name is not null) or d.status = p_status)
      and (p_kind is null or d.kind = p_kind) and (p_category is null or d.category = p_category)
      and (d.title ilike q or d.body ilike q or d.video_creator ilike q or d.video_id = btrim(p_search) or u.email ilike q or c.display_name ilike q))
  select (select count(*) from f), (select array_agg(id) from (select id from f order by case when p_status = 'pending' then created_at end, created_at desc, id limit n offset greatest(p_offset, 0)) x)
    into v_total, v_ids;
  return jsonb_build_object('total', v_total, 'pending', (select count(*) from public.discover_posts where status = 'pending'),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'title', d.title, 'body', d.body, 'link', d.link, 'category', d.category,
        'category_label', k.label, 'tags', to_jsonb(d.tags), 'video_id', d.video_id, 'video_url', d.video_url, 'creator', d.video_creator, 'status', d.status, 'checked_how', d.checked_how,
        'review_note', d.review_note, 'internal_note', d.internal_note, 'counted', d.counted_at is not null, 'featured', d.featured, 'likes', d.likes, 'comments', d.comments,
        'sponsor', d.sponsor_name, 'sponsor_from', d.sponsor_from, 'sponsor_until', d.sponsor_until, 'created_at', d.created_at, 'published_at', d.published_at,
        'author_id', d.author_id, 'author', coalesce(ghj_private.email_of(d.author_id), 'deleted account'), 'company', (select name from public.companies where id = d.company_id),
        'duplicate_of', d.duplicate_of, 'duplicates', (select count(*) from public.discover_posts z where z.duplicate_of = d.id),
        'earlier', (select count(*) from public.discover_posts z where z.video_id = d.video_id and z.status = 'rejected' and z.id <> d.id),
        'reports', (select coalesce(jsonb_agg(jsonb_build_object('reason', r.reason, 'detail', r.detail, 'at', r.created_at)), '[]') from public.reports r where r.target_type = 'post' and r.target_id = d.id::text and r.status = 'open'),
        'history', (select coalesce(jsonb_agg(jsonb_build_object('action', a.action, 'by', ghj_private.email_of(a.actor_id), 'at', a.created_at, 'note', coalesce(a.detail ->> 'note', a.detail ->> 'reason')) order by a.id), '[]')
          from public.audit_log a where a.target_type = 'post' and a.target_id = d.id::text)) order by o.n), '[]')
      from unnest(v_ids) with ordinality o(id, n) join public.discover_posts d on d.id = o.id join public.discover_categories k on k.id = d.category));
end; $f$;

/** p: featured, comments_on, internal_note, category, and for a sponsored post sponsor, from, until, payment (an order that is paid). */
create or replace function public.admin_edit_post(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); d public.discover_posts; v_pay uuid;
begin
  select * into d from public.discover_posts where id = p_id for update;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Post not found.'); end if;
  if (p ->> 'featured')::boolean and d.status <> 'approved' then perform ghj_private.fail('NOT_LIVE', 'Only a post that is shown can be featured.'); end if;
  if nullif(p ->> 'sponsor', '') is not null then
    if (p ->> 'from') is null or (p ->> 'until') is null or (p ->> 'until')::timestamptz <= (p ->> 'from')::timestamptz then perform ghj_private.fail('BAD_DATES', 'Give the first and the last day of the campaign.'); end if;
    v_pay := nullif(p ->> 'payment', '')::uuid;
    if v_pay is not null and not exists (select 1 from public.payments where id = v_pay and status = 'paid') then perform ghj_private.fail('NOT_PAID', 'That order is not paid.'); end if;
  end if;
  update public.discover_posts set featured = coalesce((p ->> 'featured')::boolean, featured), comments_on = coalesce((p ->> 'comments_on')::boolean, comments_on),
    internal_note = case when p ? 'internal_note' then ghj_private.txt(p, 'internal_note', 2000) else internal_note end,
    category = case when p ? 'category' then ghj_private.post_category(p ->> 'category') else category end,
    sponsor_name = case when p ? 'sponsor' then ghj_private.txt(p, 'sponsor', 80) else sponsor_name end,
    sponsor_from = case when p ? 'sponsor' then nullif(p ->> 'from', '')::timestamptz else sponsor_from end,
    sponsor_until = case when p ? 'sponsor' then nullif(p ->> 'until', '')::timestamptz else sponsor_until end,
    sponsor_payment = case when p ? 'sponsor' then v_pay else sponsor_payment end, updated_at = now() where id = p_id;
  perform ghj_private.audit(v, 'post.edit', 'post', p_id::text, p - 'internal_note');
end; $f$;

create or replace function public.admin_contributors(p_filter text default null, p_search text default null, p_min_verified int default 0, p_min_earned int default 0,
  p_limit int default 30, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare q text := '%' || coalesce(btrim(p_search), '') || '%'; s int := ghj_private.reward_step();
begin
  perform ghj_private.admin();
  return (with v as (select author_id, count(*) submitted, count(*) filter (where counted_at is not null) verified, count(*) filter (where status = 'pending') pending,
        count(*) filter (where status in ('rejected', 'removed')) rejected, count(*) filter (where status = 'duplicate') duplicates, max(created_at) last_at,
        count(*) filter (where created_at > now() - interval '1 day') today
      from public.discover_posts where kind = 'video' and author_id is not null group by author_id),
    k as (select user_id, count(*) filter (where withdrawn_at is null) earned, count(*) filter (where used_at is not null) used from public.talent_credits group by user_id),
    a as (select c.user_id, u.email, c.display_name, c.level, c.featured_at is not null featured, c.suspended_at, c.suspended_reason, coalesce(v.submitted, 0) submitted, coalesce(v.verified, 0) verified,
        coalesce(v.pending, 0) pending, coalesce(v.rejected, 0) rejected, coalesce(v.duplicates, 0) duplicates, v.last_at, coalesce(k.earned, 0) earned, coalesce(k.used, 0) used,
        -- Only a hint for a person to look; nothing happens by itself.
        array_remove(array[case when v.duplicates >= 5 and v.duplicates * 2 >= v.submitted then 'many duplicates' end,
          case when v.rejected >= 5 and v.rejected * 2 >= v.submitted then 'many not approved' end, case when v.today >= 15 then 'many in one day' end], null) flags
      from public.contributors c join auth.users u on u.id = c.user_id left join v on v.author_id = c.user_id left join k on k.user_id = c.user_id),
    f as (select * from a where (email ilike q or display_name ilike q) and verified >= coalesce(p_min_verified, 0) and earned >= coalesce(p_min_earned, 0)
      and (p_filter is null or (p_filter = 'flagged' and cardinality(flags) > 0) or (p_filter = 'suspended' and suspended_at is not null) or (p_filter = 'featured' and featured)))
    select jsonb_build_object('step', s, 'total', (select count(*) from f), 'rows', (select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('level_name', ghj_private.level_name(x.level), 'into_step', x.verified % s)), '[]')
      from (select * from f order by verified desc, submitted desc, user_id limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) x)));
end; $f$;

create or replace function public.admin_contributor(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
begin
  perform ghj_private.admin();
  return jsonb_build_object(
    'videos', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'url', x.video_url, 'body', x.body, 'status', x.status, 'counted', x.counted_at is not null, 'uncounted', x.uncounted_at is not null, 'at', x.created_at)), '[]')
      from (select * from public.discover_posts where author_id = p_user and kind = 'video' order by created_at desc limit 200) x),
    'log', (select coalesce(jsonb_agg(jsonb_build_object('event', l.event, 'milestone', l.milestone, 'ref', ghj_private.ref('TC', l.credit_id), 'by', coalesce(ghj_private.email_of(l.actor_id), 'automatic'), 'note', l.note, 'at', l.created_at) order by l.id desc), '[]')
      from public.talent_credit_log l where l.user_id = p_user));
end; $f$;

/** p: suspended (with reason) and featured. A suspended contributor earns nothing new; what they have stays. */
create or replace function public.admin_set_contributor(p_user uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); v_stop boolean := (p ->> 'suspended')::boolean; v_reason text := ghj_private.txt(p, 'reason', 500);
begin
  if v_stop and v_reason is null then perform ghj_private.fail('MISSING_NOTE', 'Write the reason. The contributor sees it.'); end if;
  update public.contributors set suspended_at = case when v_stop then now() when v_stop = false then null else suspended_at end,
    suspended_reason = case when v_stop then v_reason when v_stop = false then null else suspended_reason end,
    featured_at = case (p ->> 'featured')::boolean when true then now() when false then null else featured_at end where user_id = p_user;
  if not found then perform ghj_private.fail('NOT_FOUND', 'Contributor not found.'); end if;
  if v_stop is not null then
    perform ghj_private.notify(p_user, 'reward', case when v_stop then 'You cannot earn rewards at the moment' else 'You can earn rewards again' end, coalesce(v_reason, ''), '/dashboard?tab=contributor');
  end if;
  if (p ->> 'featured')::boolean then perform ghj_private.notify(p_user, 'reward', 'You are a Featured Contributor', 'Chosen by the GamHub Jobs team. Thank you.', '/dashboard?tab=contributor'); end if;
  perform ghj_private.audit(v, 'contributor.set', 'contributor', p_user::text, p);
end; $f$;

create or replace function public.admin_discover_setup() returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
begin
  perform ghj_private.admin();
  return jsonb_build_object('step', ghj_private.reward_step(), 'rules', (select to_jsonb(r) - 'id' from public.contributor_rules r),
    'plans', (select jsonb_agg(jsonb_build_object('plan', plan, 'label', label, 'days', days) order by price) from public.plans where listing_type = 'talent' and price > 0),
    'categories', (select jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'sort', c.sort, 'active', c.active, 'posts', (select count(*) from public.discover_posts where category = c.id)) order by c.sort, c.label) from public.discover_categories c));
end; $f$;

create or replace function public.admin_set_contributor_rules(p jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin();
begin
  if (ghj_private.plan_of('talent', p ->> 'plan')).price <= 0 then perform ghj_private.fail('BAD_PLAN', 'Choose a paid talent plan.'); end if;
  if (p ->> 'trusted_at')::int <= (p ->> 'active_at')::int then perform ghj_private.fail('BAD_LEVELS', 'Trusted needs more videos than Active.'); end if;
  update public.contributor_rules set plan = p ->> 'plan', active_at = (p ->> 'active_at')::int, trusted_at = (p ->> 'trusted_at')::int, trusted_max_rejected = (p ->> 'trusted_max_rejected')::int;
  perform ghj_private.audit(v, 'contributor.rules', 'setting', 'contributor_rules', p);
exception when check_violation or not_null_violation or invalid_text_representation then perform ghj_private.fail('BAD_VALUE', 'Fill in every number.');
end; $f$;

/** Adds a category or changes one. A category that is off keeps its posts but cannot be chosen. */
create or replace function public.admin_set_discover_category(p jsonb) returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); v_label text := ghj_private.plain(ghj_private.txt(p, 'label', 60, true, 'A name'), 'The name');
  v_id text := coalesce(nullif(p ->> 'id', ''), left(btrim(regexp_replace(lower(v_label), '[^a-z0-9]+', '-', 'g'), '-'), 40));
begin
  insert into public.discover_categories (id, label, sort, active) values (v_id, v_label, coalesce((p ->> 'sort')::int, 100), coalesce((p ->> 'active')::boolean, true))
    on conflict (id) do update set label = excluded.label, sort = excluded.sort, active = excluded.active;
  perform ghj_private.audit(v, 'discover.category', 'category', v_id, p);
exception when check_violation then perform ghj_private.fail('BAD_NAME', 'Use a name of 2 to 60 letters.');
end; $f$;

/** Counts from our own records for the days asked for (both included). People appear only as numbers, except the most active contributors, who are for administrators. */
create or replace function public.admin_discover_insights(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $f$
declare a timestamptz := p_from; b timestamptz := p_to + 1;
begin
  perform ghj_private.admin();
  return jsonb_build_object(
    'videos', (select jsonb_build_object('submitted', count(*), 'verified', count(*) filter (where counted_at is not null), 'approved', count(*) filter (where status = 'approved'), 'pending', count(*) filter (where status = 'pending'),
        'rejected', count(*) filter (where status = 'rejected'), 'duplicate', count(*) filter (where status = 'duplicate'), 'contributors', count(distinct author_id)) from public.discover_posts where kind = 'video' and created_at >= a and created_at < b),
    'posts', (select count(*) from public.discover_posts where kind <> 'video' and created_at >= a and created_at < b),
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

create or replace function public.admin_discover_waiting() returns int
language plpgsql stable security definer set search_path = '' as $f$
begin perform ghj_private.admin(); return (select count(*)::int from public.discover_posts where status = 'pending'); end; $f$;

-- As in 08, with posts and comments.
create or replace function public.admin_decide_report(p_id uuid, p_status text, p_hide boolean default false, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare v uuid := ghj_private.admin(); r public.reports; v_post uuid; d public.discover_posts;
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
    elsif r.target_type = 'talent' then update public.talent_profiles set status = 'hidden' where id::text = r.target_id;
    elsif r.target_type = 'post' then
      d := ghj_private.take_down(r.target_id::uuid, case when r.reason = 'unavailable' then 'unavailable' else 'removed' end, coalesce(nullif(p_note, ''), 'Taken down after a report'), v);
      perform ghj_private.notify(d.author_id, 'post', 'Taken down from Discover', d.review_note, '/dashboard?tab=contributor');
    else
      update public.discover_comments set hidden_at = now() where id::text = r.target_id returning post_id into v_post;
      update public.discover_posts set comments = (select count(*) from public.discover_comments where post_id = v_post and hidden_at is null) where id = v_post;
    end if;
  end if;
  perform ghj_private.audit(v, 'report.' || p_status, r.target_type, r.target_id, jsonb_build_object('hide', p_hide, 'note', p_note));
end; $f$;

-- ════════════════ Who may call what ════════════════
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname as ns, p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'ghj_private' and p.proname in ('reward_step', 'tiktok_link', 'plain', 'post_tags', 'post_category', 'one_at_a_time', 'tell_reviewers', 'verified_videos', 'level_of',
        'level_name', 'count_video', 'post_card', 'submit_when_paid', 'take_down'))
      or (n.nspname = 'public' and p.proname in ('get_discover_posts', 'get_discover_post', 'get_discover_options', 'get_discover_comments', 'submit_tiktok', 'submit_post', 'withdraw_my_post', 'mark_post',
        'follow_company', 'hide_in_discover', 'save_my_interests', 'get_my_discover', 'get_saved_posts', 'add_discover_comment', 'delete_my_comment', 'report_content', 'get_my_contributor',
        'set_my_contributor_name', 'get_my_talent_credits', 'use_talent_credit', 'claim_my_discover_analytics', 'admin_review_post', 'admin_uncount_video', 'admin_correct_talent_credit',
        'admin_discover_list', 'admin_edit_post', 'admin_contributors', 'admin_contributor', 'admin_set_contributor', 'admin_discover_setup', 'admin_set_contributor_rules',
        'admin_set_discover_category', 'admin_discover_insights', 'admin_discover_waiting', 'admin_decide_report')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.ns = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.name in ('get_discover_posts', 'get_discover_post', 'get_discover_options', 'get_discover_comments') then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;

commit;
