// The dashboards and platform hooks in a real Chrome, against the real platform SQL (platform-backend.mjs).
// Each test checks what reached the database, not only what the page says. Fictional people and data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launch, open, ARTIFACTS, reach } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser;
before(async () => { mkdirSync(ARTIFACTS, { recursive: true }); browser = await launch(); });
after(() => browser?.close());

async function until(check, what, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await check();
    if (v) return v;
    if (Date.now() > end) assert.fail('timed out waiting for: ' + what);
    await new Promise((r) => setTimeout(r, 100));
  }
}
async function login(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', who.email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
/** Answers the page's confirm() and prompt() boxes in order. */
function answer(page, replies) {
  page.on('dialog', (d) => { const next = replies.shift(); return next === false ? d.dismiss() : d.accept(next === true || next === undefined ? undefined : String(next)); });
}
async function fillJob(page, title = 'Test Accountant') {
  await page.evaluate(() => showView('employer'));
  await reach(page, '#pj-company');
  await page.fill('#pj-company', 'Example Ltd');
  await page.fill('#pj-email', 'hr@example.test');
  await reach(page, '#pj-title');
  await page.fill('#pj-title', title);
  await page.selectOption('#pj-category', 'Finance');
  await page.selectOption('#pj-location', { index: 1 });
  await reach(page, '#pj-description');
  await page.fill('#pj-description', 'A made-up job used only by the automated tests. '.repeat(4));
  await reach(page, '#submit-job-btn');
}
/** Opens a section and waits until it is the one on the page and has loaded: the first section shows some of the same words. */
async function tab(page, root, name) {
  await page.click(`${root} .ghj-pf-tab:has-text("${name}")`);
  await page.waitForFunction(([r, n]) => {
    const on = document.querySelector(r + ' .ghj-pf-tab.active'), panel = document.querySelector(r + ' .ghj-pf-panel');
    return on && on.textContent.includes(n) && panel && panel.textContent.trim() && !panel.querySelector('[role="status"][aria-label="Loading"]') && !/^Loading/.test(panel.textContent.trim());
  }, [root, name]);
}
const PDF = { name: 'my-cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% made-up test CV\n%%EOF\n') };

