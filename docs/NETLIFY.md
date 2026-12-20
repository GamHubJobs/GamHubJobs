# The web app on Netlify

Live at **https://gamhub-jobs.netlify.app** since 20 December 2026. Sign-in through Netlify was checked with `npm run check-staging -- https://gamhub-jobs.netlify.app`.

The React app (`frontend/`) is hosted on Netlify. Netlify passes every `/api` request on to the API on Render, so the browser only ever sees the Netlify address. `netlify.toml`, in the repository's top folder, holds all the settings, so Netlify needs almost nothing typed in.

The live website, gamhubjobs.com, stays on Vercel and is not affected. Netlify reads only `netlify.toml` and `frontend/`.

## The secret both sides share

Netlify signs each `/api` request with a secret, so the API can tell it came from our Netlify site. The same secret goes in two places. It never goes in the code.

**On Render** (the API):
1. Open the `gamhub-jobs-staging` service, then **Environment**.
2. Add `NETLIFY_PROXY_SECRET`. Use **Generate** for the value, then save.
3. Copy the value: you need it once more, below.

## Create the Netlify site (free plan)

1. Sign in at https://app.netlify.com with GitHub.
2. Choose **Add new project**, then **Import an existing project**, then **GitHub**, then the `GamHubJobs` repository.
3. Leave the build settings as Netlify shows them. They come from `netlify.toml`: base `frontend`, command `npm run build`, publish `dist`.
4. Under **Environment variables**, add `NETLIFY_PROXY_SECRET` with the value copied from Render.
5. Choose **Deploy**.
6. Under **Project configuration**, then **Change project name**, choose a name such as `gamhub-jobs`. The address becomes https://gamhub-jobs.netlify.app.

## Sign in with Google on Netlify (optional)

In the Google Cloud console, open **APIs & Services**, then **Credentials**, then the GamHub Jobs client. Under **Authorized redirect URIs**, add:

`https://<your-netlify-name>.netlify.app/api/auth/google/callback`

The Render address stays in the list too.

## Differences from the Render address

Netlify serves the same `index.html` for every page, so three things only the Render address does are missing on Netlify:
- a shared job link doesn't carry the job's own title for WhatsApp and similar previews;
- an unknown address shows "Page not found" but answers with status 200;
- there is no sitemap.

The pages themselves work the same. The Netlify copy is hidden from search engines anyway.

If Netlify asks visitors to log in to Netlify, switch off **Site protection** under **Access & security**.

## Checking it works

- Open the Netlify address. The home page and jobs appear.
- Sign in with a test account. The sign-in sticks after a reload.
- `https://<your-netlify-name>.netlify.app/api/health` answers `{"ok":true}`.

If sign-in is refused with "This request was blocked", the secret on Netlify and Render differs. Copy it again from Render, then on Netlify choose **Deploys**, then **Trigger deploy**.

## How it is built

| Setting | Where | Value |
| --- | --- | --- |
| Base folder, build, publish | `netlify.toml` | `frontend`, `npm run build`, `dist` |
| Node version | `netlify.toml` | 24 |
| API | `netlify.toml` | `/api/*` → `https://gamhub-jobs-staging.onrender.com/api/:splat`, status 200, signed |
| Pages | `netlify.toml` | everything else → `/index.html` (React Router decides the page) |
| Page rules | `netlify.toml` | the same Content Security Policy as the API server, and no search-engine indexing |
| Secret | Netlify and Render | `NETLIFY_PROXY_SECRET`, the same value in both |

On the API, `backend/src/lib/site.js` checks Netlify's signature (`x-nf-sign`, HS256, issuer `netlify`). Only then does it accept the Netlify address as the request's origin, send emails, Google sign-in and ModemPay back to that address, and take the visitor's IP address from Netlify's header for the rate limits. A request without a valid signature is handled like any other.
