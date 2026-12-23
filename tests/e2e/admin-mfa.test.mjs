// Administrator two-step sign-in (js/ghj-dashboards.js, "Two-step sign-in" card) in a real Chrome, against the real
// platform SQL. The sign-in server stands in for Supabase Auth's authenticator endpoints (platform-backend.mjs).
// Checks: setting it up never switches the requirement on; the switch stays locked until a code confirmed this sign-in;
// once on, a new sign-in must give a code before the admin page opens; the only authenticator cannot be removed while
// the requirement is on. Fictional people only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launch, open, ARTIFACTS } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD, MFA_CODE } from './platform-backend.mjs';

let browser;
before(async () => { mkdirSync(ARTIFACTS, { recursive: true }); browser = await launch(); });
after(() => browser?.close());

async function login(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', who.email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
const tab = (page, name) => page.click(`#ghj-admin-root .ghj-pf-tab:has-text("${name}")`);
const sw = '#ghj-admin-root input[data-key=admin_mfa_required]';
const setting = async (b) => (await b.sql(`select value from public.app_settings where key = 'admin_mfa_required'`))[0].value;

test('an administrator sets up two-step sign-in, tests it, then turns it on; it is asked for at the next sign-in', async () => {
  const b = await makeBackend();
  const adm = await open(browser, { backend: b.handle });
  const dialogs = [];
  adm.page.on('dialog', (d) => { dialogs.push(d.message()); return d.accept(); });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await tab(adm.page, 'Switches and prices');

  // Nothing set up: the switch is locked, and the card offers step 1.
  await adm.page.waitForSelector('#ghj-mfa-card:has-text("No authenticator app is set up yet")');
  assert.equal(await adm.page.isDisabled(sw), true, 'cannot be turned on before it is set up');
  assert.equal(await setting(b), false);

  // Step 1: set it up. A wrong code is refused and nothing changes.
  await adm.page.click('[data-act=mfa-add]');
  await adm.page.waitForSelector('#ghj-mfa-box img[alt^="QR code"]');
  assert.match(await adm.page.textContent('#ghj-mfa-box'), /JBSWY3DPEHPK3PXP/, 'the key can be typed in by hand');
  await adm.page.fill('#ghj-mfa-code', '000000');
  await adm.page.click('#ghj-mfa-box button[type=submit]');
  await adm.page.waitForSelector('text=That code did not work');
  assert.equal(await adm.page.isDisabled(sw), true);

  await adm.page.fill('#ghj-mfa-code', MFA_CODE);
  await adm.page.click('#ghj-mfa-box button[type=submit]');
  await adm.page.waitForSelector('#ghj-mfa-card:has-text("This sign-in is confirmed with a code")');
  assert.equal(await setting(b), false, 'setting it up did not switch the requirement on');
  assert.equal(await adm.page.isDisabled(sw), false, 'now it can be turned on');
  assert.equal(await adm.page.locator('#ghj-mfa-card li').count(), 1);

  // Turning it on asks first.
  await adm.page.check(sw);
  await adm.page.waitForSelector('#ghj-mfa-card:has-text("Required for administrators: on")');
  assert.equal(await setting(b), true);
  assert.match(dialogs.join('\n'), /every administrator sign-in will ask for a code/);

  // The only authenticator cannot be removed while it is required.
  await adm.page.click('[data-act=mfa-remove]');
  await adm.page.waitForSelector('text=This is the only authenticator');
  assert.equal(await adm.page.locator('#ghj-mfa-card li').count(), 1);

  // A spare one can be added, and then one can be removed.
  await adm.page.click('[data-act=mfa-add]');
  await adm.page.waitForSelector('#ghj-mfa-code');
  await adm.page.fill('#ghj-mfa-code', MFA_CODE);
  await adm.page.click('#ghj-mfa-box button[type=submit]');
  await adm.page.waitForFunction(() => document.querySelectorAll('#ghj-mfa-card li').length === 2);
  assert.match(await adm.page.textContent('#ghj-mfa-card'), /Spare authenticator/);
  await adm.page.click('#ghj-mfa-card li:last-child [data-act=mfa-remove]');
  await adm.page.waitForFunction(() => document.querySelectorAll('#ghj-mfa-card li').length === 1);
  await adm.ctx.close();

  // A new sign-in: the admin page asks for the code before showing anything.
  const again = await open(browser, { backend: b.handle });
  await login(again.page, PEOPLE.admin);
  await again.page.evaluate(() => showView('admin'));
  await again.page.waitForSelector('#ghj-admin-root:has-text("Confirm it is you")');
  assert.equal(await again.page.locator('#ghj-admin-root .ghj-pf-tab').count(), 0, 'no admin tabs before the code');
  assert.equal(await again.page.locator('#ghj-admin-root img[alt^="QR code"]').count(), 0, 'no new set-up is offered to a sign-in without the code');
  await again.page.fill('#ghj-admin-root input[name=code]', MFA_CODE);
  await again.page.click('#ghj-admin-root button[type=submit]');
  await again.page.waitForSelector('#ghj-admin-root .ghj-pf-tab:has-text("Overview")');

  // And it can be switched off again (the way back if it is ever not wanted).
  await tab(again.page, 'Switches and prices');
  await again.page.uncheck(sw);
  await again.page.waitForSelector('#ghj-mfa-card:has-text("Required for administrators: off")');
  assert.equal(await setting(b), false);
  assert.deepEqual(again.errors, []);
  await again.ctx.close();
});

test('a new password needs the code when the account has two-step sign-in, and only then', async () => {
  const b = await makeBackend();
  const banner = (page, id, text) => page.waitForFunction(([i, x]) => document.getElementById(i).innerText.includes(x), [id, text]);

  // Set up an authenticator.
  const adm = await open(browser, { backend: b.handle });
  adm.page.on('dialog', (d) => d.accept());
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => showView('admin'));
  await tab(adm.page, 'Switches and prices');
  await adm.page.click('[data-act=mfa-add]');
  await adm.page.fill('#ghj-mfa-code', MFA_CODE);
  await adm.page.click('#ghj-mfa-box button[type=submit]');
  await adm.page.waitForSelector('#ghj-mfa-card:has-text("This sign-in is confirmed with a code")');
  await adm.ctx.close();

  // The reset email: the window asks for the code; no code or a wrong one saves nothing.
  const { ctx, page, errors } = await open(browser, { backend: b.handle, url: b.resetLink(PEOPLE.admin) });
  await page.waitForSelector('#ghj-rp-code', { state: 'visible' });
  await page.fill('#ghj-rp-pw', 'new-password-1');
  await page.fill('#ghj-rp-pw-conf', 'new-password-1');
  await page.click('#ghj-rp-btn');
  await banner(page, 'ghj-reset-banner', '6-digit code');
  await page.fill('#ghj-rp-code', '000000');
  await page.click('#ghj-rp-btn');
  await banner(page, 'ghj-reset-banner', 'That code did not work');
  assert.deepEqual(b.newPasswords, []);
  await page.fill('#ghj-rp-code', '246 810');
  await page.click('#ghj-rp-btn');
  await banner(page, 'ghj-reset-banner', 'Password updated');
  assert.deepEqual(b.newPasswords, [PEOPLE.admin.id]);
  assert.deepEqual(errors, []);
  await ctx.close();

  // The Account page, after a sign-in without the code.
  const acct = await open(browser, { backend: b.handle });
  await login(acct.page, PEOPLE.admin);
  await acct.page.evaluate(() => showView('account'));
  assert.equal(await acct.page.isVisible('#ghj-acct-code'), false);
  await acct.page.fill('#ghj-acct-pw', 'new-password-2');
  await acct.page.fill('#ghj-acct-pwc', 'new-password-2');
  await acct.page.click('#ghj-acct-pw-btn');
  await acct.page.waitForSelector('#ghj-acct-code', { state: 'visible' });
  await acct.page.fill('#ghj-acct-code', MFA_CODE);
  await acct.page.click('#ghj-acct-pw-btn');
  await banner(acct.page, 'ghj-acct-pw-banner', 'Password updated');
  assert.equal(b.newPasswords.length, 2);
  await acct.ctx.close();

  // Somebody without two-step sign-in is never asked.
  const other = Object.values(PEOPLE).find((p) => p !== PEOPLE.admin);
  const plain = await open(browser, { backend: b.handle, url: b.resetLink(other) });
  await plain.page.waitForSelector('#ghj-rp-pw', { state: 'visible' });
  await plain.page.fill('#ghj-rp-pw', 'new-password-3');
  await plain.page.fill('#ghj-rp-pw-conf', 'new-password-3');
  await plain.page.click('#ghj-rp-btn');
  await banner(plain.page, 'ghj-reset-banner', 'Password updated');
  assert.equal(await plain.page.isVisible('#ghj-rp-code'), false);
  await plain.ctx.close();
});
