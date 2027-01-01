// One TikTok video on a Premium talent profile, also on Discover (database/supabase/20_talent_video.sql), on the real platform
// migrations in memory. Never connects to Supabase.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const MIGRATIONS = ['01_containment', '02_hardening', '05_retire_payments', '07_platform', '08_platform_functions', '09_storage', '10_direct_submissions',
  '12_premium_media', '13_analytics', '14_no_free_renewal', '15_pay_before_submission', '16_discover', '17_paged_lists', '18_admin_second_step', '19_paid_days_and_changes', '20_talent_video', '21_abuse_limits'].map((f) => file(`../../database/supabase/${f}.sql`));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANA = id(1), BOB = id(2), EVE = id(3), ADMIN = id(4);

let built;
const copies = [];
after(async () => { for (const db of [...copies, await built]) if (db && !db.closed) await db.close(); });
async function buildDb() {
  const db = new PGlite();
  await db.exec(file('./baseline.sql')); await db.exec(file('./supabase-extras.sql'));
  for (const m of MIGRATIONS) await db.exec(m);
  await db.exec(`insert into auth.users (id, email) values ('${ANA}', 'ana@example.test'), ('${BOB}', 'bob@example.test'), ('${EVE}', 'eve@example.test'), ('${ADMIN}', 'admin@example.test');
    update public.profiles set role = 'admin' where id = '${ADMIN}';`);
  // Ana: Premium. Bob: Standard. Eve: a free profile.
  for (const [uid, name, plan] of [[ANA, 'Ana Example', 'premium60'], [BOB, 'Bob Example', 'premium30'], [EVE, 'Eve Example', 'free']]) {
    await rpc(db, uid, 'save_my_talent_profile', { p: { full_name: name, headline: 'Accountant', skills: ['Excel'], email: 'private@example.test' } });
    const t = await one(db, 'select id from public.talent_profiles where owner_id = $1', [uid]);
    await rpc(db, ADMIN, 'admin_review', { p_kind: 'talent', p_id: t, p_approve: true });
    await plan_(db, uid, plan);
  }
  return db;
}
const makeDb = async () => { const c = await (await (built ??= buildDb())).clone(); copies.push(c); return c; };
/** As the "Set plan" window of an administrator does. */
async function plan_(db, uid, plan, until = '2099-01-01T00:00:00Z') {
  await rpc(db, ADMIN, 'admin_set_subscription', { p_kind: 'talent', p_id: await one(db, 'select id from public.talent_profiles where owner_id = $1', [uid]), p_plan: plan, p_expires_at: until });
}
function as(db, uid, q, params = [], role = uid ? 'authenticated' : 'anon') {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role, aal: 'aal1' } : { role })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(q, params);
  });
}
async function rpc(db, uid, fn, args = {}) {
  const k = Object.keys(args), json = (x) => typeof args[x] === 'object' && args[x] !== null;
  return (await as(db, uid, `select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}${json(x) ? '::jsonb' : ''}`).join(', ')}) r`, k.map((x) => (json(x) ? JSON.stringify(args[x]) : args[x])))).rows[0].r;
}
const one = async (db, q, p) => Object.values((await db.query(q, p)).rows[0])[0];
const refused = (p, hint) => assert.rejects(p, (e) => e.hint === hint || assert.fail(`${e.hint}: ${e.message}`));
const denied = (p) => assert.rejects(p, /permission denied/);

const video = (n) => String(7100000000000000000n + BigInt(n));
const link = (n, who = 'ana.works') => `https://www.tiktok.com/@${who}/video/${video(n)}`;
const add = (db, uid, n) => rpc(db, uid, 'set_my_talent_video', { p_url: link(n) });
const waiting = (db, n) => one(db, `select id from public.discover_posts where kind = 'talent_video' and video_id = $1 order by created_at desc limit 1`, [video(n)]);
const decide = async (db, n, p_decision = 'approve', p_note = null) => rpc(db, ADMIN, 'admin_review_post', { p_id: await waiting(db, n), p_decision, p_note, p_checked: 'player' });
const feed = async (db, uid = null, p_tab = 'videos') => (await rpc(db, uid, 'get_discover_posts', { p_tab })).items;
const profile = async (db, name = 'Ana Example') => (await rpc(db, null, 'browse_talent', { p: {} })).rows.find((r) => r.full_name === name);
/** The number of the video in both places. They must always be the same. */
async function shown(db) {
  const a = (await profile(db))?.video?.id ?? null, b = (await feed(db)).find((x) => x.kind === 'talent_video' && x.talent.name === 'Ana Example')?.video.id ?? null, c = (await feed(db, null, null)).find((x) => x.kind === 'talent_video' && x.talent.name === 'Ana Example')?.video.id ?? null;
  assert.equal(a, b, 'the profile and the Videos tab'); assert.equal(b, c, 'the Videos tab and For You');
  return a;
}
const published = async (db, n = 1) => { await add(db, ANA, n); await decide(db, n); };

