import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, call, checkLayout, field, liveJob, savePdf, signIn, visit } from './harness.mjs';

const CV = { fullname: 'Awa Test-Person', title: 'Accounts Officer', email: 'awa@example.test', summary: 'I keep accurate accounts for small businesses. Second sentence.',
  skills: [{ name: 'Painting' }, { name: 'Microsoft Excel' }], education: [{ qualification: 'Diploma in Accounting', institution: 'Made-up College', year: '2020' }],
  experience: [{ title: 'Waiter', org: 'Made-up Cafe', duration: '', desc: 'Served guests' }, { title: 'Accounts Clerk', org: 'Made-up Bank', duration: '', desc: 'Prepared monthly accounting reports\nMore' }] };
const paras = (page) => page.locator('.cl-letter-para').allTextContents();
const saved = (page) => page.getByText('Saved to your account').waitFor();

test('write a letter for one job, finish it, download it and send it', async () => {
  const { job, employer } = await liveJob();
  const page = await visit();
  await signIn(page, 'candidate');
  await call(page, 'PUT', '/documents/cv', { rev: 0, data: CV });
  await page.goto(`${URL_}/job/${job.slug}`);
  await page.getByLabel('Upload your CV').setInputFiles({ name: 'my cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 made-up %%EOF') });
  await page.getByRole('link', { name: 'Write a cover letter for this job' }).click();
  await page.getByRole('button', { name: 'Start this letter' }).click();
  await page.waitForURL('**/cover-letter/*');

  // The match uses this job's own requirements, and leaves out age limits.
  const checks = page.locator('.checks li');
  await checks.first().waitFor();
  assert.deepEqual(await checks.allTextContents(), [
    '✓At least 2 years of experience in accounting In your CV', '✓Diploma in Accounting In your CV', '✓Good knowledge of Microsoft Excel In your CV', '○Strong communication skills Not in your CV']);
  await page.getByRole('button', { name: 'Draft the whole letter' }).click();
  const text = (await paras(page)).join('\n');
  assert.match(text, /role of Accounts Assistant at Made-up Ltd/);
  assert.match(text, /I keep accurate accounts for small businesses\./);
  assert.match(text, /Your listing asks for “At least 2 years of experience in accounting” and “Diploma in Accounting”/);
  assert.match(text, /Microsoft Excel/);
  assert.match(text, /As Accounts Clerk at Made-up Bank, I prepared monthly accounting reports\./); // the relevant job, not the first one
  assert.match(text, /preparing monthly bank reconciliation reports/);
  assert.ok(!/Painting|Waiter|communication skills|undefined/.test(text), text); // nothing irrelevant, nothing the CV does not show

  // Unfinished letters cannot be downloaded or sent.
  await page.getByRole('button', { name: 'Download PDF' }).click();
  await page.getByText('Fill in the parts in [brackets] first').waitFor();
  await field(page, 'An achievement').fill('I cleared a backlog of 200 invoices in two weeks.');
  await field(page, 'Why this employer').fill('I admire your work with made-up farmers.');
  await page.getByText('still to fill in').waitFor({ state: 'detached' });
  await page.getByText('Navy and gold').click();
  await saved(page);
  const pdf = await savePdf(page, 'Download PDF', 'letter.pdf');
  assert.equal(pdf.name, 'awa-test-person-cover-letter.pdf');
  assert.equal(pdf.pages, 1);
  assert.ok(pdf.ink[0].left < 0.01 && pdf.ink[0].right > 0.98); // the coloured header reaches both edges
  for (const words of ['Re: Application for Accounts Assistant, Made-up Ltd', 'Dear Hiring Manager,', '200 invoices']) assert.ok(pdf.text.includes(words), words);

  await page.getByRole('link', { name: 'Apply for this job' }).click();
  await page.getByLabel('Use a saved cover letter').selectOption({ label: 'Accounts Assistant, Made-up Ltd' });
  assert.match(await page.getByLabel('Cover letter (optional)').inputValue(), /^Dear Hiring Manager,[\s\S]*200 invoices[\s\S]*Yours sincerely,\nAwa Test-Person$/);
  await page.getByRole('button', { name: 'Send application' }).click();
  await page.getByText('You have applied').waitFor();
  await employer.goto(`${URL_}/employer/jobs/${job.id}`);
  await employer.locator('summary', { hasText: 'Cover letter' }).click();
  await employer.getByText('200 invoices').waitFor();

  // Someone else cannot open the letter, even with its address.
  await page.goto(`${URL_}/cover-letter`);
  await page.getByRole('link', { name: 'Accounts Assistant' }).click();
  await page.locator('.cl-paper').waitFor();
  await employer.goto(page.url());
  await employer.getByText('Cover letter not found').waitFor();
  assert.deepEqual(page.errors, []);
});

test('visitors can write a letter on their device and add it after signing in', async () => {
  const page = await visit();
  await page.goto(`${URL_}/cover-letter`);
  await page.getByLabel('Find the job on GamHub Jobs').fill('zzzz');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByText('No open jobs match').waitFor();
  await page.getByRole('button', { name: 'Draft the whole letter' }).click();
  assert.match((await paras(page))[0], /interest in this position, advertised/);
  await page.reload();
  await field(page, 'Job title').fill('Driver');
  await field(page, 'Employer').first().fill('Another Ltd');
  await page.getByRole('button', { name: 'Draft the whole letter' }).click();
  const text = (await paras(page)).join('\n');
  assert.match(text, /Driver at Another Ltd/);
  assert.match(text, /\[your two or three strongest skills/); // asks, and does not invent skills
  assert.ok(!/\[X\]|communication, organisation/.test(text));
  await page.reload();
  assert.equal(await field(page, 'Job title').inputValue(), 'Driver');

  await signIn(page, 'admin');
  await page.goto(`${URL_}/cover-letter`);
  await page.getByText('No cover letters yet').waitFor();
  await page.getByRole('button', { name: 'Add the letter on this device' }).click();
  await page.waitForURL('**/cover-letter/*');
  assert.equal(await field(page, 'Job title').inputValue(), 'Driver');
  assert.equal(await page.evaluate(() => localStorage.getItem('folio_cover_letter')), null);
  await page.getByRole('link', { name: 'All cover letters' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByText('No cover letters yet').waitFor();
  assert.deepEqual(page.errors, []);
});

for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
  test(`Cover letters fit (${mobile ? 'mobile' : 'desktop'}, ${theme})`, async () => {
    const page = await visit({ mobile, theme });
    await page.goto(`${URL_}/cover-letter`);
    await page.getByRole('button', { name: 'Draft the whole letter' }).click();
    await checkLayout(page, `${mobile ? 'm' : 'd'}-${theme}-letter`);
    if (mobile) { await page.getByRole('button', { name: 'Preview' }).click(); await checkLayout(page, `m-${theme}-letter-preview`); }
    await signIn(page, 'candidate');
    await page.goto(`${URL_}/cover-letter`);
    await page.getByRole('button', { name: 'Start a letter' }).waitFor();
    await checkLayout(page, `${mobile ? 'm' : 'd'}-${theme}-letters`);
    assert.deepEqual(page.errors, []);
  });
}
