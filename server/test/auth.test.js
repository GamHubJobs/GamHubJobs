import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, applyTo, browser, companyData, fails, jobData, lastMail, liveJob, mailToken, ok, setup, signedIn, talentData } from './helpers.js';
import { assertProductionConfig } from '../src/config.js';
import { listCvs } from '../src/lib/files.js';
import { Application, AuditLog, Company, FreeUsage, Job, Notification, Payment, Session, TalentProfile, User } from '../src/models/index.js';

setup();
const person = { name: 'Awa Test', email: 'awa@example.test', password: PASSWORD, role: 'candidate' };

test('sign up, confirm the email once, sign in and sign out', async () => {
  const b = browser();
  await ok(b.post('/auth/sign-up', person), 201);
  const token = mailToken(person.email);
  const res = await b.post('/auth/sign-in', { email: ' AWA@example.test ', password: PASSWORD });
  assert.equal(res.body.user.emailVerified, false);
  assert.match(res.headers['set-cookie'][0], /HttpOnly; SameSite=Lax/);
  assert.ok(!JSON.stringify(res.body).includes('scrypt'));
  await fails(b.put('/talent/mine', talentData()), 403, 'EMAIL_NOT_VERIFIED');
  await ok(b.post('/auth/verify-email', { token }));
  await fails(b.post('/auth/verify-email', { token }), 400, 'BAD_TOKEN');
  assert.equal((await ok(b.get('/auth/me'))).user.emailVerified, true);
  await ok(b.post('/auth/sign-out'), 204);
  assert.equal((await ok(b.get('/auth/me'))).user, null);
});

test('an existing email gets the same reply, and the account is not changed', async () => {
  const b = browser();
  const again = await b.post('/auth/sign-up', { ...person, password: 'another password', name: 'Attacker' });
  const fresh = await b.post('/auth/sign-up', { ...person, email: 'new@example.test' });
  assert.deepEqual([again.status, again.body], [fresh.status, fresh.body]);
  assert.match(lastMail(person.email).subject, /already have/);
  assert.equal((await User.findOne({ email: person.email })).name, person.name);
  await ok(b.post('/auth/sign-in', { email: person.email, password: PASSWORD }));
});

test('nobody can make themselves an administrator or confirmed', async () => {
  const b = browser();
  await fails(b.post('/auth/sign-up', { ...person, email: 'x@example.test', role: 'admin' }), 400);
  await fails(b.post('/auth/sign-up', { ...person, email: 'x@example.test', emailVerifiedAt: '2020-01-01' }), 400);
  const c = await signedIn('candidate');
  await fails(c.patch('/account', { role: 'admin' }), 400);
  await fails(c.patch('/account', { name: 'A', emailVerifiedAt: '2020-01-01' }), 400);
  assert.equal((await User.findById(c.user._id)).role, 'candidate');
});

test('wrong passwords and database operators are refused', async () => {
  const b = browser();
  const wrong = await fails(b.post('/auth/sign-in', { email: person.email, password: 'nope nope' }), 401, 'BAD_CREDENTIALS');
  const unknown = await fails(b.post('/auth/sign-in', { email: 'nobody@example.test', password: 'nope nope' }), 401, 'BAD_CREDENTIALS');
  assert.deepEqual(wrong, unknown);
  await fails(b.post('/auth/sign-in', { email: { $ne: null }, password: { $ne: null } }), 400);
  await fails(b.post('/auth/reset-password', { token: { $ne: null }, password: PASSWORD }), 400);
});

