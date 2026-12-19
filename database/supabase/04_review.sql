-- Read-only. Counts of records the old permissions could have been used to fake.
-- Shows numbers only, no names or emails. A high number is a reason to look, not proof.
select 'admin accounts' as item, count(*)::int as total from public.profiles where role = 'admin'
union all
select 'accounts holding paid download credits', count(*)::int
from public.profiles where paid_downloads_remaining > 0
union all
select 'payments marked verified', count(*)::int from public.payments where verified
union all
select 'payments marked verified for no money', count(*)::int
from public.payments where verified and coalesce(amount, 0) <= 0
union all
select 'approved jobs', count(*)::int from public.jobs where approved
union all
-- Normal approval is an update, which sets an end date. A job inserted as approved has none.
select 'approved jobs that skipped approval', count(*)::int
from public.jobs where approved and expires_at is null;
