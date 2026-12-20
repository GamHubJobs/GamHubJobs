# GamHub Jobs API

The API is an Express 5 server in `backend/`. Every address starts with `/api`.

- **Live API (Render):** https://gamhub-jobs-staging.onrender.com/api (for example [/api/jobs](https://gamhub-jobs-staging.onrender.com/api/jobs) or [/api/health](https://gamhub-jobs-staging.onrender.com/api/health))
- **Live app (Netlify):** https://gamhub-jobs.netlify.app. The Netlify site passes `/api` on to the same server. See [NETLIFY.md](NETLIFY.md).

## How the code is arranged

Each area of the API has three layers:

| Layer | Folder | What it does |
| --- | --- | --- |
| Route | `backend/src/routes/` | Maps a method and address to its checks (sign-in, role, confirmed email, rate limit) and a controller. No logic. |
| Controller | `backend/src/controllers/` | Reads the request, validates it with Zod (`lib/validate.js`), calls a service and sends the answer. |
| Service | `backend/src/services/` | The work itself: rules, database queries with Mongoose, transactions, emails and notifications. |

The React app calls the API only through its own service files in `frontend/src/services/`, one for each area (`jobs.service.js`, `applications.service.js`, `admin.service.js` and so on). They all use `frontend/src/services/http.js`.

## Rules every request follows

