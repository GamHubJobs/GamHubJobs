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
table, so a price changed in the admin page shows there too, and a plan taken off sale is hidden. The guides
(`tour-system.js`) name no prices or days, so they stay right when these change.

## Files

| File | What it is |
|---|---|
| `07_platform.sql` | Tables, columns, row security and read permissions. Adds only; changes no existing row |
| `08_platform_functions.sql` | Every action the site can take, as database functions that check who is asking. Replaces two existing functions: `trg_enforce_job_post_cooldown` (lets paid and admin posts past the free limit) and `set_job_expiry` (takes the days from `plans`: a free job now lasts 7 days, was 10) |
| `09_storage.sql` | The private `private-documents` bucket: PDF and Word only, 5 MB, each person writes only in their own folder |
| `10_direct_submissions.sql` | Submitting directly on the website: logos and pictures (public `public-media` bucket, 2 MB, 30 per person, own folder only), job and company attachments, certificates and portfolio files (private bucket, now also JPEG and PNG), references (JOB-, CO-, TP-), jobs waiting for payment and released by the confirmed payment, "request corrections" for the admin, and supporting files on applications. File type and size are read from storage, never from the browser. Adds only; changes no existing row; safe to run again |
| `12_premium_media.sql` | Logos, pictures and supporting files are for Premium listings only. A picture sent with another plan is kept aside (`held_media`) and shown when Premium is paid. Paying again for the plan you already have adds its days to the days left. Better reminder texts. Run after 10; adds only, deletes nothing, safe to run again. (11 is the email timer, set by `email-setup.ps1`.) |
| `13_analytics.sql` | Tells Google Analytics about each confirmed payment, refund and published listing once (`analytics_reports`, `claim_my_analytics()`), and gives administrators the Research tab (`admin_research()`): totals only, never a group of fewer than 10 people. Everything from before the first run counts as already reported. Run after 12; adds only, safe to run again. Without it the website works, but those events are not recorded. See docs/ANALYTICS.md. |
| `14_no_free_renewal.sql` | Nothing free can be renewed for free: a listing whose time has ended cannot be approved again without a paid plan (or "Set plan" by an administrator), and a refund that withdraws a plan leaves only the rest of the first free period. Run after 13; deletes nothing, safe to run again. |
| `15_pay_before_submission.sql` | With a paid plan, payment comes before submission, also for companies and talent profiles: kept as "waiting for payment" (`awaiting_plan`), not shown as submitted, approval refused; the confirmed payment sends it to review. Run after 14 and before the website that needs it; deletes nothing, safe to run again. |
| `16_discover.sql` | The Discover page (`/discover`): posts and TikTok links, topics, likes, saves, comments, follows, hidden items, interests, review; and the contributor rewards: 10 verified videos = 1 free talent listing credit, with its history. Only adds tables, functions and four switches; replaces three existing functions with versions that also know posts and credits. No existing row is changed |
| `17_paged_lists.sql` | The public lists a page at a time: `browse_jobs`, `browse_companies`, `browse_talent` and `count_jobs` search the whole list and answer with one page, the total and the numbers beside the filters. Read-only, with the visitor's own rights. Four indexes. Run after 16; deletes nothing, safe to run again. A website that is newer than the database reads the lists the old way |
| `18_admin_second_step.sql` | With the second sign-in step on, an administrator without the authenticator code can no longer read private files or unpublished rows. Jobs change through the checked functions only; the old direct change, delete and job list are closed. Changes no data. Run after 17. |
| `19_paid_days_and_changes.sql` | A company or talent profile that was never approved gets its paid or earned days from the day it is approved, also when an administrator had set an end date before. `get_my_jobs` also gives the owner the changes that wait for review. Changes no existing row. Run after 18. |
| `20_talent_video.sql` | One TikTok video for a Premium talent profile, kept as one row in `discover_posts` (kind `talent_video`) and shown on the profile and on Discover: `get_my_talent_video`, `set_my_talent_video`, `remove_my_talent_video`. Reviewed first, never counts for a reward, hidden but kept when Premium ends. Only adds: a column, a category and rules; no row is changed or deleted |
| `21_abuse_limits.sql` | Limits against spam and floods, answered as HTTP 429, and limits on private files and notice emails (see "Limits" below). Replaces `set_application_status`, `payment_checkout_begin`, `payment_owner` and `emails_to_send`, and the upload rule for private files. |
| `dev_sample_lists.sql` | Made-up listings for GamHub Dev and the tests only (`dev-setup.ps1 -SampleListings`); refuses a project with real accounts |
| `DEVELOPMENT.md`, `supabase/dev.env.example`, `npm run build:dev` | A separate development project for trying everything with made-up data first. The live build is unchanged |
| `PROGRESS.md` | What is done and verified, what waits for you, and what needs your approval |
| `live-apply.ps1` | Step 2 on the live project, with the checks before and after. Asks you to type UPDATE LIVE |
| `dev-setup.ps1` | Gives the development project the live structure (never the data), the live protections, then 07, 08, 09, 10 and the check. Refuses the live project. See DEVELOPMENT.md |
| `backup.ps1`, `backup_record.sql` | Making your own copy before the SQL is run: see "Your own copy (Free Plan)". Both only read |
| `01_containment.sql`, `03_verify.sql` | One check changed: the visitors' read check on `jobs` now accepts column-level permission (07 narrows `jobs` to its public columns). Running them again stays safe |
| `supabase/functions/payments` | Starts a ModemPay checkout for an order, and checks one on return |
| `supabase/functions/payments-webhook` | Receives ModemPay's signed messages. Deploy with `--no-verify-jwt` |
| `supabase/functions/scheduled` | Daily renewal reminders and the emails (Brevo). Needs the `x-cron-secret` header |
| `js/ghj-platform.js`, `js/ghj-dashboards.js`, `css/platform.css` | The site's side: talking to the functions, the two dashboards, and the additions to existing forms |

