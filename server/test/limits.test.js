import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, browser, fails, ok, setup, signedIn } from './helpers.js';

setup({ rateLimits: true });

test('password guessing is slowed for one account without blocking others', async () => {
  const victim = await signedIn('candidate');
  for (let i = 0; i < 10; i++) await fails(browser().post('/auth/sign-in', { email: victim.email, password: `guess ${i}` }), 401);
  await fails(browser().post('/auth/sign-in', { email: victim.email.toUpperCase(), password: PASSWORD }), 429, 'TOO_MANY_REQUESTS');
  await signedIn('candidate');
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
