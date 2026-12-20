// Changes to live jobs, what search engines read, old addresses, and backups.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { applyTo, browser, companyData, day, fails, jobData, liveJob, ok, setup, signedIn } from './helpers.js';
import { open, restore, save } from '../src/scripts/backup.js';
import { Company, Job } from '../src/models/index.js';

setup();
let dir; let site;
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'ghj-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html><head>\n<title>GamHub Jobs</title>\n<meta name="description" content="old">\n</head><body><div id="root"></div></body></html>');
  site = createApp({ rateLimits: false, clientDir: dir });
});
after(() => rmSync(dir, { recursive: true, force: true }));
const page = async (path, status = 200) => { const res = await request(site).get(path); assert.equal(res.status, status, path); return res; };
const data = (html) => JSON.parse(html.match(/<script type="application\/ld\+json" data-page>(.*?)<\/script>/)?.[1] ?? 'null');

test('new text for a live job waits for review while the old text stays up', async () => {
  const [employer, other, admin, visitor] = [await signedIn('employer'), await signedIn('employer'), await signedIn('admin'), browser()];
  const job = await liveJob(employer, admin, { title: 'Old title' });
  const before = await Job.findById(job.id);
  const title = async () => (await ok(visitor.get(`/jobs/${job.slug}`))).job.title;
  const { job: mine } = await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'New title', deadline: day(30) })));
  assert.deepEqual([mine.title, mine.change.title, mine.status], ['Old title', 'New title', 'approved']);
  const seen = (await ok(visitor.get(`/jobs/${job.slug}`))).job;
  assert.ok(seen.title === 'Old title' && !('change' in seen));
  await fails(other.put(`/jobs/${job.id}`, jobData()), 404);
  await fails(other.del(`/jobs/${job.id}/change`), 404);
  await fails(employer.get('/admin/job-changes'), 403);

  const [item] = (await ok(admin.get('/admin/job-changes'))).items;
  assert.equal((await ok(admin.get('/admin/report'))).jobChanges, 1);
  await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'Swapped after reading' })));
  await fails(admin.post(`/admin/job-changes/${job.id}`, { decision: 'approve', seen: item.changeAt }), 409, 'CHANGED');
  await fails(admin.post(`/admin/job-changes/${job.id}`, { decision: 'reject' }), 400);
  await ok(admin.post(`/admin/job-changes/${job.id}`, { decision: 'reject', note: 'Wrong employer' }));
  assert.equal((await ok(employer.get('/jobs/mine'))).items[0].changeNote, 'Wrong employer');
  assert.equal(await title(), 'Old title');

  await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'New title' })));
  await ok(admin.post(`/admin/job-changes/${job.id}`, { decision: 'approve' }));
  assert.equal(await title(), 'New title');
  await fails(admin.post(`/admin/job-changes/${job.id}`, { decision: 'approve' }), 404);
  const now = await Job.findById(job.id);
  for (const key of ['slug', 'plan', 'featured']) assert.equal(now[key], before[key], key);
  for (const key of ['approvedAt', 'expiresAt']) assert.equal(+now[key], +before[key], key); // no free extra time

  await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'Taken back' })));
  assert.equal((await ok(employer.del(`/jobs/${job.id}/change`))).job.change, null);
  await ok(employer.put(`/jobs/${job.id}`, jobData({ title: 'Closed first' })));
  await ok(employer.post(`/jobs/${job.id}/close`));
  assert.equal((await ok(admin.get('/admin/job-changes'))).total, 0);
});

