import { test } from 'node:test';
import assert from 'node:assert/strict';
import { URL_, checkLayout, signIn, visit } from './harness.mjs';

test('a candidate turns news emails off, and it stays off', async () => {
  const page = await visit({ mobile: true });
  await signIn(page, 'candidate');
  await page.goto(`${URL_}/account`);
  const choice = page.getByLabel('Email me news about my jobs and applications');
  assert.equal(await choice.isChecked(), true);
  await choice.uncheck();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Saved.').waitFor();
  await page.reload();
  assert.equal(await choice.isChecked(), false);
  await checkLayout(page, 'account-phone');
  assert.deepEqual(page.errors, []);
});

test('privacy and terms are marked as drafts and reachable from every page', async () => {
  for (const mobile of [false, true]) {
    const page = await visit({ mobile, theme: mobile ? 'light' : 'dark' });
    await page.goto(`${URL_}/jobs`);
    for (const [link, title] of [['Privacy', 'Privacy policy'], ['Terms', 'Terms of service']]) {
      await page.getByRole('contentinfo').getByRole('link', { name: link }).click();
      await page.getByRole('heading', { name: title, level: 1 }).waitFor();
      await page.getByText('has not been reviewed by a lawyer').waitFor();
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex');
      await checkLayout(page, `${link.toLowerCase()}-${mobile ? 'phone' : 'desktop'}`);
    }
    assert.deepEqual(page.errors, []);
  }
});
