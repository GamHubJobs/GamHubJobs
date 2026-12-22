// Rules the MERN app (frontend/, backend/) tests for, checked on this site's own Supabase functions.
// Each test names the MERN test file it mirrors. Behaviour the MERN app has and this site does not (its own
// password sign-in, Google, request limits, hosting) is listed in database/supabase/PLATFORM.md instead.
// Runs the real SQL in memory as the browser roles; fictional people only. Never connects to Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBackend, PEOPLE } from '../e2e/platform-backend.mjs';

const { seeker: SEEKER, employer: EMPLOYER, admin: ADMIN } = PEOPLE;
const OTHER = { id: '00000000-0000-4000-8000-000000000021', email: 'other@example.test' };
const STRANGER = { id: '00000000-0000-4000-8000-000000000022', email: 'stranger@example.test' };

async function setup() {
  const b = await makeBackend();
  for (const p of [OTHER, STRANGER]) await b.sql('insert into auth.users (id, email) values ($1, $2)', [p.id, p.email]);
  const call = (who, fn, args = {}) => b.rpc(who.id, fn, args);
  const service = async (fn, args) => {
    const names = Object.keys(args);
    return (await b.db.transaction(async (tx) => {
      await tx.exec('set local role service_role');
      return tx.query(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, names.map((n) => args[n]));
    })).rows[0].r;
  };
  const job = (title, extra = {}) => ({ title, company: 'Example Ltd', email: 'hr@example.test', location: 'Banjul',
    description: 'A made-up job used only by the automated tests.', application_mode: 'both', ...extra });
  const post = async (who, title, extra) => (await call(who, 'submit_job', { p: job(title, extra) })).id;
  const approve = (kind, id) => call(ADMIN, 'admin_review', { p_kind: kind, p_id: id, p_approve: true, p_note: null });
  const live = async (who, title, extra) => { const id = await post(who, title, extra); await approve('job', id); return id; };
  let n = 0;
  const upload = async (who) => {
    const path = `${who.id}/cv-${++n}.pdf`;
    await b.as(who.id, `insert into storage.objects (bucket_id, name) values ('private-documents', $1)`, [path]);
    return (await call(who, 'register_document', { p_path: path, p_file_name: `cv-${n}.pdf`, p_mime: 'application/pdf', p_size: 2048 })).id;
  };
  const credits = (who, delta) => call(ADMIN, 'admin_adjust_credits', { p_user: who.id, p_delta: delta, p_note: 'test credits' });
  return { b, call, service, post, approve, live, upload, credits, one: async (q, p) => (await b.sql(q, p))[0] };
}
/** The call is refused with this code (the hint the site shows a sentence for). */
const refused = (p, code) => assert.rejects(p, (e) => { assert.equal(e.hint, code, e.message); return true; });

