# Analytics on gamhubjobs.com

For developers of the website (Project A: the files in the root folder). Last updated 24 December 2026.

Google Analytics 4 (GA4), property tag `G-580JW974JZ`, is the only analytics program that records events. `js/ghj-analytics.js` is the
only file that talks to it. Vercel Web Analytics counts page views without cookies and receives addresses with no search words, campaign or talent name.

## Two sources, two purposes

| Question | Use |
|---|---|
| Where do visitors come from, what do they open, where do they stop? | GA4 |
| How many accounts, jobs, applications, dalasis? | The admin dashboard (the database) |
| What do employers ask for, which skills are available? | Admin > Research (the database and the adverts) |

GA4 never matches the database exactly: people who choose "No thanks" or block analytics are missing, and one person on two devices counts twice.

## Rules

1. Nothing is loaded or sent before the visitor presses **Allow**. The choice can be changed on the privacy page.
2. Never send a name, email address, phone number, message, file, CV text, password, token or account id.
   `clean()` replaces anything that looks like an email address or phone number with `(removed)`; do not rely on it, leave such fields out.
3. A click and a result are different events. `apply_click` is a click; `application_submitted` comes from the database's answer.
4. Money and publication come only from `claim_my_analytics()`, which hands each result out once, whatever is refreshed or opened elsewhere.
   A payment button never records a purchase.
5. No event for a feature that does not exist yet.
6. Only gamhubjobs.com reports. On other addresses events stay in `window.dataLayer`, where the tests read them.

## Names

Small letters and underscores, thing first, then what happened: `job_submitted`, `application_withdrawn`. Use Google's own name where one
exists (`sign_up`, `login`, `share`, `begin_checkout`, `add_payment_info`, `purchase`, `refund`). Do not rename an event: its history stays under the old name.
`started` = opened or attempted, `submitted` = saved for review, `published` = approved and visible.

### Adding an event

1. Add it with `GHJAnalytics.track('name', { … })`. For something the database does, add it to the `DONE` list in `js/ghj-analytics.js`, so that it is sent only on success.
2. Add it to the tables below, and a check to `tests/e2e/analytics.test.mjs`.
3. Ask the owner to register a new parameter as a custom dimension in GA4, or reports cannot show it.

## Events

"Job details" means `job_id, job_title, job_category, job_location, job_type, company, plan`.
"Order details" means `currency, value, amount_gmd, listing_type, plan, items`.

### Pages and visits

| Event | When | Details |
|---|---|---|
| `page_view` | Once per page, after its address and title are ready | `page_location, page_title, page_referrer`. Every talent profile is reported as `/talent/profile` |
| `outbound_click` | A link to another website | `link_domain` only |
| `contact_click` | A WhatsApp, email or phone link | `method` |
| `whatsapp_channel_join` | The channel link is pressed | |

### Accounts

| Event | When | Details |
|---|---|---|
| `sign_up_started` | The sign-up panel is opened | |
| `sign_up_submitted` | The email form is sent | `account_type` chosen |
| `email_verified` | The confirmation link was opened | |
| `sign_up` | First sign-in of a new account, by the server's own times | `method, account_type` (`job_seeker`, `employer`, `not_chosen`) |
| `login` | Each real sign-in, not a refresh | `method` |
| `auth_failed` | A sign-in step failed | `step, error_code` |
| `password_reset_requested`, `password_reset_completed`, `magic_link_requested` | As named | |
| `account_type_set` | Changed under Settings | `account_type` |

### Looking for work

| Event | When | Details |
|---|---|---|
| `job_search_used` | A search settles | `search_term, job_category, job_type, job_location, result_count` |
| `smart_search_used` | Smart Search gives results | `has_skills, has_location, result_count` |
| `job_view` | A job page opens | Job details |
| `bookmark_toggled` | Saved or removed | `job_id, action` |
| `share` | A job is shared | Job details, `method, content_type` |
| `apply_click` | An employer's own website or email address is opened. Whether the person applied there is unknown | Job details, `method` |
| `application_started` | The application form on GamHub Jobs opens | Job details, `signed_in` |
| `application_submitted` | Saved by the database | Job details, `cover_letter` |
| `application_withdrawn` | As named | |

### Companies and employers

