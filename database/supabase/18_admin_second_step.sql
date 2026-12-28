-- GamHub Jobs platform, part 11: the second sign-in step also guards what administrators can read. Run after 17_paged_lists.sql.
-- Every administrator action already asked for the authenticator code (ghj_private.admin). Three older ways only looked at the
-- role: reading private files and unpublished rows, changing job rows directly, and the old job list. Someone with nothing but
-- a stolen administrator password could have used them. The website uses none of them without the code.
-- Nothing here changes or deletes data. Safe to run again.

begin;
set local lock_timeout = '5s';

/** An administrator who may use that power now: with the second step switched on, only after the authenticator code. */
create or replace function ghj_private.is_admin(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $f$
  select exists (select 1 from public.profiles where id = p_user and role = 'admin' and disabled_at is null)
    and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not coalesce((select value = 'true'::jsonb from public.app_settings where key = 'admin_mfa_required'), false));
$f$;

/** As before, and still able to say which of the two is missing: the role, or the code. */
create or replace function ghj_private.admin() returns uuid
language plpgsql stable security definer set search_path = '' as $f$
declare v uuid := ghj_private.me();
begin
  if not exists (select 1 from public.profiles where id = v and role = 'admin') then
    perform ghj_private.fail('ADMIN_ONLY', 'This is for GamHub Jobs administrators.');
  end if;
  if not ghj_private.is_admin(v) then
    perform ghj_private.fail('MFA_REQUIRED', 'Please confirm your sign-in with your authenticator app first.');
  end if;
  return v;
end; $f$;

-- Jobs are changed through the checked functions only, which also write the activity log.
drop policy if exists jobs_update_admins_only on public.jobs;
drop policy if exists jobs_delete_admins_only on public.jobs;
revoke update, delete on public.jobs from authenticated;
drop policy if exists jobs_select_public on public.jobs;
create policy jobs_select_public on public.jobs for select to anon, authenticated
  using ((approved = true and rejected = false and (expires_at is null or expires_at > now())) or (select ghj_private.is_admin()));

-- The old list of all jobs: replaced by admin_list, which asks for the code.
revoke execute on function public.get_all_jobs_admin() from public, anon, authenticated;

commit;
