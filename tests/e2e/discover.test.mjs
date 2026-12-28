// Discover and the contributor rewards in a real Chrome, on the real database functions (PGlite). TikTok itself is replaced
// by a small stand-in player that sends the same messages as the real one; nothing leaves the computer.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ARTIFACTS, launch, open } from './helpers.mjs';
import { makeBackend, PASSWORD, PEOPLE } from './platform-backend.mjs';

const AXE = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const OUT = path.join(ARTIFACTS, 'discover');
const GONE = '7300000000000000999', LIMIT = '7300000000000000998', SLOW = '7300000000000000997', UNPLAYED = '7300000000000000996';
const link = (n, who = 'career.tips') => `https://www.tiktok.com/@${who}/video/73000000000000${String(n).padStart(5, '0')}`;
// As TikTok's player (27 December 2026): it fills its frame and tells its size, as text, when it loads and whenever that changes.
const SIZE = `<style>html,body{margin:0;height:100%}</style><script>const size = () => parent.postMessage(JSON.stringify({ signalSource: '', width: innerWidth, height: innerHeight }), '*'); addEventListener('load', size); addEventListener('resize', size);</script>`;
const PICTURE = SIZE + '<body>picture', EMPTY = '7300000000000008888';
let browser;
before(async () => { mkdirSync(OUT, { recursive: true }); browser = await launch(); });
after(() => browser.close());

