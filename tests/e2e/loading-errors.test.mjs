// What people see while something loads, when the connection is slow or gone, when the server fails, and after a second try.
// A real Chrome against the real database rules (platform-backend.mjs), with the connection broken or slowed on purpose.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser, b, slug, jobId;
before(async () => {
  [browser, b] = await Promise.all([launch(), makeBackend()]);
  const { id } = await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: 'Loading Tester', company: 'Slow Lines Ltd', email: 'jobs@example.test', location: 'Banjul, Gambia', type: 'Full-Time', category: 'IT & Technology',
    description: 'Tests what people see while a page is loading, on slow and broken connections.', requirements: 'Patience and care.', deadline: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10), plan: 'free', application_mode: 'both' } });
  jobId = id;
  await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'job', p_id: id, p_approve: true, p_note: null });
  slug = (await b.sql('select slug from public.jobs where id = $1', [id]))[0].slug;
});
after(() => browser?.close());

const isRpc = (u, fn) => u.pathname === '/rest/v1/rpc/' + fn;
/** Opens a page. `rule` decides about each request: 'drop', 'hang', 'html502', 'pg', a number of ms to wait, or nothing.
    Waiting times of ten seconds and more pass 20 times faster, so the time limits can be tested. */
async function visit(url, { rule = () => null, who, mobile } = {}) {
  const asked = [], at = { rule };
  const backend = async (r, req, u, cors) => {
    asked.push(u.pathname);
    const what = await at.rule(u, req);
    if (what === 'drop') return r.abort('connectionfailed');
    if (what === 'hang') return undefined;
    if (what === 'html502') return r.fulfill({ status: 502, headers: cors, contentType: 'text/html', body: '<html><body><h1>502 Bad Gateway</h1>nginx</body></html>' });
    if (what === 'pg') return r.fulfill({ status: 400, headers: cors, contentType: 'application/json', body: JSON.stringify({ code: '42P01', message: 'relation "ghj_private.secret_table" does not exist', details: null, hint: null }) });
    if (typeof what === 'number') await new Promise((d) => setTimeout(d, what));
    return b.handle(r, req, u, cors);
  };
  const ctx = await browser.newContext({ viewport: mobile ? { width: 375, height: 740 } : { width: 1280, height: 900 }, isMobile: !!mobile, hasTouch: !!mobile, serviceWorkers: 'block' });
  const t = await open(browser, { url: who ? '/' : url, now: new Date().toISOString(), context: ctx, backend });
  await t.page.evaluate(() => { const real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, ms >= 10000 ? ms / 20 : ms, ...a); });
  t.asked = asked; t.set = (f) => { at.rule = f; };
  if (who) {
    await t.page.evaluate(() => showAuthModal());
    await t.page.fill('#ghj-li-email', who.email); await t.page.fill('#ghj-li-pw', PASSWORD); await t.page.click('#ghj-li-btn');
    await t.page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
    if (url !== '/') await t.page.evaluate((u) => { history.pushState(null, '', u); showView(u.split('?')[0].slice(1)); }, url);
  }
  return t;
}
const shown = (page, sel) => page.locator(sel).filter({ visible: true });
const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
const noTechnicalText = async (page) => assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /relation "|secret_table|Bad Gateway|nginx|Failed to fetch|TypeError|PGRST|undefined/);

