// Direct submissions (10_direct_submissions.sql) on an in-memory PostgreSQL, over the live schema and 01–09.
// Every call runs as the browser role Supabase would use, with row security on. Never connects to Supabase.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const MIGRATIONS = ['01_containment.sql', '02_hardening.sql', '05_retire_payments.sql', '07_platform.sql', '08_platform_functions.sql',
  '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '17_paged_lists.sql', '18_admin_second_step.sql', '19_paid_days_and_changes.sql', '20_talent_video.sql', '21_abuse_limits.sql'].map((f) => file(`../../database/supabase/${f}`));

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SEEKER = id(1), EMPLOYER = id(2), OTHER = id(3), ADMIN = id(4);
const HOST = 'https://abcdefghijklmnopqrst.supabase.co';
const mediaUrl = (path) => `${HOST}/storage/v1/object/public/public-media/${path}`;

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
  for (const m of MIGRATIONS) await db.exec(m);
  await db.exec(`insert into auth.users (id, email) values ('${SEEKER}', 'seeker@example.test'), ('${EMPLOYER}', 'employer@example.test'),
    ('${OTHER}', 'other@example.test'), ('${ADMIN}', 'admin@example.test');
    update public.profiles set role = 'admin' where id = '${ADMIN}';`);
  return db;
}
function as(db, uid, query, params = [], { role = uid ? 'authenticated' : 'anon', aal = 'aal1' } = {}) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role, aal } : { role })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(query, params);
  });
}
async function rpc(db, uid, fn, args = [], options) {
  const isObj = (a) => typeof a === 'object' && a !== null && !Array.isArray(a);
  const list = args.map((a, i) => `$${i + 1}${isObj(a) ? '::jsonb' : Array.isArray(a) ? '::uuid[]' : ''}`).join(', ');
  const { rows } = await as(db, uid, `select public.${fn}(${list}) as r`, args.map((a) => (isObj(a) ? JSON.stringify(a) : a)), options);
  return rows[0].r;
}
const value = async (db, q, p) => Object.values((await db.query(q, p)).rows[0])[0];
const refused = (p, hint) => assert.rejects(p, (e) => (hint ? e.hint === hint : /permission denied|row-level security/.test(e.message)) || assert.fail(`${e.hint}: ${e.message}`));
const denied = (p) => assert.rejects(p, /permission denied|row-level security/);
const job = (extra = {}) => ({ title: 'Accountant', company: 'Fictional Ltd', email: 'jobs@example.test', location: 'Banjul',
  description: 'Keep the books.', application_mode: 'both', ...extra });

/** A picture in public-media, uploaded as the browser would. */
async function picture(db, uid, name = 'logo.png') {
  const path = `${uid}/${name}`;
  await as(db, uid, `insert into storage.objects (bucket_id, name, metadata) values ('public-media', $1, '{"mimetype":"image/png","size":2048}')`, [path]);
  return mediaUrl(path);
}
/** A private file, uploaded and registered. */
async function privateFile(db, uid, name, kind, mime = 'application/pdf') {
  const path = `${uid}/${name}`;
  await as(db, uid, `insert into storage.objects (bucket_id, name, metadata) values ('private-documents', $1, $2)`,
    [path, JSON.stringify({ mimetype: mime, size: 4096 })]);
  return (await rpc(db, uid, 'register_document', [path, name, mime, 4096, kind])).id;
}

