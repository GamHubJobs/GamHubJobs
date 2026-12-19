import { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connect, disconnect } from '../src/db.js';
import { hashPassword } from '../src/lib/crypto.js';
import { outbox } from '../src/lib/mail.js';
import { hashRecovery, newRecoveryCodes, newSecret, seal } from '../src/lib/two-factor.js';
import { User } from '../src/models/index.js';

export const PASSWORD = 'correct horse';
export const PDF = Buffer.from('%PDF-1.4\nmade-up test file\n%%EOF');
let app; let passwordHash; let count = 0;

/** Starts an empty database for one test file. */
export function setup(options = { rateLimits: false }) {
  let mongo;
  before(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connect(mongo.getUri('test'));
    app = createApp(options);
    passwordHash = await hashPassword(PASSWORD);
  });
  after(async () => { await disconnect(); await mongo?.stop(); });
}

/** A browser with its own cookies. Sends the header the web app sends. */
export function browser() {
  const agent = request.agent(app);
  const call = (method) => (path, body) => {
    const r = agent[method](`/api${path}`).set('x-ghj-client', 'web');
    return body === undefined ? r : r.send(body);
  };
  return { agent, get: call('get'), post: call('post'), put: call('put'), patch: call('patch'), del: call('delete') };
}

/** Two-step verification that is already on, with its secret and recovery codes to sign in with. */
export function twoFactor() {
  const secret = newSecret(); const codes = newRecoveryCodes();
  return { secret, codes, twoFactor: { secret: seal(secret), lastStep: 0, enabledAt: new Date(), recovery: codes.map(hashRecovery) } };
}
export async function signedIn(role, extra = {}) {
  const tf = role === 'admin' ? twoFactor() : null;
  const email = `${role}${++count}@example.test`;
  const user = await User.create({ email, name: `Test ${role}`, phone: '+2200000000', role, passwordHash, emailVerifiedAt: new Date(), ...(tf && { twoFactor: tf.twoFactor }), ...extra });
  const b = browser();
  await ok(b.post('/auth/sign-in', { email, password: PASSWORD }));
  if (tf) await ok(b.post('/auth/two-factor/verify', { code: tf.codes[0] }), 204);
  return { ...b, user, email, ...tf };
}

export async function ok(req, status = 200) {
  const res = await req;
  assert.equal(res.status, status, `${res.req.method} ${res.req.path}: ${JSON.stringify(res.body)}`);
  return res.body;
}
export async function fails(req, status, code) {
  const res = await req;
  assert.equal(res.status, status, `${res.req.method} ${res.req.path}: ${JSON.stringify(res.body)}`);
  if (code) assert.equal(res.body.error.code, code);
  return res.body.error;
}

export const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
export const jobData = (over = {}) => ({
  title: 'Test Accountant', companyName: 'Made-up Ltd', contactEmail: 'jobs@example.test', location: 'Banjul', category: 'Finance',
  type: 'Full-Time', description: 'A made-up job used only by the automated tests. '.repeat(4), deadline: day(20), plan: 'free', ...over,
});
export const companyData = (over = {}) => ({
  name: 'Made-up Ltd', description: 'A made-up company used only by the automated tests. '.repeat(2), industry: 'Finance',
  location: 'Banjul', email: 'info@example.test', ...over,
});
export const talentData = (over = {}) => ({
  title: 'Test Designer', category: 'Design', summary: 'A made-up profile used only by the automated tests. '.repeat(3),
  contactEmail: 'private@example.test', contactPhone: '+2201111111', consent: true, ...over,
});

export async function liveJob(employer, admin, over) {
  const { job } = await ok(employer.post('/jobs', jobData(over)), 201);
  await ok(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'approve' }));
  return job;
}
export const uploadCv = (person, buffer = PDF, name = 'my cv.pdf') =>
  person.agent.post('/api/cvs').set('x-ghj-client', 'web').attach('file', buffer, name);
export async function applyTo(job, candidate) {
  const { cv } = await ok(uploadCv(candidate), 201);
  const { application } = await ok(candidate.post(`/applications/jobs/${job.id}`, { cvId: cv.id, coverLetter: 'Hello' }), 201);
  return { application, cv };
}
export const lastMail = (to) => outbox.findLast((m) => m.to === to);
export const mailToken = (to) => lastMail(to).text.match(/#([\w-]+)/)[1];
