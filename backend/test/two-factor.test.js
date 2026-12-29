import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashToken, newToken } from '../src/lib/crypto.js';
import { base32, codeFor, fromBase32, stepAt } from '../src/lib/two-factor.js';
import { AuditLog, EmailToken, Session, User } from '../src/models/index.js';
import { PASSWORD, browser, fails, lastMail, ok, setup, signedIn, twoFactor } from './helpers.js';

setup();
const withPassword = async (email) => { const b = browser(); return { ...b, answer: await ok(b.post('/auth/sign-in', { email, password: PASSWORD })) }; };
/** An administrator made by the script: no authenticator yet, and a setup code. */
async function freshAdmin() {
  const person = await signedIn('candidate');
  await User.updateOne({ _id: person.user._id }, { role: 'admin' });
  await Session.deleteMany({ user: person.user._id });
  const setupCode = newToken();
  await EmailToken.create({ user: person.user._id, kind: 'two-factor', tokenHash: hashToken(setupCode), expiresAt: new Date(Date.now() + 60_000) });
  return { email: person.email, user: person.user, setupCode };
}

test('codes match the published RFC 6238 examples', () => {
  const secret = base32(Buffer.from('12345678901234567890'));
  assert.equal(fromBase32(secret).toString(), '12345678901234567890');
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) {
    assert.equal(codeFor(secret, stepAt(seconds * 1000)), code);
  }
});

test('with only the password, an administrator can do nothing but enter a code', async () => {
  const admin = await signedIn('admin');
  const b = await withPassword(admin.email);
  assert.deepEqual(b.answer, { user: null, twoFactor: 'code' });
  assert.deepEqual(await ok(b.get('/auth/me')), { user: null, twoFactor: 'code' });
  for (const path of ['/admin/report', '/admin/users', '/admin/audit', '/admin/payments', '/admin/policies', '/account/notifications', '/auth/two-factor']) await fails(b.get(path), 401);
  await fails(b.patch('/account', { name: 'Someone else' }), 401);
  await fails(b.post('/auth/two-factor/recovery-codes'), 401);
  await fails(b.post('/auth/two-factor/setup', { setupCode: 'x'.repeat(43) }), 409, 'ALREADY_ON');
  await fails(b.post('/auth/two-factor/enable', { code: '123456' }), 400);
  await fails(b.post('/auth/two-factor/verify', { code: '000000' }), 400, 'BAD_CODE');
  await ok(b.post('/auth/two-factor/verify', { code: codeFor(admin.secret) }), 204);
  await ok(b.get('/admin/report'));
});

test('a code works once, and an old or wrong one never does', async () => {
  const admin = await signedIn('admin');
  const code = codeFor(admin.secret);
  const [a, b] = [await withPassword(admin.email), await withPassword(admin.email)];
  const results = await Promise.all([a, b].map((x) => x.post('/auth/two-factor/verify', { code })));
  assert.deepEqual(results.map((r) => r.status).sort(), [204, 400]);
  const c = await withPassword(admin.email);
  await fails(c.post('/auth/two-factor/verify', { code }), 400, 'BAD_CODE');
  await fails(c.post('/auth/two-factor/verify', { code: codeFor(admin.secret, stepAt() - 5) }), 400, 'BAD_CODE');
  await fails(c.get('/admin/report'), 401);
});

test('a recovery code works once, is stored only as a hash, and is reported', async () => {
  const admin = await signedIn('admin');
  const code = admin.codes[1];
  const results = await Promise.all([await withPassword(admin.email), await withPassword(admin.email)].map((x) => x.post('/auth/two-factor/verify', { code: code.toLowerCase() })));
  assert.deepEqual(results.map((r) => r.status).sort(), [204, 400]);
  assert.match(lastMail(admin.email).text, /recovery code was used/);
  const raw = JSON.stringify(await User.collection.findOne({ _id: admin.user._id }));
  assert.ok(!raw.includes(admin.secret) && !admin.codes.some((c) => raw.includes(c)), 'nothing usable is stored');
  assert.equal((await ok(admin.get('/auth/two-factor'))).recoveryLeft, 8);
});

test('the first setup needs the code from the server, then gives ten recovery codes', async () => {
  const { email, user, setupCode } = await freshAdmin();
  const b = await withPassword(email);
  assert.equal(b.answer.twoFactor, 'setup');
  await fails(b.post('/auth/two-factor/setup', { setupCode: newToken() }), 400, 'BAD_CODE');
  await fails(b.post('/auth/two-factor/setup', {}), 400);
  await fails(b.post('/auth/two-factor/verify', { code: '123456' }), 400);
  const { secret, uri } = await ok(b.post('/auth/two-factor/setup', { setupCode }));
  assert.ok(uri.startsWith('otpauth://totp/') && uri.includes(secret));
  await fails(b.post('/auth/two-factor/enable', { code: '000000' }), 400, 'BAD_CODE');
  await fails(b.get('/admin/report'), 401);
  const code = codeFor(secret); // kept: made again after 30 seconds it would be a new, valid code
  const { recoveryCodes } = await ok(b.post('/auth/two-factor/enable', { code }));
  assert.equal(new Set(recoveryCodes).size, 10);
  await ok(b.get('/admin/report'));
  assert.equal(await EmailToken.countDocuments({ user: user._id }), 0);
  const other = await withPassword(email);
  await fails(other.post('/auth/two-factor/verify', { code }), 400, 'BAD_CODE'); // the setup used it
  await ok(other.post('/auth/two-factor/verify', { code: recoveryCodes[0] }), 204);
});

