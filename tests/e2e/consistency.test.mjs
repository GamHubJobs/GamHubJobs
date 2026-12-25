// The site, its plans and its database say the same thing: addresses in emails open, notices lead somewhere,
// plan cards follow the plans table, paid listings come first, and switches do what they say. Made-up data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open, reach } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

async function login(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', who.email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
const at = (page) => page.evaluate(() => location.pathname + location.search);

test('every page with its own address opens from that address, with its own title and canonical link', async () => {
  const { ctx, page, errors } = await open(browser);
  const routes = await page.evaluate(() => Object.entries(VIEW_ROUTES));
  assert.ok(routes.length >= 16);
  for (const [view, path] of routes) {
    if (view === 'account') continue; // needs a sign-in, below
    await page.goto('http://app.local' + path);
    await page.waitForFunction((v) => currentView === v, view);
    assert.equal(await at(page), path);
    const seo = await page.evaluate(() => ({ canonical: document.querySelector('link[rel=canonical]').href, robots: (document.querySelector('meta[name=robots]') || {}).content }));
    if (['dashboard', 'admin'].includes(view)) assert.match(seo.robots, /noindex/, view);
    else if (view !== 'career-guide') assert.equal(new URL(seo.canonical).pathname, path, view);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('/account, linked from older emails: asks to sign in, then shows the account, also after a refresh', async () => {
  const { ctx, page } = await open(browser, { url: '/account' });
  await page.waitForSelector('#ghj-auth-overlay.open');
  assert.notEqual(await page.evaluate(() => currentView), 'not-found');
  await page.fill('#ghj-li-email', 'user@example.test');
  await page.fill('#ghj-li-pw', 'correct-password');
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentView === 'account');
  assert.equal(await at(page), '/account');
  await page.reload();
  await page.waitForFunction(() => currentView === 'account');
  await page.waitForFunction(() => document.getElementById('ghj-acct-email').textContent === 'user@example.test');
  await ctx.close();
});

test('notices lead to the page they are about; an ended listing says so and offers the plans; plan names are words', async () => {
  const b = await makeBackend();
  await b.sql(`insert into public.companies (owner_id, slug, name, status, plan, approved_at, expires_at) values ($1, 'ended', 'Ended Example Ltd', 'approved', 'premium30', '2026-01-01', '2026-07-01')`, [PEOPLE.employer.id]);
  await b.sql(`insert into public.notifications (user_id, kind, title, body, link) values ($1, 'renewal', 'Your company listing ends', '', '/dashboard?renew=company:1'),
    ($1, 'review', 'Your company profile is live: Ended Example Ltd', '', '/dashboard'), ($1, 'message', 'Odd link', '', 'https://elsewhere.example/')`, [PEOPLE.employer.id]);
  const { ctx, page, errors } = await open(browser, { backend: b.handle });
  await login(page, PEOPLE.employer);
  await page.evaluate(() => showView('dashboard'));
  await page.click('#ghj-dash-root .ghj-pf-tab:has-text("Notices")');
  await page.waitForSelector('#ghj-dash-panel :text("Odd link")');
  assert.equal(await page.locator('#ghj-dash-panel a:has-text("Odd link")').count(), 0, 'only our own pages are followed');
  await page.click('#ghj-dash-panel a:has-text("Your company profile is live")');
  await page.waitForSelector('#ghj-dash-panel .ghj-pf-note:has-text("is no longer shown")');
  assert.match(await page.textContent('#ghj-dash-panel'), /cannot be renewed for free: choose a paid plan/);
  assert.match(await page.textContent('#ghj-dash-panel'), /Plan: Standard/);
  await page.click('#ghj-dash-root .ghj-pf-tab:has-text("Notices")');
  await page.click('#ghj-dash-panel a:has-text("listing ends")');
  await page.waitForSelector('#ghj-dash-panel h3:has-text("Buy a plan")');
  const text = await page.textContent('#ghj-dash-panel');
  assert.match(text, /Standard to 1 Jul 2026/);
  assert.match(text, /12 months/);
  assert.doesNotMatch(text, /premium30|premium60/);

  // Choosing a plan makes one order and offers only the ways of paying that are switched on.
  await page.click('#ghj-dash-panel [data-act="buy"][data-type="company"][data-plan="premium60"]');
  await page.waitForSelector('#ghj-pf-modal :text("GMD 5,000")');
  assert.equal(await page.locator('#ghj-pf-modal [data-act="pay-online"]').count(), 0, 'online payment is off here');
  assert.equal(await page.locator('#ghj-pf-modal [data-act="pay-whatsapp"]').count(), 1);
  await page.click('#ghj-pf-modal button:has-text("Later")');
  assert.equal((await b.sql(`select count(*)::int n from public.payments where user_id = $1`, [PEOPLE.employer.id]))[0].n, 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('an administrator sets a plan with a form, and the plan cards follow the days and job posts in the plans table', async () => {
  const b = await makeBackend();
  await b.sql(`insert into public.companies (owner_id, slug, name, status, approved_at) values ($1, 'river', 'River Example Ltd', 'approved', now())`, [PEOPLE.employer.id]);
  await b.sql(`update public.plans set days = 45, job_posts = 7 where listing_type = 'job' and plan = 'premium30'`);
  const { ctx, page, errors } = await open(browser, { backend: b.handle });
  const card = '#job-plan-cards .plan-card[data-plan="premium30"]';
  await page.waitForFunction((c) => /45 days/.test(document.querySelector(c).textContent), card);
  assert.match(await page.textContent(card), /7 job posts/);
  assert.match(await page.textContent('#company-plan-cards .plan-card[data-plan="premium30"]'), /Listed for 6 months/);
  await login(page, PEOPLE.admin);
  await page.evaluate(() => showView('admin'));
  await page.click('#ghj-admin-root .ghj-pf-tab:has-text("Companies")');
  await page.click('.ghj-pf-admin-card button:has-text("Set plan")');
  await page.selectOption('#ghj-in-plan', { label: 'Premium' });
  await page.fill('#ghj-in-until', '2027-12-31');
  await page.click('#ghj-pf-modal button[type=submit]');
  await page.waitForSelector('.ghj-pf-admin-card :text("Premium plan until 31 Dec 2027")');
  assert.equal((await b.sql(`select plan from public.companies where slug = 'river'`))[0].plan, 'premium60');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('paid jobs come first and carry their plan; a job that takes applications only here opens the form from the list', async () => {
  const b = await makeBackend();
  for (const [title, plan] of [['Free Example Job', 'free'], ['Standard Example Job', 'premium30'], ['Premium Example Job', 'premium60']]) {
    if (plan !== 'free') await b.sql(`insert into public.job_credits (user_id, plan, total) values ($1, $2, 1)`, [PEOPLE.employer.id, plan]);
    const job = await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title, company: 'River Example Ltd', email: 'hr@example.test', location: 'Banjul', type: 'Full Time',
      description: 'A made-up job.', application_mode: 'platform', plan } });
    await b.sql(`update public.jobs set approved = true, expires_at = '2027-06-01' where id = $1`, [job.id]);
  }
  const { ctx, page, errors } = await open(browser, { backend: b.handle, url: '/job-search' });
  await page.waitForSelector('#js-job-grid .card-slot:nth-child(1) :text("Premium Example Job")');
  await page.waitForSelector('#js-job-grid .card-slot:nth-child(2) :text("Standard Example Job")');
  assert.equal((await page.textContent('#js-job-grid .card-slot:nth-child(1) .js-featured-tag')).trim(), 'Premium');
  assert.equal((await page.textContent('#js-job-grid .card-slot:nth-child(2) .js-featured-tag')).trim(), 'Standard');
  assert.equal(await page.locator('.explorer-side :text-is("Full Time")').count(), 0, 'one spelling of the job type');
  await login(page, PEOPLE.seeker);
  await page.click('#js-job-grid .card-slot:nth-child(1) .js-btn-apply');
  await page.waitForSelector('#ghj-pf-modal h2:has-text("Apply: Premium Example Job")');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the WhatsApp switch hides the WhatsApp buttons on every form; the direct and email ways stay', async () => {
  const b = await makeBackend();
  await b.sql(`update public.app_settings set value = 'false' where key = 'whatsapp_submissions'`);
  const { ctx, page } = await open(browser, { backend: b.handle, url: '/post-a-job' });
  await page.waitForFunction(() => document.querySelector('#submit-job-btn').closest('.pj-submit-option').style.display === 'none');
  await page.evaluate(() => showView('employer'));
  await reach(page, '#submit-job-direct-btn').catch(() => {}); // the steps before it are not filled in; only the switch matters here
  const shown = await page.evaluate(() => ['#submit-job-btn', '#submit-company-btn', '#tp-submit-btn', "[onclick^=\"ghjUpdSubmit('job'\"]", "[onclick^=\"ghjUpdSubmit('company'\"]", "[onclick^=\"ghjUpdSubmit('talent'\"]",
    '#submit-job-direct-btn', '#submit-job-gmail-btn', '#submit-talent-direct-btn'].map((s) => document.querySelector(s).closest('.pj-submit-option').style.display !== 'none'));
  assert.deepEqual(shown, [false, false, false, false, false, false, true, true, true]);
  await ctx.close();
});

test('a job without a real posting date gets no made-up one in the search engine data', async () => {
  const { ctx, page } = await open(browser);
  const [withDate, without] = await page.evaluate(() => {
    const read = () => { const e = document.getElementById('seo-jsonld-dynamic'); return e ? JSON.parse(e.textContent) : null; };
    const job = { id: 'x', title: 'Clerk', company: 'Example', type: 'Full Time', deadline: '1 Jan 2028', _db: { mode: 'both' } };
    GHJSEO.applyJob({ ...job, postedDate: '2026-12-01' }); const a = read();
    GHJSEO.applyJob(job); return [a, read()];
  });
  assert.equal(withDate.datePosted, '2026-12-01');
  assert.equal(withDate.employmentType, 'FULL_TIME');
  assert.equal(withDate.directApply, true);
  assert.equal(without, null);
  await ctx.close();
});

test('guided tour: only on request, its hints follow the steps of a form, and Skip ends it for the whole form', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/post-a-job' });
  const active = () => page.evaluate(() => GHJTour.isActive());
  const hint = (id) => page.waitForFunction((x) => GHJTour.activeStepId?.() === x, id);
  const toJobStep = async () => { await page.fill('#pj-company', 'Example Ltd'); await page.fill('#pj-email', 'hr@example.test'); await reach(page, '#pj-title'); };
  await toJobStep();
  await page.waitForTimeout(1200);
  assert.equal(await active(), false, 'moving through the form does not start the tour');
  await page.evaluate(() => GHJTour.restart());
  await page.waitForFunction(() => GHJTour.isActive());
  await page.evaluate(() => GHJTour.finish());
  await page.waitForFunction(() => !GHJTour.isActive());
  await page.fill('#pj-title', 'Clerk'); await page.selectOption('#pj-category', 'Finance'); await page.selectOption('#pj-location', { index: 1 }); await page.fill('#pj-deadline', '2027-01-15');
  await reach(page, '#pj-description');
  await hint('employer-ai-description');
  await page.fill('#pj-description', 'Keeps the records of the office in order. '.repeat(4));
  await reach(page, '#job-plan-cards');
  await hint('employer-plan-cards');
  await page.evaluate(() => { GHJTour.restart(); });
  await page.waitForFunction(() => GHJTour.isActive());
  await page.evaluate(() => GHJTour.skip());
  await page.waitForFunction(() => !GHJTour.isActive());
  await page.click('#post-job-form [data-back]');
  await page.waitForTimeout(1500);
  assert.equal(await active(), false, 'no more hints after Skip');
  assert.deepEqual(errors, []);
  await ctx.close();
});
