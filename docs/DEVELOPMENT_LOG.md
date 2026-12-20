# Development log

Branch: `feature/p0-and-mern`. Nothing here has been deployed, and no change has been made
to the live Supabase project.

## P0: security and honest behaviour (19 December 2026)

**Waiting for the owner:** the live database flaws stay open until
`database/supabase/01_containment.sql` is run. See `database/supabase/README.md`.

### Changed
- **Database:** tested SQL that stops users making themselves admin, forging download
  credits, changing other users' counters and approving their own jobs.
- **Submissions:** job, company and talent forms no longer claim success. They say the
  submission is only received once Send is pressed in WhatsApp, and offer a link back.
  The job insert into Supabase, which could never succeed, is gone.
- **Account deletion:** now an email request. It no longer says "Account deleted".
- **Sign-in:** typed details survive a failed login; "Remember me" off no longer signs people
  out on refresh; Enter works on the other buttons; sign-up and login analytics work again.
- **Password exposure:** a delayed auto-focus could move the cursor into the email box while
  someone typed, showing their password as plain text. Fixed.
- **Listings:** every job has an employer name; closed jobs leave the lists and sitemap but
  keep their links. One shared deadline rule. The build stops on a bad listing.
- **Third-party scripts:** the Supabase library is pinned to 2.120.1, and it and html2pdf are
  checked against a fixed hash. To upgrade, change the version and hash in both
  `index.html` and `build.mjs`.
- **Content:** unsupported statistics removed, sample profiles labelled, privacy policy and
  terms corrected. **The legal text still needs a qualified review.**
- **Accessibility:** form fields have names, plan cards and chips work by keyboard, and gold
  text is darker on the light theme.
- **Headers:** nosniff, frame, referrer and permissions headers, plus long caching for bundles.

### Known limits
- The free-listing limit is counted in the browser, so it can be bypassed. The new server
  enforces it properly.
- The old admin functions in `script.js` are unreachable and do not work. The new admin
  dashboard replaces them.
- `omar-ceesay` in `talent-board-data.js` is not labelled as a sample. Confirm whether this
  is a real person who agreed to be listed.
- There is no content security policy yet: the site uses many inline handlers.

### Tests
From `tests/`: `npm install`, then `npm run test:db` and `npm run test:e2e` (run
`npm run build` in the project root first; needs Chrome).
Older suites: `node legacy-runner.cjs tour-e2e.js desktop`, likewise `mobile`,
`timerbar-e2e.js` and `iam-e2e.js`.

## P1: API (`backend/`) (19 December 2026)
- Accounts, jobs, companies, talent profiles, applications, private CVs, notifications,
  payments and an audit log. Roles and ownership are checked on the server.
- Sign-in uses one revocable session in an httpOnly cookie, not the access and refresh tokens
  in the plan. It is simpler, and suspending someone takes effect at once.
- The seed script copies the current jobs and companies and keeps their ids.
- Limits are in `backend/README.md`: no virus scan on CVs, and rate limits count per server.

## P2: web app (`frontend/`) (19 December 2026)
- Public pages, sign-up and sign-in, and candidate, employer and admin dashboards with
  application tracking and reports. `/job/<id>` and `/company/<id>` links keep working.
- The CV builder, cover letters, career guide and interview practice followed (see below). Not ported: the tour.
- Admin approval applies only to the version the admin read.

## P2b: career tools in the web app (19 December 2026)
- **CV Builder, cover letters, Career Guide, interview practice**, at the website's own addresses. Work is saved to
  the account when signed in, otherwise on the device.
- **Cover letters** are built from one job's requirements and can be attached to an application.
- **Interview practice** makes its questions from the job and its employer. Four ways to answer, a shrinking timer bar,
  scored feedback, history and retry. Practice done before signing in can be moved to the account.
- The rules and content are copied from the website's files at build time (`frontend/site-code.js`).
- **Fixed on the website too:** a sample answer with one long unfilled [bracket] escaped the score limit; age limits
  such as "aged between 21 and 35" were treated as a skill; career matching found "IT" inside words like "Audit";
  small wording errors in summaries and letters.
- **Not ported:** the Career Hub's separate portfolio description helper.
- Supabase fix reviewed again. Remaining concerns are in `database/supabase/README.md`. **It has not been run.**

## P4: security and staging (19 December 2026)
Fixed in the new app (none of these were ever live):
- **High:** a job taken down by an administrator became public again, with unreviewed edits, when its owner closed it.
- **High:** a company edit saved at the moment of approval could go live unread.
- **High:** suspending an employer left their jobs open and collecting CVs.
- **Medium:** confirmation emails could flood an inbox; sign-up let strangers put text in our emails; password guesses could
  lock the owner out; old reset links survived a password change; loose Word file checks; a CV could outlive a deleted account.
