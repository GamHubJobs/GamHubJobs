// "Submit directly on GamHub Jobs" (js/ghj-direct.js) in a real Chrome, against the real platform SQL, including
// 10_direct_submissions.sql. Each test checks what reached the database and storage, not only what the page says.
// Fictional people, files and data only.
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
function answer(page, replies) {
  page.on('dialog', (d) => { const next = replies.shift(); return next === false ? d.dismiss() : d.accept(next === true || next === undefined ? undefined : String(next)); });
}
async function fillJob(page, title = 'Direct Accountant') {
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
/** Paid Premium job posts, ready to use: a logo and files come with Premium only. */
const givePosts = (b) => b.sql(`insert into public.job_credits (user_id, plan, total) values ($1, 'premium60', 5)`, [PEOPLE.employer.id]);
/** The lock on a picker offers Premium; pressing it selects the Premium card and opens the picker. */
async function choosePremium(page, picker) {
  await reach(page, picker);
  assert.equal(await page.isDisabled(`${picker}-input`), true, 'locked without Premium');
  await page.click(`${picker} [data-direct="choose-premium"]`);
  await page.waitForFunction((s) => !document.querySelector(s + '-input').disabled, picker);
}
// The smallest real files of each type (checked by their first bytes, as the page does).
const PNG = { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' +
  '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex') };
const PDF = { name: 'job-description.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% made-up test file\n%%EOF\n') };
const FAKE = { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('this is not really a picture') };
const BIG = { name: 'huge.png', mimeType: 'image/png', buffer: Buffer.concat([PNG.buffer, Buffer.alloc(2.5 * 1024 * 1024)]) };

/** The page title and the message can be seen, not hidden under the top bar. */
async function titleInView(page, view, box) {
  // On a phone the top bar slides away while scrolling down, and back again at the top.
  await page.waitForFunction(() => window.scrollY === 0 && document.getElementById('navbar').getBoundingClientRect().top >= 0);
  const r = await page.evaluate(([v, b]) => {
    const bar = [...document.querySelectorAll('nav, header')].filter((e) => getComputedStyle(e).position === 'fixed' && e.offsetWidth > innerWidth / 2 && e.offsetHeight < 120 && e.getBoundingClientRect().top <= 0).map((e) => e.getBoundingClientRect().bottom);
    const title = [...document.querySelectorAll(v + ' h1, ' + v + ' h2')].find((e) => e.offsetParent);
    return { bar: Math.max(0, ...bar), title: title.getBoundingClientRect().top, box: document.querySelector(b).getBoundingClientRect().top, high: innerHeight, wide: document.documentElement.scrollWidth - innerWidth };
  }, [view, box]);
  assert.ok(r.bar > 0 && r.title >= r.bar, 'the title is below the top bar: ' + JSON.stringify(r));
  assert.ok(r.box < r.high && r.wide <= 0, 'the message is on the screen: ' + JSON.stringify(r));
}

