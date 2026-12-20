# Notes for the report and the presentation

These are facts to draw on. The report itself (overview, purpose, challenges in your own words) is yours to write.

## What to submit

| Item | Value |
| --- | --- |
| GitHub repository | the repository link (it has `frontend/` and `backend/`) |
| Live app URL | the Netlify address (see [NETLIFY.md](NETLIFY.md)) |
| Live API URL | https://gamhub-jobs-staging.onrender.com/api |
| PDF report | your report, using the sections below |

## Report sections and where the material is

| Section | Material |
| --- | --- |
| Project overview and purpose | [README](../README.md), first paragraph and "Main features" |
| System features | [README](../README.md) "Main features"; the pages table in [ARCHITECTURE.md](ARCHITECTURE.md) |
| Architecture diagram | the three diagrams in [ARCHITECTURE.md](ARCHITECTURE.md). GitHub draws them; take a screenshot of each |
| Database models | [MODELS.md](MODELS.md), with its relationship diagram |
| API endpoint summary | [API.md](API.md): 109 addresses, with who may call each one |
| Screenshots | see below |
| Challenges and solutions | see below |

## Screenshots

The tests save full-page screenshots of every main page in desktop and phone sizes, light and dark, in `tests/.artifacts/app/` (run `npm run test:app` in `tests/` to make them again). For the report, also take your own from the live app:

1. Home page and job search with filters (desktop and phone)
2. A job page, with "Apply" and "Report this listing"
3. Sign-up and sign-in forms, including a form showing a validation message
4. Candidate dashboard: CVs and applications with their status
5. Employer dashboard: jobs, applicants, changing an application's status
6. Admin dashboard: Overview, Statistics (with the charts), Reported content, Users
7. The statistics report printed or saved as PDF

## Challenges met while building it (facts to explain in your own words)

| Challenge | What was done |
| --- | --- |
| The older website stored its data in Supabase, and a security review found that a normal account could make itself an administrator. | The new app has its own API, where every rule (role, owner, price) is checked on the server and the browser can't change it. |
| Signing out had to work at once, but a JWT can't be taken back before it expires. | The JWT names a session stored (hashed) in MongoDB. Each request checks both, so signing out, suspending or changing a role takes effect at once. |
| Old passwords were hashed with scrypt; the assignment asks for bcrypt. | New passwords use bcrypt (cost 12). Old hashes still work once and are replaced with bcrypt at the next sign-in, so nobody had to reset their password. |
| Two people, or two tabs, could save the same CV or letter at once and overwrite each other's work. | Each saved document has a revision number. A save based on an older copy is refused with a clear message. |
| A plan could be paid for once and used twice, if two requests arrived at the same moment. | Posting a job and using a free listing or a paid post happen in one MongoDB transaction. Unique indexes make a second use impossible. |
| Online payment: the browser coming back from the payment page proves nothing. | A plan starts only when ModemPay itself confirms the payment, checked by the server and by ModemPay's signed messages (webhook). |
| CVs hold private information. | CVs are stored privately in GridFS, checked for type and size, and opened only by their owner and by employers they were sent to, for a limited time. |
| The tests' database (MongoDB 8) does not start on Windows 10. | The tests use MongoDB 7.0, which does. |
| Netlify and Render are two different addresses, and browsers block sign-in cookies across sites. | Netlify passes `/api` on to Render, so the browser sees one address. Netlify signs each request so the API can trust it. |
| Bootstrap's class names (`btn`, `card`, `row`) clash with the site's own, which would have changed every page. | Tailwind CSS was used instead, with a `tw:` prefix and without its reset, for the responsive layouts. |
| The free Render plan sleeps when unused. | The first request after a pause takes longer. This is expected on the free plan. |

## For the presentation

1. **Live demo:**
   1. As a visitor: search for a job and open it.
   2. As a candidate: upload a CV and apply.
   3. As an employer: see the application and move it to "shortlisted".
   4. As the candidate: the new status appears.
   5. As the administrator: approve a new job, open Statistics, and handle a reported listing.
2. **Code structure:** show a route file (`backend/src/routes/listings.js`), its controller (`backend/src/controllers/listings.controller.js`) and its service (`backend/src/services/jobs.service.js`). Then show the React service (`frontend/src/services/jobs.service.js`) and a page that uses it.
3. **Security:** bcrypt and JWT (`backend/src/lib/crypto.js`, `backend/src/middleware.js`), role checks on the server, and page guards in React.
4. **Challenges:** pick two or three from the table above.
