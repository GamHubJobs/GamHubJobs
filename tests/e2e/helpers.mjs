// Serves the built site (dist/) to a real Chrome. Every outside request is blocked,
// except the Supabase library (from npm, same file the site pins) and a fake Auth API.
import { chromium } from 'playwright-core';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(TESTS, '../dist');
export const ARTIFACTS = path.join(TESTS, '.artifacts');
export const ORIGIN = 'http://app.local';
export const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'user@example.test', password: 'correct-password' };
const TYPES = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.xml': 'application/xml' };

// The security headers of the live site, so that something they would block is noticed here.
const HEADERS = Object.fromEntries(JSON.parse(readFileSync(path.join(TESTS, '../vercel.json'), 'utf8')).headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));

export const launch = () => chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function session(now) {
  const exp = Math.floor(now / 1000) + 3600;
  const iso = new Date(now).toISOString();
  const user = { id: USER.id, aud: 'authenticated', role: 'authenticated', email: USER.email, email_confirmed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: iso, app_metadata: { provider: 'email' }, user_metadata: {}, identities: [] };
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, exp, role: 'authenticated' })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'fake-refresh', user };
}

/** Opens a page. `calls` records Supabase requests, `opened` window.open and mailto links. */
/** `backend` (optional, see platform-backend.mjs) answers the Supabase requests instead of the sign-in-only stand-in. */
export async function open(browser, { url = '/', now = '2026-12-19T12:00:00Z', mobile = false, storageState, context, theme, backend, consent = true } = {}) {
  const ctx = context || await browser.newContext({
    viewport: mobile ? { width: 375, height: 740 } : { width: 1280, height: 900 },
    isMobile: mobile, hasTouch: mobile, storageState, serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  const calls = [], errors = [], opened = [];
  const at = new Date(now).getTime();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.clock.setFixedTime(at);
  await page.exposeFunction('__opened', (u) => { opened.push(u); });
  await page.addInitScript(({ theme, consent }) => {
    // An empty tab opened at the press gets its address later (openDocument in js/ghj-platform.js).
    window.open = (u) => { if (!u) return { closed: false, document: { body: {} }, location: { replace: (x) => window.__opened(String(x)) }, close() {} }; window.__opened(String(u)); return null; };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { return this.href.startsWith('mailto:') ? window.__opened(this.href) : click.call(this); };
    if (consent) localStorage.setItem('folio_cookie_consent', '1');
    if (theme) localStorage.setItem('ghj_theme', theme);
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = (consent ? '#cookie-banner,' : '') + '#wa-channel-overlay,#ghj-boot,.ghj-boot{display:none!important}html,body{overflow:auto!important}';
      document.head.appendChild(s);
    });
  }, { theme, consent });
  await page.route('**/*', async (r) => {
    const req = r.request(); const u = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (u.origin === ORIGIN) {
      let f = path.join(DIST, decodeURIComponent(u.pathname));
      if (!existsSync(f) || !statSync(f).isFile()) {
        if (/^\/(assets|_vercel)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '' });
        f = path.join(DIST, 'index.html');
      }
      return r.fulfill({ body: readFileSync(f), headers: HEADERS, contentType: TYPES[path.extname(f)] || 'text/plain' });
    }
    if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('supabase-js')) {
      return r.fulfill({ body: readFileSync(path.join(TESTS, 'node_modules/@supabase/supabase-js/dist/umd/supabase.js')), contentType: TYPES['.js'], headers: cors });
    }
    if (u.hostname.endsWith('.supabase.co')) {
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      calls.push({ method: req.method(), path: u.pathname });
      if (backend) return backend(r, req, u, cors);
      const json = (status, body) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
      if (u.pathname === '/auth/v1/token') {
        const ok = req.postDataJSON()?.password === USER.password || u.searchParams.get('grant_type') === 'refresh_token';
        return ok ? json(200, session(at)) : json(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (u.pathname === '/auth/v1/user') return json(200, session(at).user);
      if (u.pathname === '/auth/v1/logout') return r.fulfill({ status: 204, headers: cors });
      if (/\/rpc\/browse_/.test(u.pathname)) return json(200, { rows: [], total: 0 });   // empty lists (17_paged_lists.sql)
      return json(200, []);
    }
    return r.abort();
  });
  await page.goto(ORIGIN + url);
  await page.waitForFunction(() => typeof JOB_LISTINGS !== 'undefined' && typeof ghjSignIn === 'function');
  await page.waitForTimeout(500);
  return { ctx, page, calls, errors, opened };
}

/** Goes to the step of a long form that holds `selector`, the way a person does: Continue forwards, the step's name backwards. */
export async function reach(page, selector) {
  await page.waitForFunction((s) => document.querySelector(s)?.closest('[data-steps]'), selector);
  for (let i = 0; i < 6; i++) {
    const move = await page.evaluate((s) => {
      const steps = [...document.querySelector(s).closest('[data-steps]').querySelectorAll('.step')];
      return steps.findIndex((x) => x.contains(document.querySelector(s))) - steps.findIndex((x) => !x.hidden);
    }, selector);
    if (move === 0) return;
    const form = page.locator('[data-steps]').filter({ visible: true });
    if (move > 0) await form.locator('[data-next]').click();
    else await form.locator('.steps-bar button').nth(await page.evaluate((s) => {
      const steps = [...document.querySelector(s).closest('[data-steps]').querySelectorAll('.step')];
      return steps.findIndex((x) => x.contains(document.querySelector(s)));
    }, selector)).click();
  }
  throw new Error('could not reach the step with ' + selector);
}

export async function signIn(page, { password = USER.password, remember = true } = {}) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', USER.email);
  await page.fill('#ghj-li-pw', password);
  await page.evaluate((v) => { document.getElementById('ghj-li-remember').checked = v; }, remember);
  await page.click('#ghj-li-btn');
}
export const signedIn = (page) => page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
