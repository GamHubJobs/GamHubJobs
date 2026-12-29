// The guides (tour-system.js) in a real Chrome: every guide, on a phone, a tablet and a computer, for each kind of
// person, against the real platform SQL. Fictional people and data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { launch, open, reach, ARTIFACTS } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser;
before(async () => { mkdirSync(ARTIFACTS, { recursive: true }); browser = await launch(); });
after(() => browser?.close());

const SIZES = { phone: { width: 375, height: 740 }, tablet: { width: 820, height: 1180 }, computer: { width: 1280, height: 800 } };
async function visit(size, opts = {}) {
  const p = await open(browser, { mobile: size === 'phone', ...opts });
  await p.page.setViewportSize(SIZES[size]);
  return p;
}
async function login(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', who.email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
const card = '.ghj-guide-card';
const at = (page, id, i) => page.waitForFunction((x) => GHJTour.stepId() === x, `${id}:${i}:step`, { timeout: 15000 });
const state = (page) => page.evaluate(() => GHJTour.state());

/** What a person can see of the step on screen, once everything has stopped moving. */
async function look(page, where) {
  let last = '', still = 0;
  for (let i = 0; i < 60 && still < 4; i++) {
    const now = await page.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(); };
      return r('.ghj-guide-card') + '|' + r('.ghj-guide-ring'); });
    still = now === last ? still + 1 : 0;
    last = now; await page.waitForTimeout(100);
  }
  const s = await page.evaluate(() => {
    const box = (s) => { const { left, top, right, bottom } = document.querySelector(s).getBoundingClientRect(); return { left, top, right, bottom }; };
    const c = box('.ghj-guide-card'), r = box('.ghj-guide-ring');
    const seen = (b) => Math.max(0, Math.min(b.right, innerWidth) - Math.max(b.left, 0)) * Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0));
    const both = Math.max(0, Math.min(c.right, r.right, innerWidth) - Math.max(c.left, r.left, 0)) * Math.max(0, Math.min(c.bottom, r.bottom, innerHeight) - Math.max(c.top, r.top, 0));
    return { cards: document.querySelectorAll('.ghj-guide-card').length, ringHidden: document.querySelector('.ghj-guide-ring').hidden, c, seen: seen(r), covered: both / Math.max(1, seen(r)), w: innerWidth, h: innerHeight,
      wide: document.documentElement.scrollWidth > innerWidth + 1, text: document.querySelector('.ghj-guide-card h2').textContent, title: document.querySelector('.ghj-guide-card .ghj-guide-head span').textContent };
  });
  assert.equal(s.cards, 1, where);
  assert.ok(s.c.left >= 0 && s.c.top >= 0 && s.c.right <= s.w + 1 && s.c.bottom <= s.h + 1, `${where}: the card is not whole on the screen ${JSON.stringify(s.c)}`);
  assert.ok(!s.ringHidden && s.seen > 400, `${where}: what it points at is not on the screen ${JSON.stringify(s)}`);
  assert.ok(s.covered < 0.6, `${where}: the card covers ${Math.round(s.covered * 100)}% of what it is about`);
  assert.ok(!s.wide, `${where}: the page scrolls sideways`);
  return s;
}

