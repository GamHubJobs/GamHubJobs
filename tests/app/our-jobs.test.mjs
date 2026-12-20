import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, checkLayout, field, signIn, visit } from './harness.mjs';

test('an administrator adds, corrects, closes and reopens a job', async () => {
  const [admin, visitor] = [await visit(), await visit({ mobile: true })];
  await signIn(admin, 'admin');
  await admin.getByRole('link', { name: 'Add a job' }).click();
  await field(admin, 'Job title').fill('Made-up Beekeeper');
  await field(admin, 'Employer name').fill('Made-up Farm');
  await field(admin, 'Location').fill('Brikama');
  await field(admin, 'Field of work').fill('Agriculture');
  await field(admin, 'About the job').fill('A made-up job used only by the automated tests of this website.');
  await admin.getByRole('button', { name: 'Publish job' }).click();
  await admin.getByText('Say how to apply, or add a link').waitFor(); // refused, and nothing typed is lost
  assert.equal(await field(admin, 'Job title').inputValue(), 'Made-up Beekeeper');
  await checkLayout(admin, 'our-job-form');
  await field(admin, 'How to apply').fill('Call the farm.');
  await admin.getByRole('button', { name: 'Publish job' }).click();
  await admin.getByRole('heading', { name: 'Made-up Beekeeper', level: 1 }).waitFor();

  const address = admin.url();
  await visitor.goto(address);
  await visitor.getByText('Call the farm.').waitFor();

  await admin.goto(`${URL_}/admin?tab=listings&type=job&status=approved`);
  const card = admin.locator('article', { has: admin.getByRole('heading', { name: 'Made-up Beekeeper' }) });
  await card.getByText('Added by GamHub Jobs').waitFor();
  assert.equal(await card.getByText('Reject').count(), 0);
  await checkLayout(admin, 'our-jobs-list');
  await card.getByRole('link', { name: 'Edit' }).click();
  assert.equal(await field(admin, 'Employer name').inputValue(), 'Made-up Farm');
  await field(admin, 'Salary').fill('D9,000');
  await admin.getByRole('button', { name: 'Save changes' }).click();
  await admin.waitForURL(address);
  await admin.getByText('D9,000').waitFor();

  await admin.goto(`${URL_}/admin?tab=listings&type=job&status=approved`);
  await card.getByRole('button', { name: 'Close job' }).click();
  await card.waitFor({ state: 'detached' });
  await visitor.reload();
  await visitor.getByText('Applications for this job have closed.').waitFor();
  await admin.getByLabel('Status').selectOption('closed');
  await card.getByRole('button', { name: 'Open again' }).click();
  await card.waitFor({ state: 'detached' });
  await visitor.reload();
  await visitor.getByText('Call the farm.').waitFor();
  assert.deepEqual([admin.errors, visitor.errors], [[], []]);
});

test('the job form works on a phone, and employers cannot open it', async () => {
  const [admin, employer] = [await visit({ mobile: true, theme: 'light' }), await visit()];
  await signIn(admin, 'admin');
  await admin.goto(`${URL_}/admin/jobs/new`);
  await field(admin, 'Job title').waitFor();
  await checkLayout(admin, 'our-job-form-phone');
  await signIn(employer, 'employer');
  await employer.goto(`${URL_}/admin/jobs/new`);
  await employer.getByText('This page is for another type of account').waitFor();
  assert.deepEqual([admin.errors, employer.errors], [[], []]);
});