test('the file can run again, alone and with the files before it, and keeps the videos', async () => {
  const db = await makeDb();
  await published(db);
  await db.exec(MIGRATIONS.at(-2));
  assert.equal(await shown(db), video(1));
  for (const m of MIGRATIONS.slice(3)) await db.exec(m);   // what live-apply.ps1 does
  assert.equal(await shown(db), video(1));
  await add(db, ANA, 2); await decide(db, 2);
  assert.equal(await shown(db), video(2));
});

test('only an active Premium profile can have a video: not a free or Standard one, not without a profile, not signed out', async () => {
  const db = await makeDb();
  await refused(add(db, BOB, 1), 'PREMIUM_ONLY'); await refused(add(db, EVE, 1), 'PREMIUM_ONLY');
  await refused(rpc(db, EVE, 'remove_my_talent_video'), 'PREMIUM_ONLY');
  await refused(add(db, ADMIN, 1), 'NO_PROFILE');
  assert.equal(await rpc(db, ADMIN, 'get_my_talent_video'), null);
  assert.equal((await rpc(db, EVE, 'get_my_talent_video')).premium, false);
  for (const [fn, args] of [['set_my_talent_video', { p_url: link(1) }], ['get_my_talent_video', {}], ['remove_my_talent_video', {}]]) await denied(rpc(db, null, fn, args));
  assert.equal(await one(db, 'select count(*)::int from public.discover_posts'), 0);
  // Not around the functions either.
  for (const q of [`insert into public.discover_posts (kind, category, video_id, video_url, talent_id) select 'talent_video', 'talent-showcase', '${video(1)}', 'x', id from public.talent_profiles`,
    `update public.discover_posts set status = 'approved'`, `delete from public.discover_posts`, `select * from public.discover_posts`]) await denied(as(db, EVE, q));
  await denied(as(db, EVE, `select ghj_private.my_premium_talent()`));
  await denied(as(db, null, `select ghj_private.talent_video_state(t) from public.talent_profiles t`));
  // Saving the ordinary profile form with a video in it does nothing.
  await rpc(db, EVE, 'save_my_talent_profile', { p: { full_name: 'Eve Example', video: link(1), talent_id: 'x', details: { video: { id: video(1) } } } });
  assert.equal((await profile(db, 'Eve Example')).video, null);
});

test('one link gives both displays after approval, with the way to the profile and nothing private', async () => {
  const db = await makeDb();
  const s = await add(db, ANA, 1);
  assert.deepEqual([s.video, s.waiting.id, s.premium], [null, video(1), true]);
  assert.equal(await shown(db), null, 'nothing before the review');
  assert.equal(await rpc(db, ADMIN, 'admin_discover_waiting'), 1);
  const post = await waiting(db, 1);
  await refused(rpc(db, ADMIN, 'admin_review_post', { p_id: post, p_decision: 'approve' }), 'NOT_CHECKED');
  await denied(rpc(db, null, 'admin_review_post', { p_id: post, p_decision: 'approve' })); await refused(rpc(db, ANA, 'admin_review_post', { p_id: post, p_decision: 'approve', p_checked: 'player' }), 'ADMIN_ONLY');
  await decide(db, 1);
  assert.equal(await shown(db), video(1));
  const [card] = await feed(db), slug = (await profile(db)).slug;
  assert.deepEqual([card.kind, card.category_label, card.talent, card.video.creator, card.by, card.mine], ['talent_video', 'Talent Showcase', { ref: slug, name: 'Ana Example', headline: 'Accountant' }, 'ana.works', undefined, false]);
  assert.doesNotMatch(JSON.stringify([card, await profile(db)]), /example\.test/);
  assert.equal((await rpc(db, null, 'get_discover_post', { p_id: post })).id, post);
  assert.deepEqual((await db.query(`select title, link from public.notifications where user_id = $1 and title like '%profile video%'`, [ANA])).rows, [{ title: 'Your profile video was approved', link: '/dashboard?tab=talent' }]);
  const row = (await rpc(db, ADMIN, 'admin_discover_list', { p_status: 'approved', p_search: 'ana ex' })).rows[0];
  assert.deepEqual([row.author, row.talent.name, row.talent.shown], ['ana@example.test', 'Ana Example', true]);
});

