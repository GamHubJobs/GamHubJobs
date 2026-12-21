// The development build: `node build.mjs --dev` points the site at the development project from a private file,
// writes elsewhere, and refuses the live project and secret keys. The normal build never reads that file.
// Every project name and key here is made up; keys are put together while the test runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const config = readFileSync(path.join(root, 'script.js'), 'utf8');
const liveUrl = /SUPABASE_URL:\s*'([^']+)'/.exec(config)[1];
const liveRef = new URL(liveUrl).hostname.split('.')[0];
const DEV_REF = 'abcdefghijklmnopqrst';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => [b64({ alg: 'HS256', typ: 'JWT' }), b64(claims), 'c2lnbmF0dXJl'].join('.');

function run(args, envFile) {
  const out = mkdtempSync(path.join(tmpdir(), 'ghj-dev-'));
  writeFileSync(path.join(out, 'keep.txt'), 'an earlier build');
  return new Promise((resolve) => {
    execFile(process.execPath, ['build.mjs', ...args], { cwd: root, env: { ...process.env, GHJ_BUILD_OUT: out, GHJ_DEV_ENV_FILE: envFile, GHJ_SITEMAP_FROM_DB: '' } },
      (err, stdout, stderr) => {
        const read = (f) => (existsSync(path.join(out, f)) ? readFileSync(path.join(out, f), 'utf8') : '');
        const js = existsSync(path.join(out, 'assets')) ? readdirSync(path.join(out, 'assets')).filter((f) => /^app\..*\.js$/.test(f)).map((f) => read(`assets/${f}`)).join('') : '';
        const result = { code: err ? err.code : 0, log: stdout + stderr, html: read('index.html'), robots: read('robots.txt'), js, kept: existsSync(path.join(out, 'keep.txt')) };
        rmSync(out, { recursive: true, force: true });
        resolve(result);
      });
  });
}

function envFile(lines) {
  const dir = mkdtempSync(path.join(tmpdir(), 'ghj-devenv-'));
  const f = path.join(dir, 'dev.env');
  writeFileSync(f, lines.join('\n'));
  return f;
}

test('a development build uses the development project, is marked, is never indexed and leaves the live project out', async () => {
  const key = jwt({ iss: 'supabase', ref: DEV_REF, role: 'anon' });
  const r = await run(['--dev'], envFile(['# made up', `GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co/`, `GHJ_DEV_SUPABASE_PUBLIC_KEY="${key}"`]));
  assert.equal(r.code, 0, r.log);
  assert.ok(r.js.includes(`https://${DEV_REF}.supabase.co`) && r.js.includes(key));
  assert.ok(!r.js.includes(liveRef) && !r.html.includes(liveRef), 'the live project must not appear anywhere');
  assert.match(r.html, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(r.html, /id="ghj-dev-badge"/);
  assert.equal(r.robots, 'User-agent: *\nDisallow: /\n');
  assert.match(r.log, /Built for DEVELOPMENT/);
});

test('the new publishable keys are accepted too', async () => {
  const r = await run(['--dev'], envFile([`GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co`, 'GHJ_DEV_SUPABASE_PUBLIC_KEY=sb_publishable_madeUpForTests123']));
  assert.equal(r.code, 0, r.log);
  assert.ok(r.js.includes('sb_publishable_madeUpForTests123'));
});

test('the development build refuses the live project, secret keys and a missing file, and deletes nothing', async () => {
  const cases = [
    ['live address', [`GHJ_DEV_SUPABASE_URL=${liveUrl}`, 'GHJ_DEV_SUPABASE_PUBLIC_KEY=sb_publishable_x'], /LIVE project/],
    ['live key', [`GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co`, `GHJ_DEV_SUPABASE_PUBLIC_KEY=${jwt({ ref: liveRef, role: 'anon' })}`], /LIVE project/],
    ['service_role key', [`GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co`, `GHJ_DEV_SUPABASE_PUBLIC_KEY=${jwt({ ref: DEV_REF, role: 'service_role' })}`], /service_role/],
    ['secret key', [`GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co`, 'GHJ_DEV_SUPABASE_PUBLIC_KEY=sb_secret_madeUp'], /SECRET key/],
    ['other address', ['GHJ_DEV_SUPABASE_URL=https://example.com', 'GHJ_DEV_SUPABASE_PUBLIC_KEY=sb_publishable_x'], /not a Supabase project address/],
    ['empty key', [`GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co`, 'GHJ_DEV_SUPABASE_PUBLIC_KEY='], /must both be filled in/],
  ];
  for (const [label, lines, why] of cases) {
    const r = await run(['--dev'], envFile(lines));
    assert.notEqual(r.code, 0, label);
    assert.match(r.log, why, label);
    assert.ok(r.kept, `${label}: nothing may be deleted when the build stops`);
    assert.doesNotMatch(r.log, /\n\s+at /, `${label}: a plain message, not a stack trace`);
  }
  const missing = await run(['--dev'], path.join(tmpdir(), 'no-such-dir', 'dev.env'));
  assert.notEqual(missing.code, 0);
  assert.match(missing.log, /dev\.env is missing/);
});

test('the normal build never reads the development file', async () => {
  const r = await run([], envFile([`GHJ_DEV_SUPABASE_URL=https://${DEV_REF}.supabase.co`, 'GHJ_DEV_SUPABASE_PUBLIC_KEY=sb_publishable_x']));
  assert.equal(r.code, 0, r.log);
  assert.ok(r.js.includes(liveUrl) && !r.js.includes(DEV_REF));
  assert.doesNotMatch(r.html, /ghj-dev-badge|noindex/);
  assert.match(r.robots, /Allow: \/\nDisallow: \/dashboard/);
});

test('the local server gives pages, keeps to its folder and answers only this computer', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'ghj-serve-'));
  mkdirSync(path.join(dir, 'assets'));
  writeFileSync(path.join(dir, 'index.html'), '<p>home</p>');
  writeFileSync(path.join(dir, 'assets', 'a.js'), 'ok()');
  const child = spawn(process.execPath, ['scripts/serve-dev.mjs'], { cwd: root, env: { ...process.env, GHJ_SERVE_DIR: dir, PORT: '0' } });
  const base = await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => { const m = /http:\/\/localhost:(\d+)/.exec(String(d)); if (m) resolve(`http://127.0.0.1:${m[1]}`); });
    child.on('exit', (c) => reject(new Error(`server stopped (${c})`)));
  });
  try {
    const get = async (p) => { const r = await fetch(base + p); return [r.status, await r.text()]; };
    assert.deepEqual(await get('/'), [200, '<p>home</p>']);
    assert.deepEqual(await get('/dashboard'), [200, '<p>home</p>']);
    assert.deepEqual(await get('/assets/a.js'), [200, 'ok()']);
    assert.equal((await get('/assets/missing.js'))[0], 404);
    for (const p of ['/..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/package.json', '/..\\..\\package.json']) {
      const [, body] = await get(p);
      assert.ok(!body.includes('"scripts"'), `${p} must not leave the folder`);
    }
  } finally {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