| Event | When | Details |
|---|---|---|
| `company_searched` | A search settles | `search_term, industry, location, result_count` |
| `company_profile_opened`, `company_job_opened`, `company_website_clicked` | As named | `company`, `job_id` |
| `submission_started`, `form_step` | A posting form is opened, a step is reached | `form`; `step, step_name` |
| `job_submitted` | Saved for review | `job_category, job_location, plan, status, files` |
| `job_published` | Approved. Sent on the owner's next visit | `job_category, job_location, plan` |
| `job_updated`, `job_closed`, `job_deleted`, `job_credit_used` | As named | |
| `company_profile_created`, `company_profile_updated`, `company_published` | Saved, changed, approved | `industry`; `plan` when published |
| `applicants_viewed`, `application_status_set` | An employer opens or decides on applications | `status` |
| `submission_handoff` | WhatsApp or email was opened with the details. **Not a submission** | `form, channel, plan` |
| `feed_view`, `feed_impression`, `feed_scroll`, `feed_refresh`, `feed_category_selected` | Discover opened; items added to the list; 10, 25, 50 or 100 items reached; refreshed; tab chosen | `tab`, `items` |
| `discovery_job_view` / `_click` / `_save` / `_apply`, `discovery_company_view` / `_click` / `_follow`, `discovery_talent_view` / `_click` / `_interest`, `discovery_post_view` | A Discover card was half on the screen (view), opened, or used | `item_type, category, job_id, sponsored` |
| `discovery_video_impression`, `_embed_loaded`, `_play`, `_external_click` | The card was seen; TikTok's player loaded; TikTok reported that it plays; "Open on TikTok" | as above. Watch time is not measured |
| `discovery_post_like`, `_save`, `_share`, `_comment`, `_report`, `_submitted`, `discovery_not_interested` | As named | `category`; `reason`; `post_kind` |
| `tiktok_submission_started`, `_completed` | The sharing window opened; the database accepted the link | `category, status` |
| `tiktok_submission_approved`, `_rejected`, `contributor_reward_milestone_reached`, `contributor_credit_issued`, `contributor_badge_earned` | Decided on the server; told once, at the contributor's next visit (`claim_my_discover_analytics`) | `category`; `milestone`; `badge` |
| `contributor_dashboard_view`, `contributor_credit_redeemed` | As named; the second only after the database used the credit | `plan` |
| `file_uploaded`, `service_requested`, `content_reported` | As named | `file_kind`; `service`; `content_type, reason` |
| `dashboard_tab_opened`, `employer_tab_switch` | As named | `tab` |
| `action_failed` | The database refused an action | `action, error_code` |

### Talent

| Event | When | Details |
|---|---|---|
| `talent_search_used` | A search settles. People are searched by name, so the words are not sent | `typed_words` (yes or no), `category, availability, result_count` |
| `talent_profile_view` | A profile opens | `category, plan, sample`; never who |
| `talent_contact_click`, `talent_message_sent` | Contact is pressed; the message is saved | |
| `talent_profile_created`, `talent_profile_updated`, `talent_profile_published`, `talent_visibility_changed` | Saved, changed, approved, hidden or shown | `category`; `plan` when published; `visible` |

### Payments

| Event | When | Details |
|---|---|---|
| `begin_checkout` | An order exists and its payment window opens | Order details |
| `add_payment_info` | A way to pay is chosen | Order details, `payment_type` |
| `payment_not_confirmed` | The payer returned without a confirmed payment | `reason` |
| `order_cancelled` | As named | Order details |
| `purchase` | The database holds a confirmed payment | Order details, `transaction_id` (our order code), `payment_type` |
| `plan_activated`, `job_credits_added` | With the purchase | `listing_type, plan`; `credits` |
| `refund` | A refund is recorded | `transaction_id`, order details |

`purchase` is sent when the payer's browser is next on the site after confirmation. A payer who never returns, or refused analytics, is missing from GA4.
The admin dashboard is the only figure to use for income.

**Dalasi:** Google does not list GMD among the currencies it converts. `value` and `currency` are sent as they are, and `amount_gmd` holds the exact
number of dalasis. Read `amount_gmd` in reports, not Google's revenue columns.

### Free tools

`cv_builder_started`, `cv_generated` (`profession`), `cover_letter_started`, `ai_write_all`, `cv_download`, `cover_letter_download`, `bundle_download`,
`social_share_click` (`platform`), `share_unlock_started`, `share_progress`, `share_unlock_completed` (`unlock_type`), `career_guide_*`, `ch_*` (career hub),
`ip_*` (interview practice), `tour_started` (`guide`, `from`), `tour_completed` (`guide`),
`tour_skipped` and `tour_closed` (`guide`, `step`) for the guides. Interview answers are never sent, only the score.