for (const mobile of [false, true]) {
  const on = mobile ? ' (phone)' : '';
  test('a job opened by its address shows the shape of the page, then the job' + on, async () => {
    const t = await visit('/job/' + slug, { mobile, rule: (u, req) => (isRpc(u, 'browse_jobs') ? (req.postDataJSON().p.slugs ? 1500 : 400) : null) });
    await shown(t.page, '.ghj-opening-box [role=status][aria-label=Loading]').waitFor();
    await fits(t.page);
    await t.page.waitForFunction(() => currentView === 'job-details' && document.getElementById('jd-page-title').textContent === 'Loading Tester' && !document.querySelector('.ghj-opening'));
    assert.deepEqual(t.errors, []);
    await t.ctx.close();
  });

  test('a job that cannot be loaded is not called "no longer available", and Try again opens it' + on, async () => {
    const t = await visit('/job/' + slug, { mobile, rule: (u) => (isRpc(u, 'browse_jobs') ? 'drop' : null) });
    const panel = shown(t.page, '.ghj-opening-box .ghj-state.error');
    await panel.waitFor();
    assert.match(await panel.innerText(), /This job could not be loaded[\s\S]*Check your connection/);
    assert.equal(await t.page.evaluate(() => location.pathname), '/job/' + slug, 'the address stays');
    const box = await panel.locator('button', { hasText: 'Try again' }).boundingBox();
    assert.ok(box.height >= 44, 'easy to tap');
    await fits(t.page); await noTechnicalText(t.page);
    t.set(() => null);
    await panel.locator('button', { hasText: 'Try again' }).click();
    await t.page.waitForFunction(() => document.getElementById('jd-page-title').textContent === 'Loading Tester' && !document.querySelector('.ghj-opening'));
    await t.ctx.close();
  });

  test('the dashboard: shape first, a problem with Try again, never an empty page' + on, async () => {
    const t = await visit('/dashboard', { mobile, who: PEOPLE.seeker, rule: (u) => (isRpc(u, 'get_my_account') ? 600 : null) });
    await shown(t.page, '#ghj-dash-root [role=status][aria-label=Loading]').first().waitFor();
    await shown(t.page, '#ghj-dash-panel .ghj-pf-stats').waitFor();
    t.set((u) => (isRpc(u, 'get_my_notifications') ? 'pg' : null));
    await t.page.evaluate(() => GHJDashboards.renderDashboard('notifications'));
    const panel = shown(t.page, '#ghj-dash-panel .ghj-state.error');
    await panel.waitFor();
    await noTechnicalText(t.page); await fits(t.page);
    t.set(() => null);
    await panel.locator('button', { hasText: 'Try again' }).click();
    await panel.waitFor({ state: 'detached' });
    assert.equal(await t.page.locator('#ghj-dash-panel .ghj-state.error').count(), 0);
    await t.ctx.close();
  });
}

test('companies and talent show card shapes while loading and an honest message when it fails', async () => {
  const t = await visit('/talent-board', { rule: (u) => (isRpc(u, 'browse_talent') ? 1200 : null) });
  await shown(t.page, '#tb-more .ghj-skel-grid').waitFor();
  await shown(t.page, '#tb-empty').waitFor();
  await t.ctx.close();
  const f = await visit('/talent-board', { rule: (u) => (isRpc(u, 'browse_talent') ? 'html502' : null) });
  await shown(f.page, '#tb-more .ghj-state.error').waitFor();
  assert.equal(await shown(f.page, '#tb-empty').count(), 0, 'not "nobody here yet"');
  await noTechnicalText(f.page);
  assert.equal(f.asked.filter((p) => p.endsWith('browse_talent')).length % 2, 0, 'a question that only reads is asked once more by itself');
  await f.ctx.close();
});

test('the homepage does not say "no open jobs" when the jobs could not be loaded', async () => {
  const t = await visit('/', { rule: (u) => (isRpc(u, 'browse_jobs') ? 'drop' : null) });
  await t.page.waitForTimeout(2500);
  const text = await t.page.innerText('.home-board');
  assert.doesNotMatch(text, /No open jobs|All 0 open jobs/);
  await t.ctx.close();
});

test('an answer that never comes ends by itself, after saying that the connection is slow', async () => {
  const t = await visit('/dashboard', { who: PEOPLE.seeker });
  await shown(t.page, '#ghj-dash-panel .ghj-pf-stats').waitFor();
  t.set((u) => (isRpc(u, 'list_my_documents') ? 'hang' : null));
  await t.page.evaluate(() => { GHJDashboards.renderDashboard('documents'); });
  await t.page.waitForFunction(() => /connection seems slow/.test(document.querySelector('#ghj-net-banner.show')?.textContent || ''));
  const panel = shown(t.page, '#ghj-dash-panel .ghj-state.error');
  await panel.waitFor({ timeout: 8000 });
  assert.match(await panel.innerText(), /taking too long/);
  await t.ctx.close();
});