test('bad links are refused with a reason', async () => {
  const db = await makeDb();
  for (const [url, hint] of [['https://www.youtube.com/watch?v=1', 'NOT_TIKTOK'], ['', 'NOT_TIKTOK'], ['https://tiktok.com.evil.test/@a/video/' + video(1), 'NOT_TIKTOK'], ['javascript:alert(1)', 'NOT_TIKTOK'],
    ['https://www.tiktok.com/@ana.works', 'NOT_A_VIDEO'], ['https://vm.tiktok.com/ZM123/', 'NOT_A_VIDEO'], [`<iframe src="${link(1)}">`, 'BAD_VIDEO_LINK']]) await refused(rpc(db, ANA, 'set_my_talent_video', { p_url: url }), hint);
  await refused(rpc(db, ANA, 'set_my_talent_video', { p_url: null }), 'NOT_TIKTOK');
  // The kept address is made from the checked parts only.
  await rpc(db, ANA, 'set_my_talent_video', { p_url: `http://m.tiktok.com/@Ana.Works/video/${video(1)}?x=%22%3E` });
  assert.equal(await one(db, 'select video_url from public.discover_posts'), link(1));
});

test('replacing: the present video stays until the new one is approved, then both displays change; never two', async () => {
  const db = await makeDb();
  await published(db);
  let s = await add(db, ANA, 2);
  assert.deepEqual([s.video.id, s.waiting.id], [video(1), video(2)]);
  assert.equal(await shown(db), video(1));
  s = await add(db, ANA, 3);   // changed their mind: the one that waited is gone
  assert.equal(s.waiting.id, video(3));
  assert.equal(await one(db, `select count(*)::int from public.discover_posts where status = 'pending'`), 1);
  await decide(db, 3);
  assert.equal(await shown(db), video(3));
  assert.equal((await feed(db)).length, 1);
  assert.equal(await one(db, `select count(*)::int from public.discover_posts where kind = 'talent_video' and status = 'approved'`), 1);
  await refused(decide(db, 1), 'TAKEN_BACK');   // the replaced one cannot come back by mistake
  await refused(add(db, ANA, 3), 'SAME_VIDEO');
  await add(db, ANA, 4); await refused(add(db, ANA, 4), 'SAME_VIDEO');
  s = await add(db, ANA, 3);   // the present one again: the replacement is dropped
  assert.deepEqual([s.video.id, s.waiting], [video(3), null]);
  // A rejected replacement leaves the present one, and says why.
  await add(db, ANA, 5); await decide(db, 5, 'reject', 'The sound is offensive');
  s = await rpc(db, ANA, 'get_my_talent_video');
  assert.deepEqual([s.video.id, s.note], [video(3), { status: 'rejected', text: 'The sound is offensive' }]);
  assert.equal(await shown(db), video(3));
  // The table itself refuses a second one.
  await assert.rejects(db.query(`insert into public.discover_posts (kind, category, video_id, video_url, talent_id, status) select 'talent_video', 'talent-showcase', '${video(9)}', 'x', talent_id, 'approved' from public.discover_posts where status = 'approved'`), /discover_posts_talent_shown/);
});

test('two at the same moment: still one that waits', async () => {
  const db = await makeDb();
  await Promise.allSettled([add(db, ANA, 1), add(db, ANA, 2), add(db, ANA, 1)]);
  assert.equal(await one(db, `select count(*)::int from public.discover_posts where status = 'pending'`), 1);
});

