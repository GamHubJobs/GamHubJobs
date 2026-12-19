-- Read-only. Counts of records the old permissions could have been used to fake.
-- Shows numbers only, no names or emails. "look into" means: find out why. It is not proof.
-- It cannot show everything: someone may have been an administrator for a while and changed back.
with r(n, item, total, expected) as (
  select 1, 'admin accounts', count(*)::int, 'only people you know' from public.profiles where role = 'admin'
  union all select 2, 'accounts with an unknown role', count(*)::int, '0' from public.profiles where role is null or role not in ('user', 'admin')
  union all select 3, 'accounts holding paid download credits', count(*)::int, 'no more than people who paid' from public.profiles where paid_downloads_remaining > 0
  union all select 4, 'accounts holding credits with no verified payment', count(*)::int, '0' from public.profiles p
    where paid_downloads_remaining > 0 and not exists (select 1 from public.payments y where y.user_id = p.id and y.verified and y.amount > 0)
  union all select 5, 'accounts with a negative download count', count(*)::int, '0' from public.profiles where free_downloads_used < 0 or paid_downloads_remaining < 0
  union all select 6, 'profiles whose email is not their sign-in email', count(*)::int, '0' from public.profiles p join auth.users u on u.id = p.id where lower(p.email) is distinct from lower(u.email)
  union all select 7, 'logins without a profile', count(*)::int, '0' from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)
  union all select 8, 'payments marked verified', count(*)::int, 'matches your Modem Pay account' from public.payments where verified
  union all select 9, 'payments marked verified for no money', count(*)::int, '0' from public.payments where verified and coalesce(amount, 0) <= 0
  union all select 10, 'payment references used more than once', count(*)::int, '0' from (select 1 from public.payments where modempay_ref <> '' group by modempay_ref having count(*) > 1) d
  union all select 11, 'approved jobs', count(*)::int, 'jobs you approved' from public.jobs where approved
  -- Normal approval is an update, which sets an end date. A job inserted as approved has none.
  union all select 12, 'approved jobs that skipped approval', count(*)::int, '0' from public.jobs where approved and expires_at is null
  union all select 13, 'jobs marked paid', count(*)::int, 'jobs you were paid for' from public.jobs where payment_verified
  union all select 14, 'jobs waiting for a decision', count(*)::int, 'read each one before approving' from public.jobs where not approved and not rejected
)
select item, total, expected, case when expected <> '0' then 'compare' when total = 0 then 'ok' else 'look into' end as result from r order by n;