## Owner's steps, in order

1. **Make your own copy first**, as set out in "Your own copy (Free Plan)" below. Go on only when the script says "Done"
   and the number of accounts matches. Why the risk is low anyway: each SQL file below runs as one transaction (if anything
   fails, nothing changes), and none deletes a row. Existing rows only gain the new columns, filled with default values; the
   files add tables, fill the new plans and switches, replace two functions and narrow permissions.
2. **Run the SQL**, right after a fresh copy (step 1), with `live-apply.ps1` (Docker Desktop running):
   `powershell -ExecutionPolicy Bypass -File database\supabase\live-apply.ps1`. It refuses a copy older than 3 hours or one
   that fails its check, any project but the live one, and a live project without the 19 December protections; it shows the
   number of accounts and asks you to type UPDATE LIVE; then it runs `07_platform.sql`, `08_platform_functions.sql`,
   `09_storage.sql`, `10_direct_submissions.sql`, `12_premium_media.sql`, `13_analytics.sql`, `14_no_free_renewal.sql`, `15_pay_before_submission.sql`, `16_discover.sql`, `17_paged_lists.sql`, `18_admin_second_step.sql`, `19_paid_days_and_changes.sql`, `20_talent_video.sql`, `21_abuse_limits.sql` (each all or nothing) and `03_verify.sql`, and checks that no account or profile was lost. Tested on
   22 December 2026 on a local Supabase database built like the live one (two runs, and seven refusals). Running the files
   whole in the SQL editor, in that order, does the same without those checks. Each can be run again safely.
3. **Administrator sign-in step.** See "Two-step sign-in" below.
4. **Deploy the site** (`npm run build`, Vercel). Without step 2 the site keeps working as before: the new parts fail quietly and
   WhatsApp still opens. To list approved database jobs in `sitemap.xml`, add the environment variable `GHJ_SITEMAP_FROM_DB=1`
   in Vercel (Settings > Environment Variables). The build then reads them with the page's public key; if Supabase cannot be
   reached, the build still succeeds with the static listings. A job approved later appears in the sitemap at the next deploy.