test('a company submits a job directly: logo and file uploaded, a reference shown only after the database confirms, no WhatsApp', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page);

  // Wrong files are refused beside the picker, before anything is sent.
  await givePosts(b);
  await choosePremium(emp.page, '#pj-logo-picker');
  await emp.page.setInputFiles('#pj-logo-picker-input', FAKE);
  await emp.page.waitForSelector('#pj-logo-picker .ghj-up-error:has-text("PNG, JPG or WebP")');
  await emp.page.setInputFiles('#pj-logo-picker-input', BIG);
  await emp.page.waitForSelector('#pj-logo-picker .ghj-up-error:has-text("larger than 2 MB")');
  assert.equal((await b.sql(`select count(*)::int n from storage.objects`))[0].n, 0, 'nothing uploaded on choosing');

  await emp.page.setInputFiles('#pj-logo-picker-input', PNG);
  await emp.page.setInputFiles('#pj-files-picker-input', PDF);
  await emp.page.waitForSelector('#pj-logo-picker .ghj-up-list img');
  await emp.page.waitForSelector('#prev-logo-wrap img'); // the live preview shows the logo
  await emp.page.waitForSelector('#pj-files-picker .ghj-up-list:has-text("job-description.pdf")');
  await emp.page.screenshot({ path: `${ARTIFACTS}/direct-job-form.png`, fullPage: false });
  await reach(emp.page, '#submit-job-direct-btn');

  // Two quick clicks: one job.
  await emp.page.click('#submit-job-direct-btn');
  await emp.page.click('#submit-job-direct-btn', { force: true }).catch(() => {});
  await emp.page.waitForSelector('#pj-direct-success.show');
  const ref = (await emp.page.textContent('#pj-direct-ref')).trim();
  assert.match(ref, /^JOB-[0-9A-F]{8}$/);
  assert.equal(await emp.page.isVisible('#post-job-form'), false);
  assert.equal(emp.opened.filter((u) => /wa\.me|mailto:/.test(u)).length, 0, 'WhatsApp and email were not needed');

  const jobs = await b.sql(`select id, logo_url, owner_id, approved, category from public.jobs where title = 'Direct Accountant'`);
  assert.equal(jobs[0].category, 'Finance', 'the job field the employer chose');
  assert.equal(jobs.length, 1, 'one job, not two');
  assert.equal(jobs[0].owner_id, PEOPLE.employer.id);
  assert.equal(jobs[0].approved, false, 'reviewed before it is public');
  assert.match(jobs[0].logo_url, new RegExp(`/storage/v1/object/public/public-media/${PEOPLE.employer.id}/`));
  const files = await b.sql(`select d.file_name, d.kind, d.mime_type from public.job_attachments x join public.documents d on d.id = x.document_id where x.job_id = $1`, [jobs[0].id]);
  assert.deepEqual(files, [{ file_name: 'job-description.pdf', kind: 'job_attachment', mime_type: 'application/pdf' }]);
  assert.equal((await b.sql(`select count(*)::int n from storage.objects`))[0].n, 2, 'the logo and the file, nothing left over');
  await emp.page.screenshot({ path: `${ARTIFACTS}/direct-job-success.png`, fullPage: false });

  // The dashboard shows the reference, the logo and the file.
  await emp.page.click('#pj-direct-success [data-act="go-dashboard"]');
  await emp.page.click('#ghj-dash-root .ghj-pf-tab:has-text("My jobs")');
  await emp.page.waitForSelector(`#ghj-dash-panel :text("${ref}")`);
  assert.equal(await emp.page.isVisible('#ghj-dash-panel img.ghj-pf-thumb'), true);
  assert.equal(await emp.page.isVisible('#ghj-dash-panel button:has-text("job-description.pdf")'), true);

  // Editing offers the same job fields, with the present one chosen.
  await emp.page.click('#ghj-dash-panel [data-act="edit-job"]');
  assert.equal(await emp.page.inputValue('#ghj-in-category'), 'Finance');
  await emp.page.selectOption('#ghj-in-category', 'Administration');
  await emp.page.click('form:has(#ghj-in-category) [type=submit]');
  await emp.page.waitForSelector('#ghj-in-category', { state: 'detached' });
  assert.equal((await b.sql(`select category from public.jobs where id = $1`, [jobs[0].id]))[0].category, 'Administration');
  assert.deepEqual(emp.errors, []);
});

test('the administrator previews the logo and file, asks for corrections; the company corrects; then approves', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page, 'Correct Me Clerk');
  await givePosts(b);
  await choosePremium(emp.page, '#pj-logo-picker');
  await emp.page.setInputFiles('#pj-logo-picker-input', PNG);
  await emp.page.setInputFiles('#pj-files-picker-input', PDF);
  await reach(emp.page, '#submit-job-direct-btn');
  await emp.page.click('#submit-job-direct-btn');
  await emp.page.waitForSelector('#pj-direct-success.show');
  const ref = (await emp.page.textContent('#pj-direct-ref')).trim();

  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await adm.page.click('#ghj-admin-root .ghj-pf-tab:has-text("Jobs")');
  const card = `.ghj-pf-admin-card:has-text("${ref}")`;
  await adm.page.waitForSelector(`${card} img.ghj-pf-thumb`);
  await adm.page.click(`${card} button:has-text("job-description.pdf")`);
  await until(() => adm.opened.some((u) => /\/object\/sign\/private-documents\//.test(u)), 'the administrator opens the file');
  await adm.page.screenshot({ path: `${ARTIFACTS}/direct-admin-review.png`, fullPage: true });
  answer(adm.page, ['Please add the salary range.']);
  await adm.page.click(`${card} button:has-text("Request corrections")`);
  await until(async () => (await b.sql(`select changes_requested from public.jobs where title = 'Correct Me Clerk'`))[0].changes_requested, 'corrections requested');

  await emp.page.click('#pj-direct-success [data-act="go-dashboard"]');
  await emp.page.click('#ghj-dash-root .ghj-pf-tab:has-text("My jobs")');
  await emp.page.waitForSelector('#ghj-dash-panel :text("Please add the salary range.")');
  await emp.page.click('#ghj-dash-panel button:has-text("Edit")');
  await emp.page.fill('#ghj-pf-modal [name=salary]', 'GMD 12,000 a month');
  await emp.page.click('#ghj-pf-modal button[type=submit]');
  await until(async () => !(await b.sql(`select changes_requested from public.jobs where title = 'Correct Me Clerk'`))[0].changes_requested, 'sent back for review');

  await adm.page.click('#ghj-admin-root .ghj-pf-tab:has-text("Jobs")');
  await adm.page.click(`${card} button:has-text("Approve")`);
  await until(async () => (await b.sql(`select approved from public.jobs where title = 'Correct Me Clerk'`))[0].approved, 'approval');
  const notices = (await b.sql(`select title from public.notifications where user_id = $1 order by created_at`, [PEOPLE.employer.id])).map((n) => n.title);
  assert.deepEqual(notices, ['We received your job: Correct Me Clerk', 'Please correct your job: Correct Me Clerk', 'Your job is live: Correct Me Clerk']);
});

