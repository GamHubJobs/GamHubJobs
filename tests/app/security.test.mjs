import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeFor } from '../../backend/src/lib/two-factor.js';
import { SHOTS, URL_, PASSWORD, call, field, liveJob, nextCode, signIn, visit } from './harness.mjs';

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const noErrors = (...pages) => { for (const p of pages) assert.deepEqual(p.errors, []); };
async function password(page, name) {
  await page.goto(`${URL_}/sign-in`);
  await page.getByLabel('Email').fill(`${name}@example.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('a new administrator sets up two-step verification on a phone', async () => {
  const page = await visit({ mobile: true });
  await password(page, 'new-admin');
  await page.getByRole('heading', { name: 'Set up two-step verification' }).waitFor();
  await page.goto(`${URL_}/admin`); // the password alone opens nothing
  await page.getByRole('heading', { name: 'Set up two-step verification' }).waitFor();
  await page.getByLabel('Setup code').fill('not-the-right-setup-code');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('alert').getByText('not correct or has expired').waitFor();
  await page.getByLabel('Setup code').fill('test-setup-code-123456');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('img', { name: 'QR code for your authenticator app' }).waitFor();
  assert.ok(await fits(page));
  await page.screenshot({ path: `${SHOTS}/two-factor-setup.png`, fullPage: true });
  const uri = await page.getByRole('link', { name: 'open it on this phone' }).getAttribute('href');
  const secret = new URL(uri).searchParams.get('secret');
  await page.getByRole('textbox', { name: 'Code' }).fill('000000');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByRole('alert').getByText('not correct').waitFor();
  await page.getByRole('textbox', { name: 'Code' }).fill(codeFor(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByText('Save these recovery codes now').waitFor();
  const codes = await page.locator('.codes code').allTextContents();
  assert.equal(codes.length, 10);
  assert.ok(await fits(page));
  await page.screenshot({ path: `${SHOTS}/two-factor-codes.png`, fullPage: true });
  await page.getByRole('button', { name: 'I have saved them' }).click();
  await page.waitForURL('**/admin');

  // Next time: the password, then a recovery code.
  const again = await visit();
  await password(again, 'new-admin');
  await again.getByRole('heading', { name: 'Enter your code' }).waitFor();
  await again.getByLabel('Code').fill(codes[0]);
  await again.getByRole('button', { name: 'Continue' }).click();
  await again.waitForURL('**/admin');
  await again.goto(`${URL_}/account`);
  await again.getByText('9 recovery codes left').waitFor();
  noErrors(page, again);
});

test('a sensitive action asks for a code, then finishes by itself', async () => {
  const page = await visit();
  await signIn(page, 'admin');
  await page.goto(`${URL_}/admin?tab=users`);
  const row = page.locator('article', { hasText: 'employer@example.test' });
  // Plays a session whose code is too old. The server's own rule is tested in backend/test/two-factor.test.js.
  let asked = 0;
  await page.route('**/employer-approval', (r) => (asked++ % 2 ? r.continue() : r.fulfill({ status: 403, json: { error: { code: 'CONFIRM_CODE', message: 'Enter a code from your authenticator app to continue.' } } })));
  await row.getByRole('button', { name: 'Approve employer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm it is you' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await row.getByText('Enter a code from your authenticator app to continue.').waitFor();
  assert.equal(await row.getByText('Not approved yet').count(), 1);

  asked = 0;
  await row.getByRole('button', { name: 'Approve employer' }).click();
  await dialog.getByLabel('Code').fill('000000');
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await dialog.getByRole('alert').waitFor();
  await page.screenshot({ path: `${SHOTS}/confirm-code.png` });
  await dialog.getByLabel('Code').fill(nextCode());
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await row.getByText('Approved employer').waitFor();
  await page.getByLabel('Show').selectOption('employers-waiting');
  await page.getByText('No users found').waitFor();

  await page.getByRole('button', { name: 'Policies' }).click();
  for (const text of ['No time limit', 'Every employer with a confirmed email', 'Not set up: CVs are not scanned']) await page.getByText(text).waitFor();
  await page.screenshot({ path: `${SHOTS}/policies.png`, fullPage: true });
  noErrors(page);
});

test('a candidate controls the talent profile, and visitors see no contact details', async () => {
  const [c, admin, employer, visitor] = [await visit({ mobile: true }), await visit(), await visit(), await visit()];
  await signIn(c, 'candidate');
  await field(c, 'What you do').fill('Test Designer');
  await field(c, 'Field of work').fill('Design');
  await field(c, 'About you').fill('A made-up profile used only by the automated tests of this website, and nothing else at all.');
  await field(c, 'Contact email').fill('private@example.test');
  await c.getByRole('button', { name: 'Create profile' }).click();
  assert.equal(await c.getByText('Sent for review').count(), 0); // not without agreeing
  await c.getByLabel('I agree that GamHub Jobs publishes this profile').check();
  await c.getByRole('button', { name: 'Create profile' }).click();
  await c.getByRole('heading', { name: 'Who can find you' }).waitFor();
  assert.ok(await fits(c));
  const { profile } = await call(c, 'GET', '/talent/mine');
  await signIn(admin, 'admin');
  await call(admin, 'POST', `/admin/listings/talent/${profile.id}/review`, { decision: 'approve' });

  const page_ = `${URL_}/talent/${profile.slug}`;
  await visitor.goto(page_);
  await visitor.getByText('Contact details are for employers. Please sign in.').waitFor();
  assert.equal(await visitor.locator('meta[name=robots]').getAttribute('content'), 'noindex');
  assert.ok(!(await visitor.content()).includes('private@example.test'));
  await signIn(employer, 'employer');
  await employer.goto(page_);
  await employer.getByRole('link', { name: 'private@example.test' }).waitFor();

  await c.getByLabel('My name on it').selectOption('short');
  await c.getByLabel('Show my profile to').selectOption('employers');
  await c.getByRole('button', { name: 'Save choices' }).click();
  await c.getByText('Saved. No new review is needed.').waitFor();
  await visitor.reload();
  await visitor.getByText('not found').first().waitFor();
  await employer.reload();
  await employer.getByRole('link', { name: 'private@example.test' }).waitFor();
  await c.locator('section.card', { hasText: 'Who can find you' }).screenshot({ path: `${SHOTS}/visibility.png` });
  noErrors(c, admin, employer, visitor);
});

test('an employer can tell checked, unchecked, blocked and expired CVs apart', async () => {
  const { job, employer } = await liveJob();
  const base = { jobTitle: job.title, status: 'submitted', coverLetter: '', createdAt: new Date(), history: [{ status: 'submitted', at: new Date() }], cvId: 'a'.repeat(24), cvScannedAt: null, cvUntil: null };
  const items = [['Clean', { cvScan: 'clean', cvScannedAt: '2026-12-01' }], ['Unchecked', { cvScan: 'not_scanned', cvUntil: '2027-06-19' }], ['Blocked', { cvScan: 'infected' }],
    ['Ended', { cvScan: 'clean', cvId: null, cvUntil: '2026-06-19' }], ['Deleted', { cvScan: null }]]
    .map(([name, o], i) => ({ ...base, id: String(i), candidate: { name, email: `${name}@example.test`, phone: '' }, ...o }));
  await employer.route('**/api/applications/received/**', (r) => r.fulfill({ json: { job, items } }));
  await employer.goto(`${URL_}/employer/jobs/${job.id}`);
  const card = (name) => employer.locator('article', { has: employer.getByRole('heading', { name }) });
  for (const [name, text, link] of [['Clean', 'Virus scan found nothing, 1 Dec 2026.', 1], ['Unchecked', 'has not been checked for viruses. Open it with care. You can open it until 19 Jun 2027.', 1],
    ['Blocked', 'This CV is blocked', 0], ['Ended', 'The time for opening this CV ended on 19 Jun 2026', 0], ['Deleted', 'The candidate has deleted this CV', 0]]) {
    await card(name).getByText(text).waitFor();
    assert.equal(await card(name).getByRole('link', { name: 'Download CV' }).count(), link, name);
  }
  await employer.screenshot({ path: `${SHOTS}/cv-states.png`, fullPage: true });
  noErrors(employer);
});
