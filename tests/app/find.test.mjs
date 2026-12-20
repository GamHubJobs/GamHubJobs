import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, checkLayout, field, liveJob, signIn, visit } from './harness.mjs';

let made; // one live job for this file: the test employer has one free job
const shared = () => (made ??= liveJob({ title: 'Made-up Bookkeeper' }));

test('job match ranks open jobs by a person\'s wishes, on their own device', async () => {
  await shared();
  const page = await visit({ mobile: true });
  const sent = [];
  page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(decodeURIComponent(r.url()) + (r.postData() ?? '')); });
  await page.goto(`${URL_}/jobs`);
  await page.getByRole('link', { name: 'Find jobs that fit you' }).click();
  await page.getByRole('button', { name: 'Show my matches' }).click();
  await page.getByText('Fill in at least one field.').waitFor();
  await field(page, 'Your skills').fill('Excel, accounting, zebra training');
  await field(page, 'Job you want').fill('Bookkeeper');
  await field(page, 'Field of work').selectOption('Finance');
  await field(page, 'Place').selectOption('Banjul');
  await page.getByRole('button', { name: 'Show my matches' }).click();
  await page.getByRole('heading', { name: /Best matches/ }).waitFor();
  const first = page.locator('article').first();
  assert.equal(await first.getByRole('heading').textContent(), 'Made-up Bookkeeper');
  assert.match(await first.textContent(), /\d+% match/);
  assert.match(await first.textContent(), /Not mentioned in this job: .*zebra training/i);
  assert.ok(!sent.some((s) => /zebra/i.test(s)), 'wishes were sent to the server');
  await checkLayout(page, 'job-match-phone');
  await page.reload(); // remembered on the device
  assert.equal(await field(page, 'Job you want').inputValue(), 'Bookkeeper');
  assert.deepEqual(page.errors, []);
});

test('a job saved before signing in moves to the account', async () => {
  const { job } = await shared();
  const page = await visit();
  await page.goto(`${URL_}/job/${job.slug}`);
  const save = page.getByRole('button', { name: 'Save Made-up Bookkeeper' });
  await save.click();
  await page.waitForFunction(() => document.querySelector('[aria-pressed=true]'));
  await signIn(page, 'candidate');
  await page.getByRole('link', { name: 'Saved jobs' }).click();
  await page.getByRole('heading', { name: 'Made-up Bookkeeper' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('ghj_ss_bookmarks')), null);
  await checkLayout(page, 'saved-jobs');
  const phone = await visit({ mobile: true, theme: 'light' }); // and is there on another device
  await signIn(phone, 'candidate');
  await phone.goto(`${URL_}/saved-jobs`);
  await phone.getByRole('heading', { name: 'Made-up Bookkeeper' }).waitFor();
  await checkLayout(phone, 'saved-jobs-phone');
  await save.click();
  await page.getByText('☆ Save').waitFor();
  await page.reload();
  await page.getByText('No saved jobs yet').waitFor();
  assert.deepEqual([page.errors, phone.errors], [[], []]);
});

test('an employer changes a live job, and it changes only after review', async () => {
  const { job, employer } = await shared();
  const [admin, visitor] = [await visit({ mobile: true }), await visit()];
  await employer.goto(`${URL_}/employer`);
  const mine = employer.locator('article', { has: employer.getByRole('heading', { name: 'Made-up Bookkeeper' }) });
  await mine.getByRole('link', { name: 'Edit' }).click();
  await employer.getByText('This job is live.').waitFor();
  await field(employer, 'Salary').fill('D12,345');
  await employer.getByRole('button', { name: 'Save and send for review' }).click();
  await employer.waitForURL('**/employer');
  await mine.getByText('Your changes are being reviewed').waitFor();
  await checkLayout(employer, 'employer-change');
  await visitor.goto(`${URL_}/job/${job.slug}`);
  await visitor.getByRole('heading', { name: 'Apply' }).waitFor();
  assert.equal(await visitor.getByText('D12,345').count(), 0);

  await signIn(admin, 'admin');
  await admin.goto(`${URL_}/admin?tab=changes`);
  await admin.getByText('New: D12,345').waitFor();
  await checkLayout(admin, 'admin-changes-phone');
  await admin.getByRole('button', { name: 'Approve changes' }).click();
  await admin.getByText('No changes to review').waitFor();
  await visitor.reload();
  await visitor.getByText('D12,345').first().waitFor();
  assert.deepEqual([employer.errors, admin.errors, visitor.errors], [[], [], []]);
});

test('a new person corrects the type of their account', async () => {
  const page = await visit({ mobile: true });
  await page.goto(`${URL_}/sign-up`);
  await page.getByLabel('Full name').fill('Made Up');
  await page.getByLabel('Email').fill('wrong-type@example.test');
  await page.getByLabel('Password').first().fill('a long password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Go to sign in').click();
  await page.getByLabel('Email').fill('wrong-type@example.test');
  await page.getByLabel('Password').fill('a long password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/candidate');
  await page.goto(`${URL_}/account`);
  await page.getByRole('button', { name: 'I want to hire people' }).click();
  await page.getByText('This account is for hiring people.').waitFor();
  await checkLayout(page, 'account-type-phone');
  await page.goto(`${URL_}/employer`);
  await page.getByRole('heading', { level: 1 }).waitFor();
  assert.deepEqual(page.errors, []);
});
