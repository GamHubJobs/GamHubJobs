// Online payment with a pretend ModemPay that follows docs.modempay.com.
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config, configProblems, readConfig } from '../src/config.js';
import { JobCredit, Notification, Payment } from '../src/models/index.js';
import { PASSWORD, browser, fails, ok, setup, signedIn } from './helpers.js';

setup();
const realFetch = globalThis.fetch; let intents; let asked; let down; let run = 0;
beforeEach(() => {
  Object.assign(config, { modemPayKey: 'sk_test_x', modemPayWebhook: 'wh_made_up' });
  intents = []; asked = []; down = false; run += 1;
  globalThis.fetch = async (url, { method = 'GET', headers, body } = {}) => {
    const u = new URL(url); asked.push({ method, path: u.pathname, body: body && JSON.parse(body) });
    assert.equal(u.origin, 'https://api.modempay.com'); assert.equal(headers.Authorization, 'Bearer sk_test_x');
    if (down) return new Response('{"message":"no"}', { status: 500 });
    if (method === 'POST' && u.pathname === '/v1/payments') {
      const { data } = JSON.parse(body); const n = intents.length + 1;
      intents.push({ id: `intent-${run}-${n}`, secret: `secret-${n}`, status: 'requires_payment_method', amount: data.amount, currency: data.currency, metadata: data.metadata });
      return Response.json({ status: true, data: { intent_secret: `secret-${n}`, payment_link: `https://test.checkout.modempay.com/${n}`, amount: data.amount, currency: 'GMD', status: 'requires_payment_method', expires_at: new Date(Date.now() + 3_600_000) } });
    }
    const { secret, ...found } = intents.find((i) => i.secret === u.searchParams.get('intent_secret'));
    return Response.json(found);
  };
});
afterEach(() => { globalThis.fetch = realFetch; Object.assign(config, { modemPayKey: '', modemPayWebhook: '' }); });

const order = async (who, plan = 'premium30') => (await ok(who.post('/payments/orders', { listingType: 'job', plan }), 201)).payment;
const pay = (who, o) => ok(who.post(`/payments/orders/${o.id}/checkout`));
const hook = (body, signature) => {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  return request(createApp({ rateLimits: false, clientDir: '' })).post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-modem-signature', signature ?? createHmac('sha512', 'wh_made_up').update(raw).digest('hex')).send(raw);
};
const paidEvent = (o, over = {}) => ({ event: 'charge.succeeded', payload: { id: 't-1', amount: o.amount, currency: 'GMD', status: 'completed', metadata: { order_id: o.id }, test_mode: true, ...over } });

test('a webhook unlocks the plan once, and only after ModemPay itself says it is paid', async () => {
  const employer = await signedIn('employer');
  const o = await order(employer);
  assert.equal((await pay(employer, o)).link, 'https://test.checkout.modempay.com/1');
  assert.deepEqual([asked[0].body.data.amount, asked[0].body.data.metadata.order_id], [2500, o.id]);
  assert.ok(!JSON.stringify(asked[0].body).includes(employer.email));

  assert.equal((await hook(paidEvent(o))).status, 200); // signed, but ModemPay says it is not paid yet
  assert.equal((await Payment.findById(o.id)).status, 'pending');
  intents[0].status = 'successful';
  assert.equal((await hook(paidEvent(o), 'f'.repeat(128))).status, 400);
  assert.equal((await hook(paidEvent(o), '')).status, 400);
  assert.equal((await Payment.findById(o.id)).status, 'pending');

  const answers = await Promise.all([hook(paidEvent(o)), hook(paidEvent(o)), employer.post(`/payments/orders/${o.id}/check`)]);
  assert.ok(answers.every((r) => r.status === 200), answers.map((r) => r.status).join());
  await hook(paidEvent(o));
  const paid = await Payment.findById(o.id);
  assert.deepEqual([paid.status, paid.provider, paid.reference, paid.problem], ['paid', 'modempay', intents[0].id, '']);
  assert.equal(await JobCredit.countDocuments({ user: employer.user._id }), 1);
  await fails(employer.post(`/payments/orders/${o.id}/checkout`), 409, 'NOT_PAYABLE');
  const shown = JSON.stringify(await ok(employer.get('/payments/mine')));
  assert.ok(!/secret-1|checkout\.modempay/.test(shown));
});

test('coming back to the site is not proof of payment, and the amount must be right', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const o = await order(employer);
  await pay(employer, o);
  assert.equal((await ok(employer.post(`/payments/orders/${o.id}/check`))).payment.status, 'pending');
  Object.assign(intents[0], { status: 'successful', amount: 10 });
  assert.equal((await ok(employer.post(`/payments/orders/${o.id}/check`))).payment.status, 'pending');
  await ok(employer.post(`/payments/orders/${o.id}/check`));
  assert.equal(await JobCredit.countDocuments({ user: employer.user._id }), 0);
  const [flagged] = (await ok(admin.get('/admin/payments?status=attention'))).items;
  assert.match(flagged.problem, /received 10 GMD, but the order is 2500 GMD/);
  assert.equal(await Notification.countDocuments({ user: admin.user._id, message: /needs attention/ }), 1); // told once
  await ok(admin.post(`/admin/payments/${o.id}/solved`));
  assert.equal((await ok(admin.get('/admin/payments?status=attention'))).total, 0);
});