test('resetting a password works once and signs out every device', async () => {
  const c = await signedIn('candidate');
  await ok(c.post('/auth/forgot-password', { email: c.email }));
  const token = mailToken(c.email);
  const results = await Promise.all([1, 2].map(() => browser().post('/auth/reset-password', { token, password: 'a new password' })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  assert.equal((await ok(c.get('/auth/me'))).user, null);
  await fails(c.post('/auth/sign-in', { email: c.email, password: PASSWORD }), 401);
  await ok(c.post('/auth/sign-in', { email: c.email, password: 'a new password' }));
  await ok(c.post('/auth/forgot-password', { email: 'nobody@example.test' }));
  assert.equal(lastMail('nobody@example.test'), undefined);
});

test('a confirmation link cannot be used to reset a password', async () => {
  const b = browser();
  await ok(b.post('/auth/sign-up', { ...person, email: 'mixed@example.test' }), 201);
  await fails(b.post('/auth/reset-password', { token: mailToken('mixed@example.test'), password: PASSWORD }), 400, 'BAD_TOKEN');
});

test('changing a password needs the current one and signs out other devices', async () => {
  const c = await signedIn('candidate');
  const other = browser();
  await ok(other.post('/auth/sign-in', { email: c.email, password: PASSWORD }));
  await fails(c.post('/account/password', { currentPassword: 'wrong one', newPassword: 'a new password' }), 403);
  await ok(c.post('/account/password', { currentPassword: PASSWORD, newPassword: 'a new password' }));
  assert.ok((await ok(c.get('/auth/me'))).user);
  assert.equal((await ok(other.get('/auth/me'))).user, null);
});

test('requests from other websites are blocked', async () => {
  const c = await signedIn('candidate');
  await fails(c.agent.patch('/api/account').send({ name: 'Changed' }), 403, 'CSRF');
  await fails(c.patch('/account', { name: 'Changed' }).set('Origin', 'https://evil.example'), 403, 'CSRF');
  await ok(c.patch('/account', { name: 'Changed' }).set('Origin', 'http://localhost:5180'));
});

test('a suspended account loses access immediately', async () => {
  const c = await signedIn('candidate'); const admin = await signedIn('admin');
  await ok(admin.post(`/admin/users/${c.user._id}/status`, { disabled: true }));
  await fails(c.get('/applications/mine'), 401);
  await fails(c.post('/auth/sign-in', { email: c.email, password: PASSWORD }), 403, 'ACCOUNT_DISABLED');
  await fails(admin.post(`/admin/users/${admin.user._id}/status`, { disabled: true }), 400);
});

test('deleting a candidate removes their data and nobody else\'s', async () => {
  const [admin, employer, c, other] = await Promise.all(['admin', 'employer', 'candidate', 'candidate'].map((r) => signedIn(r)));
  const job = await liveJob(employer, admin);
  const { cv } = await applyTo(job, c); await applyTo(job, other);
  await ok(c.put('/talent/mine', talentData()));
  await fails(c.post('/account/delete', { password: 'wrong one', confirm: 'DELETE' }), 403);
  await fails(c.post('/account/delete', { password: PASSWORD, confirm: 'yes' }), 400);
  await ok(c.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' }));

  const user = c.user._id;
  for (const [M, q] of [[User, { _id: user }], [Session, { user }], [Application, { candidate: user }], [TalentProfile, { owner: user }], [Notification, { user }]]) {
    assert.equal(await M.countDocuments(q), 0, M.modelName);
  }
  assert.equal((await listCvs(user)).length, 0);
  await fails(employer.get(`/cvs/${cv.id}`), 404);
  assert.equal((await ok(employer.get(`/applications/received/${job.id}`))).items.length, 1);
  assert.ok(await User.exists({ _id: other.user._id }));
  assert.ok(!JSON.stringify(await AuditLog.find({ action: 'account.delete' })).includes(c.email));
});

test('deleting an employer removes listings but keeps candidate history and payment records', async () => {
  const [admin, employer, c] = await Promise.all(['admin', 'employer', 'candidate'].map((r) => signedIn(r)));
  const job = await liveJob(employer, admin); await applyTo(job, c);
  await ok(employer.post('/companies', companyData()), 201);
  const { payment } = await ok(employer.post('/payments/orders', { listingType: 'job', plan: 'premium30' }), 201);
  await ok(admin.post(`/admin/payments/${payment.id}/confirm`, { reference: 'DEL-1' }));
  await ok(employer.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' }));
  for (const M of [Job, Company]) assert.equal(await M.countDocuments({ owner: employer.user._id }), 0);
  assert.equal(await FreeUsage.countDocuments({ user: employer.user._id }), 0);
  const kept = await Payment.findById(payment.id);
  assert.deepEqual([kept.user, kept.status, kept.amount], [null, 'paid', 2500]);
  const [mine] = (await ok(c.get('/applications/mine'))).items;
  assert.deepEqual([mine.jobTitle, mine.status], [jobData().title, 'rejected']);
});

test('the last administrator cannot be deleted, even when two leave at once', async () => {
  await User.deleteMany({ role: 'admin' });
  const pair = [await signedIn('admin'), await signedIn('admin')];
  const results = await Promise.all(pair.map((a) => a.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await User.countDocuments({ role: 'admin' }), 1);
});

test('a production server refuses to start with missing settings', () => {
  assert.throws(() => assertProductionConfig({ production: true, mongoUri: '', smtpUrl: '', appUrl: 'http://x' }), /MONGODB_URI, SMTP_URL, APP_URL/);
});
