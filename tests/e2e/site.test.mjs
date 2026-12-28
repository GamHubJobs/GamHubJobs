import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { launch, open, signIn, signedIn, ARTIFACTS, ORIGIN, USER, reach } from './helpers.mjs';

let browser;
before(async () => { mkdirSync(ARTIFACTS, { recursive: true }); browser = await launch(); });
after(() => browser?.close());

const CLOSED = 'traffic-manager-tbc';
const LAST_DAY = 'driver-a-reputable-company-bakau'; // deadline 20 Dec 2026

test('job search shows only open jobs, each with an employer name', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/job-search' });
  await page.waitForSelector('#js-job-grid .js-card');
  for (const more = page.locator('#js-job-grid button:has-text("Show"):has-text("more")'); await more.count();) await more.click();
  const companies = await page.$$eval('#js-job-grid .js-card-company', (els) => els.map((e) => e.textContent.trim()));
  assert.equal(companies.length, await page.evaluate(() => ghjOpenJobs().length));
  assert.ok(companies.length >= 4);
  assert.ok(companies.every(Boolean));
  assert.equal(await page.evaluate(() => JOB_LISTINGS.filter((j) => !j.company).length), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a job stays open through its deadline day and closes the next day', async () => {
  for (const [now, closed] of [['2026-12-20T20:00:00Z', false], ['2026-12-21T12:00:00Z', true]]) {
    const { ctx, page } = await open(browser, { now });
    assert.equal(await page.evaluate((id) => ghjJobIsClosed(JOB_LISTINGS.find((j) => j.id === id)), LAST_DAY), closed, now);
    await ctx.close();
  }
});

