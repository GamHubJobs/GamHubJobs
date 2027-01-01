// One page at a time (database/supabase/17_paged_lists.sql), on the real platform migrations in memory. Never connects to Supabase.
// The rule under test: page by page, a visitor finds exactly the listings the whole list would have given, and nothing private.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const MIGRATIONS = ['01_containment', '02_hardening', '05_retire_payments', '07_platform', '08_platform_functions', '09_storage', '10_direct_submissions',
  '12_premium_media', '13_analytics', '14_no_free_renewal', '15_pay_before_submission', '16_discover', '17_paged_lists', '18_admin_second_step', '19_paid_days_and_changes', '20_talent_video', '21_abuse_limits'].map((f) => file(`../../database/supabase/${f}.sql`));
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let db;
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

async function ask(fn, p = {}, user = null) {
  return db.transaction(async (tx) => {
    const role = user ? 'authenticated' : 'anon';
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(user ? { sub: user, role, aal: 'aal1' } : { role })]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query(`select public.${fn}($1::jsonb) r`, [JSON.stringify(p)])).rows[0].r;
  });
}
/** Every page, one after the other. */
async function all(fn, p, limit = 7) {
  const out = [];
  for (let offset = 0; ; offset += limit) {
    const r = await ask(fn, { ...p, limit, offset });
    assert.ok(r.rows.length <= limit);
    out.push(...r.rows);
    if (out.length >= r.total || !r.rows.length) { assert.equal(out.length, r.total, 'the total is the number of listings'); return out; }
  }
}

before(async () => {
  db = new PGlite();
  await db.exec(file('./baseline.sql')); await db.exec(file('./supabase-extras.sql'));
  for (const m of MIGRATIONS) await db.exec(m);
  await db.exec(MIGRATIONS.at(-5));   // safe to run again
  await db.exec(`insert into auth.users (id, email) select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'p' || n || '@example.test' from generate_series(1, 45) n;
    alter table public.jobs disable trigger user;
    insert into public.companies (id, owner_id, slug, name, industry, location, plan, status, approved_at, expires_at)
      select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'co-' || n, 'Company ' || lpad(n::text, 2, '0'),
        (array['Finance', 'Education', 'IT & Tech'])[1 + n % 3], (array['Banjul, Gambia', 'Bakau, Gambia'])[1 + n % 2], (array['free', 'free', 'premium30', 'premium60'])[1 + n % 4],
        case when n = 40 then 'pending' else 'approved' end, now() - n * interval '1 hour', case when n = 39 then now() - interval '1 day' end from generate_series(1, 40) n;
    insert into public.jobs (slug, title, company, email, location, type, description, requirements, plan, approved, submitted_at, deadline, category, industry, company_id, closed_at, expires_at)
      select 'job-' || n, (array['Accountant', 'Nurse', 'Audit Officer', 'IT Officer', 'Teacher'])[1 + n % 5] || ' ' || n, 'Company ' || lpad((1 + n % 9)::text, 2, '0'), 'jobs@example.test',
        (array['Banjul, The Gambia', 'Kololi, Gambia', 'Remote'])[1 + n % 3], (array['Full Time', 'Part Time', 'Internship'])[1 + n % 3], 'Work number ' || n || case when n % 7 = 0 then ' with QuickBooks' else '' end, 'Care',
        (array['free', 'free', 'premium30', 'premium60'])[1 + n % 4], n <> 130, now() - n * interval '1 hour',
        case when n % 6 = 0 then null when n = 121 then '${day(-1)}' else to_char(now() at time zone 'utc' + (n % 20) * interval '1 day', 'YYYY-MM-DD') end,
        case when n % 5 = 1 then 'Healthcare' when n % 5 = 0 then '' else 'Office' end, case when n % 5 = 0 then 'Finance' else 'Other' end,
        ('00000000-0000-4000-9000-' || lpad((1 + n % 9)::text, 12, '0'))::uuid, case when n = 122 then now() end, case when n = 123 then now() - interval '1 hour' end from generate_series(1, 130) n;
    insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, skills, bio, details, plan, status, visibility, approved_at, email, phone)
      select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'tp-' || n, 'Person ' || n, (array['Designer', 'Driver'])[1 + n % 2], (array['Design', 'Transport'])[1 + n % 2], 'Banjul',
        array['Skill ' || n, 'Excel'], 'About', jsonb_build_object('availability', (array['Immediately', '1 Month'])[1 + n % 2]), (array['free', 'premium30', 'premium60'])[1 + n % 3],
        case when n = 44 then 'pending' else 'approved' end, case when n = 43 then 'hidden' else 'public' end, now() - n * interval '1 hour', 'secret@example.test', '+2200000000' from generate_series(1, 45) n;
    alter table public.jobs enable trigger user;`);
});
after(() => db.close());