test('a job goes from the employer, through admin approval, to an application and a status change', async () => {
  const b = await makeBackend();

  // Employer posts with the existing form: WhatsApp still opens, and the job is now also in the database.
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page);
  await emp.page.click('#submit-job-btn');
  await emp.page.waitForSelector('#submission-success .ghj-pf-sync:has-text("Saved to your dashboard")');
  assert.match(decodeURIComponent(emp.opened[0]), /^https:\/\/wa\.me\/.*Test Accountant/s, 'the WhatsApp message still opens');
  const [job] = await b.sql(`select id, slug, approved, owner_id, application_mode from public.jobs where title = 'Test Accountant'`);
  assert.equal(job.owner_id, PEOPLE.employer.id);
  assert.equal(job.approved, false);

  // Administrator approves it from the admin dashboard.
  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await adm.page.waitForSelector('#ghj-admin-root h1:has-text("Admin dashboard")');
  await tab(adm.page, '#ghj-admin-root', 'Jobs');
  await adm.page.click('.ghj-pf-admin-card:has-text("Test Accountant") button:has-text("Approve")');
  await until(async () => (await b.sql('select approved from public.jobs where id = $1', [job.id]))[0].approved, 'approval');
  assert.equal((await b.sql(`select count(*)::int n from public.notifications where user_id = $1 and kind = 'review'`, [PEOPLE.employer.id]))[0].n, 2, 'received, then live');
  await adm.page.screenshot({ path: `${ARTIFACTS}/platform-admin-jobs.png`, fullPage: true });

  // A job seeker finds it on the existing job board, applies with an uploaded CV.
  const seek = await open(browser, { backend: b.handle, url: '/job-search' });
  await seek.page.waitForFunction((slug) => JOB_LISTINGS.some((j) => j.id === slug), job.slug);
  await seek.page.waitForSelector(`#js-job-grid :text("Test Accountant")`);
  await login(seek.page, PEOPLE.seeker);
  await seek.page.evaluate((slug) => openJobPage(JOB_LISTINGS.find((j) => j.id === slug)), job.slug);
  await seek.page.click('#ghj-pf-job-actions button:has-text("Apply on GamHub Jobs")');
  await seek.page.setInputFiles('#ghj-pf-modal input[name=file]', PDF);
  await seek.page.fill('#ghj-pf-modal textarea[name=cover]', 'I would like to apply. (Test text.)');
  await seek.page.click('#ghj-pf-modal button[type=submit]');
  const [app] = await until(async () => { const r = await b.sql('select id, status, document_id from public.applications where job_id = $1', [job.id]); return r.length && r; }, 'application');
  assert.equal(app.status, 'submitted');
  const [doc] = await b.sql('select path, mime_type, size_bytes, scan_status from public.documents where id = $1', [app.document_id]);
  assert.equal(doc.mime_type, 'application/pdf');
  assert.equal(doc.scan_status, 'not_scanned', 'files are never described as scanned');
  assert.equal((await b.sql('select count(*)::int n from storage.objects where name = $1', [doc.path]))[0].n, 1, 'the file is in the private bucket');

  await seek.page.evaluate(() => showView('dashboard'));
  await tab(seek.page, '#ghj-dash-root', 'Applications');
  await seek.page.waitForSelector('#ghj-dash-panel :text("Test Accountant")');
  assert.match(await seek.page.textContent('#ghj-dash-panel'), /Submitted/);

  // The employer reviews the applicant, opens the CV and moves them on.
  await emp.page.evaluate(() => showView('dashboard'));
  await tab(emp.page, '#ghj-dash-root', 'My jobs');
  await emp.page.click(`#job-${job.id} button:has-text("Applicants")`);
  await emp.page.click(`#job-${job.id} button:has-text("Open CV")`);
  await until(() => emp.opened.some((u) => /\/object\/sign\/private-documents\//.test(u)), 'a signed link to the CV');
  await emp.page.selectOption(`#job-${job.id} form[data-form=app-status] select`, 'shortlisted');
  await emp.page.fill(`#job-${job.id} form[data-form=app-status] input[name=message]`, 'Please come for a chat.');
  await emp.page.click(`#job-${job.id} form[data-form=app-status] button`);
  await until(async () => (await b.sql('select status from public.applications where id = $1', [app.id]))[0].status === 'shortlisted', 'status change');
  assert.equal((await b.sql(`select count(*)::int n from public.application_events where application_id = $1`, [app.id]))[0].n, 2);
  assert.ok((await b.sql(`select 1 from public.notifications where user_id = $1 and body like '%Please come for a chat.%'`, [PEOPLE.seeker.id])).length);
  await emp.page.screenshot({ path: `${ARTIFACTS}/platform-employer.png`, fullPage: true });

  for (const p of [emp, adm, seek]) { assert.deepEqual(p.errors, []); await p.ctx.close(); }
});

test('the free job is used once; more posts are paid by WhatsApp arrangement, confirmed by an admin, with a receipt', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page, 'First Job');
  await emp.page.click('#submit-job-btn');
  await emp.page.waitForSelector('#submission-success .ghj-pf-sync:has-text("Saved to your dashboard")');

  // Second free job: the database refuses it, the page offers a paid plan; WhatsApp still opened as before.
  await emp.page.evaluate(() => { resetPostForm(); localStorage.removeItem('ghj_free_listing_usage'); });
  await emp.page.evaluate(() => { if (typeof freeListingCountRemaining === 'function') window.freeListingCountRemaining = () => 2; });
  await fillJob(emp.page, 'Second Job');
  await emp.page.click('#submit-job-btn');
  await emp.page.waitForSelector('#submission-success .ghj-pf-sync:has-text("GHJ-")');
  assert.equal((await b.sql(`select count(*)::int n from public.jobs where title = 'Second Job'`))[0].n, 0, 'nothing saved without payment');
  const [order] = await b.sql(`select id, amount, status, provider from public.payments where user_id = $1`, [PEOPLE.employer.id]);
  assert.deepEqual([order.amount, order.status, order.provider], [2500, 'pending', 'manual'], 'price comes from the server');
  await emp.page.click('#submission-success button:has-text("Arrange payment on WhatsApp")');
  assert.match(decodeURIComponent(emp.opened.at(-1)), /wa\.me\/2206371941.*Order code: GHJ-.*GMD 2,500/s);

  // The browser cannot mark its own order paid.
  const forged = await emp.page.evaluate((id) => supabaseClient.rpc('admin_confirm_payment', { p_id: id, p_reference: 'FAKE' }).then((r) => r.error && r.error.hint), order.id);
  assert.equal(forged, 'ADMIN_ONLY');

  // An unpaid order says so, for the employer and in the admin list.
  await emp.page.evaluate(() => showView('dashboard'));
  await tab(emp.page, '#ghj-dash-root', 'Payments');
  await emp.page.waitForSelector('#ghj-dash-panel .ghj-pf-table .ghj-pf-badge:text-is("Waiting for payment")');

  // Admin confirms it with the payment reference; 5 credits appear.
  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await tab(adm.page, '#ghj-admin-root', 'Payments');
  await adm.page.waitForSelector('.ghj-pf-admin-card .ghj-pf-badge:text-is("Waiting for payment")');
  answer(adm.page, ['WAVE-TEST-0001']);
  await adm.page.click('.ghj-pf-admin-card button:has-text("Confirm payment")');
  await until(async () => (await b.sql('select status from public.payments where id = $1', [order.id]))[0].status === 'paid', 'payment confirmed');
  assert.equal((await b.sql('select sum(total - used)::int n from public.job_credits where user_id = $1', [PEOPLE.employer.id]))[0].n, 5);

  // The employer sees the credits and a receipt; the draft kept on the device can now be submitted.
  await emp.page.evaluate(() => showView('dashboard'));
  await tab(emp.page, '#ghj-dash-root', 'Payments');
  await emp.page.waitForSelector('#ghj-dash-panel .ghj-pf-stat:has-text("Job posting credits left") b:text("5")');
  await emp.page.click('#ghj-dash-panel button:has-text("Receipt")');
  await emp.page.waitForSelector('#ghj-pf-modal .ghj-pf-receipt');
  const receipt = await emp.page.textContent('#ghj-pf-modal');
  assert.match(receipt, /GMD 2,500/); assert.match(receipt, /WAVE-TEST-0001/);
  await emp.page.screenshot({ path: `${ARTIFACTS}/platform-receipt.png` });
  await emp.page.click('#ghj-pf-modal button:has-text("Close")');
  await tab(emp.page, '#ghj-dash-root', 'My jobs');
  await emp.page.click('#ghj-dash-panel li:has-text("Second Job") button:has-text("Submit for review")');
  await until(async () => (await b.sql(`select count(*)::int n from public.jobs where title = 'Second Job'`))[0].n === 1, 'draft submitted with a credit');
  assert.equal((await b.sql('select sum(used)::int n from public.job_credits where user_id = $1', [PEOPLE.employer.id]))[0].n, 1);
  await emp.page.screenshot({ path: `${ARTIFACTS}/platform-payments.png`, fullPage: true });
  for (const p of [emp, adm]) { assert.deepEqual(p.errors, []); await p.ctx.close(); }
});

