// Limits against spam, floods and filled-up storage (database/supabase/21_abuse_limits.sql), on the real platform migrations in
// memory. Every limit is tried the way an attacker would: direct database requests, without the website. Never connects to Supabase.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const MIGRATIONS = ['01_containment', '02_hardening', '05_retire_payments', '07_platform', '08_platform_functions', '09_storage', '10_direct_submissions',
  '12_premium_media', '13_analytics', '14_no_free_renewal', '15_pay_before_submission', '16_discover', '17_paged_lists', '18_admin_second_step', '19_paid_days_and_changes', '20_talent_video', '21_abuse_limits'].map((f) => file(`../../database/supabase/${f}.sql`));
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SEEKER = id(1), BOSS = id(2), ADMIN = id(3), many = (n) => id(100 + n);
const PDF = 'application/pdf';

const built = {};
const copies = [];
after(async () => { for (const db of [...copies, ...(await Promise.all(Object.values(built)))]) if (!db.closed) await db.close(); });
/** limits = false: the rules as they were before this file, to show what was possible. */
async function buildDb(limits) {
  const db = new PGlite();
  await db.exec(file('./baseline.sql')); await db.exec(file('./supabase-extras.sql'));
  for (const m of limits ? MIGRATIONS : MIGRATIONS.slice(0, -1)) await db.exec(m);
  await db.exec(`insert into auth.users (id, email) values ('${SEEKER}', 'seeker@example.test'), ('${BOSS}', 'boss@example.test'), ('${ADMIN}', 'admin@example.test');
    update public.profiles set role = 'admin' where id = '${ADMIN}';
    update public.app_settings set value = 'true' where key in ('online_payments', 'email_notices');
    set session_replication_role = replica;
    insert into public.jobs (title, company, email, application_mode, owner_id, approved, slug) select 'Job ' || n, 'Example Ltd', 'boss@example.test', 'platform', '${BOSS}', true, 'job-' || n from generate_series(1, 60) n;
    set session_replication_role = origin;
    insert into storage.objects (bucket_id, name, metadata) values ('private-documents', '${SEEKER}/cv.pdf', '{"mimetype":"application/pdf","size":1000}');
    insert into public.documents (owner_id, path, file_name, mime_type, size_bytes) values ('${SEEKER}', '${SEEKER}/cv.pdf', 'cv.pdf', 'application/pdf', 1000);
    delete from public.notifications; delete from public.audit_log;`);
  return db;
}
async function makeDb(limits = true) { const c = await (await (built[limits] ??= buildDb(limits))).clone(); copies.push(c); return c; }
function as(db, uid, q, params = [], { role = uid ? 'authenticated' : 'anon', ip, aal = 'aal1' } = {}) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)`,
      [JSON.stringify(uid ? { sub: uid, role, aal } : { role }), ip ? JSON.stringify(typeof ip === 'string' ? { 'cf-connecting-ip': ip } : ip) : '']);
    await tx.exec(`set local role ${role}`);
    return tx.query(q, params);
  });
}
async function rpc(db, uid, fn, args = {}, how) {
  const k = Object.keys(args), json = (x) => typeof args[x] === 'object' && args[x] !== null;
  return (await as(db, uid, `select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}${json(x) ? '::jsonb' : ''}`).join(', ')}) r`, k.map((x) => (json(x) ? JSON.stringify(args[x]) : args[x])), how)).rows[0].r;
}
const service = (db, fn, args) => rpc(db, null, fn, args, { role: 'service_role' });
const one = async (db, q, p) => Object.values((await db.query(q, p)).rows[0])[0];
/** Repeats until refused. Says how many went through, and the refusal. */
async function flood(times, fn) {
  for (let i = 0; i < times; i++) { try { await fn(i); } catch (e) { return { ok: i, e }; } }
  return { ok: times };
}
const limited = (r, ok) => { assert.equal(r.e?.hint, 'TOO_MANY', r.e?.message); assert.equal(r.ok, ok); };
const later = (db, by = '25 hours') => db.exec(`update ghj_private.action_counts set started_at = started_at - interval '${by}'`);
const jobs = async (db) => (await db.query('select id from public.jobs order by slug')).rows.map((r) => r.id);
const cv = (db, who = SEEKER) => one(db, 'select id from public.documents where owner_id = $1 limit 1', [who]);
const upload = (db, n, { who = SEEKER, size = 1000, bucket = 'private-documents' } = {}) => as(db, who, `insert into storage.objects (bucket_id, name, metadata) values ($1, $2, $3)`,
  [bucket, `${who}/f${n}.pdf`, JSON.stringify({ mimetype: PDF, size })]);

