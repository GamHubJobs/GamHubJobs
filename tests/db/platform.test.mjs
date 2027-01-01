// The platform migrations (07, 08, 09) on an in-memory PostgreSQL, laid over the live schema and the
// fixes already run in production (01, 02, 05). Every call runs as the browser role Supabase would use,
// with row security on, so a passing test means the rule holds for a real visitor. Never connects to Supabase.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const here = (p) => new URL(p, import.meta.url);
const file = (p) => readFileSync(here(p), 'utf8');
const MIGRATIONS = ['01_containment.sql', '02_hardening.sql', '05_retire_payments.sql', '07_platform.sql', '08_platform_functions.sql', '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '17_paged_lists.sql', '18_admin_second_step.sql', '19_paid_days_and_changes.sql', '20_talent_video.sql', '21_abuse_limits.sql']
  .map((f) => file(`../../database/supabase/${f}`));

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SEEKER = id(1), EMPLOYER = id(2), OTHER_EMPLOYER = id(3), ADMIN = id(4), STRANGER = id(5);

// Built once; every test gets its own fresh copy.
let built;
const copies = [];
const makeDb = async () => { const copy = await (await (built ??= buildDb())).clone(); copies.push(copy); return copy; };
// An open copy keeps the test program running for ever.
after(async () => { for (const db of [...copies, await built]) if (db && !db.closed) await db.close(); });
async function buildDb() {
  const db = new PGlite();
  await db.exec(file('./baseline.sql'));
  await db.exec(file('./supabase-extras.sql'));
  await db.exec(`alter table public.jobs disable trigger ghj_job_post_cooldown;
    insert into public.jobs (title, company, email, approved) values ('Old live job', 'Example', 'old@example.test', true);
    alter table public.jobs enable trigger ghj_job_post_cooldown;`);
  for (const m of MIGRATIONS) await db.exec(m);
  await db.exec(`insert into auth.users (id, email) values ('${SEEKER}', 'seeker@example.test'), ('${EMPLOYER}', 'employer@example.test'),
    ('${OTHER_EMPLOYER}', 'other@example.test'), ('${ADMIN}', 'admin@example.test'), ('${STRANGER}', 'stranger@example.test');
    update public.profiles set role = 'admin' where id = '${ADMIN}';`);
  return db;
}

/** One statement as a browser (or the server key). Changes are kept only if it succeeds. */
function as(db, uid, query, params = [], { role = uid ? 'authenticated' : 'anon', aal = 'aal1' } = {}) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role, aal } : { role })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(query, params);
  });
}
/** Calls a public function the way supabase.rpc() does, and returns its result. */
async function rpc(db, uid, fn, args = [], options) {
  const list = args.map((a, i) => `$${i + 1}${typeof a === 'object' && a !== null && !Array.isArray(a) ? '::jsonb' : ''}`).join(', ');
  const values = args.map((a) => (typeof a === 'object' && a !== null && !Array.isArray(a) ? JSON.stringify(a) : a));
  const { rows } = await as(db, uid, `select public.${fn}(${list}) as r`, values, options);
  return rows[0].r;
}
const server = (db, fn, args) => rpc(db, null, fn, args, { role: 'service_role' });
const value = async (db, q, p) => Object.values((await db.query(q, p)).rows[0])[0];
const refused = (p, hint) => assert.rejects(p, (e) => (hint ? e.hint === hint : /permission denied|row-level security/.test(e.message)) || assert.fail(`${e.hint}: ${e.message}`));
const denied = (p) => assert.rejects(p, /permission denied|row-level security/);

const job = (extra = {}) => ({ title: 'Accountant', company: 'Fictional Ltd', email: 'jobs@example.test', location: 'Banjul',
  description: 'Keep the books.', application_mode: 'both', ...extra });

async function liveJob(db, owner = EMPLOYER, extra = {}) {
  const { id: jobId } = await rpc(db, owner, 'submit_job', [job(extra)]);
  await rpc(db, ADMIN, 'admin_review', ['job', jobId, true, null]);
  return jobId;
}
async function upload(db, uid, name = 'cv.pdf') {
  const path = `${uid}/${name}`;
  await as(db, uid, `insert into storage.objects (bucket_id, name, owner) values ('private-documents', $1, $2)`, [path, uid]);
  return rpc(db, uid, 'register_document', [path, name, 'application/pdf', 2048]);
}