test('the file loads after 01–09, running it again changes nothing, and the 19 December checks still pass', async () => {
  const db = await makeDb();
  for (const m of MIGRATIONS) await db.exec(m);
  const verify = await db.query(file('../../database/supabase/03_verify.sql'));
  assert.deepEqual(verify.rows.filter((r) => !r.ok), []);
  assert.deepEqual((await db.query(`select public, file_size_limit::int, allowed_mime_types from storage.buckets where id = 'public-media'`)).rows,
    [{ public: true, file_size_limit: 2097152, allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp'] }]);
  const { rows } = await db.query(`select t, r, p from unnest(array['job_attachments', 'application_documents']) t
    cross join (values ('anon'), ('authenticated')) x(r) cross join (values ('select'), ('insert'), ('update'), ('delete')) y(p)
    where has_table_privilege(r, 'public.' || t, p)`);
  assert.deepEqual(rows, [], 'the new link tables are closed to browsers');
});

test('pictures: own folder only, only own uploaded pictures are accepted as a logo, and a picture in use cannot be deleted', async () => {
  const db = await makeDb();
  await denied(as(db, EMPLOYER, `insert into storage.objects (bucket_id, name) values ('public-media', $1)`, [`${OTHER}/x.png`]));
  await denied(as(db, null, `insert into storage.objects (bucket_id, name) values ('public-media', 'anon/x.png')`));
  const logo = await picture(db, EMPLOYER);
  const othersLogo = await picture(db, OTHER);

  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: othersLogo })]), 'BAD_IMAGE');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: 'https://tracker.example.com/pixel.png' })]), 'BAD_IMAGE');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: logo.replace(HOST, 'https://evil.example.com') })]), 'BAD_IMAGE');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: mediaUrl(`${EMPLOYER}/never-uploaded.png`) })]), 'NO_FILE');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: logo })]), 'PREMIUM_ONLY');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: logo, plan: 'premium30' })]), 'PREMIUM_ONLY');
  const saved = await rpc(db, EMPLOYER, 'submit_job', [job({ logo_url: logo, plan: 'premium60' })]);
  assert.equal(await value(db, 'select logo_url from public.jobs where id = $1', [saved.id]), logo);

  // In use on a job: deleting it is refused (the delete matches no row). An unused picture can go.
  const del = (uid, name) => as(db, uid, `delete from storage.objects where bucket_id = 'public-media' and name = $1 returning name`, [name]);
  assert.equal((await del(EMPLOYER, `${EMPLOYER}/logo.png`)).rows.length, 0);
  await picture(db, EMPLOYER, 'spare.png');
  assert.equal((await del(EMPLOYER, `${EMPLOYER}/spare.png`)).rows.length, 1);
  assert.equal((await del(EMPLOYER, `${OTHER}/logo.png`)).rows.length, 0, 'nobody deletes another person\'s picture');

  // At most 30 pictures each.
  for (let i = 0; i < 29; i++) await picture(db, SEEKER, `p${i}.png`);
  await picture(db, SEEKER, 'p29.png');
  await denied(picture(db, SEEKER, 'p30.png'));
});

test('direct job submission: attachments, a reference, sent-twice protection, admin sees and opens the files, strangers cannot', async () => {
  const db = await makeDb();
  const brochure = await privateFile(db, EMPLOYER, 'brochure.pdf', 'job_attachment');
  const photo = await privateFile(db, EMPLOYER, 'office.jpg', 'company_document', 'image/jpeg');
  const notMine = await privateFile(db, OTHER, 'other.pdf', 'job_attachment');
  const cv = await privateFile(db, EMPLOYER, 'cv.pdf', 'cv');

  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ attachments: [notMine] })]), 'BAD_FILES');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ attachments: [cv] })]), 'BAD_FILES');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ attachments: 'not a list' })]), 'BAD_FILES');
  const extra1 = await privateFile(db, EMPLOYER, 'a.pdf', 'job_attachment'); const extra2 = await privateFile(db, EMPLOYER, 'b.pdf', 'job_attachment');
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ attachments: [brochure, photo, extra1, extra2] })]), 'TOO_MANY_FILES');

  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ attachments: [brochure] })]), 'PREMIUM_ONLY');
  assert.equal(await value(db, 'select count(*)::int from public.jobs'), 0, 'a refused job leaves nothing behind');
  await rpc(db, ADMIN, 'admin_adjust_credits', [EMPLOYER, 1, 'test']);
  await db.exec(`update public.job_credits set plan = 'premium60'`);
  const r = await rpc(db, EMPLOYER, 'submit_job', [job({ attachments: [brochure, photo], plan: 'premium60' })]);
  assert.match(r.reference, /^JOB-[0-9A-F]{8}$/);
  assert.equal(r.status, 'pending');
  assert.equal(r.duplicate, false);
  const again = await rpc(db, EMPLOYER, 'submit_job', [job({ title: 'ACCOUNTANT' })]);
  assert.deepEqual([again.id, again.duplicate, again.reference], [r.id, true, r.reference], 'the same job sent twice is kept once');
  assert.equal(await value(db, 'select count(*)::int from public.jobs where owner_id = $1', [EMPLOYER]), 1);

  const mine = (await rpc(db, EMPLOYER, 'get_my_jobs'))[0];
  assert.deepEqual(mine.attachments.map((a) => a.file_name).sort(), ['brochure.pdf', 'office.jpg']);
  assert.equal(mine.reference, r.reference);
  assert.match(await value(db, `select body from public.notifications where user_id = $1 and title like 'We received your job%'`, [EMPLOYER]), new RegExp(r.reference));

  const listed = await rpc(db, ADMIN, 'admin_list', ['jobs', null, r.reference, 10, 0]);
  assert.equal(listed.length, 1, 'administrators can search by reference');
  assert.equal(listed[0].attachments.length, 2);
  assert.equal(await rpc(db, ADMIN, 'document_path', [brochure]), `${EMPLOYER}/brochure.pdf`);
  await refused(rpc(db, OTHER, 'document_path', [brochure]), 'NOT_FOUND');
  assert.equal((await as(db, OTHER, `select name from storage.objects where bucket_id = 'private-documents' and name = $1`, [`${EMPLOYER}/brochure.pdf`])).rows.length, 0);
  await refused(rpc(db, EMPLOYER, 'delete_my_document', [brochure]), 'IN_USE');
  await denied(as(db, EMPLOYER, 'select * from public.job_attachments'));
});

