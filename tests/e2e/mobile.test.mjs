// Every main page and window at phone sizes: nothing cut off, nothing on top of something else, everything can be pressed.
// The rules are in layout.mjs. Needs dist/ (npm run build).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open } from './helpers.mjs';
import { layoutFaults, coveredOrTiny, hiddenAtTheEnd } from './layout.mjs';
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
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, isMobile: size[0] < 1000, hasTouch: size[0] < 1000, serviceWorkers: 'block' });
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
      const found = [...await page.evaluate(layoutFaults, root), ...await page.evaluate(coveredOrTiny, root)];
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
    await look('menu', '#mobile-drawer');
    await page.evaluate(() => { closeMobileNav(); showAuthModal(); });
    await look('sign in', '#ghj-auth-overlay');
    assert.deepEqual(faults, []);
    await context.close();
  });
}

for (const size of [[320, 640], [768, 1024], [1440, 900]]) {
  test(`inner pages, side panels and every form step fit (${size.join('×')})`, async () => {
    const { page, context, faults, look } = await phone(size);
    for (const v of ['landing', 'job-search', 'companies', 'talent-board', 'update-job', 'update-company', 'update-talent']) { await page.evaluate((id) => showView(id), v); await look(v); }
    for (const v of ['employer', 'add-company', 'talent-post']) {
      await page.evaluate((id) => showView(id), v);
      await page.waitForSelector('.view.active .step');
      const n = await page.evaluate(() => document.querySelectorAll('.view.active .step').length);
      assert.ok(n > 2, v + ' has steps');
      for (let i = 0; i < n; i++) {
        await page.evaluate((k) => document.querySelectorAll('.view.active .step').forEach((s, j) => { s.hidden = j !== k; }), i);
        assert.ok(await page.evaluate((k) => { const last = [...document.querySelectorAll('.view.active .step')[k].children].filter((e) => e.checkVisibility()).pop(); return !last.matches('.section-label, .tb-form-section-label, .ghj-up-hint'); }, i), `${v}: step ${i + 1} does not end with the next step's heading`);
        await look(`${v} step ${i + 1}`);
      }
    }
    await page.evaluate(() => showView('smart-search'));
    await page.waitForTimeout(700); // the page has finished sliding in
    await page.evaluate(() => ssToggleBookmarksPanel());
    await page.waitForTimeout(400);
    await look('saved jobs', '.ss-bookmarks-panel');
    await page.evaluate(() => { ssToggleBookmarksPanel(); showView('preview'); });
    await page.waitForTimeout(700);
    await page.evaluate(() => toggleCustomizer());
    await page.waitForTimeout(400);
    await look('cv options', '#customizer-panel');
    await page.evaluate(() => { toggleCustomizer(); ipOpenForJob(ghjOpenJobs()[0].id); });
    await look('interview');
    await page.evaluate(() => ipStartSession());
    await look('interview question');
    // A message never lies on the bottom bar or on the WhatsApp button.
    await page.evaluate(() => { showView('job-search'); toast('A made-up message', 'success', 20000); });
    await page.waitForSelector('.toast');
    await page.waitForTimeout(500);
    const hit = await page.evaluate(() => { const t = document.querySelector('.toast').getBoundingClientRect(); return [...document.querySelectorAll('#tabbar, .wa-btn')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.height && r.top < t.bottom && r.bottom > t.top && r.left < t.right && r.right > t.left; }).map((e) => e.id || e.className); });
    assert.deepEqual(hit, []);
    assert.deepEqual(faults, []);
    await context.close();
  });
}

test('drop-down fields keep their arrow, empty, chosen and wrong, in the light and the dark look', async () => {
  const { page, context } = await phone(PHONES.usual);
  await page.evaluate(() => showView('employer'));
  for (const theme of ['light', 'dark']) {
    const got = await page.evaluate((t) => {
      document.documentElement.setAttribute('data-theme', t);
      const s = document.querySelector('#pj-industry, .view.active select.form-control');
      const arrow = () => getComputedStyle(s).backgroundImage.includes('svg');
      const all = [arrow()]; s.focus({ preventScroll: true }); all.push(arrow()); s.classList.add('invalid'); all.push(arrow()); s.blur(); s.classList.remove('invalid');
      return all;
    }, theme);
    assert.deepEqual(got, [true, true, true], theme);
  }
  await context.close();
});