test('dashboards are closed to the wrong people', async () => {
  const b = await makeBackend();
  const guest = await open(browser, { backend: b.handle, url: '/dashboard' });
  await guest.page.waitForSelector('#ghj-dash-root :text("Please sign in")');
  await guest.page.evaluate(() => showView('admin'));
  await guest.page.waitForSelector('#ghj-admin-root :text("Please sign in")');

  const seek = await open(browser, { backend: b.handle });
  await login(seek.page, PEOPLE.seeker);
  await seek.page.evaluate(() => showView('admin'));
  await seek.page.waitForSelector('#ghj-admin-root :text("Administrators only")');
  const refused = await seek.page.evaluate(() => supabaseClient.rpc('admin_list', { p_kind: 'users' }).then((r) => r.error && r.error.hint));
  assert.equal(refused, 'ADMIN_ONLY');
  const write = await seek.page.evaluate(() => supabaseClient.from('jobs').insert({ title: 'x', company: 'x', email: 'x@example.test', approved: true }).then((r) => r.status));
  assert.equal(write, 401, 'no direct table writes');
  for (const p of [guest, seek]) { assert.deepEqual(p.errors, []); await p.ctx.close(); }
});

test('switching database submissions off brings back the WhatsApp-only workflow', async () => {
  const b = await makeBackend();
  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await tab(adm.page, '#ghj-admin-root', 'Switches and prices');
  await adm.page.uncheck('[data-key=platform_submissions]');
  await until(async () => (await b.sql(`select value from public.app_settings where key = 'platform_submissions'`))[0].value === false, 'switch off');
  assert.equal((await b.sql(`select count(*)::int n from public.audit_log where action = 'setting.change'`))[0].n, 1);

  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page);
  await emp.page.click('#submit-job-btn');
  await emp.page.waitForSelector('#submission-success.show');
  assert.match(decodeURIComponent(emp.opened[0]), /wa\.me.*Test Accountant/s);
  await emp.page.waitForTimeout(500);
  assert.equal((await b.sql('select count(*)::int n from public.jobs where owner_id = $1', [PEOPLE.employer.id]))[0].n, 0);
  assert.equal(await emp.page.$('#submission-success .ghj-pf-sync'), null);
  for (const p of [adm, emp]) { assert.deepEqual(p.errors, []); await p.ctx.close(); }
});

test('the static job listings stay, and a job saved before signing in follows the account', async () => {
  const b = await makeBackend();
  const seek = await open(browser, { backend: b.handle, url: '/job-search' });
  const staticCount = await seek.page.evaluate(() => JOB_LISTINGS.filter((j) => !j._db).length);
  assert.ok(staticCount > 5, 'job-listings-data.js still feeds the board');
  const first = await seek.page.evaluate(() => { const j = ghjOpenJobs()[0]; openJobPage(j); return { id: j.id, title: j.title }; });
  assert.equal(await seek.page.$('#ghj-pf-job-actions button:has-text("Apply on GamHub Jobs")'), null, 'static jobs keep their own way to apply');
  await seek.page.click('#ghj-pf-job-actions button:has-text("Save job")');
  await login(seek.page, PEOPLE.seeker);
  await until(async () => (await b.sql('select job_ref from public.saved_jobs where user_id = $1', [PEOPLE.seeker.id]))[0]?.job_ref === first.id, 'saved job carried over');
  await seek.page.evaluate(() => showView('dashboard'));
  await tab(seek.page, '#ghj-dash-root', 'Saved');
  await seek.page.waitForSelector(`#ghj-dash-panel a:has-text(${JSON.stringify(first.title)})`);
  await seek.page.screenshot({ path: `${ARTIFACTS}/platform-seeker.png`, fullPage: true });
  assert.deepEqual(seek.errors, []);
  await seek.ctx.close();

  const mobile = await open(browser, { backend: b.handle, mobile: true });
  await login(mobile.page, PEOPLE.seeker);
  await mobile.page.evaluate(() => showView('dashboard'));
  await mobile.page.waitForSelector('#ghj-dash-root h1');
  const overflow = await mobile.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, 'no sideways scrolling on a phone: ' + overflow);
  await mobile.page.screenshot({ path: `${ARTIFACTS}/platform-mobile.png`, fullPage: true });
  await mobile.ctx.close();
});

