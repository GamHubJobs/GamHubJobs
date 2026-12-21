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
4. Give it the live structure, then the new files `07`, `08`, `09` and `03_verify.sql`. Step-by-step instructions follow
   at that point.
5. In its Authentication > URL Configuration, set the Site URL to `http://localhost:5173`, so sign-up emails lead to the
   development site.
6. Then `npm run build:dev` and `npm run serve:dev`, and try everything with made-up accounts before anything touches the
   live project.

Edge Functions and their secrets for the development project come later, only for testing online payments, and only with
ModemPay's **test** keys.