for (const who of ['employer', 'admin']) {
  test(`the ${who}'s dashboard fits a small phone, every tab`, async () => {
    const { page, context, faults, look } = await phone(PHONES.small, who);
    const view = who === 'admin' ? 'admin' : 'dashboard';
    await page.evaluate((v) => showView(v), view);
    await page.waitForSelector(`#view-${view} .ghj-pf-tab`, { state: "attached" });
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

test('a dashboard on a phone: one field for the sections, dates that can be seen, prices without sliding, the log in words', async () => {
  const { page, context } = await phone(PHONES.usual, 'admin');
  await page.evaluate(() => showView('admin'));
  await page.waitForSelector('.ghj-pf-pick select');
  assert.equal(await page.isVisible('#view-admin .ghj-pf-tabs'), false, 'the cut-off row of tabs is gone');
  const go = async (to) => { await page.selectOption('.ghj-pf-pick select', to); await page.waitForFunction((t) => location.search.includes(t) && !document.querySelector('#ghj-admin-panel [aria-busy], #ghj-admin-panel .row-skel'), to); await page.waitForTimeout(400); };
  const boxes = (sel) => page.$$eval(sel, (e) => e.filter((x) => x.offsetWidth).map((x) => { const r = x.getBoundingClientRect(); return { top: Math.round(r.top), left: r.left, right: r.right, width: r.width, height: r.height }; }));

  await go('research');
  assert.equal(await page.inputValue('.ghj-pf-pick select'), 'research', 'the field names the open section');
  const [from, to] = await boxes('#ghj-research-form input');
  assert.ok(from.height >= 44 && from.width > 120 && to.width > 120, 'empty dates keep their size');
  assert.equal(from.top, to.top, 'From and To stand side by side');
  const [show, csv] = await boxes('#ghj-research-form button');
  assert.equal(show.top, csv.top, 'the two buttons stand together');
  assert.ok(show.top > from.top + from.height, 'under the dates');
  assert.equal((await page.textContent('#ghj-admin-panel')).match(/people in every group/g).length, 1, 'said once, not on every card');

  await go('settings');
  for (const b of await boxes('.ghj-pf-prices :is(input, button)')) assert.ok(b.left >= 0 && b.right <= 390, 'inside the screen: ' + JSON.stringify(b));

  await go('audit');
  const log = await page.textContent('#ghj-admin-panel .ghj-pf-admin-card .ghj-pf-head');
  assert.match(log, /^(Job|Switch|Discover post|Company|Talent|Payment)/); assert.doesNotMatch(log, /job\.create|[0-9a-f]{8}-/, 'no codes in the headline');
  await context.close();
});

test('a job on a phone: Apply, Share and Save fit in one row that stays in sight', async () => {
  const { page, context } = await phone(PHONES.usual);
  await page.evaluate(() => openJobPage(ghjOpenJobs()[0]));
  await page.waitForSelector('#jd-page-actions [data-act="save-job"]');
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => 0))));   // the page slides in
  const bar = await page.$$eval('#jd-page-actions button', (e) => e.map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.top), r.right]; }));
  assert.equal(new Set(bar.map((b) => b[0])).size, 1, 'one row: ' + bar); assert.ok(bar.every((b) => b[1] <= 390));
  assert.equal(await page.locator('#jd-page-more button').count(), 2, 'practice and report are below it');
  await page.evaluate(() => openJobPage(ghjOpenJobs()[1])); await page.waitForTimeout(500);
  assert.equal(await page.locator('#jd-page-more button').count(), 2, 'not doubled by a second job');
  await context.close();
});
