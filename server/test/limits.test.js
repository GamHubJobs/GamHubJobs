import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { MongoStore } from '../src/lib/rate-limits.js';
import { RateLimit } from '../src/models/index.js';
import { PASSWORD, browser, fails, ok, setup, signedIn, uploadCv } from './helpers.js';
import request from 'supertest';

setup({ rateLimits: true });

test('password guessing is slowed for one account without blocking others', async () => {
  const victim = await signedIn('candidate');
  for (let i = 0; i < 10; i++) await fails(browser().post('/auth/sign-in', { email: victim.email, password: `guess ${i}` }), 401);
  await fails(browser().post('/auth/sign-in', { email: victim.email.toUpperCase(), password: PASSWORD }), 429, 'TOO_MANY_REQUESTS');
  await signedIn('candidate');
  // The count is in the database, so a second copy of the server knows about it too.
  const second = await request(createApp()).post('/api/auth/sign-in').set('x-ghj-client', 'web').send({ email: victim.email, password: PASSWORD });
  assert.equal(second.status, 429);
  assert.ok(Number(second.headers['retry-after']) > 0);
  assert.ok(!JSON.stringify(await RateLimit.find().lean()).includes(victim.email));
});

test('signing in correctly many times is never limited', async () => {
  const c = await signedIn('candidate');
  for (let i = 0; i < 12; i++) await ok(c.post('/auth/sign-in', { email: c.email, password: PASSWORD }));
});

test('the shared count is exact when requests arrive together, and starts again later', async () => {
  const store = new MongoStore('together'); store.init({ windowMs: 60_000 });
  const hits = await Promise.all(Array.from({ length: 25 }, () => store.increment('x')));
  assert.deepEqual(hits.map((h) => h.totalHits).sort((a, b) => a - b), Array.from({ length: 25 }, (_, i) => i + 1));
  await store.decrement('x');
  assert.equal((await store.increment('x')).totalHits, 25);
  await RateLimit.updateOne({ _id: store.id('x') }, { resetAt: new Date(Date.now() - 1000) });
  assert.equal((await store.increment('x')).totalHits, 1);
});

test('the confirmation email cannot be used to flood an inbox', async () => {
  const c = await signedIn('candidate', { emailVerifiedAt: null });
  for (let i = 0; i < 5; i++) await ok(c.post('/auth/resend-verification'));
  await fails(c.post('/auth/resend-verification'), 429);
});

test('uploads, applications, orders, contact details and password checks have their own limits', async () => {
  const [c, other, employer] = [await signedIn('candidate'), await signedIn('candidate'), await signedIn('employer')];
  const until429 = async (send, limit) => {
    for (let i = 0; i < limit; i++) assert.notEqual((await send()).status, 429, `${i + 1} of ${limit}`);
    await fails(send(), 429, 'TOO_MANY_REQUESTS');
  };
  await until429(() => uploadCv(c, Buffer.from('not a cv')), 20);
  await until429(() => c.post('/applications/jobs/0123456789abcdef01234567', {}), 30);
  await until429(() => employer.post('/payments/orders', {}), 20);
  await until429(() => employer.get('/talent/nobody'), 60);
  await until429(() => c.post('/account/delete', { password: 'wrong one', confirm: 'DELETE' }), 10);
  assert.equal((await uploadCv(other)).status, 201); // counted per person, not per address
  await fails(browser().get('/talent/nobody'), 404);
});

test('reset emails to one address are limited', async () => {
  for (let i = 0; i < 5; i++) await ok(browser().post('/auth/forgot-password', { email: 'flood@example.test' }));
  await fails(browser().post('/auth/forgot-password', { email: 'flood@example.test' }), 429);
});

test('responses carry security headers and health works', async () => {
  const res = await browser().get('/health');
  assert.deepEqual(res.body, { ok: true });
  assert.ok(res.headers['content-security-policy'] && !res.headers['x-powered-by']);
});

test('guessing a two-step code is stopped, even from a new browser', async () => {
  const admin = await signedIn('admin');
  const wrong = async () => { const b = browser(); await ok(b.post('/auth/sign-in', { email: admin.email, password: PASSWORD })); return b; };
  const b = await wrong();
  for (let i = 0; i < 10; i++) await fails(b.post('/auth/two-factor/verify', { code: '00000x' }), 400, 'BAD_CODE');
  await fails((await wrong()).post('/auth/two-factor/verify', { code: admin.codes[1] }), 429, 'TOO_MANY_REQUESTS');
});