test('a refusal is HTTP 429 with the time to wait, in the form PostgREST reads, and says so in plain words', async () => {
  const db = await makeDb(), ids = await jobs(db), doc = await cv(db);
  const { e } = await flood(60, (i) => rpc(db, SEEKER, 'apply_to_job', { p_job: ids[i], p_document: doc }));
  assert.equal(e.code, 'PGRST');
  const body = JSON.parse(e.message), how = JSON.parse(e.detail);
  assert.deepEqual([body.code, body.hint, how.status], ['P0001', 'TOO_MANY', 429]);   // the page reads code and hint
  assert.match(body.message, /^You have applied for jobs many times in a short while\. Please try again in about 24 hours\.$/);
  assert.ok(Number(how.headers['Retry-After']) > 86000 && Number(how.headers['Retry-After']) <= 86400);
  // The limits that were there before answer the same way.
  await assert.rejects(db.query(`select ghj_private.fail('TOO_MANY', 'Slowly.')`), (x) => x.code === 'PGRST' && JSON.parse(x.detail).status === 429);
  await assert.rejects(db.query(`select ghj_private.fail('NOT_FOUND', 'Gone.')`), (x) => x.code === 'P0001' && x.message === 'Gone.' && x.hint === 'NOT_FOUND');
});

test('applications: 40 a day, and applying, withdrawing and applying again counts too', async () => {
  const before = await makeDb(false), db = await makeDb();
  const loop = async (d) => { const [job] = await jobs(d), doc = await cv(d); return flood(50, async () => {
    const a = await rpc(d, SEEKER, 'apply_to_job', { p_job: job, p_document: doc }); await rpc(d, SEEKER, 'withdraw_my_application', { p_id: a.id }); }); };
  assert.equal((await loop(before)).ok, 50, 'before: no end, and an email to the employer each time');
  limited(await loop(db), 40);
  await later(db);
  assert.equal((await loop(db)).ok, 40, 'the next day it works again');
});

test('a refused request changes nothing and does not lengthen the wait; other people are not touched', async () => {
  const db = await makeDb(), ids = await jobs(db), doc = await cv(db);
  limited(await flood(60, (i) => rpc(db, SEEKER, 'apply_to_job', { p_job: ids[i], p_document: doc })), 40);
  limited(await flood(5, () => rpc(db, SEEKER, 'apply_to_job', { p_job: ids[50], p_document: doc })), 0);
  assert.equal(await one(db, 'select count(*)::int from public.applications'), 40);
  assert.equal(await one(db, `select used from ghj_private.action_counts where action = 'apply'`), 40);
  await db.exec(`insert into auth.users (id, email) values ('${many(1)}', 'other@example.test');
    insert into public.documents (owner_id, path, file_name, mime_type, size_bytes) values ('${many(1)}', '${many(1)}/cv.pdf', 'cv.pdf', '${PDF}', 1000)`);
  await rpc(db, many(1), 'apply_to_job', { p_job: ids[50], p_document: await cv(db, many(1)) });
  // The administrators see it, once.
  const log = (await db.query(`select actor_id, target_id from public.audit_log where action = 'limit.reached'`)).rows;
  assert.deepEqual(log, [{ actor_id: SEEKER, target_id: 'apply' }]);
});