test('the migrations load on the live schema, and running them again changes nothing', async () => {
  const db = await makeDb();
  for (const m of MIGRATIONS) await db.exec(m);
  assert.equal(await value(db, 'select count(*)::int from public.plans'), 9);
  assert.equal(await value(db, `select price from public.plans where listing_type = 'job' and plan = 'premium30'`), 2500);
  const verify = await db.query(file('../../database/supabase/03_verify.sql'));
  assert.deepEqual(verify.rows.filter((r) => !r.ok), [], 'the 19 December checks still pass');
});

test('existing website behaviour is kept: public jobs, sign-up and approval', async () => {
  const db = await makeDb();
  const uid = id(9);
  await db.transaction(async (tx) => {
    await tx.exec('set local role supabase_auth_admin');
    await tx.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'new@example.test', '{"phone":"+2203000000"}')`, [uid]);
  });
  assert.deepEqual((await db.query('select role, account_type, phone from public.profiles where id = $1', [uid])).rows[0],
    { role: 'user', account_type: 'job_seeker', phone: '+2203000000' });
  const anon = await as(db, null, 'select id, title, company from public.jobs');
  assert.deepEqual(anon.rows.map((r) => r.title), ['Old live job']);
  const { id: pending } = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  await rpc(db, ADMIN, 'admin_review', ['job', pending, true, null]);
  const days = await value(db, `select round(extract(epoch from expires_at - now()) / 86400)::int from public.jobs where id = $1`, [pending]);
  assert.equal(days, 7, 'free listings run 7 days, as the plan card says');
});

test('private job columns cannot be read by visitors', async () => {
  const db = await makeDb();
  await liveJob(db);
  for (const column of ['owner_id', 'review_note', 'pending_change', 'credit_id', 'deleted_at']) {
    await denied(as(db, null, `select ${column} from public.jobs`));
    await denied(as(db, STRANGER, `select ${column} from public.jobs`));
  }
});

test('nobody can make themselves an administrator or write tables directly', async () => {
  const db = await makeDb();
  await denied(as(db, SEEKER, `update public.profiles set role = 'admin' where id = $1`, [SEEKER]));
  await rpc(db, SEEKER, 'update_my_account', [{ role: 'admin', full_name: 'Awa' }]);
  assert.equal(await value(db, 'select role from public.profiles where id = $1', [SEEKER]), 'user');
  await refused(rpc(db, SEEKER, 'admin_set_user', [SEEKER, 'admin', null, null]), 'ADMIN_ONLY');
  const tables = ['companies', 'talent_profiles', 'applications', 'application_events', 'documents', 'saved_jobs', 'saved_documents',
    'notifications', 'audit_log', 'reports', 'service_requests', 'payment_intents', 'payment_events', 'job_credits', 'plans', 'app_settings', 'payments'];
  const { rows } = await db.query(`select t, r, p from unnest($1::text[]) t cross join (values ('anon'), ('authenticated')) x(r)
    cross join (values ('insert'), ('update'), ('delete')) y(p) where has_table_privilege(r, 'public.' || t, p)`, [tables]);
  assert.deepEqual(rows, []);
  await denied(as(db, EMPLOYER, `insert into public.jobs (title, company, email) values ('x', 'x', 'x@example.test')`));
  await denied(as(db, EMPLOYER, `insert into public.job_credits (user_id, total) values ($1, 99)`, [EMPLOYER]));
});

test('every new function refuses visitors who are not signed in; server functions refuse browsers', async () => {
  const db = await makeDb();
  const { rows } = await db.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
    and has_function_privilege('anon', p.oid, 'execute') order by 1`);
  // Discover is public to read: approved posts and the topics, through these four and nothing else (tested in discover.test.mjs).
  assert.deepEqual(rows.map((r) => r.proname), ['get_discover_comments', 'get_discover_options', 'get_discover_post', 'get_discover_posts'], 'no other owner-rights function is open to anonymous visitors');
  for (const fn of ['payment_confirm_online', 'payment_event_seen', 'emails_to_send', 'run_daily_tasks', 'payment_checkout_begin']) {
    assert.equal(await value(db, `select has_function_privilege('authenticated', oid, 'execute') from pg_proc where proname = $1`, [fn]), false, fn);
  }
  assert.equal(await value(db, `select count(*)::int from pg_proc p where p.pronamespace = 'ghj_private'::regnamespace
    and has_function_privilege('authenticated', p.oid, 'execute') and p.proname not in ('is_admin', 'may_open_document', 'media_count', 'media_in_use',
      'texts', 'whole', 'plan_rank', 'talent_video', 'may_add_file')`), 0);   // texts, whole and plan_rank only tidy a value (17); talent_video answers only what the public profile shows (20)
});

