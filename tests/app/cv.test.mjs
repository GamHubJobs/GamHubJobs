import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, checkLayout, field, savePdf, signIn, visit } from './harness.mjs';

// A 2 x 1 red PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGP4z8DAAMQACf4B/6oK1XcAAAAASUVORK5CYII=', 'base64');
const status = (page) => page.getByText('Saved to your account');
const step = (page, name) => page.getByRole('navigation', { name: 'CV sections' }).getByRole('button', { name }).click();
/** The drawn page has its side margins of 48px in 794, so nothing is shifted or cut off. */
function assertMargins(pdf) {
  assert.equal(pdf.ink.length, pdf.pages);
  for (const i of pdf.ink) assert.ok(Math.abs(i.left - 48 / 794) < 0.02 && Math.abs(i.right - 746 / 794) < 0.02, JSON.stringify(i));
}

test('build a CV, save it, download it and use it to apply', async () => {
  const page = await visit();
  await signIn(page, 'candidate');
  await page.goto(`${URL_}/cv-builder`);
  await page.getByRole('button', { name: 'Download PDF' }).click();
  await page.getByText('Please add your full name, your professional title, a valid email address first.').waitFor();

  await field(page, 'Your profession').selectOption('data');
  await field(page, 'Full name').fill('Awa Test-Person');
  await field(page, 'Professional title').fill('Data Analyst');
  await field(page, 'Email').fill('awa@example.test');
  await field(page, 'LinkedIn').fill('linkedin.com/in/made-up');
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'x.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
  await page.getByText('Please choose a JPG or PNG image').waitFor();
  await page.getByLabel('Photo (optional)').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
  await page.getByAltText('Your photo').waitFor();

  // Writing help uses only the person's own answers.
  await page.getByText('Help me write this').click();
  assert.equal(await page.getByRole('button', { name: 'Write it' }).isDisabled(), true);
  for (const [label, text] of [['Job title', 'data analyst'], ['Years of experience', '3 years'], ['Field', 'banking'], ['Two main skills', 'Excel\nSQL'], ['Where you have worked', 'Made-up Bank'], ['What people praise', 'Accuracy']]) await field(page, label).fill(text);
  await page.getByRole('button', { name: 'Write it' }).click();
  await page.getByRole('button', { name: 'Use this text' }).click();
  assert.match(await field(page, 'Professional summary').inputValue(), /Specialising in Excel and SQL.*Made-up Bank/);

  await step(page, 'Skills');
  await page.getByRole('button', { name: 'Add skill' }).click();
  await page.keyboard.type('Excel'); // the new field has the focus
  await page.getByRole('button', { name: 'Add skill' }).click();
  await page.keyboard.type('<b>SQL</b>');
  await page.getByRole('group', { name: 'Skill 2' }).getByRole('button', { name: 'Move up' }).click();
  assert.deepEqual(await page.locator('.cv-section-skills li').allTextContents(), ['<b>SQL</b>', 'Excel']); // shown as text, not HTML
  await step(page, 'Experience');
  await page.getByRole('button', { name: 'Add job' }).click();
  await field(page, 'Job title').fill('Reporting Officer');
  await field(page, 'Organisation').fill('Made-up Bank');
  await field(page, 'What you did').fill('Built monthly reports\nTrained two colleagues');
  await step(page, 'Design');
  await page.getByText('Gold Obsidian').click();
  await page.getByText('Elegant').first().click();
  await status(page).waitFor();

  const pdf = await savePdf(page, 'Download PDF', 'cv.pdf');
  assert.equal(pdf.name, 'awa-test-person-cv.pdf');
  assert.equal(pdf.pages, 1);
  assertMargins(pdf);
  for (const words of ['Awa Test-Person', 'Data Analyst', 'PROFESSIONAL SUMMARY', 'Built monthly reports', 'Excel']) assert.ok(pdf.text.includes(words), words);

  await page.getByRole('button', { name: 'Use for applications' }).click();
  await page.getByText('Added to your CVs').waitFor({ timeout: 60_000 });
  await page.goto(`${URL_}/candidate`);
  await page.getByRole('link', { name: 'awa-test-person-cv.pdf' }).waitFor();

  // The same CV is there on another device, and an older copy cannot overwrite it.
  const other = await visit();
  await signIn(other, 'candidate');
  await other.goto(`${URL_}/cv-builder`);
  await page.goto(`${URL_}/cv-builder`);
  assert.equal(await field(other, 'Full name').inputValue(), 'Awa Test-Person');
  await field(page, 'Location').fill('Banjul');
  await status(page).waitFor();
  await field(other, 'Location').fill('Serrekunda');
  await other.getByText('changed in another tab or device').waitFor();
  await other.getByRole('button', { name: 'keep this one' }).click();
  await status(other).waitFor();
  await page.reload();
  assert.equal(await field(page, 'Location').inputValue(), 'Serrekunda');
  for (const p of [page, other]) assert.deepEqual(p.errors, []);
});