test('an employer cannot flood one candidate with messages, and can still work through many applications', async () => {
  const run = async (d) => { const [job] = await jobs(d); const a = await rpc(d, SEEKER, 'apply_to_job', { p_job: job, p_document: await cv(d) });
    return flood(30, (i) => rpc(d, BOSS, 'set_application_status', { p_id: a.id, p_status: i % 2 ? 'reviewing' : 'shortlisted', p_message: 'Buy now' })); };
  assert.equal((await run(await makeDb(false))).ok, 30);
  const db = await makeDb(); limited(await run(db), 12);
  const ids = await jobs(db), doc = await cv(db);
  for (const j of ids.slice(1, 30)) {
    const a = await rpc(db, SEEKER, 'apply_to_job', { p_job: j, p_document: doc });
    await rpc(db, BOSS, 'set_application_status', { p_id: a.id, p_status: 'reviewing' }); await rpc(db, BOSS, 'set_application_status', { p_id: a.id, p_status: 'rejected' });
  }
});

test('saving a live company or talent profile again and again stops at 40 a day; one save counts once', async () => {
  const save = (d, n) => rpc(d, BOSS, 'save_my_company', { p: { name: 'Example Ltd', description: 'We build. ' + n } });
  const start = async (d) => { await save(d, 0); await d.exec(`update public.companies set status = 'approved'`); };
  const before = await makeDb(false); await start(before);
  assert.equal((await flood(60, (i) => save(before, i))).ok, 60, 'before: 60 notices to the administrator');
  const db = await makeDb(); await start(db);
  limited(await flood(60, (i) => save(db, i)), 40);
  const t = (n) => rpc(db, SEEKER, 'save_my_talent_profile', { p: { full_name: 'Awa Example', headline: 'Nurse ' + n } });
  await t(0);
  limited(await flood(60, t), 40);
});

test('orders: making and cancelling stops at 20 a day; payment pages at 15 an hour; checks at 60 an hour', async () => {
  const run = (d) => flood(40, async () => { const o = await rpc(d, BOSS, 'create_payment_order', { p_type: 'job', p_plan: 'premium30', p_target: null }); await rpc(d, BOSS, 'cancel_my_payment', { p_id: o.id }); });
  assert.equal((await run(await makeDb(false))).ok, 40);
  const db = await makeDb(); limited(await run(db), 20);
  await later(db);
  const o = await rpc(db, BOSS, 'create_payment_order', { p_type: 'job', p_plan: 'premium30', p_target: null });
  limited(await flood(40, async () => { await service(db, 'payment_checkout_begin', { p_id: o.id, p_user: BOSS }); await service(db, 'payment_checkout_end', { p_id: o.id }); }), 15);
  limited(await flood(80, async () => assert.equal(await service(db, 'payment_owner', { p_id: o.id }), BOSS)), 60);
  await later(db, '61 minutes');
  await service(db, 'payment_checkout_begin', { p_id: o.id, p_user: BOSS });
  // A payment that arrives is never refused: the confirmation does not pass through any of these.
  assert.equal(await service(db, 'payment_confirm_online', { p_id: o.id, p_reference: 'ref-1', p_amount: Number(o.amount), p_currency: o.currency }), 'paid');
  assert.equal(await service(db, 'payment_owner', { p_id: id(999) }), null);
  limited(await flood(80, () => service(db, 'link_check_begin', { p_user: BOSS })), 60);
});

