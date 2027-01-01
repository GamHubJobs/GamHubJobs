// Discover and the contributor programme (database/supabase/16_discover.sql), on the real platform migrations in memory.
// The rule under test: 10 unique, verified and approved TikTok videos = 1 free talent listing credit. Never connects to Supabase.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const MIGRATIONS = ['01_containment', '02_hardening', '05_retire_payments', '07_platform', '08_platform_functions', '09_storage', '10_direct_submissions',
  '12_premium_media', '13_analytics', '14_no_free_renewal', '15_pay_before_submission', '16_discover', '17_paged_lists', '18_admin_second_step', '19_paid_days_and_changes', '20_talent_video', '21_abuse_limits'].map((f) => file(`../../database/supabase/${f}.sql`));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ANA = id(1), BOB = id(2), EMPLOYER = id(3), ADMIN = id(4), ADMIN2 = id(5);

let built;
const copies = [];
const makeDb = async () => { const c = await (await (built ??= buildDb())).clone(); copies.push(c); return c; };
after(async () => { for (const db of [...copies, await built]) if (db && !db.closed) await db.close(); });
async function buildDb() {
  const db = new PGlite();
  await db.exec(file('./baseline.sql')); await db.exec(file('./supabase-extras.sql'));
  for (const m of MIGRATIONS) await db.exec(m);
  await db.exec(`insert into auth.users (id, email) values ('${ANA}', 'ana@example.test'), ('${BOB}', 'bob@example.test'), ('${EMPLOYER}', 'employer@example.test'),
    ('${ADMIN}', 'admin@example.test'), ('${ADMIN2}', 'admin2@example.test');
    update public.profiles set role = 'admin' where id in ('${ADMIN}', '${ADMIN2}');`);
  return db;
}
function as(db, uid, q, params = [], role = uid ? 'authenticated' : 'anon') {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role, aal: 'aal1' } : { role })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(q, params);
  });
}
async function rpc(db, uid, fn, args = {}) {
  const k = Object.keys(args);
  const v = k.map((x) => (typeof args[x] === 'object' && args[x] !== null ? JSON.stringify(args[x]) : args[x]));
  return (await as(db, uid, `select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}${typeof args[x] === 'object' && args[x] !== null ? '::jsonb' : ''}`).join(', ')}) r`, v)).rows[0].r;
}
const one = async (db, q, p) => Object.values((await db.query(q, p)).rows[0])[0];
const refused = (p, hint) => assert.rejects(p, (e) => e.hint === hint || assert.fail(`${e.hint}: ${e.message}`));
const denied = (p) => assert.rejects(p, /permission denied/);

const video = (n) => String(7000000000000000000n + BigInt(n));
const link = (n, who = 'maker') => `https://www.tiktok.com/@${who}/video/${video(n)}`;
const send = (db, uid, n, more = {}) => rpc(db, uid, 'submit_tiktok', { p: { url: link(n), description: 'Useful advice about interviews', category: 'career-advice', tags: ['cv'], ...more } });
const approve = (db, post, admin = ADMIN) => rpc(db, admin, 'admin_review_post', { p_id: post, p_decision: 'approve', p_checked: 'player' });
const old = (db) => db.exec(`update public.discover_posts set created_at = created_at - interval '2 days'`);   // the daily limit is not what these tests are about
async function share(db, uid, from, to) {
  const ids = [];
  for (let n = from; n <= to; n++) { if ((n - from) % 15 === 14) await old(db); const r = await send(db, uid, n); await approve(db, r.id); ids.push(r.id); }
  return ids;
}
const me = (db, uid) => rpc(db, uid, 'get_my_contributor');
const talent = { full_name: 'Ana Example', headline: 'Accountant', skills: ['Excel'], email: 'ana@example.test' };

