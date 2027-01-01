// Jobs, companies and talent a page at a time, in a real Chrome against the real SQL (17_paged_lists.sql), with 300 made-up
// jobs, 70 companies and 120 profiles. Each check compares what the page shows with what the database holds.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, open } from './helpers.mjs';
import { makeBackend } from './platform-backend.mjs';

let browser, b;
const now = new Date().toISOString();
before(async () => {
  [browser, b] = await Promise.all([launch(), makeBackend()]);
  await b.db.exec(readFileSync(new URL('../../database/supabase/dev_sample_lists.sql', import.meta.url), 'utf8'));
});
after(() => browser?.close());

/** Opens a page and keeps the size of every answer from the database. */
async function visit(url, { change, ...more } = {}) {
  const got = [];
  const backend = async (r, req, u, cors) => {
    const fulfill = r.fulfill.bind(r);
    const spy = { fulfill: (o) => { got.push({ path: u.pathname, bytes: (o.body || '').length, body: o.body, ask: req.method() === 'POST' ? req.postDataJSON() : null }); return fulfill(o); }, abort: () => r.abort() };
    if (change && await change(spy, u, cors, req)) return undefined;
    return b.handle(spy, req, u, cors);
  };
  return { ...await open(browser, { url, now, backend, ...more }), got };
}
const text = (page, sel) => page.textContent(sel).then((t) => t.replace(/\s+/g, ' ').trim());
const has = (page, sel, want) => page.waitForFunction(([s, w]) => (document.querySelector(s)?.textContent || '').replace(/\s+/g, ' ').includes(w), [sel, want], { timeout: 10000 });
const own = (page) => page.evaluate(() => ghjOpenJobs().filter((j) => !j._db).length);
const STATUS = '.explorer-bar p[role=status]';

test('job search: a small first page, the true total, and "Show more" reaches every job exactly once', async () => {
  const { page, got, errors, ctx } = await visit('/job-search');
  const total = 300 + await own(page);
  await has(page, STATUS, `${total} jobs`);
  assert.equal(await page.locator('.card-list .js-card').count(), 12);
  const jobs = got.filter((g) => g.path.endsWith('browse_jobs'));
  assert.equal(jobs.length, 1, 'one question for the first page');
  assert.equal(JSON.parse(jobs[0].body).rows.length, 24);
  assert.ok(!got.some((g) => g.path === '/rest/v1/jobs'), 'the whole table is not read');
  const ids = await page.evaluate(async () => {
    for (let i = 0; i < 60; i++) {
      const more = [...document.querySelectorAll('.explorer-main > .btn-full')].at(-1);
      if (!more) break;
      if (!more.disabled) more.click();
      await new Promise((r) => setTimeout(r, 60));
    }
    return [...document.querySelectorAll('.card-list .js-featured-tag, .card-list .js-card')].length && ghjOpenJobs().map((j) => j.id);
  });
  await page.waitForFunction((n) => document.querySelectorAll('.card-list .js-card').length === n, total, { timeout: 20000 });
  assert.equal(new Set(ids).size, total);
  const titles = await page.$$eval('.card-list .js-card h3', (e) => e.map((x) => x.textContent.trim()));
  assert.equal(titles.filter((t) => /^(Accountant|Nurse|Driver|Web Developer|Teacher|Waiter) \d+$/.test(t)).length, 300);
  assert.equal(new Set(titles.filter((t) => / \d+$/.test(t))).size, 300, 'nothing twice');
  const ranks = await page.$$eval('.card-list .js-card', (e) => e.map((x) => { const t = x.querySelector('.js-featured-tag')?.textContent; return t === 'Premium' ? 2 : t ? 1 : 0; }));
  assert.deepEqual(ranks, [...ranks].sort((x, y) => y - x), 'paid listings first, all the way down');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('job search: jobs past their deadline are not counted in "of"', async () => {
  // The day after some of the built-in jobs closed, with an empty and with a full database.
  for (const change of [(r, u, cors) => u.pathname.endsWith('browse_jobs') && (r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: '{"rows":[],"total":0,"facets":{}}' }), true), undefined]) {
    const { page, ctx } = await visit('/job-search', { change });
    await page.evaluate(() => { JOB_LISTINGS.filter((j) => !j._db).slice(0, 3).forEach((j) => { j.expired = true; }); document.dispatchEvent(new CustomEvent('ghj:jobs')); });
    assert.ok(await page.evaluate(() => JOB_LISTINGS.length > ghjOpenJobs().length), 'some jobs are closed');
    const total = (change ? 0 : 300) + await own(page);
    await page.waitForFunction(([s, w]) => document.querySelector(s)?.textContent.trim() === w, [STATUS, total + ' jobs'], { timeout: 10000 });
    await ctx.close();
  }
});

