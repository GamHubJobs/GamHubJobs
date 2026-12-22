-- GamHub Jobs: urgent security containment (production: run by the project owner).
--
-- Closes: users making themselves admin, browsers forging payment credits,
-- browsers changing other users' download counters, and self-approved jobs.
-- Changes permissions and one policy only. It does not change or delete rows.
--
-- Before running: save the output of 00_snapshot.sql. Stop if any listed object
-- is not owned by postgres, or a grant was made by a role other than postgres.
-- Safe to run again. Any failed check cancels the whole batch; if that happens
-- run ROLLBACK; and then 03_verify.sql.

begin;
set local lock_timeout = '5s';

revoke all on table public.profiles from public, anon, authenticated;
-- Both roles need SELECT: the public jobs policy reads profiles as the visitor.
-- RLS still hides every row except the signed-in user's own.
grant select on table public.profiles to anon, authenticated;

-- service_role keeps access: only server code such as the modempay-webhook Edge Function has that key.
-- 05_retire_payments.sql removes it too, once that function is known to be unused.
revoke execute on function public.add_paid_downloads(uuid, text, text, integer, text)
  from public, anon, authenticated;
revoke execute on function public.increment_downloads(uuid)
  from public, anon, authenticated;

-- No working feature inserts jobs from the browser. The policy is tightened as
-- well, so restoring INSERT later cannot bring back self-approval.
revoke insert on table public.jobs from public, anon, authenticated;
alter policy jobs_insert_authenticated on public.jobs
with check (
  approved = false and rejected = false and payment_verified = false
  and expires_at is null
  and plan in ('free', 'premium30', 'premium60')
);

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if has_table_privilege(r, 'public.profiles', 'INSERT, UPDATE, DELETE, TRUNCATE')
       or has_any_column_privilege(r, 'public.profiles', 'INSERT, UPDATE') then
      raise exception '% can still write to profiles', r;
    end if;
    if has_any_column_privilege(r, 'public.jobs', 'INSERT') then
      raise exception '% can still insert jobs', r;
    end if;
    if not has_table_privilege(r, 'public.profiles', 'SELECT')
       or not has_any_column_privilege(r, 'public.jobs', 'SELECT') then -- 07_platform.sql narrows it to the public columns
      raise exception '% lost a required read permission', r;
    end if;
    if has_function_privilege(r, 'public.add_paid_downloads(uuid,text,text,integer,text)', 'EXECUTE')
       or has_function_privilege(r, 'public.increment_downloads(uuid)', 'EXECUTE') then
      raise exception '% can still run a payment function', r;
    end if;
  end loop;
end $$;

commit;