for (const url of [`/job/${CLOSED}`, `/?job=${CLOSED}`]) {
  test(`closed job link still opens and cannot be applied to: ${url}`, async () => {
    const { ctx, page, errors } = await open(browser, { url });
    await page.waitForSelector('#jd-page-chips .jd-chip-closed');
    assert.equal(await page.textContent('#jd-page-title'), 'Traffic Manager');
    assert.ok(await page.isDisabled('#jd-page-actions .jd-apply-btn-primary'));
    assert.match(await page.textContent('#jd-page-apply-info'), /closed on 06 Dec 2026/);
    assert.equal(await page.$('#seo-jsonld-dynamic'), null, 'not advertised as an open vacancy');
    assert.equal(new URL(page.url()).pathname, `/job/${CLOSED}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('open job page can be applied to and is described to search engines', async () => {
  const { ctx, page } = await open(browser, { url: `/job/${LAST_DAY}` });
  await page.waitForSelector('#jd-page-actions .jd-apply-btn-primary');
  assert.ok(await page.isEnabled('#jd-page-actions .jd-apply-btn-primary'));
  assert.match(await page.textContent('#seo-jsonld-dynamic'), /JobPosting/);
  await ctx.close();
});

test('Apply Now opens the online form of employers that take no emails', async () => {
  const { ctx, page } = await open(browser, { url: '/job/support-recruiter-wave' });
  await page.evaluate(() => { window.open = (...a) => { window.asked = a; return null; }; });
  await page.click('#jd-page-actions .jd-apply-btn-primary');
  const [url, target, options] = await page.evaluate(() => window.asked);
  assert.match(url, /^https:\/\/www\.wave\.com\/en\/careers\/job\/6275239004/);
  assert.equal(target, '_blank'); assert.match(options, /noopener/);
  await ctx.close();
});

test('Apply Now starts an email with the subject and copy the employer asks for', async () => {
  const { ctx, page } = await open(browser, { url: '/job/accountant-national-population-secretariat' });
  const cdp = await ctx.newCDPSession(page); await cdp.send('Page.enable');
  const mail = new Promise((done) => cdp.on('Page.frameRequestedNavigation', (e) => { if (e.url.startsWith('mailto:')) done(e.url); }));
  await page.click('#jd-page-actions .jd-apply-btn-primary');
  const url = new URL(await Promise.race([mail, new Promise((_, no) => setTimeout(() => no(new Error('no email')), 8000))]));
  assert.equal(url.pathname, 'info@nps.gov.gm');
  assert.equal(url.searchParams.get('subject'), 'Application for Accountant');
  assert.equal(url.searchParams.get('cc'), 'fmendy@nps.gov.gm');
  assert.match(url.searchParams.get('body'), /Accountant on GamHubJobs\.com/);
  await ctx.close();
});

test('every open job can be applied to: an online form or an email address', async () => {
  const { ctx, page } = await open(browser);
  const bad = await page.evaluate(() => ghjOpenJobs().filter((j) => !/^https:\/\/\S+$/.test(j.applyLink) && !/^mailto:[^?@\s]+@[^?@\s]+\.\w+(\?|$)/.test(j.applyLink)).map((j) => j.id));
  assert.deepEqual(bad, []);
  await ctx.close();
});

test('wrong password keeps the typed email and shows the error', async () => {
  const { ctx, page } = await open(browser);
  await signIn(page, { password: 'wrong' });
  await page.waitForFunction(() => /Incorrect email or password/.test(document.getElementById('ghj-login-banner').textContent));
  assert.equal(await page.inputValue('#ghj-li-email'), USER.email);
  await ctx.close();
});

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const linkState = (page) => page.evaluate(() => ({
  open: !!document.querySelector('#ghj-auth-overlay.open'), signedIn: !!currentUser, url: location.pathname + location.hash,
  panel: AUTH_PANELS.find((p) => document.getElementById('ghj-panel-' + p)?.style.display !== 'none'),
  banner: document.getElementById('ghj-login-banner').innerText }));

function resetLink(before = '') {
  const exp = Math.floor(new Date('2026-12-19T12:00:00Z') / 1000) + 3600;
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, exp, role: 'authenticated' })}.c2ln`;
  return `/post-a-job${before}#access_token=${token}&expires_at=${exp}&expires_in=3600&refresh_token=fake-refresh&token_type=bearer&type=recovery`;
}

for (const rememberOff of [false, true]) {
  test(`a password reset link lets the person save a new password${rememberOff ? ', also after "Remember me" was off' : ''}`, async () => {
    const storageState = { cookies: [], origins: [{ origin: ORIGIN, localStorage: rememberOff ? [{ name: 'ghj_session_only', value: '1' }] : [] }] };
    const { ctx, page } = await open(browser, { url: resetLink(), storageState });
    await page.waitForSelector('#ghj-rp-pw', { state: 'visible' });
    assert.equal((await linkState(page)).url, '/post-a-job');
    await page.fill('#ghj-rp-pw', 'new-password-1');
    await page.fill('#ghj-rp-pw-conf', 'new-password-1');
    await page.click('#ghj-rp-btn');
    await page.waitForFunction(() => /Password updated/.test(document.getElementById('ghj-reset-banner').innerText));
    if (rememberOff) assert.match(await page.evaluate(() => document.cookie), /ghj_session_alive=1/, 'still ends with the browser');
    await ctx.close();
  });
}

test('reset emails already sent (address with "#reset#access_token=") work too', async () => {
  const { ctx, page } = await open(browser, { url: resetLink('#reset') });
  await page.waitForSelector('#ghj-rp-pw', { state: 'visible' });
  await page.fill('#ghj-rp-pw', 'new-password-1');
  await page.fill('#ghj-rp-pw-conf', 'new-password-1');
  await page.click('#ghj-rp-btn');
  await page.waitForFunction(() => /Password updated/.test(document.getElementById('ghj-reset-banner').innerText));
  assert.equal((await linkState(page)).url, '/post-a-job');
  await ctx.close();
});

test('the address given to Supabase for the reset email has no "#"', async () => {
  const { ctx, page } = await open(browser, { url: '/post-a-job' });
  await page.evaluate(() => { showAuthModal(); ghjShowPanel('forgot'); });
  await page.fill('#ghj-fp-email', USER.email);
  const [req] = await Promise.all([page.waitForRequest((r) => r.url().includes('/auth/v1/recover') && r.method() === 'POST'), page.click('#ghj-fp-btn')]);
  assert.equal(new URL(req.url()).searchParams.get('redirect_to'), ORIGIN + '/post-a-job');
  await ctx.close();
});

test('a reset link that Supabase refuses does not ask for a password that cannot be saved', async () => {
  const refuse = (r, req, u, cors) => u.pathname.startsWith('/auth/v1/')
    ? r.fulfill({ status: 403, headers: cors, contentType: 'application/json', body: '{"code":403,"error_code":"session_not_found","msg":"Session not found"}' })
    : r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '[]' });
  const { ctx, page } = await open(browser, { url: resetLink(), backend: refuse });
  await page.waitForSelector('#ghj-auth-overlay.open');
  const s = await linkState(page);
  assert.equal(s.panel, 'login');
  assert.match(s.banner, /no longer works/);
  await ctx.close();
});

test('an email link that no longer works says so and offers a way on', async () => {
  const expired = '/post-a-job#error=access_denied&error_code=otp_expired&error_description=Call+this+number';
  const { ctx, page } = await open(browser, { url: expired });
  await page.waitForSelector('#ghj-auth-overlay.open');
  const s = await linkState(page);
  assert.deepEqual([s.panel, s.signedIn, s.url], ['login', false, '/post-a-job']);
  assert.match(s.banner, /no longer works/);
  assert.doesNotMatch(await page.innerText('body'), /Call this number/, 'text from the address is not shown');
  await signIn(page);
  await signedIn(page);
  const again = await open(browser, { url: expired, context: ctx });
  await again.page.getByText('you are already signed in').first().waitFor();
  assert.equal((await linkState(again.page)).open, false);
  await ctx.close();
});

test('Enter on "Forgot password?" opens that panel instead of logging in', async () => {
  const { ctx, page, calls } = await open(browser);
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', USER.email);
  await page.focus('#ghj-panel-login >> text=Forgot password?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#ghj-panel-forgot', { state: 'visible' });
  assert.equal(calls.filter((c) => c.path === '/auth/v1/token').length, 0);
  await page.evaluate(() => ghjShowPanel('login'));
  await page.fill('#ghj-li-pw', USER.password);
  await page.keyboard.press('Enter');
  await signedIn(page);
  await ctx.close();
});

test('auto-focus never moves the cursor while someone is typing', async () => {
  const { ctx, page } = await open(browser);
  await page.evaluate(() => { showAuthModal(); document.getElementById('ghj-li-pw').focus(); });
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ghj-li-pw');
  await page.evaluate(() => { document.activeElement.blur(); ghjShowPanel('login'); });
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ghj-li-email');
  await ctx.close();
});

test('Remember me off: refresh and new tabs stay signed in, closing the browser signs out', async () => {
  const { ctx, page } = await open(browser);
  await signIn(page, { remember: false });
  await signedIn(page);
  await page.reload();
  await page.waitForFunction(() => currentUser);
  const second = await open(browser, { context: ctx });
  await second.page.waitForFunction(() => currentUser);
  const state = await ctx.storageState();
  await ctx.close();

  state.cookies = state.cookies.filter((c) => c.expires !== -1); // what closing the browser does
  const later = await open(browser, { storageState: state });
  await later.page.waitForFunction(() => !Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)));
  assert.equal(await later.page.evaluate(() => currentUser), null);
  await later.ctx.close();
});

