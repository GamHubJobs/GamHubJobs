-- GamHub Jobs: second batch. Run after 01_containment.sql has been verified.
-- Removes permissions nothing uses, so one faulty policy cannot expose data.
-- Changes permissions only. Safe to run again.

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

commit;