test('a paid plan without credits: saved, waiting for payment, with the order and the payment buttons; nothing public', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page, 'Premium Driver');
  await emp.page.click('#job-plan-cards .plan-card[data-plan="premium30"]');
  await emp.page.waitForSelector('#submit-job-direct-btn:has-text("Continue to payment")');
  await emp.page.click('#submit-job-direct-btn');
  await emp.page.waitForSelector('#pj-direct-success.show :text("Pay to submit your job")');
  await emp.page.waitForSelector('#pj-direct-success :text("Not submitted yet")');
  await titleInView(emp.page, '#view-employer', '#pj-direct-success');
  await emp.page.waitForSelector('#pj-direct-success :text("GMD 2,500")');
  await emp.page.waitForSelector('#pj-direct-success button:has-text("Arrange payment on WhatsApp")');
  const [job] = await b.sql(`select awaiting_payment, approved from public.jobs where title = 'Premium Driver'`);
  assert.deepEqual(job, { awaiting_payment: true, approved: false });
  await emp.page.click('#pj-direct-success button:has-text("Arrange payment on WhatsApp")');
  assert.match(decodeURIComponent(emp.opened.at(-1)), /wa\.me\/2206371941.*Order code: GHJ-.*GMD 2,500/s);
});

test('signed out: the direct button asks to sign in first; a refusal keeps everything typed; no stray uploads', async () => {
  const b = await makeBackend();
  const v = await open(browser, { backend: b.handle });
  await fillJob(v.page, 'Signed Out Job');
  await v.page.evaluate(() => document.querySelector('#job-plan-cards .plan-card[data-plan="premium60"]').click());
  await v.page.click('#submit-job-direct-btn');
  await v.page.waitForSelector('#ghj-auth-overlay.open');
  assert.equal((await b.sql(`select count(*)::int n from public.jobs where title = 'Signed Out Job'`))[0].n, 0);

  // Direct posting switched off by an administrator: a clear message, the form untouched. Switched off before
  // signing in, because the page sends the waiting job by itself a moment after the sign-in.
  await b.sql(`update public.app_settings set value = 'false' where key = 'platform_submissions'`);
  await v.page.evaluate(() => GHJPlatform.settings(true));
  await v.page.setInputFiles('#pj-logo-picker-input', PNG);
  await v.page.fill('#ghj-li-email', PEOPLE.employer.email);
  await v.page.fill('#ghj-li-pw', PASSWORD);
  await v.page.click('#ghj-li-btn');
  await v.page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
  await v.page.waitForSelector('#pj-direct-error:has-text("paused")'); // the waiting job was tried again by itself
  await v.page.click('#submit-job-direct-btn');
  await v.page.waitForSelector('#pj-direct-error:has-text("paused")');
  assert.equal(await v.page.inputValue('#pj-title'), 'Signed Out Job');
  assert.equal(await v.page.isVisible('#post-job-form'), true);
  assert.equal(await v.page.isVisible('#submit-job-btn'), true, 'WhatsApp is still there');
  assert.equal((await b.sql(`select count(*)::int n from storage.objects`))[0].n, 0);

  // A refusal after the upload (the closing date has passed): the uploaded logo is removed again.
  await b.sql(`update public.app_settings set value = 'true' where key = 'platform_submissions'`);
  await v.page.evaluate(() => GHJPlatform.settings(true));
  await v.page.evaluate(() => { const d = document.getElementById('pj-deadline'); d.removeAttribute('min'); d.value = '2001-01-01'; });
  await v.page.click('#submit-job-direct-btn');
  // The page moves back to the step with the closing date and says what is wrong beside it.
  await v.page.waitForSelector('#pj-deadline[aria-invalid=true]');
  await v.page.waitForSelector('#post-job-form .step:not([hidden]) :text("closing date has already passed")');
  assert.equal((await b.sql(`select count(*)::int n from storage.objects`))[0].n, 0, 'nothing left in storage');
  assert.equal((await b.sql(`select count(*)::int n from public.jobs`))[0].n, 0);
});