async function visit(b, o = {}) {
  const { url = '/discover', ...rest } = o, t = await open(browser, { backend: b && b.handle, url: '/privacy', now: new Date().toISOString(), ...rest });
  t.tiktok = [];
  await t.page.route('https://www.tiktok.com/**', (r) => {
    const u = new URL(r.request().url()); t.tiktok.push(u.pathname + u.search);
    if (u.pathname.includes(EMPTY)) return r.fulfill({ contentType: 'text/html', body: 'Please wait...' });
    const gone = u.pathname.includes(GONE);
    if (u.pathname.includes(SLOW)) return new Promise((f) => setTimeout(f, 22000)).then(() => r.fulfill({ contentType: 'text/html', body: PICTURE })).catch(() => {});
    if (u.pathname.includes(UNPLAYED)) return r.fulfill({ contentType: 'text/html', body: PICTURE });
    // What the real player sent on 26 December 2026 when TikTok's limit was reached: ready first, then the error.
    if (u.pathname.includes(LIMIT)) return r.fulfill({ contentType: 'text/html', body: `<script>const tell = (type, value) => parent.postMessage({ type, value, 'x-tiktok-player': true }, '*');
      setTimeout(() => { tell('onPlayerReady'); tell('onError', 1); tell('onPlayerError', { errorCode: 2005, errorType: 'TOO_MANY_REQUESTS' }); }, 60);</script>` });
    return r.fulfill({ contentType: 'text/html', body: SIZE + `<body style="background:#123;color:#fff">stand-in player<script>
      const tell = (type, value) => parent.postMessage({ type, value, 'x-tiktok-player': true }, '*');
      ${gone ? "setTimeout(() => tell('onPlayerError', { errorCode: 1001, errorType: 'INVALID_VIDEO' }), 60);" : `
      // As the real one (27 December 2026): ready and playing only after a press, or at once with autoplay=1; it obeys pause.
      const play = () => { tell('onPlayerReady'); tell('onStateChange', 1); };
      addEventListener('click', play); addEventListener('message', (e) => { if (e.data.type === 'pause') tell('onStateChange', 2); });
      if (new URLSearchParams(location.search).get('autoplay')) play();`}
      </script>` });
  });
  await t.page.addInitScript(() => { window.heard = []; addEventListener('message', (e) => { if (e.data?.type === 'onStateChange') heard.push([e.data.value, [...document.querySelectorAll('.tt iframe')].find((f) => f.contentWindow === e.source)?.title]); }); });
  await t.page.goto('http://app.local' + url);   // only now: videos load by themselves, so the stand-in must be there first
  return t;
}
/** Press play inside the player, as a person does. */
const play = async (video) => { await video.locator('iframe').scrollIntoViewIfNeeded(); await video.locator('iframe.seen').waitFor(); await video.frameLocator('iframe').locator('body').click(); };
async function enter(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', PEOPLE[who].email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
const keys = (page) => page.$$eval('#disc-feed [role="feed"] article', (e) => e.map((x) => x.className + ' ' + (x.querySelector('h3')?.textContent || x.querySelector('.disc-text')?.textContent) + ' ' + (x.querySelector('.tt-name')?.textContent || '')));
const events = (page) => page.evaluate(() => dataLayer.map((x) => [...x]).filter((x) => x[0] === 'event').map((x) => [x[1], x[2]]));
async function approved(b, n, from = 100, who = 'seeker') {
  for (let i = from; i < from + n; i++) {
    const { id } = await b.rpc(PEOPLE[who].id, 'submit_tiktok', { p: { url: link(i), description: `Useful video number ${i} about interviews`, category: 'career-advice', tags: ['cv'] } });
    await b.rpc(PEOPLE.admin.id, 'admin_review_post', { p_id: id, p_decision: 'approve', p_note: null, p_checked: 'player' });
  }
}

test('a visitor scrolls: only open jobs, more are added below, nothing twice, and few players are open at once', async () => {
  const b = await makeBackend();
  await approved(b, 14);
  const t = await visit(b);
  await t.page.waitForSelector('#disc-feed article');
  await t.page.waitForSelector('.disc-video');
  const first = await keys(t.page);
  await t.page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await t.page.waitForFunction((n) => document.querySelectorAll('#disc-feed [role="feed"] article').length > n, first.length);
  for (let i = 0; i < 6; i++) { await t.page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await t.page.waitForTimeout(250); }
  const all = await keys(t.page);
  assert.ok(all.length >= 24, `${all.length} items`);
  assert.deepEqual(all.slice(0, first.length), first, 'what was on the screen stays in its place');
  const refs = await t.page.$$eval('#disc-feed [role="feed"] article h3 a', (e) => e.map((x) => x.getAttribute('href')));
  assert.equal(new Set(refs).size, refs.length, 'nothing twice');
  const openRefs = await t.page.evaluate(() => ghjOpenJobs().map((j) => '/job/' + encodeURIComponent(j.id)));
  assert.ok(refs.filter((r) => r.startsWith('/job/')).every((r) => openRefs.includes(r)), 'only open jobs');
  assert.ok(await t.page.locator('.tt iframe').count() <= 6, 'players far from the screen are taken away');
  await t.page.locator('.disc-video').nth(0).scrollIntoViewIfNeeded();
  await play(t.page.locator('.disc-video').nth(0));
  await t.page.waitForFunction(() => heard.some(([v]) => v === 1));
  const names = (await events(t.page)).map((e) => e[0]);
  for (const n of ['feed_view', 'feed_impression', 'feed_scroll', 'discovery_job_view', 'discovery_video_impression', 'discovery_video_embed_loaded', 'discovery_video_play']) assert.ok(names.includes(n), n);
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('tabs have an address, Back returns to the same place, and hiding works for a visitor and after a refresh', async () => {
  const b = await makeBackend();
  const t = await visit(b, { url: '/discover?tab=jobs' });
  await t.page.waitForSelector('.disc-job');
  assert.equal(await t.page.getAttribute('#disc-tab-jobs', 'aria-selected'), 'true');
  assert.equal(await t.page.locator('#disc-feed article:not(.disc-job)').count(), 0);
  await t.page.locator('.disc-job h3 a').nth(6).scrollIntoViewIfNeeded();
  await t.page.waitForTimeout(300);
  const y = await t.page.evaluate(() => scrollY);
  assert.ok(y > 200);
  await t.page.locator('.disc-job h3 a').nth(6).click();
  await t.page.waitForSelector('#view-job-details.active');
  await t.page.goBack();
  await t.page.waitForSelector('#view-discover.active');
  await t.page.waitForTimeout(900);
  assert.equal(new URL(t.page.url()).pathname + new URL(t.page.url()).search, '/discover?tab=jobs');
  assert.ok(Math.abs(await t.page.evaluate(() => scrollY) - y) < 60, 'the same place as before');

  const ref = await t.page.getAttribute('.disc-job h3 a', 'href');
  await t.page.locator('.disc-job .disc-menu summary').first().click();
  await t.page.locator('.disc-menu[open] button:text("Not interested")').click();
  await t.page.waitForFunction((x) => document.querySelector('.disc-job h3 a').getAttribute('href') !== x, ref);
  await t.page.reload();
  await t.page.waitForSelector('.disc-job');
  assert.equal(await t.page.locator(`.disc-job h3 a[href="${ref}"]`).count(), 0, 'still hidden after a refresh');
  await t.page.click('#disc-tab-videos');
  await t.page.waitForSelector('.blank:has-text("No videos yet")');
  assert.equal(new URL(t.page.url()).search, '?tab=videos');
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('interests change the order and say why; a deleted video says so and can be reported', async () => {
  const b = await makeBackend();
  const { id } = await b.rpc(PEOPLE.employer.id, 'submit_tiktok', { p: { url: `https://www.tiktok.com/@gone.maker/video/${GONE}`, description: 'A video that was deleted later on', category: 'career-advice', tags: [] } });
  await b.rpc(PEOPLE.admin.id, 'admin_review_post', { p_id: id, p_decision: 'approve', p_note: null, p_checked: 'by_hand' });
  const t = await visit(b, { url: '/discover?tab=jobs' });
  await t.page.waitForSelector('.disc-job');
  await enter(t.page, 'seeker');
  await t.page.waitForTimeout(1800);   // the list follows the account that signed in
  await t.page.waitForSelector('.disc-job');
  await t.page.click('#disc-interests');
  const field = await t.page.textContent('.disc-window fieldset:first-of-type .disc-pick >> nth=2');
  await t.page.click('.disc-window fieldset:first-of-type .disc-pick >> nth=2');
  await t.page.click('.disc-window button:text-is("Save")');
  await t.page.waitForSelector('.disc-window', { state: 'detached' });
  await t.page.waitForSelector('.disc-job .disc-why');
  const firstField = await t.page.evaluate(() => ghjOpenJobs().find((j) => '/job/' + encodeURIComponent(j.id) === document.querySelector('.disc-job h3 a').getAttribute('href')).category);
  assert.equal(firstField, field.trim());
  assert.deepEqual((await b.sql(`select fields from public.discover_interests where user_id = $1`, [PEOPLE.seeker.id]))[0].fields, [field.trim()]);

  await t.page.click('#disc-tab-videos');
  await t.page.waitForSelector('.tt-gone');   // it says so by itself
  await t.page.click('.tt-gone button:text("Tell us it is gone")');
  assert.equal(await t.page.inputValue('#ghj-in-reason'), 'unavailable');
  await t.page.click('button:text("Send report")');
  await t.page.waitForFunction(() => !document.querySelector('#ghj-in-reason'));
  assert.equal((await b.sql(`select count(*)::int n from public.reports where target_type = 'post' and target_id = $1 and reason = 'unavailable'`, [id]))[0].n, 1);
  await t.page.click('.disc-act[aria-label^="Like"]');
  await t.page.waitForSelector('.disc-act.on[aria-label="Like, 1"]');
  await t.page.click('.disc-act[aria-label="Save"]');
  await t.page.waitForSelector('.disc-act.on[aria-label="Save"]');
  await t.page.evaluate(() => { history.replaceState(null, '', '/dashboard?tab=saved'); showView('dashboard'); });
  await t.page.click('#ghj-dash-panel a:has-text("A video that was deleted")');
  await t.page.waitForSelector('#view-discover.active .disc-video');
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('from sharing to a free listing: links are checked, an administrator approves, the tenth gives a credit, and the credit pays for the profile', async () => {
  const b = await makeBackend();
  const s = await visit(b);
  await s.page.waitForSelector('#disc-share');
  await s.page.click('#disc-share');
  await s.page.waitForSelector('#ghj-auth-overlay.open');
  await enter(s.page, 'seeker');
  await s.page.waitForSelector('#disc-link');   // the window opens by itself after signing in
  for (const [bad, why] of [['https://www.youtube.com/watch?v=abc', /Only TikTok videos/], ['https://vm.tiktok.com/ZMunknown/', /does not know/]]) {
    await s.page.fill('#disc-link', bad); await s.page.click('.disc-window button:text-is("Continue")');
    await s.page.waitForSelector('.disc-error'); await s.page.waitForFunction((x) => new RegExp(x).test(document.querySelector('.disc-error')?.textContent || ''), why.source);
  }
  await s.page.fill('#disc-link', 'https://vm.tiktok.com/ZMknown/');
  await s.page.click('.disc-window button:text-is("Continue")');
  await play(s.page.locator('.disc-window .tt'));
  await s.page.waitForSelector('.disc-window .tt-ready');
  assert.match(await s.page.textContent('.disc-window'), /Made by @career\.tips/);
  await s.page.fill('#disc-text', 'Three clear tips for your first job interview');
  await s.page.selectOption('#disc-cat', { index: 1 });
  await s.page.fill('#disc-tags', 'interview, #cv');
  await s.page.click('.disc-window button:text-is("Send for review")');
  await s.page.waitForSelector('.disc-window h3:has-text("we have your video")');
  await s.page.screenshot({ path: path.join(OUT, 'sent.png') });
  const [d] = await b.sql(`select id, status, tags from public.discover_posts`);
  assert.equal(d.status, 'pending'); assert.deepEqual(d.tags.sort(), ['cv', 'interview']);
  await s.page.click('.disc-window button:text("Share another")');
  await s.page.fill('#disc-link', link(1).replace('7300000000000000001', '7300000000000000001'));
  await s.page.click('.disc-window button:text-is("Continue")');
  await s.page.waitForSelector('#disc-text');
  await s.page.fill('#disc-text', 'The same video a second time'); await s.page.selectOption('#disc-cat', { index: 1 });
  await s.page.click('.disc-window button:text-is("Send for review")');
  await s.page.waitForSelector('.disc-window h3:has-text("already shared")');
  await s.page.click('.disc-window a:text("My videos and rewards")');
  await s.page.waitForSelector('#contrib-progress');
  assert.match(await s.page.textContent('#contrib-progress'), /0 \/ 10 verified TikTok links/);

  await approved(b, 9);   // nine more, approved with the same function the screen below uses
  const a = await visit(b, { url: '/admin?tab=discover' });
  await a.page.waitForSelector('#ghj-admin-root [data-act="signin"]');
  await enter(a.page, 'admin');
  await a.page.waitForSelector(`[data-post="${d.id}"]`);
  const card = a.page.locator(`[data-post="${d.id}"]`);
  assert.ok(await card.locator('button:text-is("Approve")').isDisabled(), 'not before the video was watched');
  await card.locator('button:text("Preview the video")').click();
  await card.locator('.tt iframe').waitFor();
  assert.ok(await card.locator('button:text-is("Approve")').isDisabled(), 'the picture alone is not watching');
  await play(card);
  await card.locator('.tt-ready').waitFor();
  await a.page.screenshot({ path: path.join(OUT, 'admin-review.png'), fullPage: true });
  await card.locator('button:text-is("Approve")').click();
  await a.page.waitForSelector('#ghj-admin-panel:has-text("Nothing is waiting")');
  assert.equal((await b.sql(`select count(*)::int n from public.talent_credits where user_id = $1`, [PEOPLE.seeker.id]))[0].n, 1, 'exactly one credit');
  await a.page.click('.disc-parts button:text("Contributors")');
  await a.page.waitForSelector('#ghj-admin-panel:has-text("10 verified of 11 sent")');
  await a.page.screenshot({ path: path.join(OUT, 'admin-people.png'), fullPage: true });
  for (const [part, sign] of [['Numbers', 'Counted from our own records'], ['Rewards and categories', 'This rule is fixed']]) { await a.page.click(`.disc-parts button:text("${part}")`); await a.page.waitForSelector(`#ghj-admin-panel:has-text("${sign}")`); await a.page.waitForTimeout(300); await a.page.screenshot({ path: path.join(OUT, `admin-${part.slice(0, 7)}.png`), fullPage: true }); }
  assert.deepEqual(a.errors, []);
  await a.ctx.close();

  await s.page.evaluate(() => GHJDashboards.renderDashboard('contributor'));
  await s.page.waitForSelector('#contrib-progress:has-text("10 / 20 verified")');
  await s.page.screenshot({ path: path.join(OUT, 'contributor.png'), fullPage: true });
  await b.rpc(PEOPLE.seeker.id, 'save_my_talent_profile', { p: { full_name: 'Test Person', headline: 'Bookkeeper', category: 'Finance', location: 'Banjul', skills: ['Excel'], bio: 'A made-up person used only by the automated tests. '.repeat(3), plan: 'premium30' } });
  await s.page.evaluate(() => GHJDashboards.renderDashboard('talent'));
  await s.page.waitForSelector('#ghj-free-credit');
  await s.page.click('[data-act="pay-job"]');
  await s.page.waitForSelector('dialog[open] [data-act="use-credit"], .ghj-pf-modal [data-act="use-credit"]');
  await s.page.screenshot({ path: path.join(OUT, 'pay-or-credit.png') });
  await s.page.locator('[data-act="use-credit"]').last().click();
  await s.page.waitForSelector('#ghj-dash-panel:not(:has(#ghj-free-credit)) .ghj-pf-badge');
  const [p] = await b.sql(`select plan, status, awaiting_plan from public.talent_profiles where owner_id = $1`, [PEOPLE.seeker.id]);
  assert.deepEqual([p.plan, p.status, p.awaiting_plan], ['premium30', 'pending', null], 'submitted for review with the plan, without a payment');
  assert.equal((await b.sql(`select count(*)::int n from public.payments where status = 'paid'`))[0].n, 0);
  await assert.rejects(b.rpc(PEOPLE.seeker.id, 'use_talent_credit', {}), /no free talent listing credit/);
  assert.equal((await b.rpc(PEOPLE.seeker.id, 'get_my_contributor')).used, 1);
  const seen = JSON.stringify(await events(s.page));
  for (const n of ['tiktok_submission_started', 'tiktok_submission_completed', 'contributor_dashboard_view', 'contributor_credit_redeemed']) assert.ok(seen.includes(`"${n}"`), n);
  assert.ok(!/@example\.test|Test Person|tiktok\.com|career\.tips/.test(seen), 'nothing personal goes to Google');
  assert.deepEqual(s.errors, []);
  await s.ctx.close();
});

test('a written post waits for review, a company can be followed, and the switches close Discover', async () => {
  const b = await makeBackend();
  const t = await visit(b, { url: '/discover?tab=companies' });
  await t.page.waitForSelector('.disc-company');
  await enter(t.page, 'seeker');
  await t.page.waitForTimeout(1800);
  await t.page.locator('.disc-company button:text-is("Follow")').first().click();
  await t.page.waitForSelector('.disc-company button:text-is("Following")');
  await t.page.click('button:text-is("Write a post")');
  await t.page.fill('#disc-title', 'Free course in bookkeeping'); await t.page.fill('#disc-body', '<img src=x onerror=alert(1)> A free evening course starts in January.');
  await t.page.selectOption('#disc-cat', { index: 2 });
  await t.page.click('.disc-window button:text-is("Send for review")');
  await t.page.waitForSelector('.disc-window h3:has-text("we have your post")');
  await t.page.keyboard.press('Escape');
  const [d] = await b.sql(`select id, status from public.discover_posts`);
  assert.equal(d.status, 'pending');
  await b.rpc(PEOPLE.admin.id, 'admin_review_post', { p_id: d.id, p_decision: 'approve' });
  await t.page.click('#disc-tab-career');
  await t.page.waitForSelector('.disc-post:has-text("Free course in bookkeeping")');
  assert.equal(await t.page.locator('.disc-post img[src="x"]').count(), 0, 'text stays text');
  await b.sql(`update public.app_settings set value = 'false' where key = 'discover_submissions'`);
  await t.page.reload();
  await t.page.waitForSelector('#disc-feed article');
  assert.equal(await t.page.locator('#disc-share').count(), 0);
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

test('without the database part the page still shows jobs and says what is missing', async () => {
  const t = await visit(null);
  await t.page.waitForSelector('.disc-job');
  await t.page.waitForSelector('#disc-feed [role="alert"] button');
  assert.deepEqual(t.errors, []);
  await t.ctx.close();
});

for (const [name, size] of [['phone', { width: 360, height: 740 }], ['tablet', { width: 820, height: 1180 }], ['computer', { width: 1366, height: 860 }]]) {
  test(`the page fits and passes the accessibility checker in both themes, on a ${name}`, async () => {
    const b = await makeBackend();
    await approved(b, 4);
    for (const theme of ['light', 'dark']) {
      const t = await visit(b, { theme, mobile: name === 'phone' });
      await t.page.setViewportSize(size);
      await t.page.waitForSelector('.disc-video');
      await t.page.waitForTimeout(700);
      assert.ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
      await t.page.addScriptTag({ content: AXE });
      const axe = () => t.page.evaluate(() => axe.run({ include: ['#navbar', '.view.active', ...(document.querySelector('.disc-window') ? ['.disc-window'] : [])] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'], resultTypes: ['violations'] }).then((r) => r.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')} ${(n.any[0]?.message || '').slice(0, 120)}`))));
      assert.deepEqual(await axe(), []);
      const small = await t.page.$$eval('#view-discover button, #view-discover summary', (e) => e.filter((x) => x.offsetHeight && x.offsetHeight < 32).map((x) => x.textContent));
      assert.deepEqual(small, [], 'buttons are big enough');
      await t.page.screenshot({ path: path.join(OUT, `${name}-${theme}.png`) });
      await t.page.locator('.disc-video').first().scrollIntoViewIfNeeded();
      await t.page.screenshot({ path: path.join(OUT, `${name}-${theme}-video.png`) });
      await t.page.click('#disc-interests');
      await t.page.waitForSelector('.disc-window');
      assert.deepEqual(await axe(), []);
      await t.page.screenshot({ path: path.join(OUT, `${name}-${theme}-interests.png`) });
      assert.deepEqual(t.errors, []);
      await t.ctx.close();
    }
  });
}

async function preview(t, id) {
  await enter(t.page, 'seeker');
  await t.page.click('button:has-text("Share a TikTok video")');
  await t.page.fill('#disc-link', `https://www.tiktok.com/@career.tips/video/${id}`);
  await t.page.click('.disc-window button:text-is("Continue")');
}
test('TikTok refuses to play (its limit is reached): the reason is shown, and the video can still be sent', async () => {
  const b = await makeBackend(), t = await visit(b);
  await preview(t, LIMIT);
  await t.page.waitForSelector('.tt-off');
  const says = await t.page.textContent('.tt-off');
  assert.match(says, /TikTok limits how many videos/);
  assert.match(says, /You can still send it/);
  await t.page.locator('.tt-off').screenshot({ path: path.join(OUT, 'limit.png') });
  await t.page.fill('#disc-text', 'Shows how to greet people at an interview');
  await t.page.selectOption('#disc-cat', { index: 1 });
  await t.page.click('.disc-window button:text-is("Send for review")');
  await t.page.waitForSelector('text=Thank you, we have your video');
  assert.deepEqual(t.errors, []);
  await t.page.context().close();
});
test('the player fills its box exactly, whatever the post and the screen, and the window has no empty space', async () => {
  const b = await makeBackend();
  for (const [w, h] of [[320, 568], [390, 664], [428, 821], [844, 390], [820, 1180], [1366, 768]]) {
    const t = await visit(b); await t.page.setViewportSize({ width: w, height: h });
    await enter(t.page, 'seeker');
    for (const [kind, shape] of [['video', 9 / 16], ['photo', 3 / 4]]) {
      await t.page.locator('button:has-text("Share a TikTok"):visible').first().click();
      await t.page.fill('#disc-link', `https://www.tiktok.com/@career.tips/${kind}/${UNPLAYED}`);
      await t.page.click('.disc-window .btn-gold');
      await t.page.waitForSelector('.disc-window iframe.seen');
      const m = await t.page.evaluate(() => { const r = (s) => document.querySelector('.disc-window ' + s).getBoundingClientRect(), b = r('.tt-box'), f = r('.tt iframe'), g = r('.tt-bar'), w = r('.disc-form');
        return { gap: Math.max(Math.abs(b.width - f.width), Math.abs(b.height - f.height), Math.abs(b.left - f.left), Math.abs(b.top - f.top)), shape: b.width / b.height, h: b.height, under: g.top - b.bottom, off: Math.abs((b.left + b.right) / 2 - (w.left + w.right) / 2), inside: b.left >= w.left - 1 && b.right <= w.right + 1 }; });
      const at = `${kind} on ${w}x${h}: ${JSON.stringify(m)}`;
      assert.ok(m.gap <= 1, 'no empty space beside or under the player, ' + at);
      assert.ok(Math.abs(m.shape - shape) < .01, 'its own shape, ' + at);
      assert.ok(m.off <= 1 && m.inside && m.under < 20, 'in the middle, with its line right under it, ' + at);
      assert.ok(m.h <= Math.max(h * .6, 428), 'not taller than the window needs, ' + at);
      await t.page.keyboard.press('Escape'); await t.page.waitForSelector('.disc-window', { state: 'detached' });
    }
    await t.ctx.close();
  }
});

test('an empty frame from TikTok becomes a small message with a way to the video, not a large blank box', async () => {
  const b = await makeBackend(), t = await visit(b, {});
  await enter(t.page, 'seeker');
  await t.page.locator('button:has-text("Share a TikTok"):visible').first().click();
  await t.page.fill('#disc-link', `https://www.tiktok.com/@career.tips/video/${EMPTY}`);
  await t.page.click('.disc-window .btn-gold');
  await t.page.waitForSelector('.disc-window .tt-off', { timeout: 30000 });
  assert.ok((await t.page.locator('.disc-window .tt').boundingBox()).height < 330);
  assert.ok(await t.page.isVisible('.disc-window a:has-text("Open on TikTok")'));
  await t.ctx.close();
});

test('a slow connection: the player is not taken away while it loads', async () => {
  const b = await makeBackend(), t = await visit(b);
  await preview(t, SLOW);
  await t.page.waitForSelector('text=Still loading. TikTok is slow on this connection');
  await t.page.waitForSelector('.tt-wait', { state: 'detached', timeout: 30000 });
  assert.ok(await t.page.isVisible('.tt iframe'), 'the player is still there');
  assert.equal(t.tiktok.filter((x) => x.includes(SLOW)).length, 1, 'opened once');
  await t.page.context().close();
});
test('before play the picture is not covered: the real player says it is ready only after play', async () => {
  const b = await makeBackend(), t = await visit(b);
  await preview(t, UNPLAYED);
  await t.page.waitForSelector('.disc-window .tt iframe');
  await t.page.waitForSelector('.tt-wait', { state: 'detached' });
  await t.page.waitForTimeout(9000);
  assert.equal(await t.page.locator('.tt-wait').count(), 0);
  assert.ok(await t.page.isVisible('.disc-window .tt iframe'));
  await t.page.context().close();
});

for (const mobile of [false, true]) test(`the question helper writes the video text and the post (${mobile ? 'phone' : 'computer'})`, async () => {
  const b = await makeBackend(), t = await visit(b, { mobile }), p = t.page;
  const top = () => p.evaluate(() => { const g = document.querySelector('#ghj-guide .qa-step-title'), r = g.getBoundingClientRect(); return g.contains(document.elementFromPoint(r.x + 5, r.y + r.height / 2)); });
  const closed = () => p.waitForSelector('#ghj-guide', { state: 'detached' });
  await preview(t, link(1).split('/').pop());
  await p.click('[data-guide-for="disc-text"]');
  await p.waitForSelector('#ghj-guide form');
  assert.ok(await top(), 'the questions are on top of the window');
  assert.ok(await p.evaluate(() => { const g = document.getElementById('ghj-guide'); return g.scrollWidth <= g.clientWidth && g.clientWidth >= innerWidth - 20; }), 'full width, no sideways scrolling');
  await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(OUT, `helper-${mobile ? 'phone' : 'computer'}.png`) });
  await p.addScriptTag({ content: AXE });
  assert.deepEqual(await p.evaluate(async () => (await axe.run('#ghj-guide', { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => v.id)), []);
  await p.keyboard.press('Escape'); await closed();
  assert.ok(await p.isVisible('#disc-text'), 'Escape closes the questions only');
  await p.waitForTimeout(300);
  await p.click('[data-guide-for="disc-text"]'); await p.waitForSelector('#ghj-guide form');
  await p.evaluate(() => history.back()); await closed();
  assert.ok(await p.isVisible('#disc-text'), 'Back closes the questions only');
  await p.click('[data-guide-for="disc-text"]');
  await p.fill('#ghj-guide [name=about]', 'It shows part-time and short contract roles');
  await p.fill('#ghj-guide [name=helps]', 'find work during the election season');
  await p.fill('#ghj-guide [name=who]', 'students, job seekers');
  await p.click('#ghj-guide .btn-gold'); await closed();
  const text = 'This video shows part-time and short contract roles. It helps you find work during the election season. It is useful for students and job seekers.';
  assert.equal(await p.inputValue('#disc-text'), text);
  assert.match(await p.textContent('.disc-window'), new RegExp(text.length + ' of 500 letters'));
  await p.selectOption('#disc-cat', { index: 1 });
  await p.click('.disc-window button:text-is("Send for review")');
  await p.waitForSelector('text=Thank you, we have your video');
  assert.equal((await b.sql("select body from public.discover_posts where kind = 'video'"))[0].body, text, 'saved as written');
  await p.click('.disc-window [aria-label="Close"]');

  await p.click('button:has-text("Write a post")');
  await p.fill('#disc-title', 'Free computer training');
  await p.click('[data-guide-for="disc-body"]');
  await p.fill('#ghj-guide [name=main]', 'Free computer training starts in January');
  await p.click('#ghj-guide .btn-gold');
  await p.fill('#ghj-guide [name=points]', 'no experience needed, bring your ID card');
  await p.click('#ghj-guide .btn-gold'); await closed();
  assert.equal(await p.inputValue('#disc-body'), 'Free computer training starts in January.\n\nGood to know:\n• No experience needed\n• Bring your ID card');
  assert.deepEqual(t.errors, []);
  await p.context().close();
});

for (const [name, size] of [['small phone', { width: 320, height: 640 }], ['phone', { width: 390, height: 844 }], ['phone on its side', { width: 740, height: 360 }], ['tablet', { width: 820, height: 1180 }], ['computer', { width: 1366, height: 768 }]])
  test(`the video shows itself without a press, silent and in its own shape, on a ${name}`, async () => {
    const b = await makeBackend(); await approved(b, 5);
    const t = await visit(b, { url: '/discover?tab=videos', mobile: size.width < 800 }); await t.page.setViewportSize(size);
    await t.page.waitForSelector('.disc-video .tt iframe.seen');
    assert.equal(await t.page.locator('.tt-poster').count(), 0, 'no placeholder to press');
    assert.ok(t.tiktok.length && t.tiktok.every((u) => !u.includes('autoplay')), 'nothing plays by itself');
    assert.deepEqual(await t.page.evaluate(() => heard), []);
    const box = await t.page.evaluate(() => { const f = document.querySelector('.tt iframe').getBoundingClientRect(), c = document.querySelector('.disc-video').getBoundingClientRect(); return { w: f.width, h: f.height, in: f.left >= c.left && f.right <= c.right, side: document.documentElement.scrollWidth - innerWidth }; });
    assert.ok(Math.abs(box.h / box.w - 16 / 9) < .02 && box.w >= 230 && box.w <= 325 && box.in && box.side <= 0, JSON.stringify(box));
    await t.page.locator('.disc-video .tt-box').first().scrollIntoViewIfNeeded();
    await t.page.screenshot({ path: path.join(OUT, `preview-${name.replace(/ /g, '-')}.png`) });
    assert.deepEqual(t.errors, []); await t.ctx.close();
  });
test('one video plays at a time, it pauses when it leaves the screen, and nothing on the page moves when players come and go', async () => {
  const b = await makeBackend(); await approved(b, 8);
  const t = await visit(b, { url: '/discover?tab=videos' });
  await t.page.waitForSelector('.disc-video .tt iframe.seen');
  const cards = t.page.locator('.disc-video'), heard = () => t.page.evaluate(() => window.heard.map((x) => x[0]));
  await play(cards.nth(0)); await t.page.waitForFunction(() => heard.length === 1);
  await cards.nth(1).locator('iframe').waitFor(); await play(cards.nth(1));
  await t.page.waitForFunction(() => heard.filter(([v]) => v === 1).length === 2 && heard.some(([v]) => v === 2));
  const stops = (await heard()).filter((v) => v === 2).length;
  assert.equal(new Set(t.tiktok).size, t.tiktok.length, 'no player is loaded twice');
  const before = await t.page.evaluate(() => [...document.querySelectorAll('.disc-video')].slice(0, 8).map((e) => e.offsetHeight).join());
  await t.page.evaluate(() => scrollBy(0, document.querySelectorAll('.disc-video .tt-box')[1].getBoundingClientRect().bottom - 40));   // the line under the video can still be read
  await t.page.waitForFunction((n) => heard.filter(([v]) => v === 2).length > n, stops);
  await cards.nth(7).scrollIntoViewIfNeeded();
  assert.equal((await heard()).filter((v) => v === 1).length, 2, 'nothing starts again by itself');
  await cards.nth(7).locator('iframe').waitFor(); await cards.nth(0).locator('iframe').waitFor({ state: 'detached' });
  assert.equal(await t.page.evaluate(() => [...document.querySelectorAll('.disc-video')].slice(0, 8).map((e) => e.offsetHeight).join()), before, 'the cards keep their size');
  await cards.nth(0).scrollIntoViewIfNeeded(); await cards.nth(0).locator('iframe').waitFor();
  assert.deepEqual(t.errors, []); await t.ctx.close();
});
test('when TikTok says its limit is reached, the other cards do not ask again by themselves; a person can', async () => {
  const b = await makeBackend(); await approved(b, 6);
  const { id } = await b.rpc(PEOPLE.employer.id, 'submit_tiktok', { p: { url: `https://www.tiktok.com/@career.tips/video/${LIMIT}`, description: 'The newest video in this list', category: 'career-advice', tags: [] } });
  await b.rpc(PEOPLE.admin.id, 'admin_review_post', { p_id: id, p_decision: 'approve', p_note: null, p_checked: 'by_hand' });
  const t = await visit(b, { url: '/discover?tab=videos' });
  await t.page.waitForSelector('.tt-busy a:text("Open on TikTok")');
  const asked = t.tiktok.length;
  for (let i = 0; i < 8; i++) { await t.page.mouse.wheel(0, 700); await t.page.waitForTimeout(350); }
  assert.equal(t.tiktok.length, asked, 'TikTok is left alone');
  const last = t.page.locator('.tt-busy').last(); await last.locator('button:text("Try again")').click();
  await t.page.waitForFunction(() => document.querySelector('.tt iframe')); assert.equal(t.tiktok.length, asked + 1);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});
test('a browser that saves data gets a button instead, and one press plays the video', async () => {
  const b = await makeBackend(); await approved(b, 2);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  const t = await visit(b, { url: '/discover?tab=videos', context: ctx });
  await t.page.waitForSelector('.tt-poster'); await t.page.waitForTimeout(900);
  assert.deepEqual(t.tiktok, [], 'nothing is loaded before the press');
  await t.page.locator('.tt-poster').first().click(); await t.page.waitForSelector('.tt-ready iframe');
  assert.match(t.tiktok[0], /autoplay=1/); await ctx.close();
});

test('a video that loads before the page has finished its own work is still shown', async () => {
  const b = await makeBackend(), s = await visit(b);
  await enter(s.page, 'seeker');
  await s.page.click('button:has-text("Share a TikTok video")');
  await s.page.fill('#disc-link', link(71));
  // From here on the work a page does "after drawing" comes 1.5 seconds late, as on a busy phone.
  await s.page.evaluate(() => {
    const frame = requestAnimationFrame.bind(window), later = setTimeout.bind(window);
    window.requestAnimationFrame = (f) => later(() => frame(f), 1500);
    window.setTimeout = (f, ms, ...a) => later(f, ms > 0 && ms <= 100 ? 1500 : ms, ...a);
  });
  await s.page.click('.disc-window button:text-is("Continue")');
  await s.page.waitForSelector('.disc-window iframe', { state: 'attached' });
  await s.page.waitForTimeout(4500);
  assert.equal(await s.page.locator('.disc-window iframe.seen').count(), 1, 'the video counts as loaded');
  assert.equal(await s.page.locator('.disc-window .tt-small').count(), 0, 'and its box has its full size');
  await s.ctx.close();
});