test('a paid plan without credits waits for payment; the confirmed payment releases it for review; only then can it be approved', async () => {
  const db = await makeDb();
  const r = await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30' })]);
  assert.equal(r.status, 'awaiting_payment');
  assert.equal(r.order.amount, 2500, 'the price comes from the price list');
  assert.match(r.order.code, /^GHJ-[0-9A-F]{8}$/);
  assert.equal((await rpc(db, EMPLOYER, 'get_my_jobs'))[0].status, 'awaiting_payment');
  await refused(rpc(db, ADMIN, 'admin_review', ['job', r.id, true, null]), 'NOT_PAID');
  // The old admin screen updates jobs directly, so the table accepts the statement, but row security lets an owner change nothing.
  await as(db, EMPLOYER, 'update public.jobs set awaiting_payment = false, approved = true where id = $1', [r.id]).catch(() => {});
  assert.deepEqual((await db.query('select awaiting_payment, approved from public.jobs where id = $1', [r.id])).rows[0], { awaiting_payment: true, approved: false });

  // Two more may wait; a fourth is refused.
  await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30', title: 'Clerk' })]);
  await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30', title: 'Driver' })]);
  await refused(rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30', title: 'Guard' })]), 'TOO_MANY_UNPAID');
  assert.equal((await rpc(db, EMPLOYER, 'create_payment_order', ['job', 'premium30', null])).id, r.order.id, 'one order for all of them');

  await rpc(db, ADMIN, 'admin_confirm_payment', [r.order.id, 'WAVE-777']);
  assert.equal(await value(db, 'select count(*)::int from public.jobs where owner_id = $1 and awaiting_payment', [EMPLOYER]), 0);
  assert.equal(await value(db, 'select count(*)::int from public.jobs where owner_id = $1 and payment_verified and credit_id is not null', [EMPLOYER]), 3);
  assert.equal((await rpc(db, EMPLOYER, 'get_my_account')).credits_left, 2, 'the 5 posts paid for, minus the 3 jobs waiting');
  await rpc(db, ADMIN, 'admin_review', ['job', r.id, true, null]);
  assert.equal((await as(db, null, 'select title from public.jobs where id = $1', [r.id])).rows[0].title, 'Accountant');
  await denied(as(db, null, 'select awaiting_payment from public.jobs'));
});

test('corrections: the administrator asks, the owner edits, the job returns for review with the admins told', async () => {
  const db = await makeDb();
  const r = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  await refused(rpc(db, EMPLOYER, 'admin_request_changes', [r.id, 'Add a salary']), 'ADMIN_ONLY');
  await refused(rpc(db, ADMIN, 'admin_request_changes', [r.id, '']), 'NOTE_REQUIRED');
  assert.equal(await rpc(db, ADMIN, 'admin_request_changes', [r.id, 'Please add the salary range.']), 'changes_requested');
  const mine = (await rpc(db, EMPLOYER, 'get_my_jobs'))[0];
  assert.deepEqual([mine.status, mine.review_note], ['changes_requested', 'Please add the salary range.']);
  assert.match(await value(db, `select body from public.notifications where user_id = $1 and title like 'Please correct%'`, [EMPLOYER]), /salary range/);
  assert.equal((await rpc(db, ADMIN, 'admin_list', ['jobs', 'changes_requested', null, 10, 0])).length, 1);

  assert.equal((await rpc(db, EMPLOYER, 'update_my_job', [r.id, job({ salary: 'GMD 15,000' })])).status, 'pending');
  assert.equal((await rpc(db, EMPLOYER, 'get_my_jobs'))[0].status, 'pending');
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and title like 'Corrections received%'`, [ADMIN]), 1);
  await rpc(db, ADMIN, 'admin_review', ['job', r.id, true, null]);
  await refused(rpc(db, ADMIN, 'admin_request_changes', [r.id, 'Too late']), 'ALREADY_LIVE');
});

test('applications: supporting files reach the employer like the CV, and nobody else', async () => {
  const db = await makeDb();
  const { id: jobId } = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  await rpc(db, ADMIN, 'admin_review', ['job', jobId, true, null]);
  const cv = await privateFile(db, SEEKER, 'cv.pdf', 'cv');
  const cert = await privateFile(db, SEEKER, 'certificate.png', 'certificate', 'image/png');
  const folio = await privateFile(db, SEEKER, 'portfolio.pdf', 'portfolio');
  const app = await rpc(db, SEEKER, 'apply_to_job', [jobId, cv, '']);
  await refused(rpc(db, OTHER, 'add_application_documents', [app.id, [cert]]), 'NOT_FOUND');
  const othersFile = await privateFile(db, OTHER, 'x.pdf', 'certificate');
  await refused(rpc(db, SEEKER, 'add_application_documents', [app.id, [othersFile]]), 'BAD_FILES');
  assert.equal(await rpc(db, SEEKER, 'add_application_documents', [app.id, [cert, folio]]), 2);

  const files = await rpc(db, EMPLOYER, 'get_application_documents', [app.id]);
  assert.deepEqual(files.map((f) => f.file_name).sort(), ['certificate.png', 'portfolio.pdf']);
  await refused(rpc(db, OTHER, 'get_application_documents', [app.id]), 'NOT_FOUND');
  assert.equal(await rpc(db, EMPLOYER, 'document_path', [cert]), `${SEEKER}/certificate.png`);
  await refused(rpc(db, OTHER, 'document_path', [cert]), 'NOT_FOUND');
  const read = (uid) => as(db, uid, `select name from storage.objects where bucket_id = 'private-documents' and name = $1`, [`${SEEKER}/certificate.png`]);
  assert.equal((await read(EMPLOYER)).rows.length, 1, 'storage lets the employer download it');
  assert.equal((await read(OTHER)).rows.length, 0);
  await refused(rpc(db, SEEKER, 'delete_my_document', [cert]), 'IN_USE');

  const more = await Promise.all(['c.pdf', 'd.pdf'].map((n) => privateFile(db, SEEKER, n, 'certificate')));
  await refused(rpc(db, SEEKER, 'add_application_documents', [app.id, more]), 'TOO_MANY_FILES');
  await rpc(db, SEEKER, 'withdraw_my_application', [app.id]);
  assert.equal((await read(EMPLOYER)).rows.length, 0, 'a withdrawn application closes the employer\'s access');
});

test('file types come from storage, not from what the browser says; a CV must be PDF or Word', async () => {
  const db = await makeDb();
  const path = `${SEEKER}/photo.png`;
  await as(db, SEEKER, `insert into storage.objects (bucket_id, name, metadata) values ('private-documents', $1, '{"mimetype":"image/png","size":900}')`, [path]);
  await refused(rpc(db, SEEKER, 'register_document', [path, 'cv.pdf', 'application/pdf', 900, 'cv']), 'BAD_FILE_TYPE');
  await refused(rpc(db, SEEKER, 'register_document', [path, 'x.png', 'image/png', 900, 'secret_kind']), 'BAD_KIND');
  const d = await rpc(db, SEEKER, 'register_document', [path, 'certificate.png', 'application/pdf', 1, 'certificate']);
  assert.deepEqual([d.mime_type, d.size_bytes], ['image/png', 900]);
});

test('company pictures and a talent photo: own uploads only, public after approval, changes to a live profile wait for review', async () => {
  const db = await makeDb();
  const logo = await picture(db, EMPLOYER, 'logo.png');
  const office = await picture(db, EMPLOYER, 'office.png');
  await refused(rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', gallery: [await picture(db, OTHER, 'x.png')] }]), 'BAD_IMAGE');
  const c = await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', logo_url: logo, gallery: [office] }]);
  await rpc(db, ADMIN, 'admin_set_subscription', ['company', c.id, 'premium60', null]);
  assert.match(c.reference, /^CO-/);
  await rpc(db, ADMIN, 'admin_review', ['company', c.id, true, null]);
  assert.deepEqual((await as(db, null, 'select logo_url, gallery from public.companies')).rows, [{ logo_url: logo, gallery: [office] }]);

  const team = await picture(db, EMPLOYER, 'team.png');
  await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', logo_url: logo, gallery: [office, team] }]);
  assert.deepEqual((await as(db, null, 'select gallery from public.companies')).rows[0].gallery, [office], 'the live page keeps the approved pictures');
  await rpc(db, ADMIN, 'admin_review', ['company', c.id, true, null]);
  assert.deepEqual((await as(db, null, 'select gallery from public.companies')).rows[0].gallery, [office, team]);

  // A form without picture fields (the dashboard's) keeps the pictures, on a live profile and on one under review.
  await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', industry: 'Banking' }]);
  await rpc(db, ADMIN, 'admin_review', ['company', c.id, true, null]);
  assert.deepEqual((await as(db, null, 'select logo_url, gallery, industry from public.companies')).rows[0], { logo_url: logo, gallery: [office, team], industry: 'Banking' });

  const photo = await picture(db, SEEKER, 'me.jpg');
  await refused(rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Awa Example', photo_url: logo }]), 'BAD_IMAGE');
  const t = await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Awa Example', photo_url: photo }]);
  await rpc(db, ADMIN, 'admin_set_subscription', ['talent', t.id, 'premium60', null]);
  await rpc(db, ADMIN, 'admin_review', ['talent', t.id, true, null]);
  assert.equal((await as(db, null, 'select photo_url from public.talent_profiles')).rows[0].photo_url, photo);
  await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Awa Example', headline: 'Nurse' }]);
  await rpc(db, ADMIN, 'admin_review', ['talent', t.id, true, null]);
  assert.equal((await as(db, null, 'select photo_url from public.talent_profiles')).rows[0].photo_url, photo, 'the photo is kept');
  await denied(as(db, null, 'select email from public.talent_profiles'));
});

test('Premium only: pictures sent on another plan are kept aside, never shown, and appear when Premium is paid', async () => {
  const db = await makeDb();
  const logo = await picture(db, EMPLOYER, 'logo.png'); const office = await picture(db, EMPLOYER, 'office.png');
  const c = await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', logo_url: logo, gallery: [office] }]);
  assert.deepEqual([c.logo_url, c.gallery, c.held_media], [null, [], { logo_url: logo, gallery: [office] }]);
  await rpc(db, ADMIN, 'admin_review', ['company', c.id, true, null]);
  const shown = async () => (await as(db, null, 'select logo_url, gallery from public.companies')).rows[0];
  assert.deepEqual(await shown(), { logo_url: null, gallery: [] }, 'the free listing is live without pictures');
  await denied(as(db, null, 'select held_media from public.companies'));
  assert.equal((await as(db, EMPLOYER, `delete from storage.objects where name = '${EMPLOYER}/logo.png' returning name`)).rows.length, 0, 'a picture kept aside is not deleted');

  // Standard does not show them either; an edit of a live free page, once approved, keeps a newer logo aside.
  const newer = await picture(db, EMPLOYER, 'newer.png');
  await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', logo_url: newer }]);
  await rpc(db, ADMIN, 'admin_review', ['company', c.id, true, null]);
  await rpc(db, ADMIN, 'admin_set_subscription', ['company', c.id, 'premium30', null]);
  assert.deepEqual(await shown(), { logo_url: null, gallery: [] });

  const order = await rpc(db, EMPLOYER, 'create_payment_order', ['company', 'premium60', null]);
  await rpc(db, ADMIN, 'admin_confirm_payment', [order.id, 'WAVE-1']);
  assert.deepEqual(await shown(), { logo_url: newer, gallery: [office] });
  // Back on Free (the plan ended): what is already shown stays.
  await rpc(db, ADMIN, 'admin_set_subscription', ['company', c.id, 'free', null]);
  assert.deepEqual(await shown(), { logo_url: newer, gallery: [office] });
  // Its jobs may show the company's own logo on any plan.
  const j = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  assert.equal(await value(db, 'select logo_url from public.jobs where id = $1', [j.id]), newer);

  const photo = await picture(db, SEEKER, 'me.jpg');
  const t = await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Awa Example', photo_url: photo }]);
  await rpc(db, ADMIN, 'admin_review', ['talent', t.id, true, null]);
  assert.equal((await as(db, null, 'select photo_url from public.talent_profiles')).rows[0].photo_url, null);
  const pay = await rpc(db, SEEKER, 'create_payment_order', ['talent', 'premium60', null]);
  await rpc(db, ADMIN, 'admin_confirm_payment', [pay.id, 'WAVE-2']);
  assert.equal((await as(db, null, 'select photo_url from public.talent_profiles')).rows[0].photo_url, photo);
});

test('paying for the same plan early adds the days that are left; reminders say what to do', async () => {
  const db = await makeDb();
  const c = await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd' }]);
  await rpc(db, ADMIN, 'admin_review', ['company', c.id, true, null]);
  const pay = async (plan, ref) => { const o = await rpc(db, EMPLOYER, 'create_payment_order', ['company', plan, null]); await rpc(db, ADMIN, 'admin_confirm_payment', [o.id, ref]); };
  const days = () => value(db, 'select round(extract(epoch from expires_at - now()) / 86400)::int from public.companies');
  await pay('premium30', 'WAVE-R1'); assert.equal(await days(), 182);
  await pay('premium30', 'WAVE-R2'); assert.equal(await days(), 364, 'the days left are kept');
  assert.equal(await value(db, 'select round(extract(epoch from max(expires_at) - now()) / 86400)::int from public.job_credits'), 364, 'its job posts last as long');
  await pay('premium60', 'WAVE-R3'); assert.equal(await days(), 365, 'another plan starts today');

  await rpc(db, EMPLOYER, 'submit_job', [job()]);
  await db.exec(`update public.jobs set approved = true; update public.jobs set expires_at = now() + interval '2 days'; update public.companies set expires_at = now() + interval '2 days'`);
  const run = () => value(db, 'select public.run_daily_tasks()');
  assert.equal((await run()).reminders, 2); assert.equal((await run()).reminders, 0, 'once only');
  const bodies = (await db.query(`select body from public.notifications where kind = 'renewal' order by body`)).rows.map((r) => r.body);
  assert.match(bodies[0], /Choose a plan under Payments/); assert.match(bodies[1], /post the job again/);
});

test('requests to change a listing: a reference, sent twice kept once, limits, the admin answers, nobody else sees them', async () => {
  const db = await makeDb();
  const text = 'Which job is this: Accountant\n\nSalary (new version):\nGMD 20,000';
  const first = await rpc(db, EMPLOYER, 'request_service', ['update_job', text]);
  assert.match(first.reference, /^REQ-[0-9A-F]{8}$/);
  const again = await rpc(db, EMPLOYER, 'request_service', ['update_job', text]);
  assert.equal(again.duplicate, true);
  assert.equal(again.reference, first.reference);
  assert.equal(await value(db, 'select count(*)::int from public.service_requests'), 1);

  await refused(rpc(db, EMPLOYER, 'request_service', ['free_money', 'Please give me ten free credits']), 'BAD_REQUEST');
  await refused(rpc(db, EMPLOYER, 'request_service', ['update_job', 'x'.repeat(12001)]), 'BAD_REQUEST');
  await refused(rpc(db, EMPLOYER, 'request_service', ['social_media', 'x'.repeat(3001)]), 'BAD_REQUEST');
  await denied(rpc(db, null, 'request_service', ['update_job', text]));
  for (let i = 0; i < 9; i++) await rpc(db, EMPLOYER, 'request_service', ['update_company', `Change number ${i} to the company page`]);
  await refused(rpc(db, EMPLOYER, 'request_service', ['update_company', 'One more change to the page']), 'TOO_MANY');
  await rpc(db, EMPLOYER, 'request_service', ['social_media', 'Update requests do not use up this limit.']);

  await refused(rpc(db, OTHER, 'admin_update_service_request', [first.id, 'done', null]), 'ADMIN_ONLY');
  const listed = await rpc(db, ADMIN, 'admin_list', ['service_requests', 'new', null, 50, 0]);
  assert.equal(listed.find((r) => r.id === first.id).reference, first.reference);
  await rpc(db, ADMIN, 'admin_update_service_request', [first.id, 'done', 'The salary is updated.']);
  const mine = (await rpc(db, EMPLOYER, 'get_my_service_requests')).find((r) => r.id === first.id);
  assert.equal(mine.status, 'done');
  assert.equal(mine.admin_note, 'The salary is updated.');
  assert.deepEqual(await rpc(db, OTHER, 'get_my_service_requests'), []);
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and title = 'Your job update request: done'`, [EMPLOYER]), 1);
});

