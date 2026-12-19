# Staging setup

A private copy of the new app for testing, separate from the live website. Nothing here has been deployed.

**Simplest setup:** one Node service that serves both the web app and the API from one address, plus one MongoDB
database. One address matters: the sign-in cookie only works when the pages and the API share it.

The live website is separate. It is built by the root `npm run build`, uses Supabase, and needs nothing from here.

## 1. MongoDB Atlas
1. Create a project only for staging. Never reuse the production project later.
2. The free cluster is enough to start. Its storage is small, and uploaded CVs (up to 5 MB each) count towards it.
3. Create one database user with **readWrite** on `gamhub_staging` only, not an Atlas administrator.
4. Under Network Access, allow only your host's outgoing addresses. If your host has no fixed ones, allowing every address
   works, but then the password is the only protection, so make it long and random.
5. The address must end with the database name: `mongodb+srv://USER:PASSWORD@CLUSTER/gamhub_staging`.
6. The free cluster may not include backups. Check before storing anything you cannot lose.

## 2. Email
Any provider with SMTP works. Verify your domain with it, and add the SPF, DKIM and DMARC records it gives you, or messages
will land in spam. For staging, a test inbox service is safer than real delivery.

## 3. Build and settings
| | |
|---|---|
| Node | 24.2 or newer |
| Build | `npm ci && npm run build` in `client/`, then `npm ci --omit=dev` in `server/` |
| Start | `npm start` in `server/` |
| Health check | `/api/health` |

The web app build copies rules from the website's files in the project root, so the host needs the whole repository.
The web app has no settings or secrets of its own.

```
APP_ENV=staging
NODE_ENV=production
APP_URL=https://<your staging address>
CLIENT_DIR=../client/dist
MONGODB_URI=<secret>
SMTP_URL=<secret>
MAIL_FROM=GamHub Jobs <address on your domain>
TRUST_PROXY=1
CLAMAV_HOST=<scanner address>      or ACCEPT_UNSCANNED_CVS=true for made-up CVs only
```

The server refuses to start, and lists what to fix, if a setting is missing, unsafe, or points staging at another
environment's database. It never prints the settings themselves.

## 4. First start
1. `npm run seed` copies the public jobs and companies. It never overwrites.
2. Sign up in the app, confirm the email, then run `npm run make-admin -- you@your-domain`.
3. Check `TRUST_PROXY`: enter a wrong password 10 times from a phone on mobile data. A computer on another connection
   must still be able to sign in to the same account.
4. Try: sign up, reset a password, upload a CV, post and approve a job, apply, suspend and restore the employer,
   delete an account.

**Use made-up people and CVs only.** Staging tells search engines to stay away, but anyone with the address can open it.

## 5. Before real people use it
- A virus scanner. ClamAV is free but needs about 2 GB of memory. Run it next to the server, never open to the internet:
  it has no password. Then run `npm run scan-cvs` for files stored earlier.
- Database backups, and one practice restore.
- The decisions in `docs/PRIVACY.md`.
- A new database, new passwords and new email credentials for production. Never copy them from staging.

## Adding more servers
The important rate limits are counted in MongoDB, so they hold across servers and restarts. Only the general limit (1,500 requests
in 5 minutes per address) is counted separately by each server.