test('the file can run again and changes nothing', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 1);
  await db.exec(MIGRATIONS.at(-6));
  assert.equal(await one(db, 'select count(*)::int from public.discover_categories'), 12);
  assert.equal((await me(db, ANA)).verified, 1);
});

test('0 and 9 verified videos give no credit; the 10th gives exactly one, the 11th none, the 20th one more', async () => {
  const db = await makeDb();
  assert.equal((await me(db, ANA)).earned, 0);
  await share(db, ANA, 1, 9);
  assert.deepEqual([(await me(db, ANA)).verified, (await me(db, ANA)).earned], [9, 0]);
  await share(db, ANA, 10, 10);
  let m = await me(db, ANA);
  assert.deepEqual([m.verified, m.earned, m.left, m.into_step, m.next_at], [10, 1, 1, 0, 20]);
  await share(db, ANA, 11, 11);
  assert.equal((await me(db, ANA)).earned, 1);
  await share(db, ANA, 12, 19);
  assert.equal((await me(db, ANA)).earned, 1);
  await share(db, ANA, 20, 20);
  m = await me(db, ANA);
  assert.deepEqual([m.verified, m.earned, m.left, m.history.length], [20, 2, 2, 2]);
  assert.deepEqual(m.history.map((h) => [h.event, h.milestone]), [['earned', 2], ['earned', 1]]);
  const notice = await one(db, `select body from public.notifications where user_id = $1 and kind = 'reward' and body like 'Congrat%' order by created_at desc, body desc limit 1`, [ANA]);
  assert.equal(notice, "Congratulations! You've contributed 20 verified TikTok videos to the GamHub Jobs community. You've earned 2 free talent listing credits.");
  assert.equal(await one(db, 'select count(*)::int from public.job_credits'), 0);   // never a job credit
});

test('approving again, or two administrators at once, never gives a second credit', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 9);
  const { id: tenth } = await send(db, ANA, 10);
  await Promise.all([approve(db, tenth), approve(db, tenth, ADMIN2), approve(db, tenth)]);
  assert.equal((await approve(db, tenth)).already, true);
  // Down and up again: still counted once.
  await rpc(db, ADMIN, 'admin_review_post', { p_id: tenth, p_decision: 'unavailable' });
  await approve(db, tenth);
  assert.deepEqual([(await me(db, ANA)).verified, (await me(db, ANA)).earned], [10, 1]);
});

test('the same video is the same in every form of its link, and counts for the first person only', async () => {
  const db = await makeDb();
  const first = await send(db, ANA, 1);
  for (const url of [link(1), link(1) + '?is_from_webapp=1&sender_device=pc', link(1, 'other.name'), `http://m.tiktok.com/@maker/video/${video(1)}/`, `https://tiktok.com/@Maker/photo/${video(1)}`]) {
    const r = await send(db, BOB, 1, { url });
    assert.equal(r.status, 'duplicate', url);
    await refused(approve(db, r.id), 'DUPLICATE');
  }
  assert.deepEqual((await send(db, ANA, 1)).mine, true);
  await approve(db, first.id);
  assert.deepEqual([(await me(db, ANA)).verified, (await me(db, BOB)).verified, (await me(db, BOB)).by_status.duplicate], [1, 0, 5]);
  const [row] = (await rpc(db, ADMIN, 'admin_discover_list', { p_status: 'approved' })).rows;
  assert.equal(row.duplicates, 6);
});

test('pending, rejected, removed and duplicate videos do not count; a rejected one can be sent again', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 9);
  const a = await send(db, ANA, 50);
  assert.equal((await me(db, ANA)).verified, 9);
  await refused(rpc(db, ADMIN, 'admin_review_post', { p_id: a.id, p_decision: 'reject' }), 'MISSING_NOTE');
  await rpc(db, ADMIN, 'admin_review_post', { p_id: a.id, p_decision: 'reject', p_note: 'Not about work' });
  const m = await me(db, ANA);
  assert.deepEqual([m.verified, m.earned, m.videos[0].note], [9, 0, 'Not about work']);
  const again = await send(db, BOB, 50);
  assert.equal(again.status, 'pending');
  await refused(approve(db, a.id), 'DUPLICATE');                    // the newer one is in the list
  await rpc(db, ADMIN, 'admin_review_post', { p_id: again.id, p_decision: 'remove', p_note: 'The creator asked us to' });
  assert.equal((await send(db, ANA, 50)).status, 'duplicate');      // a take-down cannot be undone by sending it again
});

