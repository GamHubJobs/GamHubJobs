// The Mongoose schemas' own checks: the database's last line, behind the API's checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Application, Company, Job, JobCredit, TalentProfile, User } from '../src/models/index.js';

const id = () => new mongoose.Types.ObjectId();
const problems = async (doc) => { try { await doc.validate(); return []; } catch (err) { return Object.keys(err.errors).sort(); } };

test('the schemas refuse missing, wrong and oversized values', async () => {
  assert.deepEqual(await problems(new User({ email: 'not-an-email', name: 'Made Up', passwordHash: 'x', role: 'candidate' })), ['email']);
  assert.deepEqual(await problems(new User({ email: 'made.up@example.test', name: 'Made Up', passwordHash: 'x', role: 'owner' })), ['role']);
  assert.deepEqual(await problems(new User({ email: 'made.up@example.test', passwordHash: 'x', role: 'candidate' })), ['name']);

  const job = { slug: 'made-up-job', companyName: 'Made-up Ltd', title: 'Accounts Assistant' };
  assert.deepEqual(await problems(new Job(job)), []);
  assert.deepEqual(await problems(new Job({ ...job, title: 'x'.repeat(301), contactEmail: 'jobs at example', applyUrl: 'javascript:alert(1)', status: 'live' })),
    ['applyUrl', 'contactEmail', 'status', 'title']);
  assert.deepEqual(await problems(new Company({ slug: 'made-up', name: 'Made-up Ltd', website: 'data:text/html,hi' })), ['website']);

  const talent = { slug: 'made-up-talent', owner: id(), name: 'Awa Made-up', title: 'Accountant' };
  assert.deepEqual(await problems(new TalentProfile({ ...talent, skills: Array(51).fill('Excel'), visibility: 'everyone' })), ['skills', 'visibility']);

  assert.deepEqual(await problems(new Application({ job: id(), candidate: id(), status: 'maybe' })), ['cvId', 'status']);
  assert.deepEqual(await problems(new JobCredit({ user: id(), payment: id(), plan: 'premium30', total: 0, used: -1 })), ['total', 'used']);
});
