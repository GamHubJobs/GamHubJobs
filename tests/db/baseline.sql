-- Local copy of the audited production schema (2026-12), including its flaws.
-- Used only by the in-memory tests. Never run this against a real project.
create role anon nologin; create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth, public to anon, authenticated, service_role;

create function auth.uid() returns uuid language sql stable as
$$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;

create table auth.users (id uuid primary key, email text, phone text, raw_user_meta_data jsonb default '{}');

alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade, email text,
  role text default 'user', free_downloads_used int default 0,
  paid_downloads_remaining int not null default 0,
  phone text constraint profiles_phone_e164_chk check (phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'));
create table public.jobs (
  id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  title text not null, company text not null, email text not null, location text,
  type text default 'Full Time', description text, requirements text, salary text,
  deadline text, experience text, industry text, website text, apply_url text, perks text,
  plan text default 'free', approved boolean not null default false,
  rejected boolean not null default false, submitted_at timestamptz default now(),
  logo_url text, expires_at timestamptz, payment_verified boolean not null default false);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null, email text, amount int,
  currency text default 'GMD', payment_type text, dl_token text, job_pending_id text,
  verified boolean default false, modempay_ref text, created_at timestamptz default now());
create table public.user_action_limits (
  user_id uuid references auth.users(id) on delete cascade, action_type text,
  last_used_at timestamptz, primary key (user_id, action_type));
create table public.error_logs (
  id uuid primary key default gen_random_uuid(), context text, message text, url text,
  created_at timestamptz default now());

revoke insert on public.jobs from anon;
revoke insert, update, delete on public.user_action_limits from anon, authenticated;

alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.payments enable row level security;
alter table public.user_action_limits enable row level security;
alter table public.error_logs enable row level security;