test('a video is approved only after the reviewer has seen it, and nobody approves their own reward', async () => {
  const db = await makeDb();
  const r = await send(db, ANA, 1);
  await refused(rpc(db, ADMIN, 'admin_review_post', { p_id: r.id, p_decision: 'approve' }), 'NOT_CHECKED');
  await refused(rpc(db, ADMIN, 'admin_review_post', { p_id: r.id, p_decision: 'approve', p_checked: 'yes' }), 'NOT_CHECKED');
  await refused(rpc(db, ANA, 'admin_review_post', { p_id: r.id, p_decision: 'approve', p_checked: 'player' }), 'ADMIN_ONLY');
  const own = await send(db, ADMIN, 2);
  assert.equal((await approve(db, own.id)).counted, false);
  const other = await send(db, ADMIN, 3);
  assert.equal((await approve(db, other.id, ADMIN2)).counted, true);
});

test('only TikTok video links are taken: no other site, embed code, script or half link', async () => {
  const db = await makeDb();
  const bad = { NOT_TIKTOK: ['https://www.youtube.com/watch?v=abcdefghijk', 'https://tiktok.com.evil.example/@a/video/' + video(1), 'https://evil.example/https://www.tiktok.com/@ab/video/' + video(1),
    'javascript:alert(1)', '', 'https://www.tiktok.com@evil.example/@ab/video/' + video(1)],
  BAD_VIDEO_LINK: [`<iframe src="${link(1)}"></iframe>`, `${link(1)}?x="><script>alert(1)</script>`],
  NOT_A_VIDEO: ['https://www.tiktok.com/@maker', 'https://vm.tiktok.com/ZMabc/', 'https://www.tiktok.com/@maker/video/123'] };
  for (const [hint, urls] of Object.entries(bad)) for (const url of urls) await refused(send(db, ANA, 1, { url }), hint);
  await refused(send(db, ANA, 1, { description: 'Call me on 220 712 3456 for a job' }), 'NO_CONTACTS');
  await refused(send(db, ANA, 1, { description: 'See https://evil.example now please' }), 'NO_CONTACTS');
  await refused(send(db, ANA, 1, { category: 'nope' }), 'MISSING_CATEGORY');
  await refused(send(db, null, 1), undefined).catch((e) => assert.match(String(e), /permission denied/));
  assert.equal(await one(db, 'select count(*)::int from public.discover_posts'), 0);
});

test('at most 20 videos a day', async () => {
  const db = await makeDb();
  for (let n = 1; n <= 20; n++) await send(db, ANA, n);
  await refused(send(db, ANA, 21), 'TOO_MANY');
});

test('nobody can write counts, credits or posts except through the functions', async () => {
  const db = await makeDb();
  for (const t of ['discover_posts', 'talent_credits', 'talent_credit_log', 'contributors', 'contributor_rules', 'discover_marks', 'discover_categories']) {
    for (const u of [ANA, null]) {
      await denied(as(db, u, `select * from public.${t}`)); await denied(as(db, u, `delete from public.${t}`));
      await denied(as(db, u, `insert into public.${t} default values`));
    }
  }
  await denied(as(db, ANA, `select ghj_private.count_video($1, $1)`, [id(9)]));
  for (const [fn, args] of [['admin_correct_talent_credit', { p_user: ANA, p_give: true, p_note: 'x' }], ['admin_set_contributor', { p_user: ANA, p: { suspended: false } }], ['admin_contributors', {}],
    ['admin_discover_list', {}], ['admin_set_contributor_rules', { p: {} }], ['admin_discover_insights', { p_from: '2026-01-01', p_to: '2027-01-01' }], ['admin_discover_setup', {}], ['admin_discover_waiting', {}]]) {
    await refused(rpc(db, ANA, fn, args), 'ADMIN_ONLY');
    await denied(rpc(db, null, fn, args));
  }
});

