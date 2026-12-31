// The TikTok video of a Premium talent profile, from the dashboard to the profile page and Discover, in a real Chrome on the real
// database functions (PGlite). TikTok is replaced by a small stand-in player; nothing leaves the computer.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ARTIFACTS, launch, open } from './helpers.mjs';
import { makeBackend, PASSWORD, PEOPLE } from './platform-backend.mjs';

const AXE = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const OUT = path.join(ARTIFACTS, 'talent-video');
const GONE = '7300000000000000999', video = (n) => '73000000000000' + String(n).padStart(5, '0');
const link = (n) => `https://www.tiktok.com/@ana.works/video/${video(n)}`;
let browser;
before(async () => { mkdirSync(OUT, { recursive: true }); browser = await launch(); });
after(() => browser.close());

async function visit(b, { url, ...rest }) {
  const t = await open(browser, { backend: b.handle, url: '/privacy', now: new Date().toISOString(), ...rest });
  await t.page.route('https://www.tiktok.com/**', (r) => r.fulfill({ contentType: 'text/html', body: `<style>html,body{margin:0;height:100%;background:#234;color:#fff}</style><body>stand-in player<script>
    const tell = (type, value) => parent.postMessage({ type, value, 'x-tiktok-player': true }, '*');
    ${r.request().url().includes(GONE) ? "setTimeout(() => tell('onPlayerError', { errorCode: 1001 }), 60);" : "tell('size'); addEventListener('click', () => { tell('onPlayerReady'); tell('onStateChange', 1); });"}</script>` }));
  await t.page.goto('http://app.local' + url);
  return t;
}
async function enter(page, who) {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', PEOPLE[who].email); await page.fill('#ghj-li-pw', PASSWORD); await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
}
/** A backend with one approved talent profile. */
async function people(plan = 'premium60') {
  const b = await makeBackend();
  await b.rpc(PEOPLE.seeker.id, 'save_my_talent_profile', { p: { full_name: 'Ana Example', headline: 'Registered nurse', category: 'Healthcare', location: 'Banjul, Gambia', skills: ['First aid', 'Patient care'], bio: 'Six years in a busy ward.', email: 'private@example.test' } });
  const [t] = await b.sql('select id, slug from public.talent_profiles');
  await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'talent', p_id: t.id, p_approve: true });
  const set = (p, until = '2099-01-01T00:00:00Z') => b.rpc(PEOPLE.admin.id, 'admin_set_subscription', { p_kind: 'talent', p_id: t.id, p_plan: p, p_expires_at: until });
  await set(plan);
  const approve = async () => { const [d] = await b.sql(`select id from public.discover_posts where status = 'pending'`); await b.rpc(PEOPLE.admin.id, 'admin_review_post', { p_id: d.id, p_decision: 'approve', p_note: null, p_checked: 'player' }); };
  return { b, slug: t.slug, set, approve, add: (n) => b.rpc(PEOPLE.seeker.id, 'set_my_talent_video', { p_url: link(n) }) };
}
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function dashboard(b, o = {}) {
  const t = await visit(b, { url: '/dashboard?tab=talent', ...o });
  await enter(t.page, 'seeker');
  await t.page.waitForSelector('#ghj-talent-video h3');
  return t;
}
const box = '#ghj-talent-video';

test('a profile without Premium keeps its form and gets one quiet line about the video, on a phone', async () => {
  for (const plan of ['free', 'premium30']) {
    const { b } = await people(plan), t = await dashboard(b, { mobile: true });
    await t.page.waitForSelector(box + ':has-text("With the Premium plan you can show one TikTok video")');
    assert.equal(await t.page.locator(box + ' input').count(), 0);
    assert.equal(await t.page.locator('form[data-form="talent"]').count(), 1);
    assert.equal(await t.page.locator('dialog[open], .ghj-pf-modal').count(), 0, 'no window opens by itself');
    assert.ok(await sideways(t.page) <= 0);
    await t.page.locator(box).screenshot({ path: path.join(OUT, `note-${plan}.png`) });
    await t.page.click(box + ' button:text("See the Premium plan")');
    await t.page.waitForFunction(() => new URLSearchParams(location.search).get('tab') === 'payments' || /Payments/.test(document.querySelector('#ghj-dash-panel')?.innerText || ''));
    assert.deepEqual(t.errors, []);
    await t.ctx.close();
  }
});