const nums = (rows) => rows.map((r) => Number(r.slug.split('-')[1]));
const OPEN = Array.from({ length: 130 }, (_, i) => i + 1).filter((n) => ![121, 122, 123, 130].includes(n));

test('page after page gives every open job once, and no closed, expired, ended or unapproved one', async () => {
  for (const sort of ['featured', 'latest', 'closing', 'title']) {
    const got = nums(await all('browse_jobs', { sort }));
    assert.equal(new Set(got).size, got.length, sort + ': nothing twice');
    assert.deepEqual([...got].sort((a, b) => a - b), OPEN, sort);
  }
});

test('the order is Premium, Standard, then the rest, newest first; and the other orders', async () => {
  const rank = { premium60: 2, premium30: 1, free: 0 };
  const f = await all('browse_jobs', {});
  for (let i = 1; i < f.length; i++) {
    const a = f[i - 1], b = f[i];
    assert.ok(rank[a.plan] > rank[b.plan] || (rank[a.plan] === rank[b.plan] && a.submitted_at >= b.submitted_at));
  }
  assert.deepEqual(nums(await all('browse_jobs', { sort: 'latest' })), OPEN);
  const c = (await all('browse_jobs', { sort: 'closing' })).map((j) => j.deadline);
  assert.deepEqual(c, [...c].sort((a, b) => (a || '9').localeCompare(b || '9')), 'closing soonest first, no deadline last');
});

test('searches look through the whole list, in every field, whatever the letter size', async () => {
  assert.deepEqual(nums(await all('browse_jobs', { q: 'QUICKBOOKS', sort: 'latest' })), OPEN.filter((n) => n % 7 === 0));
  assert.deepEqual(nums(await all('browse_jobs', { q: 'nurse quickbooks', sort: 'latest' })), OPEN.filter((n) => n % 7 === 0 && n % 5 === 1), 'every word');
  assert.equal((await ask('browse_jobs', { q: '100%_\\' })).total, 0, 'signs are plain text');
  assert.deepEqual(nums(await all('browse_jobs', { week: true, sort: 'latest' })), OPEN.filter((n) => n % 6 && n % 20 <= 7));
  assert.deepEqual(nums(await all('browse_jobs', { company: uid(1).replace('8000', '9000'), sort: 'latest' })), OPEN.filter((n) => n % 9 === 0));
  assert.deepEqual(nums(await all('browse_jobs', { starts: ['it '], sort: 'latest' })), OPEN.filter((n) => n % 5 === 3), 'IT Officer, not Audit Officer');
});

test('numbers beside the filters: each group leaves its own choice out', async () => {
  const r = await ask('browse_jobs', { cat: ['Healthcare'], type: ['Full-Time'], facets: true });
  const cat = (n) => (n % 5 === 1 ? 'Healthcare' : n % 5 === 0 ? 'Finance' : 'Office'), full = (n) => n % 3 === 0;
  assert.equal(r.total, OPEN.filter((n) => cat(n) === 'Healthcare' && full(n)).length);
  for (const c of ['Healthcare', 'Finance', 'Office']) assert.equal(r.facets.cat[c], OPEN.filter((n) => cat(n) === c && full(n)).length, c);
  assert.equal(r.facets.type['Internship'], OPEN.filter((n) => cat(n) === 'Healthcare' && n % 3 === 2).length);
  assert.deepEqual(Object.keys((await ask('browse_jobs', { facets: true })).facets.loc).sort(), ['Banjul', 'Kololi', 'Remote'], 'the country is left out');
});

