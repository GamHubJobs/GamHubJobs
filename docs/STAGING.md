# Staging setup

A private copy of the new app for testing, separate from the live website. Nothing here has been deployed.

**Simplest setup:** one Node service that serves both the web app and the API from one address, plus one MongoDB
database. One address matters: the sign-in cookie only works when the pages and the API share it.

The live website is separate. It is built by the root `npm run build`, uses Supabase, and needs nothing from here.

## 1. MongoDB Atlas
1. Create a project only for staging. Never reuse the production project later.
2. The free cluster (M0) is enough to start: 512 MB, 100 operations a second. CVs up to 5 MB each are stored there too, so it
   holds at most about 100 large ones.
3. Create one database user with **readWrite** on `gamhub_staging` only, not an Atlas administrator.
4. Under Network Access, allow only your host's outgoing addresses. If your host has no fixed ones, allowing every address
   works, but then the password is the only protection, so make it long and random.
5. The address must end with the database name: `mongodb+srv://USER:PASSWORD@CLUSTER/gamhub_staging`.
6. The free cluster has no dependable backups. The next size, Flex, has 5 GB and a daily backup, for US$8 to 30 a month
   (MongoDB's price page, September 2026). Use it, or better, for production.

## 2. Email
Any provider with SMTP works. Verify your domain with it, and add the SPF, DKIM and DMARC records it gives you, or messages
will land in spam. For staging, a test inbox service is safer than real delivery.

## 3. Build and settings
| | |
|---|---|
| Node | 24.2 or newer |
| Build | `npm ci && npm run build` in `frontend/`, then `npm ci --omit=dev` in `backend/` |
| Start | `npm start` in `backend/` |
| Health check | `/api/health` |

The web app build copies rules from the website's files in the project root, so the host needs the whole repository.
The web app has no settings or secrets of its own.

```
APP_ENV=staging
NODE_ENV=production
APP_URL=https://<your staging address>
CLIENT_DIR=../frontend/dist
MONGODB_URI=<secret>
SMTP_URL=<secret>
MAIL_FROM=GamHub Jobs <address on your domain>
TRUST_PROXY=1
TWO_FACTOR_KEY=<secret>            see backend/.env.example for how to make one
CV_ACCESS_MONTHS=                  owner decisions: leave empty until docs/PRIVACY.md is decided
TALENT_CONTACT_POLICY=confirmed-email
JWT_SECRET=<secret>                optional: signs sign-in tokens. Without it a key is made from TWO_FACTOR_KEY
NETLIFY_PROXY_SECRET=<secret>      only with the web app on Netlify: the same value as there (docs/NETLIFY.md)
CLAMAV_HOST=<scanner address>      or ACCEPT_UNSCANNED_CVS=true for made-up CVs only
```

The server refuses to start, and lists what to fix, if a setting is missing, unsafe, or points staging at another
environment's database. It never prints the settings themselves.

Then run `npm run check-setup -- you@your-domain`. It tries the database, the email account and the scanner for real, and
sends you one message.

### Address, cookie and other sites
- Use a separate address such as `staging.your-domain`, with https. The host usually makes the certificate.
- Set `APP_URL` to exactly that address. Requests that change something are accepted only from it.
- The cookie is `__Host-ghj_sid`: https only, hidden from scripts, and never sent to another subdomain. So staging and production
  cannot share a sign-in.
- CORS is off on purpose. Other sites cannot read the API from a browser, and the web app does not need it.

### Render and Brevo, as set up on 20 December 2026
- Build: `cd frontend && npm ci --include=dev && npm run build && cd ../backend && npm ci --omit=dev`. Start: `cd backend && npm start`.
  `--include=dev` matters: with `NODE_ENV=production` the build tool is otherwise left out.
- Add the service's **Outbound** addresses to Atlas Network Access. Without them the app cannot start.
- Render's free plan blocks email ports 25, 465 and 587. Brevo also accepts 2525, so `SMTP_URL` uses that one.
- `TRUST_PROXY=3` on Render: Cloudflare and Render's own proxies stand in front of the app. With 1 the app saw only Render's
  proxies, so all visitors shared one count. Render does not document the number: run `check-staging` after changes there.
- A free service sleeps after 15 minutes without visitors.
- The folders were called `client/` and `server/` until 20 December 2026. Render's build and start commands, and
  `CLIENT_DIR=../frontend/dist`, must use the new names before that change reaches `main`, or the next deploy fails.

### "Continue with Google" (optional, free)
1. Open console.cloud.google.com with the GamHub Jobs Google account and make a project.
2. **Google Auth Platform**: app name GamHub Jobs, audience **External**, and only the scopes `openid`, `email` and `profile`. Then **Publish app**,
   or only listed test users can sign in.
3. **Clients > Create client > Web application**. Authorised redirect URI: `<APP_URL>/api/auth/google/callback`, exactly.
4. Put the two values in the host's settings as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The button appears after a restart.

Make separate clients for staging and production. Administrators still need the code from their phone.
The automated tests use a pretend Google; a real sign-in worked on staging on 20 December 2026. Try it once by hand after each setup.
If the app says "Google could not sign you in", search the host's log for `[google]`. `Google answered 401` means the secret was copied wrongly.

### Online payment with ModemPay (optional)
1. In the ModemPay dashboard, switch on **Test mode**.
2. **Developers > API Keys**: make a restricted key with the preset **Accept payments**. It starts with `sk_test_`.
3. **Developers > Webhooks**: enter `<APP_URL>/api/payments/webhook` and copy the signing secret. It starts with `wh`.
   Saving the address again makes a new secret.
4. Put them in the host's settings as `MODEMPAY_SECRET_KEY` and `MODEMPAY_WEBHOOK_SECRET`. The button appears after a restart.

The server does not start with a live key outside production, or with a test key in production. Never put a key in a chat or a file in this project.
The automated tests use a pretend ModemPay built from its documentation. The owner made a test-mode payment on staging on 20 December 2026, and it worked. No real money has been taken yet.
Before production: one test payment here, a cancelled one, and ModemPay's business check. Then one small real payment.
If something fails, search the host's log for `[modempay]`. Fees (from modempay.com, December 2026): 1.25% for mobile money, 7.5% for cards.
Refunds are made in the ModemPay dashboard within 48 hours. Payments that do not fit an order are under **Admin > Payments > Needs attention**.

## 4. First start
1. `npm run seed-made-up` adds made-up people, jobs and profiles, and prints their password. It refuses to run in production.
   (`npm run seed` copies the website's real public listings instead. Keep that for production.)
2. Sign up in the app, confirm the email, then run `npm run make-admin -- you@your-domain`. It prints a setup code. Sign in, enter it,
   scan the QR code with an authenticator app, and keep the recovery codes off your phone. Make a second administrator too.
3. Check `TRUST_PROXY`: enter a wrong password 10 times from a phone on mobile data. A computer on another connection
   must still be able to sign in to the same account.
4. From your own computer: `npm run check-staging -- https://your-staging-address` in `backend/`.
5. Try with made-up people: sign up, reset a password, upload a CV, post and approve a job, apply, suspend and restore the employer,
   delete an account.

**Use made-up people and CVs only.** Staging tells search engines to stay away, but anyone with the address can open it.

## 5. Virus scanner
ClamAV is free. Tested here with the real ClamAV 1.5.5 on Windows and that day's definitions (3.6 million):

| | Measured |
|---|---|
| Start | about 14 seconds |
| Memory in use | about 960 MB, highest 975 MB, with `ConcurrentDatabaseReload no` |
| A normal CV | a few milliseconds |
| While definitions reload (about once a day) | no answer for about 45 seconds. CV uploads are refused and people are asked to try again |

- Set `ConcurrentDatabaseReload no` and give the scanner its own **2 GB**. Without that setting ClamAV keeps scanning during a reload, but
  its own documentation asks for 3 to 4 GB. Memory on Linux may differ a little, so watch the first days.
- Set `StreamMaxLength` to 10M or more, so a 5 MB CV fits.
- Keep `freshclam` running for new definitions. The admin page **Policies** shows the date of the ones in use.
- ClamAV has no password. Listen only on 127.0.0.1 or a private network, never on the internet.
- Most free hosting plans have too little memory. A small server of your own (2 vCPU, 4 GB) can run the app and the scanner together.
- Run `npm run scan-cvs` once for files stored earlier, and `npm run scan-cvs -- --all` each month, because new viruses become known later.
- "Nothing found" never means a file is certainly safe. Employers see that wording.

To repeat the test: start ClamAV, then `CLAMAV_HOST=127.0.0.1:3310 npm run test:scanner` in `backend/`.

## 6. Logs and monitoring
- When hosted, the server writes one line for each API request: time, route, result, duration, and a short code. It leaves out names,
  addresses, search words and ids. An error shown to a person has the same code, so it can be found.
- Point a free uptime service at `/api/health`. It answers 503 if the database is gone.
- Look at these weekly: lines with status 500, many 401 or 429 (someone guessing), and 503 on `/api/cvs` (scanner down).
- Keep logs 30 days or less. Set alerts in Atlas for storage above 75% and for connections.
- In the app, the **Activity log** shows administrator decisions and who opened CVs and contact details.

## 7. Backups and recovery
Production needs a backup every day, kept at least 7 days, in a different account from the server. Atlas Flex and larger do this.
Without it, use the app's own tool, in `backend/` on a computer that is not the server:

```
npm run backup -- new-key                     once: set it as BACKUP_KEY, and keep a copy somewhere else
npm run backup -- save gamhub-2026-12-20.ghjb
npm run backup -- check gamhub-2026-12-20.ghjb
npm run backup -- restore gamhub-2026-12-20.ghjb     with MONGODB_URI ending in a new name, such as /gamhub_staging_restore
```

It copies one moment in time, CV files included, and encrypts it (AES-256-GCM). Sign-ins are left out, so after a restore everyone
signs in again. It restores only into an empty database with "restore" in its name, so it cannot overwrite the real one.
It reads the whole file into memory: move to Atlas backups when it passes a few hundred MB.

- The file holds everyone's data and CVs. Never put it in this repository.
- Practise a restore into a **new** database before launch, and every three months. A backup that was never restored may not work.
- Keep `TWO_FACTOR_KEY` with your other secrets, not in the backup. If it is lost, run `make-admin -- EMAIL --reset-code` for each administrator.
- A restore brings back accounts deleted since that backup. Keep a private list of deletion dates and user numbers (the activity log has both)
  and delete those accounts again.

The automated tests save, check and restore a database with a CV and compare every record. Not tested: a restore on Atlas itself.

## 8. Cost
| | Staging | Production, small |
|---|---|---|
| Database | Free | Atlas Flex, US$8 to 30 a month |
| Email | A free plan or test inbox | Often free for a few hundred messages a day |
| App | A free or small plan | Together with the scanner: one small server with 4 GB. Compare current prices |
| Scanner | Skip it, with made-up CVs only | as above |
| Address | A subdomain of yours | Same |

Nothing here has been bought or opened.

## 9. Before real people use it
- A working virus scanner.
- Database backups, and one practice restore.
- The decisions in `docs/PRIVACY.md`.
- A new database, new passwords and new email credentials for production. Never copy them from staging.

## Adding more servers
The important rate limits are counted in MongoDB, so they hold across servers and restarts. Only the general limit (1,500 requests
in 5 minutes per address) is counted separately by each server.
