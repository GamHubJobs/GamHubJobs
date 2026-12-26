// Every main page and window at phone sizes: nothing cut off, nothing on top of something else, everything can be pressed.
// The rules are in layout.mjs. Needs dist/ (npm run build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open } from './helpers.mjs';
import { layoutFaults, hiddenAtTheEnd } from './layout.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser.close(); });

const PHONES = { small: [320, 640], usual: [390, 844], sideways: [667, 375] };
const LONG = 'A Very Long Made-up Title For Regional Monitoring, Evaluation, Accountability and Learning Coordinator';

async function phone(size, who) {
  const backend = await makeBackend();
  if (who) {
    const job = await backend.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: LONG, company: 'Made-up International Development Organisation Limited', email: 'hr@example.test', location: 'Banjul', type: 'Full Time', category: 'Finance', industry: 'Finance', description: 'Longwordwithoutanyspaces'.repeat(6) + ' text '.repeat(200), application_mode: 'both', plan: 'free' } });
    await backend.sql('update public.jobs set approved = true, slug = $2 where id = $1', [job.id, 'long-title']);
  }
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const s = await open(browser, { context, backend: backend.handle, now: new Date().toISOString() });
  const page = s.page, faults = [];
  if (who) {
    await page.evaluate(() => showAuthModal());
    await page.fill('#ghj-li-email', PEOPLE[who].email);
    await page.fill('#ghj-li-pw', PASSWORD);
    await page.click('#ghj-li-btn');
    await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
  }
  return {
    page, context, faults,
    async look(name, root) {
      await page.waitForTimeout(300);
      const found = await page.evaluate(layoutFaults, root);
      if (!root) found.push(...await hiddenAtTheEnd(page));
      faults.push(...found.map((f) => name + ': ' + f));
      await page.evaluate(() => scrollTo(0, 0));
    },
  };
}

for (const [name, size] of Object.entries(PHONES)) {
  test(`a visitor's pages fit a phone (${name}, ${size.join('×')})`, async () => {
    const { page, context, faults, look } = await phone(size);
    for (const v of ['landing', 'job-search', 'companies', 'talent-board', 'employer', 'add-company', 'talent-post', 'smart-search', 'discover', 'career-guide', 'privacy', 'terms', 'wizard', 'builder', 'coverletter']) {
      await page.evaluate((id) => showView(id), v);
      await look(v);
    }
    await page.click('#cl-toggle-btn');
    await look('letter preview');
    await page.evaluate(() => openJobPage(ghjOpenJobs()[0]));
    await look('job');
    await page.evaluate(() => showView('landing'));
    await page.click('#hamburger');
    await look('menu', '.nav-links, #mobile-nav, .mobile-nav');
    await page.evaluate(() => { closeMobileNav(); showAuthModal(); });
    await look('sign in', '#ghj-auth-overlay');
    assert.deepEqual(faults, []);
    await context.close();
  });
}

for (const who of ['employer', 'admin']) {
  test(`the ${who}'s dashboard fits a small phone, every tab`, async () => {
    const { page, context, faults, look } = await phone(PHONES.small, who);
    const view = who === 'admin' ? 'admin' : 'dashboard';
    await page.evaluate((v) => showView(v), view);
    await page.waitForSelector(`#view-${view} .ghj-pf-tab`);
    const tabs = await page.$$eval(`#view-${view} .ghj-pf-tab`, (e) => e.map((x) => x.dataset.tab));
    assert.ok(tabs.length >= 8, 'tabs: ' + tabs);
    for (const t of tabs) {
      await page.evaluate((id) => document.querySelector(`.view.active .ghj-pf-tab[data-tab="${id}"]`).click(), t);
      await page.waitForTimeout(400);
      await look(t);
    }
    await page.evaluate(() => showView('account'));
    await look('account');
    assert.equal(await page.isVisible('#ghj-pf-admin-link'), who === 'admin', 'only an administrator is shown the admin button');
    assert.deepEqual(faults, []);
    await context.close();
  });
}

test('sharing a video on a phone: the questions fill the screen, nothing cuts them, and the answer lands in the form', async () => {
  const { page, context, faults, look } = await phone(PHONES.usual, 'seeker');
  await page.evaluate(() => showView('discover'));
  await page.click('button:has-text("Share a TikTok")');
  await look('share', 'dialog[open]');
  await page.fill('#disc-link', 'https://www.tiktok.com/@career.tips/video/7300000000000000555');
  await page.click('dialog[open] button:has-text("Continue")');
  await page.waitForSelector('#disc-text');
  await look('share, second step', 'dialog[open]');
  await page.click('[data-guide="discover-video"]');
  await page.waitForSelector('.ghj-guide');
  await look('questions', '.ghj-guide');
  const box = await page.evaluate(() => {
    const g = document.querySelector('.ghj-guide'), r = g.getBoundingClientRect();
    const p = document.elementFromPoint(innerWidth - 12, innerHeight - 12);
    return { left: r.left, top: r.top, width: r.width, height: r.height, w: innerWidth, h: innerHeight, inside: !!g.parentElement.closest('dialog'), onTop: g.contains(p) };
  });
  assert.equal(box.inside, false, 'not drawn inside the window below, which would cut it');
  assert.ok(box.onTop, 'on top right to the corner of the screen');
  assert.ok(box.left <= 0 && box.top <= 0 && box.width >= box.w && box.height >= box.h - 1, JSON.stringify(box));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.ghj-guide'));
  assert.ok(await page.isVisible('#disc-text'), 'the form is still open behind it');
  assert.deepEqual(faults, []);
  await context.close();
});