/** Goes through a guide to the end. `work[i]` does what the person must do before step i. Returns the steps shown. */
async function walk(page, id, size, { work = {}, from = 'list', shots } = {}) {
  await page.evaluate(([g, f]) => GHJTour.start(g, f), [id, from]);
  const seen = [];
  for (let n = 0; n < 40; n++) {
    await page.waitForFunction(() => !GHJTour.isActive() || /:(step|wait)$/.test(GHJTour.stepId()), null, { timeout: 15000 })
      .catch(async () => { throw new Error(`stuck at ${await page.evaluate(() => GHJTour.stepId())} on ${size}`); });
    const now = await page.evaluate(() => GHJTour.stepId());
    if (!now) return seen;
    const [, i, m] = now.split(':');
    if (m === 'wait') {
      assert.ok(work[i], `${id} on ${size}: nothing brings a person to step ${i}`);
      await work[i](page);
      await at(page, id, i).catch(async () => { throw new Error(`${id} on ${size}: waited for step ${i}, got ${await page.evaluate(() => GHJTour.stepId())}`); });
      continue;
    }
    await look(page, `${id} step ${i} on ${size}`);
    if (shots) await page.screenshot({ path: `${ARTIFACTS}/guide-${id}-${i}-${size}.png` });
    seen.push(Number(i));
    await page.click(card + ' [data-g=next]');
    await page.waitForFunction((x) => GHJTour.stepId() !== x, now);
  }
  throw new Error('no end: ' + id);
}
const SHOTS = !!process.env.GUIDE_SHOTS;
const onward = (sel) => (page) => reach(page, sel);
const WORK = {
  cv: { 1: async (p) => { for (const grid of ['profession', 'palette', 'font']) { await p.click(`#${grid}-grid > *`); await p.click('#wizard-next-btn'); } },
    4: (p) => p.evaluate(() => { saveData('cvData', { name: 'Test Person', title: 'Clerk' }); showView('preview'); }) },
  matching: { 3: async (p) => { await p.fill('#ss-title', 'Accountant'); await p.fill('#ss-skills', 'Excel, Accounting'); await p.click('#ss-filters [onclick="ssRunSearchFromForm()"]'); } },
  'be-found': { 1: async (p) => { await p.fill('#tpp-name', 'Test Person'); await p.fill('#tpp-title', 'Nurse'); await p.selectOption('#tpp-category', { index: 1 }); await p.click('#tp-page-form [data-next]'); },
    2: async (p) => { await p.fill('#tpp-summary', 'A made-up person used only by the automated tests. '.repeat(3)); await reach(p, '#tpp-email'); await p.fill('#tpp-email', 'person@example.test'); await reach(p, '#tb-plan-cards'); } },
  'post-job': { 1: async (p) => { await p.fill('#pj-company', 'Example Ltd'); await p.fill('#pj-email', 'hr@example.test'); await p.click('#post-job-form [data-next]'); },
    2: async (p) => { await p.fill('#pj-title', 'Clerk'); await p.selectOption('#pj-category', 'Finance'); await p.selectOption('#pj-location', { index: 1 }); await p.fill('#pj-deadline', '2027-01-15'); await p.click('#post-job-form [data-next]'); },
    3: async (p) => { await p.fill('#pj-description', 'Keeps the records of the office in order. '.repeat(4)); await p.click('#post-job-form [data-next]'); } },
  'list-company': { 1: async (p) => { await p.fill('#ac-name', 'Example Ltd'); await p.selectOption('#ac-location', { index: 1 }); await p.fill('#ac-email', 'hr@example.test'); await p.click('#add-company-form [data-next]'); },
    2: onward('#company-plan-cards') },
};
const JOB = { title: 'Test Clerk', company: 'Example Ltd', email: 'hr@example.test', location: 'Banjul, Gambia', type: 'Full-Time', category: 'Finance', industry: 'Finance',
  description: 'Keeps the records of the office in order. '.repeat(4), requirements: 'Careful with numbers.', deadline: '2027-01-15', plan: 'free', application_mode: 'both' };
/** A job waiting for review, an unpaid order and a paid one. */
async function busy(b) {
  await b.rpc(PEOPLE.employer.id, 'submit_job', { p: JOB });
  for (const plan of ['premium30', 'premium60']) await b.rpc(PEOPLE.employer.id, 'create_payment_order', { p_type: 'job', p_plan: plan });
  await b.sql(`update public.payments set status = 'paid', paid_at = now() where plan = 'premium60'`).catch(() => {});
  await b.sql(`insert into public.talent_profiles (owner_id, slug, full_name, headline, bio, skills, status, approved_at) values ($1, 'made-up-person', 'Isatou Madeup', 'Accountant', 'A made-up person.', '{Excel}', 'approved', now())`, [PEOPLE.seeker.id]);
}
const span = (n) => [...Array(n).keys()];