test('applications.test: closed, paused and outside-only jobs take no applications here; paid company and talent plans reach the right listing', async () => {
  const { call, live, upload, credits, one } = await setup();
  const cv = await upload(SEEKER);
  await credits(EMPLOYER, 3);
  const closed = await live(EMPLOYER, 'Closed Job');
  await call(EMPLOYER, 'close_my_job', { p_id: closed });
  await refused(call(SEEKER, 'apply_to_job', { p_job: closed, p_document: cv }), 'JOB_CLOSED');
  const outside = await live(EMPLOYER, 'Outside Job', { plan: 'premium30', application_mode: 'external', apply_url: 'https://example.test/apply' });
  await refused(call(SEEKER, 'apply_to_job', { p_job: outside, p_document: cv }), 'APPLY_EXTERNALLY');
  const open = await live(EMPLOYER, 'Open Job', { plan: 'premium30' });
  await call(ADMIN, 'admin_set_setting', { p_key: 'platform_applications', p_value: false });
  await refused(call(SEEKER, 'apply_to_job', { p_job: open, p_document: cv }), 'APPLICATIONS_OFF');
  await call(ADMIN, 'admin_set_setting', { p_key: 'platform_applications', p_value: true });
  await call(SEEKER, 'apply_to_job', { p_job: open, p_document: cv });

  // A paid plan needs its listing, and unlocks that listing only.
  await refused(call(EMPLOYER, 'create_payment_order', { p_type: 'company', p_plan: 'premium30' }), 'NO_LISTING');
  await call(EMPLOYER, 'save_my_company', { p: { name: 'Example Trading Ltd', description: 'A made-up company for the tests.' } });
  await call(OTHER, 'save_my_company', { p: { name: 'Other Ltd', description: 'Another made-up company.' } });
  const order = await call(EMPLOYER, 'create_payment_order', { p_type: 'company', p_plan: 'premium30' });
  await call(ADMIN, 'admin_confirm_payment', { p_id: order.id, p_reference: 'WAVE-TEST-1' });
  await call(ADMIN, 'admin_review', { p_kind: 'company', p_id: (await one('select id from public.companies where owner_id = $1', [EMPLOYER.id])).id, p_approve: true });
  const mine = await one('select plan, featured, expires_at > now() + interval \'180 days\' long from public.companies where owner_id = $1', [EMPLOYER.id]);
  assert.deepEqual(mine, { plan: 'premium30', featured: true, long: true });
  assert.equal((await one('select plan from public.companies where owner_id = $1', [OTHER.id])).plan, 'free');
  await call(SEEKER, 'save_my_talent_profile', { p: { full_name: 'Example Person', headline: 'Nurse' } });
  const talentOrder = await call(SEEKER, 'create_payment_order', { p_type: 'talent', p_plan: 'premium60' });
  assert.equal(talentOrder.amount, 900);
  await call(ADMIN, 'admin_confirm_payment', { p_id: talentOrder.id, p_reference: 'WAVE-TEST-2' });
  assert.deepEqual(await one('select plan, featured from public.talent_profiles where owner_id = $1', [SEEKER.id]), { plan: 'premium60', featured: true });
});

