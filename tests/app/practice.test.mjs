import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, call, checkLayout, liveJob, signIn, visit } from './harness.mjs';

const GOOD = 'In my role as accounts clerk at a made-up bank last year, I was responsible for the monthly bank reconciliation and accounting in Microsoft Excel. My task was to close the accounts by the fifth day. First, I checked every payment record, then I compared the statements and resolved 12 differences, because accuracy mattered to our customers. As a result, we finished three days early and errors fell by 15%. I learned to plan ahead, and I would bring this to your team in this role.';
const answerBox = (page) => page.locator('#answer');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const start = (page) => button(page, 'Start practice interview').click();
const question = (page) => page.locator('.session h2').first().textContent();
const at = (page, n) => page.getByText(new RegExp(`Question ${n} of \\d+`)).waitFor();
let shared; // one live job for this file: the test employer has one free job
const job = async () => (shared ??= await liveJob());

test('practise for one job: every answer method, feedback, saved history', async () => {
  const { job: j, employer } = await job();
  const page = await visit();
  await signIn(page, 'candidate');
  await page.goto(`${URL_}/job/${j.slug}`);
  await page.getByRole('link', { name: 'Practise the interview' }).click();
  await page.waitForURL(`**/job/${j.slug}?practice=interview`);
  // What it covers comes from this job. The age limit is not an interview requirement.
  const covers = page.locator('section', { hasText: 'What this interview covers' }).last();
  await covers.getByText('Diploma in Accounting').waitFor();
  await covers.getByText(/preparing monthly bank reconciliation/i).waitFor();
  assert.equal(await covers.getByText('Aged between').count(), 0);
  await start(page);
  await at(page, 1);
  const { items: [active] } = await call(page, 'GET', `/practice/job/${j.slug}`);
  const total = active.data.questions.length;
  assert.ok(active.data.questions.some((q) => q.q.includes('Accounts Assistant')));

  // 1. Suggested answer: the brackets must be filled in, and typed text is never replaced silently.
  await answerBox(page).fill('My own words.');
  await page.getByRole('button', { name: /Suggested answers/ }).click();
  await page.getByRole('button', { name: /^Use and personalise/ }).first().click();
  await page.getByText('You already have an answer').waitFor();
  assert.equal(await answerBox(page).inputValue(), 'My own words.');
  await button(page, 'Replace it').click();
  assert.match(await answerBox(page).inputValue(), /\[/);
  await page.getByText(/Your score is limited until you do/).waitFor();
  await button(page, 'Submit answer').click();
  await page.getByRole('heading', { name: /out of 100/ }).waitFor();
  const capped = Number((await page.getByRole('heading', { name: /out of 100/ }).textContent()).match(/(\d+) out/)[1]);
  assert.ok(capped <= 40, String(capped));
  await button(page, 'Edit and submit again').click();
  await answerBox(page).fill(GOOD);
  await button(page, 'Submit answer').click();
  await page.getByText('personalised').waitFor();
  await page.getByText('Practise the follow-up').click();
  await page.getByLabel('Your answer to the follow-up').fill(GOOD);
  await button(page, 'Get quick feedback').click();
  await page.locator('section', { hasText: 'Follow-up question' }).getByText(/out of 100/).waitFor();
  await button(page, 'Next question').click();

  // 2. Guided builder, kept after a reload.
  await at(page, 2);
  await page.getByRole('button', { name: /Guided builder/ }).click();
  await page.locator('#part-0').fill('First I would learn how the team works');
  await page.locator('#part-1').fill('Then I would help with the records');
  await page.getByText('Saved to your account').waitFor();
  await page.reload();
  await button(page, 'Resume').click();
  await at(page, 2);
  assert.equal(await page.locator('#part-1').inputValue(), 'Then I would help with the records');
  await button(page, 'Put into my answer').click();
  assert.equal(await answerBox(page).inputValue(), 'First I would learn how the team works. Then I would help with the records.');
  await button(page, 'Submit answer').click();
  await page.getByText('Guided builder').waitFor();
  await button(page, 'Next question').click();

  // 3. Multiple choice: one choice, every option explained, then a starting point.
  await at(page, 3);
  await page.getByRole('button', { name: /Best approach/ }).click();
  assert.equal(await page.getByRole('radio').count(), 4);
  await page.getByRole('radio').first().check();
  await page.getByText('✓ Strongest.').waitFor();
  assert.equal(await page.getByText(/^✗/).count(), 3);
  assert.ok(await page.getByRole('radio').last().isDisabled());
  await button(page, 'Start from the best approach').click();
  assert.ok((await answerBox(page).inputValue()).length > 50);

  // 4. Skip the rest and see the result.
  for (let n = 3; n < total; n++) { await at(page, n); await button(page, 'Skip').click(); }
  await at(page, total);
  await button(page, 'Skip and finish').click();
  await page.getByRole('heading', { name: /Session complete/ }).waitFor();
  await page.getByText(`2 of ${total} questions answered`).waitFor();
  await button(page, 'Review answers and feedback').click();
  await page.getByText(GOOD).waitFor();
  await button(page, 'Practice overview').click();
  await page.getByText('2 answered').waitFor();

  // It is on the dashboard and on the job page, and nobody else can read it.
  await page.goto(`${URL_}/candidate`);
  await page.getByText(/1 session, best \d+%/).waitFor();
  await page.getByRole('link', { name: 'Practise again: Accounts Assistant' }).click();
  await page.getByText('2 answered').waitFor();
  assert.equal((await call(employer, 'GET', `/practice/job/${j.slug}`)).items.length, 0);
  await assert.rejects(call(employer, 'GET', `/practice/${active.id}`), /NOT_FOUND|not found/i);
  await button(page, 'Clear practice for this job').click();
  await page.getByText('No sessions yet').waitFor();
  assert.deepEqual(page.errors, []);
});

test('the timer shrinks, changes colour, survives a reload and never blocks an answer', async () => {
  const { job: j } = await job();
  const page = await visit();
  await page.clock.install();
  await page.goto(`${URL_}/job/${j.slug}?practice=interview`);
  await button(page, '2 minutes').click();
  await start(page);
  const bar = page.getByRole('progressbar', { name: 'Time left for this question' });
  await bar.waitFor();
  const left = async () => Number(await bar.getAttribute('aria-valuenow'));
  const stage = () => page.locator('.timer').getAttribute('class');
  assert.equal(await left(), 120);
  assert.equal(await stage(), 'timer ok');
  await page.clock.runFor(70_000);
  assert.ok(Math.abs(await left() - 50) <= 1);
  assert.equal(await stage(), 'timer warn');
  await answerBox(page).fill('A first thought');
  await page.clock.runFor(1000);
  await page.reload();
  await button(page, 'Resume').click();
  await bar.waitFor();
  assert.ok(await left() < 65, 'a reload must not give the time back');
  await page.clock.runFor(45_000);
  assert.equal(await stage(), 'timer low');
  await page.clock.runFor(20_000);
  await page.getByText('Time’s up').waitFor();
  await page.getByText('Time is up. Finish your sentence').waitFor({ state: 'attached' });
  await answerBox(page).fill(GOOD);
  await button(page, 'Submit answer').click();
  await page.getByRole('heading', { name: /out of 100/ }).waitFor();
  assert.equal(await page.locator('.timer').count(), 0);
  await button(page, 'Next question').click();
  await bar.waitFor();
  assert.ok(await left() >= 119); // a new question has its own time
  assert.deepEqual(page.errors, []);
});

test('visitors practise on their device and can add it to an account later', async () => {
  const { job: j } = await job();
  const page = await visit();
  await page.goto(`${URL_}/job/${j.slug}?practice=interview`);
  await start(page);
  await at(page, 1);
  await button(page, 'Submit answer').click();
  await page.getByText('Write an answer first').waitFor();
  await answerBox(page).fill(GOOD);
  await button(page, 'Submit answer').click();
  await button(page, 'Next question').click();
  await at(page, 2);
  await button(page, 'Save and exit').click();
  await page.getByText('Practice in progress').waitFor();
  await button(page, 'End session').click();
  await page.getByText('1 answered').waitFor();
  assert.equal(await page.getByText('Practice in progress').count(), 0); // a late save must not bring it back
  await page.goto(`${URL_}/job/${j.slug}`);
  await page.getByText(/Your best score/).waitFor();

  await signIn(page, 'admin');
  await page.goto(`${URL_}/job/${j.slug}?practice=interview`);
  await button(page, 'Add to my account').click();
  await page.getByText('1 answered').waitFor();
  assert.equal(await page.getByText('on this device from before you signed in').count(), 0);
  assert.equal((await call(page, 'GET', `/practice/job/${j.slug}`)).items.length, 1);
  assert.deepEqual(page.errors, []);
});

test('a lost connection is reported and nothing typed is lost', async () => {
  const { job: j } = await job();
  const page = await visit();
  await signIn(page, 'employer');
  await page.goto(`${URL_}/job/${j.slug}?practice=interview`);
  await start(page);
  await at(page, 1);
  await page.context().setOffline(true);
  await answerBox(page).fill('Typed while offline');
  await page.getByText(/Not saved/).waitFor();
  await button(page, 'Save and exit').click();
  await page.getByRole('alert').getByText(/No connection/).waitFor();
  assert.equal(await answerBox(page).inputValue(), 'Typed while offline');
  await page.context().setOffline(false);
  await page.getByText('Saved to your account').waitFor();
  await button(page, 'Save and exit').click();
  await button(page, 'Resume').click();
  assert.equal(await answerBox(page).inputValue(), 'Typed while offline');
  assert.deepEqual(page.errors, []);
});

for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
  test(`Interview practice fits (${mobile ? 'mobile' : 'desktop'}, ${theme})`, async () => {
    const { job: j } = await job();
    const page = await visit({ mobile, theme });
    const shot = (name) => checkLayout(page, `${mobile ? 'm' : 'd'}-${theme}-practice-${name}`);
    await page.goto(`${URL_}/job/${j.slug}?practice=interview`);
    await button(page, '3 minutes').click();
    await shot('overview');
    await start(page);
    for (const name of ['Write my own', 'Guided builder', 'Suggested answers', 'Best approach']) {
      await page.getByRole('button', { name: new RegExp(name) }).click();
      if (name === 'Best approach') await page.getByRole('radio').first().check();
      await shot(name.split(' ')[0].toLowerCase());
    }
    await answerBox(page).fill(GOOD);
    await button(page, 'Submit answer').click();
    await shot('feedback');
    await button(page, 'Save and exit').click();
    await button(page, 'End session').click();
    await button(page, 'Review').click();
    await shot('review');
    assert.deepEqual(page.errors, []);
  });
}