for (const size of Object.keys(SIZES)) {
  test(`the guides about Discover, on a ${size}`, async () => {
    const b = await makeBackend();
    await b.rpc(PEOPLE.employer.id, 'submit_tiktok', { p: { url: 'https://www.tiktok.com/@career.tips/video/7300000000000000001', description: 'A made-up video for the tests', category: 'career-advice' } });
    const { ctx, page, errors } = await visit(size, { backend: b.handle });
    assert.deepEqual(await walk(page, 'discover', size, { shots: SHOTS }), span(3));
    assert.deepEqual(await walk(page, 'share-video', size, { shots: SHOTS }), [0, 1], 'signed out: it ends with signing in');
    await login(page, PEOPLE.seeker);
    assert.deepEqual(await walk(page, 'share-video', size, { from: 'again', shots: SHOTS }), [0, 2, 3]);
    await ctx.close();
    const adm = await visit(size, { backend: b.handle });
    await login(adm.page, PEOPLE.admin);
    assert.deepEqual(await walk(adm.page, 'review-videos', size, { shots: SHOTS }), span(2));
    assert.deepEqual([...errors, ...adm.errors], []);
    await adm.ctx.close();
  });

  test(`guides for a visitor and a job seeker, on a ${size}`, async () => {
    const b = await makeBackend();
    const { ctx, page, errors } = await visit(size, { backend: b.handle });
    const go = (id, o) => walk(page, id, size, { work: WORK[id], shots: SHOTS, ...o });
    assert.deepEqual(await go('welcome'), { phone: [0, 1, 2, 4], tablet: [0, 2, 3, 4], computer: span(5) }[size]);
    assert.deepEqual(await go('find-job'), span(8), 'signed out: it ends with signing in');
    await login(page, PEOPLE.seeker);
    assert.deepEqual(await go('find-job', { from: 'again' }), [0, 1, 2, 3, 4, 5, 6, 8]);
    assert.deepEqual(await go('cv'), span(7));
    const s1 = await state(page); assert.equal(s1.done.length, 3); assert.equal(s1.at, null);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`the other guides for a job seeker, on a ${size}`, async () => {
    const b = await makeBackend();
    const { ctx, page, errors } = await visit(size, { backend: b.handle });
    const go = (id, o) => walk(page, id, size, { work: WORK[id], shots: SHOTS, ...o });
    await login(page, PEOPLE.seeker);
    assert.deepEqual(await go('letter'), span(4));
    assert.deepEqual(await go('matching'), span(4));
    assert.deepEqual(await go('be-found'), span(5));
    assert.deepEqual(await go('career'), span(4));
    assert.deepEqual(await go('my-dashboard'), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(await go('account'), span(4));
    const s = await state(page);
    assert.equal(s.done.length, 6); assert.equal(s.at, null);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test(`guides for an employer and an administrator, on a ${size}`, async () => {
    const b = await makeBackend();
    await busy(b);
    const { ctx, page, errors } = await visit(size, { backend: b.handle });
    let go = (id, o) => walk(page, id, size, { work: WORK[id], shots: SHOTS, ...o });
    await login(page, PEOPLE.employer);
    assert.deepEqual(await go('post-job'), span(6));
    assert.deepEqual(await go('hiring'), span(9).slice(1, 8));
    assert.deepEqual(await go('list-company'), span(5));
    assert.deepEqual(await go('find-talent'), span(3));
    await page.evaluate(() => showView('update-job'));
    assert.deepEqual(await go('changes'), span(2));
    await page.evaluate(() => GHJTour.start('review'));
    await page.waitForSelector('#ghj-guides[open]');
    assert.equal(await page.isVisible('#ghj-guides :text("Review new listings")'), false, 'an employer is not offered the administrators’ guides');
    await page.keyboard.press('Escape');
    await ctx.close();

    const adm = await visit(size, { backend: b.handle });
    await login(adm.page, PEOPLE.admin);
    go = (id, o) => walk(adm.page, id, size, { shots: SHOTS, ...o });
    assert.deepEqual(await go('review'), span(6));
    assert.deepEqual(await go('money'), span(5));
    assert.deepEqual(await go('safety'), span(6));
    assert.deepEqual([...errors, ...adm.errors], []);
    await adm.ctx.close();
  });
}

// The account comes late, or the part itself does, or both.
for (const [what, account, part] of [['the account', 1900, 0], ['a part of it', 0, 2500], ['both', 1900, 2500]]) {
  test(`a slow dashboard (${what}): the guide waits for it instead of leaving a step out`, async () => {
    const b = await makeBackend();
    const { ctx, page } = await visit('computer', { backend: b.handle });
    await login(page, PEOPLE.seeker);
    await page.evaluate(([late, partLate]) => {
      const P = GHJPlatform, { account, call } = P, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      P.account = async (...a) => { await wait(late); return account.apply(P, a); };
      P.call = async (...a) => { if (a[0] === 'get_my_contributor') await wait(partLate); return call.apply(P, a); };
    }, [account, part]);
    assert.deepEqual(await walk(page, 'share-video', 'computer', { from: 'again' }), [0, 2, 3]);
    await ctx.close();
  });
}