test('job posting: free once, paid with credits, reviewed before it is public', async () => {
  const db = await makeDb();
  const { id: free, status } = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  assert.equal(status, 'pending');
  assert.equal((await as(db, null, 'select id from public.jobs where id = $1', [free])).rows.length, 0, 'not public before review');
  assert.equal((await as(db, EMPLOYER, 'select id from public.jobs where id = $1', [free])).rows.length, 1, 'the owner sees it');
  assert.equal((await rpc(db, EMPLOYER, 'submit_job', [job()])).duplicate, true, 'the same job sent again returns the first');
  await assert.rejects(rpc(db, EMPLOYER, 'submit_job', [job({ title: 'Cashier' })]), /COOLDOWN_ACTIVE/); // the existing one-free-listing rule
  assert.equal((await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30', title: 'Paid later' })])).status, 'awaiting_payment');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ email: 'not-an-email' })]), 'BAD_EMAIL');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ apply_url: 'javascript:alert(1)' })]), 'BAD_LINK');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ deadline: '2001-01-01' })]), 'BAD_DEADLINE');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'gold' })]), 'UNKNOWN_PLAN');
  await refused(rpc(db, null, 'submit_job', [job()]).catch((e) => { throw Object.assign(e, { hint: e.hint ?? 'denied' }); }), 'denied');

  await rpc(db, OTHER_EMPLOYER, 'update_my_job', [free, job({ title: 'Hacked' })]).then(() => assert.fail('edited a stranger\'s job'), () => {});
  await refused(rpc(db, OTHER_EMPLOYER, 'delete_my_job', [free]), 'NOT_FOUND');
  await rpc(db, ADMIN, 'admin_review', ['job', free, true, null]);
  assert.equal((await as(db, null, 'select title from public.jobs where id = $1', [free])).rows[0].title, 'Accountant');

  // A change to a live job waits for review; the live page keeps the approved text.
  assert.equal((await rpc(db, EMPLOYER, 'update_my_job', [free, job({ title: 'Senior Accountant' })])).status, 'change_pending');
  assert.equal((await as(db, null, 'select title from public.jobs where id = $1', [free])).rows[0].title, 'Accountant');
  await rpc(db, ADMIN, 'admin_review', ['job', free, true, null]);
  assert.equal((await as(db, null, 'select title from public.jobs where id = $1', [free])).rows[0].title, 'Senior Accountant');
  // Two "we received your job" notices (the free job and the one waiting for payment), then two review results.
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and kind = 'review'`, [EMPLOYER]), 4);
});

test('payments: the price comes from the server, an order is made once, and only an administrator confirms it', async () => {
  const db = await makeDb();
  const order = await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium30', null]);
  assert.equal(order.amount, 2500);
  assert.equal((await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium30', null])).id, order.id, 'same order when asked twice');
  await refused(rpc(db, EMPLOYER, 'create_payment_order', ['job', 'free', null]), 'FREE_PLAN');
  await denied(as(db, EMPLOYER, `update public.payments set status = 'paid', verified = true where id = $1`, [order.id]));
  await refused(rpc(db, EMPLOYER, 'admin_confirm_payment', [order.id, 'WAVE-123']), 'ADMIN_ONLY');
  await assert.rejects(as(db, EMPLOYER, 'select public.payment_confirm_online($1, $2, $3, $4)', [order.id, 'x', 2500, 'GMD']), /permission denied/);

  await rpc(db, ADMIN, 'admin_confirm_payment', [order.id, 'WAVE-123']);
  await refused(rpc(db, ADMIN, 'admin_confirm_payment', [order.id, 'WAVE-124']), 'ALREADY_PROCESSED');
  const second = await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium30', null]);
  assert.notEqual(second.id, order.id);
  await refused(rpc(db, ADMIN, 'admin_confirm_payment', [second.id, 'WAVE-123']), 'DUPLICATE_REFERENCE');
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).credits_left, 5);

  // Credits: a paid post uses one and is not limited by the free listing rule.
  await rpc(db, EMPLOYER, 'submit_job', [job()]);
  for (let i = 0; i < 5; i++) await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30', title: `Paid job ${i}` })]);
  assert.equal((await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30', title: 'One more' })])).status, 'awaiting_payment');
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).credits_left, 0);
  assert.equal(await value(db, `select count(*)::int from public.jobs where owner_id = $1 and payment_verified`, [EMPLOYER]), 5);

  const receipt = await rpc(db, EMPLOYER, 'get_receipt', [order.id]);
  assert.equal(receipt.amount, 2500);
  assert.equal(receipt.reference, 'WAVE-123');
  await refused(rpc(db, STRANGER, 'get_receipt', [order.id]), 'NOT_FOUND');
  const mine = await rpc(db, EMPLOYER, 'get_my_payments');
  assert.equal(mine.payments.find((p) => p.id === order.id).status, 'paid');
  assert.equal(mine.credits[0].left, 0);
});

test('refunds are recorded, and can withdraw what the payment unlocked', async () => {
  const db = await makeDb();
  const order = await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium60', null]);
  await rpc(db, ADMIN, 'admin_confirm_payment', [order.id, 'BANK-1']);
  await refused(rpc(db, ADMIN, 'admin_record_refund', [order.id, 6000, '', false]), 'BAD_AMOUNT');
  assert.equal((await rpc(db, ADMIN, 'admin_record_refund', [order.id, 1000, 'partly', false])).status, 'partially_refunded');
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).credits_left, 10);
  assert.equal((await rpc(db, ADMIN, 'admin_record_refund', [order.id, 4000, 'rest', true])).status, 'refunded');
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).credits_left, 0);
});

test('ModemPay messages: checked amount, each message once, problems go to administrators', async () => {
  const db = await makeDb();
  await db.exec(`update public.app_settings set value = 'true' where key = 'online_payments'`);
  const order = await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium30', null]);
  const begun = await server(db, 'payment_checkout_begin', [order.id, EMPLOYER]);
  assert.equal(begun.amount, 2500);
  await refused(server(db, 'payment_checkout_begin', [order.id, EMPLOYER]), 'NOT_PAYABLE'); // a second click while the first is opening
  await refused(server(db, 'payment_checkout_begin', [order.id, STRANGER]), 'NOT_PAYABLE');
  await server(db, 'payment_checkout_end', [order.id, 'secret-1', 'https://checkout.modempay.com/x', new Date(Date.now() + 9e5).toISOString()]);
  assert.equal(await server(db, 'payment_event_seen', ['modempay', 'evt-1', 'charge.succeeded', order.id]), true);
  assert.equal(await server(db, 'payment_event_seen', ['modempay', 'evt-1', 'charge.succeeded', order.id]), false);

  assert.equal(await server(db, 'payment_confirm_online', [order.id, 'mp-1', 25, 'GMD']), 'problem');
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and kind = 'payment'`, [ADMIN]), 1);
  assert.equal(await server(db, 'payment_confirm_online', [order.id, 'mp-1', 25, 'GMD']), 'problem');
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and kind = 'payment'`, [ADMIN]), 1, 'told once');
  assert.equal(await server(db, 'payment_confirm_online', [order.id, 'mp-1', 2500, 'GMD']), 'paid');
  assert.equal(await server(db, 'payment_confirm_online', [order.id, 'mp-1', 2500, 'GMD']), 'already_paid');
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).credits_left, 5, 'credits granted once');
  assert.equal(await value(db, 'select verified from public.payments where id = $1', [order.id]), true, 'the old column follows');

  // Paid twice (online after a manual confirmation) is flagged for a refund, not counted twice.
  const other = await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium60', null]);
  await rpc(db, ADMIN, 'admin_confirm_payment', [other.id, 'CASH-9']);
  assert.equal(await server(db, 'payment_confirm_online', [other.id, 'mp-2', 5000, 'GMD']), 'problem');
  assert.match(await value(db, 'select problem from public.payments where id = $1', [other.id]), /refund/);
});

test('company and talent profiles: reviewed first, edits held back, private contact details stay private', async () => {
  const db = await makeDb();
  const company = await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', email: 'hr@example.test', location: 'Serrekunda' }]);
  assert.equal(company.status, 'pending');
  assert.equal(await value(db, 'select account_type from public.profiles where id = $1', [EMPLOYER]), 'employer');
  assert.equal((await as(db, null, 'select name from public.companies')).rows.length, 0);
  await rpc(db, ADMIN, 'admin_review', ['company', company.id, true, null]);
  assert.equal((await as(db, null, 'select name from public.companies')).rows[0].name, 'Fictional Ltd');
  await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Renamed Ltd' }]);
  assert.equal((await as(db, null, 'select name from public.companies')).rows[0].name, 'Fictional Ltd');
  const { id: jobId } = await rpc(db, EMPLOYER, 'submit_job', [job({ company: 'Ignored' })]);
  assert.equal(await value(db, 'select company from public.jobs where id = $1', [jobId]), 'Fictional Ltd', 'jobs use the company profile');

  const talent = await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Awa Jallow', headline: 'Nurse', skills: ['Care', ' '],
    email: 'awa@example.test', phone: '+2207000000' }]);
  assert.deepEqual(talent.skills, ['Care']);
  await rpc(db, ADMIN, 'admin_review', ['talent', talent.id, true, null]);
  assert.equal((await as(db, null, 'select full_name from public.talent_profiles')).rows[0].full_name, 'Awa Jallow');
  await denied(as(db, null, 'select email from public.talent_profiles'));
  await denied(as(db, EMPLOYER, 'select phone from public.talent_profiles'));
  await rpc(db, SEEKER, 'set_my_talent_visibility', [false]);
  assert.equal((await as(db, null, 'select id from public.talent_profiles')).rows.length, 0);
  await refused(rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'x'.repeat(121) }]), 'TOO_LONG_FULL_NAME');

  // A company plan: the listing gets its plan and five credits that end with it.
  const order = await rpc(db, EMPLOYER, 'create_payment_order', ['company', 'premium30', null]);
  await rpc(db, ADMIN, 'admin_confirm_payment', [order.id, 'WAVE-77']);
  const account = await rpc(db, EMPLOYER, 'get_my_account');
  assert.equal(account.company.plan, 'premium30');
  assert.equal(account.company.featured, true);
  assert.equal(account.credits_left, 5);
});

test('applications: CV access, status history, private notes and withdrawal', async () => {
  const db = await makeDb();
  const jobId = await liveJob(db);
  const externalOnly = await liveJob(db, OTHER_EMPLOYER, { application_mode: 'external', apply_url: 'https://example.test/apply' });
  const cv = await upload(db, SEEKER);
  await denied(as(db, SEEKER, `insert into storage.objects (bucket_id, name, owner) values ('private-documents', $1, $2)`, [`${STRANGER}/x.pdf`, SEEKER]));
  await refused(rpc(db, SEEKER, 'register_document', [`${STRANGER}/x.pdf`, 'x.pdf', 'application/pdf', 10]), 'BAD_PATH');

  await refused(rpc(db, SEEKER, 'apply_to_job', [externalOnly, cv.id, '']), 'APPLY_EXTERNALLY');
  await refused(rpc(db, OTHER_EMPLOYER, 'apply_to_job', [jobId, cv.id, '']), 'CV_REQUIRED'); // someone else's CV
  await refused(rpc(db, EMPLOYER, 'apply_to_job', [jobId, cv.id, '']), 'OWN_JOB');
  const application = await rpc(db, SEEKER, 'apply_to_job', [jobId, cv.id, 'I would like this job.']);
  await refused(rpc(db, SEEKER, 'apply_to_job', [jobId, cv.id, '']), 'ALREADY_APPLIED');
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and kind = 'application'`, [EMPLOYER]), 1);

  // Only the employer who owns the job sees the applicant and the CV.
  assert.equal((await rpc(db, EMPLOYER, 'get_job_applicants', [jobId])).length, 1);
  await refused(rpc(db, OTHER_EMPLOYER, 'get_job_applicants', [jobId]), 'NOT_FOUND');
  const objectRead = (uid) => as(db, uid, `select name from storage.objects where name = $1`, [cv.path]).then((r) => r.rows.length);
  assert.equal(await objectRead(SEEKER), 1);
  assert.equal(await objectRead(EMPLOYER), 1);
  assert.equal(await objectRead(OTHER_EMPLOYER), 0);
  assert.equal(await objectRead(ADMIN), 1);
  assert.equal(await rpc(db, EMPLOYER, 'document_path', [cv.id]), cv.path);
  await refused(rpc(db, OTHER_EMPLOYER, 'document_path', [cv.id]), 'NOT_FOUND');
  await refused(rpc(db, SEEKER, 'delete_my_document', [cv.id]), 'IN_USE');

  await refused(rpc(db, OTHER_EMPLOYER, 'set_application_status', [application.id, 'shortlisted', '']), 'NOT_FOUND');
  await rpc(db, EMPLOYER, 'set_application_status', [application.id, 'shortlisted', 'We will call you on Monday.']);
  await rpc(db, EMPLOYER, 'set_application_note', [application.id, 'Strong maths.']);
  const [mine] = await rpc(db, SEEKER, 'get_my_applications');
  assert.equal(mine.status, 'shortlisted');
  assert.deepEqual(mine.history.map((h) => h.status), ['submitted', 'shortlisted']);
  assert.equal(mine.history[1].note, 'We will call you on Monday.');
  assert.equal(JSON.stringify(mine).includes('Strong maths'), false, 'the private note never reaches the candidate');
  assert.match(await value(db, `select title from public.notifications where user_id = $1 and kind = 'application'`, [SEEKER]), /shortlisted/);

  await rpc(db, SEEKER, 'withdraw_my_application', [application.id]);
  assert.equal(await objectRead(EMPLOYER), 0, 'the employer loses the CV when the application is withdrawn');
  await refused(rpc(db, EMPLOYER, 'set_application_status', [application.id, 'hired', '']), 'WITHDRAWN');
  assert.equal((await rpc(db, EMPLOYER, 'get_job_applicants', [jobId])).length, 0);
  assert.equal((await rpc(db, SEEKER, 'apply_to_job', [jobId, cv.id, 'Again'])).status, 'submitted', 'applying again reopens it');

  // Deleting a job with applicants keeps their history and tells them.
  assert.equal(await rpc(db, EMPLOYER, 'delete_my_job', [jobId]), 'removed');
  assert.equal((await rpc(db, SEEKER, 'get_my_applications'))[0].status, 'rejected');
  assert.equal((await as(db, null, 'select id from public.jobs where id = $1', [jobId])).rows.length, 0);
});

