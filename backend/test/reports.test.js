// Reported content, deleting jobs and companies, and the administrators' recruitment statistics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTo, browser, companyData, fails, liveJob, ok, setup, signedIn } from './helpers.js';
import { Application, AuditLog, Company, Job, Notification, Report, SavedJob } from '../src/models/index.js';

setup();
const report = (who, job, over = {}) => who.post('/reports', { targetType: 'job', targetId: job.id, reason: 'scam', details: 'Asks for a fee to apply.', ...over });

test('people report a listing once, and can change or take back their report until it is decided', async () => {
  const [employer, admin, candidate, other] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { report: made } = await ok(report(candidate, job), 201);
  assert.equal(made.targetName, `${job.title} at ${job.companyName}`);
  await fails(report(candidate, job, { reason: 'wrong' }), 409, 'ALREADY_REPORTED');
  await fails(report(employer, job), 409, 'OWN_LISTING');
  await fails(report(browser(), job), 401);
  await fails(report(candidate, job, { reason: 'boring' }), 400);
  await fails(report(candidate, { id: '0'.repeat(24) }), 404);

  assert.equal((await ok(candidate.put(`/reports/${made.id}`, { reason: 'wrong', details: 'The deadline is wrong.' }))).report.reason, 'wrong');
  await fails(other.put(`/reports/${made.id}`, { reason: 'other' }), 404); // someone else's
  await fails(other.del(`/reports/${made.id}`), 404);
  assert.equal((await ok(candidate.get('/reports'))).total, 1);
  await ok(candidate.del(`/reports/${made.id}`), 204);
  assert.equal((await ok(candidate.get('/reports'))).total, 0);
});

test('a listing in review or not yet published cannot be reported', async () => {
  const [employer, candidate] = [await signedIn('employer'), await signedIn('candidate')];
  const { company } = await ok(employer.post('/companies', companyData()), 201);
  await fails(candidate.post('/reports', { targetType: 'company', targetId: company.id, reason: 'wrong' }), 404);
});

test('an administrator takes a reported job down, and every report about it is settled', async () => {
  const [employer, admin, a, b] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { report: first } = await ok(report(a, job), 201);
  await ok(report(b, job, { reason: 'offensive' }), 201);
  await fails(a.get('/admin/reports'), 403);
  const list = await ok(admin.get('/admin/reports?status=open'));
  assert.deepEqual([list.total, list.items[0].openReports, list.items[0].link], [2, 2, `/job/${job.slug}`]);
  assert.equal((await ok(admin.get('/admin/report'))).openReports, 2);

  await fails(admin.post(`/admin/reports/${first.id}`, { status: 'resolved', takeDown: true }), 400); // a reason is needed
  const { report: decided } = await ok(admin.post(`/admin/reports/${first.id}`, { status: 'resolved', note: 'It asks applicants for money.', takeDown: true }));
  assert.equal(decided.takenDown, true);
  await fails(browser().get(`/jobs/${job.slug}`), 404);
  assert.equal(await Report.countDocuments({ status: 'open' }), 0);
  assert.ok(await Notification.exists({ user: employer.user._id, message: /taken down after a report: It asks applicants for money/ }));
  assert.ok(await AuditLog.exists({ action: 'report.decide' }));
  await fails(admin.post(`/admin/reports/${first.id}`, { status: 'dismissed', note: 'again' }), 409, 'ALREADY_DECIDED');
  await fails(a.put(`/reports/${first.id}`, { reason: 'other' }), 404); // decided reports cannot be changed
});

test('employers delete their own jobs and companies; applicants keep their history', async () => {
  const [employer, admin, candidate, stranger] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('employer')];
  const job = await liveJob(employer, admin);
  const { application } = await applyTo(job, candidate);
  await ok(candidate.post('/saved-jobs', { slugs: [job.slug] }));
  assert.equal(await SavedJob.countDocuments({ job: job.id }), 1);
  await fails(stranger.del(`/jobs/${job.id}`), 404);
  await fails(candidate.del(`/jobs/${job.id}`), 403);
  await ok(employer.del(`/jobs/${job.id}`), 204);
  assert.equal(await Job.countDocuments({ _id: job.id }), 0);
  assert.equal(await SavedJob.countDocuments({ job: job.id }), 0);
  const kept = await Application.findById(application.id);
  assert.deepEqual([kept.status, kept.jobTitle, kept.history.at(-1).note], ['rejected', job.title, 'The employer deleted this job']);

  const { company } = await ok(employer.post('/companies', companyData()), 201);
  await Job.create({ slug: 'kept-job', title: 'Kept', companyName: company.name, company: company.id, owner: employer.user._id });
  await fails(stranger.del(`/companies/${company.id}`), 404);
  await ok(employer.del(`/companies/${company.id}`), 204);
  assert.equal(await Company.countDocuments({ _id: company.id }), 0);
  assert.deepEqual((await Job.findOne({ slug: 'kept-job' })).toObject().company, null);
});

test('the statistics count jobs, applications and outcomes by month, with no personal details', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const before = await ok(admin.get('/admin/statistics?months=3'));
  const job = await liveJob(employer, admin, { category: 'Statistics Test' });
  const people = await Promise.all([1, 2, 3].map(() => signedIn('candidate')));
  const apps = [];
  for (const p of people) apps.push((await applyTo(job, p)).application);
  await ok(employer.post(`/applications/${apps[0].id}/status`, { status: 'hired' }));
  await ok(employer.post(`/applications/${apps[1].id}/status`, { status: 'rejected' }));

  const s = await ok(admin.get('/admin/statistics?months=3'));
  assert.equal(s.trend.length, 3);
  const now = s.trend.at(-1);
  const was = before.trend.at(-1);
  assert.deepEqual([now.applications - was.applications, now.hires - was.hires, now.jobsApproved - was.jobsApproved], [3, 1, 1]);
  assert.equal(s.outcomes.hired - before.outcomes.hired, 1);
  assert.ok(s.totals.hireRate > 0 && s.totals.daysToHire >= 0);
  assert.deepEqual(s.categories.find((c) => c.category === 'Statistics Test'), { category: 'Statistics Test', jobs: 1, applications: 3, hired: 1 });
  const text = JSON.stringify(s);
  for (const p of people) assert.ok(!text.includes(p.email) && !text.includes(p.user.name));
  await fails(admin.get('/admin/statistics?months=5'), 400);
  await fails(employer.get('/admin/statistics'), 403);
});
