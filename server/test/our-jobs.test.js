// Jobs that an administrator adds for GamHub Jobs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browser, companyData, day, fails, jobData, ok, setup, signedIn } from './helpers.js';
import { seed } from '../src/scripts/seed.js';
import { AuditLog, Job } from '../src/models/index.js';

setup();
const ourJob = ({ contactEmail, plan, ...rest } = {}) => {
  const { contactEmail: _c, plan: _p, ...base } = jobData();
  return { ...base, applyInfo: 'Send your CV to the employer.', ...rest };
};

test('an administrator adds a job, and it is live at once without a plan limit', async () => {
  const [admin, visitor] = [await signedIn('admin'), browser()];
  const { job } = await ok(admin.post('/admin/jobs', ourJob({ title: 'Made-up Librarian', featured: true })), 201);
  assert.deepEqual([job.status, job.ours, job.expiresAt, job.open], ['approved', true, null, true]);
  const { items } = await ok(visitor.get('/jobs?q=librarian'));
  assert.equal(items[0].featured, true);
  assert.equal(items[0].canApplyHere, false); // people apply to the employer directly
  assert.ok(await AuditLog.exists({ action: 'job.add', targetId: job.id, actor: admin.user._id }));
  // Not tied to the administrator's account, so it stays if that account goes.
  assert.equal((await Job.findById(job.id)).owner, null);
});

test('only administrators can do this', async () => {
  const { job } = await ok((await signedIn('admin')).post('/admin/jobs', ourJob()), 201);
  for (const [who, status] of [[browser(), 401], [await signedIn('employer'), 403], [await signedIn('candidate'), 403]]) {
    await fails(who.post('/admin/jobs', ourJob()), status);
    await fails(who.put(`/admin/jobs/${job.id}`, ourJob()), status);
    await fails(who.post(`/admin/jobs/${job.id}/open`, { open: false }), status);
    await fails(who.get(`/admin/jobs/${job.id}`), status);
    await fails(who.get('/admin/company-names'), status);
  }
});

test('bad values are refused, with the field named', async () => {
  const admin = await signedIn('admin');
  const before = await Job.countDocuments();
  for (const [field, extra] of [['applyInfo', { applyInfo: '', applyUrl: '' }], ['deadline', { deadline: day(-1) }], ['deadline', { deadline: 'soon' }],
    ['applyUrl', { applyUrl: 'javascript:alert(1)' }], ['title', { title: '' }], ['owner', { owner: String(admin.user._id) }], ['slug', { slug: 'x' }], ['status', { status: 'closed' }]]) {
    const error = await fails(admin.post('/admin/jobs', ourJob(extra)), 400);
    assert.ok(error.details.some((d) => d.field === field), `${field}: ${JSON.stringify(error)}`);
  }
  await fails(admin.post('/admin/jobs', ourJob({ companyId: 'a'.repeat(24) })), 404);
  assert.equal(await Job.countDocuments(), before);
});

test('editing keeps the address, and an older page cannot overwrite newer text', async () => {
  const [admin, visitor, employer] = [await signedIn('admin'), browser(), await signedIn('employer')];
  const { company } = await ok(employer.post('/companies', companyData({ name: 'Linked Ltd' })), 201);
  assert.ok((await ok(admin.get('/admin/company-names'))).items.some((c) => c.id === company.id));
  const { job } = await ok(admin.post('/admin/jobs', ourJob({ salary: 'D10,000' })), 201);
  const { job: edited } = await ok(admin.put(`/admin/jobs/${job.id}`, ourJob({ title: 'Corrected title', salary: '', deadline: '', companyId: company.id, seen: job.updatedAt })));
  assert.deepEqual([edited.slug, edited.salary, edited.deadline, edited.companyId], [job.slug, '', null, company.id]);
  await fails(admin.put(`/admin/jobs/${job.id}`, ourJob({ title: 'Old page', seen: job.updatedAt })), 409, 'CHANGED');
  assert.equal((await ok(visitor.get(`/jobs/${job.slug}`))).job.title, 'Corrected title');
});

test('a job can be closed and opened again, and an old one corrected', async () => {
  const [admin, visitor] = [await signedIn('admin'), browser()];
  const { job } = await ok(admin.post('/admin/jobs', ourJob({ title: 'Made-up Gardener' })), 201);
  const listed = async () => (await ok(visitor.get('/jobs?q=gardener'))).total;
  await ok(admin.post(`/admin/jobs/${job.id}/open`, { open: false }));
  await fails(admin.post(`/admin/jobs/${job.id}/open`, { open: false }), 409);
  assert.equal(await listed(), 0);
  assert.equal((await ok(visitor.get(`/jobs/${job.slug}`))).job.open, false);
  await ok(admin.post(`/admin/jobs/${job.id}/open`, { open: true }));
  assert.equal(await listed(), 1);

  await Job.updateOne({ _id: job.id }, { deadline: new Date(`${day(-3)}T00:00:00Z`) });
  await ok(admin.put(`/admin/jobs/${job.id}`, ourJob({ title: 'Made-up Gardener, corrected', deadline: day(-3) })));
  await fails(admin.put(`/admin/jobs/${job.id}`, ourJob({ deadline: day(-2) })), 400);
  assert.equal(await listed(), 0);
  await ok(admin.put(`/admin/jobs/${job.id}`, ourJob({ title: 'Made-up Gardener', deadline: day(5) }))); // a new date opens it again
  assert.equal(await listed(), 1);
});

test("an employer's job cannot be changed this way", async () => {
  const [admin, employer] = [await signedIn('admin'), await signedIn('employer')];
  const { job } = await ok(employer.post('/jobs', jobData()), 201);
  await fails(admin.get(`/admin/jobs/${job.id}`), 404);
  await fails(admin.put(`/admin/jobs/${job.id}`, ourJob()), 404);
  await fails(admin.post(`/admin/jobs/${job.id}/open`, { open: false }), 409);
  const saved = await Job.findById(job.id);
  assert.deepEqual([saved.status, saved.title], ['pending', job.title]);
  assert.equal((await ok(admin.get('/admin/listings/job?status=pending'))).items.find((j) => j.id === job.id).ours, false);
});

test('every job copied from the website can be opened and saved in the form', async () => {
  const admin = await signedIn('admin');
  await seed();
  const FIELDS = ['title', 'companyName', 'location', 'category', 'type', 'salary', 'experience', 'description', 'requirements', 'perks', 'applyInfo', 'applyUrl', 'featured'];
  const jobs = (await Job.find({ owner: null })).filter((j) => !j.slug.startsWith('test-') && !j.slug.startsWith('made-up') && !j.slug.startsWith('corrected'));
  assert.ok(jobs.length >= 10);
  for (const { id } of jobs) {
    const { job } = await ok(admin.get(`/admin/jobs/${id}`));
    const { job: saved } = await ok(admin.put(`/admin/jobs/${id}`, { ...Object.fromEntries(FIELDS.map((k) => [k, job[k]])), deadline: job.deadline?.slice(0, 10) ?? '',
      ...(job.companyId && { companyId: job.companyId }), seen: job.updatedAt }));
    assert.deepEqual({ ...saved, updatedAt: 0 }, { ...job, updatedAt: 0 });
  }
});