test('writing to a person on the Talent Board: they get it with the address to answer, their own stays private, limits hold', async () => {
  const db = await makeDb();
  const t = await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Fatou Example', headline: 'Accountant', bio: 'Made up.', email: 'private@example.test', phone: '7000000' }]);
  const text = 'We would like to talk to you about an accountant position.';
  await refused(rpc(db, EMPLOYER, 'contact_talent', [t.slug, text]), 'NOT_FOUND'); // not approved yet
  await db.query(`update public.talent_profiles set status = 'approved', approved_at = now() where id = $1`, [t.id]);
  await denied(rpc(db, null, 'contact_talent', [t.slug, text]));
  await refused(rpc(db, EMPLOYER, 'contact_talent', [t.slug, 'Hi']), 'BAD_MESSAGE');
  await refused(rpc(db, SEEKER, 'contact_talent', [t.slug, text]), 'OWN_PROFILE');
  assert.deepEqual(await rpc(db, EMPLOYER, 'contact_talent', [t.slug, text]), { sent: true }, 'the answer gives no contact details');
  await refused(rpc(db, EMPLOYER, 'contact_talent', [t.slug, text]), 'ALREADY_SENT');
  const { rows } = await db.query(`select body from public.notifications where user_id = $1 and kind = 'message'`, [SEEKER]);
  assert.equal(rows.length, 1);
  assert.match(rows[0].body, /accountant position[\s\S]*employer@example\.test/);
  await denied(as(db, EMPLOYER, 'select email from public.talent_profiles'));
  await denied(as(db, null, 'select phone from public.talent_profiles'));
  await db.query(`insert into public.audit_log (actor_id, action, target_id) select $1, 'talent.contact', g::text from generate_series(1, 10) g`, [OTHER]);
  await refused(rpc(db, OTHER, 'contact_talent', [t.slug, text]), 'TOO_MANY');
});

