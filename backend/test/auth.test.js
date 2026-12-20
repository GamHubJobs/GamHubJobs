import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, applyTo, browser, companyData, fails, jobData, lastMail, liveJob, mailToken, ok, setup, signedIn, talentData, uploadCv } from './helpers.js';
import { assertConfig, configProblems, readConfig } from '../src/config.js';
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

const HOSTED = { NODE_ENV: 'production', APP_ENV: 'staging', APP_URL: 'https://staging.example.org', TRUST_PROXY: '1', ACCEPT_UNSCANNED_CVS: 'true', TWO_FACTOR_KEY: Buffer.alloc(32, 7).toString('base64'),
  MONGODB_URI: 'mongodb+srv://user:made-up-secret@cluster.example.org/gamhub_staging', SMTP_URL: 'smtps://mail.example.org', MAIL_FROM: 'GamHub Jobs <jobs@example.org>' };
test('a hosted server refuses to start with missing or mixed-up settings', () => {
  const problems = (change, base = HOSTED) => configProblems(readConfig({ ...base, ...change }));
  assert.deepEqual(problems({}), []);
  // Both owner policies are off unless someone turns them on.
  assert.equal(readConfig({}).cvAccessMonths, 0);
  assert.equal(readConfig({}).contactPolicy, 'confirmed-email');
  assert.deepEqual(problems({ APP_ENV: 'production', MONGODB_URI: HOSTED.MONGODB_URI.replace('_staging', '') }), []);
  for (const [change, text] of [
    [{ MONGODB_URI: '' }, /MONGODB_URI/], [{ SMTP_URL: '' }, /SMTP_URL/], [{ MAIL_FROM: '' }, /MAIL_FROM/], [{ TRUST_PROXY: '' }, /TRUST_PROXY/],
    [{ APP_URL: 'http://staging.example.org' }, /APP_URL/], [{ APP_URL: 'https://staging.example.org/app' }, /APP_URL/], [{ APP_URL: '' }, /APP_URL/],
    [{ TWO_FACTOR_KEY: '' }, /TWO_FACTOR_KEY/], [{ TWO_FACTOR_KEY: 'c2hvcnQ=' }, /TWO_FACTOR_KEY/],
    [{ CV_ACCESS_MONTHS: 'six' }, /CV_ACCESS_MONTHS/], [{ CV_ACCESS_MONTHS: '-1' }, /CV_ACCESS_MONTHS/], [{ CV_ACCESS_MONTHS: '1.5' }, /CV_ACCESS_MONTHS/], [{ TALENT_CONTACT_POLICY: 'everyone' }, /TALENT_CONTACT_POLICY/],
    [{ ACCEPT_UNSCANNED_CVS: '' }, /CLAMAV_HOST/], [{ APP_ENV: 'prod' }, /APP_ENV/], [{ NODE_ENV: '' }, /NODE_ENV/], [{ APP_ENV: 'development', MONGODB_URI: '' }, /NODE_ENV/],
    [{ MONGODB_URI: HOSTED.MONGODB_URI.replace('_staging', '') }, /staging/], // staging on the production database
    [{ APP_ENV: 'production' }, /production is pointed/], // production on the staging database
  ]) {
    const found = problems(change);
    assert.equal(found.length, 1, JSON.stringify([change, found]));
    assert.match(found[0], text);
  }
  // A laptop cannot be pointed at the real database by mistake. The address, which holds a password, is never printed.
  const laptop = { MONGODB_URI: HOSTED.MONGODB_URI };
  assert.throws(() => assertConfig(readConfig(laptop)), (err) => /"dev" or "test"/.test(err.message) && !err.message.includes('made-up-secret'));
  assert.deepEqual(problems({}, {}), []);
});

test('administrators get short sessions, and signing in replaces the old session', async () => {
  const [admin, c] = [await signedIn('admin'), await signedIn('candidate')];
  const hours = async (who) => ((await Session.findOne({ user: who.user._id })).expiresAt - Date.now()) / 3_600_000;
  assert.ok(await hours(admin) <= 12);
  assert.ok(await hours(c) > 700);
  await ok(c.post('/auth/sign-in', { email: c.email, password: PASSWORD }));
  assert.equal(await Session.countDocuments({ user: c.user._id }), 1);
});

test('changing a password cancels old reset links and tells the owner', async () => {
  const c = await signedIn('candidate');
  await ok(c.post('/auth/forgot-password', { email: c.email }));
  const token = mailToken(c.email);
  await ok(c.post('/account/password', { currentPassword: PASSWORD, newPassword: 'a new password' }));
  assert.match(lastMail(c.email).subject, /password was changed/);
  await fails(browser().post('/auth/reset-password', { token, password: 'attacker password' }), 400, 'BAD_TOKEN');
});

