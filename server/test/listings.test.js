import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browser, companyData, day, fails, jobData, liveJob, ok, setup, signedIn, talentData } from './helpers.js';
import { seed } from '../src/scripts/seed.js';
import { Company, Job, JobCredit, TalentProfile } from '../src/models/index.js';

setup();
const approve = (admin, type, id) => admin.post(`/admin/listings/${type}/${id}/review`, { decision: 'approve' });

test('a job is hidden until an administrator approves it', async () => {
  const [employer, admin, visitor] = [await signedIn('employer'), await signedIn('admin'), browser()];
  const { job } = await ok(employer.post('/jobs', jobData()), 201);
  assert.equal(job.status, 'pending');
  await fails(visitor.get(`/jobs/${job.slug}`), 404);
  await ok(employer.get(`/jobs/${job.slug}`));
  await fails(employer.post(`/admin/listings/job/${job.id}/review`, { decision: 'approve' }), 403);
  await fails(visitor.get('/admin/report'), 401);
  await ok(approve(admin, 'job', job.id));
  await fails(approve(admin, 'job', job.id), 409, 'ALREADY_REVIEWED');

  const seen = (await ok(visitor.get(`/jobs/${job.slug}`))).job;
  assert.equal(seen.open, true);
  for (const key of ['contactEmail', 'status', 'owner', 'reviewNote', 'credit']) assert.ok(!(key in seen), key);
  assert.ok((await ok(visitor.get('/jobs?q=accountant'))).items.some((j) => j.id === job.id));
  assert.equal((await ok(employer.get('/account/notifications'))).unread, 1);
  assert.equal(Math.round((await Job.findById(job.id)).expiresAt - Date.now()) <= 7 * 86_400_000, true);
});

test('protected fields and bad values are refused', async () => {
  const employer = await signedIn('employer');
  for (const extra of [{ status: 'approved' }, { owner: String(employer.user._id) }, { featured: true }, { slug: 'x' }, { price: 0 },
    { applyUrl: 'javascript:alert(1)' }, { deadline: day(-1) }, { deadline: '2027-02-31' }, { description: 'short' }, { type: 'Nonsense' }]) {
    await fails(employer.post('/jobs', jobData(extra)), 400);
  }
  assert.equal(await Job.countDocuments({ owner: employer.user._id }), 0);
  await ok(employer.post('/jobs', jobData({ deadline: day(0) })), 201); // closing today is allowed, and nothing was used up above
});

test('candidates and unconfirmed employers cannot post jobs', async () => {
  await fails((await signedIn('candidate')).post('/jobs', jobData()), 403);
  await fails((await signedIn('employer', { emailVerifiedAt: null })).post('/jobs', jobData()), 403, 'EMAIL_NOT_VERIFIED');
  await fails(browser().post('/jobs', jobData()), 401);
});

test('only one free job per employer, even when sent many times at once', async () => {
  const employer = await signedIn('employer');
  const results = await Promise.all(Array.from({ length: 6 }, () => employer.post('/jobs', jobData())));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409, 409]);
  assert.equal(await Job.countDocuments({ owner: employer.user._id }), 1);
});

test('paid posts need credit and cannot overspend it', async () => {
  const employer = await signedIn('employer');
  await fails(employer.post('/jobs', jobData({ plan: 'premium30' })), 409, 'PAYMENT_REQUIRED');
  const credit = await JobCredit.create({ user: employer.user._id, payment: employer.user._id, plan: 'premium30', total: 3 });
  const results = await Promise.all(Array.from({ length: 7 }, () => employer.post('/jobs', jobData({ plan: 'premium30' }))));
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal((await JobCredit.findById(credit._id)).used, 3);
  await fails(employer.post('/jobs', jobData({ plan: 'premium60' })), 409, 'PAYMENT_REQUIRED');
});

test('employers can change only their own listings', async () => {
  const [a, b, admin] = [await signedIn('employer'), await signedIn('employer'), await signedIn('admin')];
  const { job } = await ok(a.post('/jobs', jobData()), 201);
  const { company } = await ok(a.post('/companies', companyData()), 201);
  await fails(b.put(`/jobs/${job.id}`, jobData({ title: 'Stolen' })), 404);
  await fails(b.post(`/jobs/${job.id}/close`), 404);
  await fails(b.put(`/companies/${company.id}`, companyData()), 404);
  await fails(b.post('/jobs', jobData({ companyId: company.id })), 403);
  await ok(a.put(`/jobs/${job.id}`, jobData({ title: 'Better title', companyId: company.id })));
  await fails(a.put(`/jobs/${job.id}`, jobData({ plan: 'premium60' })), 400);
  await ok(approve(admin, 'job', job.id));
  await fails(a.put(`/jobs/${job.id}`, jobData({ title: 'Changed after approval' })), 409, 'NOT_EDITABLE');
});

