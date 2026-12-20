import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTo, jobData, liveJob, ok, setup, signedIn } from './helpers.js';
import { outbox } from '../src/lib/mail.js';
import { Notification } from '../src/models/index.js';

setup();
// Emails are sent after the answer, so wait a moment before counting.
const mails = async (to) => { await new Promise((r) => setTimeout(r, 150)); return outbox.filter((m) => m.to === to); };

test('an employer gets one email a day for each job, without details of the applicants', async () => {
  const [employer, admin, a, b] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  assert.match((await mails(employer.email)).at(-1).subject, /is now live/);
  await applyTo(job, a); await applyTo(job, b);
  const sent = (await mails(employer.email)).filter((m) => m.subject.startsWith('New application'));
  assert.equal(sent.length, 1);
  assert.ok(sent[0].text.includes(`/employer/jobs/${job.id}`));
  for (const secret of [a.email, b.email, a.user.name, 'Hello']) assert.ok(!sent[0].text.includes(secret), secret);
  assert.equal(await Notification.countDocuments({ user: employer.user._id, message: /^New application/ }), 2);

  await Notification.collection.updateMany({ user: employer.user._id }, { $set: { createdAt: new Date(Date.now() - 25 * 36e5) } });
  await applyTo(job, await signedIn('candidate'));
  assert.equal((await mails(employer.email)).filter((m) => m.subject.startsWith('New application')).length, 2);
});

test('a candidate gets each step once, and never the private note', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const { application } = await applyTo(await liveJob(employer, admin), c);
  for (const status of ['reviewing', 'interview', 'interview', 'reviewing', 'interview', 'rejected']) await ok(employer.post(`/applications/${application.id}/status`, { status, note: 'private remark' }));
  const sent = await mails(c.email);
  assert.equal(sent.length, 2);
  assert.ok(sent[0].text.includes('wants to interview you'));
  assert.ok(sent.every((m) => !m.text.includes('private remark')));
});

test('people can turn these emails off, and unconfirmed or suspended ones get none', async () => {
  const [employer, admin, c] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  const { application } = await applyTo(await liveJob(employer, admin), c);
  assert.equal((await ok(c.get('/auth/me'))).user.emailNotices, true);
  assert.equal((await ok(c.patch('/account', { emailNotices: false }))).user.emailNotices, false);
  await ok(employer.post(`/applications/${application.id}/status`, { status: 'shortlisted' }));
  assert.equal((await mails(c.email)).length, 0);
  assert.equal((await ok(c.get('/account/notifications'))).unread, 1); // still in the app
  await ok(c.patch('/account', { emailNotices: true }));
  c.user.disabledAt = new Date(); await c.user.save();
  await ok(employer.post(`/applications/${application.id}/status`, { status: 'offered' }));
  assert.equal((await mails(c.email)).length, 0);
});

test('a rejected listing is explained by email, and a title cannot break the subject line', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const { job } = await ok(employer.post('/jobs', jobData({ title: 'Two\r\nBcc: lines' })), 201);
  await ok(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'reject', note: 'Add the salary' }));
  const [mail] = await mails(employer.email);
  assert.ok(mail.text.includes('Reason: Add the salary'));
  assert.ok(!/[\r\n]/.test(mail.subject));
});
