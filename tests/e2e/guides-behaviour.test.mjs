// How the guides behave around a person's own work (tour-system.js, js/ghj-tour-start.js): they never open by themselves,
// never block the page, remember what was finished, and never give access to anything. Fictional people and data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open, reach } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD, MFA_CODE } from './platform-backend.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

const card = '.ghj-guide-card';
const at = (page, id, i, mode = 'step') => page.waitForFunction((x) => GHJTour.stepId() === x, `${id}:${i}:${mode}`, { timeout: 15000 });
const closed = (page) => page.waitForFunction(() => !GHJTour.isActive());
const state = (page) => page.evaluate(() => GHJTour.state());
const press = (page, what) => page.click(`${card} [data-g=${what}]`);
const ready = (page) => page.waitForFunction(() => typeof JOB_LISTINGS !== 'undefined' && typeof ghjSignIn === 'function');
async function fillLogin(page, who) {
  await page.fill('#ghj-li-email', who.email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
async function login(page, who) { await page.evaluate(() => showAuthModal()); await fillLogin(page, who); }

test('a guide opens only when asked, follows the form as it is filled in, and leaves the page usable', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/post-a-job' });
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => GHJTour.isActive()), false, 'nothing opens by itself');
  await page.click('#view-employer [data-guide-start=post-job]');
  await at(page, 'post-job', 0);
  assert.equal(await page.evaluate(() => document.activeElement.className), 'ghj-guide-card', 'a keyboard or screen reader starts at the card');

  // Typing, scrolling and clicking work while it is open, and the page is no longer dimmed.
  await page.fill('#pj-company', 'Example Ltd');
  await page.waitForSelector('.ghj-guide-ring.quiet', { state: 'attached' });
  await page.focus('#pj-email');
  await page.keyboard.type('hr@example.test');
  assert.equal(await page.inputValue('#pj-email'), 'hr@example.test');
  const y = await page.evaluate(() => scrollY);
  await page.mouse.move(640, 600); await page.mouse.wheel(0, 300);
  await page.waitForFunction((b) => scrollY > b, y);

  // Next cannot do the person's work: it says what to do, and carries on when that is done.
  await press(page, 'next');
  await at(page, 'post-job', 1, 'wait');
  assert.match(await page.textContent(card), /press Continue/);
  await page.click('.nav-links > a[data-view=companies]');
  await at(page, 'post-job', 1, 'away');
  await press(page, 'continue');
  await at(page, 'post-job', 1, 'wait');
  assert.equal(await page.evaluate(() => currentView), 'employer');
  await reach(page, '#pj-title');
  await at(page, 'post-job', 1);
  // The person goes on without pressing Next: the guide follows.
  await page.fill('#pj-title', 'Clerk'); await page.selectOption('#pj-category', 'Finance'); await page.selectOption('#pj-location', { index: 1 }); await page.fill('#pj-deadline', '2027-01-15');
  await reach(page, '#pj-description');
  await at(page, 'post-job', 2);
  // Back opens the earlier part, and what was typed is still there.
  await press(page, 'back');
  await at(page, 'post-job', 1);
  assert.equal(await page.inputValue('#pj-title'), 'Clerk');

  // Another page: only a small "Continue"; coming back brings it back.
  await page.click('.nav-links > a[data-view=companies]');
  await at(page, 'post-job', 1, 'away');
  await press(page, 'continue');
  await at(page, 'post-job', 1);

  // Skip puts it away: nothing comes back, not even on the next visit.
  await press(page, 'skip');
  await closed(page);
  await page.reload(); await ready(page);
  await page.waitForTimeout(2000);
  assert.equal(await page.evaluate(() => GHJTour.isActive()), false);
  assert.deepEqual((await state(page)).away, ['post-job']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Escape closes for now, Guides continues at the same step, and a finished guide can be started again', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/career-guide' });
  await page.waitForSelector('#ch-tab-gap');
  await page.click('#footer-tour-link').catch(() => page.evaluate(() => GHJTour.open()));
  await page.waitForSelector('#ghj-guides[open]');
  assert.equal(await page.locator('#ghj-guides :text("For administrators")').count(), 0);
  await page.click('#ghj-guides [data-role=employer]');
  assert.equal(await page.isVisible('#ghj-guides h4:has-text("Post a job")'), true);
  assert.equal(await page.locator('#ghj-guides h4:has-text("Plan your career")').count(), 0, 'one kind of person at a time');
  await page.click('#ghj-guides [data-role=seeker]');
  await page.click('#ghj-guides [data-run=career]');
  await at(page, 'career', 0);
  await press(page, 'next'); await at(page, 'career', 1);

  // A window of the site on top: the guide steps aside, and Escape is for that window.
  await page.evaluate(() => showAuthModal());
  await page.waitForSelector(card, { state: 'hidden' });
  await page.evaluate(() => closeAuthModal());
  await page.waitForSelector(card, { state: 'visible' });
  await at(page, 'career', 1);

  await page.keyboard.press('Escape');
  await closed(page);
  assert.deepEqual((await state(page)).at, { guide: 'career', step: 1 });
  await page.evaluate(() => GHJTour.open());
  await page.click('#ghj-guides [data-resume=career]');
  await at(page, 'career', 1);

  // A reload in the middle: a small Continue button, nothing over the page.
  await page.reload(); await ready(page);
  await at(page, 'career', 1, 'away');
  await page.waitForTimeout(1500);
  await at(page, 'career', 1, 'away');
  await press(page, 'continue'); await at(page, 'career', 1);
  await press(page, 'next'); await at(page, 'career', 2);
  await press(page, 'next'); await at(page, 'career', 3);
  assert.equal(await page.textContent(card + ' [data-g=next]'), 'Done');
  await press(page, 'next'); await closed(page);
  await page.evaluate(() => GHJTour.open());
  assert.match(await page.textContent('#ghj-guides'), /Finished/);
  await page.click('#ghj-guides [data-run=career]');
  await at(page, 'career', 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Continue opens the right page first, and goes back a step when that page would be empty', async () => {
  const { ctx, page, errors } = await open(browser);
  const later = async (guide, step) => {
    await page.evaluate(([g, s]) => { showView('landing'); GHJTour.update((d) => { d.role = g === 'post-job' ? 'employer' : 'seeker'; d.at = { guide: g, step: s }; }); GHJTour.open(); }, [guide, step]);
    await page.click(`#ghj-guides [data-resume=${guide}]`);
  };
  await later('post-job', 0); await at(page, 'post-job', 0);
  await press(page, 'close');
  await later('post-job', 1); await at(page, 'post-job', 1, 'wait');
  assert.equal(await page.evaluate(() => currentView), 'employer', 'what it asks for is on the screen');
  await press(page, 'close');
  // No job is open any more: it starts from the list of jobs, not from an empty job page.
  await later('find-job', 5); await at(page, 'find-job', 2);
  await press(page, 'next'); await at(page, 'find-job', 3);
  await page.click('.nav-links > a[data-view=companies]'); await at(page, 'find-job', 3, 'away');
  await press(page, 'continue'); await at(page, 'find-job', 3);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('on a slow connection the guide waits until the form is divided into its parts', async () => {
  const { ctx, page, errors } = await open(browser);
  let release; const held = new Promise((r) => { release = r; });
  let asked = 0;
  await page.route(/assets\/ui\/steps/, async (r) => { asked++; await held; await r.fallback(); });
  await page.evaluate(() => GHJTour.start('post-job'));
  await page.waitForFunction(() => currentView === 'employer');
  await page.waitForTimeout(1800);
  assert.equal(asked, 1);
  assert.equal(await page.evaluate(() => GHJTour.stepId()), 'post-job:0:moving');
  release();
  await at(page, 'post-job', 0);
  await press(page, 'next');
  await at(page, 'post-job', 1, 'wait');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('if that code never arrives, the guide still works on the undivided form', async () => {
  const { ctx, page } = await open(browser);
  await page.route(/assets\/ui\/steps/, (r) => r.abort());
  await page.evaluate(() => GHJTour.start('post-job'));
  await at(page, 'post-job', 0);
  await press(page, 'next');
  await at(page, 'post-job', 1);
  await ctx.close();
});

test('each account keeps its own list, also on another device', async () => {
  const b = await makeBackend();
  const one = await open(browser, { backend: b.handle });
  await login(one.page, PEOPLE.seeker);
  await one.page.evaluate(() => showView('dashboard'));
  await one.page.click('.ghj-guide-offer [data-guide-away=my-dashboard]');
  assert.equal(await one.page.locator('.ghj-guide-offer').count(), 0);
  const saved = one.page.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/auth/v1/user'));
  await one.page.evaluate(() => GHJTour.update((d) => { d.done = [...d.done, 'cv']; }));
  assert.deepEqual((await saved).postDataJSON().data, { ghj_guides: { done: ['cv'], away: ['my-dashboard'] } });
  await one.page.waitForTimeout(500);
  await one.page.evaluate(() => authSignOut());
  await one.page.waitForFunction(() => !currentUser);
  assert.deepEqual((await state(one.page)).done, [], 'the next person on this device starts fresh');
  await login(one.page, PEOPLE.employer);
  assert.deepEqual((await state(one.page)).done, []);
  await one.page.evaluate(() => showView('dashboard'));
  await one.page.waitForSelector('.ghj-guide-offer [data-guide-start=hiring]');
  await one.ctx.close();

  const two = await open(browser, { backend: b.handle });
  await login(two.page, PEOPLE.seeker);
  const s = await state(two.page);
  assert.deepEqual([s.done, s.away], [['cv'], ['my-dashboard']]);
  assert.deepEqual([...one.errors, ...two.errors], []);
  await two.ctx.close();
});

test('changing what is stored in the browser gives no administrator guide and no access', async () => {
  const b = await makeBackend();
  const { ctx, page, errors } = await open(browser, { backend: b.handle });
  await login(page, PEOPLE.seeker);
  await page.evaluate(() => {
    localStorage.setItem('ghj_guides:' + currentUser.id, JSON.stringify({ role: 'admin', is_admin: true, admin: true, done: ['review', '<img src=x onerror=alert(1)>', 7], away: 'x', at: { guide: 'review', step: 2 } }));
    sessionStorage.setItem('ghj_guide_open', 'review');
  });
  await page.reload(); await ready(page);
  await page.waitForFunction(() => currentUser);
  await page.waitForTimeout(2000);
  assert.equal(await page.evaluate(() => GHJTour.isActive()), false);
  const s = await state(page);
  assert.equal(s.role, null); assert.deepEqual(s.done, ['review']); assert.deepEqual(s.away, []);
  await page.evaluate(() => GHJTour.start('review'));
  await page.waitForSelector('#ghj-guides[open]');
  assert.equal(await page.locator('#ghj-guides :text("For administrators")').count(), 0);
  assert.equal(await page.evaluate(() => GHJTour.isActive()), false);
  await page.keyboard.press('Escape');
  await page.evaluate(() => showView('admin'));
  await page.waitForTimeout(1500);
  assert.equal(await page.locator('#ghj-admin-root .ghj-pf-tab').count(), 0);
  // Damaged notes do not break the site.
  await page.evaluate(() => localStorage.setItem('ghj_guides:' + currentUser.id, '{broken'));
  await page.reload(); await ready(page);
  await page.evaluate(() => GHJTour.start('welcome')); await at(page, 'welcome', 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('interview practice has its own guide, on a phone, with less movement', async () => {
  const { ctx, page, errors } = await open(browser, { mobile: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => GHJTour.open());
  await page.waitForSelector('#ghj-guides[open]');
  assert.equal(await page.locator('#ghj-guides h4:has-text("Practise an interview")').count(), 0, 'only offered where it works');
  await page.keyboard.press('Escape');
  await page.evaluate(() => showView('job-search'));
  await page.click('#js-job-grid .js-card-title a');
  await page.click('#jd-page-practice-btn');
  await page.waitForSelector('#ip-start-btn');
  await page.evaluate(() => GHJTour.here());
  await at(page, 'practice', 0);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.ghj-guide-card')).animationName), 'none');
  await press(page, 'next'); await at(page, 'practice', 1, 'wait');
  await page.click('#ip-start-btn');
  await at(page, 'practice', 1);
  await press(page, 'next'); await closed(page);
  // The site's short message is at the top, away from the next guide's card.
  await page.evaluate(() => { showView('landing'); GHJTour.start('welcome'); });
  await at(page, 'welcome', 0);
  await page.evaluate(() => toast('A message', 'gold', 60000));
  await page.waitForTimeout(700);
  const apart = await page.evaluate(() => document.querySelector('.toast:last-child').getBoundingClientRect().bottom < document.querySelector('.ghj-guide-card').getBoundingClientRect().top);
  assert.equal(apart, true, 'the message does not cover the card');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('signing in halfway, and the two-step code, are waited for', async () => {
  const b = await makeBackend();
  const { ctx, page, errors } = await open(browser, { backend: b.handle });
  await page.evaluate(() => GHJTour.start('my-dashboard'));
  await at(page, 'my-dashboard', 0);
  await page.click('#ghj-dash-root [data-act=signin]');
  await page.waitForSelector('#ghj-li-email', { state: 'visible' });
  await page.waitForSelector(card, { state: 'hidden' });
  await fillLogin(page, PEOPLE.seeker);
  await at(page, 'my-dashboard', 1);
  await ctx.close();

  const set = await open(browser, { backend: b.handle });
  set.page.on('dialog', (d) => d.accept());
  await login(set.page, PEOPLE.admin);
  await set.page.evaluate(() => showView('admin'));
  await set.page.click('#ghj-admin-root .ghj-pf-tab:has-text("Switches and prices")');
  await set.page.click('[data-act=mfa-add]');
  await set.page.fill('#ghj-mfa-code', MFA_CODE);
  await set.page.click('#ghj-mfa-box button[type=submit]');
  await set.page.waitForSelector('#ghj-mfa-card:has-text("This sign-in is confirmed with a code")');
  await set.page.check('#ghj-admin-root input[data-key=admin_mfa_required]');
  await set.page.waitForSelector('#ghj-mfa-card:has-text("Required for administrators: on")');
  await set.ctx.close();

  const adm = await open(browser, { backend: b.handle });
  await login(adm.page, PEOPLE.admin);
  await adm.page.evaluate(() => GHJTour.start('safety'));
  await at(adm.page, 'safety', 0, 'wait');
  assert.match(await adm.page.textContent(card), /authenticator app/);
  await adm.page.fill('#ghj-admin-root input[name=code]', MFA_CODE);
  await adm.page.click('#ghj-admin-root button[type=submit]');
  await adm.page.waitForSelector('#ghj-admin-root .ghj-pf-tab');
  await adm.page.waitForFunction(() => /^safety:\d:step$/.test(GHJTour.stepId()), null, { timeout: 15000 });
  assert.deepEqual([...errors, ...set.errors, ...adm.errors], []);
  await adm.ctx.close();
});
