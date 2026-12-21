# GamHub Jobs platform on Supabase: owner's guide

Written 21 December 2026, on branch `feature/platform-supabase`. **Nothing here is live.** No SQL has been run on the real
project, no Edge Function is deployed and nothing is pushed. Every step below that touches the real project is yours to do.

This adds dashboards, applications, private CV storage, payments and notices to gamhubjobs.com (the root of this repository),
using its own Supabase project. It does not use MongoDB and does not touch `frontend/` or `backend/` (the separate MERN app).

## What changes for people using the site

| Who | New | Kept exactly as before |
|---|---|---|
| Everyone | Database jobs appear on the job board next to the listings in `job-listings-data.js`. "Save job" and "Report" on every job page | All static listings, `/job/<id>` links, Apply Now by link or email, Share, interview practice |
| Job seekers | `/dashboard`: applications with their history, uploaded CVs (private), saved jobs, CVs saved from the CV builder, notices, payments and receipts, talent profile | CV builder, PDF, cover letters, career guide, the talent form and its WhatsApp message |
| Employers | "Apply on GamHub Jobs" on their jobs; applicants, CVs, status changes with a message to the candidate, private notes, statistics and CSV; company profile; job credits; social media request | Post a Job, Add Company and their WhatsApp messages. A submission is **also** saved to the dashboard when signed in |
| Administrators | `/admin`: review jobs, companies and talent (including changes to live ones), users, payments (confirm, cancel, refund), credits, reports, service requests, activity log, switches and prices | Nothing removed. (The old admin panel code in `script.js` had no page left to show it; `/admin` replaces that gap) |

## Switches (Admin dashboard > Switches and prices)

Turning a new feature off brings back the earlier way. Nothing is deleted.

| Switch | Default | Off means |
|---|---|---|
| `platform_submissions` | on | Submissions go only by WhatsApp, as before 21 December |
| `whatsapp_submissions` | on | (Stored for later; the WhatsApp step is never removed by this work) |
| `platform_applications` | on | No "Apply on GamHub Jobs" buttons; Apply Now still works |
| `online_payments` | **off** | No ModemPay button. Turn on only after step 5 below |
| `manual_payments` | on | No "Arrange payment on WhatsApp" button |
| `email_notices` | on | Notices stay in the dashboard only. Emails need step 5 too |
| `admin_mfa_required` | **off** | Turn on after step 3 below |

Prices live in the `plans` table, set by the migration to the site's prices: jobs D2,500 (5 posts) and D5,000 (10 posts),
companies D2,500 and D5,000, talent D500 and D900, each with a free tier. The browser never sends a price, a payment status or a
credit balance: the database works them out. The plan cards on Post a Job, Add Company and the talent form show the prices in this
table, so a price changed in the admin page shows there too, and a plan taken off sale is hidden. The guided tour's text still names
the original prices; change it in `tour-system.js` if you change a price.

## Files

| File | What it is |
|---|---|
| `07_platform.sql` | Tables, columns, row security and read permissions. Adds only; changes no existing row |
| `08_platform_functions.sql` | Every action the site can take, as database functions that check who is asking. Replaces two existing functions: `trg_enforce_job_post_cooldown` (lets paid and admin posts past the free limit) and `set_job_expiry` (takes the days from `plans`: a free job now lasts 7 days, was 10) |
| `09_storage.sql` | The private `private-documents` bucket: PDF and Word only, 5 MB, each person writes only in their own folder |
| `01_containment.sql`, `03_verify.sql` | One check changed: the visitors' read check on `jobs` now accepts column-level permission (07 narrows `jobs` to its public columns). Running them again stays safe |
| `supabase/functions/payments` | Starts a ModemPay checkout for an order, and checks one on return |
| `supabase/functions/payments-webhook` | Receives ModemPay's signed messages. Deploy with `--no-verify-jwt` |
| `supabase/functions/scheduled` | Daily renewal reminders and the emails (Brevo). Needs the `x-cron-secret` header |
| `js/ghj-platform.js`, `js/ghj-dashboards.js`, `css/platform.css` | The site's side: talking to the functions, the two dashboards, and the additions to existing forms |

## Owner's steps, in order

1. **Make your own copy first.** The Free Plan has no backups in Supabase; its documentation advises free projects to export
   their data themselves and keep the copy off-site. Two ways:
   - **Full copy (recommended).** Install PostgreSQL 17 for Windows (free, from postgresql.org; it includes `pg_dump`). In Supabase,
     press **Connect** and copy the **Session pooler** connection string, without the password. If you do not know the database
     password, reset it under Database > Settings. Then, in a terminal, replace `<connection string>` and run:
     ```
     pg_dump "<connection string>" --schema=public --format=custom --file=gamhub-public-before-platform.dump
     pg_dump "<connection string>" --data-only --table=auth.users --table=auth.identities --format=custom --file=gamhub-accounts-before-platform.dump
     ```
     `pg_dump` asks for the password; type it there rather than putting it in the command. (`supabase db dump` does the same,
     but needs Docker Desktop.)
   - **Quick copy, no installing.** In the SQL editor, run each of these and use **Export > Download CSV**: `00_snapshot.sql`
     (permissions and rules only, no data), `06_export_members.sql` (the accounts), and `select * from public.profiles`,
     `public.jobs`, `public.payments`, `public.user_action_limits`. This records what is there, but cannot be restored in one step.

   Either way the files hold personal data: keep them off this repository and away from shared folders, and delete them once you
   no longer need them. Why the risk is low anyway: each SQL file below runs as one transaction (if anything fails, nothing
   changes), and none deletes a row. Existing rows only gain the new columns, filled with default values; the files add tables, fill the
   new plans and switches, replace two functions and narrow permissions.