test('an expired setup code, or another person\'s, does not work', async () => {
  const one = await freshAdmin(); const two = await freshAdmin();
  const b = await withPassword(one.email);
  await fails(b.post('/auth/two-factor/setup', { setupCode: two.setupCode }), 400, 'BAD_CODE');
  await EmailToken.updateMany({ user: one.user._id }, { expiresAt: new Date(Date.now() - 1000) });
  await fails(b.post('/auth/two-factor/setup', { setupCode: one.setupCode }), 400, 'BAD_CODE');
});

test('sensitive actions need a code from the last 15 minutes', async () => {
  const admin = await signedIn('admin'); const person = await signedIn('employer');
  await Session.updateMany({ user: admin.user._id }, { twoFactorAt: new Date(Date.now() - 16 * 60_000) });
  await ok(admin.get('/admin/report'));
  const id = person.user._id;
  for (const [path, body] of [[`/admin/users/${id}/status`, { disabled: true }], [`/admin/users/${id}/employer-approval`, { approved: true }], [`/admin/payments/${id}/confirm`, { reference: 'abc' }],
    ['/account/password', { currentPassword: PASSWORD, newPassword: 'another password' }], ['/account/delete', { password: PASSWORD, confirm: 'DELETE' }],
    ['/auth/two-factor/recovery-codes'], ['/auth/two-factor/setup', {}]]) {
    await fails(admin.post(path, body), 403, 'CONFIRM_CODE');
  }
  await ok(admin.post('/auth/two-factor/verify', { code: codeFor(admin.secret) }), 204);
  await ok(admin.post(`/admin/users/${id}/status`, { disabled: true }));
  const { recoveryCodes } = await ok(admin.post('/auth/two-factor/recovery-codes'));
  const b = await withPassword(admin.email);
  await fails(b.post('/auth/two-factor/verify', { code: admin.codes[2] }), 400); // replaced
  await ok(b.post('/auth/two-factor/verify', { code: recoveryCodes[0] }), 204);
});

test('moving to a new phone signs out other devices and stops the old phone', async () => {
  const admin = await signedIn('admin');
  const other = await withPassword(admin.email);
  await ok(other.post('/auth/two-factor/verify', { code: admin.codes[3] }), 204);
  const { secret } = await ok(admin.post('/auth/two-factor/setup', {}));
  await ok(other.get('/admin/report')); // nothing changes until the new phone works
  await ok(admin.post('/auth/two-factor/enable', { code: codeFor(secret) }));
  await ok(admin.get('/admin/report'));
  await fails(other.get('/admin/report'), 401);
  const b = await withPassword(admin.email);
  await fails(b.post('/auth/two-factor/verify', { code: codeFor(admin.secret) }), 400);
  await fails(b.post('/auth/two-factor/verify', { code: admin.codes[4] }), 400);
});

test('a password reset does not skip the code', async () => {
  const admin = await signedIn('admin');
  await ok(browser().post('/auth/forgot-password', { email: admin.email }));
  const token = lastMail(admin.email).text.match(/#([\w-]+)/)[1];
  await ok(browser().post('/auth/reset-password', { token, password: 'a brand new one' }));
  const b = browser();
  assert.deepEqual(await ok(b.post('/auth/sign-in', { email: admin.email, password: 'a brand new one' })), { user: null, twoFactor: 'code' });
  await fails(b.get('/admin/report'), 401);
});

test('other people can neither use two-step verification nor become administrators', async () => {
  await fails(browser().post('/auth/two-factor/verify', { code: '123456' }), 401);
  for (const role of ['candidate', 'employer']) {
    const b = await signedIn(role);
    await fails(b.get('/auth/two-factor'), 403);
    for (const [path, body] of [['verify', { code: '123456' }], ['setup', { setupCode: 'x'.repeat(43) }], ['enable', { code: '123456' }]]) await fails(b.post(`/auth/two-factor/${path}`, body), 403);
    for (const extra of [{ role: 'admin' }, { twoFactor: {} }, { employerApprovedAt: new Date() }]) await fails(b.patch('/account', { name: 'Test', ...extra }), 400);
    await fails(b.get('/admin/report'), 403);
    assert.equal((await User.findById(b.user._id)).role, role);
  }
  await fails(browser().post('/auth/sign-up', { email: 'x@example.test', name: 'X', password: PASSWORD, role: 'admin' }), 400);
});

test('a candidate who already had a session gets nothing extra when made an administrator', async () => {
  const person = await signedIn('candidate');
  await User.updateOne({ _id: person.user._id }, { role: 'admin', ...{ twoFactor: twoFactor().twoFactor } });
  await fails(person.get('/admin/report'), 401);
  assert.ok(await AuditLog.countDocuments({ action: 'two-factor.enable' }));
});
