// The Edge Functions' logic (supabase/functions/_shared), run in Node against the platform database in memory.
// ModemPay and Brevo are stand-ins here: these tests prove our side of the exchange, not ModemPay's.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { callbackSecret, checkPayment, handleWebhook, settleWaiting, keyFitsSite, modemPayClient, signedByModemPay, startCheckout } from '../../supabase/functions/_shared/payments.ts';
import { serverKey } from '../../supabase/functions/_shared/keys.ts';
import { brandedHtml, brevoSender, mayEmail, sendWaitingEmails } from '../../supabase/functions/_shared/email.ts';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const USER = '00000000-0000-4000-8000-000000000001', ADMIN = '00000000-0000-4000-8000-000000000004';
const SECRET = 'whsec_test_only', CALLBACK = 'https://example.test/functions/v1/payments-webhook';

// Built once; every test gets its own fresh copy.
let built;
const copies = [];
const makeDb = async () => { const copy = await (await (built ??= buildDb())).clone(); copies.push(copy); return copy; };
// An open copy keeps the test program running for ever.
after(async () => { for (const db of [...copies, await built]) if (db && !db.closed) await db.close(); });
async function buildDb() {
  const db = new PGlite();
  await db.exec(file('./baseline.sql'));
  await db.exec(file('./supabase-extras.sql'));
  for (const f of ['01_containment.sql', '02_hardening.sql', '05_retire_payments.sql', '07_platform.sql', '08_platform_functions.sql', '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '17_paged_lists.sql', '18_admin_second_step.sql', '19_paid_days_and_changes.sql', '20_talent_video.sql', '21_abuse_limits.sql']) {
    await db.exec(file(`../../database/supabase/${f}`));
  }
  await db.exec(`insert into auth.users (id, email) values ('${USER}', 'user@example.test'), ('${ADMIN}', 'admin@example.test');
    update public.profiles set role = 'admin' where id = '${ADMIN}';
    update public.app_settings set value = 'true' where key = 'online_payments';`);
  return db;
}
async function as(db, uid, role, sql, params) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role } : { role })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(sql, params);
  });
}
/** The service-key database calls, the way supabase.rpc() makes them (named arguments). */
const serviceRpc = (db) => async (fn, args = {}) => {
  const keys = Object.keys(args);
  const call = `public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})`;
  const values = keys.map((k) => args[k]);
  if (fn === 'payment_intent_secrets') return (await as(db, null, 'service_role', `select x from ${call} x`, values)).rows.map((r) => r.x);
  if (fn === 'emails_to_send') return (await as(db, null, 'service_role', `select * from ${call}`, values)).rows;
  return (await as(db, null, 'service_role', `select ${call} as r`, values)).rows[0].r;
};
const order = async (db, plan = 'premium30') =>
  (await as(db, USER, 'authenticated', `select public.create_payment_order('job', $1, null) as r`, [plan])).rows[0].r;
const credits = async (db) => (await db.query(`select coalesce(sum(total - used), 0)::int n from public.job_credits where user_id = $1`, [USER])).rows[0].n;

