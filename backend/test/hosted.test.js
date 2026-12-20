// Starts the real server in staging mode, the way a host would.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connect, disconnect } from '../src/db.js';
import { hashPassword } from '../src/lib/crypto.js';
import { EmailToken, Job, User } from '../src/models/index.js';

const URL_ = 'http://127.0.0.1:4200/api';
let mongo; let env; const servers = [];
const cwd = fileURLToPath(new URL('..', import.meta.url));
const start = (change = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, ['src/server.js'], { cwd, env: { ...env, ...change } });
  servers.push(child);
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; if (out.includes('API ready')) resolve({ ready: true, out, log: () => out }); });
  child.once('exit', () => resolve({ ready: false, out }));
});
before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const { PATH, SystemRoot } = process.env;
  env = { PATH, SystemRoot, NODE_ENV: 'production', APP_ENV: 'staging', PORT: '4200', MONGODB_URI: mongo.getUri('gamhub_staging'), APP_URL: 'https://staging.example.org',
    TRUST_PROXY: '1', SMTP_URL: 'smtps://127.0.0.1:1', MAIL_FROM: 'GamHub Jobs <jobs@example.org>', ACCEPT_UNSCANNED_CVS: 'true',
    TWO_FACTOR_KEY: Buffer.alloc(32, 7).toString('base64') };
  await connect(mongo.getUri('gamhub_staging'));
  await User.create({ email: 'person@example.test', name: 'Made Up', role: 'candidate', passwordHash: await hashPassword('correct horse'), emailVerifiedAt: new Date() });
});
after(async () => { for (const s of servers) s.kill(); await disconnect(); await mongo.stop(); });

const signIn = (headers = {}) => fetch(`${URL_}/auth/sign-in`, { method: 'POST', body: JSON.stringify({ email: 'person@example.test', password: 'correct horse' }),
  headers: { 'content-type': 'application/json', 'x-ghj-client': 'web', origin: 'https://staging.example.org', ...headers } });

test('staging runs with secure cookies, https only, and hidden from search engines', async () => {
  const started = await start();
  assert.ok(started.ready, started.out);
  const res = await signIn();
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /^__Host-ghj_sid=[\w.-]+; .*Path=\/;.*HttpOnly; Secure; SameSite=Lax$/);
  assert.ok(!/Domain/i.test(cookie));
  assert.match(res.headers.get('strict-transport-security'), /max-age=31536000/);
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  const me = await fetch(`${URL_}/auth/me`, { headers: { cookie: cookie.split(';')[0] } });
  assert.equal((await me.json()).user.email, 'person@example.test');
  assert.equal((await signIn({ origin: 'http://localhost:5180' })).status, 403); // development addresses are not trusted
  // One line per request, with the route and result and nothing about the person.
  const log = started.log();
  assert.match(log, /"route":"\/api\/auth\/sign-in","status":200/);
  assert.ok(!/person@|Made Up|correct horse|_staging|127\.0\.0\.1/.test(log), log);
});

test('a broken setup stops with a list of what to fix, and no secrets', async () => {
  const { ready, out } = await start({ PORT: '4201', SMTP_URL: '', APP_ENV: 'production' });
  assert.equal(ready, false);
  assert.match(out, /SMTP_URL is missing/);
  assert.match(out, /production is pointed at a staging/);
  assert.ok(!out.includes('mongodb://'));
});

test('the web app on Netlify is trusted only when Netlify signs the request', async () => {
  const secret = 'made-up-netlify-secret-for-tests-only-1234';
  const started = await start({ PORT: '4202', NETLIFY_PROXY_SECRET: secret, GOOGLE_CLIENT_ID: 'made-up-id', GOOGLE_CLIENT_SECRET: 'made-up-secret' });
  assert.ok(started.ready, started.out);
  const site = 'https://ghj-test.netlify.app';
  const sign = (key = secret, claims = {}) => jwt.sign({ iss: 'netlify', site_url: site, deploy_context: 'production', ...claims }, key, { algorithm: 'HS256', expiresIn: 60 });
  const signInAt = (headers) => fetch('http://127.0.0.1:4202/api/auth/sign-in', { method: 'POST', body: JSON.stringify({ email: 'person@example.test', password: 'correct horse' }),
    headers: { 'content-type': 'application/json', 'x-ghj-client': 'web', origin: site, ...headers } });
  assert.equal((await signInAt({ 'x-nf-sign': sign() })).status, 200);
  assert.equal((await signInAt({})).status, 403); // the address alone proves nothing
  assert.equal((await signInAt({ 'x-nf-sign': sign('another-secret-that-is-long-enough-123') })).status, 403);
  assert.equal((await signInAt({ 'x-nf-sign': sign(secret, { iss: 'someone' }) })).status, 403);
  assert.equal((await signInAt({ 'x-nf-sign': sign(secret, { site_url: 'http://ghj-test.netlify.app' }) })).status, 403);
  // Google sends the person back to the site they started on.
  const google = async (headers) => decodeURIComponent((await fetch('http://127.0.0.1:4202/api/auth/google', { headers, redirect: 'manual' })).headers.get('location'));
  assert.match(await google({ 'x-nf-sign': sign() }), /redirect_uri=https:\/\/ghj-test\.netlify\.app\/api\/auth\/google\/callback/);
  assert.match(await google({}), /redirect_uri=https:\/\/staging\.example\.org\/api\/auth\/google\/callback/);
  assert.ok(!started.log().includes(secret));
});