- Short administrator sessions, stricter cookie, CV opens recorded, password-change emails.

Added: shared rate limits in MongoDB, ClamAV connection, settings checks for each environment, one-address hosting with
strict page rules, a secret check (`npm run test:repo`), and `docs/STAGING.md` and `docs/PRIVACY.md`.

On the website: the admin page no longer explains how to become an administrator.

Supabase: the guide is rewritten and the second file now covers two advisor warnings. **Not run. The live flaws remain.**

## P5: administrators, privacy and staging (19 December 2026)
- **Two-step verification** is required for administrators, with recovery codes and a fresh code for sensitive actions.
- **CV time limit** and **employer approval** are built and switched off. `docs/PRIVACY.md` explains both for the owner.
- **Talent profiles:** consent, "who can find you", short names, hidden from search engines.
- **ClamAV:** tested with the real program. Finding: uploads are refused for about 45 seconds while definitions reload.
- Candidates can now delete a CV after being hired. Before, only after a rejection or withdrawal.
- Staging: `check-setup`, made-up data, private request log, backups, costs. `docs/RELEASE.md` has the checklist and the way back.
- Supabase: the review query now has 14 checks, and the guide covers Edge Functions.
- **Later the same day:** the branch was merged and the corrected website went live. The owner ran the first Supabase file, and all checks
  passed. The admin and payment flaws are closed. The new app is still not deployed.

## 20 December 2026
- **Website:** the large PDF library loads on the first download instead of on every page. Released as `db7cb24`; way back: `4d60260`.
- **Staging:** running at gamhub-jobs-staging.onrender.com with one administrator. Email is sent from noreply@gamhubjobs.com;
  with the Gmail address as sender, messages did not arrive. `npm run check-staging` checks the running site from outside.
- **New app:** administrators add, correct, close and reopen GamHub Jobs' own jobs at `/admin/jobs/new`. They go live at once.
  An employer's own job still changes only through the employer and a review.
- **New app:** emails about new applications, application steps and reviews, with a switch under Account.
- **New app:** draft privacy and terms pages. **Not in force:** they say so, until a lawyer has reviewed them and the owner approves.
- **New app:** change email, switch account type before first use, saved jobs, job match, and reviewed changes to live jobs.
- **New app:** titles, previews and job data for search engines and WhatsApp, a sitemap, real "not found" answers, and old addresses.
- **New app:** Google sign-in. On at the test site; the owner signed in with a real Google account. Off anywhere without the two keys.
- **Tools:** encrypted backup with a tested restore, and `import-members` for the move. Neither was run on real data.
- **GitHub:** every push runs all tests (`.github/workflows/tests.yml`).
- Left out on purpose: visitor statistics (a privacy decision), job alerts, the guided tour.
- Fixed: a script error when leaving the CV or letter page at the wrong moment.

## 20 December 2026: the course requirements (MERN brief)
- Folders renamed to `frontend/` and `backend/`.
- Sign-in now uses a JWT (HS256) in the same httpOnly cookie, backed by the stored session, so signing out still works at once.
  Passwords use bcrypt; old scrypt hashes are replaced at the next sign-in.
- Backend split into routes (addresses and checks only), controllers and services. React calls the API only through
  `frontend/src/services/`.
- New: reporting listings, with an admin page to take them down or dismiss reports; deleting jobs and companies;
  recruitment statistics with print, PDF and CSV.
- Responsive layouts with Tailwind CSS (prefix `tw:`, no reset), so the site keeps its look.
- Mongoose schemas check lengths, formats and counts too. Every imported listing still passes.
- Netlify: live at https://gamhub-jobs.netlify.app. Netlify signs the requests it passes to the API; `check-staging` signs in
  through it. Its own page differences are in `docs/NETLIFY.md`.
- Docs for the report: `README.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/MODELS.md`, `docs/REPORT_NOTES.md`.

## P3: payments (partly done)
- Done: server-side prices, orders, confirmation by an admin, job post bundles.
- Built: online payment with ModemPay, from its official documentation. Off without keys. Tested with a pretend ModemPay,
  and the owner made a payment in ModemPay's test mode on staging on 20 December 2026, which worked.
- Blocked: social media packages
  (no prices or contents exist in the project).

## Fixed after P0
- Light theme used the dark theme's gold and dark native controls.

### Tests
`npm test` in `backend/`; `npm run test:app` in `tests/` after `npm run build` in `frontend/`.