test('the existing company and talent forms also save to the dashboard, and a paid plan gets an order', async () => {
  const b = await makeBackend();
  const p = await open(browser, { backend: b.handle });
  await login(p.page, PEOPLE.employer);
  await p.page.evaluate(() => showView('add-company'));
  await p.page.evaluate(() => _saveCompanyAndNotify({ id: 'x', name: 'Example Trading Ltd', industry: 'Retail', location: 'Serrekunda',
    email: 'info@example.test', website: 'https://example.test', description: 'A made-up company used only by the automated tests.',
    size: '11-50', founded: '2019', social: '', plan: 'premium30', plan_label: 'Standard', plan_price: 2500, submitted_at: new Date().toISOString() }));
  await p.page.waitForSelector('#ac-submission-success .ghj-pf-sync:has-text("GHJ-")');
  const [company] = await b.sql('select name, status, website from public.companies where owner_id = $1', [PEOPLE.employer.id]);
  assert.deepEqual(company, { name: 'Example Trading Ltd', status: 'pending', website: 'https://example.test' });
  const [order] = await b.sql(`select amount, listing_type, status from public.payments where user_id = $1`, [PEOPLE.employer.id]);
  assert.deepEqual(order, { amount: 2500, listing_type: 'company', status: 'pending' });
  assert.match(decodeURIComponent(p.opened[0]), /wa\.me.*Example Trading Ltd/s, 'the WhatsApp message still opens');
  await p.ctx.close();

  const t = await open(browser, { backend: b.handle });
  await login(t.page, PEOPLE.seeker);
  await t.page.evaluate(() => showView('talent-post'));
  await t.page.evaluate(() => tbFinaliseProfileSubmit({ id: 'tb-x', name: 'Example Person', title: 'Registered nurse', category: 'Health',
    experience: '4 years', location: 'Brikama', availability: 'Open to Offers', summary: 'A made-up profile used only by the automated tests.',
    skills: 'Patient care, First aid', educationHistory: [], workHistory: [], email: 'person@example.test', phone: '+2200000000',
    link: '', cv_link: '', portfolio: { featured: null, projects: [] }, job_type: 'Full-Time', salary: '', plan: 'free', plan_label: 'Free', plan_price: 0 }));
  await t.page.waitForSelector('#tp-page-success .ghj-pf-sync:has-text("Your talent profile is saved")');
  const [talent] = await b.sql('select full_name, headline, skills, experience_years, status from public.talent_profiles where owner_id = $1', [PEOPLE.seeker.id]);
  assert.deepEqual(talent, { full_name: 'Example Person', headline: 'Registered nurse', skills: ['Patient care', 'First aid'], experience_years: 4, status: 'pending' });
  assert.equal((await b.as(null, 'select id, full_name from public.talent_profiles')).rows.length, 0, 'not public before review');
  await assert.rejects(b.as(null, 'select email, phone from public.talent_profiles'), /permission denied/, 'contact details are never public');
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('plan cards show the prices the database charges, and a plan taken off sale is hidden', async () => {
  const b = await makeBackend();
  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await tab(adm.page, '#ghj-admin-root', 'Switches and prices');
  const row = (plan) => `tr:has([data-act=admin-plan][data-type=job][data-plan=${plan}])`;
  await adm.page.fill(`${row('premium30')} input[name=price]`, '3000');
  await adm.page.click(`${row('premium30')} button`);
  await until(async () => (await b.sql(`select price from public.plans where listing_type = 'job' and plan = 'premium30'`))[0].price === 3000, 'new price');
  await adm.page.uncheck(`${row('premium60')} input[name=active]`);
  await adm.page.click(`${row('premium60')} button`);
  await until(async () => (await b.sql(`select active from public.plans where listing_type = 'job' and plan = 'premium60'`))[0].active === false, 'off sale');
  await tab(adm.page, '#ghj-admin-root', 'Overview');
  await tab(adm.page, '#ghj-admin-root', 'Switches and prices');
  assert.equal(await adm.page.isChecked(`${row('premium60')} input[name=active]`), false, 'the admin still sees it, to put it back on sale');
  await adm.ctx.close();

  const emp = await open(browser, { backend: b.handle });
  await emp.page.evaluate(() => showView('employer'));
  const card = (plan) => `#view-employer .plan-card[data-plan=${plan}]`;
  await fillJob(emp.page);
  await emp.page.waitForSelector(`${card('premium30')} .plan-price:text("GMD 3,000")`);
  assert.equal(await emp.page.isVisible(card('premium60')), false);
  assert.match(await emp.page.textContent(`#view-add-company .plan-card[data-plan=premium30] .plan-price`), /GMD 2,500/, 'other plans unchanged');
  await emp.page.click(card('premium30'));
  assert.equal(await emp.page.evaluate(() => getSelectedJobPlanMeta().price), 3000, 'the WhatsApp message quotes the same price');
  await login(emp.page, PEOPLE.employer);
  const order = await emp.page.evaluate(() => GHJPlatform.createOrder('job', 'premium30'));
  assert.equal(order.amount, 3000);
  const refused = await emp.page.evaluate(() => GHJPlatform.createOrder('job', 'premium60').catch((e) => e.code));
  assert.equal(refused, 'UNKNOWN_PLAN', 'the server will not sell it either');
  assert.deepEqual(emp.errors, []);
  await emp.ctx.close();
});

test('"Update my profile" opens the owner\'s own form with the board\'s professions; a second save keeps the first; everyone else gets the request form', async () => {
  const b = await makeBackend();
  await b.sql(`insert into public.talent_profiles (owner_id, slug, full_name, headline, category, bio, skills, email, details, status, approved_at, plan, expires_at)
    values ($1, 'example-person', 'Example Person', 'Undergraduate', 'Marketing', 'A made-up profile.', '{Programming}', 'person@example.test', '{"availability":"Immediately"}', 'approved', now(), 'premium60', now() + interval '60 days')`, [PEOPLE.seeker.id]);
  const row = async () => (await b.sql('select category, headline, skills, details, plan, status, pending_change from public.talent_profiles'))[0];
  const board = async (page) => { await page.evaluate(() => showView('talent-board')); await page.click('#tb-update-profile-btn'); };

  // A visitor, and somebody without a profile: the request form, as before.
  const v = await open(browser, { backend: b.handle });
  await board(v.page);
  await v.page.waitForSelector('#view-update-talent.active');
  assert.equal(await v.page.getAttribute('#upd-tal-form .form-subtitle a', 'href'), '/dashboard?tab=talent');
  await v.page.evaluate(() => showView('dashboard'));
  await v.page.waitForSelector('#ghj-dash-root [role=heading][aria-level="1"]:has-text("Please sign in")');
  await login(v.page, PEOPLE.employer);
  await board(v.page);
  await v.page.waitForSelector('#view-update-talent.active');

  // The owner: straight to the form, with the same professions as the board's filter.
  const { page, errors } = await open(browser, { backend: b.handle });
  await login(page, PEOPLE.seeker);
  await board(page);
  await page.waitForSelector('#view-dashboard.active [data-form=talent]');
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, '/dashboard?tab=talent');
  const form = '[data-form=talent]', offered = (sel) => page.$$eval(sel + ' option', (o) => o.map((x) => x.value).filter(Boolean));
  assert.deepEqual(await offered(form + ' [name=category]'), await offered('#tb-cat'), 'the same list as the filter');
  assert.equal(await page.inputValue(form + ' [name=category]'), 'Marketing');
  await page.selectOption(form + ' [name=category]', 'IT & Tech');
  const save = async (check, what) => { await page.click(form + ' [type=submit]'); await until(async () => { const p = (await row()).pending_change; return p && check(p); }, what); await page.waitForSelector('#ghj-dash-panel :text("Your latest changes are waiting for review.")'); };
  await save((p) => p.category === 'IT & Tech', 'the first change');
  await until(async () => (await page.inputValue(form + ' [name=category]')) === 'IT & Tech', 'the form shows what was written last');
  await page.fill(form + ' [name=skills]', 'Programming, Digital strategy');
  await save((p) => p.skills.length === 2, 'the second change');
  let now = await row();
  assert.equal(now.category, 'Marketing', 'the public profile waits for the review');
  assert.equal(now.pending_change.category, 'IT & Tech', 'the second save keeps the first change');

  // After approval the filter finds the profile; the plan and the other details are untouched.
  await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'talent', p_id: (await b.sql('select id from public.talent_profiles'))[0].id, p_approve: true, p_note: null });
  now = await row();
  assert.deepEqual([now.category, now.skills, now.plan, now.status, now.pending_change, now.details.availability], ['IT & Tech', ['Programming', 'Digital strategy'], 'premium60', 'approved', null, 'Immediately']);

  // Back returns to the board, and the request form can still be reached from the dashboard.
  await page.goBack();
  await page.waitForSelector('#view-talent-board.active');
  await page.click('#tb-update-profile-btn');
  await page.click(form + ' ~ p [data-view="update-talent"]');
  await page.waitForSelector('#view-update-talent.active');
  assert.deepEqual([...errors, ...v.errors], []);
  await page.context().close(); await v.page.context().close();
});