5. **Only for online payments and email:**
   - Replace the ModemPay keys first. The ones shared in chat earlier must not be used.
   - In Supabase > Edge Functions > Secrets, set `MODEMPAY_SECRET_KEY`, `BREVO_API_KEY`, `MAIL_FROM`,
     `CRON_SECRET` (a long random text), `SITE_URL` (`https://www.gamhubjobs.com`) and `ALLOWED_ORIGINS`
     (`https://www.gamhubjobs.com,https://gamhubjobs.com`).
   - In GamHub Dev also set `MAIL_ONLY_TO` to the addresses that may get test emails (commas between them). Never set it on the
     live project. Addresses at example.com are never emailed anywhere.
   - In GamHub Dev also set `PAYMENTS_MODE` to `test`, with an `sk_test_` key. Never set it on the live project: without it, only an
     `sk_live_` key works there, so a test payment can never unlock a paid plan.
   - `supabase functions deploy payments`, `supabase functions deploy payments-webhook --no-verify-jwt`,
     `supabase functions deploy scheduled --no-verify-jwt`.
   - Set no webhook in ModemPay. Each payment names its own callback address, so the account's one webhook stays free for the course app.
     ModemPay signs callbacks with the account's newest secret key in that mode: after making a new ModemPay key, run the script again with it.
   - Schedule `scheduled` every 10 minutes, so notices go out soon after they happen (Supabase Cron, or any scheduler) with the header `x-cron-secret`.
   - `payments-setup.ps1` does the ModemPay part: the key, `PAYMENTS_MODE`, the uploads and checks. Without `-Live` it takes only a test
     key and GamHub Dev; with `-Live` only a live key and the live project.
   - Make one payment in ModemPay's test mode in GamHub Dev first. Only then set up the live project and turn `online_payments` on.
   - Account emails (confirm address, reset password) are sent by Supabase itself: Authentication > Emails > SMTP Settings, with
     Brevo's SMTP login and SMTP key (not the API key). Paste the designs from `supabase/email-templates/` into the templates.

## Two-step sign-in (administrators)

Admin dashboard > Switches and prices > **Two-step sign-in**. Setting it up never turns the requirement on.

1. **Set up an authenticator app**: scan the picture with Google Authenticator, Microsoft Authenticator or similar (or type
   the key shown under it), then type the 6-digit code. This confirms the current sign-in.
2. **Add a spare authenticator** (recommended): a second phone, or a second app, so losing one phone is not a problem.
3. Only then can the switch "Administrators must confirm sign-in with an authenticator app" be ticked. The page and the
   database both refuse it until the current sign-in was confirmed with a code. It asks before turning on.
4. Check: sign out, sign in again, open `/admin`. It must ask for a code before showing anything.

While the requirement is on, the only authenticator cannot be removed from the page (add a spare first). Removing one needs
a sign-in confirmed with a code (Supabase's own rule).

**If every authenticator is lost** while the requirement is on, the account itself still signs in; only `/admin` is
closed. Your Supabase account (supabase.com) is separate, so you can always get back in:
1. In Supabase, open the GamHub project > **SQL Editor** > New query, and run:
   `update public.app_settings set value = 'false'::jsonb where key = 'admin_mfa_required';`
2. `/admin` opens again without a code. The page cannot remove the lost authenticator, because that needs a code from it.
   In the same SQL Editor, put the administrator's email in this line and run it (it removes only that account's authenticators):
   `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'ADMIN-EMAIL-HERE');`
3. Sign out and in again, set up a new authenticator on the card, and turn the requirement back on.

Tested in Chrome against the platform SQL (tests/e2e/admin-mfa.test.mjs): locked switch before set-up, a wrong code refused,
set-up does not switch it on, a new sign-in must give a code before any admin tab shows, the only authenticator cannot be
removed while required, and switching it off again.

## Hosting (checked 22 December 2026)

- Vercel's terms allow the free Hobby plan for "personal or non-commercial use" only. GamHub Jobs sells listings, so it needs
  the Pro plan ($20 a month) or another host. Hobby sites are also paused when they pass the included usage.