test('administrators: second sign-in step when required, no self-demotion, suspension stops a user', async () => {
  const db = await makeDb();
  assert.equal((await rpc(db, ADMIN, 'admin_overview')).users, 5);
  // Switching it on needs a sign-in that already used the authenticator, so nobody is locked out.
  await refused(rpc(db, ADMIN, 'admin_set_setting', ['admin_mfa_required', true]), 'MFA_NOT_SET_UP');
  await rpc(db, ADMIN, 'admin_set_setting', ['admin_mfa_required', true], { aal: 'aal2' });
  await refused(rpc(db, ADMIN, 'admin_overview'), 'MFA_REQUIRED');
  assert.equal((await rpc(db, ADMIN, 'admin_overview', [], { aal: 'aal2' })).users, 5);
  await refused(rpc(db, ADMIN, 'admin_set_user', [ADMIN, 'user', null, null], { aal: 'aal2' }), 'SELF');
  await rpc(db, ADMIN, 'admin_set_user', [STRANGER, null, null, true], { aal: 'aal2' });
  await refused(rpc(db, STRANGER, 'submit_job', [job()]), 'ACCOUNT_DISABLED');
  await refused(rpc(db, ADMIN, 'admin_set_setting', ['no_such_switch', true], { aal: 'aal2' }), 'NOT_FOUND');
  const audit = await rpc(db, ADMIN, 'admin_list', ['audit', null, null, 10, 0], { aal: 'aal2' });
  assert.deepEqual(audit.map((a) => a.action).slice(0, 2), ['user.update', 'setting.change']);
  await refused(rpc(db, ADMIN, 'admin_adjust_credits', [EMPLOYER, 3, ''], { aal: 'aal2' }), 'NOTE_REQUIRED');
  assert.equal(await rpc(db, ADMIN, 'admin_adjust_credits', [EMPLOYER, 3, 'Paid in cash at the office'], { aal: 'aal2' }), 3);
  assert.equal(await rpc(db, ADMIN, 'admin_adjust_credits', [EMPLOYER, -2, 'Correction'], { aal: 'aal2' }), 1);
  await refused(rpc(db, ADMIN, 'admin_adjust_credits', [EMPLOYER, -2, 'Too many'], { aal: 'aal2' }), 'NOT_ENOUGH');
  for (const kind of ['users', 'jobs', 'companies', 'talent', 'applications', 'payments', 'credits', 'reports', 'service_requests']) {
    assert.ok(Array.isArray(await rpc(db, ADMIN, 'admin_list', [kind, null, null, 10, 0], { aal: 'aal2' })), kind);
  }
});