test('the full talent form starts from the saved profile: only what is changed changes, a draft is kept, and nobody else sees it', async () => {
  const b = await makeBackend();
  const work = [{ role: 'Assistant', company: 'Example Ltd', period: '2020 – 2022', description: 'A made-up job & its "text".', achievements: ['One made-up result'] },
    { role: 'Manager', company: 'Sample Ltd', period: '2022 – Present', description: 'Another made-up job.', achievements: [] }];
  const project = (title) => ({ title, category: '', role: 'Lead', description: 'A made-up project.', technologies: ['Figma'], image: '', images: [], liveUrl: '', githubUrl: '', caseStudyUrl: '' });
  const details = { availability: '1 Month', job_type: 'Remote', salary: 'GMD 1', link: 'https://example.test/me', cv_link: '', work,
    education: [{ degree: 'BSc Example', institution: 'Example University', year: '2019', type: 'diploma' }], portfolio: { featured: project('Second'), projects: [project('First')] } };
  const bio = 'A made-up professional summary. '.repeat(40).trim(); // longer than the form used to keep
  await b.sql(`insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, experience_years, bio, skills, email, phone, details, status, approved_at, plan, expires_at)
    values ($1, 'example-person', 'Example Person', 'Undergraduate', 'IT & Tech', 'Farafenni', 7, $2, '{Programming,Drawing,Writing}', 'person@example.test', '+220 0000000', $3, 'approved', now(), 'premium60', now() + interval '60 days')`,
    [PEOPLE.seeker.id, bio, JSON.stringify(details)]);
  const row = async () => (await b.sql('select * from public.talent_profiles'))[0];
  const before = await row();
  const second = '#tpp-workhistory-list .wh-entry:nth-child(2) .wh-description';
  const step = (name) => page.click(`#tp-page-form .steps-bar button:has-text("${name}")`);
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('gamhubjobs_talent_post_draft') || 'null'));

  const { page, errors } = await open(browser, { backend: b.handle });
  await login(page, PEOPLE.seeker);
  await page.evaluate(() => showView('dashboard'));
  await tab(page, '#ghj-dash-root', 'Talent');
  await page.click('[data-act="full-profile"]');
  await page.waitForSelector('#view-talent-post.active #tp-form-note:has-text("This is your saved profile")');
  assert.equal(await page.textContent('#view-talent-post h1'), 'Edit my profile');
  assert.deepEqual(await page.evaluate(() => ['name', 'title', 'category', 'location', 'experience', 'summary', 'phone', 'salary', 'link'].map((f) => document.getElementById('tpp-' + f).value)),
    ['Example Person', 'Undergraduate', 'IT & Tech', 'Farafenni', '7 years', bio, '+220 0000000', 'GMD 1', 'https://example.test/me']);
  await page.waitForTimeout(600);
  assert.equal(await draft(), null, 'filling in is not a draft');
  await page.screenshot({ path: `${ARTIFACTS}/full-profile-start.png` });

  // Every step is open at once.
  await step('Experience');
  assert.equal(await page.locator('#tpp-workhistory-list .wh-entry').count(), 2);
  await page.fill(second, 'The corrected text.');
  await page.screenshot({ path: `${ARTIFACTS}/full-profile-work.png` });
  await until(draft, 'the draft');

  // Opened again before it was sent: the unfinished change is still there, with the way back to the saved profile.
  await page.reload();
  await page.waitForSelector('#tp-form-note:has-text("changes you had not sent yet")');
  assert.equal(await page.inputValue(second), 'The corrected text.');
  await page.click('#tp-form-note button');
  assert.equal(await page.inputValue(second), 'Another made-up job.');

  // One thing is changed and saved: no payment, and everything else stays.
  await step('Experience');
  await page.fill(second, 'The corrected text.');
  await page.evaluate(() => sessionStorage.setItem('ghj_share_unlock_used', '1')); // the sharing rule has its own test
  await step('Files and submit');
  await page.waitForSelector('#submit-talent-direct-btn:has-text("Save my changes")');
  await page.locator('#submit-talent-direct-btn').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${ARTIFACTS}/full-profile-save.png` });
  await page.click('#submit-talent-direct-btn');
  await page.waitForSelector('#tp-direct-success h3:has-text("Your changes are saved")');
  const now = await row();
  assert.deepEqual(now.details, before.details, 'the public profile waits for the review');
  assert.deepEqual(now.pending_change.details, { ...details, work: [work[0], { ...work[1], description: 'The corrected text.' }] }, 'only the corrected text differs');
  for (const k of ['full_name', 'headline', 'category', 'location', 'experience_years', 'bio', 'skills', 'email', 'phone']) assert.deepEqual(now.pending_change[k], before[k], k + ' is as it was');
  assert.deepEqual([now.plan, String(now.expires_at), now.awaiting_plan], ['premium60', String(before.expires_at), null]);
  assert.equal((await b.sql('select count(*)::int n from public.payments'))[0].n, 0, 'nothing to pay');

  // The next change starts from the one that waits for review. Removing a skill is a change too.
  await page.evaluate(() => tbShowPostForm());
  await page.waitForSelector('#tp-form-note:has-text("with the changes that wait for review")');
  assert.equal(await page.inputValue(second), 'The corrected text.');
  await step('Skills');
  await page.click('#tpp-skills-list .skill-entry:nth-child(3) .btn-remove');
  await until(async () => (await draft())?.skills.length === 2, 'the draft without the skill');
  await page.setInputFiles('#tp-cv-picker-input', PDF);
  await page.waitForSelector('#tp-cv-picker .ghj-up-list:has-text("my-cv.pdf")', { state: 'attached' });

  // Signed out: the form is empty again, and the next person does not get the draft. The owner does.
  const signOut = async () => { await page.evaluate(async () => { await supabaseClient.auth.signOut(); }); await page.waitForFunction(() => !currentUser && !document.getElementById('tpp-name').value); };
  await signOut();
  assert.equal(await page.isVisible('#tp-form-note'), false);
  assert.equal(await page.locator('#tp-cv-picker .ghj-up-list:has-text("my-cv.pdf")').count(), 0, 'the chosen file is gone too');
  await login(page, PEOPLE.employer);
  await page.evaluate(() => tbShowPostForm());
  await page.waitForTimeout(900);
  assert.deepEqual(await page.evaluate(() => ['name', 'email', 'phone', 'summary'].map((f) => document.getElementById('tpp-' + f).value)), ['', '', '', '']);
  assert.equal(await page.textContent('#view-talent-post h1'), 'Post my profile');
  await signOut();
  await login(page, PEOPLE.seeker);
  await page.evaluate(() => tbShowPostForm());
  await page.waitForSelector('#tp-form-note:has-text("changes you had not sent yet")');
  assert.equal(await page.locator('#tpp-skills-list .skill-entry').count(), 2);

  // A new photo that still waits for review is kept by a save without a photo.
  const photo = `https://whrlhlssojgpbcwregmf.supabase.co/storage/v1/object/public/public-media/${PEOPLE.seeker.id}/waiting.png`;
  await b.as(PEOPLE.seeker.id, `insert into storage.objects (bucket_id, name, metadata) values ('public-media', $1, '{"mimetype":"image/png","size":2048}')`, [PEOPLE.seeker.id + '/waiting.png']);
  await b.sql(`update public.talent_profiles set pending_change = pending_change || jsonb_build_object('photo_url', $1::text)`, [photo]);
  await page.evaluate(() => sessionStorage.setItem('ghj_share_unlock_used', '1'));
  await step('Files and submit');
  await page.click('#submit-talent-direct-btn');
  await page.waitForSelector('#tp-direct-success h3:has-text("Your changes are saved")');
  const last = (await row()).pending_change;
  assert.deepEqual([last.photo_url, last.skills], [photo, ['Programming', 'Drawing']]);
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('the full talent form for a plan that ended: no free renewal, a paid plan leads to payment; "Less than 1 year" is kept; it fits a phone', async () => {
  const b = await makeBackend();
  await b.sql(`insert into public.talent_profiles (owner_id, slug, full_name, headline, category, bio, skills, email, experience_years, details, status, approved_at, plan, expires_at)
    values ($1, 'example-person', 'Example Person', 'Undergraduate', 'Marketing', $2, '{Programming}', 'person@example.test', 0, '{}', 'approved', '2026-12-01', 'free', '2026-12-08')`,
    [PEOPLE.seeker.id, 'A made-up professional summary. '.repeat(5)]);
  const { page, errors } = await open(browser, { backend: b.handle, mobile: true });
  await login(page, PEOPLE.seeker);
  await page.evaluate(() => { freeListingRecordUsage('talent'); tbShowPostForm(); });
  await page.waitForSelector('#tp-form-note:has-text("Your plan has ended")');
  assert.equal(await page.inputValue('#tpp-experience'), 'Less than 1 year');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
  await page.screenshot({ path: `${ARTIFACTS}/full-profile-phone.png` });
  await page.evaluate(() => sessionStorage.setItem('ghj_share_unlock_used', '1')); // the sharing rule has its own test
  await page.click('#tp-page-form .steps-bar button >> nth=4');
  await page.click('#submit-talent-direct-btn');
  await page.waitForTimeout(500);
  assert.equal((await b.sql('select pending_change from public.talent_profiles'))[0].pending_change, null, 'the free plan is not given twice');
  await page.click('#tb-plan-cards .plan-card[data-plan="premium30"]');
  await page.waitForSelector('#submit-talent-direct-btn:has-text("Continue to payment")');
  await page.click('#submit-talent-direct-btn');
  await page.waitForSelector('#tp-direct-success h3:has-text("Pay to submit your talent profile")');
  const [p] = await b.sql('select awaiting_plan, pending_change from public.talent_profiles');
  assert.deepEqual([p.awaiting_plan, p.pending_change.experience_years], ['premium30', 0]);
  assert.deepEqual(errors, []);
  await page.context().close();
});