test('private files: no more than 35 an hour, 40 in all and 60 MB in all', async () => {
  const before = await makeDb(false);
  assert.equal((await flood(70, (i) => upload(before, i, { size: 5242880 }))).ok, 70, 'before: 350 MB of the 1 GB store from one account');
  const full = (r, ok) => { assert.match(r.e?.message ?? '', /row-level security/); assert.equal(r.ok, ok); };
  const db = await makeDb();
  full(await flood(70, (i) => upload(db, i)), 34);   // one was there already
  await db.exec(`update storage.objects set created_at = now() - interval '2 hours'`);
  full(await flood(70, (i) => upload(db, 100 + i)), 5);
  await db.exec(`update storage.objects set created_at = now() - interval '2 hours'`);
  full(await flood(5, (i) => upload(db, 200 + i)), 0);
  await upload(db, 1, { who: BOSS });   // somebody else is not touched
  const big = await makeDb();
  full(await flood(70, (i) => upload(big, i, { size: 5242880 })), 12);
  await as(big, SEEKER, `delete from storage.objects where name = $1`, [`${SEEKER}/f1.pdf`]);
  await as(big, SEEKER, `delete from storage.objects where name = $1`, [`${SEEKER}/f2.pdf`]);
  await upload(big, 300, { size: 5242880 });   // deleting makes room
  await assert.rejects(upload(big, 301, { who: BOSS, size: 10 }).then(() => as(big, BOSS, `insert into storage.objects (bucket_id, name) values ('private-documents', '${SEEKER}/x.pdf')`)), /row-level security/);
});

test('emails: 20 notices a day to one person, 40 to an administrator, 200 in all; payment notices first and always', async () => {
  const db = await makeDb();
  await db.exec(`select ghj_private.notify('${SEEKER}', 'application', 'n') from generate_series(1, 30)`);
  await db.exec(`select ghj_private.notify_admins('review', 'n') from generate_series(1, 60)`);
  const count = (who, status) => one(db, 'select count(*)::int from public.notifications where user_id = $1 and email_status = $2', [who, status]);
  assert.deepEqual([await count(SEEKER, 'pending'), await count(SEEKER, 'skipped'), await count(ADMIN, 'pending'), await count(ADMIN, 'skipped')], [20, 10, 40, 20]);
  assert.equal((await rpc(db, SEEKER, 'get_my_notifications', { p_limit: 100 })).length, 30, 'every notice is in the dashboard');
  await db.exec(`select ghj_private.notify('${SEEKER}', 'payment', 'paid')`);
  const due = async () => (await as(db, null, 'select * from public.emails_to_send(50)', [], { role: 'service_role' })).rows;
  const list = await due();
  assert.equal(list[0].title, 'paid'); assert.equal(list.length, 50);
  await db.exec(`insert into public.notifications (user_id, kind, title, email_status, emailed_at) select '${BOSS}', 'payment', 's', 'sent', now() from generate_series(1, 195)`);
  assert.equal((await due()).length, 5);
  await db.exec(`insert into public.notifications (user_id, kind, title, email_status, emailed_at) select '${BOSS}', 'payment', 's', 'sent', now() from generate_series(1, 5)`);
  assert.equal((await due()).length, 0);
  await db.exec(`update public.notifications set emailed_at = now() - interval '25 hours' where email_status = 'sent'`);
  assert.equal((await due()).length, 50, 'the rest goes the next day');
});

