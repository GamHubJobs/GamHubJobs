import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, browser, fails, liveJob, ok, setup, signedIn } from './helpers.js';
import { PracticeSession, SavedDocument } from '../src/models/index.js';

setup();

const question = (over = {}) => ({
  id: 'req0-teamwork', kind: 'competency', level: 2, q: 'Tell me about a time you helped a team.', assess: 'Teamwork', star: true, words: [80, 220],
  source: 'Requirement', keys: [{ label: 'Teamwork', terms: ['team'] }], include: ['An example'], avoid: [], outline: ['Situation: where'], follow: [], reqIndex: 0, ...over,
});
const practice = (over = {}) => ({ level: 2, timed: true, timeLimit: 180, questions: [question()], idx: 0, ...over });
const answer = { text: 'Made-up answer', score: 70, criteria: [70, 60], timeUsed: 12, at: 1, attempts: 1, method: 'write' };

test('a saved CV can be read and changed only by its owner', async () => {
  const [a, b] = [await signedIn('candidate'), await signedIn('candidate')];
  assert.equal((await ok(a.get('/documents/cv'))).item, null);
  const photo = `data:image/jpeg;base64,${'A'.repeat(400_000)}`; // larger than other requests may be
  const { item } = await ok(a.put('/documents/cv', { rev: 0, data: { fullname: 'Made Up', photo, skills: [{ name: 'Excel' }] } }));
  assert.equal(item.rev, 1);
  assert.equal((await ok(a.get('/documents/cv'))).item.data.photo, photo);
  assert.equal((await ok(b.get('/documents/cv'))).item, null);
  await ok(b.put('/documents/cv', { rev: 0, data: { fullname: 'Someone Else' } }));
  await ok(b.del('/documents/cv'), 204);
  assert.equal((await ok(a.get('/documents/cv'))).item.data.fullname, 'Made Up');
});