test('job search: finds a word that is only in jobs far down the list, without a question for every letter', async () => {
  const { page, got, ctx } = await visit('/job-search');
  await has(page, STATUS, 'jobs');
  const before = got.filter((g) => g.path.endsWith('browse_jobs')).length;
  await page.locator('#js-keyword').pressSequentially('zoomcraft', { delay: 30 });
  await has(page, STATUS, '5 jobs of');
  assert.equal(await page.locator('.card-list .js-card').count(), 5);
  assert.ok(got.filter((g) => g.path.endsWith('browse_jobs')).length - before <= 2, 'typing does not ask for every letter');
  await ctx.close();
});

test('job search: numbers beside the filters are for the whole list, and sorting asks the database', async () => {
  const { page, ctx } = await visit('/job-search?cat=Healthcare');
  const nurses = 50 + await page.evaluate(() => ghjOpenJobs().filter((j) => !j._db && j.category === 'Healthcare').length);
  await has(page, STATUS, `${nurses} jobs of`);
  const beside = await page.$$eval('.explorer-side fieldset:first-child .pick', (e) => Object.fromEntries(e.map((x) => [x.querySelector('span').textContent, Number(x.querySelector('b').textContent)])));
  const finance = 50 + await page.evaluate(() => ghjOpenJobs().filter((j) => !j._db && j.category === 'Finance').length);
  assert.equal(beside.Finance, finance, 'what choosing another field would give');
  await page.selectOption('.explorer-sort select', 'closing');
  await page.waitForTimeout(800);
  const left = await page.$$eval('.card-list .due-left', (e) => e.map((x) => (/today/i.test(x.textContent) ? 0 : parseInt(x.textContent, 10))));
  assert.ok(left.length >= 10 && left[0] <= 2);
  assert.deepEqual(left, [...left].sort((x, y) => x - y), 'closing soonest first');
  await ctx.close();
});

test('home: the numbers cover every open job, and the ones that close first are shown', async () => {
  const { page, ctx } = await visit('/');
  await has(page, '#home-count', `All ${300 + await own(page)} open jobs`);
  const soon = (await b.sql(`select count(*)::int n from public.jobs where slug like 'demo-%' and deadline = to_char(now() + interval '1 day', 'YYYY-MM-DD')`))[0].n;
  assert.ok(soon >= 5);
  await page.waitForFunction(() => document.querySelectorAll('#home-closing li').length === 5 && [...document.querySelectorAll('#home-closing li')].every((l) => /1 day left|today/i.test(l.textContent)), null, { timeout: 10000 });
  await ctx.close();
});