test('reports, service requests, saved jobs, saved documents and notices', async () => {
  const db = await makeDb();
  const jobId = await liveJob(db);
  await rpc(db, SEEKER, 'report_content', ['job', jobId, 'scam', 'Asks for a fee']);
  await refused(rpc(db, SEEKER, 'report_content', ['job', jobId, 'scam', '']), 'ALREADY_REPORTED');
  await refused(rpc(db, SEEKER, 'report_content', ['job', 'static-12', 'nonsense', '']), 'BAD_REPORT');
  const [report] = await rpc(db, ADMIN, 'admin_list', ['reports', 'open', null, 10, 0]);
  await rpc(db, ADMIN, 'admin_decide_report', [report.id, 'resolved', true, 'Removed']);
  assert.equal((await as(db, null, 'select id from public.jobs where id = $1', [jobId])).rows.length, 0, 'hidden after the report');

  await refused(rpc(db, EMPLOYER, 'request_service', ['social_media', 'short']), 'BAD_REQUEST');
  await rpc(db, EMPLOYER, 'request_service', ['social_media', 'Please run our Facebook page for a month.']);
  assert.equal((await rpc(db, EMPLOYER, 'get_my_service_requests')).length, 1);

  await rpc(db, SEEKER, 'save_job', ['static-12', 'Nurse']);
  await rpc(db, SEEKER, 'save_job', ['static-12', 'Nurse']);
  assert.equal((await rpc(db, SEEKER, 'get_saved_jobs')).length, 1);
  assert.equal((await rpc(db, EMPLOYER, 'get_saved_jobs')).length, 0, 'each person sees only their own');
  await rpc(db, SEEKER, 'unsave_job', ['static-12']);
  assert.equal((await rpc(db, SEEKER, 'get_saved_jobs')).length, 0);

  const doc = await rpc(db, SEEKER, 'save_my_document', ['cv', 'My CV', { name: 'Awa' }, null]);
  await refused(rpc(db, STRANGER, 'save_my_document', ['cv', 'Mine now', {}, doc.id]), 'NOT_FOUND');
  assert.equal((await rpc(db, SEEKER, 'list_my_saved_documents'))[0].data.name, 'Awa');

  const notices = await rpc(db, EMPLOYER, 'get_my_notifications', [10]);
  assert.ok(notices.length >= 1);
  await rpc(db, EMPLOYER, 'mark_notifications_read', [null]);
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).unread, 0);
});

