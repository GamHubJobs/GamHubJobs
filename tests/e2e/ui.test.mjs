// The modernised interface (ui/, css/ui.css): real data on the homepage, job filters with a shareable address,
// step-by-step forms, navigation with real links, and no sideways scrolling on any page or theme.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, open, reach } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

const AXE = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

test('homepage: rows and counts come from the open jobs, and the search opens matching results', async () => {
  const { ctx, page, errors } = await open(browser);
  await page.waitForSelector('#home-closing .home-row');
  const real = await page.evaluate(() => ghjOpenJobs().map((j) => j.title));
  const shown = await page.$$eval('#home-closing strong', (e) => e.map((x) => x.textContent));
  assert.ok(shown.length > 0 && shown.every((t) => real.includes(t)));
  assert.match(await page.textContent('#home-count'), new RegExp(`\\b${real.length} open job`));
  await page.fill('#home-q', 'accountant');
  await page.click('#home-search button');
  await page.waitForSelector('#js-job-grid .js-card');
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, '/job-search?q=accountant');
  assert.equal(await page.inputValue('#js-keyword'), 'accountant');
  const n = await page.evaluate(() => ghjOpenJobs().filter((j) => `${j.title} ${j.company} ${j.category} ${j.location} ${j.description}`.toLowerCase().includes('accountant')).length);
  assert.equal(await page.locator('#js-job-grid .js-card').count(), n);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('job filters: every field that has jobs can be chosen, the address can be shared, and clearing works', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/job-search' });
  await page.waitForSelector('.explorer-side .pick');
  const fields = await page.evaluate(() => [...new Set(ghjOpenJobs().map((j) => j.category))].sort());
  const offered = await page.$$eval('.explorer-side fieldset:first-child .pick span', (e) => e.map((x) => x.textContent).sort());
  assert.deepEqual(offered, fields);
  await page.click(`.explorer-side .pick:has(span:text-is("${fields[0]}"))`);
  const n = await page.evaluate((f) => ghjOpenJobs().filter((j) => j.category === f).length, fields[0]);
  await page.waitForFunction((x) => document.querySelectorAll('#js-job-grid .js-card').length === x, n);
  await page.waitForFunction((f) => new URLSearchParams(location.search).get('cat') === f, fields[0]);
  const url = new URL(page.url());
  await page.click('.chip-clear');
  await page.waitForFunction(() => location.search === '' && !document.querySelector('.chip-clear'));
  await ctx.close();

  const shared = await open(browser, { url: url.pathname + url.search });
  await shared.page.waitForFunction((x) => document.querySelectorAll('#js-job-grid .js-card').length === x, n);
  await shared.page.fill('#js-keyword', 'zzzz no such job');
  await shared.page.waitForSelector('.blank');
  await shared.page.click('.blank button');
  await shared.page.waitForSelector('#js-job-grid .js-card');
  assert.deepEqual([...errors, ...shared.errors], []);
  await shared.ctx.close();
});

test('on a phone the filters open in a sheet, and the tab bar moves between pages', async () => {
  const { ctx, page, errors } = await open(browser, { mobile: true, url: '/job-search' });
  await page.click('.explorer-open');
  await page.click('.sheet .pick >> nth=0');
  await page.click('.sheet footer .btn-gold');
  assert.equal(await page.locator('.sheet[open]').count(), 0);
  assert.ok(await page.locator('.chip').count() >= 1);
  await page.click('#tabbar a[data-view=landing]');
  await page.waitForSelector('#view-landing.active');
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(await page.getAttribute('#tabbar a[data-view=landing]', 'aria-current'), 'page');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('saving a job from the list does not open it, and is remembered', async () => {
  const { ctx, page } = await open(browser, { url: '/job-search' });
  await page.waitForSelector('.js-btn-save');
  await page.locator('.js-btn-save').first().click();
  await page.waitForSelector('.js-btn-save[aria-pressed=true]:text-is("Saved")');
  assert.equal(new URL(page.url()).pathname, '/job-search');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('folio_saved_jobs')).length), 1);
  await page.reload();
  await page.waitForSelector('.js-btn-save[aria-pressed=true]');
  await page.locator('.js-card-title a').first().click();
  await page.waitForSelector('#view-job-details.active');
  assert.match(new URL(page.url()).pathname, /^\/job\//);
  await page.goBack();
  await page.waitForSelector('#view-job-search.active');
  await ctx.close();
});