test('companies and talent: pages, search and filters look through the whole list', async () => {
  const { page, got, errors, ctx } = await visit('/companies');
  const mine = await page.evaluate(() => companyListings.filter((c) => !c._db).length);
  await has(page, '#co-result-meta', `Showing 24 of ${70 + mine} companies`);
  await page.click('#co-more button');
  await has(page, '#co-result-meta', `Showing 48 of ${70 + mine}`);
  await page.fill('#co-keyword', 'baobab foods 30');
  await has(page, '#co-result-meta', 'Showing 1 of 1');
  assert.match(await text(page, '.co-card'), /5 open positions|4 open positions/);
  await page.click('.co-card');
  await page.waitForFunction(() => document.querySelectorAll('#cop-jobs-grid .js-card').length >= 4, null, { timeout: 10000 });
  await page.evaluate(() => showView('talent-board'));
  const samples = await page.evaluate(() => TB_PROFILES.filter((p) => !p._db).length);
  await has(page, '#tb-result-meta', `Showing 24 of ${120 + samples} professionals`);
  assert.equal(await page.locator('.tb-card').count(), 24);
  await page.fill('#tb-keyword', 'skill 117');
  await has(page, '#tb-result-meta', 'Showing 1 of 1');
  await page.click('.tb-card .tb-btn-view');
  await page.waitForSelector('#view-talent-profile.active');
  assert.ok(!got.some((g) => /rest\/v1\/(companies|talent_profiles)$/.test(g.path)), 'whole tables are not read');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a shared address opens a job, company or profile that is far down the list', async () => {
  await Promise.all([['/job/demo-job-299', '#jd-page-title', '299'], ['/company/demo-company-69', '#cop-name', '69'], ['/talent/demo-talent-119', '#view-talent-profile', 'Demo Person 119']].map(async ([url, sel, want]) => {
    const { page, ctx } = await visit(url);
    await has(page, sel, want);
    assert.equal(new URL(page.url()).pathname, url);
    await ctx.close();
  }));
});

test('Smart Search and Discover reach jobs that were not in the first page', async () => {
  const { page, errors, ctx } = await visit('/smart-ai-search');
  await page.evaluate(() => ssRunSearch({ skills: 'zoomcraft', title: '', location: '', experience: '', type: '', workmode: '', industry: '', keywords: '' }));
  await page.waitForFunction(() => document.querySelectorAll('#ss-best-grid > *').length >= 5, null, { timeout: 10000 });
  await page.evaluate(() => { showView('discover'); });
  await page.waitForSelector('.disc-card.disc-job');
  await page.click('#disc-tab-jobs');
  for (let i = 0; i < 12; i++) { await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(150); }
  const seen = await page.$$eval('.disc-card.disc-job h3', (e) => e.map((x) => x.textContent));
  assert.ok(seen.length > 60, `${seen.length} jobs while scrolling`);
  assert.equal(new Set(seen).size, seen.length, 'nothing twice');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a broken connection says so, keeps what is there, and "Try again" works', async () => {
  let down = true;
  const { page, ctx } = await visit('/job-search', { change: (r, u) => (down && u.pathname.includes('/rpc/browse_') ? (r.abort(), true) : false) });
  await page.waitForSelector('.explorer-main [role=alert]', { timeout: 15000 });
  assert.equal(await page.locator('.card-list .js-card').count(), Math.min(12, await own(page)), 'the listings of the website itself still show');   // fewer than 12 once some have closed
  down = false;
  await page.click('.explorer-main [role=alert] button');
  await has(page, STATUS, `${300 + await own(page)} jobs`);
  assert.equal(await page.locator('.explorer-main [role=alert]').count(), 0);
  await ctx.close();
});

test('while the database does not have the new functions yet, the site reads the lists as before', async () => {
  const change = (r, u, cors) => (u.pathname.includes('/rpc/browse_') ? (r.fulfill({ status: 404, headers: cors, contentType: 'application/json', body: '{"code":"PGRST202","message":"Could not find the function"}' }), true) : false);
  const { page, errors, ctx } = await visit('/job-search?q=zoomcraft', { change });
  await has(page, STATUS, '5 jobs of');
  await page.evaluate(() => showView('talent-board'));
  await has(page, '#tb-result-meta', 'Showing 24 of 12');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('phone: the lists and their buttons fit the screen', async () => {
  const { page, ctx } = await visit('/companies', { mobile: true });
  await page.waitForSelector('#co-more button');
  for (const v of ['companies', 'talent-board', 'job-search']) {
    await page.evaluate((x) => showView(x), v);
    await page.waitForTimeout(700);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), v);
  }
  await ctx.close();
});