test('nothing free is renewed for free: an ended listing needs a paid plan, whatever its review history', async () => {
  const db = await makeDb();
  const kinds = [['company', 'companies', 'save_my_company', { name: 'Fictional Ltd' }, EMPLOYER], ['talent', 'talent_profiles', 'save_my_talent_profile', { full_name: 'Example Person' }, SEEKER]];
  for (const [kind, table, save, form, who] of kinds) {
    const days = () => value(db, `select round(extract(epoch from expires_at - now()) / 86400)::int from public.${table}`);
    const review = (item, yes) => rpc(db, ADMIN, 'admin_review', [kind, item, yes, yes ? null : 'Please correct it']);
    const { id: item } = await rpc(db, who, save, [form]);
    await review(item, false); await rpc(db, who, save, [form]); await review(item, true);
    assert.equal(await days(), kind === 'company' ? 30 : 7, 'the first free period is given in full');
    await db.exec(`update public.${table} set expires_at = now() + interval '2 days'`);
    await review(item, false); await rpc(db, who, save, [form]); await review(item, true);
    assert.equal(await days(), 2, 'approved again before the end: the same end date');
    await db.exec(`update public.${table} set expires_at = now() - interval '1 day', approved_at = now() - interval '60 days'`);
    await rpc(db, who, save, [form]); await review(item, true);
    assert.equal(await days(), -1, 'an approved change adds no days');
    await review(item, false); await rpc(db, who, save, [form]);
    await refused(review(item, true), 'ENDED');
    const order = await rpc(db, who, 'create_payment_order', [kind, 'premium30', null]);
    await rpc(db, ADMIN, 'admin_confirm_payment', [order.id, 'WAVE-N-' + kind]);
    await review(item, true);
    assert.ok(await days() > 7, 'a paid plan shows it again');
    await rpc(db, ADMIN, 'admin_record_refund', [order.id, 1, 'Refund', true]);
    assert.ok(await days() < 0, 'a withdrawn plan does not leave a long free listing');
    await rpc(db, ADMIN, 'admin_set_subscription', [kind, item, 'free', '2099-01-01']);
    assert.ok(await days() > 1000, 'an administrator can still set any date by hand');
  }
});

