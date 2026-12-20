import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDF, applyTo, browser, companyData, fails, liveJob, ok, setup, signedIn, talentData, uploadCv } from './helpers.js';
import { Application, Company, Job, JobCredit, Payment, TalentProfile } from '../src/models/index.js';
import { seed } from '../src/scripts/seed.js';

setup();

test('apply, review and follow an application', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { application, cv } = await applyTo(job, c);
  assert.equal((await ok(c.get(`/jobs/${job.slug}`))).applied, true);
  await fails(c.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 409, 'ALREADY_APPLIED');

  const { items } = await ok(employer.get(`/applications/received/${job.id}`));
  assert.equal(items[0].candidate.email, c.email);
  await ok(employer.post(`/applications/${application.id}/status`, { status: 'shortlisted', note: 'Secret note' }));
  const mine = await ok(c.get('/applications/mine'));
  assert.equal(mine.items[0].status, 'shortlisted');
  assert.ok(!JSON.stringify(mine).includes('Secret note'));
  assert.match((await ok(c.get('/account/notifications'))).items[0].message, /shortlisted/);
  await fails(employer.post(`/applications/${application.id}/status`, { status: 'withdrawn' }), 400);

  await ok(c.post(`/applications/${application.id}/withdraw`));
  assert.equal((await ok(employer.get(`/applications/received/${job.id}`))).items.length, 0);
  await fails(employer.get(`/cvs/${cv.id}`), 404);
  await fails(employer.post(`/applications/${application.id}/status`, { status: 'hired' }), 409, 'WITHDRAWN');
  await ok(c.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 201); // applying again is allowed
  assert.equal(await Application.countDocuments({ job: job.id }), 1);
});

test('other people cannot read or change an application or its CV', async () => {
  const [employer, rival, admin, c, other] = [await signedIn('employer'), await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { application, cv } = await applyTo(job, c);
  await fails(rival.get(`/applications/received/${job.id}`), 404);
  await fails(rival.post(`/applications/${application.id}/status`, { status: 'hired' }), 404);
  await fails(other.post(`/applications/${application.id}/withdraw`), 404);
  await fails(other.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 404); // someone else's CV
  await fails(other.del(`/cvs/${cv.id}`), 404);
  for (const who of [rival, other, admin]) await fails(who.get(`/cvs/${cv.id}`), 404);
  await fails(browser().get(`/cvs/${cv.id}`), 401);

  const file = await employer.get(`/cvs/${cv.id}`).buffer(true).parse((res, done) => {
    const parts = []; res.on('data', (d) => parts.push(d)); res.on('end', () => done(null, Buffer.concat(parts)));
  });
  assert.deepEqual(file.body, PDF);
  assert.equal(file.headers['content-disposition'], 'attachment; filename="my cv.pdf"');
  assert.equal(file.headers['x-content-type-options'], 'nosniff');
  assert.match(file.headers['cache-control'], /no-store/);
});

test('only real PDF and Word files up to 5 MB are accepted', async () => {
  const c = await signedIn('candidate');
  await fails(uploadCv(c, Buffer.from('<script>alert(1)</script>'), 'cv.pdf'), 400, 'BAD_FILE_TYPE');
  await fails(uploadCv(c, Buffer.from('PK\x03\x04 some other zip'), 'cv.docx'), 400, 'BAD_FILE_TYPE');
  await fails(uploadCv(c, Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)])), 413, 'FILE_TOO_LARGE');
  const { cv } = await ok(uploadCv(c, PDF, '../../"evil\r\n.html.pdf'), 201);
  assert.match(cv.name, /^[\w .-]+\.pdf$/);
  for (let i = 0; i < 4; i++) await ok(uploadCv(c), 201);
  await fails(uploadCv(c), 409, 'CV_LIMIT');
  await ok(c.del(`/cvs/${cv.id}`), 204);
  await fails(uploadCv(await signedIn('employer')), 403);
});

test('closed jobs and jobs from other websites do not take applications here', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { cv } = await ok(uploadCv(c), 201);
  await ok(employer.post(`/jobs/${job.id}/close`));
  await fails(c.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 409, 'JOB_CLOSED');
  await seed();
  const external = await Job.findOneAndUpdate({ owner: null }, { deadline: null });
  await fails(c.post(`/applications/jobs/${external._id}`, { cvId: cv.id }), 409, 'APPLY_EXTERNALLY');
});

test('a CV in an active application cannot be deleted, and double clicks apply once', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { cv } = await ok(uploadCv(c), 201);
  const results = await Promise.all([1, 2, 3].map(() => c.post(`/applications/jobs/${job.id}`, { cvId: cv.id })));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  await fails(c.del(`/cvs/${cv.id}`), 409, 'CV_IN_USE');
});