test('emails respect the opt-out; reminders are sent once', async () => {
  const db = await makeDb();
  await liveJob(db);
  await rpc(db, SEEKER, 'update_my_account', [{ email_notices: false }]);
  await db.query(`select ghj_private.notify($1, 'info', 'Hello')`, [SEEKER]);
  const due = await as(db, null, 'select * from public.emails_to_send(50)', [], { role: 'service_role' });
  assert.ok(due.rows.every((r) => r.email !== 'seeker@example.test'));
  assert.equal(await value(db, `select email_status from public.notifications where user_id = $1`, [SEEKER]), 'skipped');
  await server(db, 'email_sent', [due.rows[0].id, true]);
  assert.equal(await value(db, 'select email_status from public.notifications where id = $1', [due.rows[0].id]), 'sent');

  await db.exec(`update public.jobs set expires_at = now() + interval '2 days' where owner_id is not null`);
  assert.equal((await server(db, 'run_daily_tasks', [])).reminders, 1);
  assert.equal((await server(db, 'run_daily_tasks', [])).reminders, 0);
});

test('an administrator password without the authenticator code opens nothing (18_admin_second_step.sql)', async () => {
  const db = await makeDb();
  await upload(db, SEEKER);
  const doc = await value(db, 'select id from public.documents limit 1');
  const { id: pending } = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  const files = (options) => as(db, ADMIN, `select name from storage.objects where bucket_id = 'private-documents'`, [], options).then((r) => r.rows.length);
  const waiting = (options) => as(db, ADMIN, 'select id from public.jobs where not approved', [], options).then((r) => r.rows.length);
  assert.deepEqual([await files(), await waiting()], [1, 1], 'with the second step switched off, as before');
  await rpc(db, ADMIN, 'admin_set_setting', ['admin_mfa_required', true], { aal: 'aal2' });
  assert.deepEqual([await files(), await waiting()], [0, 0], 'the password alone');
  await refused(rpc(db, ADMIN, 'document_path', [doc]), 'NOT_FOUND');
  await refused(rpc(db, ADMIN, 'admin_overview'), 'MFA_REQUIRED');
  await refused(rpc(db, SEEKER, 'admin_overview', [], { aal: 'aal2' }), 'ADMIN_ONLY');
  assert.deepEqual([await files({ aal: 'aal2' }), await waiting({ aal: 'aal2' })], [1, 1], 'with the code');
  assert.ok(await rpc(db, ADMIN, 'document_path', [doc], { aal: 'aal2' }));
  // Not even with the code: jobs change through the checked functions only.
  await denied(as(db, ADMIN, 'update public.jobs set approved = true where id = $1', [pending], { aal: 'aal2' }));
  await denied(as(db, ADMIN, 'delete from public.jobs where id = $1', [pending], { aal: 'aal2' }));
  await denied(as(db, ADMIN, 'select * from public.get_all_jobs_admin()', [], { aal: 'aal2' }));
  // Everybody else reads what they could read before.
  assert.equal((await as(db, null, 'select id from public.jobs')).rows.length, 1);
  assert.equal((await as(db, EMPLOYER, 'select id from public.jobs')).rows.length, 2);
});

