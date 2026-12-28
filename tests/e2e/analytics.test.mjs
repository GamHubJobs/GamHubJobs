// What Google Analytics is told, and when. Events are read from dataLayer: nothing leaves the browser, and Google's own
// program is not loaded outside gamhubjobs.com. Made-up people only.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open, reach, ORIGIN } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

/** Everything recorded so far: [name, parameters]. */
async function events(page, name) {
  await page.waitForTimeout(150);
  const all = await page.evaluate(() => dataLayer.map((x) => [...x]).filter((x) => x[0] === 'event').map((x) => [x[1], x[2]]));
  return name ? all.filter((e) => e[0] === name).map((e) => e[1]) : all;
}
/** Waits until this many page views are recorded: a slow computer needs longer than a fast one. */
const counted = (page, n) => page.waitForFunction((n) => dataLayer.filter((x) => x[0] === 'event' && x[1] === 'page_view').length >= n, n, { timeout: 15000 });
async function login(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', who.email); await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
const PRIVATE = /@|example\.test|access_token|\+?220\s?\d{3}/;

test('nothing is recorded or loaded before Allow; the campaign that brought the visitor is kept until then', async () => {
  const { ctx, page, errors } = await open(browser, { consent: false, url: '/companies?utm_source=tiktok&utm_medium=social&utm_campaign=launch&email=me@example.test' });
  await page.evaluate(() => showView('job-search'));
  assert.equal(await page.evaluate(() => dataLayer.length), 0);
  await page.click('#cookie-banner button:has-text("Allow")');
  const views = await events(page, 'page_view');
  assert.equal(views.length, 1);
  assert.equal(views[0].page_location, ORIGIN + '/job-search?utm_source=tiktok&utm_medium=social&utm_campaign=launch');
  const config = await page.evaluate(() => dataLayer.map((x) => [...x]).filter((x) => x[0] === 'config'));
  assert.equal(config.length, 1, 'one installation');
  assert.deepEqual([config[0][1], config[0][2].send_page_view], ['G-580JW974JZ', false]);
  assert.equal(await page.evaluate(() => document.querySelectorAll('script[src*=googletagmanager]').length), 0, 'a practice address never reports');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the choice can be changed on the privacy page, and refusing stops everything', async () => {
  const { ctx, page } = await open(browser, { url: '/privacy' });
  await ctx.addCookies([{ name: '_ga', value: 'GA1.1.1.1', url: ORIGIN }]);
  await page.addStyleTag({ content: '#cookie-banner{display:flex!important}' });
  await page.click('button:has-text("Change my choice")');
  await page.click('#cookie-banner button:has-text("No thanks")');
  const before = await page.evaluate(() => dataLayer.length);
  await page.evaluate(() => showView('companies'));
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => dataLayer.length), before);
  assert.equal(await page.evaluate(() => window['ga-disable-G-580JW974JZ']), true);
  assert.ok(!(await ctx.cookies()).some((c) => c.name.startsWith('_ga')));
  await ctx.close();
});

