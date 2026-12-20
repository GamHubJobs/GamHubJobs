// The API serving the built web app from one address, as a staging server would.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { SHOTS, field, readPdf, visit } from './harness.mjs';
import { readFileSync } from 'node:fs';

const HOST = 'http://localhost:4100';
let server; let printed = '';
before(async () => {
  server = spawn(process.execPath, ['src/scripts/dev.js'], { cwd: fileURLToPath(new URL('../../backend', import.meta.url)),
    env: { ...process.env, MONGODB_URI: '', NODE_ENV: 'development', PORT: '4100', APP_URL: HOST, GOOGLE_CLIENT_ID: 'made-up-id', GOOGLE_CLIENT_SECRET: 'made-up-secret',
      MODEMPAY_SECRET_KEY: 'sk_test_x', MODEMPAY_WEBHOOK_SECRET: 'wh_made_up', NODE_OPTIONS: `--import=${new URL('./pretend-modempay.mjs', import.meta.url)}`, CLIENT_DIR: '../frontend/dist' } });
  await new Promise((resolve, reject) => {
    for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { printed += d; if (printed.includes('Temporary database ready')) resolve(); });
    server.once('exit', () => reject(new Error(printed)));
  });
}, { timeout: 60_000 });
after(() => new Promise((done) => { server.removeAllListeners('exit'); server.once('exit', done); server.kill(); }));

test('pages, sign-in and PDFs work under the strict page rules', async () => {
  const page = await visit();
  const blocked = [];
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`)));
  page.on('console', (m) => { if (m.text().startsWith('CSP ')) blocked.push(m.text()); });
  await page.goto(`${HOST}/jobs`);
  await page.locator('a[href^="/job/"]').first().click(); // a seeded job
  await page.waitForURL('**/job/**');
  await page.reload(); // a deep link is answered by the app, not by a 404
  await page.getByRole('heading', { name: 'Apply' }).waitFor();

  await page.goto(`${HOST}/sign-in`);
  await page.getByLabel('Email').fill('candidate@example.test');
  await page.getByLabel('Password').fill('test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/candidate');

  await page.goto(`${HOST}/cv-builder`);
  await page.getByLabel('Full name').first().fill('Awa <img src=x onerror="window.hacked=1"> Test');
  await field(page, 'Professional title').fill('Data Analyst');
  await field(page, 'Email').fill('awa@example.test');
  await page.getByText('Saved to your account').waitFor();
  assert.equal(await page.evaluate(() => window.hacked), undefined);
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: /Download PDF/ }).click()])
    .catch(async () => { throw new Error(`No PDF. Blocked: ${blocked}. Page says: ${(await page.locator('[role=alert]').allTextContents()).join(' | ')}`); });
  await file.saveAs(`${SHOTS}/hosted.pdf`);
  assert.ok(readPdf(readFileSync(`${SHOTS}/hosted.pdf`)).pages >= 1);
  assert.deepEqual(blocked, []);
  assert.deepEqual(page.errors, []);
});

test('the page rules block injected scripts, and the API stays separate', async () => {
  const page = await visit();
  const res = await page.goto(`${HOST}/`);
  const policy = res.headers()['content-security-policy'];
  assert.match(policy, /script-src 'self' https:\/\/cdnjs/);
  assert.ok(!/script-src[^;]*unsafe/.test(policy));
  await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.hacked = 1'; document.body.append(s); });
  assert.equal(await page.evaluate(() => window.hacked), undefined);
  assert.equal((await fetch(`${HOST}/api/no-such-thing`)).status, 404);
  assert.equal((await fetch(`${HOST}/assets/no-such-file.js`)).status, 404);
  for (const path of ['/..%2f..%2fbackend/package.json', '/%2e%2e/%2e%2e/backend/.env.example']) {
    assert.ok(!(await (await fetch(HOST + path)).text()).includes('MONGODB'), path);
  }
});

test('a job link carries its own title and data, which do not stay on the next page', async () => {
  const page = await visit();
  const blocked = [];
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective}`)));
  page.on('console', (m) => { if (m.text().startsWith('CSP ')) blocked.push(m.text()); });
  await page.goto(`${HOST}/jobs`);
  const link = await page.locator('a[href^="/job/"]').first().getAttribute('href');
  const html = await (await fetch(HOST + link)).text(); // what WhatsApp and Google read
  assert.match(html, /<meta property="og:title" content="[^"]+ at [^"]+ \| GamHub Jobs">/);
  await page.goto(HOST + link);
  const title = await page.locator('h1').textContent();
  const posting = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  assert.deepEqual([posting['@type'], posting.title], ['JobPosting', title]);
  await page.getByRole('link', { name: 'Companies' }).first().click();
  await page.getByRole('heading', { name: 'Companies', level: 1 }).waitFor();
  assert.equal(await page.locator('[data-page]').count(), 0);
  const slug = link.split('/').pop();
  await page.goto(`${HOST}/?job=${slug}`); // a link from the earlier website
  assert.equal(new URL(page.url()).pathname, link);
  assert.equal((await page.goto(`${HOST}/no-such-page`)).status(), 404);
  assert.deepEqual([blocked, page.errors], [[], []]);
});

