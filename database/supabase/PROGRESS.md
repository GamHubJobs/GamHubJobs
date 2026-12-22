# GamHub Jobs platform: progress report

Last updated 22 December 2026. Branch `feature/platform-supabase-clean` (local only, not pushed).

**Has anything affected production (the live site, the live Supabase project, Vercel)? YES, once, with the owner's approval:** on 22 December 2026, after a fresh checked backup (`GamHubBackups\2026-12-22_1243`, 57 accounts), the owner ran `live-apply.ps1`, which added `07`, `08` and `09` to the live Supabase project. Every check said ok; accounts 57 before and after, profiles 57 before and after. Checked afterwards from a visitor's side: the 9 prices read, private tables show nothing, online payments are off, manual payments and WhatsApp are on, and gamhubjobs.com answers normally. The website itself has not been published, pushed or deployed.

1. ~~A fresh backup~~ Done 2026-12-22 12:43, 57 accounts.
2. ~~`live-apply.ps1` on the live project~~ Done 2026-12-22 by the owner, all checks ok.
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