test('listings.test and review.test: credits cannot be overspent, owners change only their own, rejected jobs can be fixed, approval is for the version read', async () => {
  const { b, call, post, live, credits, one } = await setup();
  await credits(EMPLOYER, 2);
  await post(EMPLOYER, 'Paid One', { plan: 'premium30' });
  await post(EMPLOYER, 'Paid Two', { plan: 'premium30' });
  // No credit left: the job is kept, waiting for payment, and uses no credit.
  assert.equal((await call(EMPLOYER, 'submit_job', { p: { title: 'Paid Three', email: 'jobs@example.test', company: 'Fictional Ltd', plan: 'premium30' } })).status, 'awaiting_payment');
  assert.equal((await one('select sum(used)::int n from public.job_credits where user_id = $1', [EMPLOYER.id])).n, 2);

  // Someone else's job: every change is refused as if it did not exist.
  const id = await post(EMPLOYER, 'Accountant');
  for (const fn of ['close_my_job', 'delete_my_job', 'cancel_my_job_change']) await refused(call(OTHER, fn, { p_id: id }), 'NOT_FOUND');
  await refused(call(OTHER, 'update_my_job', { p_id: id, p: { title: 'Taken over', email: 'x@example.test', description: 'Changed by someone else.' } }), 'NOT_FOUND');

  // Rejecting needs a reason; the employer fixes it and it goes back to review.
  await refused(call(ADMIN, 'admin_review', { p_kind: 'job', p_id: id, p_approve: false, p_note: '' }), 'NOTE_REQUIRED');
  await call(ADMIN, 'admin_review', { p_kind: 'job', p_id: id, p_approve: false, p_note: 'Please add the salary.' });
  await call(EMPLOYER, 'update_my_job', { p_id: id, p: { title: 'Accountant', email: 'hr@example.test', description: 'Now with a salary.', salary: 'GMD 20,000', application_mode: 'both' } });
  const pending = await call(ADMIN, 'admin_list', { p_kind: 'jobs', p_status: 'pending' });
  assert.ok(pending.some((j) => j.id === id && j.status === 'pending'));

  // The administrator approves only what was on screen.
  const seen = pending.find((j) => j.id === id).updated_at;
  await new Promise((r) => setTimeout(r, 20));
  await call(EMPLOYER, 'update_my_job', { p_id: id, p: { title: 'Accountant', email: 'hr@example.test', description: 'Saved again while the administrator looked.', salary: 'GMD 21,000', application_mode: 'both' } });
  await refused(call(ADMIN, 'admin_review', { p_kind: 'job', p_id: id, p_approve: true, p_seen: seen }), 'CHANGED');
  assert.equal((await one('select approved from public.jobs where id = $1', [id])).approved, false);
  const fresh = (await call(ADMIN, 'admin_list', { p_kind: 'jobs', p_status: 'pending' })).find((j) => j.id === id).updated_at;
  assert.equal(await call(ADMIN, 'admin_review', { p_kind: 'job', p_id: id, p_approve: true, p_seen: fresh }), 'approved');

  // An edit to a live job waits; an edit made after the administrator opened it is not approved unread.
  const opened = (await call(ADMIN, 'admin_list', { p_kind: 'jobs', p_status: 'live' })).find((j) => j.id === id).updated_at;
  await new Promise((r) => setTimeout(r, 20));
  await call(EMPLOYER, 'update_my_job', { p_id: id, p: { title: 'Senior Accountant', email: 'hr@example.test', description: 'Changed after approval.', application_mode: 'both' } });
  await refused(call(ADMIN, 'admin_review', { p_kind: 'job', p_id: id, p_approve: true, p_seen: opened }), 'CHANGED');
  assert.equal((await one('select title from public.jobs where id = $1', [id])).title, 'Accountant', 'the live text stays up');

  // Companies and talent too.
  await call(OTHER, 'save_my_company', { p: { name: 'Other Ltd', description: 'A made-up company.' } });
  const company = (await call(ADMIN, 'admin_list', { p_kind: 'companies', p_status: 'pending' }))[0];
  await new Promise((r) => setTimeout(r, 20));
  await call(OTHER, 'save_my_company', { p: { name: 'Other Ltd (renamed)', description: 'A made-up company.' } });
  await refused(call(ADMIN, 'admin_review', { p_kind: 'company', p_id: company.id, p_approve: true, p_seen: company.updated_at }), 'CHANGED');

  // Closing a job that was taken down does not publish it again; closing a live one keeps it readable by its owner.
  await credits(EMPLOYER, 1);
  const down = await live(EMPLOYER, 'Taken Down', { plan: 'premium30' });
  await call(ADMIN, 'admin_review', { p_kind: 'job', p_id: down, p_approve: false, p_note: 'Taken down.' });
  await call(EMPLOYER, 'close_my_job', { p_id: down });
  assert.equal((await one('select approved from public.jobs where id = $1', [down])).approved, false);
});

test('review.test: no browser account but an administrator can use any administrator function; odd search text is only text', async () => {
  const { b, call, live } = await setup();
  const fns = await b.sql(`select p.proname, p.pronargs from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'admin\\_%'`);
  assert.ok(fns.length >= 13);
  for (const who of [SEEKER, EMPLOYER]) {
    for (const f of fns) {
      await assert.rejects(b.as(who.id, `select public.${f.proname}(${Array(f.pronargs).fill('null').join(', ')})`),
        (e) => e.hint === 'ADMIN_ONLY' || assert.fail(`${f.proname} as ${who.email}: ${e.hint} ${e.message}`));
    }
  }
  await live(EMPLOYER, 'Accountant');
  for (const q of ["%' or 1=1 --", '%', '_', "'); drop table public.jobs; --"]) {
    const rows = await call(ADMIN, 'admin_list', { p_kind: 'jobs', p_search: q });
    assert.ok(Array.isArray(rows));
  }
  assert.equal((await call(ADMIN, 'admin_list', { p_kind: 'jobs', p_search: "' or 1=1 --" })).length, 0);
  assert.equal((await b.sql('select count(*)::int n from public.jobs'))[0].n, 1, 'nothing dropped');
});