test('a person changes their email with the link they are sent', async () => {
  const page = await visit({ mobile: true });
  await page.goto(`${HOST}/sign-in`);
  await page.getByLabel('Email').fill('employer@example.test');
  await page.getByLabel('Password').fill('test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/employer');
  await page.goto(`${HOST}/account`);
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'Change email' }) });
  await card.getByLabel('New email').fill('moved@example.test');
  await card.getByLabel('Your password').fill('test-password');
  await card.getByRole('button', { name: 'Send the link' }).click();
  await card.getByText('We sent a link to moved@example.test').waitFor();
  const at = printed.lastIndexOf('moved@example.test');
  const link = printed.slice(at).match(/http\S+verify-email#[\w-]+/)[0];
  await page.goto(link);
  await page.getByRole('button', { name: 'Confirm my email' }).click();
  await page.getByText('Your new email is confirmed').waitFor();
  await page.getByRole('link', { name: 'Continue' }).click();
  await page.getByText('moved@example.test').first().waitFor();
  assert.deepEqual(page.errors, []);
});

test('Continue with Google goes to Google, and a problem on the way back is explained', async () => {
  const page = await visit({ mobile: true });
  let asked;
  // Stops at the redirect, so the real Google is never asked.
  await page.route('**/api/auth/google?role=employer', async (r) => {
    const res = await r.fetch({ maxRedirects: 0 });
    asked = new URL(res.headers().location);
    await r.fulfill({ status: 200, headers: { 'set-cookie': res.headers()['set-cookie'] }, contentType: 'text/html', body: '<h1>Pretend Google</h1>' });
  });
  await page.goto(`${HOST}/sign-up?role=employer`);
  await page.getByRole('link', { name: 'Continue with Google' }).click();
  await page.getByRole('heading', { name: 'Pretend Google' }).waitFor();
  assert.equal(asked.origin, 'https://accounts.google.com');
  assert.equal(asked.searchParams.get('redirect_uri'), `${HOST}/api/auth/google/callback`);
  assert.equal(asked.searchParams.get('scope'), 'openid email profile');
  await page.goto(`${HOST}/api/auth/google/callback?error=access_denied&state=${asked.searchParams.get('state')}`);
  await page.getByText('Google could not sign you in').waitFor();
  await page.screenshot({ path: `${SHOTS}/sign-in-google-phone.png`, fullPage: true });
});

test('an order is paid on ModemPay\'s page, and the plan starts only when ModemPay confirms it', async () => {
  let status = 'requires_payment_method'; let sent;
  const pretend = createServer(async (req, res) => {
    let body = ''; for await (const d of req) body += d;
    if (req.method === 'POST') sent = JSON.parse(body).data;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(req.method === 'POST' ? { status: true, data: { intent_secret: 'made-up', payment_link: 'https://test.checkout.modempay.com/made-up', amount: sent.amount, currency: 'GMD', status, expires_at: new Date(Date.now() + 36e5) } }
      : { id: 'intent-1', status, amount: sent.amount, currency: 'GMD', metadata: sent.metadata }));
  }).listen(4191, '127.0.0.1');
  try {
    const page = await visit({ mobile: true });
    await page.route('https://test.checkout.modempay.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>Pretend ModemPay</h1>' }));
    await page.goto(`${HOST}/sign-in`);
    await page.getByLabel('Email').fill('candidate@example.test');
    await page.getByLabel('Password').fill('test-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/candidate');
    const order = await page.evaluate(async () => {
      const call = (path, method, body) => fetch(`/api${path}`, { method, headers: { 'X-GHJ-Client': 'web', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
      const made = await call('/talent/mine', 'PUT', { consent: true, title: 'Made Up Analyst', category: 'Finance', summary: 'A made-up profile used only by the automated tests of this site. '.repeat(2), contactEmail: 'candidate@example.test' });
      const ordered = await call('/payments/orders', 'POST', { listingType: 'talent', plan: 'premium30', listingId: made.profile?.id });
      return ordered.payment ?? { made, ordered };
    });
    assert.equal(order.amount, 500, JSON.stringify(order));
    await page.goto(`${HOST}/account`);
    await page.getByRole('button', { name: 'Pay online with ModemPay' }).click();
    await page.getByRole('heading', { name: 'Pretend ModemPay' }).waitFor();
    assert.deepEqual([sent.amount, sent.currency, sent.metadata.order_id], [500, 'GMD', order.id]);
    assert.ok(!JSON.stringify(sent).includes('example.test')); // nothing about the person
    await page.goto(`${sent.return_url}&status=completed`); // the address alone proves nothing
    await page.getByText('ModemPay has not confirmed a payment').waitFor({ timeout: 20_000 });
    await page.getByText('awaiting payment').waitFor();
    status = 'successful';
    await page.reload();
    await page.getByText('Payment received. Thank you!').waitFor();
    await page.getByText('paid', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Pay online' }).count(), 0);
    await page.screenshot({ path: `${SHOTS}/paid-phone.png`, fullPage: true });
    assert.deepEqual(page.errors, []);
  } finally { pretend.close(); }
});