test('"Update your company" and "Change a posted job" open the owner\'s own forms; the lists match the filter; a second change is never lost silently', async () => {
  const b = await makeBackend();
  const { page, errors } = await open(browser, { backend: b.handle });
  const form = '[data-form=company]', values = (sel) => page.$$eval(sel + ' option', (o) => o.map((x) => x.value).filter(Boolean));
  const press = async (view, button) => { await page.evaluate((v) => showView(v), view); await page.click(button); };

  // Without a company or a job in the account: the request forms, which point to the dashboard.
  await login(page, PEOPLE.employer);
  await press('companies', '#co-update-company-btn');
  await page.waitForSelector('#view-update-company.active .form-subtitle a[href="/dashboard?tab=company"]');
  await press('employer', '#ep-update-job-btn');
  await page.waitForSelector('#view-update-job.active .form-subtitle a[href="/dashboard?tab=jobs"]');

  await b.sql(`insert into public.companies (owner_id, slug, name, industry, location, website, description, status, approved_at, plan, expires_at)
    values ($1, 'example-ltd', 'Example Ltd', 'Trading (old name)', 'Banjul', 'https://example.test', 'A made-up company.', 'approved', now(), 'premium60', now() + interval '60 days')`, [PEOPLE.employer.id]);
  const row = async () => (await b.sql('select id, industry, location, website, logo_url, status, plan, pending_change from public.companies'))[0];
  const job = await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: 'Clerk', company: 'Example Ltd', email: 'hr@example.test', location: 'Banjul', category: 'Finance', description: 'A made-up job.', application_mode: 'both', plan: 'free' } });
  await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'job', p_id: job.id, p_approve: true, p_note: null });
  await page.evaluate(() => GHJPlatform.resetAccount());

  // The company: the owner's form, with the filter's names; a name typed in earlier stays.
  await press('companies', '#co-update-company-btn');
  await page.waitForSelector('#view-dashboard.active ' + form);
  assert.equal(new URL(page.url()).search, '?tab=company');
  assert.deepEqual(await values(form + ' [name=industry]'), ['Trading (old name)', ...await values('#co-industry')]);
  assert.deepEqual(await values(form + ' [name=location]'), await values('#co-location'));
  const save = async (check, what) => { await page.click(form + ' [type=submit]'); await until(async () => { const p = (await row()).pending_change; return p && check(p); }, what); await page.waitForSelector('.toast:has-text("Saved. Our team reviews it")'); };
  await page.selectOption(form + ' [name=industry]', 'Banking & Finance');
  await page.fill(form + ' [name=website]', '');
  await save((p) => p.industry === 'Banking & Finance', 'the first change');
  await until(async () => (await page.inputValue(form + ' [name=industry]')) === 'Banking & Finance', 'the form shows what was written last');
  assert.equal(await page.inputValue(form + ' [name=website]'), '', 'a field the owner emptied stays empty');
  await page.selectOption(form + ' [name=location]', 'Serrekunda');
  await save((p) => p.location === 'Serrekunda', 'the second change');
  assert.equal((await row()).pending_change.industry, 'Banking & Finance', 'the second save keeps the first change');
  assert.equal((await row()).industry, 'Trading (old name)', 'the public page waits for the review');
  await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'company', p_id: (await row()).id, p_approve: true, p_note: null });
  const now = await row();
  assert.deepEqual([now.industry, now.location, now.website, now.plan, now.status, now.pending_change], ['Banking & Finance', 'Serrekunda', null, 'premium60', 'approved', null]);

  // Everyone can now find it with the filters, and the built-in companies too.
  const v = await open(browser, { backend: b.handle });
  await v.page.evaluate(() => showView('companies'));
  const shown = async (industry, place, name) => { await v.page.selectOption('#co-industry', industry); await v.page.selectOption('#co-location', place); await v.page.waitForSelector(`#co-grid :text("${name}")`); };
  await shown('Banking & Finance', 'Serrekunda', 'Example Ltd');
  await shown('NGO / Development', 'The Gambia (Nationwide)', 'World Food Programme');
  await shown('Energy & Utilities', 'Kanifing', 'NAWEC Gambia');
  await shown('NGO / Development', 'Serrekunda', 'SOS Children');

  // The job: its own Edit button, and a warning before waiting changes are replaced.
  await press('employer', '#ep-update-job-btn');
  await page.waitForSelector('#view-dashboard.active #job-' + job.id + ' [data-act="edit-job"]');
  const edit = async () => { await page.click('#job-' + job.id + ' [data-act="edit-job"]'); await page.waitForSelector('[name=salary]'); return page.isVisible('text=You already have changes waiting for review.'); };
  assert.equal(await edit(), false, 'no warning when nothing waits');
  await page.fill('[name=salary]', 'D10,000');
  await page.click('.ghj-pf-form button[type=submit]:has-text("Save"):visible');
  await page.waitForSelector('#job-' + job.id + ' :text("Your changes are waiting for review.")');
  assert.equal(await edit(), false, 'nothing is replaced');
  assert.equal(await page.isVisible('text=You have changes waiting for review.'), true);
  assert.equal(await page.inputValue('[name=salary]'), 'D10,000', 'the form starts from the waiting change');
  await page.fill('[name=location]', 'Bakau');
  await page.click('.ghj-pf-form button[type=submit]:has-text("Save"):visible');
  await until(async () => { const p = (await b.sql('select pending_change from public.jobs where id = $1', [job.id]))[0].pending_change; return p.location === 'Bakau' && p.salary === 'D10,000' && !('pending_change' in p); }, 'both job changes wait together');
  assert.deepEqual([...errors, ...v.errors], []);
  await page.context().close(); await v.page.context().close();
});
