-- GamHub Jobs: second batch. Run after 01_containment.sql has been verified.
-- Removes permissions nothing uses, so one faulty policy cannot expose data.
-- Changes permissions, and fixes the search path of two small functions. Safe to run again.

begin;
set local lock_timeout = '5s';

revoke all on table public.payments from public, anon, authenticated;
grant select on table public.payments to authenticated;

revoke all on table public.error_logs from public, anon, authenticated;

revoke all on table public.user_action_limits from public, anon, authenticated;
grant select on table public.user_action_limits to authenticated;

revoke all on table public.jobs from public, anon, authenticated;
grant select on table public.jobs to anon, authenticated;
grant update, delete on table public.jobs to authenticated; -- RLS limits these to admins

-- The job trigger still works: it runs this function as its owner.
revoke execute on function public.enforce_action_cooldown(text, boolean)
  from public, anon, authenticated;
revoke execute on function public.get_all_jobs_admin() from public, anon;
grant execute on function public.get_all_jobs_admin() to authenticated;

-- These run only as triggers, which does not need this permission. Nobody should call them directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.ghj_save_signup_phone() from public, anon, authenticated;
revoke execute on function public.ghj_fill_profile_phone() from public, anon, authenticated;
revoke execute on function public.trg_enforce_job_post_cooldown() from public, anon, authenticated;

-- Clears the Supabase advisor's "search path" warnings. Both use only built-in functions.
alter function public.set_job_expiry() set search_path = '';
alter function public.ghj_clean_phone(text) set search_path = '';

commit;
