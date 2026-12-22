# GamHub Jobs platform: progress report

Last updated 22 December 2026. Branch `feature/platform-supabase-clean` (local only, not pushed).

**Has anything affected production (the live site, the live Supabase project, Vercel)? NO.** No SQL has been run on the
live project, nothing has been deployed or pushed, and no live setting has been changed.

## Completed and verified

| What | How it was verified |
|---|---|
| Database: tables, rules and functions for applications, CVs, dashboards, payments, credits, refunds, reports, notifications (`07`, `08`, `09`) | `npm run test:db` in `tests/`: 38 of 38 passed, on an in-memory copy of the live structure |
| Edge Functions: ModemPay checkout, signed webhook, daily emails | Inside the 38 database tests, with made-up ModemPay and Brevo answers (no real calls) |
| `/dashboard` (job seekers, employers) and `/admin`, with the WhatsApp fallbacks kept | `npm run test:e2e`: 32 of 32 passed in real Chrome, all outside requests blocked |
| Database prices on the plan cards, database jobs in the sitemap (switch `GHJ_SITEMAP_FROM_DB=1`) | `npm run test:repo` |
| Backup script `backup.ps1` and record query `backup_record.sql` | 10 of 10 script checks with made-up data; the real CLI's rehearsal mode; the query on a made-up database |
| Development build (`npm run build:dev`, `npm run serve:dev`) that refuses the live project and secret keys | `npm run test:repo`: 9 of 9 passed (5 of them for this) |
| Two builds at once no longer collide (temporary files now private to each build) | Found by the tests above; the production build still gives byte-identical files |
| A clean branch: the platform work without the unapproved Project B commit `506df2e` | `git diff main -- frontend backend tests/app` is empty |
| `dev-setup.ps1`: copies the live structure (never data) into the development project, with the live protections, then 07, 08, 09 | On a local Supabase database (stand-in Storage tables): fresh run and second run pass every check; the copy's 32 permission lines match the live ones; 7 of 7 refusal tests (live project, other projects, empty answer, no backup) |
| Found and fixed: Supabase's documented restore leaves a copy less protected than the live site, because a new project gives visitors full rights on new tables | The script removes them and re-applies the live rights; PLATFORM.md's restore steps now say to run 01, 02, 05 and 03_verify |
| Trial on GamHub Dev (Supabase's real servers), made-up job seeker and employer | 22 of 22 checks: sign-up creates the profile; nobody can make themselves admin; a job waits for review and is hidden until then; CV upload to the private folder works, other folders, other file types and outside readers are refused; the server sets the price (D900); nobody can mark a payment paid, confirm it, or see someone else's |
| Admin side on GamHub Dev, with a made-up admin | 14 of 14 checks: the admin overview and review list; a rejection needs a note; approving makes the job public; the job seeker applies with the CV; the employer sees the applicant (name, email, CV) and opens the CV; the status change reaches the job seeker with a notice; a manual payment is confirmed once only; the receipt opens for its owner only. `/admin` in Chrome loads with no errors |
| Checked by reading the live site's current code (`main`): it keeps working once 07, 08 and 09 run on the live project | Its database calls are the profile role, `get_all_jobs_admin` and the old connection check; only the last is affected, and it only feeds an old approve button that the 19 December fixes already turned off |
| The practice site in real Chrome, signed in as those people | Each dashboard tab shows their CV, saved job, payment order, job and company; no page errors, no failed requests, no request to the live project |
| Found and fixed: the old connection check asked the jobs table for all columns, which 07 refuses to visitors | It now asks for `id` only (`script.js`); all 79 tests pass |
| `live-apply.ps1` for the live update (owner's choice A, 22 December 2026: go live with manual payments, online payments off) | On a local Supabase database built like the live one with made-up accounts: two runs, all checks ok, no account or profile lost; 7 of 7 refusals (no backup, old backup, development project, other project, empty answer, internet address in test mode, a database without the 19 December protections, which stayed unchanged). The live data fits the new rules: 56 profiles gain optional columns with defaults; there are no payment or job rows |
| Project B (`frontend/`, `backend/`, `tests/app/`) untouched | Same check, after every change |

## Implemented but not yet tested for real

- ~~The backup on your real project~~ Done 2026-12-22 by the owner: folder GamHubBackups\2026-12-22_0930, 56 accounts (matches the dashboard's 56), 57 sign-in identities, 56 profiles; every file matches its checksum. It also captured the live sign-up function `handle_new_user` and its trigger, which were not in the repository. A second copy is in the owner's private Google Drive (2026-12-22).
- A restore (needs a separate project).
- Online payments (ModemPay) and emails (Brevo): the Edge Functions are not deployed to GamHub Dev yet; they need ModemPay **test** keys, a Brevo key, and your approval to deploy to GamHub Dev. Manual payments are tried and work.
- Edge Functions on Supabase's servers, real ModemPay test payments and Brevo emails (need the development project,
  ModemPay test keys and a Brevo key).

## Waiting for your action (one at a time, in the chat)

1. ~~Install Docker Desktop~~ Done 2026-12-22: Docker Desktop 29.10.2 runs (checked with its test container).
2. ~~Make the backup and check it~~ Done 2026-12-22, with a second copy in the owner's private Google Drive.
3. ~~Create the development project and fill in `supabase/dev.env`~~ Done 2026-12-22: GamHub Dev (`coswzskwgpuppkeoqseb`), West EU; `npm run build:dev` points only at it (checked: no live address and no secret key in the build).
4. ~~Run `dev-setup.ps1`~~ Done 2026-12-22 by the owner: every check ok, 21 tables. Checked from a visitor's side: the 9 prices read correctly, profiles show nothing, payments and job inserts are refused.
5. ~~Set GamHub Dev's sign-in settings~~ Done 2026-12-22 (Site URL, redirect URL, email confirmation off in Dev only).
6. ~~Make the made-up trial admin an admin in GamHub Dev~~ Done 2026-12-22; the admin side is tried (above).

## Going live (choice A), one approval at a time

1. A fresh backup (`backup.ps1`), only reads.
2. `live-apply.ps1` on the live project (needs your approval).
3. Push the branch to GitHub: the automatic tests run there, and Vercel may make a preview address (needs your approval).
4. Merge into `main`: Vercel publishes gamhubjobs.com (needs your approval).

## Needs your explicit approval or decision

- Running `07`, `08`, `09` and `03_verify.sql` on the **live** project (only after the backup and a full trial in
  development).
- Pushing the branch, merging it, and deploying to Vercel.
- Replacing the ModemPay keys that were shared in chat, setting Edge Function secrets, turning on online payments.
- Resetting the database password, only if you do not know it (its effects are in PLATFORM.md).
- Whether to merge `506df2e` (a Project B change) at all; it is kept out of the clean branch.
- Vercel's Hobby plan is for non-commercial use only; the site takes payments. Pro plan or another host is your decision.

## Known limits

- Uploaded files are checked by type and size, not scanned for viruses.
- Refunds are recorded in the dashboard but paid back by hand in ModemPay.
- Receipts print or save as PDF from the browser.
- The database export is not a full project backup (PLATFORM.md, "Your own copy").

## Files changed on this branch (compared with `main`)

`database/supabase/`: `07_platform.sql`, `08_platform_functions.sql`, `09_storage.sql`, `01_containment.sql`,
`03_verify.sql`, `PLATFORM.md`, `DEVELOPMENT.md`, `PROGRESS.md`, `README.md`, `backup.ps1`, `backup_record.sql`, `dev-setup.ps1`.
`supabase/functions/` (three functions and shared code), `supabase/dev.env.example`.
`js/ghj-platform.js`, `js/ghj-dashboards.js`, `css/platform.css`, `index.html`, `script.js`, `build.mjs`, `package.json`,
`.gitignore`, `scripts/serve-dev.mjs`. Tests: `tests/db/`, `tests/e2e/`, `tests/repo/`.