test('removing takes it from both displays, also a waiting one, and leaves community videos alone', async () => {
  const db = await makeDb();
  await rpc(db, ANA, 'submit_tiktok', { p: { url: link(50), description: 'Useful advice about interviews', category: 'career-advice' } });
  await rpc(db, ADMIN, 'admin_review_post', { p_id: await one(db, `select id from public.discover_posts where kind = 'video'`), p_decision: 'approve', p_checked: 'player' });
  await published(db); await add(db, ANA, 2);
  const s = await rpc(db, ANA, 'remove_my_talent_video');
  assert.deepEqual([s.video, s.waiting, s.note], [null, null, null]);
  assert.equal(await shown(db), null);
  assert.deepEqual((await feed(db)).map((x) => x.video.id), [video(50)]);
  await refused(rpc(db, ANA, 'remove_my_talent_video'), 'NOT_FOUND');
  await refused(decide(db, 1), 'TAKEN_BACK');
  await add(db, ANA, 1); await decide(db, 1);   // the same one may be added again
  assert.equal(await shown(db), video(1));
});

test('when Premium ends the video is hidden in both places and kept; renewal brings it back without sending it again', async () => {
  const db = await makeDb();
  await published(db);
  const post = await waiting(db, 1);
  await rpc(db, BOB, 'mark_post', { p_id: post, p_mark: 'save', p_on: true });
  assert.equal((await rpc(db, BOB, 'get_saved_posts'))[0].title, 'Video by Ana Example');
  const ended = async () => {
    assert.equal(await shown(db), null);
    assert.equal(await rpc(db, null, 'get_discover_post', { p_id: post }), null);
    assert.deepEqual(await rpc(db, BOB, 'get_saved_posts'), []);
    const s = await rpc(db, ANA, 'get_my_talent_video');
    assert.deepEqual([s.premium, s.live, s.video.id], [false, false, video(1)]);
    await refused(add(db, ANA, 2), 'PREMIUM_ONLY'); await refused(rpc(db, ANA, 'remove_my_talent_video'), 'PREMIUM_ONLY');
  };
  await db.query(`update public.talent_profiles set expires_at = now() - interval '1 minute' where owner_id = $1`, [ANA]);
  await ended();
  await plan_(db, ANA, 'premium30');   // Standard: the profile is back, the video is not
  assert.equal((await profile(db)).video, null);
  await ended();
  // Renewed by a real order, as a payment does it.
  const order = await rpc(db, ANA, 'create_payment_order', { p_type: 'talent', p_plan: 'premium60', p_target: null });
  await rpc(db, ADMIN, 'admin_confirm_payment', { p_id: order.id, p_reference: 'TEST-1' });
  assert.equal(await shown(db), video(1));
  assert.equal((await rpc(db, ANA, 'get_my_talent_video')).premium, true);
});

test('a hidden, rejected or deleted profile hides its video too', async () => {
  const db = await makeDb();
  await published(db);
  await rpc(db, ANA, 'set_my_talent_visibility', { p_visible: false });
  assert.equal(await shown(db), null);
  await rpc(db, ANA, 'set_my_talent_visibility', { p_visible: true });
  assert.equal(await shown(db), video(1));
  await db.query(`update public.talent_profiles set status = 'hidden' where owner_id = $1`, [ANA]);
  assert.equal(await shown(db), null);
  await refused(add(db, ANA, 2), 'HIDDEN');
  await db.query('delete from auth.users where id = $1', [ANA]);
  assert.equal(await one(db, `select count(*)::int from public.discover_posts where kind = 'talent_video'`), 0);
});

test('it never counts for a reward, a level or a contributor number', async () => {
  const db = await makeDb();
  const before = await rpc(db, ANA, 'get_my_contributor');
  for (let n = 1; n <= 10; n++) { await add(db, ANA, n); await decide(db, n); }
  await refused(add(db, ANA, 11), 'TOO_MANY');
  assert.deepEqual(await rpc(db, ANA, 'get_my_contributor'), before);
  assert.deepEqual(await rpc(db, ANA, 'claim_my_discover_analytics'), []);
  assert.equal(await one(db, 'select (select count(*) from public.talent_credits) + (select count(*) from public.contributors) + (select count(*) from public.discover_posts where counted_at is not null)'), 0);
  const n = await rpc(db, ADMIN, 'admin_discover_insights', { p_from: '2020-01-01', p_to: '2090-01-01' });
  assert.deepEqual([n.videos.submitted, n.posts, n.talent_videos], [0, 0, 10]);
});