create policy error_logs_insert_anon on public.error_logs for insert to anon, authenticated with check (true);
create policy jobs_delete_admins_only on public.jobs for delete to authenticated
  using (exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin'));
create policy jobs_insert_authenticated on public.jobs for insert to authenticated with check (true);
create policy jobs_select_public on public.jobs for select to anon, authenticated
  using ((approved = true and rejected = false and (expires_at is null or expires_at > now()))
    or exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin'));
create policy jobs_update_admins_only on public.jobs for update to authenticated
  using (exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin'))
  with check (exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin'));
create policy payments_select_own on public.payments for select to authenticated using (user_id = auth.uid());
create policy payments_service_only on public.payments for all to service_role with check (true);
create policy profiles_insert_service on public.profiles for insert to service_role with check (true);
create policy profiles_select_own on public.profiles for select to authenticated using (auth.uid() = id);
create policy profiles_update_own on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
create policy user_action_limits_select_own on public.user_action_limits for select to authenticated
  using (auth.uid() = user_id);

create function public.add_paid_downloads(p_user_id uuid, p_type text, p_dl_token text, p_amount integer, p_ref text)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
declare credits integer;
begin
  credits := case p_type when 'bundle' then 2 when 'cv' then 1 when 'coverletter' then 1 else 1 end;
  insert into public.payments (user_id, amount, payment_type, dl_token, verified, modempay_ref)
  values (p_user_id, p_amount, p_type, p_dl_token, true, p_ref) on conflict do nothing;
  update public.profiles set paid_downloads_remaining = paid_downloads_remaining + credits where id = p_user_id;
  return true;
exception when others then return false;
end; $f$;

create function public.increment_downloads(user_id uuid)
returns integer language plpgsql security definer set search_path to 'public' as $f$
declare new_count integer; max_free integer := 1;
begin
  select free_downloads_used into new_count from public.profiles where id = user_id;
  if new_count >= max_free then raise exception 'Free download limit reached'; end if;
  update public.profiles set free_downloads_used = free_downloads_used + 1 where id = user_id
  returning free_downloads_used into new_count;
  return new_count;
end; $f$;

create function public.get_all_jobs_admin() returns setof public.jobs
language plpgsql security definer set search_path to 'public' as $f$
declare caller_role text;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if caller_role is distinct from 'admin' then raise exception 'Access denied — admin role required'; end if;
  return query select * from public.jobs order by submitted_at desc;
end; $f$;

create function public.enforce_action_cooldown(p_action_type text, p_dry_run boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare
  v_user uuid := auth.uid(); v_last timestamptz;
  v_cooldown constant interval := interval '10 years'; v_next timestamptz;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED: You must be signed in to perform this action.' using errcode = '42501';
  end if;
  select last_used_at into v_last from public.user_action_limits
  where user_id = v_user and action_type = p_action_type for update;
  if v_last is not null and now() < v_last + v_cooldown then
    v_next := v_last + v_cooldown;
    raise exception 'COOLDOWN_ACTIVE:%', to_char(v_next, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') using errcode = 'P0001';
  end if;
  if not p_dry_run then
    insert into public.user_action_limits (user_id, action_type, last_used_at)
    values (v_user, p_action_type, now())
    on conflict (user_id, action_type) do update set last_used_at = now();
  end if;
  return jsonb_build_object('allowed', true, 'action_type', p_action_type, 'dry_run', p_dry_run);
end; $f$;
revoke execute on function public.enforce_action_cooldown(text, boolean) from public, anon;

create function public.trg_enforce_job_post_cooldown() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin perform public.enforce_action_cooldown('job_post', false); return new; end; $f$;

create function public.set_job_expiry() returns trigger language plpgsql as $f$
begin
  if new.approved = true and old.approved = false then
    new.expires_at := case new.plan when 'premium' then now() + interval '60 days'
      when 'featured' then now() + interval '30 days' else now() + interval '10 days' end;
  end if;
  return new;
end; $f$;

create function public.ghj_clean_phone(p text) returns text language sql immutable as
$f$ select case when nullif(trim(p), '') ~ '^\+[1-9][0-9]{6,14}$' then trim(p) else null end; $f$;

create function public.ghj_fill_profile_phone() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.phone is null then
    begin
      select public.ghj_clean_phone(u.raw_user_meta_data ->> 'phone') into new.phone
      from auth.users u where u.id = new.id;
    exception when others then raise warning 'ghj: %', sqlerrm;
    end;
  end if;
  return new;
end; $f$;

create function public.ghj_save_signup_phone() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare v_phone text := public.ghj_clean_phone(new.raw_user_meta_data ->> 'phone');
begin
  if v_phone is null then return new; end if;
  begin
    update public.profiles set phone = v_phone where id = new.id;
    if not found then insert into public.profiles (id, email, phone) values (new.id, new.email, v_phone); end if;
  exception when others then raise warning 'ghj: %', sqlerrm;
  end;
  begin
    if not exists (select 1 from auth.users where phone = substr(v_phone, 2) and id <> new.id) then
      update auth.users set phone = substr(v_phone, 2) where id = new.id;
    end if;
  exception when others then raise warning 'ghj: %', sqlerrm;
  end;
  return new;
end; $f$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  insert into public.profiles (id, email, role, free_downloads_used, paid_downloads_remaining)
  values (new.id, new.email, 'user', 0, 0) on conflict (id) do nothing;
  return new;
end; $f$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create trigger zz_ghj_save_signup_phone after insert on auth.users for each row execute function public.ghj_save_signup_phone();
create trigger ghj_job_post_cooldown before insert on public.jobs for each row execute function public.trg_enforce_job_post_cooldown();
create trigger job_expiry_trigger before update on public.jobs for each row execute function public.set_job_expiry();
create trigger ghj_fill_profile_phone before insert on public.profiles for each row execute function public.ghj_fill_profile_phone();

-- Supabase Auth creates accounts with its own limited role.
create role supabase_auth_admin nologin;
grant usage on schema auth to supabase_auth_admin;
grant all on auth.users to supabase_auth_admin;