test('a credit pays for a talent listing: one is used, no payment is made, and it is on record', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 10);
  const t = await rpc(db, ANA, 'use_talent_credit', { p: { ...talent, plan: 'premium60' } });   // the plan in the form is not used
  assert.deepEqual([t.plan, t.status, t.awaiting_plan, t.credits_left], ['premium30', 'pending', null, 0]);
  assert.equal(await one(db, 'select count(*)::int from public.payments'), 0);
  const m = await me(db, ANA);
  assert.deepEqual([m.earned, m.used, m.left, m.history[0].event], [1, 1, 0, 'used']);
  await refused(rpc(db, ANA, 'use_talent_credit', { p: talent }), 'NO_CREDIT');
  await rpc(db, ADMIN, 'admin_review', { p_kind: 'talent', p_id: t.id, p_approve: true, p_note: null });
  assert.equal(await one(db, `select round(extract(epoch from expires_at - now()) / 86400)::int from public.talent_profiles`), 30);
});

test('a listing that fails leaves the credit; two requests at once use only one', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 10);
  await refused(rpc(db, ANA, 'use_talent_credit', { p: { headline: 'No name' } }), 'MISSING_FULL_NAME');
  await refused(rpc(db, ANA, 'use_talent_credit'), 'NO_PROFILE');
  assert.equal((await me(db, ANA)).left, 1);
  const both = await Promise.allSettled([rpc(db, ANA, 'use_talent_credit', { p: talent }), rpc(db, ANA, 'use_talent_credit', { p: talent })]);
  assert.equal(both.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(await one(db, `select count(*)::int from public.talent_credit_log where event = 'used'`), 1);
});

test('a profile waiting for a payment can use a credit instead, and the unpaid order is closed', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 10);
  const t = await rpc(db, ANA, 'save_my_talent_profile', { p: { ...talent, plan: 'premium30' } });
  assert.equal(t.awaiting_plan, 'premium30');
  const u = await rpc(db, ANA, 'use_talent_credit');
  assert.deepEqual([u.plan, u.awaiting_plan], ['premium30', null]);
  assert.equal(await one(db, 'select status from public.payments'), 'cancelled');
  assert.match(await one(db, `select body from public.notifications where user_id = $1 and title = 'We received your talent profile'`, [ANA]), /free listing credit is used instead of a payment/);
  // Waiting for review with a plan: a second credit would be wasted, so it is refused and kept.
  await rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ANA, p_give: true, p_note: 'Test' });
  await refused(rpc(db, ANA, 'use_talent_credit'), 'ALREADY_PAID');
  assert.equal((await me(db, ANA)).left, 1);
});

test('a free profile that ended comes back with a credit; a running one gets 30 days more; a higher plan is left alone', async () => {
  const db = await makeDb();
  const t = await rpc(db, ANA, 'save_my_talent_profile', { p: { ...talent, plan: 'free' } });
  await rpc(db, ADMIN, 'admin_review', { p_kind: 'talent', p_id: t.id, p_approve: true, p_note: null });
  await db.exec(`update public.talent_profiles set expires_at = now() - interval '1 day'`);
  await share(db, ANA, 1, 20);
  const days = () => one(db, `select round(extract(epoch from expires_at - now()) / 86400)::int from public.talent_profiles`);
  await rpc(db, ANA, 'use_talent_credit'); assert.equal(await days(), 30);
  await rpc(db, ANA, 'use_talent_credit'); assert.equal(await days(), 60);
  await db.exec(`update public.talent_profiles set plan = 'premium60'`);
  await rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ANA, p_give: true, p_note: 'Test' });
  await refused(rpc(db, ANA, 'use_talent_credit'), 'BETTER_PLAN');
});