test('best matches first, and the number of jobs for each career path', async () => {
  const r = await all('browse_jobs', { any: ['quickbooks', 'nurse'], sort: 'match' });
  assert.ok(r.slice(0, 3).every((j) => /Nurse/.test(j.title) && /QuickBooks/.test(j.description)));
  assert.equal(r.length, OPEN.filter((n) => n % 7 === 0 || n % 5 === 1).length);
  const c = await ask('count_jobs', { it: ['it '], care: ['nurs', 'teach'], none: ['pilot'] });
  assert.deepEqual([c.it, c.care, c.none, c._intern, c._remote], [OPEN.filter((n) => n % 5 === 3).length, OPEN.filter((n) => [1, 4].includes(n % 5)).length, 0, OPEN.filter((n) => n % 3 === 2).length, OPEN.filter((n) => n % 3 === 2).length]);
});

test('companies: every approved one once, with its number of open jobs; filters', async () => {
  const live = Array.from({ length: 38 }, (_, i) => i + 1);
  const c = await all('browse_companies', {});
  assert.deepEqual(nums(c).sort((a, b) => a - b), live);
  for (const x of c.filter((k) => Number(k.slug.slice(3)) < 11)) assert.equal(x.jobs, OPEN.filter((n) => 'co-' + (1 + n % 9) === x.slug).length, x.slug);
  assert.equal((await ask('browse_companies', { open: true })).total, 9);
  assert.deepEqual(nums(await all('browse_companies', { industry: 'Finance', location: 'Banjul, Gambia', sort: 'latest' })), live.filter((n) => n % 3 === 0 && n % 2 === 0));
  assert.equal((await ask('browse_companies', { q: 'company 07' })).total, 1);
});

test('talent: approved and public only, and never an email or a phone number', async () => {
  const t = await all('browse_talent', {});
  assert.equal(t.length, 43);
  assert.ok(!/secret@example|2200000000/.test(JSON.stringify(t)));
  assert.equal((await ask('browse_talent', { q: 'skill 4' })).total, 1 + 4, 'Skill 4, 40, 41, 42 and 45');
  assert.deepEqual(nums(await all('browse_talent', { cat: 'Transport', avail: '1 Month', sort: 'latest' })).length, 22);
});

test('single listings by address: a closed job still opens, an unapproved one does not', async () => {
  assert.deepEqual(nums((await ask('browse_jobs', { slugs: ['job-5', 'job-122', 'job-130', 'nothing'] })).rows).sort((a, b) => a - b), [5, 122]);
  assert.deepEqual(nums((await ask('browse_companies', { slugs: ['co-1', 'co-39', 'co-40'] })).rows), [1]);
  assert.deepEqual(nums((await ask('browse_talent', { slugs: ['tp-1', 'tp-43', 'tp-44'] })).rows), [1]);
  assert.equal((await ask('browse_jobs', { slugs: [] })).rows.length, 0);
});

test('private columns stay private, a page is never larger than 50, and odd questions do no harm', async () => {
  const cols = Object.keys((await ask('browse_jobs', {})).rows[0]);
  for (const c of ['owner_id', 'review_note', 'pending_change', 'credit_id', 'payment_verified']) assert.ok(!cols.includes(c), c);
  assert.equal((await ask('browse_jobs', { limit: 999999 })).rows.length, 50);
  for (const p of [{ limit: 'x', offset: '-5' }, { cat: 'text', slugs: 'x' }, { company: "'; drop table jobs" }, { q: 7 }, [], null, 'x']) await ask('browse_jobs', p);
  assert.equal((await ask('browse_jobs', {}, uid(3))).total, OPEN.length, 'the same for a signed-in person');
  assert.deepEqual(await ask('count_jobs', 'x'), { _intern: 42, _remote: 42 });
});
