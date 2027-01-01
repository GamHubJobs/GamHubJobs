# GamHub Jobs platform: progress report

Last updated 1 January 2027.

## Five corrections found while filming the tutorials (1 January 2027, branch fix/tutorial-flaws, not live)

- The colours and font chosen in the CV wizard are now on the CV and in the PDF ("Your colours and font", the fifth square). Pale colours are darkened until they can be read. CVs made earlier keep their look until the person goes through the wizard again or presses the fifth square. The four other designs are unchanged.
- From the career guide and the quiz to the job search: the choice goes into the address (`ghjSearchJobs` in `script.js`), so it is not lost on a slow connection.
- Quiz: "Sales Professional" opens Marketing & Communications and "Customer Support" opens Business Administration. The course app copies this list.
- Company form: room between "Save changes" and "Supporting documents". The Customise panel closes when the CV page is left.
- No database change. After it is live, videos 05 and 26 show an older look.

## Security and limits (1 January 2027, live, pull request 41)

- Whole site and database checked. No way found to read or change somebody else's data, to become an administrator, or to fake a payment.
- `21_abuse_limits.sql`: limits on everything a person can repeat, on private files and on notice emails. The full table is in `PLATFORM.md`, "Limits".
- `vercel.json`: the browser runs code from, and sends data to, only the places the site uses. A new outside service must be added there.
- `payments` and `tiktok-link` pass a 429 on. All four online functions were uploaded on 1 January 2027, after the SQL (57 accounts before and after).
- Checked live: every page on phone and computer sizes with the new browser headers, nothing blocked; the email function ran without a fault. Not seen live: a real 429, and the limit per network.
- Tested on this computer: 143 database, 22 repository and 224 browser tests, and 60 requests at one moment against a real PostgreSQL and PostgREST (40 accepted, 20 refused with 429).
- Cloudflare's check against programs at sign-up and sign-in stays off: the owner decided this on 1 January 2027, after a real sign-in on GamHub Dev failed with it. CAPTCHA must stay off in Supabase, or nobody can sign in with a password.

## Video on Premium talent profiles (31 December 2026, live, pull request 39)

- One TikTok link in the dashboard, shown on the profile ("Video" tab) and on Discover. How it works: `docs/DISCOVER.md`.
- `20_talent_video.sql` ran on GamHub Dev and on the live project on 31 December 2026 (57 accounts before and after).
- The first live run lost its connection after `07`. Until the next full run (about 20 minutes), the talent board and company list did not load and the database did not ask administrators for the code. `live-apply.ps1` now runs all files as one change (`apply-all.sh`): a lost connection leaves everything as it was. Tried on a made-up local database, with the connection cut half way.
- The owner saw TikTok's real player in the dashboard on the preview. Not seen live yet: a real video approved and shown on a profile.

## Sharing window and job matching (31 December 2026, live, pull request 38)

- Sharing window: the round green sign and the "Unlocked" step were empty; they now show the WhatsApp sign and a tick. The "more shares to unlock" words that lay over the button on computers are gone (the count is shown just above), and the small gold label can be read in the light theme.
- Job matching: "Missing" is now "Not mentioned in this job", without red, because it lists skills the person typed that the job does not name. The section "Skills to improve" had the same mistake and is now "Your skills these jobs do not mention".
- Scores and sharing rules did not change. Tutorial videos 05, 06 and 12 still show the old empty circle.

## Interview questions by profession (31 December 2026, live, pull request 37)

- 205 professional questions in 54 sets (`interview-bank-tech.js`, `-business.js`, `-field.js`), each with a strong sample answer, the reasons, a weak answer and four approaches. `interview-bank.js` explains the format, links job titles to sets (`IP_FIELDS`, first match counts) and picks seven per job: knowledge, practical tasks, work situations and one on judgement.
- An interview is now: introduction, employer or motivation, up to four questions from the listing, seven professional ones, closing. Never harder than the job's level. Quick keeps five questions: introduction, knowledge, task, situation and one from the listing.
- Scoring, timer, screens and saved sessions are unchanged. A sample ends with "[Your own example …]", so it is capped until it is made personal; other brackets in professional questions are code and do not count.
- Never reuse or rename a question's id: saved sessions refer to it. A new question needs all fields; `tests/repo/interview-bank.test.mjs` checks them, the scoring and the choice per job title.
- The build puts practice in its own file (`interview` in `build.mjs`), downloaded only when someone opens practice (about 230 KB compressed).
- The course app does not get these questions; `ipBuildPlan` works without the bank as before.
- Tests: `tests/e2e/interview.test.mjs`. No database step. The health questions have not been read by a health professional.