test('many accounts on one network: a limit per network that a made-up header does not get around', async () => {
  const db = await makeDb();
  await db.exec(`insert into auth.users (id, email) select ('00000000-0000-4000-8000-' || lpad((100 + n)::text, 12, '0'))::uuid, 'u' || n || '@example.test' from generate_series(1, 90) n;
    insert into public.talent_profiles (owner_id, slug, full_name, status) select id, 't-' || left(email, 3), 'Person ' || email, 'approved' from auth.users where email like 'u%'`);
  const slugs = (await db.query(`select slug, owner_id from public.talent_profiles`)).rows;
  const write = (n, how) => rpc(db, many(1 + (n % 80)), 'contact_talent', { p_slug: slugs.find((s) => s.owner_id === many(81 + (n % 9))).slug, p_message: 'Good day, please look at our offer.' }, how);
  limited(await flood(80, (n) => write(n, { ip: '203.0.113.9' })), 60);
  const faked = (n) => write(70, { ip: { 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': `10.0.0.${n}`, 'x-real-ip': '1.2.3.4' } });
  limited(await flood(3, faked), 0);
  await write(70, { ip: '198.51.100.4' });                                     // another network
  await write(71, {});                                                         // no address known: only the limit per person
  await write(72, { ip: '2001:db8:1:2::1' }); await write(73, { ip: '2001:db8:1:2:ffff::9' });   // one home, one network
  assert.equal(await one(db, `select count(*)::int from ghj_private.action_counts where who like 'net:%'`), 3);
  assert.equal(await one(db, `select count(*)::int from ghj_private.action_counts where who ~ '(203|198|2001)[.:]'`), 0, 'no address is stored');
  await write(74, { ip: 'not an address' });
});

test('administrators are not limited after their code; nobody can read, reset or call the counters', async () => {
  const db = await makeDb(), ids = await jobs(db);
  await db.exec(`update public.app_settings set value = 'true' where key = 'admin_mfa_required'; update public.jobs set owner_id = '${ADMIN}'`);
  const edit = (i, aal) => as(db, ADMIN, `select public.close_my_job($1)`, [ids[i % 60]], { aal });
  assert.equal((await flood(61, (i) => edit(i, 'aal2'))).e?.hint === 'TOO_MANY', false);
  assert.equal(await one(db, 'select count(*)::int from ghj_private.action_counts'), 0);
  for (const q of ['select * from ghj_private.action_counts', 'delete from ghj_private.action_counts', 'select * from ghj_private.network_code', 'select ghj_private.network()',
    `select ghj_private.use_limit('x', 'y', 1, '1 day', '')`, `select public.link_check_begin('${SEEKER}')`, `select public.payment_owner('${SEEKER}')`]) {
    await assert.rejects(as(db, SEEKER, q), /permission denied/, q); await assert.rejects(as(db, null, q), /permission denied/, q);
  }
});

test('a talent profile cannot carry a link that runs code; ordinary links and words are fine', async () => {
  const save = (d, details) => rpc(d, SEEKER, 'save_my_talent_profile', { p: { full_name: 'Awa Example', details } });
  await save(await makeDb(false), { link: 'javascript:alert(1)' });   // before: stored (the page cleaned it when showing)
  const db = await makeDb();
  for (const details of [{ link: 'javascript:alert(1)' }, { cv_link: ' JaVaScript:alert(1)' }, { portfolio: [{ liveUrl: '\n\tdata:text/html,x' }] }, { portfolio: [{ githubUrl: '\u0001vbscript:x' }] }]) {
    await assert.rejects(save(db, details), (e) => e.hint === 'BAD_LINK', JSON.stringify(details));
  }
  await save(db, { link: 'https://example.test/me', cv_link: '', summary: 'JavaScript: 5 years. Data: reports.', portfolio: [{ liveUrl: 'example.test', title: 'javascript: a course' }] });
  await db.exec(`update public.talent_profiles set status = 'approved'`);
  await assert.rejects(save(db, { link: 'javascript:alert(1)' }), (e) => e.hint === 'BAD_LINK');   // as a waiting change, too
});

test('the file can run again, alone and with the files before it, and old counters are cleared', async () => {
  const db = await makeDb(), ids = await jobs(db), doc = await cv(db);
  await rpc(db, SEEKER, 'apply_to_job', { p_job: ids[0], p_document: doc });
  const code = await one(db, 'select code from ghj_private.network_code');
  await db.exec(MIGRATIONS.at(-1));
  for (const m of MIGRATIONS.slice(3)) await db.exec(m);   // what live-apply.ps1 does
  assert.equal(await one(db, 'select code from ghj_private.network_code'), code);
  limited(await flood(60, (i) => rpc(db, SEEKER, 'apply_to_job', { p_job: ids[i + 1], p_document: doc })), 39);
  await later(db);
  await as(db, null, 'select * from public.emails_to_send(50)', [], { role: 'service_role' });
  assert.equal(await one(db, 'select count(*)::int from ghj_private.action_counts'), 0);
});