### User properties

`account_type`: `job_seeker` or `employer`, set once a person signs in; empty for visitors without an account. `user_type`: a guess from behaviour, for visitors without an account.
Administrators' browsers are marked `traffic_type = internal`.

### Retired on 24 December 2026

| Old event | Why | Use now |
|---|---|---|
| `job_posted`, `company_listed`, `talent_profile_posted` | Counted opening WhatsApp as a finished posting | `job_submitted`, `company_profile_created`, `talent_profile_created` |
| `company_email_submit_opened` | Same action as WhatsApp, other name | `submission_handoff` |
| `companies_page_viewed`, `company_application_initiated` | Counted twice | `page_view`, `apply_click` |

Page views before this date are too high (the first page was counted twice) and were often filed under the previous page. Do not compare across it.

## Settings inside Google Analytics

Code cannot do these; the owner does.

- **Enhanced measurement:** off for "Page changes based on browser history events" (it would count pages twice), outbound clicks (it would send whole WhatsApp
  links, message included), site search and form interactions. Scrolls, video and file downloads may stay on.
- **Key events:** `sign_up`, `job_published`, `application_submitted`, `talent_profile_published`, `company_published`, `purchase`. No clicks.
- **Custom dimensions, event scope:** `account_type, listing_type, plan, job_category, job_location, job_type, form, step_name, method, payment_type, error_code, channel`.
  **User scope:** `account_type`. **Custom metric:** `amount_gmd`, standard unit.
- **Data filter:** Internal traffic. Test first, then Active; what it removes is gone for good.
- **Data retention:** 14 months.
- **Test:** open `https://www.gamhubjobs.com/?analytics_debug=1`, press Allow, and look at Admin > DebugView.

## Reports worth building (Explore)

| Report | Steps or columns |
|---|---|
| Registration funnel | `sign_up_started` > `sign_up_submitted` > `email_verified` > `sign_up`, split by `account_type` |
| Posting funnel | `submission_started` > `form_step` > `job_submitted` > `job_published`, split by `plan` |
| Application funnel | `job_view` > `application_started` > `application_submitted` |
| Payment funnel | `begin_checkout` > `add_payment_info` > `purchase`; total `amount_gmd` by `plan` |
| Campaigns | Session source, medium and campaign against the key events |
| Searches without results | `job_search_used` where `result_count` is 0, by `search_term` |

## Campaign links

`https://www.gamhubjobs.com/job-search?utm_source=tiktok&utm_medium=social&utm_campaign=jan2027_jobs`

Small letters only. `utm_source` = the place (`tiktok`, `facebook`, `instagram`, `whatsapp`, `newsletter`); `utm_medium` = the kind (`social`, `paid_social`, `email`);
`utm_campaign` = month and subject. Never use these on links inside the website. Coming back from ModemPay or Google sign-in does not start a new source.

## Labour-market research (Admin > Research)

`js/ghj-research.js` counts the adverts on the website; `admin_research()` in `database/supabase/13_analytics.sql` counts people, for administrators only.

- A group of fewer than 10 people is never shown, and totals are rounded down to a multiple of 5. The database enforces this.
- No names, contacts, files or single records are returned.
- **What it is:** adverts and people on GamHub Jobs. **What it is not:** a measure of employment, unemployment or pay in The Gambia. People choose to
  register and many jobs are never advertised here. Say so whenever a figure is quoted, with the dates and the number of adverts.
- For national figures use official sources, such as the Gambia Bureau of Statistics, and keep the two apart. Never scale platform figures up to the country.
- Qualifications, experience and skills in adverts are read from their text by simple rules, so they are approximate. Pay is shown only when at least 5 adverts state it.
- Age is not collected, so there is no youth report. Adding it needs a clear purpose, consent and a new privacy text first.

| Topic | Now | Missing |
|---|---|---|
| Job market by field, place, type and month | Yes | A longer history |
| Skills available and asked for | Yes, from 10 people | Skills as a separate field in the job form |
| Qualifications | Yes, approximate | A separate field in the job form |
| Regions | By town as typed | A fixed list of regions |
| Pay | Middle amount, when stated | Lowest and highest pay as numbers |
| Applications | By field and month, from 10 people | |
| Use of the website | GA4: devices, sources, tools | |
| Youth | No | Age, see above |
