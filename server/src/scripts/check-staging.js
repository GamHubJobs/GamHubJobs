// Checks a running staging site from outside, as a visitor and as the made-up employer. Changes nothing
// except one sign-in, which it ends. usage: npm run check-staging -- https://your-staging-address
// The password comes from .env.staging-accounts, the saved output of "npm run seed-made-up".
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const site = process.argv[2]?.replace(/\/+$/, '');
if (!/^https?:\/\/[^/]+$/.test(site ?? '')) { console.error('usage: npm run check-staging -- https://your-staging-address'); process.exit(1); }
if (/(^|\.)gamhubjobs\.com$/.test(new URL(site).hostname) && !/staging/.test(site)) { console.error('That is the live website. This check is for staging.'); process.exit(1); }
let password = '';
try { password = readFileSync(new URL('../../.env.staging-accounts', import.meta.url), 'utf8').match(/^Password[^:]*: (\S+)/m)?.[1] ?? ''; } catch { /* sign-in is skipped */ }

const local = site.startsWith('http:');
const self = process.argv[3] ?? site; // for a rehearsal on this computer: the APP_URL it was started with
let failed = 0;
const call = (path, { method = 'GET', body, cookie, origin = self } = {}) => fetch(site + path, { method, redirect: 'manual', signal: AbortSignal.timeout(30_000),
  headers: { 'X-GHJ-Client': 'web', 'Content-Type': 'application/json', Origin: origin, ...(cookie && { cookie }) }, body: body && JSON.stringify(body) });
async function check(name, run) {
  const start = Date.now();
  try { const ok = await run(); if (!ok) failed++; console.log(`${ok ? 'OK     ' : 'PROBLEM'} ${name} (${Date.now() - start} ms)`); } catch (err) { failed++; console.log(`PROBLEM ${name}: ${err.cause?.code ?? err.message}`); }
}

let awake = false;
for (let i = 0; i < 6 && !awake; i++) { // a free host can take a minute to wake up
  if (i) console.log('Waiting for the site to wake up…');
  awake = await call('/api/health').then((r) => r.status === 200, () => false);
  if (!awake) await new Promise((r) => setTimeout(r, 5000));
}
if (!awake) { console.log('PROBLEM the site or its database does not answer. Look at the log of the host.'); process.exit(1); }

await check('a page opens, also from a direct link', async () => { const r = await call('/jobs'); return r.status === 200 && /id="root"/.test(await r.text()); });
await check('hidden from search engines', async () => /noindex/.test((await call('/jobs')).headers.get('x-robots-tag')));
if (!local) await check('browsers are told to use https only', async () => !!(await call('/jobs')).headers.get('strict-transport-security'));
await check('strict page rules are on', async () => !!(await call('/jobs')).headers.get('content-security-policy'));
await check('jobs come from the database', async () => (await (await call('/api/jobs')).json()).items.length > 0);
await check('a shared job link shows the job, and unknown pages say so', async () => {
  const { slug } = (await (await call('/api/jobs')).json()).items[0];
  const r = await call(`/job/${slug}`); const html = await r.text();
  return r.status === 200 && /property="og:title"/.test(html) && html.includes('"JobPosting"') && (await call('/job/no-such-job')).status === 404;
});
await check('old addresses and the sitemap work', async () => (await call('/job-search')).headers.get('location') === '/jobs' && /<urlset/.test(await (await call('/sitemap.xml')).text()));
await check('visitors get no talent contact details', async () => { const r = await call('/api/talent'); return r.status === 200 && !/contactEmail|contactPhone/.test(await r.text()); });
await check('visitors cannot open administration', async () => (await call('/api/admin/report')).status === 401);
await check('another website cannot send requests', async () => (await call('/api/auth/sign-in', { method: 'POST', origin: 'https://other.example.org', body: { email: 'nobody@example.test', password: 'x' } })).status === 403);
// Behind Cloudflare the site can tell us our own address. The limit headers carry a short hash of the address the app sees.
const own = local ? '' : (await call('/cdn-cgi/trace').then((r) => r.text(), () => '')).match(/^ip=([\d.]+)$/m)?.[1];
if (own) await check('the app sees the real visitor address, also with a made-up header (TRUST_PROXY)', async () => {
  const want = createHash('sha256').update(own).digest('hex').slice(0, 12);
  for (const made of ['', '', '', '203.0.113.7', '203.0.113.8, 203.0.113.9']) {
    const r = await fetch(`${site}/api/jobs`, { headers: made ? { 'X-Forwarded-For': made } : {}, signal: AbortSignal.timeout(30_000) });
    if (Buffer.from(r.headers.get('ratelimit-policy')?.match(/pk=:([^:]+):/)?.[1] ?? '', 'base64').toString() !== want) return false;
  }
  return true;
});
else console.log('NOTE    TRUST_PROXY was not checked: this address does not tell us our own');
if (password) {
  let cookie;
  await check('the made-up employer can sign in, with a safe cookie', async () => {
    const r = await call('/api/auth/sign-in', { method: 'POST', body: { email: 'employer@example.test', password } });
    const set = r.headers.get('set-cookie') ?? ''; cookie = set.split(';')[0];
    return r.status === 200 && /^__Host-/.test(set) && /HttpOnly/i.test(set) && /Secure/i.test(set);
  });
  await check('they see their own jobs', async () => (await (await call('/api/jobs/mine', { cookie })).json()).items.length > 0);
  await check('they cannot open administration', async () => (await call('/api/admin/report', { cookie })).status === 403);
  await check('signing out ends the session', async () => { await call('/api/auth/sign-out', { method: 'POST', cookie, body: {} }); return (await call('/api/jobs/mine', { cookie })).status === 401; });
} else console.log('NOTE    sign-in was not checked: .env.staging-accounts is missing');
console.log(failed ? `${failed} to look at` : 'Everything works');
process.exit(failed ? 1 : 0);