- The site is static files; the database, sign-in, files and functions are at Supabase. So it can move without rebuilding it.
- Cloudflare Pages' free plan (500 builds a month, 20,000 files) is the cheapest candidate. Not tried yet. The rewrites and
  headers in `vercel.json` would have to be rewritten for it, Vercel Analytics would stop, and the DNS would change.
- Nothing has been bought or changed.

## Your own copy (Free Plan)

Checked on 21 December 2026 against Supabase's documentation ("Database Backups" and "Backup and Restore using the CLI") and
the Supabase CLI 2.78.1 on this computer.

**Why.** The Free Plan has no backups in Supabase: Database > Backups is for paid plans. Supabase's documentation advises
Free Plan projects to export their data regularly with the Supabase CLI command `supabase db dump` and keep the copies
somewhere other than Supabase. Make a copy before step 2, and again from time to time.

**What this copy is, and is not.** It is a *database export*: SQL files that can rebuild the database's tables and rows in
another Supabase project. It is **not** a *complete project backup*, and no free option makes one. Here is what it holds:

| | In the copy? |
|---|---|
| Your tables, functions, rules and permissions (`public`, `ghj_private`) | Yes, `schema.sql` |
| Their rows: profiles, jobs, payments and the rest | Yes, `data.sql` |
| Sign-in accounts: `auth.users`, `auth.identities`, sessions, MFA factors. Passwords are stored only as hashes, never readable | Yes, `data.sql`. Supabase's data export includes the `auth` schema on purpose, so that a project can be moved |
| Storage's list of files (`storage.buckets`, `storage.objects`) | Yes, in `data.sql`, but only the list, **not the files** |
| Roles you created, without their passwords | Yes, `roles.sql`. Supabase's own roles are left out on purpose |
| What was added to Supabase's own schemas: the sign-up trigger on `auth.users`, and the Storage rules from `09_storage.sql` | **Not in `schema.sql`**, which leaves out `auth` and `storage`. Recorded in `auth_storage_schema.reference.sql` and `backup_record.sql`'s CSV, to read, not to run |
| Files in Storage (CVs) | **No.** A database export never contains them. Today there is no bucket, so there is nothing to save; after `09_storage.sql`, download them separately |
| Vault secrets, Edge Functions and their secrets, Auth settings (site address, redirect links, email templates, mail sender), API keys, logs | **No.** The functions are in this repository. Write the settings down, and keep the secrets in a password manager |
| Supabase's internal schemas (`extensions`, `realtime`, `vault`, `supabase_migrations` and others) | No, by design: a new project makes its own |

**Can it read the accounts?** Supabase's own export reads `auth` the same way: the CLI's data export (checked with
`--dry-run` here, and in its source code) keeps `auth` in and runs as the `postgres` user, which is the user of the Session
pooler connection. It was **not** tried against your project, because nothing here may connect to it. `backup_record.sql`
checks it in advance (its first row must say `true`). If it were not allowed, the CLI would stop with "permission denied" and
the script would say the copy failed. Nothing would change.

The two `pg_dump` commands this guide gave earlier on 21 December are withdrawn. They copied only `public` and two `auth`
tables. They missed `ghj_private`, the roles, MFA factors and Storage's list, and used a file format Supabase's restore steps
do not use.

### What you need (all free)

- **The Supabase CLI.** It is installed (2.78.1). It may say 3.7.0 is out. Everything here was checked with 2.78.1, so update
  after the backup, not before.