test('paid days count from the approval, also when an end date was set before (19_paid_days_and_changes.sql)', async () => {
  const db = await makeDb();
  await db.exec(file('../../database/supabase/19_paid_days_and_changes.sql')); // safe to run again
  const days = (table) => value(db, `select round(extract(epoch from expires_at - now()) / 86400)::int from public.${table}`);
  const admin = (fn, args) => rpc(db, ADMIN, fn, args, { aal: 'aal2' });
  const soon = new Date(Date.now() + 86400000).toISOString();
  for (const [kind, table, who, save, name] of [['talent', 'talent_profiles', SEEKER, 'save_my_talent_profile', 'full_name'], ['company', 'companies', EMPLOYER, 'save_my_company', 'name']]) {
    const { id: listing } = await rpc(db, who, save, [{ [name]: 'Example Name' }]);
    const paid = await value(db, "select days from public.plans where plan = 'premium60' and listing_type = $1", [kind]);
    // What happened on 28 December 2026: an end date first, then the payment, then the approval.
    await admin('admin_set_subscription', [kind, listing, 'free', soon]);
    const order = await rpc(db, who, 'create_payment_order', [kind, 'premium60', null]);
    await admin('admin_confirm_payment', [order.id, 'made-up ' + kind]);
    assert.equal(await value(db, `select expires_at from public.${table}`), null, 'the days have not started');
    await admin('admin_review', [kind, listing, true, null]);
    assert.equal(await days(table), paid, kind + ': the full paid days');
    // Paying again for a live listing still adds to the days that are left.
    const again = await rpc(db, who, 'create_payment_order', [kind, 'premium60', null]);
    await admin('admin_confirm_payment', [again.id, 'made-up again ' + kind]);
    assert.equal(await days(table), paid * 2, kind + ': added to the days left');
    // An end date set by an administrator without a payment stays.
    await admin('admin_set_subscription', [kind, listing, 'premium60', soon]);
    assert.equal(await days(table), 1);
  }
});

