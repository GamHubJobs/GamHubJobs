# A separate development project

A **development project** is a second, empty Supabase project used only for trying things out. The live project
(`whrlhlssojgpbcwregmf`, the one gamhubjobs.com uses, with the real accounts) is never used for testing.

## The rules

- The development project holds **made-up people and data only**. Never copy `data.sql` from a backup into it. A
  practice restore with real data (PLATFORM.md, "Restoring") goes into a third, temporary project that is deleted afterwards.
- Its details live in one private file on this computer, `supabase/dev.env`, which git ignores, so it is never committed.
  The template is `supabase/dev.env.example`.
- Only its **publishable** (or "anon") key goes in that file: the key a web page is allowed to show. The build refuses a
  `secret` or `service_role` key, and refuses the live project.
- The live site does not change. `npm run build` (what Vercel runs) never reads `supabase/dev.env` and gives exactly the
  same files as before.

## The commands

| Command (in the repository folder) | What it does |
|---|---|
| `npm run build:dev` | Builds the site pointed at the development project, into `dist-dev/` (never deployed). Every page shows an orange "DEVELOPMENT – test data only" label and asks search engines not to index it |
| `npm run serve:dev` | Opens that build at http://localhost:5173, on this computer only. Ctrl+C stops it |

## Getting it ready (the owner's part, one step at a time in the chat)

1. Make the production backup first (PLATFORM.md, "Your own copy"). Its `schema.sql` is the exact structure of the live
   database, without anyone's data, so it is the right starting point for the development project.
2. Create the development project in Supabase (free; the Free Plan allows two active projects).
3. Copy its address and publishable key into `supabase/dev.env` (privately, never into the chat).
4. Give it the live structure, then the new files, with `dev-setup.ps1` (in this folder, with Docker Desktop running):
   ```
   powershell -ExecutionPolicy Bypass -File database\supabase\dev-setup.ps1
   ```
   It takes `schema.sql` from the newest backup (never `data.sql`), adds the two sign-up triggers, removes the extra
   rights a new project gives visitors so the copy is exactly as protected as the live site, checks that with
   `03_verify.sql`, then runs `07`, `08`, `09`, `10` and `03_verify.sql` again (on a project that already has them, it runs them again, which is safe and brings it up to date). It asks for the development project's
   Session pooler connection string and database password, refuses any connection string that is not that project, and
   asks you to type DEV before it changes anything. Each step is all or nothing. Running it again is safe.
   Tested on 22 December 2026 against the Supabase database image on this computer (with stand-in Storage tables): a
   fresh run, a second run, a line-by-line comparison of the copy's 32 permission lines with the live ones, and seven
   refusals (live project in `dev.env`, live or other project in the connection string, empty answer, no backup).
5. In its Authentication > URL Configuration, set the Site URL to `http://localhost:5173`, so sign-up emails lead to the
   development site.
6. Then `npm run build:dev` and `npm run serve:dev`, and try everything with made-up accounts before anything touches the
   live project.

Edge Functions and their secrets for the development project come later, only for testing online payments, and only with
ModemPay's **test** keys.

## Emails in GamHub Dev

With the secrets `BREVO_API_KEY`, `MAIL_FROM` and `MAIL_ONLY_TO` set in GamHub Dev, `database\supabase\email-setup.ps1` uploads the
email program and sets a timer that sends the waiting emails every 10 minutes. The same script with `-Live` does it on the live project
(without `MAIL_ONLY_TO`, after a fresh backup, and only when EMAILS LIVE is typed). Stop the timer: `select cron.unschedule('ghj-emails');`