test('a long CV runs over several pages without cutting an entry in half', async () => {
  const page = await visit({ mobile: true }); // the PDF is A4 on a phone too
  const cv = { fullname: 'Long Cv', title: 'Tester', email: 'long@example.test',
    experience: Array.from({ length: 16 }, (_, i) => ({ title: `Job number ${i + 1}`, org: 'Made-up Ltd', duration: '2020', desc: Array(5).fill(`Entry ${i + 1} did a made-up thing with a made-up result for the team`).join('\n') })) };
  await page.addInitScript((d) => localStorage.setItem('gamhubjobs_cv_data', JSON.stringify(d)), cv); // a draft made on the website
  await page.goto(`${URL_}/cv-builder`);
  await page.getByText('Saved on this device only').waitFor();
  await page.getByRole('button', { name: 'Preview' }).click();
  const pdf = await savePdf(page, 'Download PDF', 'cv-long.pdf');
  assert.ok(pdf.pages >= 2, `${pdf.pages} pages`);
  assertMargins(pdf);
  for (let i = 1; i <= 16; i++) {
    const on = pdf.texts.filter((t) => t.includes(`Job number ${i}\n`) || t.includes(`Entry ${i} `));
    assert.equal(on.length, 1, `job ${i} is on ${on.length} pages`);
    assert.equal(on[0].split(`Entry ${i} `).length - 1, 5);
  }
  for (const i of pdf.ink) assert.ok(i.top > 0 && i.bottom < 0.99, 'a line is cut at the edge of a page');
});

test('a draft from before signing in is offered, then removed from the device', async () => {
  const page = await visit();
  await page.goto(`${URL_}/cv-builder`);
  await field(page, 'Full name').fill('Guest Draft');
  await page.reload();
  assert.equal(await field(page, 'Full name').inputValue(), 'Guest Draft');
  await signIn(page, 'employer');
  await page.goto(`${URL_}/cv-builder`);
  await page.getByText('There is a CV on this device').waitFor();
  assert.equal(await field(page, 'Full name').inputValue(), '');
  assert.equal(await page.getByRole('button', { name: 'Use for applications' }).count(), 0); // candidates only
  await page.getByRole('button', { name: 'Add it to my account' }).click();
  await status(page).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('gamhubjobs_cv_data')), null);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.cv-name')?.textContent === 'Guest Draft');
});

test('failed saves are reported and can be retried', async () => {
  const page = await visit();
  await signIn(page, 'admin');
  await page.goto(`${URL_}/cv-builder`);
  await field(page, 'Full name').waitFor();
  await page.context().setOffline(true);
  await field(page, 'Full name').fill('Offline Person');
  await page.getByText('Not saved: No connection').waitFor();
  await page.context().setOffline(false);
  await status(page).waitFor(); // saves by itself once back online
  await page.route('**/api/documents/cv', (r) => r.fulfill({ status: 500, json: { error: { message: 'Something went wrong. Please try again.' } } }));
  await page.goto(`${URL_}/cv-builder`);
  await page.getByRole('alert').getByRole('button', { name: 'Try again' }).waitFor();
});

for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
  test(`CV Builder fits (${mobile ? 'mobile' : 'desktop'}, ${theme})`, async () => {
    const page = await visit({ mobile, theme });
    await page.addInitScript(() => localStorage.setItem('gamhubjobs_cv_data', JSON.stringify({ fullname: 'Awa Test-Person', title: 'Data Analyst', email: 'awa@example.test', summary: 'A made-up summary.', skills: [{ name: 'Excel' }], languages: [{ lang: 'Wolof', level: 'Fluent' }], experience: [{ title: 'Officer', org: 'Made-up Bank', duration: '2022', desc: 'One\nTwo' }] })));
    for (const s of ['personal', 'experience', 'design', 'more']) {
      await page.goto(`${URL_}/cv-builder?step=${s}`);
      await page.getByRole('navigation', { name: 'CV sections' }).waitFor();
      await checkLayout(page, `${mobile ? 'm' : 'd'}-${theme}-cv-${s}`);
    }
    if (mobile) {
      await page.getByRole('button', { name: 'Preview' }).click();
      await page.locator('.cv-name').waitFor();
      await checkLayout(page, `m-${theme}-cv-preview`);
    }
    assert.deepEqual(page.errors, []);
  });
}