## Loading, errors and confirmations (30 December 2026, live, pull request 36)

- Every request to the database goes through the wrapper in `motion.js`: time limits (reading 30 s, saving 45 s, payment and email programs 60 s), a note "Still working" after 10 s, and one automatic repeat only for functions that only read. Anything that saves or pays is never repeated by itself.
- A save without an answer says "we cannot tell whether this was saved", never "saved" and never "not saved".
- Texts of the database are shown only when they were written for people (code `P0001` with a short code in `hint`). Everything else is said in our words by `dbError` in `js/ghj-platform.js` and `ghjFriendlyError` in `js/auth.js`.
- Use the shared pieces, not new ones: `GHJFeedback.skeleton`, `.problem`, `.busy`, `.leaving` in root files; `Loading`, `LoadingCards`, `Problem`, `Guard` in `ui/parts.tsx`. Waits carry `role="status" aria-label="Loading"`: the guides look for exactly that.
- An empty list may only be called empty when the list has arrived: `GHJPlatform.listState(kind)`.
- Uploads stop after 60 s without movement, not after a fixed time.
- Tests: `tests/e2e/loading-errors.test.mjs`. No database step.

## The mascot across the site (29 December 2026, live, pull request 34)

- Owner decision, 29 December 2026: every drawing shows the official GamHub Jobs mascot doing what that part of the site is for. This replaced the drawings of pull request 33. No photos.
- `scripts/mascot.mjs` is the character: face, hair, sweatshirt, movable arms, hands and legs, traced from the owner's picture. Do not change his face, hair, skin or clothes. `scripts/scenes.mjs` holds the 25 scenes. After a change run `node scripts/scenes.mjs`: it writes `assets/mascot/*.svg`.
- One look for light and dark: brown wall, navy cards, cream papers, gold marks. The files hold their own small movements, which end within five seconds and are off for people who ask for less movement.
- Used with a plain `<img>`, `ghjArt()` in `script.js` or `<Art>` in `ui/parts.tsx`; sizes in `css/visuals.css`.
- On purpose without drawings: the long forms for companies and profiles, the CV and letter editors, legal pages, admin tables. Computers only: sign-in, Career guide heading, dashboard figures.
- Tests: `tests/repo/visuals.test.mjs`, `tests/e2e/visuals.test.mjs`. No database step.
- Guides (`tour-system.js`): only the time after a page has loaded counts against a step, so a slow dashboard no longer loses one. The guide knows that something is loading by `role="status" aria-label="Loading"`: use exactly that on anything new that loads.

## Editing the full talent profile (28 December 2026, live, pull request 32)

- "Post my profile" starts from the owner's saved profile, with the changes that wait for review: work history, education, portfolio, availability, links and plan included (`tbPrepareForm` in `talent-board.js`). The dashboard's talent section has the button "Open my full profile". No database step.
- An unfinished draft comes first, with a button to start from the saved profile instead. A draft belongs to the account that wrote it; signing out empties the form.
- The plan that is running stays selected: nothing to pay. A plan that ended is not renewed for free.
- Saving no longer shortens a summary to 1,000 characters or the skills to 300, keeps an exact number of years, and stores "Less than 1 year" as 0 (it was lost before). A new photo that waits for review is kept by a save without a photo.
- Owner decision, 28 December 2026: changing an existing profile, or asking our team to change it, no longer needs the five WhatsApp shares. A new profile still does.


## Paid days and waiting job changes (28 December 2026, live, pull request 31)

- **Database part live since 28 December 2026:** `19_paid_days_and_changes.sql`, run by the owner on GamHub Dev and live after a backup (57 accounts before and after).
- A profile that was never approved now gets its full paid or earned days from the approval. Before, an end date set with "Set plan" before the payment stayed. This happened once on live on 28 December 2026; the owner corrected the date by hand (checked: 26 February 2027).
- `get_my_jobs` also gives the owner the changes that wait for review, so the edit window starts from them and a second change keeps the first. With the older database the window still warns instead.

## Updating a company or a job (28 December 2026, live, pull request 30)