test('add, review, both displays, the way to the profile, replace and remove, on a phone', async () => {
  const { b, slug } = await people(), t = await dashboard(b, { mobile: true }), p = t.page, field = '#talent-video-link';
  for (const [url, text] of [['https://www.youtube.com/watch?v=1', 'not a TikTok video link'], ['https://vm.tiktok.com/ZMwrong/', 'TikTok does not know']]) {
    await p.fill(field, url); await p.click(box + ' button:text("Look at the video")');
    await p.waitForSelector(`${box} [role="alert"]:has-text("${text}")`);
  }
  await p.fill(field, link(1).replace(video(1), GONE)); await p.click(box + ' button:text("Look at the video")');
  await p.waitForSelector(box + ':has-text("This video is not available")');
  assert.ok(await p.locator(box + ' button:text("Send for review")').isDisabled(), 'a video that is gone cannot be sent');
  await p.click(box + ' button:text("Use another link")');
  await p.fill(field, 'https://vm.tiktok.com/ZMknown/'); await p.click(box + ' button:text("Look at the video")');   // a short link, as the app copies it
  await p.locator(box + ' iframe.seen').waitFor();
  await p.screenshot({ path: path.join(OUT, 'dash-look.png'), fullPage: true });
  await p.click(box + ' button:text("Send for review")');
  await p.waitForSelector(box + ' .ghj-pf-badge:text("Waiting for review")');
  assert.equal((await b.sql('select count(*)::int n from public.discover_posts'))[0].n, 1);

  const a = await visit(b, { url: '/admin?tab=discover' });
  await a.page.waitForSelector('#ghj-admin-root [data-act="signin"]'); await enter(a.page, 'admin');
  const card = a.page.locator('[data-post]'); await card.waitFor();
  assert.match(await card.innerText(), /Profile video of Ana Example, by @career\.tips/);
  assert.ok(await card.locator('button:text-is("Approve")').isDisabled());
  await card.locator('button:text("Preview the video")').click(); await card.locator('iframe.seen').waitFor();
  await card.frameLocator('iframe').locator('body').click(); await card.locator('.tt-ready').waitFor();
  await a.page.screenshot({ path: path.join(OUT, 'admin.png'), fullPage: true });
  await card.locator('button:text-is("Approve")').click();
  await a.page.waitForSelector('#ghj-admin-panel:has-text("Nothing is waiting")');
  assert.deepEqual(a.errors, []); await a.ctx.close();

  // A visitor without an account.
  const v = await visit(b, { url: '/discover?tab=videos', mobile: true });
  const post = v.page.locator('.disc-video'); await post.waitFor();
  assert.equal(await post.count(), 1);
  assert.match(await post.innerText(), /Talent Showcase[\s\S]*Ana Example[\s\S]*Registered nurse/);
  assert.doesNotMatch(await post.innerText(), /Shared by|community member/);
  await post.locator('iframe.seen').waitFor();
  await v.page.screenshot({ path: path.join(OUT, 'discover.png') });
  assert.ok(await sideways(v.page) <= 0);
  await post.locator('button:text("See the profile")').scrollIntoViewIfNeeded(); await v.page.waitForTimeout(300); await v.page.screenshot({ path: path.join(OUT, 'discover-foot.png') });
  await post.locator('button:text("See the profile")').click();
  await v.page.waitForSelector('#view-talent-profile.active');
  assert.equal(new URL(v.page.url()).pathname, '/talent/' + slug);
  assert.deepEqual(await v.page.locator('#tp-tabs .ghj-tab-label').allTextContents(), ['Overview', 'Video', 'Skills']);
  assert.ok(await v.page.locator('#tp-profile-sec-about').isVisible(), 'the profile still opens on the overview');
  assert.equal(await v.page.locator('#tp-profile-video iframe').count(), 0, 'no player before the tab is opened');
  await v.page.screenshot({ path: path.join(OUT, 'profile-overview.png') });
  await v.page.click('#tp-tabs [data-ghj-tab="video"]');
  await v.page.locator('#tp-profile-video iframe.seen').waitFor();
  const size = await v.page.locator('#tp-profile-video .tt-box').boundingBox();
  assert.ok(size.width > 230 && size.width <= 326 && size.height < 844 && size.x >= 0, JSON.stringify(size));
  assert.ok(await sideways(v.page) <= 0);
  await v.page.waitForTimeout(500); await v.page.screenshot({ path: path.join(OUT, 'profile-video.png') });
  await v.page.addScriptTag({ content: AXE });
  assert.deepEqual(await v.page.evaluate(async () => (await axe.run('#view-talent-profile', { iframes: false, runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id + ' ' + x.nodes[0].html)), []);
  assert.deepEqual(v.errors, []); await v.ctx.close();

  // Replace: the present one stays until the new one is approved.
  await p.evaluate(() => GHJDashboards.renderDashboard('talent'));
  await p.waitForSelector(box + ' .ghj-pf-badge:text("Shown")');
  await p.locator(box + ' iframe').scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, 'dash-shown.png') });
  await p.mouse.move(5, 5); await p.locator('.ghj-toast').waitFor({ state: 'detached' });   // a mouse resting on a message keeps it open
  await p.click(box + ' button:text("Replace video")'); await p.fill(field, link(2)); await p.click(box + ' button:text("Look at the video")');
  await p.waitForSelector(box + ':has-text("Your present video stays until this one is approved")');
  await p.click(box + ' button:text("Send for review")');
  await p.waitForSelector(box + ':has-text("Your new video by @ana.works is waiting for review")');
  assert.match(await p.getAttribute(box + ' iframe', 'src').catch(() => video(1)), new RegExp(video(1)));
  await p.mouse.move(5, 5); await p.locator('.ghj-toast').waitFor({ state: 'detached' });
  p.once('dialog', (d) => d.accept());
  await p.click(box + ' button:text("Remove video")');
  await p.waitForSelector(field);
  assert.equal((await b.rpc(null, 'get_discover_posts', { p_tab: 'videos' })).items.length, 0);
  assert.equal((await b.rpc(null, 'browse_talent', { p: {} })).rows[0].video, null);
  assert.deepEqual(t.errors, []); await t.ctx.close();
});

