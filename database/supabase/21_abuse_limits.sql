-- GamHub Jobs platform, part 14: limits against spam, floods and filled-up storage. Run after 20_talent_video.sql.
--   • One counter per person and action. It is kept by rules on the tables themselves, so every way of doing the thing is
--     counted, including requests that never touch the website. Deleting and doing it again does not reset it.
--   • Some actions also have a much higher limit per network, against one person with many accounts. The network address is
--     never stored: only a coded form of it, for at most two days.
--   • A refusal is answered as HTTP 429 with the time to wait. Reaching a limit is written in the activity log.
--   • Private files: a limit on number, pace and total size, checked by the file store before it accepts a file.
--   • Emails: at most 20 notices a day by email to one person (40 to an administrator), and 200 a day in all, so sign-up and
--     password emails always have room. The notice itself always appears in the dashboard.
-- Administrators (after their authenticator code) are not limited. Nothing here changes or deletes what people saved.
-- Safe to run again.

begin;
set local lock_timeout = '5s';

-- ════════════════ The counter ════════════════

create table if not exists ghj_private.action_counts (
  who text not null,                -- a person's ID, or 'net:' and the coded network
  action text not null,
  started_at timestamptz not null default now(),
  used int not null default 1,
  last_tx bigint not null default 0, -- one request counts once, however many rows it writes
  primary key (who, action));
create index if not exists action_counts_started_idx on ghj_private.action_counts (started_at);
create table if not exists ghj_private.network_code (
  one boolean primary key default true check (one),
  code text not null default gen_random_uuid()::text || gen_random_uuid()::text);
insert into ghj_private.network_code default values on conflict do nothing;
alter table ghj_private.action_counts enable row level security;
alter table ghj_private.network_code enable row level security;
revoke all on ghj_private.action_counts, ghj_private.network_code from public, anon, authenticated, service_role;

/** Refuses with HTTP 429 and Retry-After. The page sees the same code and sentence as with any other refusal. */
create or replace function ghj_private.too_many(p_message text, p_seconds int default 3600) returns void
language plpgsql set search_path = '' as $f$
begin
  raise exception using errcode = 'PGRST', hint = 'TOO_MANY',
    message = jsonb_build_object('code', 'P0001', 'message', p_message, 'hint', 'TOO_MANY')::text,
    detail = jsonb_build_object('status', 429, 'headers', jsonb_build_object('Retry-After', greatest(p_seconds, 1)::text))::text;
end; $f$;

-- As in 08, except that the older limits also answer 429.
create or replace function ghj_private.fail(p_code text, p_message text) returns void
language plpgsql set search_path = '' as $f$
begin
  if p_code = 'TOO_MANY' then perform ghj_private.too_many(p_message); end if;
  raise exception '%', p_message using errcode = 'P0001', hint = p_code;
end; $f$;