test('a video the community shared too: both work, the feed has it once with the way to the profile, and the reward goes on', async () => {
  const db = await makeDb();
  await published(db, 1);
  const r = await rpc(db, BOB, 'submit_tiktok', { p: { url: link(1), description: 'Useful advice about interviews', category: 'career-advice' } });
  assert.equal(r.status, 'pending', 'the profile video does not make it a duplicate');
  await rpc(db, ADMIN, 'admin_review_post', { p_id: r.id, p_decision: 'approve', p_checked: 'player' });
  assert.equal((await rpc(db, BOB, 'get_my_contributor')).verified, 1);
  const list = await feed(db);
  assert.deepEqual(list.map((x) => [x.kind, x.talent.name]), [['video', 'Ana Example']]);
  assert.equal((await profile(db)).video.id, video(1));
  const again = await rpc(db, EVE, 'submit_tiktok', { p: { url: link(1), description: 'Useful advice about interviews', category: 'career-advice' } });
  assert.deepEqual([again.status, again.mine], ['duplicate', false]);
  assert.equal(await one(db, 'select duplicate_of from public.discover_posts where id = $1', [again.id]), r.id);
  // The community's card stays when the profile video goes; only the way to the profile goes with it.
  await rpc(db, ANA, 'remove_my_talent_video');
  assert.deepEqual((await feed(db)).map((x) => [x.kind, x.talent]), [['video', undefined]]);
});

test('one video cannot be on two Premium profiles, and nobody can touch the video of another person', async () => {
  const db = await makeDb();
  await published(db);
  await plan_(db, BOB, 'premium60');
  await refused(add(db, BOB, 1), 'VIDEO_TAKEN');
  await refused(rpc(db, BOB, 'remove_my_talent_video'), 'NOT_FOUND');
  await refused(rpc(db, BOB, 'withdraw_my_post', { p_id: await waiting(db, 1) }), 'NOT_FOUND');
  await add(db, BOB, 2); await decide(db, 2);
  assert.equal(await shown(db), video(1)); assert.equal((await profile(db, 'Bob Example')).video.id, video(2));
  await rpc(db, BOB, 'remove_my_talent_video');
  assert.equal(await shown(db), video(1));
});

test('a report or an administrator takes it down in both places, and the owner is told why', async () => {
  const db = await makeDb();
  await published(db);
  await rpc(db, BOB, 'report_content', { p_type: 'post', p_target: await waiting(db, 1), p_reason: 'offensive' });
  await rpc(db, ADMIN, 'admin_decide_report', { p_id: await one(db, 'select id from public.reports'), p_status: 'resolved', p_hide: true, p_note: 'Not suitable' });
  assert.equal(await shown(db), null);
  assert.deepEqual((await rpc(db, ANA, 'get_my_talent_video')).note, { status: 'removed', text: 'Not suitable' });
  assert.equal(await one(db, `select body from public.notifications where user_id = $1 and title = 'Your profile video was taken down'`, [ANA]), 'Not suitable');
  await add(db, ANA, 2); await decide(db, 2); await decide(db, 2, 'unavailable');
  assert.equal((await rpc(db, ANA, 'get_my_talent_video')).note.status, 'unavailable');
});

test('approved before the profile is live: it waits with the profile', async () => {
  const db = await makeDb();
  await db.query(`update public.talent_profiles set status = 'pending' where owner_id = $1`, [ANA]);
  await add(db, ANA, 1); await decide(db, 1);
  assert.equal(await shown(db), null);
  assert.match(await one(db, `select body from public.notifications where title = 'Your profile video was approved'`), /as soon as your Premium profile is live/);
  await db.query(`update public.talent_profiles set status = 'approved' where owner_id = $1`, [ANA]);
  assert.equal(await shown(db), video(1));
});