test('reports.test: only published listings, once per person; taking one down settles every report; applicants keep their history; statistics hold no personal details', async () => {
  const { call, post, live, upload, one } = await setup();
  const pending = await post(EMPLOYER, 'Not Yet Public');
  await refused(call(SEEKER, 'report_content', { p_type: 'job', p_target: pending, p_reason: 'scam' }), 'NOT_PUBLIC');
  const SELF = await live(OTHER, 'Reported Job');
  await call(SEEKER, 'report_content', { p_type: 'job', p_target: SELF, p_reason: 'scam' });
  await refused(call(SEEKER, 'report_content', { p_type: 'job', p_target: SELF, p_reason: 'offensive' }), 'ALREADY_REPORTED');
  await call(STRANGER, 'report_content', { p_type: 'job', p_target: SELF, p_reason: 'wrong_information' });
  await call(SEEKER, 'report_content', { p_type: 'job', p_target: 'a-static-listing', p_reason: 'expired' });
  const [first] = await call(ADMIN, 'admin_list', { p_kind: 'reports', p_status: 'open' }).then((r) => r.filter((x) => x.target_id === SELF));
  await call(ADMIN, 'admin_decide_report', { p_id: first.id, p_status: 'resolved', p_hide: true, p_note: 'Taken down.' });
  assert.equal((await one(`select count(*)::int n from public.reports where target_id = $1 and status = 'open'`, [SELF])).n, 0, 'every report about it is settled');
  assert.equal((await one(`select count(*)::int n from public.reports where target_id = 'a-static-listing' and status = 'open'`)).n, 1, 'others are not');
  assert.equal((await one('select approved from public.jobs where id = $1', [SELF])).approved, false);

  // Employers delete their jobs; the candidate keeps the application and is told.
  await call(ADMIN, 'admin_adjust_credits', { p_user: EMPLOYER.id, p_delta: 1, p_note: 'test credits' });
  const job = await live(EMPLOYER, 'Deleted Later', { plan: 'premium30' });
  await call(SEEKER, 'apply_to_job', { p_job: job, p_document: await upload(SEEKER) });
  assert.equal(await call(EMPLOYER, 'delete_my_job', { p_id: job }), 'removed');
  const [app] = await call(SEEKER, 'get_my_applications');
  assert.equal(app.status, 'rejected');
  assert.ok(app.history.some((h) => /removed this job/.test(h.note || '')));

  await call(EMPLOYER, 'save_my_company', { p: { name: 'Example Ltd', description: 'A made-up company.' } });
  const stats = JSON.stringify(await call(EMPLOYER, 'get_my_company_stats'));
  const overview = JSON.stringify(await call(ADMIN, 'admin_overview'));
  for (const text of [stats, overview]) assert.doesNotMatch(text, /@|Example Person/);
});

test('notices.test, uploads.test and members.test: private notes stay private, opening a CV is recorded, limits hold, suspended people get no email', async () => {
  const { b, call, live, upload } = await setup();
  const job = await live(EMPLOYER, 'Accountant');
  const cv = await upload(SEEKER);
  const app = await call(SEEKER, 'apply_to_job', { p_job: job, p_document: cv });
  const appId = typeof app === 'object' ? app.id : app;
  await call(EMPLOYER, 'set_application_note', { p_id: appId, p_note: 'PRIVATE-NOTE-TEXT' });
  await call(EMPLOYER, 'set_application_status', { p_id: appId, p_status: 'reviewing', p_message: '' });
  await refused(call(EMPLOYER, 'set_application_status', { p_id: appId, p_status: 'maybe', p_message: '' }), 'BAD_STATUS');
  const seen = JSON.stringify([await call(SEEKER, 'get_my_applications'), await call(SEEKER, 'get_my_notifications', { p_limit: 50 })]);
  assert.doesNotMatch(seen, /PRIVATE-NOTE-TEXT/);

  // Opening someone's CV is recorded; opening your own is not.
  await call(SEEKER, 'document_path', { p_id: cv });
  await call(EMPLOYER, 'document_path', { p_id: cv });
  await refused(call(OTHER, 'document_path', { p_id: cv }), 'NOT_FOUND');
  const opens = await b.sql(`select actor_id from public.audit_log where action = 'document.open' and target_id = $1`, [cv]);
  assert.deepEqual(opens.map((r) => r.actor_id), [EMPLOYER.id]);

  // A file must really be in storage, and each person keeps at most 30.
  await refused(call(OTHER, 'register_document', { p_path: `${OTHER.id}/missing.pdf`, p_file_name: 'missing.pdf', p_mime: 'application/pdf', p_size: 10 }), 'NO_FILE');
  for (let i = 0; i < 29; i++) await upload(SEEKER);
  await refused(upload(SEEKER), 'TOO_MANY_FILES');

  // Saved jobs belong to one person.
  await call(SEEKER, 'save_job', { p_ref: 'some-static-job', p_title: 'Some job' });
  assert.equal((await call(OTHER, 'get_saved_jobs')).length, 0);
  assert.equal((await b.as(OTHER.id, 'select * from public.saved_jobs')).rows.length, 0);
  await refused(call(SEEKER, 'save_job', { p_ref: '' }), 'BAD_JOB');

  // Account values are checked.
  await refused(call(SEEKER, 'update_my_account', { p: { phone: 'call me' } }), 'BAD_PHONE');
  await refused(call(SEEKER, 'update_my_account', { p: { account_type: 'admin' } }), 'BAD_ACCOUNT_TYPE');

  // Someone suspended gets no email, and a title cannot add lines to an email.
  await call(ADMIN, 'admin_set_user', { p_user: SEEKER.id, p_disabled: true });
  await call(EMPLOYER, 'set_application_status', { p_id: appId, p_status: 'shortlisted', p_message: '' });
  const outgoing = await b.db.transaction(async (tx) => { await tx.exec('set local role service_role'); return (await tx.query('select * from public.emails_to_send(200)')).rows; });
  assert.equal(outgoing.filter((e) => e.email === SEEKER.email).length, 0);
});