test('a talent payment and job credits still work as before', async () => {
  const db = await makeDb();
  const t = await rpc(db, ANA, 'save_my_talent_profile', { p: { ...talent, plan: 'premium30' } });
  await rpc(db, ADMIN, 'admin_confirm_payment', { p_id: t.order.id, p_reference: 'WAVE-1' });
  assert.deepEqual((await db.query('select plan, awaiting_plan from public.talent_profiles')).rows, [{ plan: 'premium30', awaiting_plan: null }]);
  assert.match(await one(db, `select body from public.notifications where user_id = $1 and title = 'We received your talent profile'`, [ANA]), /payment is confirmed/);
  await share(db, EMPLOYER, 1, 10);
  const j = await rpc(db, EMPLOYER, 'submit_job', { p: { title: 'Driver', company: 'Fictional Ltd', email: 'e@example.test', location: 'Banjul', description: 'Drive.', plan: 'premium30' } });
  assert.equal(j.status, 'awaiting_payment');                        // a talent credit does not pay for a job
  assert.equal((await me(db, EMPLOYER)).left, 1);
});

test('a suspended contributor earns nothing new and keeps what they have', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 10);
  await refused(rpc(db, ADMIN, 'admin_set_contributor', { p_user: ANA, p: { suspended: true } }), 'MISSING_NOTE');
  await rpc(db, ADMIN, 'admin_set_contributor', { p_user: ANA, p: { suspended: true, reason: 'Checking some videos' } });
  await share(db, ANA, 11, 20);
  const m = await me(db, ANA);
  assert.deepEqual([m.verified, m.earned, m.left, m.suspended], [10, 1, 1, true]);
});

test('a reversal keeps the history, never takes a credit by itself, and the milestone is not paid twice', async () => {
  const db = await makeDb();
  const ids = await share(db, ANA, 1, 10);
  await rpc(db, ANA, 'use_talent_credit', { p: talent });
  await refused(rpc(db, ADMIN, 'admin_uncount_video', { p_id: ids[0], p_reason: ' ' }), 'MISSING_NOTE');
  assert.deepEqual(await rpc(db, ADMIN, 'admin_uncount_video', { p_id: ids[0], p_reason: 'Copied video' }), { verified: 9, credits_over: 1, credits_unused: 0 });
  assert.equal((await me(db, ANA)).used, 1);
  await refused(rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ANA, p_give: false, p_note: 'x' }), 'NO_CREDIT');   // used credits stay used
  await share(db, ANA, 11, 11);
  assert.deepEqual([(await me(db, ANA)).verified, (await me(db, ANA)).earned], [10, 1]);
  const log = (await db.query(`select actor_id, detail from public.audit_log where action = 'contributor.uncount'`)).rows[0];
  assert.deepEqual([log.actor_id, log.detail.reason, log.detail.milestone], [ADMIN, 'Copied video', 1]);
});

test('corrections by hand are separate from earned credits, need a reason, and are never for oneself', async () => {
  const db = await makeDb();
  await refused(rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ANA, p_give: true, p_note: '' }), 'MISSING_NOTE');
  await refused(rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ADMIN, p_give: true, p_note: 'me' }), 'NOT_YOURSELF');
  assert.equal(await rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ANA, p_give: true, p_note: 'Sorry' }), 1);
  assert.equal(await rpc(db, ADMIN, 'admin_correct_talent_credit', { p_user: ANA, p_give: false, p_note: 'Mistake' }), 0);
  await share(db, ANA, 1, 10);
  assert.equal((await me(db, ANA)).left, 1);
  assert.deepEqual((await rpc(db, ADMIN, 'admin_contributor', { p_user: ANA })).log.map((l) => l.event), ['earned', 'withdrawn', 'given']);
});

