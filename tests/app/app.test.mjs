// Runs the new web app and API together in a real Chrome, with a temporary database.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const SHOTS = root('tests/.artifacts/app');
const URL_ = 'http://localhost:5180';
const PASSWORD = 'test-password';
const running = []; let browser;

/** Starts a program and waits until it prints the given text. */
function start(args, cwd, text) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, MONGODB_URI: '', NODE_ENV: 'development' } });
  running.push(child);
  return new Promise((resolve, reject) => {
    let out = '';
    const read = (d) => { out += d; if (out.replace(/\x1b\[\d+m/g, '').includes(text)) resolve(); };
    child.stdout.on('data', read); child.stderr.on('data', read);
    child.on('exit', () => reject(new Error(`${args[0]} stopped:\n${out}`)));
  });
}
before(async () => {
  mkdirSync(SHOTS, { recursive: true });
  await Promise.all([start(['src/scripts/dev.js'], root('server'), 'Temporary database ready'),
    start(['node_modules/vite/bin/vite.js', 'preview'], root('client'), 'localhost:5180')]);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
}, { timeout: 120_000 });
after(async () => { await browser?.close(); for (const c of running) { c.removeAllListeners('exit'); c.kill(); } });

async function visit({ mobile = false, theme } = {}) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 375, height: 740 } : { width: 1280, height: 900 }, acceptDownloads: true });
  ctx.setDefaultTimeout(8000);
  await ctx.route(/fonts\.g/, (r) => r.abort());
  if (theme) await ctx.addInitScript((t) => localStorage.setItem('ghj_theme', t), theme);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  return page;
}
async function signIn(page, role) {
  await page.goto(`${URL_}/sign-in`);
  await page.getByLabel('Email').fill(`${role}@example.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(`**/${role}`);
}
const field = (page, name) => page.getByLabel(name, { exact: false }).first();

test('employer posts, admin approves, candidate applies, employer replies', async () => {
  const [employer, admin, candidate] = [await visit(), await visit(), await visit()];
  await signIn(employer, 'employer');
  await employer.getByRole('link', { name: 'Post a job' }).click();
  await field(employer, 'Job title').fill('End to end tester');
  await field(employer, 'Company name').fill('Made-up Ltd');
  await field(employer, 'Contact email').fill('jobs@example.test');
  await field(employer, 'Location').fill('Banjul');
  await field(employer, 'Field of work').fill('Testing');
  await field(employer, 'About the job').fill('A made-up job used by the automated tests. '.repeat(4));
  await field(employer, 'Apply by').fill('2020-01-01');
  await employer.getByRole('button', { name: 'Send for review' }).click();
  await employer.getByText('Choose today or a later date').waitFor();
  assert.equal(await field(employer, 'Job title').inputValue(), 'End to end tester'); // nothing typed is lost
  await field(employer, 'Apply by').fill(new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10));
  await employer.getByRole('button', { name: 'Send for review' }).click();
  await employer.getByText('In review').waitFor();

  await signIn(admin, 'admin');
  await admin.getByRole('button', { name: 'Listings' }).click();
  await admin.locator('article', { hasText: 'End to end tester' }).getByRole('button', { name: 'Approve' }).click();
  await admin.getByText('Nothing here').waitFor();

  await candidate.goto(`${URL_}/jobs?q=end+to+end`);
  await candidate.getByRole('link', { name: 'End to end tester' }).click();
  await candidate.getByRole('link', { name: 'Sign in to apply' }).click();
  await candidate.getByLabel('Email').fill('candidate@example.test');
  await candidate.getByLabel('Password').fill(PASSWORD);
  await candidate.getByRole('button', { name: 'Sign in', exact: true }).click();
  await candidate.waitForURL('**/job/**'); // returns to the job
  await candidate.getByLabel('Upload your CV').setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') });
  await candidate.getByText('Please upload your CV as a PDF').waitFor();
  await candidate.getByLabel('Upload your CV').setInputFiles({ name: 'my cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made-up') });
  await candidate.getByLabel('Cover letter').fill('Hello');
  await candidate.getByRole('button', { name: 'Send application' }).click();
  await candidate.getByText('You have applied').waitFor();

  await employer.goto(`${URL_}/employer`);
  await employer.getByRole('link', { name: 'Applicants (1)' }).click();
  const [download] = await Promise.all([employer.waitForEvent('download'), employer.getByRole('link', { name: 'Download CV' }).click()]);
  assert.equal(download.suggestedFilename(), 'my cv.pdf');
  await employer.getByLabel('New status').selectOption('interview');
  await employer.getByLabel('Private note').fill('Strong answers');
  await employer.getByRole('button', { name: 'Update' }).click();
  await employer.locator('.badge.interview').waitFor();

  await candidate.getByRole('link', { name: 'Follow your application' }).click();
  await candidate.locator('.badge.interview').waitFor();
  assert.ok(!(await candidate.content()).includes('Strong answers'));
  for (const p of [employer, admin, candidate]) assert.deepEqual(p.errors, []);
});

test('an order is confirmed by an admin and unlocks job posts', async () => {
  const [employer, admin] = [await visit(), await visit()];
  await signIn(employer, 'employer');
  await employer.locator('.plans .card', { hasText: 'Standard' }).getByRole('button', { name: 'Choose' }).click();
  assert.match(await employer.getByRole('link', { name: 'Arrange payment on WhatsApp' }).getAttribute('href'), /^https:\/\/wa\.me\/2206371941\?text=.*2%2C500/);
  await signIn(admin, 'admin');
  await admin.getByRole('button', { name: 'Payments' }).click();
  await admin.getByLabel('Payment reference').fill('E2E-1');
  await admin.getByRole('button', { name: 'Confirm payment' }).click();
  await admin.getByText('No payments here').waitFor();
  await employer.goto(`${URL_}/employer`);
  await employer.getByText('5 of 5 Standard posts left').waitFor();
});

test('signed-out and wrong-role visitors cannot open dashboards', async () => {
  const page = await visit();
  await page.goto(`${URL_}/admin`);
  await page.waitForURL('**/sign-in');
  await signIn(page, 'candidate');
  await page.goto(`${URL_}/admin`);
  await page.getByText('another type of account').waitFor();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('link', { name: 'Create account' }).waitFor();
});

test('old job links work and show how to apply elsewhere', async () => {
  const page = await visit();
  await page.goto(`${URL_}/job/traffic-manager-tbc`);
  await page.getByText('Applications for this job have closed').waitFor();
  await page.goto(`${URL_}/job/does-not-exist`);
  await page.getByText('Job not found').waitFor();
});

for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
  test(`pages fit and have no errors (${mobile ? 'mobile' : 'desktop'}, ${theme})`, async () => {
    const shot = `${SHOTS}/${mobile ? 'm' : 'd'}-${theme}`;
    for (const [role, paths] of [[null, ['/', '/jobs', '/companies', '/talent', '/sign-up']], ['candidate', ['/candidate', '/account']],
      ['employer', ['/employer', '/employer/post']], ['admin', ['/admin', '/admin?tab=listings', '/admin?tab=users', '/admin?tab=audit']]]) {
      const page = await visit({ mobile, theme });
      if (role) await signIn(page, role);
      for (const path of paths) {
        await page.goto(URL_ + path);
        await page.waitForLoadState('networkidle');
        assert.equal(await page.locator('h1').count(), 1, path);
        assert.equal(await page.getByRole('button', { name: 'Menu' }).isVisible(), mobile);
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(extra <= 0, `${path} is ${extra}px too wide`);
        const unnamed = await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')].filter((e) => !e.labels.length && !e.ariaLabel).map((e) => e.name));
        assert.deepEqual(unnamed, [], path);
        await page.screenshot({ path: `${shot}${path.replace(/\W+/g, '-')}.png`, fullPage: true });
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });
}