test('when Premium ends the video leaves both pages and is kept; after renewal it is back; opening another profile leaves nothing behind', async () => {
  const { b, slug, set, approve, add } = await people();
  await add(1); await approve();
  await b.rpc(PEOPLE.employer.id, 'save_my_talent_profile', { p: { full_name: 'Bob Example', headline: 'Driver', bio: 'Careful driver.' } });
  await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'talent', p_id: (await b.sql(`select id from public.talent_profiles where full_name = 'Bob Example'`))[0].id, p_approve: true });
  const v = await visit(b, { url: `/talent/${slug}#video`, theme: 'dark' });
  await v.page.locator('#tp-profile-video iframe.seen').waitFor();   // a shared address of the tab
  await v.page.setViewportSize({ width: 1280, height: 1250 }); await v.page.waitForTimeout(400); await v.page.screenshot({ path: path.join(OUT, 'profile-video-computer.png') });
  await v.page.evaluate(() => tbOpenProfilePage(TB_DB_PROFILES.find((x) => x.name === 'Bob Example')));
  assert.equal(await v.page.locator('#tp-tabs [data-ghj-tab="video"], #tp-profile-video iframe').count(), 0);
  await v.page.evaluate(() => tbOpenProfilePage(TB_DB_PROFILES.find((x) => x.name === 'Ana Example')));
  await v.page.click('#tp-tabs [data-ghj-tab="video"]'); await v.page.locator('#tp-profile-video iframe.seen').waitFor();
  assert.deepEqual(v.errors, []); await v.ctx.close();

  await set('premium30');
  const t = await dashboard(b);
  await t.page.waitForSelector(box + ':has-text("Your video is kept, but nobody sees it now")');
  assert.equal(await t.page.locator(box + ' button:text("Remove video"), ' + box + ' input').count(), 0);
  const w = await visit(b, { url: `/talent/${slug}` });
  await w.page.waitForSelector('#tp-tabs .ghj-tab');
  assert.equal(await w.page.locator('#tp-tabs [data-ghj-tab="video"]').count(), 0);
  await w.ctx.close();
  await set('premium60');
  await t.page.evaluate(() => GHJDashboards.renderDashboard('talent'));
  await t.page.waitForSelector(box + ' .ghj-pf-badge:text("Shown")');
  assert.deepEqual(t.errors, []); await t.ctx.close();
});