/* ── Payments ── */
test('the server sets the price, and users cannot confirm payments', async () => {
  const [employer, c] = [await signedIn('employer'), await signedIn('candidate')];
  await fails(employer.post('/payments/orders', { listingType: 'job', plan: 'premium30', amount: 1 }), 400);
  await fails(employer.post('/payments/orders', { listingType: 'job', plan: 'free' }), 400);
  await fails(c.post('/payments/orders', { listingType: 'job', plan: 'premium30' }), 403);
  const { payment } = await ok(employer.post('/payments/orders', { listingType: 'job', plan: 'premium60' }), 201);
  assert.deepEqual([payment.amount, payment.currency, payment.status], [5000, 'GMD', 'pending']);
  assert.equal((await ok(employer.post('/payments/orders', { listingType: 'job', plan: 'premium60' }), 201)).payment.id, payment.id);
  await fails(employer.post(`/admin/payments/${payment.id}/confirm`, { reference: 'FAKE' }), 403);
  assert.equal((await ok(employer.get('/payments/mine'))).credits.length, 0);
});

test('a payment unlocks its plan exactly once', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const order = async (plan) => (await ok(employer.post('/payments/orders', { listingType: 'job', plan }), 201)).payment.id;
  const id = await order('premium30');
  const results = await Promise.all([1, 2, 3, 4].map((n) => admin.post(`/admin/payments/${id}/confirm`, { reference: `REF-${n}` })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409, 409]);
  assert.deepEqual((await ok(employer.get('/payments/mine'))).credits.map((x) => x.left), [5]);

  const used = (await Payment.findById(id)).reference;
  const second = await order('premium60');
  await fails(admin.post(`/admin/payments/${second}/confirm`, { reference: used }), 409, 'DUPLICATE_REFERENCE');
  assert.equal((await Payment.findById(second)).status, 'pending');
  assert.equal(await JobCredit.countDocuments({ user: employer.user._id }), 1);
  await ok(admin.post(`/admin/payments/${second}/cancel`));
  await fails(admin.post(`/admin/payments/${second}/confirm`, { reference: 'LATE' }), 409, 'ALREADY_PROCESSED');
});

test('paid company and talent plans update the right listing', async () => {
  const [employer, rival, admin, c] = [await signedIn('employer'), await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const { company } = await ok(employer.post('/companies', companyData()), 201);
  const { profile } = await ok(c.put('/talent/mine', talentData()));
  await fails(rival.post('/payments/orders', { listingType: 'company', plan: 'premium30', listingId: company.id }), 404);
  const days = (d) => Math.round((d - Date.now()) / 86_400_000);

  let { payment } = await ok(employer.post('/payments/orders', { listingType: 'company', plan: 'premium60', listingId: company.id }), 201);
  await ok(admin.post(`/admin/payments/${payment.id}/confirm`, { reference: 'CO-1' }));
  assert.equal((await Company.findById(company.id)).status, 'pending'); // paying does not skip review
  await ok(admin.post(`/admin/listings/company/${company.id}/review`, { decision: 'approve' }));
  const paid = await Company.findById(company.id);
  assert.deepEqual([paid.featured, days(paid.expiresAt)], [true, 365]);
  assert.equal((await ok(employer.get('/payments/mine'))).credits[0].left, 10);

  await ok(admin.post(`/admin/listings/talent/${profile.id}/review`, { decision: 'approve' }));
  ({ payment } = await ok(c.post('/payments/orders', { listingType: 'talent', plan: 'premium30', listingId: profile.id }), 201));
  assert.equal(payment.amount, 500);
  await ok(admin.post(`/admin/payments/${payment.id}/confirm`, { reference: 'TA-1' }));
  assert.equal(days((await TalentProfile.findById(profile.id)).expiresAt), 30);
});

test('the admin report and audit log match what happened', async () => {
  const admin = await signedIn('admin');
  const report = await ok(admin.get('/admin/report'));
  const paid = await Payment.find({ status: 'paid' });
  assert.equal(report.payments.total, paid.reduce((n, p) => n + p.amount, 0));
  assert.equal(report.applications.submitted, await Application.countDocuments({ status: 'submitted' }));
  assert.ok((await ok(admin.get('/admin/audit'))).items.some((a) => a.action === 'payment.confirm'));
  for (const path of ['/admin/users?q=candidate', '/admin/payments?status=paid', '/admin/listings/job?status=pending']) await ok(admin.get(path));
  await fails(admin.get('/admin/listings/constructor'), 404);
});
