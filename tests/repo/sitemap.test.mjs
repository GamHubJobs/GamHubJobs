// The build's sitemap: approved database jobs are added when GHJ_SITEMAP_FROM_DB=1, read as a visitor would read them,
// and the build never fails or calls anything when the database is off or unreachable. Builds into a temporary folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeBackend, PEOPLE } from '../e2e/platform-backend.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));

function build(env) {
  const out = mkdtempSync(path.join(tmpdir(), 'ghj-build-'));
  return new Promise((resolve, reject) => {
    execFile(process.execPath, ['build.mjs'], { cwd: root, env: { ...process.env, GHJ_BUILD_OUT: out, ...env } }, (err, stdout, stderr) => {
      if (err) return reject(err);
      const sitemap = readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
      rmSync(out, { recursive: true, force: true });
      resolve({ sitemap, log: stdout + stderr });
    });
  });
}

test('approved database jobs are added to the sitemap; pending, closed and expired ones are not', async () => {
  const b = await makeBackend();
  const post = async (title, extra = {}) => (await b.rpc(PEOPLE.employer.id, 'submit_job', { p: { title, company: 'Example Ltd',
    email: 'hr@example.test', description: 'A made-up job used only by the automated tests.', ...extra } })).id;
  await b.sql(`update public.app_settings set value = 'true' where key = 'platform_submissions'`);
  await b.sql(`insert into public.job_credits (user_id, total, used, plan) values ($1, 10, 0, null)`, [PEOPLE.employer.id]);
  const live = await post('Live Sitemap Job');
  const closed = await post('Closed Sitemap Job', { plan: 'premium30' });
  const expired = await post('Expired Sitemap Job', { plan: 'premium30' });
  await post('Pending Sitemap Job', { plan: 'premium30' });
  for (const id of [live, closed, expired]) await b.rpc(PEOPLE.admin.id, 'admin_review', { p_kind: 'job', p_id: id, p_approve: true, p_note: null });
  await b.rpc(PEOPLE.employer.id, 'close_my_job', { p_id: closed });
  await b.sql("update public.jobs set expires_at = now() - interval '1 day' where id = $1", [expired]);

  const seen = [];
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    seen.push({ path: u.pathname, query: u.search, key: req.headers.apikey });
    // Answer exactly what the query asks, as a visitor (row security on), so a forbidden column or row would fail here.
    const { rows } = await b.as(null, `select slug, deadline, expires_at, updated_at from public.jobs
      where approved = true and rejected = false and closed_at is null and slug is not null`);
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(rows));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const { sitemap } = await build({ GHJ_SITEMAP_FROM_DB: '1', GHJ_SUPABASE_URL: `http://127.0.0.1:${server.address().port}` });
    const [slug] = (await b.sql('select slug from public.jobs where id = $1', [live])).map((r) => r.slug);
    assert.match(sitemap, new RegExp(`/job/${slug}</loc>`));
    assert.doesNotMatch(sitemap, /closed-sitemap-job|pending-sitemap-job|expired-sitemap-job/);
    assert.match(sitemap, /\/company\//, 'static entries are still there');
    assert.equal(seen.length, 1);
    assert.equal(seen[0].path, '/rest/v1/jobs');
    assert.match(seen[0].query, /approved=eq\.true/);
    assert.match(seen[0].key, /^eyJ/, 'the public key the page uses, not a server key');
  } finally { server.close(); }
});

test('the build still works, with static listings only, when the database is unreachable or not switched on', async () => {
  const down = await build({ GHJ_SITEMAP_FROM_DB: '1', GHJ_SUPABASE_URL: 'http://127.0.0.1:9' });
  assert.match(down.log, /database jobs left out/);
  assert.match(down.sitemap, /<urlset/);
  const off = await build({ GHJ_SITEMAP_FROM_DB: '' });
  assert.doesNotMatch(off.log, /sitemap:/, 'no database call unless switched on');
  assert.equal(off.sitemap.replace(/<lastmod>[^<]+/g, ''), down.sitemap.replace(/<lastmod>[^<]+/g, ''));
});
