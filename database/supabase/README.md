# Supabase security fix: owner's guide

**The flaws below are live until you run these files.** Nothing here runs by itself. The files are kept
outside `supabase/migrations/` so that no tool applies them automatically.

Today, anyone with an account can make themselves an administrator, and anyone at all can add paid
downloads to an account. On 19 December 2026 the Supabase advisor still listed both payment functions as
open to everyone.

## Before you start (5 minutes)

1. In the dashboard, open **Edge Functions**. If one is listed (for example `modempay-charge`), open its code and
   search for `add_paid_downloads` and `increment_downloads`. The fix blocks both for everyone, including Edge
   Functions. If a function still takes real payments, stop and change it first. If it is old, disable it.
2. Find your own user ID under **Authentication > Users** and keep it somewhere private. You need it in step 4,
   and to get back in if you ever lose admin access.

## Steps, in the SQL Editor

| Step | Run | Expected | If not |
|---|---|---|---|
| 1 | `00_snapshot.sql`. Save the result privately | Every owner is `postgres`, and every permission ends in `/postgres` | Stop. Ask for help before changing anything |
| 2 | `01_containment.sql` | "Success. No rows returned" | Nothing was changed. Run `rollback;` and keep the error message |
| 3 | `03_verify.sql` | Every row says `true` | The fix is incomplete. Keep the result and ask for help |
| 4 | Admin review, below | Only people you know | Demote the others, below |
| 5 | `04_review.sql` | See "Reading the review" | |
| 6 | Open the website. Sign in, open the jobs page, and sign out | All work as before | See "If something stops working" |
| 7 | Another day: `02_hardening.sql`, then `03_verify.sql` again | Every row says `true` | Nothing was changed if it failed |

Do steps 2 to 5 in one sitting. Until step 2 is done, a demoted administrator can promote themselves again.

### Admin review

```sql
select id, email, role from public.profiles where role = 'admin';
```

This shows email addresses, so do not share the result. To demote everyone except yourself:

```sql
do $$
declare
  v_keep uuid := '<YOUR_USER_ID>';
  v_changed int;
begin
  if not exists (select 1 from public.profiles where id = v_keep and role = 'admin') then
    raise exception 'Confirmed admin not found; nothing changed';
  end if;
  update public.profiles set role = 'user' where role = 'admin' and id <> v_keep;
  get diagnostics v_changed = row_count;
  raise notice 'Admins demoted: %', v_changed;
end $$;
```

**Locked out, or no administrator left?** The SQL Editor is not affected by this fix, so you can always run
`update public.profiles set role = 'admin' where id = '<YOUR_USER_ID>';` there.

### Reading the review

On 19 December 2026 Supabase reported about 59 profiles and no rows in `jobs` or `payments`. These are estimates.
If that is still so, there are no faked jobs or payments to clean up. Check the number of administrators, and of
accounts holding paid download credits: with no payments recorded, any credits did not come from a payment.

## Does it break anything?

Checked against the code now live (`main`) and tested on a local copy of the database:

| What the website does | After the fix |
|---|---|
| Sign up, sign in, reset a password | Same. Accounts are created by the database itself |
| Connection check, which reads one job | Same |
| Admin page: reads your role, then the job list | Same |
| Adds a job from the browser | Already refused today. The WhatsApp message is what reaches you |
| Updates a profile after sign-in | Already fails today, because it names a column that does not exist |
| "Delete account" removes the profile | Already removes nothing today, see concern 2 |
| Payment functions | The website never calls them |

There are no stored files, scheduled jobs or database web calls in the project that could depend on them.
Edge Functions could not be inspected, which is why step 1 above matters.

## If something stops working

**Do not restore the old permissions. That brings the flaws back.** Grant only what is missing:

| Problem | Safe repair |
|---|---|
| Public jobs stop loading | `grant select on public.jobs, public.profiles to anon, authenticated;` |
| A new feature must edit a phone number | `grant update (phone) on public.profiles to authenticated;` |
| Browser job submission is added later | `grant insert (<needed columns>) on public.jobs to authenticated;` |

The files change permissions, one policy and the settings of two functions. They never change or delete rows, so there
is no data to restore. `00_snapshot.sql` is your record of how things were.

## Remaining concerns

1. **The fix does not undo past abuse.** That is what steps 4 and 5 are for.
2. **The live "Delete account" button says the account is deleted when it is not.** This is corrected on the
   development branch, which is not deployed. Until then, delete accounts by hand under **Authentication > Users**.
3. **`profiles_update_own` stays.** It covers every column of a person's own row, and only the missing permission
   stops changes. Never grant UPDATE on the whole table; name the columns.
4. **New tables and functions may start open to everyone.** The project's defaults give the browser roles access
   to new objects in `public`. Turn on row level security and revoke what is not needed each time.
5. **Job emails would be public.** Anyone can read every column of an approved job, including `email`. The table was
   empty when checked. Before storing jobs there, decide whether that address may be public.
6. **Phone numbers are not confirmed.** Sign-up copies the number someone types into their login record. If you ever turn on
   sign-in by phone, a person could be signed in to an account that someone else made with their number.
7. **Paid jobs may end early.** `set_job_expiry` knows the plans `premium` and `featured`, not `premium30` and
   `premium60`, which would get 10 days. Not a security flaw.
8. **Leaked password protection is off.** Turn it on under **Authentication** if your Supabase plan includes it.
9. **The schema may have changed since the audit.** The columns matched on 19 December 2026. Policies and function code were last
   compared during the first audit. A missing policy or function cancels the whole batch safely.

## Testing

`npm run test:db` in `tests/` rebuilds the audited database in memory, proves each attack works before these files
and fails after them, and checks what the live website does. It never contacts Supabase.
