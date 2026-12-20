# GamHub Jobs API

Node, Express and MongoDB. Routes, controllers and services are kept apart: see docs/ARCHITECTURE.md, and docs/API.md for every address (`npm run endpoints` prints them).

## Run it

Needs Node 24.2 or newer.

```
npm install
npm run dev     # temporary database, sample listings, three test accounts
npm test        # starts its own temporary MongoDB; the first run downloads it
```

For a real database, copy `.env.example` to `.env` and fill it in. To set up a staging server, see `docs/STAGING.md`. MongoDB must be a replica set
(every MongoDB Atlas cluster is), because posting, payments and account deletion use transactions.

```
npm run seed                              # copies the website's jobs and companies, keeping their ids
npm run make-admin -- person@example.com  # the only way to create an administrator. Also --reset-code and --remove
npm run check-setup -- you@example.com    # tries the database, email and scanner for real
npm run seed-made-up                      # made-up people and listings, never in production
npm run scan-cvs                          # scans CVs stored before a scanner was set up; --all scans every one again
npm start
```

The test database is MongoDB 7.0, because MongoDB 8 does not start on Windows 10. To use a copy you
already have, set `MONGOMS_SYSTEM_BINARY` to the full path of `mongod.exe`.

## How access works

- "Continue with Google" is off until its two keys are set. It checks state, PKCE and the confirmed email, and never skips an administrator's phone code.
- A new email address counts only after its owner opens the link while signed in. The old address is told, and other devices are signed out.
- Passwords are hashed with bcrypt (cost 12). Older scrypt hashes still work and are replaced at the next sign-in.
- Sign-in sets an httpOnly cookie holding a JWT (HS256, signed with `JWT_SECRET`, or a key made from `TWO_FACTOR_KEY`). The JWT names a session, of which only a hash is stored, so sessions can be ended at any time.
- Requests that change something need the header `X-GHJ-Client: web`, and the `Origin` must match `APP_URL`, or the Netlify site on requests Netlify has signed (docs/NETLIFY.md).
  Serve the API under the same domain as the web app (`/api`).
- Administrators also need a code from their phone, below.
- Administrators are signed out after 12 hours, everyone else after 30 days.
- Suspending someone also hides their listings. Restoring them brings the listings back.
- Nobody can send their own role, status, price or owner. Unknown fields are refused.

| Who | Can |
| --- | --- |
| Visitor | Read live jobs, companies and talent profiles (without contact details) |
| Candidate | Upload CVs, apply, follow and withdraw applications, keep one talent profile |
| Employer | Post and manage own jobs and companies, see applicants and their CVs for own jobs |
| Admin | Add and correct GamHub Jobs' own jobs, approve listings, suspend users, confirm payments, read reports and the audit log |

A live job keeps its text while an administrator reads the employer's changes (`/admin/job-changes`). Approving changes only the text.

Candidates and employers must confirm their email before posting or applying. Admins do not get access to CVs.

## Two-step verification

Administrators must use it; a password alone gives them nothing. Codes follow the TOTP standard (RFC 6238), so any authenticator app
works and nothing is paid for.

- **First time:** `make-admin` prints a setup code, valid for 24 hours. Without it, someone with a stolen password could set up their own phone first.
- **Recovery:** ten codes, shown once, each works once. Only hashes are stored. Using one sends an email.
- **Lost everything:** `npm run make-admin -- EMAIL --reset-code`. Only someone who can run commands on the server can do this.
- **Again for sensitive actions**, if the last code is older than 15 minutes: confirming a payment, suspending or approving someone, changing the
  password, deleting the account, new recovery codes, a new phone.
- The app's secret is encrypted with `TWO_FACTOR_KEY`. A code cannot be used twice. After 10 wrong codes in 15 minutes, or 50 in a day, the account must wait.

## Search engines and link previews

`src/lib/pages.js` writes the title, description, preview tags and job data (schema.org `JobPosting`) into the page before it is sent, makes
`/sitemap.xml` and `/robots.txt`, answers 404 for pages that do not exist, and forwards addresses of the earlier website.
Only open jobs are offered as job data. Staging stays hidden from search engines.

## Private documents and practice

| Path | Holds |
| --- | --- |
| `/api/documents/cv`, `/api/documents/career` | One CV draft and one career plan per person |
| `/api/documents/letters` | Up to 30 cover letters |
| `/api/practice`, `/api/practice/job/:slug`, `/api/practice/:id` | Up to 100 practice interviews, one in progress per job |

Only the owner can read them; employers and admins get "not found". Each save sends the version it was based on
(`rev`), so an older tab cannot overwrite newer work. Deleting an account deletes them.

## Payments

Prices live in `src/lib/plans.js`. A user creates an order, the team collects the money as it does today,
and an admin confirms it with the payment reference. Confirming unlocks the plan exactly once.
With ModemPay's keys set (docs/STAGING.md), people can also pay online. The return page and the signed webhook only make the
server ask ModemPay; its answer, with the right amount and currency, is the only proof. Money that does not fit an order is
flagged to the administrators.

## CV files

Only PDF and Word (.docx) files up to 5 MB, five per person. The name and the contents must agree. Word files with macros,
embedded objects or linked templates, and PDFs with visible scripts, programs or attachments, are refused. Files get a random
name in a private store and leave it only through a permission check.

**This is not virus scanning.** Set `CLAMAV_HOST` to scan every upload with ClamAV, which is free. If the scanner does not
answer, uploads are refused. Without it, employers are told a CV has not been checked. `npm test` uses a stand-in scanner;
`npm run test:scanner` uses a real one and needs it running. See `docs/STAGING.md` for memory and results.

## Rate limits

| What | Limit | Counted per |
| --- | --- | --- |
| Wrong passwords at sign-in | 10 in 15 minutes | Account and address |
| | 50 in 15 minutes | Address |
| | 100 an hour | Account |
| Sign-up, reset and confirmation forms | 30 in 15 minutes | Address |
| Emails to one inbox | 5 an hour | Inbox |
| Wrong two-step codes | 10 in 15 minutes, 50 a day | Person |
| Wrong passwords when changing a password or deleting an account | 10 in 15 minutes | Person |
| CV uploads / applications / payment orders | 20 / 30 / 20 an hour | Person |
| Admin payment decisions | 120 an hour | Person |
| Opening talent contact details | 60 an hour | Person |
| Everything | 1,500 in 5 minutes | Address, on each server |

All but the last are counted in MongoDB, so they hold across servers and restarts, at no extra cost. They work the same in development.

## Known limits

- Editing a live company or talent profile hides it until it is approved again.