test('Remember me on: still signed in after closing the browser', async () => {
  const { ctx, page } = await open(browser);
  await signIn(page);
  await signedIn(page);
  const state = await ctx.storageState();
  await ctx.close();
  state.cookies = state.cookies.filter((c) => c.expires !== -1);
  const later = await open(browser, { storageState: state });
  await later.page.waitForFunction(() => currentUser);
  await later.ctx.close();
});

async function fillJob(page) {
  await page.evaluate(() => showView('employer'));
  await reach(page, '#pj-company');
  await page.fill('#pj-company', 'Example Ltd');
  await page.fill('#pj-email', 'hr@example.test');
  await reach(page, '#pj-title');
  await page.fill('#pj-title', 'Test Accountant');
  await page.selectOption('#pj-category', 'Finance');
  await page.selectOption('#pj-location', { index: 1 });
  await reach(page, '#pj-description');
  await page.fill('#pj-description', 'A made-up job used only by the automated tests. '.repeat(4));
  await reach(page, '#submit-job-btn');
}

test('job submission is honest: nothing saved, WhatsApp opened, link offered', async () => {
  const { ctx, page, calls, opened, errors } = await open(browser);
  await signIn(page); await signedIn(page);
  await fillJob(page);
  await page.click('#submit-job-btn');
  await page.waitForSelector('#submission-success.show');
  const text = await page.textContent('#submission-success');
  assert.match(text, /only receive\s+your job when you press Send/);
  assert.doesNotMatch(text, /successfully|under review/i);
  assert.equal(opened.length, 1);
  assert.match(decodeURIComponent(opened[0]), /^https:\/\/wa\.me\/.*Test Accountant/s);
  assert.equal(await page.getAttribute('#job-wa-link', 'href'), opened[0]);
  // No table is written directly; since the platform migrations the job is also offered to the
  // database through its own function (submit_job), which decides what is kept (tests/e2e/platform.test.mjs).
  assert.equal(calls.filter((c) => c.method === 'POST' && c.path.startsWith('/rest/') && !c.path.startsWith('/rest/v1/rpc/')).length, 0);

  // Someone who never pressed Send can get back to the message.
  await page.evaluate(() => resetPostForm());
  await fillJob(page);
  await page.click('#submit-job-btn');
  await page.click('button:has-text("Open WhatsApp")');
  assert.equal(opened[1], opened[0]);
  await page.screenshot({ path: `${ARTIFACTS}/job-limit.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
});

for (const [name, view, panel, link, submit] of [
  ['company', 'add-company', '#ac-submission-success', '#ac-wa-link', () => _saveCompanyAndNotify({ name: 'Example Ltd', plan: 'free' })],
  ['talent', 'talent-post', '#tp-page-success', '#tp-wa-link', () => tbFinaliseProfileSubmit({ id: 'x', name: 'Example Person', plan: 'free' })],
]) {
  test(`${name} submission asks the user to press Send`, async () => {
    const { ctx, page, opened, errors } = await open(browser);
    await page.evaluate((v) => showView(v), view);
    await page.evaluate(submit);
    await page.waitForSelector(panel, { state: 'visible' });
    const text = await page.textContent(panel);
    assert.match(text, /press\s+Send/);
    assert.doesNotMatch(text, /successfully|under review/i);
    assert.equal(await page.getAttribute(link, 'href'), opened[0]);
    assert.match(decodeURIComponent(opened[0]), /wa\.me.*Example/s);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('signed-out employers are asked to sign in first', async () => {
  const { ctx, page, opened } = await open(browser);
  await fillJob(page);
  await page.click('#submit-job-btn');
  await page.waitForSelector('#ghj-auth-overlay.open');
  assert.equal(opened.length, 0);
  await ctx.close();
});

test('account deletion is a request: no false success, no data calls, still signed in', async () => {
  const { ctx, page, calls, opened } = await open(browser);
  await signIn(page); await signedIn(page);
  await page.evaluate(() => ghjShowAccount());
  const before = calls.length;
  await page.click('text=Request Account Deletion');
  await page.waitForSelector('#ghj-acct-delete-status', { state: 'visible' });
  assert.match(opened[0], /^mailto:gamhubjobs@gmail\.com\?subject=Account%20deletion%20request/);
  assert.ok(decodeURIComponent(opened[0]).includes(USER.id));
  assert.equal(calls.slice(before).filter((c) => c.method === 'DELETE' || /logout/.test(c.path)).length, 0);
  assert.ok(await page.evaluate(() => !!currentUser));
  assert.doesNotMatch(await page.textContent('body'), /Account deleted/);
  await page.screenshot({ path: `${ARTIFACTS}/account.png`, fullPage: true });
  await ctx.close();
});

test('keyboard users can choose plans and perks, and fields have names', async () => {
  const { ctx, page } = await open(browser);
  await fillJob(page);
  const card = page.locator('#job-plan-cards .plan-card').nth(1);
  await card.focus(); await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('#job-plan-cards .plan-card')[1].getAttribute('aria-pressed') === 'true');
  assert.equal(await page.locator('#job-plan-cards .plan-card').first().getAttribute('aria-pressed'), 'false');
  await reach(page, '#panel-post .perk-chip');
  const perk = page.locator('#panel-post .perk-chip').first();
  await perk.focus(); await page.keyboard.press('Space');
  assert.match(await perk.getAttribute('class'), /selected/);
  const unnamed = await page.evaluate(() => ['employer', 'add-company', 'talent-post'].flatMap((v) =>
    [...document.querySelectorAll(`#view-${v} input:not([type=radio]):not([type=checkbox]):not([type=file]):not([type=hidden]), #view-${v} select, #view-${v} textarea`)]
      .filter((e) => !e.labels?.length && !e.getAttribute('aria-label')).map((e) => e.id || e.outerHTML.slice(0, 80))));
  assert.deepEqual(unnamed, []);
  await ctx.close();
});

