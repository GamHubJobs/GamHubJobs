// What the public can see must always be something an administrator approved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browser, companyData, fails, jobData, liveJob, ok, setup, signedIn } from './helpers.js';
import { Company, Job } from '../src/models/index.js';

setup();

test('closing a job that was taken down does not publish it again', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const job = await liveJob(employer, admin);
  await ok(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'reject', note: 'Not a real job' }));
  await fails(browser().get(`/jobs/${job.slug}`), 404);
  await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'Text nobody has checked' })));
  await ok(employer.post(`/jobs/${job.id}/close`));
  await fails(browser().get(`/jobs/${job.slug}`), 404);
  assert.equal((await Job.findById(job.id)).status, 'closed');
});

test('closing a live job keeps its page', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const job = await liveJob(employer, admin);
  await ok(employer.post(`/jobs/${job.id}/close`));
  assert.equal((await ok(browser().get(`/jobs/${job.slug}`))).job.open, false);
});

test('an edit saved while an administrator approves is never published unread', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const { company } = await ok(employer.post('/companies', companyData()), 201);
  // The approval lands after the edit has loaded the company and before it is saved.
  const original = Company.findOne;
  Company.findOne = function (...args) {
    Company.findOne = original;
    return original.apply(this, args).then(async (doc) => { await Company.updateOne({ _id: doc._id }, { status: 'approved', approvedAt: new Date() }); return doc; });
  };
  try { await ok(employer.put(`/companies/${company.id}`, companyData({ name: 'Unread Ltd' }))); } finally { Company.findOne = original; }
  const saved = await Company.findById(company.id);
  assert.deepEqual([saved.name, saved.status], ['Unread Ltd', 'pending']);
});

test('public answers never include private fields', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const { company } = await ok(employer.post('/companies', companyData()), 201);
  await ok(admin.post(`/admin/listings/company/${company.id}/review`, { decision: 'approve' }));
  const job = await liveJob(employer, admin, { companyId: company.id, contactEmail: 'hidden-contact@example.test' });
  for (const path of ['/jobs', '/jobs/index', '/jobs/filters', `/jobs/${job.slug}`, '/companies', `/companies/${company.slug}`, '/talent', '/payments/plans', '/health']) {
    const text = JSON.stringify((await browser().get(path)).body);
    for (const secret of ['hidden-contact', employer.email, String(employer.user._id), 'reviewNote', 'passwordHash', '"owner"', '"hidden"']) {
      assert.ok(!text.includes(secret), `${path} shows ${secret}`);
    }
  }
});

test('every private address refuses visitors', async () => {
  const id = '0123456789abcdef01234567';
  for (const [method, path] of [['get', '/cvs'], ['post', '/cvs'], ['get', `/cvs/${id}`], ['del', `/cvs/${id}`], ['get', '/applications/mine'], ['get', `/applications/received/${id}`],
    ['post', `/applications/jobs/${id}`], ['post', `/applications/${id}/status`], ['get', '/documents/cv'], ['get', '/documents/letters'], ['get', '/practice'], ['get', `/practice/${id}`],
    ['get', '/payments/mine'], ['post', '/payments/orders'], ['get', '/account/notifications'], ['patch', '/account'], ['post', '/account/delete'], ['get', '/jobs/mine'], ['post', '/jobs'],
    ['get', '/companies/mine'], ['post', '/companies'], ['get', '/talent/mine'], ['put', '/talent/mine'], ['get', '/admin/report'], ['get', '/admin/users'], ['get', '/admin/audit'], ['get', '/admin/payments'],
    ['post', `/admin/payments/${id}/confirm`], ['post', `/admin/users/${id}/status`], ['post', `/admin/listings/job/${id}/review`]]) {
    await fails(browser()[method](path), 401);
  }
});

test('candidates and employers cannot use any administrator address', async () => {
  const id = '0123456789abcdef01234567';
  for (const who of [await signedIn('candidate'), await signedIn('employer')]) {
    for (const path of ['/admin/report', '/admin/users', '/admin/audit', '/admin/payments', '/admin/listings/job']) await fails(who.get(path), 403);
    for (const path of [`/admin/payments/${id}/confirm`, `/admin/payments/${id}/cancel`, `/admin/users/${id}/status`, `/admin/listings/job/${id}/review`]) await fails(who.post(path, {}), 403);
  }
});