test('administrators find contributors, and unusual activity is only pointed out', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 10);
  for (let n = 1; n <= 6; n++) await send(db, BOB, n);
  const list = await rpc(db, ADMIN, 'admin_contributors');
  assert.deepEqual(list.rows.map((r) => [r.email, r.verified, r.earned, r.level_name, r.flags]), [['ana@example.test', 10, 1, 'Community Contributor', []], ['bob@example.test', 0, 0, null, ['many duplicates']]]);
  assert.equal((await rpc(db, ADMIN, 'admin_contributors', { p_filter: 'flagged' })).total, 1);
  assert.equal((await rpc(db, ADMIN, 'admin_contributors', { p_min_verified: 5, p_min_earned: 1 })).total, 1);
  assert.equal((await rpc(db, ADMIN, 'admin_contributors', { p_search: 'bob@' })).rows[0].email, 'bob@example.test');
  const i = await rpc(db, ADMIN, 'admin_discover_insights', { p_from: '2020-01-01', p_to: '2099-01-01' });
  assert.deepEqual([i.videos.submitted, i.videos.verified, i.videos.duplicate, i.credits_issued, i.credits_used, Number(i.average)], [16, 10, 6, 1, 0, 10]);
});

test('levels follow the rules administrators set', async () => {
  const db = await makeDb();
  await rpc(db, ADMIN, 'admin_set_contributor_rules', { p: { plan: 'premium60', active_at: 11, trusted_at: 12, trusted_max_rejected: 10 } });
  await share(db, ANA, 1, 11); assert.equal((await me(db, ANA)).level, 'Active Contributor');
  await share(db, ANA, 12, 12); assert.equal((await me(db, ANA)).level, 'Trusted Contributor');
  assert.equal((await rpc(db, ANA, 'use_talent_credit', { p: talent })).plan, 'premium60');
  await refused(rpc(db, ADMIN, 'admin_set_contributor_rules', { p: { plan: 'free', active_at: 11, trusted_at: 12, trusted_max_rejected: 10 } }), 'BAD_PLAN');
});

test('the feed shows approved posts only, page by page without repeats, and says nothing about who sent them', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 7); await send(db, ANA, 8);
  const seen = []; let next = null;
  do {
    const p = await rpc(db, null, 'get_discover_posts', { p_tab: 'videos', p_limit: 3, ...(next ? { p_before: next.at, p_before_id: next.id } : {}) });
    seen.push(...p.items.map((x) => x.video.id)); next = p.next;
    if (seen.length === 3) await share(db, BOB, 20, 20);             // something new arrives while someone scrolls
    assert.doesNotMatch(JSON.stringify(p), /example\.test|author|internal|00000000-0000-4000/);
  } while (next);
  assert.deepEqual(seen, [7, 6, 5, 4, 3, 2, 1].map(video));
  await refused(rpc(db, ANA, 'set_my_contributor_name', { p_name: 'GamHub Admin' }), 'BAD_NAME');
  await rpc(db, ANA, 'set_my_contributor_name', { p_name: 'Ana C.' });
  assert.equal((await rpc(db, null, 'get_discover_posts', {})).items.at(-1).by, 'Ana C.');
});