test('the talent board shows no made-up people, and an empty board invites the first ones', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/talent/sample-1' });   // an old shared link
  await page.waitForSelector('#view-talent-board.active');
  await page.waitForSelector('#tb-empty-title:text("Be one of the first on the Talent board")');
  assert.equal(await page.locator('.tb-card').count(), 0);
  assert.ok(await page.locator('#tb-empty-post').isVisible() && !await page.locator('#tb-empty-clear').isVisible());
  await page.fill('#tb-keyword', 'accountant');
  await page.waitForSelector('#tb-empty-title:text("No profiles match your search")');
  await page.click('#tb-empty-clear');
  await page.waitForSelector('#tb-empty-title:text("Be one of the first on the Talent board")');
  await page.click('#tb-empty-post');
  await page.waitForSelector('#ghj-auth-overlay.open');
  assert.deepEqual(errors, []);
  await ctx.close();
});

for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
  test(`pages render without errors or sideways scrolling (${mobile ? 'mobile' : 'desktop'}, ${theme})`, async () => {
    const { ctx, page, errors } = await open(browser, { mobile, theme });
    const look = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); return [s.colorScheme, s.getPropertyValue('--gold-fill').trim()]; });
    assert.deepEqual(look, theme === 'light' ? ['light', '#B8860B'] : ['dark', '#C89B3C']);
    for (const view of ['landing', 'job-search', 'companies', 'talent-board', 'employer', 'add-company', 'talent-post', 'career-guide', 'privacy', 'terms']) {
      await page.evaluate((v) => showView(v), view);
      await page.waitForTimeout(350);
      const text = await page.evaluate((v) => {
        const el = document.getElementById('view-' + v);
        return el && el.offsetParent !== null ? el.innerText.trim().length : 0;
      }, view);
      assert.ok(text > 200, `${view} looks empty (${text} characters)`);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(extra <= 1, `${view} is ${extra}px too wide`);
      await page.screenshot({ path: `${ARTIFACTS}/${mobile ? 'm' : 'd'}-${theme}-${view}.png` });
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('the PDF library loads only for a download, once, and printing takes over if it cannot', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/cv-builder' });
  const asked = []; let release;
  const held = new Promise((r) => { release = r; });
  await page.route('**/html2pdf*', async (r) => { asked.push(r.request().url()); await held; await r.abort(); });
  await page.evaluate(() => {
    window.printed = 0; window.print = () => { window.printed++; };
    saveData('cvData', { fullname: 'Made-up Person', title: 'Tester', email: 'made-up@example.test', summary: 'Made-up text for a test.' });
    showView('preview');
  });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => [...document.scripts].some((s) => /html2pdf/.test(s.src))), false, 'not loaded with the page');
  await page.evaluate(() => { executePDFDownload('cv'); executePDFDownload('cv'); });
  await page.waitForTimeout(500);
  assert.equal(asked.length, 1);
  assert.equal(await page.evaluate(() => window.printed), 0);
  release();
  await page.waitForFunction(() => window.printed === 1);
  // The next try asks for the library again, so one bad moment does not break downloads until a reload.
  await page.evaluate(() => executePDFDownload('cv'));
  await page.waitForFunction(() => window.printed === 2);
  assert.equal(asked.length, 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the logo: one drawing in the bar and the footer, whole at every size, and every browser icon exists', async () => {
  const dist = new URL('../../dist/', import.meta.url);
  for (const [width, theme] of [[320, 'light'], [375, 'dark'], [820, 'light'], [1024, 'dark'], [1280, 'light']]) {
    const { ctx, page } = await open(browser, { theme });
    await page.setViewportSize({ width, height: 800 });
    const r = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect(), nav = document.querySelector('#navbar .nav-logo'), foot = document.querySelector('.site-footer .nav-logo');
      const next = [...document.querySelectorAll('#navbar button, #navbar .nav-links')].filter((e) => e.offsetParent).map((e) => box(e).left);
      return { icon: [nav, foot].map((e) => [box(e.querySelector('svg')).width, box(e.querySelector('svg')).height]), text: [nav, foot].map((e) => e.textContent.trim()),
        lines: [nav, foot].map((e) => box(e.querySelector('span')).height < 40), free: Math.min(...next) - box(nav.lastElementChild).right, wide: document.documentElement.scrollWidth - innerWidth };
    });
    assert.deepEqual([r.icon, r.text, r.lines, r.wide], [[[32, 32], [32, 32]], ['GamHub Jobs', 'GamHub Jobs'], [true, true], 0], `${width} ${theme}`);
    assert.ok(r.free >= 0, `${width}: nothing touches the logo`);
    await ctx.close();
  }
  const html = readFileSync(new URL('index.html', dist), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('site.webmanifest', dist), 'utf8'));
  const links = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="\/([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, 5);
  for (const f of [...links, ...manifest.icons.map((i) => i.src.slice(1)), html.match(/"logo":"https:\/\/www\.gamhubjobs\.com\/([^"]+)"/)[1], 'assets/social-card.png']) assert.ok(existsSync(new URL(f, dist)), f);
  for (const i of manifest.icons) { const png = readFileSync(new URL(i.src.slice(1), dist)); assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes); }
});
