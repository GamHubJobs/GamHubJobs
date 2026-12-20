# Architecture

GamHub Jobs is a MERN application: **M**ongoDB Atlas, **E**xpress, **R**eact and **N**ode.js.

| Part | Where | Technology |
| --- | --- | --- |
| Web app | `frontend/`, hosted on **Netlify** | React 19, React Router, Vite, Tailwind CSS |
| API | `backend/`, hosted on **Render** | Node.js 24, Express 5, Mongoose 9, Zod, JWT, bcrypt |
| Database | **MongoDB Atlas** | Collections for each model, GridFS for CV files |
| Email | **Brevo** (SMTP) | Confirming email, resetting passwords, application news |
| Online payment | **ModemPay** | Paid plans (off until its keys are set) |
| Sign-in with Google | **Google** OpenID Connect | Optional |

The older live website at gamhubjobs.com (plain HTML, CSS and JavaScript on Vercel, in the repository's top folder) is separate. This application does not change it.

## How a request travels

```mermaid
flowchart LR
    B[Browser] -->|pages and files| N[Netlify<br/>React build]
    B -->|/api requests| N
    N -->|"/api/* passed on, signed by Netlify"| R[Render<br/>Express API]
    R --> M[(MongoDB Atlas<br/>data and CV files)]
    R --> E[Brevo<br/>email]
    R --> P[ModemPay<br/>payments]
    R --> G[Google<br/>sign-in]
    P -.->|payment news, signed| R
```

The browser only ever talks to one address. Netlify serves the React pages and passes every `/api` request on to Render. This keeps the sign-in cookie first-party (the browser doesn't treat it as a third-party cookie) and avoids opening the API to other websites (CORS). Netlify signs each request it passes on, so the API knows it really came from our site.

The Render server can also serve the same React build itself. That is the test site at https://gamhub-jobs-staging.onrender.com.

## Inside the API

```mermaid
flowchart TB
    A[app.js<br/>security headers, body size limits,<br/>forged-request check, sign-in check] --> RT[routes/<br/>address → checks → controller]
    RT --> C[controllers/<br/>read and validate input, send answer]
    C --> S[services/<br/>rules and database work]
    S --> MO[models/<br/>Mongoose schemas]
    MO --> DB[(MongoDB Atlas)]
    S --> L[lib/<br/>email, files, plans, ModemPay, Google]
```

- **routes/** only list addresses. For example, `r.post('/', ...employer, listings.createJob)` says "employers with a confirmed email may post a job".
- **controllers/** turn the request into plain values (checked by Zod) and the result into JSON.
- **services/** hold the rules. For example, `jobs.service.js` uses one free listing or one paid post in the same transaction as creating the job, so a plan can never be overspent.
- **middleware.js** checks the JWT and session, the role, a confirmed email, and an administrator's two-step code.
- **Errors** are thrown as `ApiError` and turned into one JSON format by the error handler.

## Inside the web app

```mermaid
flowchart TB
    MA[main.jsx<br/>routes and page guards] --> PG[pages/<br/>public, candidate, employer, admin…]
    PG --> UI[ui.jsx<br/>forms, loading, alerts, pagination]
    PG --> SV[services/<br/>one file for each API area]
    SV --> H[services/http.js<br/>fetch, errors, admin code prompt]
    H -->|/api| API[(API)]
    PG --> LY[layout.js<br/>Tailwind responsive layouts]
```

- **Page guards.** `only('employer', <Employer />)` in `main.jsx` uses `Require` in `ui.jsx`. A visitor who isn't signed in goes to the sign-in page, and a person with another role sees a message instead of the page. The API checks the same rules again, so the guards are for convenience, not security.
- **Services.** Pages never call `fetch` themselves. `jobs.service.js`, `applications.service.js`, `admin.service.js` and the others hold every API call.
- **Forms** (`Form` in `ui.jsx`) check required fields, lengths and formats in the browser, then show the server's message under the right field if it refuses something.
- **Loading and alerts.** `Load` and `useLoad` show "Loading…", then the data, or the problem with a "Try again" button. Saving shows its own status.
- **Lists** have search, filters and pages (`Pager`).
- **Responsive design.** Tailwind CSS classes (prefix `tw:`) arrange grids and columns for phone, tablet and computer widths (`layout.js`). The colours and fonts come from the main website, in `styles.css`.

## Pages

| Address | Page | Who |
| --- | --- | --- |
| `/`, `/jobs`, `/job/:slug` | Home, job search, job details | Everyone |
| `/companies`, `/company/:slug` | Companies | Everyone |
| `/talent`, `/talent/:slug` | Talent profiles | Everyone (contact details only for allowed employers) |
| `/job-match`, `/saved-jobs` | Job match, saved jobs | Everyone |
| `/cv-builder`, `/cover-letter`, `/career-guide` | CV Builder, cover letters, career guide | Everyone (saved to the account when signed in) |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` | Accounts | Everyone |
| `/account` | Account, notifications, payments, reports | Signed in |
| `/candidate` | Candidate dashboard: CVs, applications, talent profile | Candidates |
| `/employer`, `/employer/post`, `/employer/jobs/:id` | Employer dashboard, post a job, applicants | Employers |
| `/admin` | Admin dashboard: overview, statistics, reported content, listings, job changes, payments, users, policies, activity log | Administrators |

## Security in brief

- Passwords are hashed with bcrypt. Sign-in uses a signed JWT in an httpOnly, Secure, SameSite cookie, backed by a session that can be ended.
- Every protected address checks the role and the owner on the server.
- Inputs are validated with Zod and again by the Mongoose schemas.
- Attempts are rate limited, with the counts kept in MongoDB.
- CV files are private: only their owner, and employers they were sent to, can open them. Employer access ends after a set time.
- Administrators use two-step verification, and their actions are written to an audit log.
- Payments become "paid" only after ModemPay confirms them, never because the browser says so.
