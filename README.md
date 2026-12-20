# GamHub Jobs: a job and talent platform for The Gambia (MERN)

GamHub Jobs connects job seekers and employers in The Gambia:
- Candidates search jobs, apply with a CV and follow their applications.
- Employers post jobs and manage applicants.
- Administrators review listings, handle reported content, manage users and see recruitment statistics.

| | Address |
| --- | --- |
| **Live app** (React, on Netlify) | _added once the Netlify site is created: see [docs/NETLIFY.md](docs/NETLIFY.md)_ |
| **Live API** (Express, on Render) | https://gamhub-jobs-staging.onrender.com/api (try [/api/jobs](https://gamhub-jobs-staging.onrender.com/api/jobs)) |
| **Test site** (the same app, served by the API server) | https://gamhub-jobs-staging.onrender.com |
| Database | MongoDB Atlas |

The free Render plan sleeps when unused, so the first request can take up to a minute.

## Repository layout

| Folder | What it is |
| --- | --- |
| [`frontend/`](frontend/) | The React web app (Vite, React Router, Tailwind CSS) |
| [`backend/`](backend/) | The API (Node.js, Express, Mongoose, MongoDB) |
| [`tests/`](tests/) | End-to-end tests in Chrome, and repository checks |
| [`docs/`](docs/) | [Architecture](docs/ARCHITECTURE.md), [API endpoints](docs/API.md), [data models](docs/MODELS.md), [Netlify](docs/NETLIFY.md), [staging](docs/STAGING.md), [development log](docs/DEVELOPMENT_LOG.md) |
| top folder | The older live website, gamhubjobs.com (plain HTML, CSS and JavaScript on Vercel). It is separate from this application. |

## Main features

- **Accounts and roles:** sign up, sign in and sign out, with three roles: candidate, employer and administrator.
  - Passwords are hashed with **bcrypt**. Sign-in uses a **JWT** in an httpOnly cookie.
  - Email is confirmed by a link, and passwords can be reset.
  - "Continue with Google" is optional.
  - Administrators use two-step verification.
- **Jobs:** search by keyword, company, location, category and type, with pages of results. Employers create, read, update, close and delete their own jobs, and every new job is reviewed by an administrator.
- **Companies and talent profiles:** employers manage company pages. Candidates publish a talent profile and choose who sees their contact details.
- **Applications:** candidates upload CVs (checked and stored privately), apply, follow their status and withdraw. Employers see the applicants for their own jobs and move them through reviewing, shortlisted, interview, offered, hired or rejected.
- **Dashboards:** for candidates, employers and administrators.
- **Admin dashboard:**
  - An overview of the whole site.
  - **Recruitment statistics:** jobs posted and approved, applications, hires, outcomes, hire rate, days to hire, top categories and employers, by month. These can be printed or saved as PDF, or downloaded as CSV.
  - **Reported content:** take a listing down or dismiss a report.
  - Review of listings and job changes, user management (suspend or restore), payments, policies and the activity log.
- **Reporting:** anyone signed in can report a job, company or talent profile as a scam, wrong, offensive or a duplicate, and change or withdraw their own report.
- **Payments:** paid plans with ModemPay. A plan starts only when ModemPay confirms the payment.
- **Tools for candidates:** CV Builder, cover letters, career guide and interview practice. They're saved to the account when signed in.

## Run it on your computer

Needs Node.js 24.2 or newer.

```
cd backend
npm install
npm run dev        # starts a temporary MongoDB with sample data and three test accounts
```

In a second terminal:

```
cd frontend
npm install
npm run dev        # open http://localhost:5180
```

Local test accounts (made up, local only): `candidate@example.test`, `employer@example.test` and `admin@example.test`, all with the password `test-password`.

## Tests

```
cd backend && npm test                                       # 140+ API tests with a temporary MongoDB
cd frontend && npm run build && cd ../tests && npm run test:app   # 58 tests in Chrome, desktop and phone sizes
```

## Assignment checklist

| Requirement | Where |
| --- | --- |
| JWT, bcrypt, three roles, protected routes, React guards | `backend/src/middleware.js`, `backend/src/lib/crypto.js`, `Require` in `frontend/src/ui.jsx`, `only(...)` in `frontend/src/main.jsx` |
| Full CRUD on at least three entities | Jobs, companies, talent profiles, applications, reports, cover letters ([API](docs/API.md)) |
| Controllers and services, no logic in routes | `backend/src/routes/`, `backend/src/controllers/`, `backend/src/services/` |
| React services for every endpoint | `frontend/src/services/` |
| Forms with validation, loading, alerts, pagination, search and filters | `Form`, `Load`, `Pager` in `frontend/src/ui.jsx`; job search in `frontend/src/pages/public.jsx` |
| Responsive design with Tailwind | `frontend/src/layout.js`, `frontend/src/tailwind.css`, `tw:` classes in the pages |
| Mongoose schemas with validation and relationships | `backend/src/models/index.js`, [docs/MODELS.md](docs/MODELS.md) |
| Admin dashboard with users, monitoring and statistics reports | `frontend/src/pages/admin.jsx`, `frontend/src/pages/statistics.jsx`, `backend/src/services/statistics.service.js` |
| Hosting: Netlify, Render, Atlas | `netlify.toml`, [docs/NETLIFY.md](docs/NETLIFY.md), [docs/STAGING.md](docs/STAGING.md) |