- **Signing in.** `POST /api/auth/sign-in` checks the password (bcrypt) and sets an httpOnly cookie holding a signed JWT (HS256). Each request checks the JWT and its session, so signing out, suspending an account or changing a role takes effect at once. Administrators also enter a code from an authenticator app before they count as signed in.
- **Roles.** There are three: `candidate`, `employer` and `admin`. The server checks the role on every protected address, whatever the browser shows.
- **Forged requests.** Requests that change something must send the header `X-GHJ-Client: web` and come from the app's own address.
- **Input.** Every body and query is checked against a Zod schema. Unknown fields are refused.
- **Lists.** Lists take `page` (from 1) and `limit` (1 to 50, 20 by default), plus `q` to search where it makes sense. They answer `{ items, total, page, pages }`.
- **Errors.** Errors come back as `{ "error": { "code": "…", "message": "…", "details": [ { "field": "…", "message": "…" } ] } }`, with a fitting status: 400 for invalid input, 401 when not signed in, 403 when not allowed, 404 when not found (also for someone else's private record), 409 for a conflict, and 429 for too many attempts.

## Every address

This table is generated from the route files by `npm run endpoints` in `backend/`, so it matches the code. "Rate limit" means a limit on attempts per address or per person. "Fresh two-step code" means an administrator entered a code in the last few minutes.

| Method | Address | Who may call it | Controller |
| --- | --- | --- | --- |
| GET | `/api/auth/two-factor` | administrators (or one setting up), signed in | `twoFactor.status` |
| POST | `/api/auth/two-factor/verify` | administrators (or one setting up), rate limit | `twoFactor.verify` |
| POST | `/api/auth/two-factor/setup` | administrators (or one setting up), rate limit, setup code or fresh code | `twoFactor.setup` |
| POST | `/api/auth/two-factor/enable` | administrators (or one setting up), rate limit | `twoFactor.enable` |
| POST | `/api/auth/two-factor/recovery-codes` | administrators (or one setting up), signed in, fresh two-step code | `twoFactor.recoveryCodes` |
| GET | `/api/auth/google` | only when Google keys are set, rate limit | `google.start` |
| GET | `/api/auth/google/callback` | only when Google keys are set, rate limit | `google.callback` |
| POST | `/api/auth/sign-up` | rate limit | `auth.signUp` |
| POST | `/api/auth/sign-in` | rate limit | `auth.signIn` |
| GET | `/api/auth/options` | anyone | `auth.options` |
| POST | `/api/auth/sign-out` | anyone | `auth.signOut` |
| GET | `/api/auth/me` | anyone | `auth.me` |
| POST | `/api/auth/verify-email` | rate limit | `auth.verifyEmail` |
| POST | `/api/auth/resend-verification` | signed in, rate limit | `auth.resendVerification` |
| POST | `/api/auth/forgot-password` | rate limit | `auth.forgotPassword` |
| POST | `/api/auth/reset-password` | rate limit | `auth.resetPassword` |
| PATCH | `/api/account` | signed in | `account.update` |
| POST | `/api/account/password` | signed in, fresh two-step code, rate limit | `account.changePassword` |
| POST | `/api/account/email` | signed in, fresh two-step code, rate limit | `account.changeEmail` |
| POST | `/api/account/role` | signed in | `account.switchRole` |
| POST | `/api/account/delete` | signed in, fresh two-step code, rate limit | `account.remove` |
| GET | `/api/account/notifications` | signed in | `account.notifications` |
| POST | `/api/account/notifications/read` | signed in | `account.markRead` |
| GET | `/api/jobs` | anyone | `listings.jobList` |
| GET | `/api/jobs/filters` | anyone | `listings.jobFilters` |
| GET | `/api/jobs/index` | anyone | `listings.jobIndex` |
| GET | `/api/jobs/mine` | role: employer or admin, email confirmed | `listings.myJobs` |
| POST | `/api/jobs` | role: employer or admin, email confirmed | `listings.createJob` |
| PUT | `/api/jobs/:id` | role: employer or admin, email confirmed | `listings.updateJob` |
| DELETE | `/api/jobs/:id/change` | role: employer or admin, email confirmed | `listings.cancelJobChange` |
| POST | `/api/jobs/:id/close` | role: employer or admin, email confirmed | `listings.closeJob` |
| DELETE | `/api/jobs/:id` | role: employer or admin, email confirmed | `listings.deleteJob` |
| GET | `/api/jobs/:slug` | anyone | `listings.jobBySlug` |
| GET | `/api/saved-jobs` | signed in | `savedJobs.list` |
| POST | `/api/saved-jobs` | signed in | `savedJobs.add` |
| DELETE | `/api/saved-jobs/:slug` | signed in | `savedJobs.remove` |
| GET | `/api/companies` | anyone | `listings.companyList` |
| GET | `/api/companies/mine` | role: employer or admin, email confirmed | `listings.myCompanies` |
| POST | `/api/companies` | role: employer or admin, email confirmed | `listings.createCompany` |
| PUT | `/api/companies/:id` | role: employer or admin, email confirmed | `listings.updateCompany` |
| DELETE | `/api/companies/:id` | role: employer or admin, email confirmed | `listings.deleteCompany` |
| GET | `/api/companies/:slug` | anyone | `listings.companyBySlug` |
| GET | `/api/talent` | anyone | `listings.talentList` |
| GET | `/api/talent/mine` | signed in | `listings.myTalent` |
| PUT | `/api/talent/mine` | role: candidate, email confirmed | `listings.saveTalent` |
| PATCH | `/api/talent/mine/visibility` | signed in | `listings.setTalentVisibility` |
| DELETE | `/api/talent/mine` | signed in | `listings.deleteTalent` |
| GET | `/api/talent/:slug` | rate limit (employers) | `listings.talentBySlug` |
| GET | `/api/cvs` | role: candidate | `applications.listCvs` |
| POST | `/api/cvs` | role: candidate, email confirmed, rate limit, room for another CV, file upload | `applications.uploadCv` |
| GET | `/api/cvs/:id` | signed in | `applications.downloadCv` |
| DELETE | `/api/cvs/:id` | role: candidate | `applications.removeCv` |
| POST | `/api/applications/jobs/:id` | role: candidate, email confirmed, rate limit | `applications.apply` |
| GET | `/api/applications/mine` | role: candidate | `applications.mine` |
| POST | `/api/applications/:id/withdraw` | role: candidate | `applications.withdraw` |
| GET | `/api/applications/received/:jobId` | role: employer or admin, email confirmed | `applications.received` |
| POST | `/api/applications/:id/status` | role: employer or admin, email confirmed | `applications.setStatus` |
| GET | `/api/documents/cv` | signed in | `documents.getDraft` |
| GET | `/api/documents/career` | signed in | `documents.getDraft` |
| PUT | `/api/documents/cv` | signed in | `documents.saveDraft` |
| PUT | `/api/documents/career` | signed in | `documents.saveDraft` |
| DELETE | `/api/documents/cv` | signed in | `documents.deleteDraft` |
| DELETE | `/api/documents/career` | signed in | `documents.deleteDraft` |
| GET | `/api/documents/letters` | signed in | `documents.letters` |
| POST | `/api/documents/letters` | signed in | `documents.createLetter` |
| GET | `/api/documents/letters/:id` | signed in | `documents.getLetter` |
| PUT | `/api/documents/letters/:id` | signed in | `documents.saveLetter` |
| DELETE | `/api/documents/letters/:id` | signed in | `documents.deleteLetter` |
| GET | `/api/practice` | signed in | `documents.practiceSummary` |
| GET | `/api/practice/job/:slug` | signed in | `documents.practiceForJob` |
| POST | `/api/practice/job/:slug` | signed in | `documents.startPractice` |
| DELETE | `/api/practice/job/:slug` | signed in | `documents.clearPractice` |
| GET | `/api/practice/:id` | signed in | `documents.getPractice` |
| PUT | `/api/practice/:id` | signed in | `documents.savePractice` |
| DELETE | `/api/practice/:id` | signed in | `documents.deletePractice` |
| GET | `/api/payments/plans` | anyone | `payments.plans` |
| GET | `/api/payments/mine` | signed in | `payments.mine` |
| POST | `/api/payments/orders` | role: employer or candidate, email confirmed, rate limit | `payments.createOrder` |
| POST | `/api/payments/orders/:id/checkout` | signed in, email confirmed, rate limit | `payments.checkout` |
| POST | `/api/payments/orders/:id/check` | signed in, rate limit | `payments.check` |
| GET | `/api/reports` | signed in | `reports.listMine` |
| POST | `/api/reports` | signed in, email confirmed, rate limit | `reports.create` |
| PUT | `/api/reports/:id` | signed in | `reports.update` |
| DELETE | `/api/reports/:id` | signed in | `reports.remove` |
| GET | `/api/admin/report` | role: admin | `admin.overview` |
| GET | `/api/admin/statistics` | role: admin | `admin.statistics` |
| GET | `/api/admin/reports` | role: admin | `reports.list` |
| POST | `/api/admin/reports/:id` | role: admin | `reports.decide` |
| GET | `/api/admin/listings/:type` | role: admin | `admin.listings` |
| POST | `/api/admin/listings/:type/:id/review` | role: admin | `admin.review` |
| GET | `/api/admin/job-changes` | role: admin | `admin.jobChanges` |
| POST | `/api/admin/job-changes/:id` | role: admin | `admin.decideJobChange` |
| GET | `/api/admin/company-names` | role: admin | `admin.companyNames` |
| GET | `/api/admin/jobs/:id` | role: admin | `admin.ourJob` |
| POST | `/api/admin/jobs` | role: admin | `admin.createOurJob` |
| PUT | `/api/admin/jobs/:id` | role: admin | `admin.updateOurJob` |
| POST | `/api/admin/jobs/:id/open` | role: admin | `admin.setOurJobOpen` |
| GET | `/api/admin/users` | role: admin | `admin.users` |
| POST | `/api/admin/users/:id/employer-approval` | role: admin, fresh two-step code | `admin.setEmployerApproval` |
| POST | `/api/admin/users/:id/status` | role: admin, fresh two-step code | `admin.setUserStatus` |
| GET | `/api/admin/policies` | role: admin | `admin.policies` |
| GET | `/api/admin/payments` | role: admin | `admin.payments` |
| POST | `/api/admin/payments/:id/confirm` | role: admin, fresh two-step code, rate limit | `admin.confirmPayment` |
| POST | `/api/admin/payments/:id/solved` | role: admin, rate limit | `admin.paymentSolved` |
| POST | `/api/admin/payments/:id/check` | role: admin, rate limit | `admin.checkPayment` |
| POST | `/api/admin/payments/:id/cancel` | role: admin, rate limit | `admin.cancelPayment` |
| GET | `/api/admin/audit` | role: admin | `admin.auditLog` |
| GET | `/api/health` | anyone | (app.js) |
| POST | `/api/payments/webhook` | ModemPay's signature | `payments.webhook` |