test('forms in steps: Continue checks the step, Back keeps the answers, and a mistake elsewhere is shown', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/post-a-job' });
  await page.waitForSelector('#post-job-form[data-steps]');
  await page.click('#post-job-form [data-next]');
  assert.equal(await page.getAttribute('#pj-company', 'aria-invalid'), 'true');
  assert.equal(await page.isVisible('#pj-title'), false, 'still on the first step');
  await page.fill('#pj-company', 'Example Ltd'); await page.fill('#pj-email', 'hr@example.test');
  await reach(page, '#pj-title');
  await page.fill('#pj-title', 'Clerk');
  // The job field is required, and offers every field the listings use, so the filter keeps one group per field.
  await page.click('#post-job-form [data-next]');
  assert.equal(await page.getAttribute('#pj-category', 'aria-invalid'), 'true');
  assert.deepEqual(await page.evaluate(() => { const all = [...document.querySelectorAll('#pj-category option')].map((o) => o.value); return [...new Set(JOB_LISTINGS.map((j) => j.category))].filter((c) => !all.includes(c)); }), []);
  await page.click('#post-job-form [data-back]');
  assert.equal(await page.inputValue('#pj-company'), 'Example Ltd');
  await page.evaluate(() => GHJFeedback.fieldError('pj-title', 'Check this'));
  await page.waitForSelector('#pj-title', { state: 'visible' });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('navigation: links have real addresses, the menu works by keyboard, and each page module loads', async () => {
  const { ctx, page, errors } = await open(browser);
  const hrefs = await page.$$eval('.nav-links a:not([data-guides]), #mobile-drawer a[data-view], #tabbar a', (e) => e.map((x) => x.getAttribute('href')));
  assert.ok(hrefs.every((h) => /^\/[a-z-]*$/.test(h)), hrefs.join(' '));
  await page.focus('.nav-menu summary');
  await page.keyboard.press('Enter');
  assert.equal(await page.isVisible('.nav-menu-panel'), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('.nav-menu-panel'), false);
  await page.click('.nav-links > a[data-view=career-guide]');
  await page.waitForSelector('#view-career-guide.active .ch-card'); // its code is downloaded now, not before
  await page.click('.nav-links > a[data-view=companies]');
  await page.waitForSelector('#view-companies.active');
  assert.equal(await page.evaluate(() => GHJTour.isActive()), false, 'no guide starts by itself');
  await page.click('.nav-menu summary');
  await page.click('.nav-menu-panel [data-guides]');
  await page.click('#ghj-guides [data-run="list-company"], #ghj-guides [data-run]');
  await page.waitForFunction(() => GHJTour.isActive());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('cookies: refusing keeps analytics off, now and on the next visit', async () => {
  const { ctx, page } = await open(browser, { consent: false });
  const analytics = () => page.evaluate(() => dataLayer.length);
  await page.click('#cookie-banner button:has-text("No thanks")');
  assert.match(await page.evaluate(() => localStorage.getItem('folio_cookie_consent')), /^declined-/);
  assert.equal(await analytics(), 0, 'nothing is recorded, not even the refusal');
  await page.reload();
  await page.waitForTimeout(800);
  assert.equal(await page.isVisible('#cookie-banner'), false, 'not asked again');
  assert.equal(await analytics(), 0, 'nothing is recorded, not even the refusal');
  await ctx.close();
});

test('a company logo that cannot be loaded becomes initials, not a broken picture', async () => {
  const { ctx, page } = await open(browser, { url: '/companies' });
  const card = page.locator('.co-card:has-text("InSIST Global")');
  await card.scrollIntoViewIfNeeded();
  await card.locator('.company-logo-initials:visible').waitFor();
  assert.equal(await card.locator('img').count(), 0);
  await ctx.close();
});

test('"Latest" puts the newest job first, whatever order the jobs arrived in', async () => {
  const { ctx, page } = await open(browser, { url: '/job-search' });
  await page.waitForSelector('#js-job-grid .js-card');
  await page.evaluate(() => { JOB_LISTINGS.push({ ...ghjOpenJobs()[0], id: 'newest-one', title: 'Newest Job', postedDate: '2026-12-19' }); document.dispatchEvent(new CustomEvent('ghj:jobs')); });
  await page.waitForSelector('#js-job-grid .js-card:first-child :text("Newest Job")');
  await ctx.close();
});

for (const theme of ['dark', 'light']) for (const mobile of [false, true]) {
  test(`no page scrolls sideways or raises an error: ${theme}, ${mobile ? 'phone' : 'computer'}`, async () => {
    const { ctx, page, errors } = await open(browser, { theme, mobile });
    const views = await page.evaluate(() => VIEWS.filter((v) => !['job-details', 'company-profile', 'talent-profile', 'interview-prep', 'preview'].includes(v)));
    const wide = [];
    const width = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const v of views) {
      await page.evaluate((x) => showView(x), v);
      await page.waitForTimeout(150);
      if (await width() > 1) wide.push(v);
    }
    await page.evaluate(() => openJobPage(ghjOpenJobs()[1]));
    await page.waitForTimeout(150);
    if (await width() > 1) wide.push('job-details');
    assert.deepEqual(wide, []);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

/** What the accessibility checker (axe, WCAG A and AA) says about the page on screen. */
async function check(page, name, found) {
  await page.waitForTimeout(600); // entrances finish, so colours are final
  if (!await page.evaluate(() => 'axe' in window)) await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(() => axe.run({ include: ['#navbar', '.view.active'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'], resultTypes: ['violations'] }));
  for (const v of r.violations) for (const n of v.nodes) found.push(`${name}: ${v.id} ${n.target.join(' ')} ${(n.any[0]?.message || '').slice(0, 130)}`);
}
for (const theme of ['dark', 'light']) {
  test(`accessibility checker finds nothing on the public pages: ${theme}`, async () => {
    const { ctx, page } = await open(browser, { theme });
    const found = [];
    for (const v of ['landing', 'job-search', 'companies', 'talent-board', 'career-guide', 'employer', 'add-company', 'talent-post', 'smart-search', 'coverletter', 'wizard', 'privacy']) {
      await page.evaluate((x) => showView(x), v); await check(page, v, found);
    }
    await page.evaluate(() => openJobPage(ghjOpenJobs()[1])); await check(page, 'job page', found);
    assert.deepEqual(found, []);
    await ctx.close();
  });
  test(`accessibility checker finds nothing on the dashboards: ${theme}`, async () => {
    const b = await makeBackend();
    await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title: 'River Clerk', company: 'River Example Ltd', email: 'hr@example.test', location: 'Banjul', description: 'A made-up job.', application_mode: 'both', plan: 'free' } });
    const found = [];
    for (const [who, view, tabs] of [['employer', 'dashboard', ['My jobs', 'Payments', 'Settings']], ['admin', 'admin', ['Jobs', 'Users', 'Switches']]]) {
      const { ctx, page } = await open(browser, { theme, backend: b.handle });
      await page.evaluate(([email, password]) => supabaseClient.auth.signInWithPassword({ email, password }).then(() => {}), [PEOPLE[who].email, PASSWORD]);
      await page.waitForFunction(() => currentUser);
      await page.evaluate((x) => showView(x), view);
      await page.waitForSelector(`#view-${view} .ghj-pf-tab`); await check(page, view, found);
      for (const t of tabs) { await page.click(`#view-${view} .ghj-pf-tab:has-text("${t}")`); await check(page, view + ' ' + t, found); }
      await ctx.close();
    }
    assert.deepEqual(found, []);
  });
}

test('a job that arrives just before the job search starts listening is still shown', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    const add = document.addEventListener;
    window.__late = 0; // The homepage and the job search each start listening; the last one is the job search.
    document.addEventListener = function (type, ...rest) {
      if (type === 'ghj:jobs') {
        const n = ++window.__late;
        JOB_LISTINGS.push({ ...JOB_LISTINGS[0], id: `late-${n}`, title: `Late Arrival ${n}`, postedDate: '2026-12-19', deadline: '2027-01-30' });
        document.dispatchEvent(new CustomEvent('ghj:jobs'));
      }
      return add.call(this, type, ...rest);
    };
  });
  const { page } = await open(browser, { url: '/job-search', context: ctx });
  await page.waitForFunction(() => window.__late && document.querySelector('#js-job-grid .js-card'));
  await page.waitForTimeout(500);
  const last = await page.evaluate(() => window.__late);
  await page.waitForSelector(`#js-job-grid :text("Late Arrival ${last}")`, { timeout: 5000 });
  await ctx.close();
});

test('sign-in by keyboard: Tab stays inside the window, Escape goes back to the button', async () => {
  const { page, ctx, errors } = await open(browser, { url: '/job-search' });
  await page.focus('#nav-login-btn'); await page.keyboard.press('Enter');
  await page.waitForSelector('#ghj-auth-overlay.open');
  const inside = () => page.evaluate(() => !!document.activeElement.closest('#ghj-auth-overlay'));
  for (let i = 0; i < 14; i++) { assert.ok(await inside(), 'Tab ' + i); await page.keyboard.press('Tab'); }
  for (let i = 0; i < 10; i++) { await page.keyboard.press('Shift+Tab'); assert.ok(await inside(), 'back ' + i); }
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.activeElement.id === 'nav-login-btn');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('every page has one main region and one main heading, and "Skip to content" leads to it', async () => {
  const { page, ctx } = await open(browser);
  for (const v of ['landing', 'job-search', 'discover', 'companies', 'talent-board', 'employer', 'add-company', 'talent-post', 'smart-search', 'career-guide', 'wizard', 'builder', 'coverletter', 'privacy', 'terms', 'update-job', 'update-company', 'update-talent', 'not-found']) {
    await page.evaluate((id) => showView(id), v); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const seen = (q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()).length; return { main: seen('main, [role=main]'), title: seen('h1, [role=heading][aria-level="1"]'), skip: document.querySelector(document.querySelector('.skip-link').getAttribute('href'))?.checkVisibility() }; });
    assert.deepEqual(r, { main: 1, title: 1, skip: true }, v);
  }
  await ctx.close();
});

test('sharing window: the round sign and the "Unlocked" step both show a picture', async () => {
  for (const type of ['cv', 'coverletter', 'talent']) {
    const { page, ctx, errors } = await open(browser, { mobile: true });
    await page.evaluate((t) => showUnlockModal(t, () => {}), type);
    await page.waitForFunction(() => { const b = document.querySelector('.ghj-unlock-icon svg path').getBoundingClientRect(); return b.width > 24 && b.height > 24; }, null, { timeout: 5000 });
    assert.equal((await page.innerText('#ghj-unlock-share-btn')).trim(), 'Share on WhatsApp');
    await page.evaluate(() => { document.getElementById('ghj-unlock-complete').style.display = ''; });
    await page.waitForFunction(() => document.querySelector('.ghj-unlock-complete-icon svg path').getBoundingClientRect().width > 24, null, { timeout: 5000 });
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test('job matching: a skill the job does not mention is called that, not "missing"', async () => {
  const { page, ctx, errors } = await open(browser, { url: '/smart-ai-search' });
  const { title, known } = await page.evaluate(() => { const j = ghjOpenJobs()[0]; return { title: j.title, known: j.title.split(/\s+/).find((w) => w.length > 3) }; });
  await page.fill('#ss-title', title); await page.fill('#ss-skills', `${known}, underwater basket weaving`);
  await page.click('button:has-text("Find my matches")');
  const card = page.locator('#ss-results-content .ss-job-card', { hasText: title }).first(); await card.waitFor();
  const rows = await card.locator('.ss-skill-row').evaluateAll((e) => e.map((r) => [r.firstElementChild.textContent, [...r.querySelectorAll('.ss-tag')].map((t) => t.textContent)]));
  assert.deepEqual(rows, [['Matched', [known.toLowerCase()]], ['Not mentioned in this job', ['underwater basket weaving']]]);
  assert.equal(await page.textContent('#ss-section-skills h3'), 'Your skills these jobs do not mention');
  assert.match(await page.locator('.ss-improve-pill', { hasText: 'underwater' }).textContent(), /not mentioned in (\d+) of \1 jobs?/);
  assert.doesNotMatch(await page.locator('#view-smart-search').innerText(), /missing|appears in/i);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('from the career guide to the right jobs, also when the job list is slow to load', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/career-guide' });
  await page.route('**/assets/ui/**', async (r) => { await new Promise((go) => setTimeout(go, 1500)); await r.fallback(); });
  for (const [go, want] of [[() => chBrowseType('Internship'), { type: 'Internship' }], [() => chBrowseJobs('finance'), { q: /./ }], [() => cgBrowseJobs('sales'), { q: /./ }]]) {
    await page.goto('http://app.local/career-guide');
    await page.waitForFunction(() => typeof cgBrowseJobs === 'function' && typeof chBrowseType === 'function' && typeof GHJSEO !== 'undefined');
    await page.evaluate(go);
    await page.waitForSelector('#js-job-grid .explorer .chip, #js-job-grid .explorer .blank, #js-job-grid .explorer .js-card');
    const q = new URL(page.url()).searchParams;
    if (want.type) {
      assert.equal(q.get('type'), want.type);
      const types = await page.evaluate(() => [...document.querySelectorAll('#js-job-grid .js-card-title')].map((e) => JOB_LISTINGS.find((j) => j.title === e.textContent.trim())?.type));
      assert.ok(types.length && types.every((t) => t === want.type), types.join());
    } else {
      assert.match(q.get('q'), want.q);
      assert.equal(await page.inputValue('#js-keyword'), q.get('q'));
    }
  }
  await page.goBack();
  await page.waitForSelector('#view-career-guide.active');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('every quiz result opens a career, and sales and customer support open the closest one', async () => {
  const { ctx, page } = await open(browser, { url: '/career-guide' });
  const map = await page.evaluate(() => Object.fromEntries(Object.keys(CG_CAREERS).map((id) => [id, CP_CAREERS[CP_QUIZ_MAP[id]]?.name])));
  assert.deepEqual(Object.entries(map).filter(([, name]) => !name), []);
  assert.deepEqual([map.sales, map.support, map.accounting], ['Marketing & Communications', 'Business Administration', 'Finance & Accounting']);
  await ctx.close();
});
