# Supabase security fix: owner's guide

> **New, 21 December 2026:** files `07`–`09` add the dashboards, applications, private CVs and payments. Not run yet.
> Their own guide is [`PLATFORM.md`](PLATFORM.md).

**Status, 19 December 2026:** the owner ran `01_containment.sql`, and every check in `03_verify.sql` then passed on the real project.
The review found 59 accounts, no administrators, no download credits, no payments and no jobs, so nothing to clean up.

`02_hardening.sql` was run and checked the same day, and there is now one administrator.

**`modempay-webhook`, reviewed the same day: retire it.** It refuses callers without the secret key, so strangers cannot fake payments. But:
- It writes the whole message to the logs before checking it, including customers' details and possibly the secret key.
- It expects ModemPay to send the secret key itself. Check ModemPay's documents: payment services normally sign messages instead.
- A repeated message adds credits again, and the amount is never compared with a price.
- Job payments can never be saved: it writes a column `paid` that does not exist, then still answers that all is well.

No payment was ever recorded. **Done:** the function is deleted (its address answers 404) and `05_retire_payments.sql` was run and checked.
For the owner to confirm in ModemPay: no customer paid and received nothing, the webhook address is removed, and the secret key is replaced.
Do not reuse this code for new payments.

Nothing here runs by itself. The files are kept outside `supabase/migrations/` so that no tool applies them automatically.
Before the fix, anyone with an account could make themselves an administrator, and anyone at all could add paid downloads.

## Before you start (5 minutes)

1. One function was found on 19 December 2026: `modempay-webhook`. The website stopped using ModemPay in July 2026, so it is probably
   a leftover. The fix does not stop it. Check it afterwards, see **Check the Edge Functions**.
2. Find your own user ID under **Authentication > Users** and keep it somewhere private. You need it in step 4,
   and to get back in if you ever lose admin access.

### Check the Edge Functions

They cannot be read with the access used for this review, so only you can check them.

1. Open **supabase.com/dashboard**, choose the project, then **Edge Functions** in the left menu.
2. If the list is empty, stop here: nothing can break.
3. For each function, note its name, when it was last updated, and its calls in the last 30 days (the function's own page shows them).
4. Open its code and search for each of these:

| Search for | If you find it |
|---|---|
| `add_paid_downloads`, `increment_downloads` | It keeps working after the fix, because it uses the server key. If nobody calls it any more, delete it and run `05_retire_payments.sql` |
| `SUPABASE_SERVICE_ROLE_KEY` | It can change every record. It must check who is calling and what they may do |
| `modempay`, `webhook` | It must check the payment provider's signature before it trusts a message. If it does not, anyone can fake a payment |
| `sk_`, `key = "` or a long random text | A secret written in code. Move it to **Edge Functions > Secrets**, then make a new key at the provider |

5. In the function's details, see whether **Verify JWT** is off. Off is normal only for a payment webhook that checks signatures.
6. Under **Edge Functions > Secrets**, read the names only. A Modem Pay key there means that payments were once connected.
7. An old function nobody calls: copy its code somewhere private, then delete it.

Also look at **Database > Webhooks** and **Integrations**. Both should be empty.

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

If you demote someone, also open **Authentication > Users**, find them and sign them out or reset their password. Then read
**Logs > Auth** for recent sign-ins you do not recognise. Logs are kept only for a short time, so do this soon.

**Locked out, or no administrator left?** The SQL Editor is not affected by this fix, so you can always run
`update public.profiles set role = 'admin' where id = '<YOUR_USER_ID>';` there.

### Reading the review

The last column says `ok`, `look into` or `compare` (compare the number with what you know).

On 19 December 2026 Supabase reported about 59 profiles and no rows in `jobs` or `payments`. These are estimates.
If that is still so, there are no faked jobs or payments to clean up.

| If this is not as expected | Do this |
|---|---|
| Credits with no verified payment | Compare with your Modem Pay account and WhatsApp messages first: someone may have paid outside the database. Only then set the rest to 0 |
| A verified payment for no money, or a reference used twice | Look it up in Modem Pay. Do not delete it: mark it as not verified, so a record stays |
| An approved job that skipped approval | Read it. If you do not know it, set `approved = false, rejected = true`. Do not delete it |
| Jobs waiting | Read each one before approving, above all the link and the contact address |
| A profile email that is not the sign-in email | Trust the one under **Authentication**. Never send anything private to the other |
| A login without a profile | Sign-up failed halfway. That person may be unable to use their account |

The database cannot show everything. Someone could have become an administrator, read data and changed back. If you find signs of
that, personal data of real people may have been seen. Ask for legal advice on whether to tell them.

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

### Every step that could break something

| Step | Could break | How likely |
|---|---|---|
| `01`: payment functions blocked for browsers | Something that calls them with the public key. The website does not | Very low |
| `05`: the same functions blocked for servers | `modempay-webhook`, if it still takes payments | Run it only when that is certain |
| `01`: browser can no longer write profiles | A feature that edits profiles from the browser. None works today | Low |
| `01`: browser can no longer add jobs | Job posts saved directly. Already refused today | Low |
| `02`: payments and error logs closed to the browser | A page that writes them. None exists in the live code | Low |
| `02`: trigger functions not callable | Sign-up, if the database did not run them by itself. It does, and this is tested | Very low |
| Demoting administrators | The admin page for a colleague you forgot | Check the list first |
| Deleting an Edge Function | Whatever calls it | Keep a copy |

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
