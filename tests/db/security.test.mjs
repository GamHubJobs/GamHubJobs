// Proves each audited attack works on the old permissions and fails on the new ones.
// Runs on an in-memory PostgreSQL. It never connects to Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const here = (p) => new URL(p, import.meta.url);
const sql = (name) => readFileSync(here(`../../database/supabase/${name}`), 'utf8');
const baseline = readFileSync(here('./baseline.sql'), 'utf8');

const USER = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const ADMIN = '00000000-0000-4000-8000-000000000003';

async function makeDb(...files) {
  const db = new PGlite();
  await db.exec(baseline);
  await db.exec(`insert into auth.users (id, email) values
    ('${USER}','user@example.test'), ('${OTHER}','other@example.test'), ('${ADMIN}','admin@example.test');
    update public.profiles set role = 'admin' where id = '${ADMIN}';
    alter table public.jobs disable trigger ghj_job_post_cooldown;
    insert into public.jobs (title, company, email, approved) values
      ('Live job','Example','a@example.test', true), ('Pending job','Example','b@example.test', false);
    alter table public.jobs enable trigger ghj_job_post_cooldown;`);
  for (const f of files) await db.exec(sql(f));
  return db;
}

/** Run one statement as a browser role. Changes are kept only if it succeeds. */
async function as(db, role, uid, query) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role } : { role })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(query);
  });
}
const value = async (db, q) => Object.values((await db.query(q)).rows[0])[0];
const denied = (p) => assert.rejects(p, /permission denied|row-level security/);

const promote = `update public.profiles set role = 'admin' where id = '${USER}'`;
const forge = `select public.add_paid_downloads('${USER}','bundle','t',0,'fake') as ok`;
const bump = `select public.increment_downloads('${OTHER}')`;
const selfApprove = `insert into public.jobs (title, company, email, approved, payment_verified)
  values ('Fake','Fake','f@example.test', true, true)`;

test('before: every audited attack works, so the tests are meaningful', async () => {
  const db = await makeDb();
  await as(db, 'authenticated', USER, promote);
  assert.equal(await value(db, `select role from public.profiles where id = '${USER}'`), 'admin');
  assert.equal((await as(db, 'anon', null, forge)).rows[0].ok, true);
  assert.equal(await value(db, `select paid_downloads_remaining from public.profiles where id = '${USER}'`), 2);
  await as(db, 'anon', null, bump);
  await as(db, 'authenticated', OTHER, selfApprove);
  assert.equal(await value(db, `select count(*)::int from public.jobs where title = 'Fake' and approved`), 1);
});

