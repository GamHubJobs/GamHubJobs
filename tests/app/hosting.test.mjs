// The API serving the built web app from one address, as a staging server would.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SHOTS, field, readPdf, visit } from './harness.mjs';
import { readFileSync } from 'node:fs';

const HOST = 'http://localhost:4100';
let server;
before(async () => {
  server = spawn(process.execPath, ['src/scripts/dev.js'], { cwd: fileURLToPath(new URL('../../server', import.meta.url)),
    env: { ...process.env, MONGODB_URI: '', NODE_ENV: 'development', PORT: '4100', APP_URL: HOST, CLIENT_DIR: '../client/dist' } });
  await new Promise((resolve, reject) => {
    let out = '';
    for (const s of [server.stdout, server.stderr]) s.on('data', (d) => { out += d; if (out.includes('Temporary database ready')) resolve(); });
    server.once('exit', () => reject(new Error(out)));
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
  for (const path of ['/..%2f..%2fserver/package.json', '/%2e%2e/%2e%2e/server/.env.example']) {
    assert.ok(!(await (await fetch(HOST + path)).text()).includes('MONGODB'), path);
  }
});