test('rejecting needs a reason, and the employer can fix and resend', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const { job } = await ok(employer.post('/jobs', jobData()), 201);
  await fails(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'reject' }), 400);
  await ok(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'reject', note: 'Add the salary' }));
  const [mine] = (await ok(employer.get('/jobs/mine'))).items;
  assert.deepEqual([mine.status, mine.reviewNote], ['rejected', 'Add the salary']);
  assert.equal((await ok(employer.put(`/jobs/${job.id}`, jobData({ salary: 'D20,000' })))).job.status, 'pending');
});

test('approval applies only to the version the administrator read', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const { job } = await ok(employer.post('/jobs', jobData()), 201);
  const approveSeen = (seen) => admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'approve', seen });
  const { job: edited } = await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'Swapped text' })));
  await fails(approveSeen(job.updatedAt), 409, 'CHANGED');
  await ok(approveSeen(edited.updatedAt));
});

test('closed, expired and past-deadline jobs leave the list but keep their page', async () => {
  const [employer, admin, visitor] = [await signedIn('employer'), await signedIn('admin'), browser()];
  const job = await liveJob(employer, admin, { title: 'Closing soon' });
  const listed = async () => (await ok(visitor.get('/jobs?q=closing%20soon'))).total;
  assert.equal(await listed(), 1);
  for (const change of [{ deadline: new Date(`${day(-1)}T00:00:00Z`) }, { expiresAt: new Date(Date.now() - 1000) }, { status: 'closed' }]) {
    const { _doc: old } = await Job.findByIdAndUpdate(job.id, change);
    assert.equal(await listed(), 0);
    assert.equal((await ok(visitor.get(`/jobs/${job.slug}`))).job.open, false);
    await Job.updateOne({ _id: job.id }, { deadline: old.deadline, expiresAt: old.expiresAt, status: old.status });
  }
  await ok(employer.post(`/jobs/${job.id}/close`));
  await fails(approve(admin, 'job', job.id), 409, 'CLOSED');
});

test('search text is treated as text, and odd queries are safe', async () => {
  const visitor = browser();
  assert.equal((await ok(visitor.get('/jobs?q=.*'))).total, 0);
  await ok(visitor.get('/jobs?q[$ne]=x&category[$ne]=x')); // read as unknown names and ignored
  await fails(visitor.get('/jobs?page=0'), 400);
  await fails(visitor.get('/jobs?limit=5000'), 400);
  await fails(visitor.get('/nothing'), 404);
  await fails(browser().agent.post('/api/auth/sign-in').set('x-ghj-client', 'web').type('json').send('{bad'), 400);
});

test('a company goes back to review when it is edited', async () => {
  const [employer, admin, visitor] = [await signedIn('employer'), await signedIn('admin'), browser()];
  const { company } = await ok(employer.post('/companies', companyData()), 201);
  await fails(visitor.get(`/companies/${company.slug}`), 404);
  await ok(approve(admin, 'company', company.id));
  await ok(visitor.get(`/companies/${company.slug}`));
  const { expiresAt } = await Company.findById(company.id);
  await ok(employer.put(`/companies/${company.id}`, companyData({ name: 'New name' })));
  await fails(visitor.get(`/companies/${company.slug}`), 404);
  await ok(approve(admin, 'company', company.id));
  assert.deepEqual((await Company.findById(company.id)).expiresAt, expiresAt); // no free extension
});

test('talent contact details are shown to confirmed employers only', async () => {
  const [c, employer, unconfirmed, admin, other] = [await signedIn('candidate'), await signedIn('employer'),
    await signedIn('employer', { emailVerifiedAt: null }), await signedIn('admin'), await signedIn('candidate')];
  const { profile } = await ok(c.put('/talent/mine', talentData()));
  assert.equal((await ok(c.put('/talent/mine', talentData({ title: 'Changed' })))).profile.id, profile.id); // one profile each
  await ok(approve(admin, 'talent', profile.id));
  const see = async (who) => JSON.stringify(await ok(who.get(`/talent/${profile.slug}`)));
  for (const who of [browser(), other, unconfirmed]) assert.doesNotMatch(await see(who), /private@example|2201111111/);
  assert.match(await see(employer), /private@example/);
  assert.doesNotMatch(JSON.stringify(await ok(employer.get('/talent'))), /private@example/);
  await fails(employer.put('/talent/mine', talentData()), 403);

  await TalentProfile.updateOne({ _id: profile.id }, { expiresAt: new Date(Date.now() - 1000) });
  await fails(browser().get(`/talent/${profile.slug}`), 404);
  await ok(c.put('/talent/mine', talentData()));
  await fails(approve(admin, 'talent', profile.id), 409, 'PLAN_EXPIRED');
});

test('the seed keeps website ids and can run twice', async () => {
  const first = await seed();
  assert.equal(first.added, first.jobs + first.companies);
  assert.equal((await seed()).added, 0);
  const job = await Job.findOne({ owner: null, deadline: { $ne: null } });
  assert.equal(job.deadline.getUTCHours(), 0);
  const shown = (await ok(browser().get(`/jobs/${job.slug}`))).job;
  assert.equal(shown.canApplyHere, false);
  assert.equal(await Job.countDocuments({ owner: null, companyName: '' }), 0);
});