for (const [label, files] of [
  ['containment', ['01_containment.sql']],
  ['containment, hardening, and both repeated', ['01_containment.sql', '02_hardening.sql', '01_containment.sql', '02_hardening.sql']],
]) {
  test(`${label}: attacks are refused`, async () => {
    const db = await makeDb(...files);
    await denied(as(db, 'authenticated', USER, promote));
    await denied(as(db, 'authenticated', USER, `update public.profiles set paid_downloads_remaining = 99 where id = '${USER}'`));
    await denied(as(db, 'authenticated', USER, `delete from public.profiles where id = '${USER}'`));
    await denied(as(db, 'authenticated', USER, 'truncate public.profiles cascade'));
    for (const role of ['anon', 'authenticated']) {
      await denied(as(db, role, USER, forge));
      await denied(as(db, role, USER, bump));
    }
    await denied(as(db, 'authenticated', USER, selfApprove));
    await assert.rejects(as(db, 'authenticated', USER, 'select * from public.get_all_jobs_admin()'), /Access denied/);
    await assert.rejects(as(db, 'anon', null, 'select * from public.get_all_jobs_admin()'), /Access denied|permission denied/);
  });

  test(`${label}: existing features still work`, async () => {
    const db = await makeDb(...files);
    const id = '00000000-0000-4000-8000-000000000009';
    await db.transaction(async (tx) => {
      await tx.exec('set local role supabase_auth_admin');
      await tx.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1,'new@example.test','{"phone":"+2203000000"}')`, [id]);
    });
    const { rows } = await db.query('select role, phone, paid_downloads_remaining as paid from public.profiles where id = $1', [id]);
    assert.deepEqual(rows[0], { role: 'user', phone: '+2203000000', paid: 0 });

    for (const [role, uid] of [['anon', null], ['authenticated', USER]]) {
      const jobs = (await as(db, role, uid, 'select * from public.jobs limit 1000')).rows;
      assert.deepEqual(jobs.map((j) => j.title), ['Live job'], `${role} sees approved jobs only`);
    }
    assert.equal((await as(db, 'anon', null, 'select * from public.profiles')).rows.length, 0);
    assert.deepEqual((await as(db, 'authenticated', USER, 'select id from public.profiles')).rows, [{ id: USER }]);

    assert.equal((await as(db, 'authenticated', ADMIN, 'select * from public.get_all_jobs_admin()')).rows.length, 2);
    await as(db, 'authenticated', ADMIN, `update public.jobs set approved = true where title = 'Pending job'`);
    assert.equal(await value(db, `select count(*)::int from public.jobs where approved`), 2);
    await as(db, 'authenticated', USER, `update public.jobs set title = 'Hacked'`);
    assert.equal(await value(db, `select count(*)::int from public.jobs where title = 'Hacked'`), 0);
  });
}

test('policy alone blocks self-approval if INSERT is granted again later', async () => {
  const db = await makeDb('01_containment.sql', '02_hardening.sql');
  await db.exec('grant insert on public.jobs to authenticated');
  await denied(as(db, 'authenticated', USER, selfApprove));
  await denied(as(db, 'authenticated', USER, `insert into public.jobs (title, company, email, plan) values ('x','x','x', null)`));
  await as(db, 'authenticated', USER, `insert into public.jobs (title, company, email) values ('Honest','x','x')`);
});

test('a payment webhook keeps working until payments are retired', async () => {
  const db = await makeDb('01_containment.sql', '02_hardening.sql');
  assert.equal((await as(db, 'service_role', null, forge)).rows[0].ok, true);
  assert.equal(await value(db, `select paid_downloads_remaining from public.profiles where id = '${USER}'`), 2);
  assert.equal(await value(db, 'select count(*)::int from public.payments where verified'), 1);
  await db.exec(sql('05_retire_payments.sql'));
  await denied(as(db, 'service_role', null, forge));
  await denied(as(db, 'service_role', null, bump));
});

test('a surviving column grant is removed too', async () => {
  const db = await makeDb();
  await db.exec('grant update (role) on public.profiles to authenticated');
  await db.exec(sql('01_containment.sql'));
  await denied(as(db, 'authenticated', USER, promote));
});

test('hardening closes what the Supabase advisor reports, and triggers still run', async () => {
  const db = await makeDb('01_containment.sql', '02_hardening.sql');
  const { rows } = await db.query(`select p.proname as name, r.rolname as role from pg_proc p cross join (values ('anon'), ('authenticated')) r(rolname)
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and has_function_privilege(r.rolname, p.oid, 'execute')`);
  assert.deepEqual(rows, [{ name: 'get_all_jobs_admin', role: 'authenticated' }]); // it checks for an administrator itself
  assert.equal(await value(db, `select count(*)::int from pg_proc where proname in ('set_job_expiry', 'ghj_clean_phone') and proconfig is null`), 0);
  await as(db, 'authenticated', ADMIN, `update public.jobs set approved = true where title = 'Pending job'`);
  assert.ok(await value(db, `select expires_at from public.jobs where title = 'Pending job'`)); // the expiry trigger ran
});

test('what the live website does with the database today is not changed by containment', async () => {
  const before = await makeDb(); const after = await makeDb('01_containment.sql', '02_hardening.sql');
  const outcome = async (db, role, uid, q) => as(db, role, uid, q).then((r) => r.rows.length, () => 'refused');
  for (const [role, uid, q] of [
    ['anon', null, 'select * from public.jobs limit 1'], // the connection check on every page load
    ['anon', null, `insert into public.jobs (title, company, email) values ('x','x','x')`], // already refused today
    ['authenticated', USER, `select role from public.profiles where id = '${USER}'`],
    ['authenticated', USER, `insert into public.profiles (id, email, updated_at) values ('${USER}', 'x', now()) on conflict (id) do nothing`], // already refused: no such column
    ['authenticated', ADMIN, 'select * from public.get_all_jobs_admin()'],
  ]) assert.equal(await outcome(after, role, uid, q), await outcome(before, role, uid, q), q);
});

test('the review query counts what the old permissions let people fake', async () => {
  const db = await makeDb();
  const totals = async () => Object.fromEntries((await db.query(sql('04_review.sql'))).rows.map((r) => [r.item, r.total]));
  const before = await totals();
  await as(db, 'authenticated', USER, promote);
  await as(db, 'anon', null, forge);
  await as(db, 'authenticated', OTHER, selfApprove);
  await db.exec(sql('01_containment.sql')); // containment does not undo any of it
  await db.exec(`update public.profiles set email = 'else@example.test', role = 'boss', free_downloads_used = -5 where id = '${OTHER}';
    insert into public.payments (user_id, amount, verified, modempay_ref) values (null, 0, true, 'same'), (null, 5, false, 'same')`);
  const after = await totals();
  // Every check must react, except the two that nothing here should have changed.
  const changed = Object.keys(before).filter((item) => after[item] !== before[item]);
  assert.deepEqual(Object.keys(before).filter((item) => !changed.includes(item)), ['logins without a profile', 'jobs waiting for a decision']);
  const rows = (await db.query(sql('04_review.sql'))).rows;
  assert.equal(rows.length, 14);
  assert.equal(rows.find((r) => r.item === 'accounts holding credits with no verified payment').result, 'look into');
  assert.ok(!JSON.stringify(rows).includes('@'), 'numbers only');
});

test('verification query fails before and passes after; snapshot runs', async () => {
  const db = await makeDb();
  assert.ok((await db.query(sql('03_verify.sql'))).rows.some((r) => !r.ok));
  assert.ok((await db.query(sql('00_snapshot.sql'))).rows.length > 10);
  await db.exec(sql('01_containment.sql'));
  assert.deepEqual((await db.query(sql('03_verify.sql'))).rows.filter((r) => !r.ok), []);
  await db.exec(sql('02_hardening.sql'));
  assert.deepEqual((await db.query(sql('03_verify.sql'))).rows.filter((r) => !r.ok), []);
});