test('one order gets one payment: the same link until it expires, and never two at once', async () => {
  const employer = await signedIn('employer');
  const o = await order(employer);
  const both = await Promise.all([0, 1].map(() => employer.post(`/payments/orders/${o.id}/checkout`)));
  assert.ok(both.some((r) => r.status === 200) && intents.length === 1);
  assert.match((await pay(employer, o)).link, /\/1$/);
  assert.equal(intents.length, 1);
  intents[0].status = 'processing';
  await fails(employer.post(`/payments/orders/${o.id}/checkout`), 409, 'ALREADY_PAYING');
  intents[0].status = 'expired';
  assert.match((await pay(employer, o)).link, /\/2$/);
  intents[1].status = 'successful';
  assert.equal((await ok(employer.post(`/payments/orders/${o.id}/check`))).payment.reference, intents[1].id);
});

test('money for a cancelled order or a deleted account is reported, not lost', async () => {
  const [employer, gone, admin] = [await signedIn('employer'), await signedIn('employer'), await signedIn('admin')];
  const [a, b, c] = [await order(employer), await order(gone), await order(employer, 'premium60')];
  await pay(employer, a); await pay(gone, b); await pay(employer, c);
  await ok(admin.post(`/admin/payments/${a.id}/cancel`));
  await ok(gone.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' }));
  for (const i of intents) i.status = 'successful';
  for (const o of [a, b]) assert.equal((await hook(paidEvent(o))).status, 200);
  assert.match((await Payment.findById(a.id)).problem, /the order was cancelled/);
  assert.match((await Payment.findById(b.id)).problem, /deleted account/);
  // An administrator who cancels just after the money came in is stopped.
  await fails(admin.post(`/admin/payments/${c.id}/cancel`), 409, 'ALREADY_PROCESSED');
  assert.equal((await Payment.findById(c.id)).status, 'paid');
  await hook({ event: 'charge.refunded', payload: { id: 't-9', metadata: { order_id: c.id } } });
  assert.match((await Payment.findById(c.id)).problem, /refunded/);
});

test('other people, unknown orders and a silent ModemPay', async () => {
  const [employer, other, admin] = [await signedIn('employer'), await signedIn('employer'), await signedIn('admin')];
  const o = await order(employer);
  await fails(other.post(`/payments/orders/${o.id}/checkout`), 404);
  await fails(other.post(`/payments/orders/${o.id}/check`), 404);
  await fails(browser().post(`/payments/orders/${o.id}/checkout`), 401);
  await fails(employer.post(`/admin/payments/${o.id}/check`), 403);
  for (const payload of [{}, { metadata: { order_id: { $ne: null } } }, { metadata: { order_id: '0'.repeat(24) } }, { metadata: null }]) assert.equal((await hook({ event: 'charge.succeeded', payload })).status, 200);
  assert.equal((await hook('not json')).status, 400);
  down = true;
  await fails(employer.post(`/payments/orders/${o.id}/checkout`), 502, 'PAYMENT_SERVICE');
  down = false;
  await pay(employer, o); // the failure left nothing locked
  intents[0].status = 'successful'; down = true;
  assert.equal((await hook(paidEvent(o))).status, 502); // so ModemPay sends it again
  down = false;
  await ok(admin.post(`/admin/payments/${o.id}/check`));
  assert.equal((await Payment.findById(o.id)).status, 'paid');
});

test('online payment is off without keys, and live keys work only in production', async () => {
  const employer = await signedIn('employer');
  const o = await order(employer);
  assert.equal((await ok(employer.get('/payments/plans'))).onlinePayment, true);
  Object.assign(config, { modemPayKey: '', modemPayWebhook: '' });
  assert.equal((await ok(employer.get('/payments/plans'))).onlinePayment, false);
  await fails(employer.post(`/payments/orders/${o.id}/checkout`), 404);
  assert.equal((await hook(paidEvent(o))).status, 404);
  const problems = (env) => configProblems(readConfig(env)).filter((p) => /MODEMPAY/.test(p));
  const keys = (key, hookSecret = 'wh_1') => ({ MODEMPAY_SECRET_KEY: key, MODEMPAY_WEBHOOK_SECRET: hookSecret });
  for (const APP_ENV of ['development', 'staging']) {
    assert.deepEqual(problems({ APP_ENV, ...keys('sk_test_1') }), []);
    assert.match(problems({ APP_ENV, ...keys('sk_live_1') })[0], /real money only moves in production/);
  }
  assert.deepEqual(problems({ APP_ENV: 'production', ...keys('sk_live_1') }), []);
  assert.equal(problems({ APP_ENV: 'production', ...keys('sk_test_1') }).length, 1);
  assert.equal(problems({ APP_ENV: 'staging', ...keys('sk_test_1', '') }).length, 1);
  assert.equal(problems({ APP_ENV: 'staging', ...keys('sk_test_1', 'sk_test_1') }).length, 1);
});
