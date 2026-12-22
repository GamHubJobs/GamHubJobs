// "Submit directly on GamHub Jobs" (js/ghj-direct.js) in a real Chrome, against the real platform SQL, including
// 10_direct_submissions.sql. Each test checks what reached the database and storage, not only what the page says.
// Fictional people, files and data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launch, open, ARTIFACTS } from './helpers.mjs';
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
  await page.fill('#pj-title', title);
  await page.fill('#pj-company', 'Example Ltd');
  await page.fill('#pj-email', 'hr@example.test');
  await page.selectOption('#pj-location', { index: 1 });
  await page.fill('#pj-description', 'A made-up job used only by the automated tests. '.repeat(4));
}
// The smallest real files of each type (checked by their first bytes, as the page does).
const PNG = { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' +
  '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex') };
const PDF = { name: 'job-description.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% made-up test file\n%%EOF\n') };
const FAKE = { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('this is not really a picture') };
const BIG = { name: 'huge.png', mimeType: 'image/png', buffer: Buffer.concat([PNG.buffer, Buffer.alloc(2.5 * 1024 * 1024)]) };

test('a company submits a job directly: logo and file uploaded, a reference shown only after the database confirms, no WhatsApp', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page);

  // Wrong files are refused beside the picker, before anything is sent.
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

  // Two quick clicks: one job.
  await emp.page.click('#submit-job-direct-btn');
  await emp.page.click('#submit-job-direct-btn', { force: true }).catch(() => {});
  await emp.page.waitForSelector('#pj-direct-success.show');
  const ref = (await emp.page.textContent('#pj-direct-ref')).trim();
  assert.match(ref, /^JOB-[0-9A-F]{8}$/);
  assert.equal(await emp.page.isVisible('#post-job-form'), false);
  assert.equal(emp.opened.filter((u) => /wa\.me|mailto:/.test(u)).length, 0, 'WhatsApp and email were not needed');

  const jobs = await b.sql(`select id, logo_url, owner_id, approved from public.jobs where title = 'Direct Accountant'`);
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
  assert.deepEqual(emp.errors, []);
});

test('the administrator previews the logo and file, asks for corrections; the company corrects; then approves', async () => {
  const b = await makeBackend();
  const emp = await open(browser, { backend: b.handle });
  await login(emp.page, PEOPLE.employer);
  await fillJob(emp.page, 'Correct Me Clerk');
  await emp.page.setInputFiles('#pj-logo-picker-input', PNG);
  await emp.page.setInputFiles('#pj-files-picker-input', PDF);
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
  await emp.page.click('#submit-job-direct-btn');
  await emp.page.waitForSelector('#pj-direct-success.show :text("one step left")');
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
  await v.page.click('#submit-job-direct-btn');
  await v.page.waitForSelector('#ghj-auth-overlay.open');
  assert.equal((await b.sql(`select count(*)::int n from public.jobs where title = 'Signed Out Job'`))[0].n, 0);
  await v.page.fill('#ghj-li-email', PEOPLE.employer.email);
  await v.page.fill('#ghj-li-pw', PASSWORD);
  await v.page.click('#ghj-li-btn');
  await v.page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));

  // Direct posting switched off by an administrator: a clear message, the form untouched.
  await b.sql(`update public.app_settings set value = 'false' where key = 'platform_submissions'`);
  await v.page.evaluate(() => GHJPlatform.settings(true));
  await v.page.setInputFiles('#pj-logo-picker-input', PNG);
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
  await v.page.waitForSelector('#pj-direct-error:has-text("closing date")');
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
  await emp.page.setInputFiles('#ac-logo-picker-input', PNG);
  await emp.page.setInputFiles('#ac-pictures-picker-input', [{ ...PNG, name: 'office.png' }, { ...PNG, name: 'team.png' }]);
  await emp.page.setInputFiles('#ac-files-picker-input', { ...PDF, name: 'registration.pdf' });
  await emp.page.click('#submit-company-direct-btn');
  await emp.page.waitForSelector('#ac-direct-success.show');
  assert.match(await emp.page.textContent('#ac-direct-ref'), /^CO-[0-9A-F]{8}$/);
  const [c] = await b.sql(`select logo_url, gallery, status from public.companies where name = 'Direct Example Ltd'`);
  assert.equal(c.status, 'pending');
  assert.match(c.logo_url, /public-media/);
  assert.equal(c.gallery.length, 2);
  assert.deepEqual(await b.sql(`select file_name, kind from public.documents where owner_id = $1`, [PEOPLE.employer.id]), [{ file_name: 'registration.pdf', kind: 'company_document' }]);
  assert.equal(emp.opened.filter((u) => /wa\.me|mailto:/.test(u)).length, 0);
});

test('on a phone: the direct button comes first, the page does not scroll sideways, and WhatsApp and Email are still offered', async () => {
  const b = await makeBackend();
  const m = await open(browser, { backend: b.handle, mobile: true, url: '/post-a-job' });
  await m.page.waitForSelector('#submit-job-direct-btn');
  const order = await m.page.evaluate(() => [...document.querySelectorAll('#post-job-form .pj-submit-option button')].map((x) => x.id));
  assert.deepEqual(order, ['submit-job-direct-btn', 'submit-job-btn', 'submit-job-gmail-btn']);
  assert.equal(await m.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await m.page.locator('#pj-logo-picker').scrollIntoViewIfNeeded();
  await m.page.screenshot({ path: `${ARTIFACTS}/direct-job-phone.png`, fullPage: false });
});