test('an earned credit used before the approval also gives its full days', async () => {
  const db = await makeDb();
  const { id: listing } = await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Example Person' }]);
  await rpc(db, ADMIN, 'admin_set_subscription', ['talent', listing, 'free', new Date(Date.now() + 86400000).toISOString()], { aal: 'aal2' });
  await db.query("insert into public.talent_credits (user_id, source, plan) values ($1, 'correction', 'premium30')", [SEEKER]);
  await rpc(db, SEEKER, 'use_talent_credit', [null]);
  await rpc(db, ADMIN, 'admin_review', ['talent', listing, true, null], { aal: 'aal2' });
  assert.equal(await value(db, 'select round(extract(epoch from expires_at - now()) / 86400)::int from public.talent_profiles'), 30);
});

test('only the owner of a job gets its waiting changes', async () => {
  const db = await makeDb();
  const made = await liveJob(db);
  const mine = async (who) => (await rpc(db, who, 'get_my_jobs')) || [];
  assert.equal((await mine(EMPLOYER))[0].pending_change, null);
  await rpc(db, EMPLOYER, 'update_my_job', [made.id ?? made, job({ title: 'Senior accountant' })]);
  const [j] = await mine(EMPLOYER);
  assert.deepEqual([j.title, j.change_pending, j.pending_change.title], ['Accountant', true, 'Senior accountant']);
  assert.deepEqual(await mine(OTHER_EMPLOYER), []);
  await denied(as(db, OTHER_EMPLOYER, 'select pending_change from public.jobs'));
  await denied(as(db, null, 'select public.get_my_jobs()'));
});