test('a shared job link shows the job, and text in it cannot become code', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const job = await liveJob(employer, admin, { title: 'Nurse "A" <b>', description: `</script><script>alert(1)</script> $& ${'Made-up text. '.repeat(20)}` });
  const { text } = await page(`/job/${job.slug}`);
  assert.ok(text.includes('<title>Nurse &#34;A&#34; &#60;b&#62; at Made-up Ltd | GamHub Jobs</title>'));
  assert.ok(!/<script>alert|content="old"|<b>/.test(text));
  assert.ok(text.includes(`<link rel="canonical" href="${config.appUrl}/job/${job.slug}" data-page>`));
  assert.match(text, /property="og:title" content="Nurse/);
  const posting = data(text);
  assert.deepEqual([posting['@type'], posting.title, posting.employmentType, posting.validThrough, posting.directApply], ['JobPosting', 'Nurse "A" <b>', 'FULL_TIME', `${day(20)}T23:59:59Z`, true]);
  assert.ok(!JSON.stringify(posting).includes('jobs@example.test'));

  assert.ok((await page('/sitemap.xml')).text.includes(`/job/${job.slug}</loc>`));
  await ok(employer.post(`/jobs/${job.id}/close`));
  const closed = (await page(`/job/${job.slug}`)).text; // still opens, but is not offered to Google as open
  assert.ok(closed.includes('This job is closed.') && data(closed) === null);
  assert.ok(!(await page('/sitemap.xml')).text.includes(job.slug));
});

test('unreviewed, private and unknown pages are not for search engines', async () => {
  const employer = await signedIn('employer');
  const { job } = await ok(employer.post('/jobs', jobData({ title: 'Secret draft' })), 201);
  const { company } = await ok(employer.post('/companies', companyData({ name: 'Secret company' })), 201);
  for (const [path, status] of [[`/job/${job.slug}`, 404], [`/company/${company.slug}`, 404], ['/no-such-page', 404], ['/job/%E0%A4%A', 404], ['/__proto__', 404], ['/admin', 200], ['/account', 200], ['/talent', 200], ['/employer/jobs/abc/edit', 200]]) {
    const { text } = await page(path, status);
    assert.ok(text.includes('content="noindex"') && !text.includes('Secret') && !text.includes('canonical'), path);
  }
  for (const path of ['/', '/jobs', '/job-match', '/cv-builder', '/privacy']) assert.ok(!(await page(path)).text.includes('noindex'), path);
  await Company.updateOne({ _id: company.id }, { status: 'approved', approvedAt: new Date() });
  assert.equal(data((await page(`/company/${company.slug}`)).text)['@type'], 'Organization');
  const robots = await page('/robots.txt');
  assert.match(robots.text, /Sitemap: .*\/sitemap\.xml/);
});

test('addresses of the earlier website lead to the right page', async () => {
  for (const [from, to] of [['/job-search', '/jobs'], ['/talent-board/', '/talent'], ['/smart-ai-search', '/job-match'], ['/post-a-job', '/employer/post'], ['/career-guidance', '/career-guide'],
    ['/?job=some-job', '/job/some-job'], ['/?company=a%2Fb', '/company/a%2Fb'], ['/?profile=//evil.example', '/talent/%2F%2Fevil.example']]) {
    assert.equal((await page(from, 301)).headers.location, to, from);
  }
  await page('/?job=');
});

test('a backup can be checked and really restored, with its CV files', async () => {
  const [employer, admin, candidate] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate')];
  await applyTo(await liveJob(employer, admin), candidate);
  const { client, db } = mongoose.connection; const key = randomBytes(32); const file = join(dir, 'backup.ghjb');
  const counts = await save(db, file, key);
  assert.ok(counts.users >= 3 && counts.applications === 1 && counts['cvs.chunks'] >= 1 && !('sessions' in counts), JSON.stringify(counts));
  assert.ok(!readFileSync(file).includes('example.test')); // unreadable without the key
  await assert.rejects(save(db, file, key), /exists already/);
  assert.deepEqual(open(file, key).counts, counts);
  assert.throws(() => open(file, randomBytes(32)), /key is wrong/);
  const damaged = readFileSync(file); damaged[100] ^= 1; writeFileSync(join(dir, 'damaged'), damaged);
  assert.throws(() => open(join(dir, 'damaged'), key), /damaged/);

  await assert.rejects(restore(db, file, key), /"restore" in its name/);
  const target = client.db('gamhub_restore');
  assert.deepEqual(await restore(target, file, key), counts);
  for (const name of Object.keys(counts)) {
    const [a, b] = await Promise.all([db, target].map((d) => d.collection(name).find().sort({ _id: 1 }).toArray()));
    assert.deepEqual(b, a, name);
  }
  await assert.rejects(restore(target, file, key), /not empty/);
});
