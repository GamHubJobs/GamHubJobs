// Starts the real server in staging mode, the way a host would.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connect, disconnect } from '../src/db.js';
import { hashPassword } from '../src/lib/crypto.js';
import { User } from '../src/models/index.js';

const URL_ = 'http://127.0.0.1:4200/api';
let mongo; let env; const servers = [];
const cwd = fileURLToPath(new URL('..', import.meta.url));
const start = (change = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, ['src/server.js'], { cwd, env: { ...env, ...change } });
  servers.push(child);
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; if (out.includes('API ready')) resolve({ ready: true, out }); });
  child.once('exit', () => resolve({ ready: false, out }));
});
before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const { PATH, SystemRoot } = process.env;
  env = { PATH, SystemRoot, NODE_ENV: 'production', APP_ENV: 'staging', PORT: '4200', MONGODB_URI: mongo.getUri('gamhub_staging'), APP_URL: 'https://staging.example.org',
    TRUST_PROXY: '1', SMTP_URL: 'smtps://127.0.0.1:1', MAIL_FROM: 'GamHub Jobs <jobs@example.org>', ACCEPT_UNSCANNED_CVS: 'true' };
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
  assert.match(cookie, /^__Host-ghj_sid=[\w-]+; .*Path=\/;.*HttpOnly; Secure; SameSite=Lax$/);
  assert.ok(!/Domain/i.test(cookie));
  assert.match(res.headers.get('strict-transport-security'), /max-age=31536000/);
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  const me = await fetch(`${URL_}/auth/me`, { headers: { cookie: cookie.split(';')[0] } });
  assert.equal((await me.json()).user.email, 'person@example.test');
  assert.equal((await signIn({ origin: 'http://localhost:5180' })).status, 403); // development addresses are not trusted
});

test('a broken setup stops with a list of what to fix, and no secrets', async () => {
  const { ready, out } = await start({ PORT: '4201', SMTP_URL: '', APP_ENV: 'production' });
  assert.equal(ready, false);
  assert.match(out, /SMTP_URL is missing/);
  assert.match(out, /production is pointed at a staging/);
  assert.ok(!out.includes('mongodb://'));
});