/** A stand-in ModemPay: remembers the intents it made, answers with what the test says. */
function fakeModemPay() {
  const intents = new Map();
  return {
    intents,
    async create({ id, amount, currency }) {
      const secret = `secret-${intents.size + 1}`;
      intents.set(secret, { order: id, status: 'requires_payment_method', amount, currency });
      return { secret, link: `https://checkout.modempay.com/${secret}`, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
    },
    async find(secret) { const i = intents.get(secret); return { status: i.status, id: i.id, amount: i.paid ?? i.amount, currency: i.currency }; },
  };
}
const sign = (body) => createHmac('sha512', SECRET).update(body).digest('hex');
const message = (o) => new TextEncoder().encode(JSON.stringify(o));

test('webhook signatures: only exact bytes signed with our secret pass', async () => {
  const raw = message({ event: 'charge.succeeded' });
  assert.equal(await signedByModemPay(SECRET, raw, sign(raw)), true);
  assert.equal(await signedByModemPay(SECRET, message({ event: 'charge.succeeded ' }), sign(raw)), false);
  assert.equal(await signedByModemPay(SECRET, raw, sign(raw).slice(1)), false);
  assert.equal(await signedByModemPay(SECRET, raw, null), false);
  assert.equal(await signedByModemPay('', raw, sign(raw)), false);
});

test('the ModemPay client refuses a payment page that is not on modempay.com', async () => {
  const fetchFn = async () => new Response(JSON.stringify({ data: { intent_secret: 's', payment_link: 'https://evil.example/pay' } }));
  await assert.rejects(modemPayClient('k', fetchFn).create({ id: 'x', amount: 1, currency: 'GMD', title: 't', returnUrl: 'https://x' }),
    (e) => e.code === 'PAYMENT_SERVICE');
  const down = async () => { throw new Error('offline'); };
  await assert.rejects(modemPayClient('k', down).find('s'), (e) => e.code === 'PAYMENT_SERVICE');
});

test('checkout opens one ModemPay page per order and reuses it while it works', async () => {
  const db = await makeDb(); const rpc = serviceRpc(db); const mp = fakeModemPay();
  const o = await order(db);
  const first = await startCheckout(rpc, mp, o.id, USER, 'https://www.gamhubjobs.com', CALLBACK);
  assert.equal(await startCheckout(rpc, mp, o.id, USER, 'https://www.gamhubjobs.com', CALLBACK), first);
  assert.equal(mp.intents.size, 1);
  assert.equal([...mp.intents.values()][0].amount, 2500, 'the amount comes from the database');
  await assert.rejects(startCheckout(rpc, mp, o.id, '00000000-0000-4000-8000-000000000009', 'https://x', CALLBACK), /already paid, cancelled|NOT_PAYABLE|being opened/);
  mp.intents.get('secret-1').status = 'processing';
  await assert.rejects(startCheckout(rpc, mp, o.id, USER, 'https://x', CALLBACK), (e) => e.code === 'ALREADY_PAYING');
});

test('a signed ModemPay message unlocks the plan once; repeats and strangers change nothing', async () => {
  const db = await makeDb(); const rpc = serviceRpc(db); const mp = fakeModemPay();
  const o = await order(db);
  await startCheckout(rpc, mp, o.id, USER, 'https://x', CALLBACK);
  const event = { id: 'evt_1', event: 'charge.succeeded', payload: { metadata: { order_id: o.id } } };
  const raw = message(event);

  assert.equal((await handleWebhook(rpc, mp, SECRET, raw, 'forged')).status, 400);
  assert.equal((await handleWebhook(rpc, mp, SECRET, raw, sign(raw))).status, 200);
  assert.equal(await credits(db), 0, 'ModemPay says it is not paid yet, so nothing unlocks');

  Object.assign(mp.intents.get('secret-1'), { status: 'successful', id: 'mp_123' });
  for (let i = 0; i < 3; i++) assert.equal((await handleWebhook(rpc, mp, SECRET, raw, sign(raw))).status, 200);
  assert.equal(await credits(db), 5, 'five credits, once');
  assert.equal((await db.query('select status, provider, reference from public.payments where id = $1', [o.id])).rows[0].reference, 'mp_123');
  assert.equal((await checkPayment(rpc, mp, o.id)).result, 'already_paid');
  assert.equal((await db.query('select count(*)::int n from public.payment_events')).rows[0].n, 1);

  const elsewhere = message({ event: 'charge.succeeded', payload: { metadata: { order_id: 'not-ours' } } });
  assert.deepEqual((await handleWebhook(rpc, mp, SECRET, elsewhere, sign(elsewhere))).body, { ignored: true });
});

test('a short payment is flagged for an administrator instead of unlocking the plan', async () => {
  const db = await makeDb(); const rpc = serviceRpc(db); const mp = fakeModemPay();
  const o = await order(db);
  await startCheckout(rpc, mp, o.id, USER, 'https://x', CALLBACK);
  Object.assign(mp.intents.get('secret-1'), { status: 'successful', id: 'mp_9', paid: 25 });
  assert.equal((await checkPayment(rpc, mp, o.id)).result, 'problem');
  assert.equal(await credits(db), 0);
  assert.match((await db.query('select problem from public.payments where id = $1', [o.id])).rows[0].problem, /received 25 GMD/);

  const refunded = message({ id: 'evt_r', event: 'charge.refunded', payload: { metadata: { order_id: o.id } } });
  await handleWebhook(rpc, mp, SECRET, refunded, sign(refunded));
  assert.match((await db.query('select problem from public.payments where id = $1', [o.id])).rows[0].problem, /refunded/);
  const failed = message({ id: 'evt_f', event: 'charge.failed', payload: { metadata: { order_id: o.id } } });
  await handleWebhook(rpc, mp, SECRET, failed, sign(failed));
  assert.equal((await db.query(`select count(*)::int n from public.notifications where user_id = $1 and title like '%did not go through%'`, [USER])).rows[0].n, 1);
});

test('waiting notices are emailed once; a failed send is recorded, not retried forever', async () => {
  const db = await makeDb(); const rpc = serviceRpc(db);
  const o = await order(db);
  await as(db, ADMIN, 'authenticated', `select public.admin_confirm_payment($1, 'WAVE-1')`, [o.id]);
  const sent = [];
  const result = await sendWaitingEmails(rpc, async (m) => { sent.push(m); }, 'https://www.gamhubjobs.com');
  assert.equal(result.sent, 1);
  assert.equal(sent[0].to, 'user@example.test');
  assert.match(sent[0].subject, /Payment received: Standard Listing/);
  assert.match(sent[0].text, /gamhubjobs\.com\/dashboard\?tab=payments/);
  assert.equal((await sendWaitingEmails(rpc, async () => {}, 'https://x')).sent, 0, 'not sent twice');

  await db.query(`select ghj_private.notify($1, 'info', 'Second')`, [USER]);
  assert.deepEqual(await sendWaitingEmails(rpc, async () => { throw new Error('Brevo down'); }, 'https://x'), { sent: 0, failed: 1 });
  assert.equal((await db.query(`select email_status from public.notifications where title = 'Second'`)).rows[0].email_status, 'failed');
});

test('a test key never works on the live site, and a live key never works in development', () => {
  assert.equal(keyFitsSite('sk_live_x', ''), true, 'live unless told otherwise');
  assert.equal(keyFitsSite('sk_test_x', ''), false);
  assert.equal(keyFitsSite('sk_test_x', 'live'), false);
  assert.equal(keyFitsSite('sk_test_x', 'test'), true);
  assert.equal(keyFitsSite('sk_live_x', 'test'), false);
  assert.equal(keyFitsSite('', 'test'), false);
  assert.equal(keyFitsSite('', ''), false);
});

test('made-up addresses are never emailed, and GamHub Dev emails only the chosen addresses', async () => {
  assert.equal(mayEmail('x@example.com'), false);
  assert.equal(mayEmail('x@mail.Example.com'), false);
  assert.equal(mayEmail('x@notexample.com'), true);
  assert.equal(mayEmail('Me@site.test', 'other@site.test, me@site.test'), true);
  assert.equal(mayEmail('you@site.test', 'other@site.test, me@site.test'), false);
  const db = await makeDb(); const sent = [];
  await db.query(`select ghj_private.notify($1, 'info', 'Hello')`, [USER]);
  assert.deepEqual(await sendWaitingEmails(serviceRpc(db), async (m) => { sent.push(m); }, 'https://x', 50, 'me@site.test'), { sent: 0, failed: 1 });
  assert.equal(sent.length, 0);
});

test('emails carry the branded version; typed text cannot become HTML or a link elsewhere', async () => {
  const html = brandedHtml({ title: '<script>x</script>', body: 'A "quoted" <b>line</b>\nSecond', button: { label: 'Open', url: 'https://x/"><i>' }, footer: 'f' });
  assert.doesNotMatch(html, /<script|<b>|<i>/);
  assert.match(html, /Second/);
  let request;
  await brevoSender('key', { email: 'a@example.test', name: 'GamHub Jobs' }, async (url, init) => { request = { url, init }; return new Response('{}', { status: 201 }); })({ to: 'b@example.test', subject: 's', text: 't', html });
  const body = JSON.parse(request.init.body);
  assert.equal(request.url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(body.htmlContent, html);
  assert.equal(body.textContent, 't');

  const db = await makeDb(); const sent = [];
  await db.query(`select ghj_private.notify($1, 'info', 'Hello', 'Body', '//evil.example/x')`, [USER]);
  await sendWaitingEmails(serviceRpc(db), async (m) => { sent.push(m); }, 'https://www.gamhubjobs.com');
  assert.match(sent[0].html, /href="https:\/\/www\.gamhubjobs\.com\/"/);
  assert.doesNotMatch(sent[0].html + sent[0].text, /evil/);
});

test('callbacks are signed as ModemPay documents: HMAC SHA-512 with the SHA-256 of the secret key', async () => {
  const key = 'sk_test_example', raw = Buffer.from('{"event":"charge.succeeded","payload":{}}');
  const signature = createHmac('sha512', createHash('sha256').update(key).digest('hex')).update(raw).digest('hex');
  assert.equal(await signedByModemPay(await callbackSecret(key), raw, signature), true);
  assert.equal(await signedByModemPay(await callbackSecret('sk_test_other'), raw, signature), false);
  assert.equal(await signedByModemPay(await callbackSecret(''), raw, createHmac('sha512', 'x').update(raw).digest('hex')), false, 'no key, nothing passes');
});

test('every new ModemPay payment names our callback address', async () => {
  let sent;
  const mp = modemPayClient('sk_test_example', async (_url, options) => { sent = JSON.parse(options.body).data;
    return new Response(JSON.stringify({ data: { intent_secret: 's', payment_link: 'https://checkout.modempay.com/x', expires_at: '2030-01-01' } })); });
  await mp.create({ id: 'o', amount: 1, currency: 'GMD', title: 't', returnUrl: 'https://www.example.test/', callbackUrl: CALLBACK });
  assert.equal(sent.callback_url, CALLBACK);
});

test('the database key is the new secret key when Supabase gives one, else the older key', () => {
  assert.equal(serverKey('{"default":"new"}', 'old'), 'new');
  for (const none of ['', '{}', 'not json', 'null']) assert.equal(serverKey(none, 'old'), 'old');
});

test('a payment whose message got lost is found by the timer, once, and one failure does not stop the others', async () => {
  const db = await makeDb(); const rpc = serviceRpc(db); const mp = fakeModemPay();
  const o = await order(db);
  await startCheckout(rpc, mp, o.id, USER, 'https://x', CALLBACK);
  assert.deepEqual(await settleWaiting(rpc, mp, [o.id]), { checked: 1, confirmed: 0, failed: 0 });
  assert.equal(await credits(db), 0, 'unpaid stays unpaid');
  Object.assign(mp.intents.get('secret-1'), { status: 'successful', id: 'mp_9' });
  assert.deepEqual(await settleWaiting(rpc, mp, ['not-an-order', o.id]), { checked: 2, confirmed: 1, failed: 1 });
  assert.equal((await settleWaiting(rpc, mp, [o.id])).confirmed, 0);
  assert.equal(await credits(db), 5, 'credits given once');
});

test('a question to ModemPay that gets no answer is asked once more; opening a payment is not repeated', async () => {
  let asked = 0;
  const flaky = async () => { if (++asked === 1) throw new Error('timeout'); return new Response(JSON.stringify({ data: { status: 'successful' } })); };
  assert.equal((await modemPayClient('k', flaky).find('s')).status, 'successful');
  assert.equal(asked, 2);
  let opened = 0;
  await assert.rejects(modemPayClient('k', async () => { opened++; throw new Error('timeout'); })
    .create({ id: 'x', amount: 1, currency: 'GMD', title: 't', returnUrl: 'https://x', callbackUrl: CALLBACK }));
  assert.equal(opened, 1);
});