/** The visitor's network in coded form, or null. Only the address Cloudflare itself writes is used: a visitor cannot set it. */
create or replace function ghj_private.network() returns text
language plpgsql stable security definer set search_path = '' as $f$
declare ip inet;
begin
  ip := (nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-connecting-ip')::inet;
  if ip is null then return null; end if;
  if family(ip) = 6 then ip := network(set_masklen(ip, 64)); end if;
  return 'net:' || encode(sha256(convert_to((select code from ghj_private.network_code) || host(ip), 'UTF8')), 'hex');
exception when others then return null;
end; $f$;

/** Counts one use of an action and refuses when the limit is passed. A refused request is undone as a whole, so it is not
    counted: waiting is enough, trying again does not make the wait longer. */
create or replace function ghj_private.use_limit(p_who text, p_action text, p_max int, p_window interval, p_message text) returns void
language plpgsql security definer set search_path = '' as $f$
declare c ghj_private.action_counts; v_left int; v_wait text;
begin
  insert into ghj_private.action_counts as a (who, action, last_tx) values (p_who, p_action, txid_current())
  on conflict (who, action) do update set
    started_at = case when a.started_at <= now() - p_window then now() else a.started_at end,
    used = case when a.started_at <= now() - p_window then 1 when a.last_tx = excluded.last_tx then a.used else a.used + 1 end,
    last_tx = excluded.last_tx
  returning * into c;
  if c.used > p_max then
    v_left := ceil(extract(epoch from c.started_at + p_window - now()))::int;
    v_wait := case when v_left < 90 then 'a minute' when v_left < 5400 then ceil(v_left / 60.0)::int || ' minutes' else ceil(v_left / 3600.0)::int || ' hours' end;
    perform ghj_private.too_many(p_message || ' Please try again in about ' || v_wait || '.', v_left);
  end if;
  if c.used = p_max and not exists (select 1 from public.audit_log where action = 'limit.reached' and target_id = p_action
      and actor_id is not distinct from auth.uid() and created_at > now() - p_window) then
    perform ghj_private.audit(auth.uid(), 'limit.reached', case when p_who like 'net:%' then 'network' else 'account' end, p_action, jsonb_build_object('limit', p_max));
  end if;
end; $f$;

/** For triggers: action, limit, window, the column with the person, what they did, and (optional) the limit per network.
    Rows written for someone else (by an administrator, a payment or the system) are not counted. */
create or replace function ghj_private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare v uuid := auth.uid(); v_net text;
begin
  if v is null or to_jsonb(new) ->> tg_argv[3] is distinct from v::text or ghj_private.is_admin(v) then return null; end if;
  perform ghj_private.use_limit(v::text, tg_argv[0], tg_argv[1]::int, tg_argv[2]::interval, 'You have ' || tg_argv[4] || ' many times in a short while.');
  if tg_nargs > 5 then
    v_net := ghj_private.network();
    if v_net is not null then
      perform ghj_private.use_limit(v_net, tg_argv[0], tg_argv[5]::int, tg_argv[2]::interval, 'Very many of these came from your network today.');
    end if;
  end if;
  return null;
end; $f$;

-- ════════════════ What is counted ════════════════
-- Far above what one person does by hand. The numbers are also in PLATFORM.md.

drop trigger if exists ghj_limit_new on public.applications;
create trigger ghj_limit_new after insert or update of status on public.applications for each row when (new.status = 'submitted')
  execute function ghj_private.limit_rows('apply', '40', '1 day', 'applicant_id', 'applied for jobs', '400');
drop trigger if exists ghj_limit_new on public.jobs;
create trigger ghj_limit_new after insert on public.jobs for each row
  execute function ghj_private.limit_rows('job.new', '30', '1 day', 'owner_id', 'sent in jobs', '100');
drop trigger if exists ghj_limit_edit on public.jobs;
create trigger ghj_limit_edit after update on public.jobs for each row
  execute function ghj_private.limit_rows('job.edit', '60', '1 day', 'owner_id', 'changed your jobs');
drop trigger if exists ghj_limit_edit on public.companies;
create trigger ghj_limit_edit after update on public.companies for each row
  execute function ghj_private.limit_rows('company.edit', '40', '1 day', 'owner_id', 'changed your company profile');
drop trigger if exists ghj_limit_edit on public.talent_profiles;
create trigger ghj_limit_edit after update on public.talent_profiles for each row
  execute function ghj_private.limit_rows('talent.edit', '40', '1 day', 'owner_id', 'changed your talent profile');
drop trigger if exists ghj_limit_new on public.payments;
create trigger ghj_limit_new after insert on public.payments for each row
  execute function ghj_private.limit_rows('order', '20', '1 day', 'user_id', 'opened new orders');
drop trigger if exists ghj_limit_new on public.documents;
create trigger ghj_limit_new after insert on public.documents for each row
  execute function ghj_private.limit_rows('document', '40', '1 day', 'owner_id', 'added files');
drop trigger if exists ghj_limit_new on public.saved_documents;
create trigger ghj_limit_new after insert or update on public.saved_documents for each row
  execute function ghj_private.limit_rows('saved.document', '100', '1 hour', 'owner_id', 'saved documents');
drop trigger if exists ghj_limit_new on public.saved_jobs;
create trigger ghj_limit_new after insert on public.saved_jobs for each row
  execute function ghj_private.limit_rows('saved.job', '300', '1 hour', 'user_id', 'saved jobs');
drop trigger if exists ghj_limit_new on public.discover_posts;
create trigger ghj_limit_new after insert on public.discover_posts for each row
  execute function ghj_private.limit_rows('post', '40', '1 day', 'author_id', 'sent videos or posts');
drop trigger if exists ghj_limit_new on public.discover_comments;
create trigger ghj_limit_new after insert on public.discover_comments for each row
  execute function ghj_private.limit_rows('comment', '20', '1 hour', 'author_id', 'written comments');
drop trigger if exists ghj_limit_new on public.discover_marks;
create trigger ghj_limit_new after insert on public.discover_marks for each row
  execute function ghj_private.limit_rows('mark', '300', '1 hour', 'user_id', 'liked or saved posts');
drop trigger if exists ghj_limit_new on public.discover_follows;
create trigger ghj_limit_new after insert on public.discover_follows for each row
  execute function ghj_private.limit_rows('follow', '300', '1 hour', 'user_id', 'followed companies');
-- Writing to people on the Talent Board: 10 a day for one account since part 10, and now 60 a day for one network.
drop trigger if exists ghj_limit_contact on public.audit_log;
create trigger ghj_limit_contact after insert on public.audit_log for each row when (new.action = 'talent.contact')
  execute function ghj_private.limit_rows('contact', '10', '1 day', 'actor_id', 'written to people', '60');

-- As in 08, with a limit per application: each change can send the applicant an email with the employer's own words.
create or replace function public.set_application_status(p_id uuid, p_status text, p_message text default '') returns void
language plpgsql security definer set search_path = '' as $f$
declare a public.applications := ghj_private.employer_application(p_id); v_title text;
begin
  if p_status not in ('submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected') then
    perform ghj_private.fail('BAD_STATUS', 'Unknown status.');
  end if;
  if a.status = 'withdrawn' then perform ghj_private.fail('WITHDRAWN', 'The candidate has withdrawn this application.'); end if;
  if char_length(p_message) > 2000 then perform ghj_private.fail('TOO_LONG_MESSAGE', 'The message is too long.'); end if;
  if not ghj_private.is_admin() then
    perform ghj_private.use_limit(auth.uid()::text, 'status:' || a.id, 12, '1 day', 'You have changed this application many times today.');
    perform ghj_private.use_limit(auth.uid()::text, 'status', 500, '1 day', 'You have changed very many applications today.');
  end if;
  update public.applications set status = p_status, updated_at = now() where id = a.id;
  insert into public.application_events (application_id, status, note, actor_id) values (a.id, p_status, coalesce(p_message, ''), auth.uid());
  if a.status <> p_status then
    select title into v_title from public.jobs where id = a.job_id;
    perform ghj_private.notify(a.applicant_id, 'application', 'Your application for ' || v_title || ' is now: ' || replace(p_status, '_', ' '),
      coalesce(p_message, ''), '/dashboard');
  end if;
end; $f$;

-- ════════════════ Payments: opening and checking ModemPay pages (called by the Edge Function) ════════════════

-- As in 08, with a limit of 15 payment pages an hour.
create or replace function public.payment_checkout_begin(p_id uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $f$
declare pay public.payments;
begin
  if not ghj_private.setting_on('online_payments') then perform ghj_private.fail('ONLINE_OFF', 'Online payment is not switched on.'); end if;
  update public.payments set checkout_lock_at = now() where id = p_id and user_id = p_user and status = 'pending'
    and (checkout_lock_at is null or checkout_lock_at < now() - interval '30 seconds') returning * into pay;
  if not found then perform ghj_private.fail('NOT_PAYABLE', 'This order is already paid, cancelled, or being opened in another tab.'); end if;
  perform ghj_private.use_limit(p_user::text, 'checkout', 15, '1 hour', 'You have opened the payment page many times.');
  return jsonb_build_object('id', pay.id, 'amount', pay.amount, 'currency', pay.currency,
    'label', (select label from public.plans where listing_type = pay.listing_type and plan = pay.plan),
    'open', (select coalesce(jsonb_agg(jsonb_build_object('secret', secret, 'link', link) order by created_at desc), '[]')
             from public.payment_intents where payment_id = pay.id and expires_at > now() + interval '2 minutes'));
end; $f$;

-- As in 08, and it counts: it is asked once for every "check my payment".
create or replace function public.payment_owner(p_id uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $f$
declare v uuid := (select user_id from public.payments where id = p_id);
begin
  if v is not null then perform ghj_private.use_limit(v::text, 'payment.check', 60, '1 hour', 'You have checked this payment many times. If you have paid, it is added by itself.'); end if;
  return v;
end; $f$;

/** Asked by the tiktok-link Edge Function before it opens a short TikTok link for someone. */
create or replace function public.link_check_begin(p_user uuid) returns void
language sql security definer set search_path = '' as $f$
  select ghj_private.use_limit(p_user::text, 'tiktok.link', 60, '1 hour', 'You have checked many links.');
$f$;

-- ════════════════ Private files ════════════════

/** At most 40 files, 35 in one hour (an account can keep 30), and 60 MB in all for one person. */
create or replace function ghj_private.may_add_file() returns boolean
language sql stable security definer set search_path = '' as $f$
  select count(*) < 40 and count(*) filter (where created_at > now() - interval '1 hour') < 35
    and coalesce(sum(case when metadata ->> 'size' ~ '^[0-9]{1,12}$' then (metadata ->> 'size')::bigint end), 0) < 62914560
  from storage.objects where bucket_id = 'private-documents' and name like auth.uid()::text || '/%';
$f$;
drop policy if exists ghj_docs_insert_own on storage.objects;
create policy ghj_docs_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'private-documents' and (storage.foldername(name))[1] = auth.uid()::text
    and not exists (select 1 from public.profiles where id = auth.uid() and disabled_at is not null)
    and ghj_private.may_add_file());

-- ════════════════ Links in a talent profile ════════════════
-- The page already refuses such links when it shows a profile. This keeps them out of the database too.

create or replace function ghj_private.safe_links() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if coalesce(new.details::text, '') || coalesce(new.pending_change::text, '') ~* '"[a-z_]*(link|url)": "(\s|\\[tnrbf]|\\u00[01][0-9a-f])*(javascript|vbscript|data)\s*:' then
    perform ghj_private.fail('BAD_LINK', 'Links must start with https://');
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_talent_safe_links on public.talent_profiles;
create trigger ghj_talent_safe_links before insert or update of details, pending_change on public.talent_profiles
  for each row execute function ghj_private.safe_links();

-- ════════════════ Emails ════════════════

/** Past the daily number of emails for one person, a notice stays in the dashboard only. Payment notices are always sent. */
create or replace function ghj_private.limit_emails() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if (select count(*) from public.notifications where user_id = new.user_id and created_at > now() - interval '1 day' and kind <> 'payment' and email_status <> 'skipped')
      >= (select case when role = 'admin' then 40 else 20 end from public.profiles where id = new.user_id) then
    new.email_status := 'skipped';
  end if;
  return new;
end; $f$;
drop trigger if exists ghj_limit_emails on public.notifications;
create trigger ghj_limit_emails before insert on public.notifications for each row
  when (new.email_status = 'pending' and new.kind <> 'payment') execute function ghj_private.limit_emails();
create index if not exists notifications_emailed_idx on public.notifications (emailed_at) where email_status = 'sent';

-- As in 08, except: at most 200 emails in 24 hours, payment notices first. It runs every 10 minutes, so it also clears old counters.
create or replace function public.emails_to_send(p_limit int default 50) returns table (id uuid, email text, title text, body text, link text)
language plpgsql security definer set search_path = '' as $f$
begin
  delete from ghj_private.action_counts c where c.started_at < now() - interval '1 day';
  update public.notifications n set email_status = 'skipped'
  where n.email_status = 'pending' and (not ghj_private.setting_on('email_notices')
    or exists (select 1 from public.profiles p where p.id = n.user_id and (not p.email_notices or p.disabled_at is not null))
    or n.created_at < now() - interval '2 days');
  return query select n.id, u.email::text, n.title, n.body, n.link from public.notifications n join auth.users u on u.id = n.user_id
    where n.email_status = 'pending' order by n.kind <> 'payment', n.created_at
    limit least(greatest(p_limit, 1), 200, greatest(200 - (select count(*) from public.notifications s where s.email_status = 'sent' and s.emailed_at > now() - interval '1 day'), 0));
end; $f$;

-- ════════════════ Who may call what ════════════════

revoke all on function ghj_private.too_many(text, int), ghj_private.network(), ghj_private.use_limit(text, text, int, interval, text),
  ghj_private.limit_rows(), ghj_private.safe_links(), ghj_private.limit_emails(), ghj_private.may_add_file(),
  public.link_check_begin(uuid), public.payment_owner(uuid), public.payment_checkout_begin(uuid, uuid), public.emails_to_send(int),
  public.set_application_status(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function ghj_private.may_add_file() to authenticated;
grant execute on function public.set_application_status(uuid, text, text) to authenticated;
grant execute on function public.link_check_begin(uuid), public.payment_owner(uuid), public.payment_checkout_begin(uuid, uuid), public.emails_to_send(int) to service_role;

commit;