test('each page is counted once, under its own address and title, at every size', async () => {
  for (const mobile of [false, true]) {
    const { ctx, page, errors } = await open(browser, { url: '/companies', mobile });
    await page.evaluate(() => { showView('companies'); });
    await counted(page, 1);
    await page.evaluate(() => showView('job-search'));
    await counted(page, 2);
    const id = await page.evaluate(() => { const j = ghjOpenJobs()[0]; openJobPage(j); return j.id; });
    await counted(page, 3);
    await page.goBack();
    await counted(page, 4);
    await page.waitForTimeout(500);   // and nothing is counted twice afterwards
    const views = await events(page, 'page_view');
    assert.deepEqual(views.map((v) => new URL(v.page_location).pathname), ['/companies', '/job-search', '/job/' + id, '/job-search']);
    assert.match(views[0].page_title, /Companies/); assert.match(views[1].page_title, /Find Jobs/);
    assert.equal(views[1].page_referrer, ORIGIN + '/companies');
    const all = await events(page);
    assert.ok(all.findIndex((e) => e[0] === 'job_view') > all.findIndex((e) => e[0] === 'page_view' && e[1].page_location.endsWith(id)), 'the job is viewed on its own page');
    const [job] = await events(page, 'job_view');
    assert.equal(job.job_id, id);
    assert.ok(job.job_category && job.job_location && job.company && job.plan);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test('a talent profile is counted without saying who it is, and typed contact details are dropped', async () => {
  const { ctx, page } = await open(browser, { url: '/talent-board' });
  const name = await page.evaluate(() => { const p = { id: 'made-up-person', name: 'Isatou Madeup', title: 'Accountant', category: 'Finance', skills: 'Excel', summary: 'A made-up person.' }; tbOpenProfilePage(p); return p.name; });
  await page.evaluate(() => { trackJobSearchUsed('ring me +220 301 2345', '', '', 0, ''); trackJobSearchUsed('me@example.test', '', '', 0, ''); trackTalentSearchUsed('Awa Example', 1, 'Finance', ''); trackJobSearchUsed('Accountant', 'Finance', '', 3, 'Banjul'); });
  const text = JSON.stringify(await page.evaluate(() => dataLayer.map((x) => [...x])));
  const all = await events(page);
  assert.ok(all.some((e) => e[0] === 'page_view' && e[1].page_location === ORIGIN + '/talent/profile'));
  assert.equal(all.find((e) => e[0] === 'talent_profile_view')[1].sample, 'no');
  assert.ok(!text.includes(name) && !PRIVATE.test(text) && !text.includes('Awa'));
  assert.deepEqual((await events(page, 'job_search_used')).map((e) => e.search_term), ['(removed)', '(removed)', 'accountant']);
  await ctx.close();
});

test('sign-up and login: started, submitted, failed and completed are different events', async () => {
  const backend = await makeBackend();
  const { ctx, page } = await open(browser, { backend: backend.handle });
  await page.evaluate(() => { showAuthModal(); ghjSetTab('signup'); });
  await page.check('input[name="ghj-su-type"][value=employer]');
  await page.fill('#ghj-su-email', 'new@example.test'); await page.fill('#ghj-su-phone', '3012345');
  await page.fill('#ghj-su-pw', 'long-password-1'); await page.fill('#ghj-su-pw-conf', 'long-password-1');
  const sent = page.waitForRequest((r) => r.url().includes('/auth/v1/signup'));
  await page.click('#ghj-su-btn');
  assert.equal((await sent).postDataJSON().data.account_type, 'employer');
  await page.evaluate(() => { ghjSetTab('login'); });
  await page.fill('#ghj-li-email', PEOPLE.seeker.email); await page.fill('#ghj-li-pw', 'wrong');
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => dataLayer.some((x) => x[1] === 'auth_failed' && x[2].step === 'login'));
  await login(page, PEOPLE.seeker);
  await page.waitForFunction(() => dataLayer.some((x) => x[1] === 'user_properties'));
  assert.equal((await events(page, 'sign_up_started')).length, 1);
  assert.equal((await events(page, 'login')).length, 1);
  assert.equal((await events(page, 'sign_up')).length, 0, 'an old account is not a new registration');
  // A brand-new account, as Supabase describes it.
  await page.evaluate(() => { const at = new Date(Date.now() + 1000).toISOString(); const u = { id: 'x', app_metadata: { provider: 'google' }, user_metadata: { account_type: 'employer' }, created_at: at, email_confirmed_at: at, last_sign_in_at: at }; ghjTrackSignIn(u); ghjTrackSignIn(u); });
  assert.deepEqual(await events(page, 'sign_up'), [{ method: 'google', account_type: 'employer' }], 'once, with the kind of account');
  assert.ok(!PRIVATE.test(JSON.stringify(await events(page))));
  await ctx.close();
});

test('from posting to a confirmed payment: revenue only after confirmation, once, and never from a refresh', async () => {
  const backend = await makeBackend();
  const b = await open(browser, { backend: backend.handle, url: '/post-a-job' });
  const { ctx, page, errors } = b;
  await login(page, PEOPLE.employer);
  await page.waitForSelector('#post-job-form[data-steps]');
  await page.fill('#pj-company', 'Example Ltd'); await page.fill('#pj-email', 'hr@example.test');
  await reach(page, '#pj-title');
  await page.fill('#pj-title', 'Bookkeeper'); await page.selectOption('#pj-category', 'Finance'); await page.selectOption('#pj-location', { index: 1 }); await page.fill('#pj-deadline', '2027-01-15');
  await reach(page, '#pj-description');
  await page.fill('#pj-description', 'Keeps the records of the office in order. '.repeat(4));
  await reach(page, '#job-plan-cards');
  await page.click('#job-plan-cards .plan-card[data-plan=premium30]');
  await page.click('#submit-job-direct-btn');
  await page.waitForFunction(() => dataLayer.some((x) => x[1] === 'begin_checkout'));
  assert.equal((await events(page, 'submission_started')).length, 1);
  assert.deepEqual((await events(page, 'form_step')).map((e) => e.step_name), ['Job', 'Description', 'Plan and submit']);
  const [job] = await events(page, 'job_submitted');
  assert.deepEqual([job.plan, job.status], ['premium30', 'awaiting_payment']);
  const [cart] = await events(page, 'begin_checkout');
  assert.deepEqual([cart.value, cart.currency, cart.amount_gmd, cart.items[0].item_category], [2500, 'GMD', 2500, 'job']);
  await page.goto(ORIGIN + '/dashboard?tab=payments');
  await page.click('[data-act=pay-whatsapp]');
  assert.equal((await events(page, 'add_payment_info'))[0].payment_type, 'arranged_on_whatsapp');
  assert.equal((await events(page, 'begin_checkout')).length, 0, 'the same order is not started twice');
  assert.equal((await events(page, 'purchase')).length, 0, 'pressing a payment button is not a sale');

  const { rows: [pay] } = await backend.db.query('select id from public.payments');
  await backend.rpc(PEOPLE.admin.id, 'admin_confirm_payment', { p_id: pay.id, p_reference: 'WAVE-9' });
  await page.reload();
  await page.waitForFunction(() => dataLayer.some((x) => x[1] === 'purchase'));
  const [sale] = await events(page, 'purchase');
  assert.match(sale.transaction_id, /^GHJ-[0-9A-F]{8}$/);
  assert.deepEqual([sale.value, sale.currency, sale.amount_gmd, sale.payment_type, sale.items.length], [2500, 'GMD', 2500, 'arranged', 1]);
  assert.equal((await events(page, 'job_credits_added'))[0].credits, 5);
  await page.reload();
  await page.waitForSelector('.ghj-pf-table'); await page.waitForTimeout(500);
  assert.equal((await events(page, 'purchase')).length, 0, 'a refresh counts nothing again');
  assert.ok(!PRIVATE.test(JSON.stringify(await events(page))));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('an application is started, then completed only when the database has it', async () => {
  const backend = await makeBackend();
  const job = await backend.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: 'Clerk', company: 'Example Ltd', email: 'hr@example.test', location: 'Banjul', type: 'Full Time', category: 'Finance', industry: 'Finance',
    description: 'Keeps the records of the office in order. '.repeat(4), deadline: '2027-01-15', plan: 'free', application_mode: 'both' } });
  await backend.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'job', p_id: job.id, p_approve: true, p_note: null });
  // The job's own address, as shared on WhatsApp or found on Google, opens that job even when the database is slow.
  const slow = async (...a) => { if (/\/rest\/v1\/jobs/.test(a[1].url())) await new Promise((r) => setTimeout(r, 1500)); return backend.handle(...a); };
  const { ctx, page, errors } = await open(browser, { backend: slow, url: '/job/' + job.slug });
  await page.waitForFunction(() => currentView === 'job-details');
  assert.equal(new URL(page.url()).pathname, '/job/' + job.slug);
  await page.waitForFunction(() => dataLayer.some((x) => x[1] === 'page_view'));
  const views = await events(page, 'page_view');
  assert.equal(views.length, 1);
  assert.match(views[0].page_location, new RegExp('/job/' + job.slug + '$'));
  assert.match(views[0].page_title, /Clerk/);
  await login(page, PEOPLE.seeker);
  await page.click('[data-act=apply]');
  await page.click('#ghj-pf-apply [type=submit]');
  await page.waitForTimeout(300);
  assert.equal((await events(page, 'application_started')).length, 1);
  assert.equal((await events(page, 'application_submitted')).length, 0);
  await page.setInputFiles('#ghj-pf-apply [name=file]', { name: 'Awa Example CV.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made up') });
  await page.fill('#ghj-in-cover', 'Dear team, my number is +220 301 2345.');
  await page.click('#ghj-pf-apply [type=submit]');
  await page.waitForFunction(() => dataLayer.some((x) => x[1] === 'application_submitted'));
  const [done] = await events(page, 'application_submitted');
  assert.deepEqual([done.job_id, done.job_category, done.cover_letter], [job.slug, 'Finance', 'yes']);
  const text = JSON.stringify(await events(page));
  assert.ok(!PRIVATE.test(text) && !text.includes('Awa') && !text.includes('Dear team'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a job address that does not exist goes to the job list', async () => {
  const backend = await makeBackend();
  const { ctx, page, errors } = await open(browser, { backend: backend.handle, url: '/job/no-such-job' });
  await page.waitForFunction(() => currentView === 'job-search');
  await page.waitForFunction(() => !location.pathname.startsWith('/job/'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('administrators are marked as the team, and the research tab shows adverts but no small groups of people', async () => {
  const backend = await makeBackend();
  const { ctx, page, errors } = await open(browser, { backend: backend.handle, url: '/admin?tab=research' });
  await login(page, PEOPLE.admin);
  await page.waitForSelector('#ghj-research-form');
  const text = await page.innerText('#ghj-admin-panel');
  assert.match(text, /not the whole Gambian labour market/);
  assert.match(text, /28 job adverts/);
  assert.match(text, /fewer than 10/);
  assert.ok(await page.evaluate(() => dataLayer.some((x) => x[0] === 'set' && x[1].traffic_type === 'internal')));
  const download = page.waitForEvent('download');
  await page.click('#ghj-research-csv');
  assert.match((await download).suggestedFilename(), /^gamhub-research-/);
  assert.deepEqual(errors, []);
  await ctx.close();
});