test('an ended free job cannot be approved again, deleted or reposted for another free period', async () => {
  const db = await makeDb();
  const { id: j } = await rpc(db, EMPLOYER, 'submit_job', [job()]);
  const review = (yes) => rpc(db, ADMIN, 'admin_review', ['job', j, yes, yes ? null : 'Please correct it']);
  await review(true);
  await db.exec(`update public.jobs set expires_at = now() - interval '1 day'`);
  await review(false); await rpc(db, EMPLOYER, 'update_my_job', [j, job()]);
  await refused(review(true), 'ENDED');
  await rpc(db, EMPLOYER, 'delete_my_job', [j]);
  await assert.rejects(rpc(db, EMPLOYER, 'submit_job', [job({ title: 'Another job' })]), /COOLDOWN_ACTIVE/);
});

test('with a paid plan, payment comes before submission: kept, not in the review list, approval refused until it is paid', async () => {
  const db = await makeDb();
  const kinds = [['company', 'companies', 'companies', 'save_my_company', { name: 'Fictional Ltd', plan: 'premium30' }, EMPLOYER],
    ['talent', 'talent_profiles', 'talent', 'save_my_talent_profile', { full_name: 'Example Person', plan: 'premium30' }, SEEKER]];
  for (const [kind, table, tab, save, form, who] of kinds) {
    const list = async (status) => (await rpc(db, ADMIN, 'admin_list', [tab, status])).length;
    const told = (title) => value(db, 'select count(*)::int from public.notifications where user_id = $1 and title ~* $2', [ADMIN, title]);
    const saved = await rpc(db, who, save, [form]);
    assert.equal(saved.awaiting_plan, 'premium30');
    assert.match(saved.order.code, /^GHJ-/);
    assert.equal(await told('review'), 0, 'administrators are not told');
    assert.deepEqual([await list('pending'), await list('awaiting_payment')], [0, 1]);
    assert.equal((await rpc(db, ADMIN, 'admin_overview'))[tab].pending, 0);
    await refused(rpc(db, ADMIN, 'admin_review', [kind, saved.id, true, null]), 'NOT_PAID');
    const { plan, ...noPlan } = form;
    const edited = await rpc(db, who, save, [noPlan]);
    assert.deepEqual([edited.awaiting_plan, edited.order], ['premium30', null], 'an edit in the dashboard does not get around the payment');
    assert.equal((await rpc(db, who, save, [form])).order.id, saved.order.id, 'sent again: the same order');

    await rpc(db, ADMIN, 'admin_confirm_payment', [saved.order.id, 'WAVE-P-' + kind]);
    assert.equal(await told('^Paid .* to review'), 1, 'the payment submits it');
    assert.deepEqual([await list('pending'), await list('awaiting_payment')], [1, 0]);
    const again = await rpc(db, who, save, [form]);
    assert.deepEqual([again.awaiting_plan, again.order], [null, null], 'a paid plan is not asked for twice');
    await rpc(db, ADMIN, 'admin_review', [kind, saved.id, true, null]);

    // Live, and moving up to Premium with changes: the changes wait for the payment, the page stays live.
    const up = await rpc(db, who, save, [{ ...form, plan: 'premium60' }]);
    assert.deepEqual([up.status, up.awaiting_plan], ['approved', 'premium60']);
    assert.equal(await list('changes'), 0);
    await refused(rpc(db, ADMIN, 'admin_review', [kind, saved.id, true, null]), 'NOT_PAID');
    await rpc(db, ADMIN, 'admin_confirm_payment', [up.order.id, 'WAVE-U-' + kind]);
    assert.equal(await list('changes'), 1);
    assert.equal(await rpc(db, ADMIN, 'admin_review', [kind, saved.id, true, null]), 'change_approved');
    await db.exec('truncate public.notifications');
  }
});