test('a company profile is submitted directly with its logo and pictures, and its documents', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await emp.page.evaluate(() => showView('add-company'));
  await emp.page.fill('#ac-name', 'Direct Example Ltd');
  await emp.page.selectOption('#ac-location', { index: 1 });
  await emp.page.fill('#ac-email', 'info@example.test');
  await choosePremium(emp.page, '#ac-logo-picker');
  await emp.page.setInputFiles('#ac-logo-picker-input', PNG);
  await emp.page.setInputFiles('#ac-pictures-picker-input', [{ ...PNG, name: 'office.png' }, { ...PNG, name: 'team.png' }]);
  await emp.page.setInputFiles('#ac-files-picker-input', { ...PDF, name: 'registration.pdf' });
  await reach(emp.page, '#submit-company-direct-btn');
  await emp.page.click('#submit-company-direct-btn');
  await emp.page.waitForSelector('#ac-direct-success.show');
  await emp.page.waitForSelector('#ac-direct-success h3:has-text("Pay to submit your company profile")');
  await emp.page.waitForSelector('#ac-direct-success button:has-text("Arrange payment on WhatsApp")');
  await titleInView(emp.page, '#view-add-company', '#ac-direct-success');
  const read = async () => (await b.sql(`select id, plan, logo_url, gallery, held_media, status, awaiting_plan from public.companies where name = 'Direct Example Ltd'`))[0];
  let c = await read();
  assert.deepEqual([c.status, c.awaiting_plan], ['pending', 'premium60'], 'kept, not submitted');
  assert.equal(c.logo_url, null, 'not shown before Premium is paid');
  assert.match(c.held_media.logo_url, /public-media/);
  assert.equal(c.held_media.gallery.length, 2);
  // The dashboard shows what is waiting; there is nothing to upload until Premium starts.
  await emp.page.click('#ac-direct-success [data-act="go-dashboard"]');
  await emp.page.click('#ghj-dash-root .ghj-pf-tab:has-text("Company")');
  await emp.page.waitForSelector('#ghj-dash-panel :text("shown when your Premium plan starts")');
  assert.equal(await emp.page.locator('#ghj-co-logo').count(), 0);
  await emp.page.click('#ghj-dash-panel .ghj-pf-note:has-text("Not submitted yet") button:has-text("Pay now")');
  await emp.page.waitForSelector('#ghj-pf-modal :text("GMD 5,000")');
  await emp.page.click('#ghj-pf-modal button:has-text("Later")');
  const [pay] = await b.sql(`select id from public.payments where user_id = $1`, [PEOPLE.employer.id]);
  await b.as(PEOPLE.admin.id, 'select public.admin_confirm_payment($1, $2)', [pay.id, 'WAVE-CO1']);
  c = await read();
  assert.deepEqual([c.plan, c.awaiting_plan], ['premium60', null], 'the payment submits it');
  assert.match(c.logo_url, /public-media/);
  assert.equal(c.gallery.length, 2);
  assert.equal(c.held_media, null);
  await emp.page.evaluate(() => GHJDashboards.renderDashboard('company'));
  await emp.page.waitForSelector('#ghj-co-logo');
  assert.equal(await emp.page.locator('#ghj-dash-panel :text("Not submitted yet")').count(), 0);
  assert.deepEqual(await b.sql(`select file_name, kind from public.documents where owner_id = $1`, [PEOPLE.employer.id]), [{ file_name: 'registration.pdf', kind: 'company_document' }]);
  assert.equal(emp.opened.filter((u) => /wa\.me|mailto:/.test(u)).length, 0);
});