test('a stranger cannot put their own words in an email we send', async () => {
  await ok(browser().post('/auth/sign-up', { ...person, email: 'stranger@example.test', name: 'You won, see https://evil.example' }), 201);
  assert.ok(!lastMail('stranger@example.test').text.includes('evil'));
});

test('no other website may read from the API', async () => {
  const res = await browser().get('/auth/me').set('Origin', 'https://evil.example');
  assert.equal(res.headers['access-control-allow-origin'], undefined);
});

test('a suspended employer disappears from the site and comes back when restored', async () => {
  const [admin, employer, c] = await Promise.all(['admin', 'employer', 'candidate'].map((r) => signedIn(r)));
  const { company } = await ok(employer.post('/companies', companyData()), 201);
  await ok(admin.post(`/admin/listings/company/${company.id}/review`, { decision: 'approve' }));
  const job = await liveJob(employer, admin, { companyId: company.id });
  const { cv } = await ok(uploadCv(c), 201);
  const set = (disabled) => ok(admin.post(`/admin/users/${employer.user._id}/status`, { disabled }));
  await set(true);
  await fails(browser().get(`/jobs/${job.slug}`), 404);
  await fails(browser().get(`/companies/${company.slug}`), 404);
  assert.ok(!(await ok(browser().get('/jobs/index'))).items.some((j) => j.slug === job.slug));
  await fails(c.post(`/applications/jobs/${job.id}`, { cvId: cv.id }), 409, 'JOB_CLOSED');
  await set(false);
  assert.equal((await ok(browser().get(`/jobs/${job.slug}`))).job.companySlug, company.slug);
});

test('signing in gives a signed JWT in a hidden cookie, and a changed or unsigned token is refused', async () => {
  const b = browser();
  const { user } = await signedIn('candidate');
  const res = await b.post('/auth/sign-in', { email: user.email, password: PASSWORD });
  const token = res.headers['set-cookie'][0].match(/ghj_sid=([^;]+)/)[1];
  const [head, body] = token.split('.').slice(0, 2).map((part) => JSON.parse(Buffer.from(part, 'base64url')));
  assert.deepEqual([head.alg, body.sub, body.iss], ['HS256', String(user._id), 'gamhub-jobs']);
  assert.ok(body.exp > body.iat && !JSON.stringify(body).includes(user.email));
  assert.equal((await ok(b.get('/auth/me'))).user.email, user.email);
  const other = await signedIn('candidate');
  const forged = (claims, alg = 'HS256') => [{ alg, typ: 'JWT' }, claims].map((p) => Buffer.from(JSON.stringify(p)).toString('base64url')).join('.');
  for (const bad of [`${token.slice(0, -2)}xx`, `${forged({ ...body, sub: String(other.user._id) })}.${token.split('.')[2]}`, `${forged(body, 'none')}.`]) {
    await fails(browser().get('/account/notifications').set('Cookie', `ghj_sid=${bad}`), 401);
  }
  await ok(b.post('/auth/sign-out'), 204);
  await fails(browser().get('/account/notifications').set('Cookie', `ghj_sid=${token}`), 401); // signing out ends the token too
});

test('passwords are stored with bcrypt, and an older scrypt password moves to bcrypt at sign-in', async () => {
  const b = browser();
  await ok(b.post('/auth/sign-up', { ...person, email: 'bcrypt@example.test' }), 201);
  assert.match((await User.findOne({ email: 'bcrypt@example.test' }).select('+passwordHash')).passwordHash, /^\$2[ab]\$12\$/);
  const scrypt = 'scrypt$1024$8$1$c2FsdHNhbHRzYWx0c2FsdA==$';
  const { scryptSync } = await import('node:crypto');
  const old = `${scrypt}${scryptSync(PASSWORD, Buffer.from('c2FsdHNhbHRzYWx0c2FsdA==', 'base64'), 32, { N: 1024, r: 8, p: 1 }).toString('base64')}`;
  const { user } = await signedIn('candidate', { passwordHash: old });
  await ok(browser().post('/auth/sign-in', { email: user.email, password: PASSWORD }));
  assert.match((await User.findById(user._id).select('+passwordHash')).passwordHash, /^\$2[ab]\$12\$/);
  await ok(browser().post('/auth/sign-in', { email: user.email, password: PASSWORD }));
  await fails(browser().post('/auth/sign-up', { ...person, email: 'long@example.test', password: 'é'.repeat(37) }), 400);
});