test('choosing Free after all submits it as a free listing; a waiting profile from before the rule waits for its payment', async () => {
  const db = await makeDb();
  await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', plan: 'premium60' }]);
  const free = await rpc(db, EMPLOYER, 'save_my_company', [{ name: 'Fictional Ltd', plan: 'free' }]);
  assert.deepEqual([free.awaiting_plan, free.order], [null, null]);
  assert.equal(await value(db, `select count(*)::int from public.notifications where user_id = $1 and title like 'New company to review%'`, [ADMIN]), 1);
  await rpc(db, ADMIN, 'admin_review', ['company', free.id, true, null]);

  // As the website did it before: saved first, the order made afterwards.
  await rpc(db, SEEKER, 'save_my_talent_profile', [{ full_name: 'Example Person' }]);
  await rpc(db, SEEKER, 'create_payment_order', ['talent', 'premium60', null]);
  await db.exec('alter table public.companies drop column awaiting_plan; alter table public.talent_profiles drop column awaiting_plan;');
  await db.exec(MIGRATIONS.at(-7)); await db.exec(MIGRATIONS.at(-7)); await db.exec(MIGRATIONS.at(-6));   // 15 twice, then 16
  assert.equal(await value(db, 'select awaiting_plan from public.talent_profiles'), 'premium60');
  assert.equal(await value(db, 'select awaiting_plan from public.companies'), null);
  await denied(as(db, null, 'select awaiting_plan from public.companies'));
});

test('a paid job: the owner is told to pay, administrators hear of it only when it is paid', async () => {
  const db = await makeDb();
  const r = await rpc(db, EMPLOYER, 'submit_job', [job({ plan: 'premium30' })]);
  const titles = async (who) => (await db.query(`select title from public.notifications where user_id = $1 and kind = 'review' order by created_at`, [who])).rows.map((x) => x.title);
  assert.deepEqual(await titles(EMPLOYER), ['Pay to submit your job: Accountant']);
  assert.deepEqual(await titles(ADMIN), []);
  assert.equal((await rpc(db, ADMIN, 'admin_overview')).jobs.pending, 0);
  await rpc(db, ADMIN, 'admin_confirm_payment', [r.order.id, 'WAVE-J1']);
  assert.ok((await titles(EMPLOYER)).includes('We received your job: Accountant'));
  assert.deepEqual(await titles(ADMIN), ['Paid job to review: Accountant']);
});