test('likes count once, saves are private, hidden things stay away, follows work', async () => {
  const db = await makeDb();
  const [a, b] = await share(db, ANA, 1, 2);
  await Promise.all([1, 2, 3].map(() => rpc(db, BOB, 'mark_post', { p_id: a, p_mark: 'like', p_on: true })));
  assert.equal((await rpc(db, null, 'get_discover_post', { p_id: a })).likes, 1);
  assert.equal((await rpc(db, BOB, 'mark_post', { p_id: a, p_mark: 'like', p_on: false })).likes, 0);
  await rpc(db, BOB, 'mark_post', { p_id: b, p_mark: 'save', p_on: true });
  assert.equal((await rpc(db, BOB, 'get_saved_posts')).length, 1);
  await rpc(db, BOB, 'hide_in_discover', { p_item: 'post:' + a });
  assert.equal((await rpc(db, BOB, 'get_discover_posts', {})).items.length, 1);
  await rpc(db, BOB, 'hide_in_discover', { p_item: 'type:video' });
  assert.equal((await rpc(db, BOB, 'get_discover_posts', {})).items.length, 0);
  await rpc(db, BOB, 'hide_in_discover', { p_item: null });
  assert.equal((await rpc(db, BOB, 'get_discover_posts', {})).items.length, 2);
  await rpc(db, BOB, 'follow_company', { p_ref: 'acme-1', p_on: true });
  await refused(rpc(db, BOB, 'follow_company', { p_ref: '<b>', p_on: true }), 'NOT_FOUND');
  await rpc(db, BOB, 'save_my_interests', { p: { categories: ['scholarships'], fields: ['Finance'], job_types: [], location: 'Banjul' } });
  const m = await rpc(db, BOB, 'get_my_discover');
  assert.deepEqual([m.follows, m.interests.fields, m.interests.location], [['acme-1'], ['Finance'], 'Banjul']);
  await denied(rpc(db, null, 'mark_post', { p_id: a, p_mark: 'like', p_on: true }));
});

test('written posts are reviewed; an announcement needs a live company; the team publishes at once', async () => {
  const db = await makeDb();
  const post = (uid, p) => rpc(db, uid, 'submit_post', { p: { kind: 'career', title: 'Prepare for an interview', body: 'Read about the company.', category: 'career-advice', ...p } });
  assert.equal((await post(ANA)).status, 'pending');
  await refused(post(EMPLOYER, { kind: 'announcement' }), 'NO_COMPANY');
  await refused(post(ANA, { link: 'javascript:alert(1)' }), 'BAD_LINK');
  const c = await rpc(db, EMPLOYER, 'save_my_company', { p: { name: 'Fictional Ltd' } });
  await rpc(db, ADMIN, 'admin_review', { p_kind: 'company', p_id: c.id, p_approve: true, p_note: null });
  const n = await post(EMPLOYER, { kind: 'announcement', category: 'gambian-businesses' });
  await rpc(db, ADMIN, 'admin_review_post', { p_id: n.id, p_decision: 'approve' });
  assert.equal((await post(ADMIN)).status, 'approved');
  const f = await rpc(db, null, 'get_discover_posts', {});
  assert.deepEqual(f.items.map((x) => x.by || x.company.name), ['GamHub Jobs', 'Fictional Ltd']);
  await rpc(db, EMPLOYER, 'withdraw_my_post', { p_id: n.id });
  assert.equal((await rpc(db, null, 'get_discover_posts', {})).items.length, 1);
});

test('a reported post is found by administrators and can be taken down with the report', async () => {
  const db = await makeDb();
  const [a] = await share(db, ANA, 1, 1);
  await rpc(db, BOB, 'report_content', { p_type: 'post', p_target: a, p_reason: 'unavailable', p_detail: '' });
  await refused(rpc(db, BOB, 'report_content', { p_type: 'post', p_target: id(77), p_reason: 'scam' }), 'NOT_PUBLIC');
  assert.equal((await rpc(db, ADMIN, 'admin_discover_list', { p_status: 'reported' })).rows[0].reports[0].reason, 'unavailable');
  const r = await one(db, 'select id from public.reports');
  await rpc(db, ADMIN, 'admin_decide_report', { p_id: r, p_status: 'resolved', p_hide: true });
  assert.equal(await one(db, 'select status from public.discover_posts'), 'unavailable');
  assert.equal(await rpc(db, null, 'get_discover_post', { p_id: a }), null);
});