- "Update your company" and "Change a posted job" open the owner's own dashboard section (`ghjUpdateMine` in `js/ghj-dashboards.js`, also used by "Update my profile"). Everyone else gets the request form.
- Company form: industry, location and size are lists taken from the posting form. A second save before approval keeps the first one, waiting pictures included.
- Jobs: `get_my_jobs` does not return the waiting change, so the edit window warns that saving replaces it. Solved by `19_paid_days_and_changes.sql`, above.
- The forms and the filter on the Companies page offer the same industries and places (before, 9 of 13 industries and every place differed). Guarded by `tests/repo/company-lists.test.mjs`. "IT & Tech" is the shared name, because Discover matches people, jobs and companies by shared words.
- No database step. The made-up companies in GamHub Dev keep old names until `dev-setup.ps1 -SampleListings` is run again.

## Updating a talent profile (28 December 2026, live, pull request 29)

- "Update my profile" on the Talent board opens the owner's own dashboard form (`ghjUpdateMyProfile` in `js/ghj-dashboards.js`). Visitors and people without a profile still get the request form, which links to the dashboard.
- The dashboard form offers the professions as a list, taken from the posting form (the same as the board's filter). A profession typed in earlier stays available.
- A second save before approval keeps the first one: the form starts from the changes that wait for review.
- The sign-in, administrators-only and two-step cards are marked as the main heading. No database change.

## Pre-launch audit (28 December 2026, live since 28 December 2026, pull request 28)

- **Security, live since 28 December 2026:** `18_admin_second_step.sql`. An administrator password without the authenticator code could still read private files (CVs) and change job rows through the database address. Now nothing without the code. Added to `live-apply.ps1`, `dev-setup.ps1`, `restore-test.sh` and the tests. Run by the owner on GamHub Dev and live on 28 December 2026 after a backup (57 accounts before and after), and confirmed on live by looking: the code is asked for, and signed-in people cannot change job rows directly.
- Job links from the database: only web and email links reach the page. A small Content-Security-Policy header (base, objects, frames).
- Every page has one main region and one main heading; "Skip to content" leads to it. The sign-in window keeps the keyboard inside and gives the focus back.
- Discover no longer jumps when its buttons arrive. Dead company logos and links corrected. Sample talent profiles: no outside links, Contact says it is a sample.
- Checked: Chrome, Firefox and Safari's engine, phone to computer, visitor, seeker, employer and administrator. Safari's Windows test version shows a 6-pixel scrollbar shift that iPhones do not have.
- Sample talent profiles are hidden at the owner's request: `talent-board-data.js` is no longer loaded (how to bring it back is written in `talent-board.js`). An empty board invites the first people. Most built-in jobs close by 12 January 2027: new ones are needed.

## Live since 28 December 2026 (pull request #27): TikTok preview, tidier pages and texts

Owner's three requests of 27 December 2026. No database or server program change.

- **TikTok preview:** the empty brown space came from an old phone rule in `css/ui.css` that made the player smaller than its box. Removed; box and player now have one shape (`--shape` in `css/discover.css`). A player that sends nothing for 20 seconds becomes a small message with "Open on TikTok". The owner confirmed it on an iPhone. A video that loads at once is no longer forgotten (found by the tests on GitHub).
- **Dashboards on phones:** one "Section" field instead of 11 or 14 cut-off tabs. Prices, payments and plans no longer slide sideways. The activity log and waiting changes are in words; codes are under "Details".
- **Research:** From and To side by side, buttons under them; what has nothing to show is named once. Same figures, same minimum group, same CSV.
- **Public pages:** job, company and talent cards use the whole width; a job's facts are a list and are not repeated as labels; Apply, Share and Save stay in one row, with Practice interview and Report below.
- **Forms:** what only Premium has takes one line until Premium is chosen; repeated headings are gone.
- **Texts:** one style of capitals for headings and labels, plain sentences. Plan names and job types are unchanged.
- **Clean-up:** about 120 style rules that nothing used were removed.
- **Tests:** new ones in `tests/e2e/mobile.test.mjs` and `discover.test.mjs`.

## Practice restore: done on a real backup, 27 December 2026

`restore-test.ps1` and `restore-test.sh` (27 December 2026). Tried with 120 made-up people (764 rows, 72 tables): all restored.
A changed file, a broken row, profiles without accounts and a missing folder are each refused.
The owner ran it on `2026-12-27_1823`: 68 tables, 514 rows, 57 accounts, 57 profiles, every check ok. No uploaded files existed then (`storage.objects` 0). Next one: end of March 2027.

## Uptime alert

Set up by the owner on 27 December 2026 with UptimeRobot (free plan): the home page is checked every 5 minutes for the words "GamHub Jobs", and an email is sent when they are missing. The test email arrived. It does not watch sign-in, payments or the database.

## Live: lists one page at a time

Live since 27 December 2026 (PR #24). Backup `2026-12-27_1823`, then `live-apply.ps1` with file 17, 57 accounts before and after; checked on the live site the same day. From the capacity report.

- **Before:** every visitor downloaded up to 500 jobs, 500 companies and 500 profiles. **Now:** 24 at a time; companies and talent only when their page (or Discover) is opened.
- **Database:** new file `17_paged_lists.sql` (read-only functions and four indexes). On GamHub Dev and live. GamHub Dev still holds the made-up listings (`dev-setup.ps1 -RemoveSampleListings` clears them).
- **Loader:** `load`, `browse`, `find`, `fetchJobs`, `extend` in `js/ghj-platform.js`. While a whole list fits in one page, the browser searches it itself, as before.
- **Smart Search and Discover** rank up to 100 fitting jobs fetched from the whole list, not every job.
- **Fixed after going live (PR #25, live 27 December 2026):** the job search said "18 jobs of 28" with no filter on; the second number wrongly counted jobs past their deadline.
- **Tests:** `tests/db/paged-lists.test.mjs`, `tests/e2e/paged-lists.test.mjs`.

## Live since 27 December 2026 (pull request #23): every page checked for overlaps, sizes and readability

Owner's request, 27 December 2026. Branch `feature/ui-audit`. No database or server program change.

- **Covered things:** side panels (saved jobs, CV options) lie above the top bar; the phone menu ends above the bottom bar; messages appear above the bottom bar and the WhatsApp button; a tall sign-in window scrolls.
- **Colours:** `--error`, `--success` and `--warning` have their own light-look values (`theme.css`). Use these names, not fixed colours, for words.
- **Fields:** give `.form-control` and `.ghj-auth-input` a `background-color`, never `background`: the short form removes the arrow of a drop-down.
- **Tests:** `layout.mjs` also finds buttons covered by something else and words under 11.5px; `mobile.test.mjs` also checks inner pages, side panels and every form step at 320, 768 and 1440 pixels.
- **Left as they are:** the small colour circles on the CV and letter pages (28px; the area to press is larger).

## Live since 27 December 2026 (pull request #22): TikTok videos show themselves

Owner's request, 27 December 2026. Branch `feature/tiktok-previews`. No database or server program change. Existing videos profit without being sent again.

- **Player** (`ui/tiktok.tsx`): opens by itself near the screen, shows the real picture, plays with sound after one press, one at a time, and stops when scrolled away.
- **Privacy Policy, section 6:** says that TikTok is contacted when a video comes near the screen, no longer only after a press.
- **Checked with the real player** under the website's address, in Chrome on this computer: loading, playing, stopping. A video that does not exist is reported by itself.
- **To watch:** TikTok's limit per website; see `docs/DISCOVER.md`.

## Live since 27 December 2026 (pull request #21): CV and cover letter pages, and every page on a phone

Owner's request, 26 December 2026. Branch `feature/documents-and-mobile`. No database or server program change.

- **CV and cover letter:** `js/ghj-documents.js` and `css/documents.css` divide the text into real A4 pages. The preview, the PDF and the printed copy are the same pages. Long letters continue on page 2 instead of being cut. The words in the PDF can be searched and copied.
- **Phones:** the shared causes are fixed in the last part of `css/ui.css`. The "Answer a few questions" helper is a window of its own (`js/ghj-guided.js`), so the window below cannot cut it.
- **`hidden` always hides:** a member was shown the "Admin dashboard" button on My Account. It opened nothing: the database refuses anyone who is not an administrator.
- **Tests:** `documents.test.mjs` reads real PDFs; `mobile.test.mjs` checks pages and windows at phone sizes with the rules in `layout.mjs`; `tests/repo/course-app.test.mjs` checks that everything the course app copies is still here.
- **Confirmed by the owner:** the documents on the practice site, and the preview on a real iPhone (27 December 2026). The cut-off could not be reproduced on this computer, also not in WebKit.

## Live since 26 December 2026 (pull request #20): Discover and the contributor rewards

Owner's request, 26 December 2026. Branch `feature/discover`. How it works: `docs/DISCOVER.md`.

- **Database:** new file `16_discover.sql`. Run by the owner on GamHub Dev and the live project on 26 December 2026 (backup `2026-12-26_1725`, 57 accounts before and after).
- **Server program:** new `tiktok-link` (opens short TikTok links), installed in both projects.
- **Checked:** sharing and approval by the owner in GamHub Dev. Sharing works on the live site (owner, 26 December 2026). Not tried yet there: a real credit; Discover events in Google Analytics.
- **Order:** database, server program, then the website.
- **Comments are off** until an administrator turns them on under Switches and prices.

## Live since 26 December 2026 (pull request #18): new guides in place of the old tour

Owner's request, 26 December 2026. Branch `feature/guided-tours`. No database change.

- **17 guides** for visitors, job seekers, employers and administrators, also inside both dashboards. They point at the real buttons and follow the person's own work.
- **Only on request:** the menu, the footer, the account page, "Show me how" on the forms, and one line on a dashboard until it is used or put away. Nothing opens by itself and nothing blocks the page.
- **Remembered** per account (this device, and `user_metadata.ghj_guides` for other devices). It decides what help is offered and nothing else.
- **Files:** `js/ghj-tour-start.js` (always loaded), `tour-system.js` and `tour-system.css`. When a button a guide points at is renamed or removed, `tests/e2e/guides.test.mjs` fails.
- **Removed:** the old tour, its scroll lock, its start screen and `tour-e2e.js`.
- **Follow-up, live since 26 December 2026** (pull request #19): on a slow first visit a guide now waits until the form is divided into its parts. One test read the top bar while it was still sliding back (it failed once on GitHub); corrected. GitHub now shows the name of a failed browser test.

## New logo: the briefcase G

Owner's request, 25 December 2026. Branch `feature/brand-identity`. Merged (PR #17) and checked live on 26 December 2026. Nothing in the database changes.

- One logo replaces the two old ones (the ✦ in the bar and the multicoloured map pin in `favicon.png`). Every version is drawn by `node scripts/brand.mjs` into `assets/brand/`; overview: `docs/brand-overview.png`.
- The email colours now match (GamHub white, Jobs gold). The owner updated the live email program (its checks passed) and reported pasting the four templates into live Supabase on 26 December 2026. No test email has been seen by Claude.
- The course app keeps its own logo and icon; its build is unchanged.

## On this computer only: payment before submission

Owner's decision, 25 December 2026. Branch `feature/pay-before-submission`.

- **Database:** new file `15_pay_before_submission.sql` (see PLATFORM.md). Run by the owner on GamHub Dev and the live project on 25 December 2026 (backup `2026-12-25_2130`), then the website was merged (PR #16) and published. Not tried yet: a real payment through this flow on the live site.
- **Paid plan:** the button says "Continue to payment"; the form is kept as "waiting for payment" and nothing is submitted. The confirmed payment sends it to review. The administrator is not told before, and approval is refused.
- **Changing one's mind:** a company or talent can go back to the form and choose Free, which submits it.
- **WhatsApp and Email buttons:** unchanged; the message still carries the details, and payment is arranged there.
- **Pages:** the titles of Post My Profile and the three Update pages were always hidden under the top bar; after sending, every form now shows its title. The cover letter preview could not be scrolled up to its buttons and heading on computers.
- **Tests:** three new database tests, two new browser tests.

## Live since 25 December 2026 (pull request #15): nothing free can be renewed for free

Owner's decision, 25 December 2026: when something free runs out, the only way to continue is a paid plan. Branch `feature/no-free-renewal`.

- **Database:** new file `14_no_free_renewal.sql` (see PLATFORM.md). Run on GamHub Dev and on the live project on 25 December 2026 (fresh backup first; 57 accounts before and after; online payments still on).
- **Closed:** an ended listing that was rejected, corrected and approved again got a new free period; a refunded plan left a free listing until the paid end date.
- **Texts:** plan cards, Terms, dashboard, reminders and messages say that the free listing is one time only.
- **Not changed:** CV and cover letter downloads stay free, unlocked by sharing (owner's decision, 25 December 2026).
- **Tests:** two new database tests.

## Live since 25 December 2026 (pull request #14): one "Answer a few questions to generate" helper

Branch `feature/guided-writing`. No database change. The course app in `frontend/` copies some functions from `script.js` when it is built: build and test it too after changing that file.

- One helper, `js/ghj-guided.js`, replaces eight separate copies. 15 sets of questions.
- On: Post a Job, Add Company, Post My Profile (summary, each project, each job), the three update pages, the CV builder, each cover letter paragraph, and in the dashboard: company, talent profile, edit job, social media request, application cover letter, message to a talent.
- Text already in a field is replaced only when the person chooses so. "Write it for me" on the cover letter now asks too.
- The text says only what was answered; the old helpers added claims such as "proven track record".
- Not on: reports of a listing, private notes, and interview practice (which has its own answer builder).
- Tests: `tests/e2e/guided.test.mjs`.

## Now: Google Analytics, the research report and the job field (live since 25 December 2026, pull request #13)

Guide with every event, the settings in Google Analytics and the limits: `docs/ANALYTICS.md`.

- **One place:** `js/ghj-analytics.js` replaces the code in the page head. Nothing goes to Google before "Allow"; the choice can be changed on the privacy page.
- **Corrected:** the first page was counted twice; pages were filed under the previous page; opening WhatsApp counted as a finished posting; talent names could reach Google.
- **New:** registrations by kind of account, applications, the posting steps, payments. A purchase is recorded once, only after the database holds the confirmed payment.
- **Sign-up asks** "Find work" or "Hire people".
- **Job form:** a required "Job Field" with the same names as the listings, also when an employer edits a job. No database change.
- **Admin > Research:** totals about adverts and people, CSV download, never a group of fewer than 10 people.
- **Database:** new file `13_analytics.sql`. Run on GamHub Dev and on the live project on 24 December 2026 (fresh backup first; 57 accounts before and after; online payments still on).
- **Fault repaired:** the address of a job kept in the database opened the job list instead of the job when opened directly.
- **Tests:** `tests/e2e/analytics.test.mjs` and `tests/db/analytics.test.mjs` are new. On 24 December: 9 repository, 63 database and 87 browser tests passed.
- **Checked on the live site, 25 December:** nothing goes to Google before "Allow"; after the owner switched off the browser-history setting, each page is counted once.
- **Seen in Google Analytics (DebugView, 25 December):** `page_view`, `job_search_used`, `job_view`. Sign-up, application and payment events have not been seen there yet.
- **Settings made by the owner in Google Analytics, 25 December:** key events, 10 custom dimensions, the `amount_gmd` metric, 14 months of retention. The internal traffic filter is active.

## Earlier: consistency review (live since 24 December 2026, pull request #12)

Owner's decision, 24 December 2026: a logo, company pictures, supporting documents, and a talent's photo and files on the posting forms are for **Premium only**.

- **Database:** new file `12_premium_media.sql` (see PLATFORM.md). Run on GamHub Dev and on the live project on 24 December 2026 (fresh backup first; 57 accounts before and after; online payments still on).
- **Plans say the same everywhere:** Free, Standard, Premium instead of internal codes; days and job posts on the plan cards follow the plans table; paid listings come first and carry their plan; unpaid orders are never called "PAID".
- **Dashboards:** a payment window with only the ways that are switched on, ended listings say so, notices open the page they are about, the administrator sets a plan with a form.
- **Addresses:** /account (linked in older emails, showed "page not found"), /add-company, /post-my-profile, /privacy and /terms open and can be refreshed. New emails link to the notice settings (needs the email program uploaded again).
- **Switch:** "Offer WhatsApp" now really hides the WhatsApp buttons.
- **Search engines:** no made-up posting dates; each page has its own canonical address; the main pages are in the sitemap; a proper sharing picture.
- **Texts:** privacy and terms describe the present services; "AI" is no longer claimed for rule-based tools; the guided tour uses the present button names and follows the form steps.
- **Removed:** the old employer and admin panels in `script.js`, replaced by the dashboards long ago and no longer reachable.
- **Tests:** `tests/e2e/consistency.test.mjs` is new; two new database tests.

## Earlier: new look (live since 24 December 2026, pull request #11)

No database, server function, permission, payment or email code changed; page addresses are the same.

- **How it is built.** The working site stays. New parts are small TypeScript modules in `ui/` (Preact, about 5 KB), downloaded only on the page that needs them;
  without them the plain page still works. `css/ui.css` is the design system and loads last. Fonts are served from the site itself.
- **Homepage, navigation, footer, phone tab bar:** new. Every figure comes from the open jobs.
- **Job search:** filters with live counts, sorting, a shareable address, a filter sheet on phones. "Latest" now follows the posting date; before, jobs sent through the website were listed last.
- **Forms (job, company, talent):** steps with Continue and Back; each step is checked, and a mistake opens the step it is in.
- **Dashboards:** side menu, "Next steps" for users, "Waiting for you" for administrators, real figures only.
- **Lighter:** career tools and the tour download only when opened; no stock photos from other sites.
- **Accessibility:** the axe checker (WCAG A and AA) finds nothing on 13 public pages and the dashboards, dark and light.
- **Tests:** `tests/e2e/ui.test.mjs` is new; the older browser tests now go through the form steps and still check the same results.

## Earlier: submitting directly on the website (live since 22–23 December 2026, pull request #5)

Live database: updated by the owner on 22 December 2026 with `live-apply.ps1` (07 to 10), after a fresh backup. Every check ok,
the same number of accounts and profiles before and after, online payments off. Checked afterwards as a signed-out visitor: private tables and
functions refuse, and gamhubjobs.com works as before. The website part was published by the owner with pull request #5 and checked as a signed-out visitor on computer and phone.

- `10_direct_submissions.sql`: logos and pictures uploaded on the website (public `public-media` bucket), job and company
  attachments, certificates and portfolio files (private bucket), references (JOB-, CO-, TP-), a paid job without a credit
  waits for payment and is released only by the confirmed payment, "request corrections" for the admin, supporting files
  on applications, and the same job sent twice within 30 minutes is kept once. File type and size are read from storage,
  never from the browser. Adds only, deletes no row, safe to run again.
- Website: "Submit directly on GamHub Jobs" first on Post a Job and Add your company, with WhatsApp and email kept below it;
  file pickers with previews, progress, remove and replace; errors beside the fields; what was typed is kept on any error.
  Dashboards: references, logos, attachments, corrections, "Pay now", supporting files; admin previews and "Request corrections".
- `dev-setup.ps1` and `live-apply.ps1` now run `10` after `09`. Tested on 22 December 2026 on this computer: the development
  script on an empty project and again on a set-up one; the live script twice on a database built like the live one today
  (07 to 09, made-up accounts): every check ok, no account or profile lost.
- Post My Profile: direct submission with photo, CV, certificates and work samples (reference TP-). The rule "share with 5 contacts"
  still applies. The Update company, job and profile pages: direct requests (reference REQ-), answered in the admin's Service requests.
- Fixed: "5–10 years" of experience was saved as 60 years.
- Two-step sign-in for administrators can be set up and tested without turning it on (PLATFORM.md).
- Prepared, not switched on: branded emails; ModemPay takes only live keys on the live site and only test keys in development.
- Approved companies and talent profiles now appear on the public Companies and Talent Board pages. Employers write to a person
  through the website; the person's email and phone stay private (at most 10 people a day, one message per person a day).
- Project B's test fix is merged into `main` with approval (0503a9b); all GitHub tests on `main` pass.
- Tests: repository 9/9, database 50/50, website in Chrome 45/45.
- Done by the owner on 23 December 2026: signed-in look at the live site; administrator two-step sign-in set up, required and tested (no spare authenticator yet).
- Emails: the program is installed in GamHub Dev and a real email reached the owner's inbox (23 December 2026). The 10-minute timer
  (`11_email_schedule.sql`, `email-setup.ps1`) runs in GamHub Dev: a job update request was emailed without starting anything by hand.
  Live since 23 December 2026 (switched on by the owner after backup 2026-12-23_0931): the timer runs every 10 minutes and answers
  without errors. The owner sent one marked test request on the live site; both emails (customer and administrator) reached the inbox.
- Password reset: links from the email never worked, because the website added `#reset` to the address. Fixed and confirmed by the owner in
  GamHub Dev with a real email through Brevo (23 December 2026). Published the same day; the owner confirmed
  a real reset on the live site, sent through Brevo.
- New passwords and two-step sign-in: Supabase wants a code first, so the reset window and the Account page now ask for it. Tested with a
  stand-in sign-in server, then by the owner with a real authenticator in GamHub Dev (23 December 2026). Live since
  PR #7, 23 December 2026.
- "Confirm your address" email with the GamHub Jobs design: confirmed by the owner in GamHub Dev (23 December 2026). The owner saved the design in the live project the same day; no live sign-up was
  tried with it yet.
- Magic link email with the GamHub Jobs design: works in GamHub Dev (owner, 23 December 2026) and saved in the live project; no live magic link tried yet.
- `payments-setup.ps1` (ModemPay test setup for GamHub Dev): run by the owner on 23 December 2026, without a webhook.
  First real ModemPay test payment (Standard Listing, D2,500): the site confirmed it and showed 5 job credits. An order left
  unpaid was refused and gave no credits. Automatic confirmation: the course app
  uses the account's only test webhook, so each payment now carries its own callback address instead. Confirmed with ModemPay in GamHub Dev on
  23 December 2026: its signed message arrived and the D5,000 order is paid. Installed in the live project the same day.
- First real payment on the live site (D10, 23 December 2026): paid at 23:33 UTC. ModemPay took over 10 seconds to answer, so the site did not confirm it at
  once; ModemPay's second message at 23:43 did, with 5 credits, by itself. Fixed and live since 24 December 2026 (PR #10): longer waits, a second question, the 10-minute
  timer checks unpaid orders, and a message that says not to pay twice.
- An unpaid order said "Pending review"; it now says "Waiting for payment". Live since PR #8.
- Supabase retires the `service_role` key in early 2027: the Edge Functions now prefer the new secret key. Installed in both
  projects; the live timer ran with the new programs at 01:10 UTC on 24 December 2026 without errors.
- Online payments are ON for the live site since 23 December 2026 (owner's decision). The leaked ModemPay key was revoked by the owner.
- Still to do: ModemPay's extra verification by 31 December 2026; a real refund has not been tried; the owner keeps Vercel's free plan for now,
  knowing its terms allow only personal or non-commercial use.

### Trial on GamHub Dev, 2026-12-22 (made-up accounts, real Supabase, real Chrome)

All passed: company with logo, picture and document; job sent directly (a double click makes one job); admin preview, corrections, approval;
job, company and talent profile on the public pages; premium job held until the admin confirms the payment (early approval, a forged
confirmation and a second confirmation are refused); talent profile with photo, CV and certificate; application with files, opened by the
employer, status seen by the applicant; update request; message to talent; strangers refused private files, admin functions, other people's
records and folders, and HTML uploads; phone layout; two-step sign-in with real codes, then removed and switched off. No request reached the live project.
In this trial the WhatsApp and email buttons were only checked to be present, except the premium payment link; their messages are covered by `tests/e2e`.
ModemPay was tested later, first in test mode and then with real money (23 December 2026). Real emails through Brevo were tested later, in GamHub Dev (23 December 2026).

## Earlier: the platform (branch `feature/platform-supabase-clean`, merged as pull request #4)

**Has anything affected production (the live site, the live Supabase project, Vercel)? YES, once, with the owner's approval:** on 22 December 2026, after a fresh checked backup (`GamHubBackups\2026-12-22_1243`, 57 accounts), the owner ran `live-apply.ps1`, which added `07`, `08` and `09` to the live Supabase project. Every check said ok; accounts 57 before and after, profiles 57 before and after. Checked afterwards from a visitor's side: the 9 prices read, private tables show nothing, online payments are off, manual payments and WhatsApp are on, and gamhubjobs.com answers normally. The website was then published with the owner's approval: the branch was pushed (GitHub tests: everything for the website passed; only Project B's "App in Chrome" failed, as it already did on ``main``), the owner checked the Vercel preview and merged pull request #4. gamhubjobs.com serves the tested build (``app.17a90a3e.min.js``); a signed-out visit on desktop and phone (home, job search, post a job with D2,500, dashboard, companies, talent board, career guide) showed no page errors and no failed database requests.

1. ~~A fresh backup~~ Done 2026-12-22 12:43, 57 accounts.
2. ~~`live-apply.ps1` on the live project~~ Done 2026-12-22 by the owner, all checks ok.
3. ~~Push the branch~~ Done 2026-12-22 with approval.
4. ~~Merge into `main`~~ Done 2026-12-22 by the owner (pull request #4); live and checked.
5. ~~The owner tries the signed-in parts~~ Done 2026-12-22: the dashboard works on computer and phone; the GamHub Jobs account shows the Admin dashboard link, a personal account does not (as intended).

## Needs your explicit approval or decision

- Resetting the database password, only if you do not know it (its effects are in PLATFORM.md).
- Whether to merge `506df2e` (a Project B change) at all; it is kept out of the clean branch.
- Vercel's Hobby plan is for non-commercial use only; the site takes payments. The owner decided on 23 December 2026 to stay on it for now.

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
