import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, call, checkLayout, signIn, visit } from './harness.mjs';

const tab = (page, name) => page.getByRole('navigation', { name: 'Career guide sections' }).getByRole('link', { name }).click();
const saved = (page) => page.getByText('Saved to your account').waitFor();

test('explore careers, set a goal and follow its roadmap, saved to the account', async () => {
  const page = await visit();
  await signIn(page, 'candidate');
  await page.goto(`${URL_}/career-guide`);
  await page.getByLabel('Search careers').fill('zzzz');
  await page.getByText('No careers match').waitFor();
  await page.getByLabel('Search careers').fill('quickbooks');
  assert.deepEqual(await page.locator('article h3').allTextContents(), ['Finance & Accounting']);
  await page.getByRole('link', { name: 'Finance & Accounting' }).click();
  await page.getByText('Typical career progression').waitFor();
  await page.getByRole('button', { name: 'Set as my career goal' }).click();
  await page.getByText('0% of roadmap').waitFor();
  await page.getByRole('link', { name: 'View roadmap' }).click();

  // Ticking every box finishes the stage, and the stage stays open meanwhile.
  const first = page.locator('details').first();
  await first.getByRole('checkbox').first().waitFor(); // all() does not wait for the page
  const boxes = await first.getByRole('checkbox').all();
  assert.ok(boxes.length >= 5);
  for (const b of boxes) await b.check();
  await page.getByText('✓ Done').waitFor();
  assert.ok(await first.evaluate((d) => d.open));
  await saved(page);
  await page.reload();
  await page.getByText('✓ Done').waitFor();
  assert.ok(!(await page.getByText('0% of roadmap', { exact: true }).isVisible()));
  const { item } = await call(page, 'GET', '/documents/career');
  assert.equal(item.data.target, 'finance');
  assert.equal(item.data.checks.finance.length, boxes.length);

  await tab(page, 'Grow');
  await page.locator('summary', { hasText: 'Professional communication' }).click();
  await page.getByRole('checkbox', { name: 'Timely replies' }).check();
  await page.getByRole('button', { name: 'Mark as completed' }).click();
  await page.getByText('1 of').first().waitFor();
  await page.locator('summary', { hasText: 'Cover letter writing' }).click();
  await page.getByRole('link', { name: 'Open Cover Letter Builder' }).click();
  await page.waitForURL('**/cover-letter');
  assert.deepEqual(page.errors, []);
});

test('the skills gap uses the CV, and can be corrected', async () => {
  const page = await visit();
  await page.goto(`${URL_}/career-guide?tab=gap&career=finance`);
  await page.getByText('You have no CV here yet').waitFor();
  const skill = (name) => page.locator('li.skill', { hasText: name });
  await skill('Payroll & tax').getByRole('button', { name: 'Learning' }).click();
  await skill('Payroll & tax').getByText('Currently learning').waitFor();
  await page.evaluate(() => localStorage.setItem('gamhubjobs_cv_data', JSON.stringify({ fullname: 'Awa Test-Person', title: 'Clerk', skills: [{ name: 'Excel' }], experience: [{ title: 'Clerk', org: 'Made-up Ltd', desc: 'Bank reconciliation' }] })));
  await page.reload();
  await skill('Excel').getByText('Found in your CV (“excel”)').waitFor();
  await skill('Bank reconciliation').getByText('Found in your CV').waitFor();
  await skill('Payroll & tax').getByText('Currently learning').waitFor(); // kept on the device
  assert.equal(await skill('Bookkeeping').getByRole('button', { name: 'Not yet' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('link', { name: 'Open my roadmap stage' }).click();
  await page.waitForURL('**stage=*');
  // The address changes before the roadmap is drawn: wait for the opened stage, then check it is the only one.
  await page.locator('details[open]').first().waitFor();
  assert.equal(await page.locator('details[open]').count(), 1);
  assert.deepEqual(page.errors, []);
});

test('the shared quiz link works by keyboard, resumes, and shows a result', async () => {
  const page = await visit();
  await page.goto(`${URL_}/career-guidance`);
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  assert.ok(await page.getByRole('button', { name: 'Next' }).isDisabled());
  for (let i = 1; i <= 5; i++) {
    await page.getByText(`Question ${i} of 20`).waitFor();
    await page.keyboard.press('3'); await page.keyboard.press('Enter');
  }
  await page.getByText('Question 6 of 20').waitFor();
  // Enter on the focused Next button moves one question, not two.
  await page.keyboard.press('3'); await page.getByRole('button', { name: 'Next' }).focus(); await page.keyboard.press('Enter');
  await page.getByText('Question 7 of 20').waitFor();
  await page.reload();
  await page.getByText('You have answered 6 of 20 questions').waitFor();
  await page.getByRole('button', { name: 'Resume' }).click();
  for (let i = 7; i <= 20; i++) {
    await page.getByText(`Question ${i} of 20`).waitFor();
    await page.getByRole('radio').nth(2).check();
    await page.getByRole('button', { name: i === 20 ? 'See my results' : 'Next' }).click();
  }
  await page.getByText('Your top match').waitFor();
  const result = await page.locator('main h2').first().textContent();
  await page.reload();
  await page.getByText('Your top match').waitFor();
  assert.equal(await page.locator('main h2').first().textContent(), result); // same answers, same result

  // After signing in, the device's progress is offered to the account.
  await signIn(page, 'employer');
  await page.goto(`${URL_}/career-guidance`);
  await page.getByRole('button', { name: 'Add it to my account' }).click();
  await page.getByText('Your top match').waitFor();
  await saved(page);
  assert.equal(await page.evaluate(() => localStorage.getItem('gamhubjobs_career_guide_v1')), null);
  await page.getByRole('link', { name: 'Explore this career path' }).click();
  await page.getByText('Typical career progression').waitFor();
  assert.deepEqual(page.errors, []);
});

test('job counts match the open jobs, and an error is not shown as "no jobs"', async () => {
  const page = await visit();
  await page.goto(`${URL_}/career-guide?tab=local`);
  const { items } = await call(page, 'GET', '/jobs/index');
  assert.ok(items.length);
  assert.equal(await page.locator('.stat strong').first().textContent(), String(items.length));
  await page.route('**/api/jobs/index', (r) => r.fulfill({ status: 500, body: '{}' }));
  await page.reload();
  await page.getByRole('alert').waitFor();
  assert.equal(await page.getByText('No open listings right now').count(), 0);
  assert.deepEqual(page.errors, []);
});

for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
  test(`Career guide fits (${mobile ? 'mobile' : 'desktop'}, ${theme})`, async () => {
    const page = await visit({ mobile, theme });
    for (const [name, search] of [['explore', ''], ['profile', '?career=it'], ['roadmap', '?tab=roadmap'], ['gap', '?tab=gap'], ['grow', '?tab=grow'], ['local', '?tab=local'], ['quiz', '?tab=quiz']]) {
      await page.goto(`${URL_}/career-guide${search}`);
      await page.locator('main h2').first().waitFor();
      if (name === 'local') await page.getByText('Open roles listed').waitFor();
      if (name === 'quiz') await page.getByRole('button', { name: 'Start the quiz' }).click();
      await checkLayout(page, `${mobile ? 'm' : 'd'}-${theme}-career-${name}`);
    }
    assert.deepEqual(page.errors, []);
  });
}