2. **Run the SQL** in the SQL editor, each file whole, in this order: `07_platform.sql`, `08_platform_functions.sql`,
   `09_storage.sql`, then `03_verify.sql` (every row should say `ok`). Each can be run again safely.
3. **Administrator sign-in step.** Open `/admin` signed in as the administrator. Turn `admin_mfa_required` on only after
   scanning the code into an authenticator app and confirming it once; then sign out and in again to check.
4. **Deploy the site** (`npm run build`, Vercel). Without step 2 the site keeps working as before: the new parts fail quietly and
   WhatsApp still opens. To list approved database jobs in `sitemap.xml`, add the environment variable `GHJ_SITEMAP_FROM_DB=1`
   in Vercel (Settings > Environment Variables). The build then reads them with the page's public key; if Supabase cannot be
   reached, the build still succeeds with the static listings. A job approved later appears in the sitemap at the next deploy.
5. **Only for online payments and email:**
   - Replace the ModemPay keys first. The ones shared in chat earlier must not be used.
   - In Supabase > Edge Functions > Secrets, set `MODEMPAY_SECRET_KEY`, `MODEMPAY_WEBHOOK_SECRET`, `BREVO_API_KEY`, `MAIL_FROM`,
     `CRON_SECRET` (a long random text), `SITE_URL` (`https://www.gamhubjobs.com`) and `ALLOWED_ORIGINS`
     (`https://www.gamhubjobs.com,https://gamhubjobs.com`).
   - `supabase functions deploy payments`, `supabase functions deploy payments-webhook --no-verify-jwt`,
     `supabase functions deploy scheduled --no-verify-jwt`.
   - In ModemPay, set the webhook address to `https://<project>.supabase.co/functions/v1/payments-webhook`.
   - Schedule `scheduled` once a day (Supabase Cron, or any scheduler) with the header `x-cron-secret`.
   - Make one small payment in ModemPay's test mode, then turn `online_payments` on.

## How it was tested (21 December 2026, all on this computer, with made-up people)

| Command (in `tests/`) | Result | Covers |
|---|---|---|
| `npm run test:db` | 38 passed | The 12 earlier security tests, 14 platform tests, 6 Edge Function tests and 6 rule tests that mirror the MERN app's tests (below): who can do what, prices, credits, refunds, duplicate and short ModemPay messages, signatures, emails and opt-out, storage rules |
| `npm run test:e2e` | 32 passed | The 25 earlier site tests and 7 new ones in Chrome against the real SQL: post → approve → apply with a CV → shortlist; free limit → order → WhatsApp → admin confirms → credits → receipt; closed to the wrong people; switch off → WhatsApp only; static listings and saved jobs; company and talent forms; prices and plans off sale |
| `npm run test:repo` | 4 passed | No secrets in tracked files; the sitemap adds only live database jobs, and the build works without the database |
| root `npm run build` | works | Same Vercel output, plus `/dashboard` and `/admin` kept out of search engines in `robots.txt` |

Not tested here: the real Supabase project, real ModemPay and real Brevo. The ModemPay requests follow the same official
documentation as the MERN app's working ModemPay code; ModemPay itself is a stand-in in these tests.

## Known limits

- **Files are not virus-scanned.** Each document is stored with `scan_status = 'not_scanned'` and the dashboard says so.
  Only the type and size are checked: the page reads the file's first bytes, and the bucket accepts only PDF and Word
  as declared by the upload and at most 5 MB. A renamed file of another kind could still be stored.
- Receipts are pages to print or save as PDF; no PDF is emailed.
- Refunds are recorded by an administrator; money is returned in ModemPay or by hand. Nothing refunds automatically.
- Database jobs join the job board after the static ones. After its listing period a database job is no longer public, so its
  link stops working (static jobs keep a page that says Closed).
- The CV builder still keeps its working copy on the device; "Save my current CV to my account" stores a copy.

## The MERN app's tests, and this site

`tests/db/platform-rules.test.mjs` checks, on this site's functions, the rules the MERN app's tests check (each test names the
MERN test file). Writing them found these gaps, fixed on 21 December 2026:

- Rejecting a job, company or talent profile now needs a reason for the owner.
- Approval applies only to the version the administrator was shown: if the owner saved since, it is refused (`CHANGED`).
- Taking a reported listing down settles every open report about it.
- An employer or administrator opening someone's CV is recorded in the activity log.
- A listing in review or rejected cannot be reported. A closed database job leaves the job board instead of showing as open.

Not mirrored, because this site does not work that way: its own passwords, email confirmation and Google sign-in (Supabase Auth
does these), request limits per address (Supabase's own), hosting and backup scripts, the server-side CV builder, letters, career
guide and interview practice (these stay in the browser here), approved-employer-only talent contacts (contact details are never
public here), a virus scanner, and the stricter page rules (CSP).