- **Docker Desktop for Windows.** The CLI runs `pg_dump` inside Docker, and without Docker `supabase db dump` cannot run.
  Docker Desktop needs WSL 2 and virtualization turned on, and supports Windows 10 22H2, which this computer has. It is free
  for personal use and small businesses (Docker's terms). The download is large and asks for a restart.
- **The database password.** This is not your Supabase sign-in password. It was chosen when the project was created.

**If you do not know the database password**, it can be reset under Database > Settings. Read this first:
- Supabase's documentation says a change causes no downtime. Supabase's own services (the API the website uses, sign-in,
  Storage) switch to the new password automatically. It can take a few minutes to take effect.
- The website never uses this password. It uses only the public key, which a reset does not change. The Edge Functions here
  use keys too, not this password.
- Anything **outside** Supabase that has the old password saved stops connecting until you give it the new one. Look in
  Vercel > Settings > Environment Variables for names such as `POSTGRES_URL`, `POSTGRES_PASSWORD` or `DATABASE_URL` (the
  Vercel Supabase integration adds these). Also check any database program you have connected.
- Keep the new password in a password manager. Reset only after you have checked that list.

### Making the copy (Windows)

1. Install Docker Desktop, start it, and wait until it says it is running.
2. In Supabase, open Authentication > Users and write down the number of users. Earlier, before the no-SQL rule, a read-only
   count showed 59 sign-in accounts and 56 profiles; your dashboard is what counts.
3. In the SQL editor, run `backup_record.sql` (read-only). Check that the first row says `true`, then use Export > Download
   CSV. Keep the file with the copy.
4. In PowerShell, in the repository folder, run:
   ```
   powershell -ExecutionPolicy Bypass -File database\supabase\backup.ps1
   ```
   The script:
   - checks that the CLI and Docker are ready;
   - asks for the **Session pooler** connection string (Supabase > **Connect**). Paste it as shown, still with
     `[YOUR-PASSWORD]` in it;
   - asks for the password, which does not show as you type. It is passed only to the CLI and never saved, so it does not
     appear in PowerShell's history;
   - saves `roles.sql`, `schema.sql`, `data.sql` and `auth_storage_schema.reference.sql` into a new folder
     `C:\Users\<you>\GamHubBackups\<date_time>`. It refuses any folder inside this repository;
   - checks the files and writes `checksums.txt`.

   It only reads; it changes nothing in Supabase. To see what the CLI would run without contacting anything, add `-DryRun`.
5. **Check the result.** The script must end with "Done" and list every file as `ok` with its size in bytes. The
   `"auth"."users"` row count must equal the number from step 2. Also look in File Explorer: no file may show 0 KB. To check
   a copy again later (sizes, row counts, and that nothing changed since it was saved):
   ```
   powershell -ExecutionPolicy Bypass -File database\supabase\backup.ps1 -CheckOnly "C:\Users\<you>\GamHubBackups\<date_time>"
   ```
6. **Keep it safe.** The files hold names, emails, phone numbers, password hashes and MFA secrets.
   - Put the folder in an encrypted archive: with 7-Zip (free), choose Add to archive > AES-256 > Encrypt file names, and a
     strong password kept in your password manager.
   - Keep a second copy off this computer, for example on a USB drive.
   - Never put them in this repository, an email or a chat.
   - Delete copies you no longer need.

**What was tested, and what was not (21 December 2026, this computer).**
- Tested:
  - the script's checks, run with Windows PowerShell 5.1 on folders of made-up people: 10 of 10 passed. A complete copy
    passes and its rows are counted. A missing file, an empty file, a copy without the accounts, a copy without the profiles
    table and a file changed after saving are all caught. A folder inside the repository is refused. Without Docker, the
    script stops before asking for anything and saves nothing;
  - `-DryRun` with the real CLI: it prepared all four exports with exactly the settings in Supabase's guide;
  - `backup_record.sql`, run on a made-up database: it lists the check, the extensions, the trigger and the Storage rule,
    and changes nothing.
- **Not tested:** a real export of your project (no connection was allowed, and Docker is not installed here), and a
  restore.

If Docker Desktop cannot run on this computer, for example because virtualization is off, say so. The alternative is
PostgreSQL's own `pg_dump` with the same settings, which has not been prepared or tested.

### A practice restore on this computer (free, 27 December 2026)

`restore-test.ps1` restores the newest backup into a temporary database in Docker Desktop, counts every table, runs the
protections and platform files on it, checks accounts, rules and a made-up sign-up, and removes it. The database has no
network and keeps its rows in memory only; the script asks for no password and prints only names of tables and numbers.
Repeat it every three months and after big database changes. **Add every new numbered SQL file to the list in `restore-test.sh`.**

It does not test: uploaded files, Edge Functions, sign-in settings, email designs, keys, or Supabase's own servers.

### Restoring into another Supabase project (a real emergency)

Never restore into the live project (`whrlhlssojgpbcwregmf`), nor into the development project (DEVELOPMENT.md), which
holds made-up data only: a practice restore with real data goes into its own temporary project. These are Supabase's restore steps. A practice restore is worth
doing once, because a copy is only proven when it has been restored.

1. Install PostgreSQL for Windows from postgresql.org; the "Command Line Tools" part is enough. Add its `bin` folder
   (for example `C:\Program Files\PostgreSQL\18\bin`) to the Path, then check that `psql --version` answers.
2. Create a new Supabase project, for example `gamhub-restore-test`. The Free Plan allows two active projects (paused ones do
   not count). In it, turn on the same extensions under Database > Extensions, as listed in the CSV from step 3.
3. Copy the new project's **Session pooler** connection string. Check that it does **not** contain `whrlhlssojgpbcwregmf`.
   Remove `:[YOUR-PASSWORD]` from it, so that `psql` asks for the password instead of it being typed into the command.
4. In PowerShell, in the backup folder, run (one line):
   ```
   psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command "SET session_replication_role = replica" --file data.sql --dbname "<the new project's connection string>"
   ```
   It is all or nothing: on any error, nothing is kept. Supabase's guide lists two known errors and their fixes:
   - a `supabase_admin` permission error: put `--` in front of the `ALTER ... OWNER TO "supabase_admin"` lines in
     `schema.sql`;
   - `permission denied to grant role "postgres"`: put `--` in front of the `GRANT "postgres" TO "cli_login_postgres" ...`
     line in `roles.sql`.
5. **First, put back the live protections.** A new Supabase project gives website visitors full rights on every new
   table and function. `schema.sql` records the rights the live project grants, but not the ones it took away, so the
   restored copy is **less protected than the live site** until you run, in the new project's SQL editor, each file whole:
   `01_containment.sql`, `02_hardening.sql`, `05_retire_payments.sql`, then `07`, `08`, `09`, `10` if they had been run
   live, then `03_verify.sql`: every row must say ok before the project is used. (Found on 22 December 2026 by restoring
   the structure into a local Supabase database; `dev-setup.ps1` does the same for the development project.). Put back what the copy leaves out:
   - In the new project's SQL editor, run the trigger lines from the CSV (two in December 2026), so that new sign-ups get
     a profile and their phone number.
   - Run `09_storage.sql`, `10_direct_submissions.sql`, `12_premium_media.sql`, `13_analytics.sql`, `14_no_free_renewal.sql`, `15_pay_before_submission.sql`, `16_discover.sql`, `17_paged_lists.sql`, `18_admin_second_step.sql`, `19_paid_days_and_changes.sql` and `20_talent_video.sql`, `21_abuse_limits.sql` if they had been run in the live project.
   - Upload any saved files.
   - Copy the Auth settings by hand.
   - Deploy the Edge Functions and set their secrets.
7. Check: Authentication > Users shows the same number, and the tables show the same rows. People's passwords work there,
   because the hashes were copied. Sign-ins that were open do not, because the new project has different keys.
8. The practice project now holds real people's data. Delete it when you are done: Settings > General > Delete project.
   Read the project name twice before confirming, because deleting is permanent.

In a real emergency the same steps rebuild the site's data in a new project. The site would then be pointed at that
project's address and public key, which is a code change to plan at that time.

## How it was tested (21 December 2026, all on this computer, with made-up people)

| Command (in `tests/`) | Result | Covers |
|---|---|---|
| `npm run test:db` | 38 passed | The 12 earlier security tests, 14 platform tests, 6 Edge Function tests and 6 rule tests that mirror the MERN app's tests (below): who can do what, prices, credits, refunds, duplicate and short ModemPay messages, signatures, emails and opt-out, storage rules |
| `npm run test:e2e` | 32 passed | The 25 earlier site tests and 7 new ones in Chrome against the real SQL: post → approve → apply with a CV → shortlist; free limit → order → WhatsApp → admin confirms → credits → receipt; closed to the wrong people; switch off → WhatsApp only; static listings and saved jobs; company and talent forms; prices and plans off sale |
| `npm run test:repo` | 4 passed | No secrets in tracked files; the sitemap adds only live database jobs, and the build works without the database |
| root `npm run build` | works | Same Vercel output, plus `/dashboard` and `/admin` kept out of search engines in `robots.txt` |

Not tested here: the real Supabase project, real ModemPay and real Brevo. The ModemPay requests follow the same official
documentation as the MERN app's working ModemPay code; ModemPay itself is a stand-in in these tests.

## Limits (`21_abuse_limits.sql`, 1 January 2027)

Kept in the database, so a request that never touches the website is counted too. Only what goes through is counted: a refused request
changes nothing and does not make the wait longer. Deleting something and doing it again counts again. Administrators are not limited
once they gave their authenticator code. The first time someone reaches a limit, the activity log shows "Limit reached".

| Action | One account | One network |
| --- | --- | --- |
| Apply for jobs (again after withdrawing counts too) | 40 a day | 400 a day |
| Send in jobs | 30 a day | 100 a day |
| Write to people on the Talent Board | 10 a day, 1 a day per person | 60 a day |
| Change your jobs / company profile / talent profile | 60 / 40 / 40 a day | |
| Change the status of one application / of all | 12 / 500 a day | |
| Open new orders | 20 a day | |
| Open the ModemPay page / check a payment | 15 / 60 an hour | |
| Add private files | 35 an hour, 40 a day; at most 30 kept (40 with unfinished uploads) and 60 MB in all | |
| Save a CV or letter to the account | 100 an hour | |
| Save jobs / like or save posts / follow companies | 300 an hour each | |
| Send videos or posts | 40 a day (and 20 videos, 5 posts waiting for review) | |
| Comments | 20 an hour (and 10 standing) | |
| Full address of a short TikTok link | 60 an hour | |
| Emails with notices | 20 a day to one person, 40 to an administrator, 200 in all; payment notices always | |

- The numbers are in the file, one line per action. Change a number there and run `dev-setup.ps1`, then `live-apply.ps1`.
- Brevo's free plan sends 300 emails a day for everything. Notices stop at 200, so sign-up and password emails have room. With a
  larger plan, raise the 200 in `emails_to_send`.
- "One network" is the address Cloudflare (in front of Supabase) saw, which a visitor cannot make up. It is kept only as a code, for about a day.
- Not countable here: reading public lists without an account (the database runs those read-only). Pages are at most 50 rows and stop after 3 seconds.
- Sign-up, sign-in and password emails are limited by Supabase: Authentication > Rate Limits.

### The check against programs (Cloudflare Turnstile, free): off

Tried on GamHub Dev on 1 January 2027 and left off: it was slow, and a real sign-in failed. The steps below are only for another try, on GamHub Dev first.

Order matters: switched on in Supabase first, nobody could sign in.

1. At dash.cloudflare.com make a free account, open Turnstile, add a widget: names `gamhubjobs.com`, `www.gamhubjobs.com`, mode Managed.
   Vercel previews have other names, so once CAPTCHA is on, signing in with a password works on a preview only if its name is added too.
2. The public **site key** goes into `GHJ_TURNSTILE_KEY` in `js/auth.js`. Publish the website, and add Cloudflare Turnstile to section 6 of the privacy page.
3. Then, in Supabase > Authentication > Attack Protection, switch on CAPTCHA, choose Turnstile, and put the **secret key** there. It goes nowhere else.
4. Try signing in, signing up and "Forgot password?" at once. If something is wrong, switch CAPTCHA off in Supabase: everything works as before.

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
