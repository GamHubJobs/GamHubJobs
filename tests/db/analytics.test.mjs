// claim_my_analytics(): each confirmed result once, to its owner only. admin_research(): totals, never a small group.
// Real migrations on an in-memory PostgreSQL. It never connects to Supabase.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBackend, PEOPLE } from '../e2e/platform-backend.mjs';

const open = [];
const backend = async () => { const b = await makeBackend(); open.push(b); return b; };
after(async () => { for (const b of open) await b.db.close(); });
const one = async (p) => Object.values((await p).rows[0])[0];
const claim = (b, who) => one(b.as(who.id, 'select public.claim_my_analytics()'));
const E = PEOPLE.employer, A = PEOPLE.admin, S = PEOPLE.seeker;

test('a payment is handed out once, only after it is confirmed, and only to its payer', async () => {
  const b = await backend();
  const order = await one(b.as(E.id, `select public.create_payment_order('job', 'premium30', null)`));
  assert.deepEqual(await claim(b, E), [], 'an unpaid order is not revenue');
  await b.as(A.id, `select public.admin_confirm_payment($1, 'WAVE-1')`, [order.id]);
  assert.deepEqual(await claim(b, S), [], 'someone else sees nothing');
  const [p, ...rest] = await claim(b, E);
  assert.equal(rest.length, 0);
  assert.deepEqual([p.kind, p.code, p.amount, p.currency, p.plan, p.job_posts], ['purchase', order.code, 2500, 'GMD', 'premium30', 5]);
  assert.deepEqual(await claim(b, E), [], 'a refresh or another device gets nothing more');
  await b.as(A.id, `select public.admin_record_refund($1, 1000, '', false)`, [order.id]);
  await b.as(A.id, `select public.admin_record_refund($1, 500, '', false)`, [order.id]).catch(() => {});
  const refunds = await claim(b, E);
  const total = await one(b.db.query('select refunded_amount from public.payments where id = $1', [order.id]));
  assert.ok(refunds.length && refunds.every((r) => r.kind === 'refund' && r.code === order.code));
  assert.equal(refunds.reduce((n, r) => n + r.amount, 0), total);
  assert.deepEqual(await claim(b, E), []);
  assert.ok(!/@|user_id|owner|email/.test(JSON.stringify([p, refunds])), 'no personal details');
});

test('a listing counts as published when it is approved, once', async () => {
  const b = await backend();
  const co = await one(b.as(E.id, `select public.save_my_company($1)`, [JSON.stringify({ name: 'Example Ltd', industry: 'Finance', location: 'Banjul', email: 'hr@example.test', description: 'We keep the books of other companies in order, every month of the year.' })]));
  assert.deepEqual(await claim(b, E), []);
  await b.as(A.id, `select public.admin_review('company', $1, true, null, null)`, [co.id]);
  assert.deepEqual((await claim(b, E)).map((x) => [x.kind, x.category]), [['company', 'Finance']]);
  assert.deepEqual(await claim(b, E), []);
});

test('nobody reads the list of reports directly, and visitors cannot call either function', async () => {
  const b = await backend();
  await assert.rejects(b.as(E.id, 'select * from public.analytics_reports'), /permission denied/);
  await assert.rejects(b.as(null, 'select public.claim_my_analytics()'), /permission denied/);
  await assert.rejects(b.as(null, 'select public.admin_research()'), /permission denied/);
  await assert.rejects(b.as(E.id, 'select public.admin_research()'), (e) => e.hint === 'ADMIN_ONLY');
});

test('the research report hides every group under 10 people, even when a smaller minimum is asked for', async () => {
  const b = await backend();
  await b.db.exec(`insert into auth.users (id, email) select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, 'p' || n || '@example.test' from generate_series(1, 27) n;
    insert into public.talent_profiles (owner_id, slug, full_name, headline, category, location, experience_years, skills, bio, email, status, details)
      select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, 'p-' || n, 'Person ' || n, 'Worker', case when n <= 12 then 'Finance' when n <= 24 then 'Health' else 'Diving' end,
        case when n <= 24 then 'Banjul, Gambia' else 'Janjanbureh' end, 4, case when n <= 11 then array['Excel', 'excel'] else array['Welding ' || n] end, repeat('About me. ', 12), 'p' || n || '@example.test', 'approved',
        case when n <= 14 then '{"education":[{"degree":"BSc Accounting","type":"degree"}]}' else '{}' end::jsonb from generate_series(1, 27) n;`);
  const r = await one(b.as(A.id, 'select public.admin_research(null, null, 1)'));
  const flat = JSON.stringify(r);
  assert.equal(r.minimum, 10);
  assert.deepEqual(r.talent.by_category, [{ name: 'Finance', people: 12 }, { name: 'Health', people: 12 }], 'the three divers are not shown, not even as "others"');
  assert.deepEqual(r.talent.by_place, [{ name: 'Banjul', people: 24 }]);
  assert.deepEqual(r.talent.skills, [{ name: 'excel', people: 11 }], 'the same skill typed twice counts one person once');
  assert.equal(r.talent.by_education[0].name, "Bachelor's degree");
  assert.equal(r.talent.people, 25, 'rounded down, so the hidden group cannot be worked out');
  assert.ok(!/Diving|Janjanbureh|Person|welding|@/i.test(flat));
  assert.equal(r.applicants.people, null);
});

test('running the file again keeps what was already told', async () => {
  const b = await backend();
  const { readFileSync } = await import('node:fs');
  const order = await one(b.as(E.id, `select public.create_payment_order('job', 'premium30', null)`));
  await b.as(A.id, `select public.admin_confirm_payment($1, 'WAVE-2')`, [order.id]);
  await b.db.exec(readFileSync(new URL('../../database/supabase/13_analytics.sql', import.meta.url), 'utf8'));
  assert.equal((await claim(b, E)).length, 1, 'a payment confirmed in between is still reported');
  assert.deepEqual(await claim(b, E), []);
});