test('an older copy cannot overwrite a newer one', async () => {
  const a = await signedIn('candidate');
  await ok(a.put('/documents/cv', { rev: 0, data: { fullname: 'One' } }));
  await fails(a.put('/documents/cv', { rev: 0, data: { fullname: 'Two' } }), 409, 'CHANGED_ELSEWHERE');
  await ok(a.put('/documents/cv', { rev: 1, data: { fullname: 'Three' } }));
  await fails(a.put('/documents/cv', { rev: 1, data: { fullname: 'Four' } }), 409, 'CHANGED_ELSEWHERE');
  assert.equal((await ok(a.get('/documents/cv'))).item.data.fullname, 'Three');
  const c = await signedIn('candidate');
  const both = await Promise.all([1, 2].map(() => c.put('/documents/cv', { rev: 0, data: {} })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
});

test('unknown fields, unsafe photos and oversized text are refused', async () => {
  const a = await signedIn('candidate');
  for (const data of [{ user: 'x' }, { photo: 'data:image/svg+xml;base64,AAAA' }, { photo: 'https://example.test/x.png' }, { summary: 'x'.repeat(1001) },
    { skills: Array(61).fill({ name: 'x' }) }, { experience: [{ title: 'x', admin: true }] }]) {
    await fails(a.put('/documents/cv', { rev: 0, data }), 400, 'INVALID_INPUT');
  }
  for (const data of [{ checks: { 'a.b': [] } }, { checks: { $set: [] } }, { checks: { it: Array(201).fill('x') } }, { selfSkills: { it: { t0: 'expert' } } }]) {
    await fails(a.put('/documents/career', { rev: 0, data }), 400, 'INVALID_INPUT');
  }
  await fails(a.put('/documents/cv', { rev: 0, data: { summary: 'x'.repeat(1_100_000) } }), 413);
  assert.equal(await SavedDocument.countDocuments({ user: a.user._id }), 0);
});

test('signed-out visitors cannot use saved documents', async () => {
  const b = browser();
  for (const path of ['/documents/cv', '/documents/career', '/documents/letters', '/practice', '/practice/job/x']) await fails(b.get(path), 401);
  await fails(b.put('/documents/cv', { rev: 0, data: {} }), 401);
  await fails(b.put('/documents/cv', { rev: 0, data: { summary: 'x'.repeat(300_000) } }), 401); // refused before it is read
  const a = await signedIn('candidate');
  await fails(a.agent.put('/api/documents/cv').send({ rev: 0, data: {} }), 403, 'CSRF');
});

test('cover letters belong to one person and have a limit', async () => {
  const [a, b] = [await signedIn('candidate'), await signedIn('candidate')];
  const { item } = await ok(a.post('/documents/letters', { data: { jobTitle: 'Accountant', company: 'Made-up Ltd' } }), 201);
  await ok(a.put(`/documents/letters/${item.id}`, { rev: 1, data: { jobTitle: 'Auditor' } }));
  await fails(a.put(`/documents/letters/${item.id}`, { rev: 1, data: {} }), 409, 'CHANGED_ELSEWHERE');
  await fails(b.get(`/documents/letters/${item.id}`), 404);
  await fails(b.put(`/documents/letters/${item.id}`, { rev: 2, data: {} }), 404);
  await fails(b.del(`/documents/letters/${item.id}`), 404);
  assert.equal((await ok(b.get('/documents/letters'))).items.length, 0);
  // The CV cannot be reached through the letter routes.
  const { item: cv } = await ok(a.put('/documents/cv', { rev: 0, data: {} }));
  await fails(a.get(`/documents/letters/${cv.id}`), 404);
  for (let i = 1; i < 30; i++) await ok(a.post('/documents/letters', { data: {} }), 201);
  await fails(a.post('/documents/letters', { data: {} }), 409, 'LETTER_LIMIT');
  await ok(a.del(`/documents/letters/${item.id}`), 204);
  assert.equal((await ok(a.get('/documents/letters'))).items.length, 29);
});

test('career guide progress is saved', async () => {
  const a = await signedIn('candidate');
  const data = { target: 'it', checks: { it: ['s0r0'], grow: ['cv:0'] }, selfSkills: { it: { t0: 'have' } }, guidesDone: ['cv'], viewed: ['it'], quiz: { index: 2, answers: { q1: 'a' }, completed: false } };
  await ok(a.put('/documents/career', { rev: 0, data }));
  assert.deepEqual((await ok(a.get('/documents/career'))).item.data, data);
});

test('interview practice is private, one at a time, and fixed once finished', async () => {
  const [employer, admin, a, b] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const path = `/practice/job/${job.slug}`;
  await fails(a.post('/practice/job/no-such-job', { data: practice() }), 404);
  const { item } = await ok(a.post(path, { data: practice() }), 201);
  assert.equal(item.jobTitle, job.title);
  await fails(a.post(path, { data: practice() }), 409, 'PRACTICE_ACTIVE');
  await ok(b.post(path, { data: practice() }), 201); // someone else can practise for the same job

  const answered = practice({ idx: 1, answers: { 'req0-teamwork': answer }, timeUsed: { 'req0-teamwork': 12.4 } });
  await fails(b.put(`/practice/${item.id}`, { rev: 1, data: answered }), 404);
  await fails(b.del(`/practice/${item.id}`), 404);
  assert.equal((await ok(a.get(`/practice/${item.id}`))).item.rev, 1);
  for (const who of [b, employer, admin]) await fails(who.get(`/practice/${item.id}`), 404);
  await ok(a.put(`/practice/${item.id}`, { rev: 1, data: answered }));
  const summary = { avg: 70, criteria: [70, 60], count: 1, reqTotal: 2, reqCovered: 1 };
  const done = await ok(a.put(`/practice/${item.id}`, { rev: 2, finished: true, data: { ...answered, summary } }));
  assert.equal(done.item.status, 'completed');
  await fails(a.put(`/practice/${item.id}`, { rev: 3, data: practice() }), 404);
  await ok(a.post(path, { data: practice() }), 201); // a new one can start now

  const [line] = (await ok(a.get('/practice'))).items;
  assert.deepEqual([line.jobSlug, line.sessions, line.active, line.best], [job.slug, 1, true, 70]);
  assert.ok(!JSON.stringify(line).includes('Made-up answer'));
  for (const who of [employer, admin]) assert.equal((await ok(who.get(path))).items.length, 0);
  await ok(a.del(path), 204);
  assert.equal((await ok(a.get(path))).items.length, 0);
  assert.equal((await ok(b.get(path))).items.length, 1);
});

test('deleting an account removes its documents and practice, and nobody else\'s', async () => {
  const [employer, admin, a, b] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  for (const who of [a, b]) {
    await ok(who.put('/documents/cv', { rev: 0, data: { fullname: 'Made Up' } }));
    await ok(who.post('/documents/letters', { data: {} }), 201);
    await ok(who.post(`/practice/job/${job.slug}`, { data: practice() }), 201);
  }
  await ok(a.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' }));
  assert.equal(await SavedDocument.countDocuments({ user: a.user._id }), 0);
  assert.equal(await PracticeSession.countDocuments({ user: a.user._id }), 0);
  assert.equal(await SavedDocument.countDocuments({ user: b.user._id }), 2);
  assert.equal(await PracticeSession.countDocuments({ user: b.user._id }), 1);
});

test('the job index lists open jobs only, without private details', async () => {
  const [employer, admin] = [await signedIn('employer'), await signedIn('admin')];
  const job = await liveJob(employer, admin, { title: 'Index tester' });
  const find = async () => (await ok(browser().get('/jobs/index'))).items.find((j) => j.slug === job.slug);
  assert.deepEqual(Object.keys(await find()).sort(), ['category', 'companyName', 'location', 'slug', 'title', 'type']);
  await ok(employer.post(`/jobs/${job.id}/close`));
  assert.equal(await find(), undefined);
});