test('on a phone: the direct button comes first, the page does not scroll sideways, and WhatsApp and Email are still offered', async () => {
  const b = await makeBackend();
  const m = await open(browser, { backend: b.handle, mobile: true, url: '/post-a-job' });
  await m.page.waitForSelector('#post-job-form[data-steps] #pj-company');
  const order = await m.page.evaluate(() => [...document.querySelectorAll('#post-job-form .pj-submit-option button')].map((x) => x.id));
  assert.deepEqual(order, ['submit-job-direct-btn', 'submit-job-btn', 'submit-job-gmail-btn']);
  assert.equal(await m.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await m.page.locator('#pj-logo-picker').scrollIntoViewIfNeeded();
  await m.page.screenshot({ path: `${ARTIFACTS}/direct-job-phone.png`, fullPage: false });
});

async function fillTalent(page) {
  await page.evaluate(() => { sessionStorage.setItem('ghj_share_unlock_used', '1'); tbShowPostForm(); });
  await page.waitForSelector('#tp-page-form[data-steps] #tpp-name');
  await page.waitForTimeout(200); // the form restores a draft on the next frames
  await page.fill('#tpp-name', 'Fatou Example');
  await page.fill('#tpp-title', 'Accountant');
  await page.selectOption('#tpp-category', { index: 1 });
  await page.selectOption('#tpp-experience', '5–10 years');
  await reach(page, '#tpp-summary');
  await page.fill('#tpp-summary', 'A made-up professional summary used only by the automated tests. '.repeat(3));
  await reach(page, '#tpp-email');
  await page.fill('#tpp-email', 'fatou@example.test');
  await reach(page, '#submit-talent-direct-btn');
}

test('a talent profile is submitted directly with a photo, a CV and a certificate; the admin sees it; WhatsApp is not needed', async () => {
  const b = await makeBackend();
  const t = await open(browser, { backend: b.handle });
  await login(t.page, PEOPLE.seeker);
  await fillTalent(t.page);
  await choosePremium(t.page, '#tp-photo-picker');
  await t.page.setInputFiles('#tp-photo-picker-input', FAKE);
  await t.page.waitForSelector('#tp-photo-picker .ghj-up-error:has-text("PNG, JPG or WebP")');
  await t.page.setInputFiles('#tp-cv-picker-input', PNG);
  await t.page.waitForSelector('#tp-cv-picker .ghj-up-error:not([hidden])');
  await t.page.setInputFiles('#tp-photo-picker-input', PNG);
  await t.page.setInputFiles('#tp-cv-picker-input', { ...PDF, name: 'my-cv.pdf' });
  await t.page.setInputFiles('#tp-certs-picker-input', { ...PDF, name: 'certificate.pdf' });
  await t.page.waitForSelector('#tp-certs-picker .ghj-up-list:has-text("certificate.pdf")');
  await reach(t.page, '#submit-talent-direct-btn');
  await t.page.click('#submit-talent-direct-btn');
  await t.page.waitForSelector('#tp-direct-success.show');
  await t.page.waitForSelector('#tp-direct-success h3:has-text("Pay to submit your talent profile")');
  await titleInView(t.page, '#view-talent-post', '#tp-direct-success');
  assert.equal(await t.page.isVisible('#tp-page-form'), false);
  assert.equal(t.opened.filter((u) => /wa\.me|mailto:/.test(u)).length, 0);
  const [p] = await b.sql(`select full_name, status, photo_url, held_media, experience_years from public.talent_profiles where owner_id = $1`, [PEOPLE.seeker.id]);
  assert.equal(p.full_name, 'Fatou Example');
  assert.equal(p.status, 'pending');
  assert.equal(p.experience_years, 5, '"5–10 years" is 5, not 510 cut to 60');
  assert.equal(p.photo_url, null, 'not shown before Premium is paid');
  assert.match(p.held_media.photo_url, new RegExp(`/public-media/${PEOPLE.seeker.id}/`));
  assert.deepEqual((await b.sql(`select kind from public.documents where owner_id = $1 order by kind`, [PEOPLE.seeker.id])).map((d) => d.kind), ['certificate', 'cv']);
  assert.deepEqual(t.errors, []);
  await t.ctx.close();

  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await adm.page.click('#ghj-admin-root .ghj-pf-tab:has-text("Talent")');
  await adm.page.waitForSelector('#ghj-admin-panel :text("Fatou Example")');
  assert.equal(await adm.page.isVisible('#ghj-admin-panel button:has-text("certificate.pdf")'), true);
  assert.equal(await adm.page.isVisible('#ghj-admin-panel :text("Not submitted yet")'), true);
  assert.equal(await adm.page.locator('#ghj-admin-panel button:has-text("Approve")').count(), 0, 'nothing to approve before it is paid');
  assert.deepEqual(adm.errors, []);
  await adm.ctx.close();
});

test('a free credit earned with videos pays for the profile in the form itself, and no payment is left open', async () => {
  const b = await makeBackend();
  await b.sql(`insert into public.talent_credits (user_id, source, plan) values ($1, 'correction', 'premium30')`, [PEOPLE.seeker.id]);
  const t = await open(browser, { backend: b.handle });
  await login(t.page, PEOPLE.seeker);
  await fillTalent(t.page);
  await t.page.click('#tb-plan-cards .plan-card[data-plan="premium30"]');
  await t.page.click('#submit-talent-direct-btn');
  await t.page.waitForSelector('#tp-free-credit:has-text("You have 1 free talent listing credit")');
  await t.page.screenshot({ path: `${ARTIFACTS}/direct-talent-credit.png` });
  await t.page.click('#tp-free-credit [data-act="use-credit"]');
  await t.page.waitForSelector('#view-dashboard.active #ghj-dash-panel .ghj-pf-badge');
  assert.deepEqual(await b.sql(`select plan, status, awaiting_plan from public.talent_profiles where owner_id = $1`, [PEOPLE.seeker.id]), [{ plan: 'premium30', status: 'pending', awaiting_plan: null }]);
  assert.deepEqual(await b.sql(`select status from public.payments where user_id = $1`, [PEOPLE.seeker.id]), [{ status: 'cancelled' }]);
  assert.deepEqual(t.errors, []);
});

test('the sharing rule for talent profiles still applies to the direct button, and WhatsApp still works', async () => {
  const b = await makeBackend();
  const t = await open(browser, { backend: b.handle });
  await login(t.page, PEOPLE.seeker);
  await fillTalent(t.page);
  await t.page.evaluate(() => sessionStorage.removeItem('ghj_share_unlock_used'));
  await t.page.click('#submit-talent-direct-btn');
  await t.page.waitForSelector('#ghj-unlock-overlay');
  assert.equal((await b.sql(`select count(*)::int n from public.talent_profiles`))[0].n, 0, 'nothing sent before the rule is met');
  await t.page.evaluate(() => { document.getElementById('ghj-unlock-overlay').remove(); sessionStorage.setItem('ghj_share_unlock_used', '1'); });
  await t.page.click('#tp-submit-btn');
  await t.page.waitForSelector('#tp-wa-link', { state: 'visible' });
  assert.match(await t.page.getAttribute('#tp-wa-link', 'href'), /^https:\/\/wa\.me\/2206371941\?text=.*Fatou/);
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('an update request is sent directly, reaches the admin with its reference, and the answer comes back', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await emp.page.evaluate(() => showView('update-job'));
  await emp.page.click('#upd-job-direct-btn');
  assert.equal((await b.sql(`select count(*)::int n from public.service_requests`))[0].n, 0, 'an empty form is not sent');
  await emp.page.fill('#upd-job-idf-title', 'Marketing Manager');
  await emp.page.fill('#upd-job-idf-company', 'Example Ltd');
  await emp.page.click('#upd-job-chip-salary');
  await emp.page.fill('#upd-job-field-salary', 'GMD 30,000');
  await emp.page.click('#upd-job-direct-btn');
  await emp.page.waitForSelector('#upd-job-direct-success.show');
  const ref = /REQ-[0-9A-F]{8}/.exec(await emp.page.textContent('#upd-job-direct-success'))[0];
  const [r] = await b.sql(`select service, message from public.service_requests`);
  assert.equal(r.service, 'update_job');
  assert.match(r.message, /Marketing Manager[\s\S]*Salary \(new version\):\nGMD 30,000/);
  await emp.page.click('[data-direct="another-update"]');
  assert.equal(await emp.page.isVisible('#upd-job-form'), true);
  assert.equal(await emp.page.inputValue('#upd-job-idf-title'), '');

  const adm = await open(browser, { backend: b.handle });
  answer(adm.page, ['Salary changed.']);
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await adm.page.click('#ghj-admin-root .ghj-pf-tab:has-text("Service requests")');
  await adm.page.waitForSelector(`#ghj-admin-panel :text("${ref}")`);
  await adm.page.click('#ghj-admin-panel button:has-text("Mark done")');
  await until(async () => (await b.sql(`select status from public.service_requests`))[0].status === 'done', 'request done');
  assert.equal((await b.sql(`select count(*)::int n from public.notifications where user_id = $1 and title = 'Your job update request: done'`, [PEOPLE.employer.id]))[0].n, 1);
  assert.deepEqual([...emp.errors, ...adm.errors], []);
  await emp.ctx.close(); await adm.ctx.close();
});

test('a request to change a talent profile needs no shares, on the website or on WhatsApp', async () => {
  const b = await makeBackend();
  const t = await open(browser, { backend: b.handle });
  await login(t.page, PEOPLE.seeker);
  const fill = async () => {
    await t.page.fill('#upd-tal-idf-name', 'Fatou Example');
    await t.page.click('#upd-tal-chip-title');
    await t.page.fill('#upd-tal-field-title', 'Senior Accountant');
  };
  await t.page.evaluate(() => showView('update-talent'));
  await fill();
  await t.page.click('#upd-tal-direct-btn');
  await t.page.waitForSelector('#upd-tal-direct-success.show');
  assert.equal((await b.sql(`select service from public.service_requests`))[0].service, 'update_talent');
  await t.page.click('[data-direct="another-update"]');
  await fill();
  await t.page.click('[onclick="ghjUpdSubmit(\'talent\')"]');
  await t.page.waitForSelector('#upd-tal-success.show');
  assert.equal(t.opened.filter((u) => /wa\.me\/2206371941/.test(u)).length, 1);
  assert.equal(await t.page.locator('#ghj-unlock-overlay').count(), 0);
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

for (const type of ['company', 'talent']) {
  test(`phone: the ${type} update page and form put the direct button first, without sideways scrolling`, async () => {
    const b = await makeBackend();
    const m = await open(browser, { backend: b.handle, mobile: true });
    await login(m.page, PEOPLE.employer);
    for (const [view, direct, wa] of [[`update-${type}`, `#upd-${type === 'company' ? 'co' : 'tal'}-direct-btn`, `[onclick="ghjUpdSubmit('${type}')"]`], ['talent-post', '#submit-talent-direct-btn', '#tp-submit-btn']]) {
      await m.page.evaluate((v) => showView(v), view);
      if (view === 'talent-post') await fillTalent(m.page);
      const a = await m.page.locator(direct).boundingBox();
      const w = await m.page.locator(wa).boundingBox();
      assert.ok(a.y < w.y, `${view}: direct first`);
      assert.ok(await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${view}: no sideways scroll`);
    }
    await m.ctx.close();
  });
}

test('approved companies and profiles appear on the public pages; pending ones do not; typed content stays harmless; a message reaches the person', async () => {
  const b = await makeBackend();
  const pic = (u, n) => `https://whrlhlssojgpbcwregmf.supabase.co/storage/v1/object/public/public-media/${u}/${n}`;
  await b.sql(`insert into public.companies (owner_id, slug, name, industry, description, website, logo_url, gallery, status, approved_at, plan)
    values ($1, 'river-example', 'River Example Ltd', 'Banking', 'A made-up company.', 'https://river.example', $2, array[$3], 'approved', now(), 'premium60')`,
  [PEOPLE.employer.id, pic(PEOPLE.employer.id, 'logo.png'), pic(PEOPLE.employer.id, 'office.png')]);
  await b.sql(`insert into public.companies (owner_id, slug, name, status) values ($1, 'hidden-example', 'Pending Example Ltd', 'pending')`, [PEOPLE.admin.id]);
  const job = await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: 'River Clerk', company: 'River Example Ltd', email: 'hr@example.test', location: 'Banjul', description: 'A made-up job.', application_mode: 'both', plan: 'free' } });
  await b.sql(`update public.jobs set approved = true, expires_at = '2027-06-01' where id = $1`, [job.id]);
  const details = { availability: '<img src=x onerror=alert(1)>', link: 'javascript:alert(1)', cv_link: 'https://cv.example/x', work: [{ role: 'Clerk', company: { a: 1 }, logo: 'https://tracker.example/x.png', achievements: 'not a list' }], education: 'nonsense',
    portfolio: { featured: { title: 'Books', images: ['https://tracker.example/y.png'], liveUrl: 'javascript:alert(2)' }, projects: 'nonsense' } };
  // The database refuses such links since 21_abuse_limits.sql. Here the page must be safe without that help.
  await b.sql('alter table public.talent_profiles disable trigger ghj_talent_safe_links');
  await b.sql(`insert into public.talent_profiles (owner_id, slug, full_name, headline, bio, skills, experience_years, email, details, status, approved_at)
    values ($1, 'fatou-example', 'Fatou <b>Example</b>', 'Accountant', 'A made-up person.', '{Excel}', 5, 'private@example.test', $2, 'approved', now())`, [PEOPLE.seeker.id, JSON.stringify(details)]);

  // A shared company link opens straight away, although the list is still loading.
  // Its jobs arrive last here: the page must still show them.
  const jobsLate = async (r, req, u, cors) => {
    if (u.pathname === '/rest/v1/jobs') await new Promise((done) => setTimeout(done, 1500));
    return b.handle(r, req, u, cors);
  };
  const v = await open(browser, { backend: jobsLate, url: '/company/river-example' });
  await v.page.waitForSelector('#view-company-profile.active #cop-name:text("River Example Ltd"), #cop-name:visible:text("River Example Ltd")');
  assert.equal(await v.page.locator('#cop-gallery img').count(), 1);
  assert.match(await v.page.textContent('#cop-chips'), /Premium.*1 open position/);
  await v.page.evaluate(() => showView('companies'));
  await v.page.waitForSelector('#co-grid :text("River Example Ltd")');
  assert.equal(await v.page.locator('#co-grid :text("Pending Example Ltd")').count(), 0);

  await v.page.evaluate(() => showView('talent-board'));
  const card = v.page.locator('#tb-profile-grid .tb-card', { hasText: 'Fatou <b>Example</b>' });
  await card.waitFor();
  await card.click();
  await v.page.waitForSelector('#tp-profile-name:visible');
  const page = await v.page.innerHTML('#view-talent-profile');
  assert.doesNotMatch(page, /javascript:|tracker\.example|<img src="x"|private@example/);
  assert.match(page, /https:\/\/cv\.example\/x/);

  // Signed out: asked to sign in. Then the message is delivered.
  await v.page.click('#tp-profile-actions button:has-text("Send a Message")');
  await v.page.waitForSelector('#ghj-auth-overlay.open');
  await v.page.fill('#ghj-li-email', PEOPLE.employer.email);
  await v.page.fill('#ghj-li-pw', PASSWORD);
  await v.page.click('#ghj-li-btn');
  await v.page.waitForSelector('#ghj-talent-msg');
  await v.page.fill('#ghj-talent-msg', 'We would like to talk to you about a position.');
  await v.page.click('button:has-text("Send message")');
  await until(async () => (await b.sql(`select count(*)::int n from public.notifications where user_id = $1 and kind = 'message'`, [PEOPLE.seeker.id]))[0].n === 1, 'the message');
  assert.deepEqual(v.errors, []);
  await v.ctx.close();

  // A link to a profile that is not there still says so and shows the list.
  const g = await open(browser, { backend: b.handle, url: '/talent/not-there' });
  await g.page.waitForSelector('#tb-profile-grid .tb-card');
  await g.ctx.close();
});

test('payment first, on a phone and a computer: the title and message are in view; going back and choosing Free submits it', async () => {
  for (const mobile of [true, false]) {
    const b = await makeBackend();
    const t = await open(browser, { backend: b.handle, mobile });
    const shot = (name) => t.page.screenshot({ path: `${ARTIFACTS}/${name}-${mobile ? 'phone' : 'computer'}.png` });
    await login(t.page, PEOPLE.seeker);
    await fillTalent(t.page);
    assert.match(await t.page.textContent('#submit-talent-direct-btn'), /Submit directly on GamHub Jobs/);
    await t.page.click('#tb-plan-cards .plan-card[data-plan="premium30"]');
    await t.page.waitForSelector('#submit-talent-direct-btn:has-text("Continue to payment")');
    await t.page.click('#submit-talent-direct-btn');
    await t.page.waitForSelector('#tp-direct-success.show h3:has-text("Pay to submit your talent profile")');
    await titleInView(t.page, '#view-talent-post', '#tp-direct-success');
    const pay = await t.page.locator('#tp-direct-success .ghj-direct-pay button').first().boundingBox();
    assert.ok(pay.y + pay.height < (await t.page.evaluate(() => innerHeight)) - (mobile ? 56 : 0), 'the payment button is on the first screen');
    await t.page.waitForTimeout(700); await shot('pay');
    const read = async () => (await b.sql('select status, awaiting_plan from public.talent_profiles'))[0];
    assert.deepEqual(await read(), { status: 'pending', awaiting_plan: 'premium30' });

    await t.page.click('#tp-direct-success button:has-text("Change the plan or the details")');
    await t.page.click('#tb-plan-cards .plan-card[data-plan="free"]');
    await t.page.waitForSelector('#submit-talent-direct-btn:has-text("Submit directly on GamHub Jobs")');
    await t.page.click('#submit-talent-direct-btn');
    await t.page.waitForSelector('#tp-direct-success.show h3:has-text("Profile submitted on GamHub Jobs")');
    assert.match((await t.page.textContent('#tp-direct-ref')).trim(), /^TP-[0-9A-F]{8}$/);
    await titleInView(t.page, '#view-talent-post', '#tp-direct-success');
    await t.page.waitForTimeout(700); await shot('sent');
    assert.deepEqual(await read(), { status: 'pending', awaiting_plan: null });
    assert.deepEqual(t.errors, []);
    await t.ctx.close();
  }
});

test('no page hides its title under the top bar, on a phone or a computer', async () => {
  for (const mobile of [true, false]) {
    const { ctx, page } = await open(browser, { mobile });
    for (const view of ['employer', 'add-company', 'talent-post', 'talent-board', 'companies', 'job-search', 'update-job', 'update-company', 'update-talent', 'career-guide', 'terms', 'privacy']) {
      await page.evaluate((v) => { showView(v); window.scrollTo({ top: 0, behavior: 'instant' }); }, view);
      await page.waitForFunction((v) => {
        const bar = [...document.querySelectorAll('nav, header')].filter((e) => getComputedStyle(e).position === 'fixed' && e.offsetWidth > innerWidth / 2 && e.offsetHeight < 120)[0];
        const title = [...document.querySelectorAll('#view-' + v + ' h1, #view-' + v + ' h2')].find((e) => e.offsetParent);
        return bar && title && title.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom;
      }, view, { timeout: 4000 }).catch(() => assert.fail((mobile ? 'phone: ' : 'computer: ') + view + ' hides its title'));
    }
    if (!mobile) {   // the letter's own buttons and heading can be reached
      await page.evaluate(() => showView('coverletter'));
      await page.waitForTimeout(500);
      assert.ok(await page.evaluate(() => { const p = document.querySelector('.cl-preview-panel'); p.scrollTop = 0; return p.querySelector('.cl-preview-actions').getBoundingClientRect().top >= p.getBoundingClientRect().top; }));
    }
    await ctx.close();
  }
});

test('apply links: web and email links work, anything else is left out even if it reached the database', async () => {
  const b = await makeBackend();
  const { id } = await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: 'Clerk', company: 'Example Ltd', email: 'hr@example.test', location: 'Banjul', description: 'A made-up job.', application_mode: 'both', plan: 'free' } });
  const v = await open(browser, { backend: b.handle });
  for (const [slug, link, want] of [['clerk-web', 'https://apply.example/job', 'https://apply.example/job'], ['clerk-mail', 'mailto:hr@example.test', 'mailto:hr@example.test'], ['clerk-bad', 'javascript:alert(1)', '']]) {
    await b.sql('update public.jobs set approved = true, slug = $2, apply_url = $3, website = $3 where id = $1', [id, slug, link]);
    await v.page.goto('http://app.local/job/' + slug);
    await v.page.waitForSelector('#jd-page-title:text("Clerk")');
    assert.equal(await v.page.evaluate((s) => JOB_LISTINGS.find((j) => j.id === s).applyLink, slug), want);
    assert.doesNotMatch(await v.page.innerHTML('#view-job-details'), /javascript:/);
  }
  assert.deepEqual(v.errors, []);
  await v.ctx.close();
});