test('applying: what was typed stays, the error is said in the form, and a second try sends one application', async () => {
  const me = PEOPLE.seeker, t = await visit('/', { who: me });
  t.set((u) => (isRpc(u, 'list_my_documents') ? 'drop' : null));
  await t.page.evaluate((id) => { GHJDashboards.apply({ _db: { id }, title: 'Loading Tester' }); }, jobId);
  await shown(t.page, '#ghj-pf-modal .ghj-state.error').waitFor();
  t.set((u) => (isRpc(u, 'list_my_documents') ? 500 : isRpc(u, 'apply_to_job') ? 'drop' : null));
  await t.page.click('#ghj-pf-modal .ghj-state button:has-text("Try again")');
  await shown(t.page, '#ghj-pf-modal [role=status][aria-label=Loading]').first().waitFor();
  await t.page.fill('#ghj-in-cover', 'I keep calm when pages load slowly.');
  await t.page.setInputFiles('#ghj-pf-apply [name=file]', { name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made up') });
  await t.page.click('#ghj-pf-apply [type=submit]');
  const said = shown(t.page, '#ghj-pf-apply .ghj-form-error');
  await said.waitFor();
  assert.match(await said.innerText(), /could not be reached/);
  assert.equal(await t.page.inputValue('#ghj-in-cover'), 'I keep calm when pages load slowly.');
  assert.equal(await t.page.locator('.toast.success').count(), 0, 'no success before it is true');
  const count = async () => Number((await b.sql('select count(*)::int as n from public.applications where job_id = $1', [jobId]))[0].n);
  assert.equal(await count(), 0);
  t.set((u) => (isRpc(u, 'apply_to_job') ? 700 : null));
  await t.page.evaluate(() => { const b = document.querySelector('#ghj-pf-apply [type=submit]'); b.click(); b.click(); });
  await shown(t.page, '.toast.success:has-text("Application sent")').waitFor();
  assert.equal(await count(), 1);
  assert.equal(Number((await b.sql(`select count(*)::int as n from public.documents where owner_id = $1`, [me.id]))[0].n), 1, 'the CV was uploaded once');
  await t.ctx.close();
});

test('saving without an answer: neither "saved" nor "not saved", and it is not repeated by itself', async () => {
  const t = await visit('/dashboard', { who: PEOPLE.seeker });
  t.set((u) => (isRpc(u, 'update_my_account') ? 'hang' : null));
  await t.page.evaluate(() => GHJDashboards.renderDashboard('settings'));
  await t.page.locator('#ghj-dash-panel form[data-form=account] [name=full_name]').fill('Made Up');
  await t.page.click('#ghj-dash-panel form[data-form=account] [type=submit]');
  await shown(t.page, '.toast.error:has-text("cannot tell whether this was saved")').waitFor({ timeout: 8000 });
  assert.equal(t.asked.filter((p) => p.endsWith('update_my_account')).length, 1);
  assert.equal(await t.page.locator('.toast.success:has-text("Saved")').count(), 0);
  assert.equal(await t.page.inputValue('#ghj-dash-panel [name=full_name]'), 'Made Up');
  await t.ctx.close();
});

test('"Save job" says Saved only when it is', async () => {
  const t = await visit('/', { who: PEOPLE.seeker });
  await t.page.evaluate(async (s) => { const [j] = await GHJPlatform.find('jobs', [s]); openJobPage(j); }, slug);
  const save = shown(t.page, '#ghj-pf-job-actions [data-act=save-job]');
  await save.waitFor();
  t.set((u) => (isRpc(u, 'save_job') ? 'html502' : null));
  await save.click();
  await shown(t.page, '.toast.error').waitFor();
  assert.equal(await save.innerText(), 'Save job');
  await noTechnicalText(t.page);
  t.set(() => null);
  await save.click();
  await t.page.waitForFunction(() => document.querySelector('#ghj-pf-job-actions [data-act=save-job]').textContent === 'Saved');
  await t.ctx.close();
});

test('payments: a list that could not be loaded is not an empty shop, and nothing says "paid"', async () => {
  const t = await visit('/dashboard?tab=payments', { who: PEOPLE.employer, rule: (u) => (u.pathname === '/rest/v1/plans' ? 'pg' : null) });
  const panel = shown(t.page, '#ghj-dash-panel .ghj-state.error');
  await panel.waitFor();
  t.set(() => null);
  await panel.locator('button', { hasText: 'Try again' }).click();
  await shown(t.page, '#ghj-dash-panel [data-act=buy]').first().waitFor();
  t.set((u) => (u.pathname === '/functions/v1/payments' ? 'drop' : null));
  await t.page.evaluate(() => GHJPlatform.payOnline('00000000-0000-4000-8000-000000000001').catch((e) => { window.__said = e.message; }));
  assert.match(await t.page.evaluate(() => window.__said), /nothing was paid/);
  await t.ctx.close();
});

test('a slow section never draws over the one that was chosen after it', async () => {
  const t = await visit('/dashboard', { who: PEOPLE.seeker });
  await shown(t.page, '#ghj-dash-panel .ghj-pf-stats').waitFor();
  t.set((u) => (isRpc(u, 'get_my_applications') ? new Promise((d) => setTimeout(() => d('drop'), 900)) : null));
  await t.page.evaluate(() => { GHJDashboards.renderDashboard('applications'); setTimeout(() => GHJDashboards.renderDashboard('settings'), 300); });
  await shown(t.page, '#ghj-dash-panel form[data-form=account]').waitFor();
  await t.page.waitForTimeout(2600);
  assert.equal(await t.page.locator('#ghj-dash-panel .ghj-state.error').count(), 0);
  assert.equal(await shown(t.page, '#ghj-dash-panel form[data-form=account]').count(), 1);
  await t.ctx.close();
});

test('a late answer for one section is never shown under the name of the next one', async () => {
  const t = await visit('/dashboard', { who: PEOPLE.seeker });
  await shown(t.page, '#ghj-dash-panel .ghj-pf-stats').waitFor();
  const seen = await t.page.evaluate(async () => {
    const P = GHJPlatform, account = P.account, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.getElementById('ghj-dash-root').textContent = '';
    P.account = async (...a) => { await wait(100); return account.apply(P, a); };
    GHJDashboards.renderDashboard('overview');
    while (!document.querySelector('#ghj-dash-panel')) await wait(5);
    P.account = async (...a) => { await wait(1500); return account.apply(P, a); };
    GHJDashboards.renderDashboard('settings');
    let wrong = 0;
    for (let i = 0; i < 60; i++) {
      if (document.querySelector('.ghj-pf-tab.active').dataset.tab === 'settings' && document.querySelector('#ghj-dash-panel .ghj-pf-stats')) wrong++;
      await wait(20);
    }
    P.account = account;
    return wrong;
  });
  assert.equal(seen, 0, 'the overview was shown under Settings');
  await shown(t.page, '#ghj-dash-panel form[data-form=account]').waitFor();
  await t.ctx.close();
});

test('signing in: a server fault is said in plain words, the email stays, and signing out works without a connection', async () => {
  const t = await visit('/', { rule: (u) => (u.pathname === '/auth/v1/token' ? 'html502' : null) });
  await t.page.evaluate(() => showAuthModal());
  await t.page.fill('#ghj-li-email', PEOPLE.seeker.email); await t.page.fill('#ghj-li-pw', PASSWORD); await t.page.click('#ghj-li-btn');
  await t.page.waitForFunction(() => document.querySelector('#ghj-login-banner.show'));
  assert.match(await t.page.innerText('#ghj-login-banner'), /not working at the moment|could not be reached/);
  assert.equal(await t.page.inputValue('#ghj-li-email'), PEOPLE.seeker.email);
  assert.equal(await t.page.isDisabled('#ghj-li-btn'), false);
  t.set(() => null);
  await t.page.click('#ghj-li-btn');
  await t.page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
  t.set((u) => (u.pathname === '/auth/v1/logout' ? 'drop' : null));
  await t.page.evaluate(() => authSignOut());
  assert.equal(await t.page.evaluate(() => Object.keys(localStorage).some((k) => /auth-token$/.test(k))), false, 'the sign-in is gone from this device');
  assert.equal(await t.page.evaluate(() => currentUser), null);
  await t.ctx.close();
});

test('Smart Search without the jobs says so instead of "nothing fits"', async () => {
  const t = await visit('/smart-ai-search', { rule: (u) => (isRpc(u, 'browse_jobs') ? 'drop' : null) });
  await t.page.evaluate(() => { JOB_LISTINGS.length = 0; ssShowLoading(); return ssRunSearch({ skills: 'testing', title: '', location: '', experience: '', type: '', workmode: '', industry: '', keywords: '' }); });
  await shown(t.page, '#ss-failed').waitFor();
  assert.equal(await shown(t.page, '#ss-loading-state').count(), 0);
  assert.equal(await shown(t.page, '#ss-no-results').count(), 0);
  await t.ctx.close();
});

test('a phone that blocks the new tab still gets the file, with one more press', async () => {
  const t = await visit('/dashboard?tab=documents', { who: PEOPLE.seeker });
  await t.page.evaluate(() => { const old = window.open; window.open = (u) => (u ? old(u) : null); });
  await t.page.click('#ghj-dash-panel [data-act=open-doc]');
  await t.page.click('.toast button:has-text("Open the file")');
  await t.page.waitForTimeout(200);
  assert.equal(t.opened.filter((u) => /\/object\/sign\/private-documents\//.test(u)).length, 1);
  await t.ctx.close();
});