test('comments are off at first; when on they are limited, reported and hidden', async () => {
  const db = await makeDb();
  const [a] = await share(db, ANA, 1, 1);
  await refused(rpc(db, BOB, 'add_discover_comment', { p_post: a, p_body: 'Thanks' }), 'COMMENTS_OFF');
  await rpc(db, ADMIN, 'admin_set_setting', { p_key: 'discover_comments', p_value: true }).catch(async () => as(db, ADMIN, `select public.admin_set_setting('discover_comments', 'true'::jsonb)`));
  await rpc(db, BOB, 'add_discover_comment', { p_post: a, p_body: '<b>Thanks</b>' });
  await refused(rpc(db, BOB, 'add_discover_comment', { p_post: a, p_body: 'Write to me@example.com' }), 'NO_CONTACTS');
  await refused(rpc(db, BOB, 'add_discover_comment', { p_post: a, p_body: '<b>Thanks</b>' }), 'ALREADY_SAID');
  const [k] = await rpc(db, null, 'get_discover_comments', { p_post: a });
  assert.deepEqual([k.body, k.by, k.mine], ['<b>Thanks</b>', 'Community member', false]);
  await rpc(db, ANA, 'report_content', { p_type: 'comment', p_target: k.id, p_reason: 'offensive' });
  await rpc(db, ADMIN, 'admin_decide_report', { p_id: await one(db, 'select id from public.reports'), p_status: 'resolved', p_hide: true });
  assert.deepEqual(await rpc(db, null, 'get_discover_comments', { p_post: a }), []);
  assert.equal((await rpc(db, null, 'get_discover_post', { p_id: a })).comments, 0);
});

test('a sponsored post is labelled only during its campaign, and an order named for it must be paid', async () => {
  const db = await makeDb();
  const [a] = await share(db, ANA, 1, 1);
  const edit = (p) => rpc(db, ADMIN, 'admin_edit_post', { p_id: a, p });
  await refused(edit({ sponsor: 'Fictional Bank' }), 'BAD_DATES');
  const t = await rpc(db, BOB, 'save_my_talent_profile', { p: { ...talent, plan: 'premium30' } });
  await refused(edit({ sponsor: 'Fictional Bank', from: '2020-01-01', until: '2099-01-01', payment: t.order.id }), 'NOT_PAID');
  await edit({ sponsor: 'Fictional Bank', from: '2020-01-01', until: '2099-01-01' });
  assert.equal((await rpc(db, null, 'get_discover_post', { p_id: a })).sponsor, 'Fictional Bank');
  await edit({ sponsor: 'Fictional Bank', from: '2020-01-01', until: '2020-02-01' });
  assert.equal((await rpc(db, null, 'get_discover_post', { p_id: a })).sponsor, undefined);
});

test('analytics results are handed out once', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 10);
  const first = await rpc(db, ANA, 'claim_my_discover_analytics');
  assert.deepEqual(['video_approved', 'credit', 'level'].map((k) => first.filter((x) => x.kind === k).length), [10, 1, 1]);
  assert.deepEqual(await rpc(db, ANA, 'claim_my_discover_analytics'), []);
});

test('with the switches off nothing is shown, sent or rewarded', async () => {
  const db = await makeDb();
  await share(db, ANA, 1, 9);
  const flip = (k, v) => db.query('update public.app_settings set value = $2::jsonb where key = $1', [k, v]);
  await flip('contributor_rewards', 'false');
  await share(db, ANA, 10, 10);
  assert.deepEqual([(await me(db, ANA)).verified, (await me(db, ANA)).earned], [9, 0]);
  await flip('discover', 'false');
  assert.deepEqual(await rpc(db, null, 'get_discover_posts', {}), { items: [], off: true });
  await refused(send(db, ANA, 30), 'SUBMISSIONS_OFF');
});