const run = (script, ...args) => new Promise((resolve) => {
  const child = spawn(process.execPath, [`src/scripts/${script}.js`, ...args], { cwd, env });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
  child.once('exit', (code) => resolve({ code, out }));
});

test('the backup and member scripts run from the command line, and print counts only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ghj-')); const file = join(dir, 'one.ghjb'); const list = join(dir, 'list.csv');
  const normal = env;
  try {
    assert.match((await run('backup', 'save', file)).out, /Set BACKUP_KEY first/);
    env = { ...normal, BACKUP_KEY: (await run('backup', 'new-key')).out.trim() };
    const saved = await run('backup', 'save', file);
    assert.equal(saved.code, 0, saved.out);
    assert.match((await run('backup', 'check', file)).out, /complete/);
    assert.match((await run('backup', 'restore', file)).out, /"restore" in its name/);
    env = { ...env, MONGODB_URI: mongo.getUri('gamhub_staging_restore') };
    const restored = await run('backup', 'restore', file);
    assert.equal(restored.code, 0, restored.out);
    env = normal;
    writeFileSync(list, 'email,confirmed,created_at,name,phone,role\nmember@example.test,true,2026-05-01T00:00:00Z,,,user\n');
    const trial = await run('import-members', list);
    assert.match(trial.out, /added: 1[\s\S]*Nothing was changed/);
    assert.equal(await User.countDocuments({ email: 'member@example.test' }), 0);
    const real = await run('import-members', list, '--write');
    assert.equal(real.code, 0, real.out);
    assert.equal(await User.countDocuments({ email: 'member@example.test' }), 1);
    assert.ok(![saved, restored, trial, real].some((r) => /@|mongodb:/.test(r.out)));
  } finally { env = normal; rmSync(dir, { recursive: true, force: true }); }
});

test('the scripts make, reset and remove an administrator', async () => {
  const email = 'person@example.test';
  const find = () => User.findOne({ email }).select('+twoFactor');
  const made = await run('make-admin', email);
  assert.equal(made.code, 0, made.out);
  assert.match(made.out, /\n {2}[\w-]{43}\n/);
  assert.equal((await find()).role, 'admin');
  assert.equal(await EmailToken.countDocuments({ kind: 'two-factor' }), 1);
  await User.updateOne({ email }, { twoFactor: { secret: 'old', enabledAt: new Date(), recovery: ['x'] } });
  const reset = await run('make-admin', email, '--reset-code');
  assert.equal(reset.code, 0, reset.out);
  assert.equal((await find()).twoFactor, undefined);
  assert.equal(await EmailToken.countDocuments({ kind: 'two-factor' }), 1); // the first code stopped working
  const removed = await run('make-admin', email, '--remove');
  assert.equal((await find()).role, 'employer');
  assert.match(removed.out, /no administrator now/);
  assert.equal(await EmailToken.countDocuments({ kind: 'two-factor' }), 0);
  assert.equal((await run('make-admin', 'nobody@example.test')).code, 1);
  assert.equal((await run('make-admin', email, '--reset-code')).code, 1); // not an administrator any more
});

test('made-up data can be added twice, and never to production', async () => {
  for (let i = 0; i < 2; i++) { const r = await run('seed-made-up'); assert.equal(r.code, 0, r.out); }
  assert.equal(await Job.countDocuments({ slug: /^made-up-job/ }), 3);
  assert.ok((await User.find({ email: /^(employer|candidate)/ })).every((u) => u.email.endsWith('@example.test')));
  const before = env;
  env = { ...env, APP_ENV: 'production', MONGODB_URI: env.MONGODB_URI.replace('_staging', '') };
  const r = await run('seed-made-up'); env = before;
  assert.notEqual(r.code, 0); assert.match(r.out, /does not belong in production/);
});

test('the setup check names what is broken without showing secrets', async () => {
  const { code, out } = await run('check-setup');
  assert.equal(code, 1);
  assert.match(out, /OK {6}database can write in transactions/);
  assert.match(out, /PROBLEM email sign-in/); // nothing listens there
  assert.ok(!/mongodb:\/\/|smtps:\/\//.test(out), out);
});