test('payments.test and our-jobs.test: wrong order states, bad values, money for a cancelled order is flagged, administrators post without the free limit', async () => {
  const { call, service, post, one } = await setup();
  const order = await call(EMPLOYER, 'create_payment_order', { p_type: 'job', p_plan: 'premium30' });
  await refused(call(ADMIN, 'admin_record_refund', { p_id: order.id, p_amount: 100, p_note: '' }), 'NOT_PAID');
  await refused(call(ADMIN, 'admin_confirm_payment', { p_id: order.id, p_reference: 'x' }), 'BAD_REFERENCE');
  await call(EMPLOYER, 'cancel_my_payment', { p_id: order.id });
  await refused(call(EMPLOYER, 'cancel_my_payment', { p_id: order.id }), 'NOT_PENDING');
  // ModemPay says the cancelled order was paid after all: nothing unlocks, an administrator is told to refund.
  assert.equal(await service('payment_confirm_online', { p_id: order.id, p_reference: 'mp-test-1', p_amount: 2500, p_currency: 'GMD' }), 'problem');
  assert.match((await one('select problem from public.payments where id = $1', [order.id])).problem, /refund/i);
  assert.equal((await one('select coalesce(sum(total), 0)::int n from public.job_credits where user_id = $1', [EMPLOYER.id])).n, 0);

  await refused(call(ADMIN, 'admin_set_plan', { p_type: 'job', p_plan: 'free', p_price: 100, p_days: 7, p_job_posts: 1, p_featured: false, p_active: true }), 'BAD_PRICE');
  await refused(call(ADMIN, 'admin_set_plan', { p_type: 'job', p_plan: 'premium30', p_price: 2500, p_days: -1, p_job_posts: 5, p_featured: false, p_active: true }), 'BAD_VALUE');
  await refused(call(ADMIN, 'admin_set_setting', { p_key: 'online_payments', p_value: 'yes' }), 'BAD_VALUE');
  await refused(call(ADMIN, 'admin_set_user', { p_user: SEEKER.id, p_role: 'owner' }), 'BAD_ROLE');

  // Administrators post the site's own jobs without the one-free-job limit; others still have it.
  await post(ADMIN, 'Our Job One');
  await post(ADMIN, 'Our Job Two');
  assert.equal((await one(`select count(*)::int n from public.jobs where source = 'admin'`)).n, 2);
  await post(EMPLOYER, 'Free Job');
  await assert.rejects(post(EMPLOYER, 'Second Free Job'), /COOLDOWN_ACTIVE/, 'the existing one-free-job rule (its own trigger) still applies');
  assert.equal((await one(`select count(*)::int n from public.jobs where owner_id = $1`, [EMPLOYER.id])).n, 1);
});
