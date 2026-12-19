import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config.js';
import { listCvs } from '../src/lib/files.js';
import { addMonths, cvAccessUntil, jobEndsAt } from '../src/lib/policies.js';
import { Application, AuditLog, Job, Session, TalentProfile, User } from '../src/models/index.js';
import { PASSWORD, applyTo, browser, fails, liveJob, ok, setup, signedIn, talentData, uploadCv } from './helpers.js';

setup();
const off = { cvAccessMonths: config.cvAccessMonths, contactPolicy: config.contactPolicy };
afterEach(() => Object.assign(config, off));
const ago = (days) => new Date(Date.now() - days * 86_400_000);
const cast = async () => ({ employer: await signedIn('employer'), admin: await signedIn('admin'), c: await signedIn('candidate') });
async function liveProfile(person, admin, over) {
  const { profile } = await ok(person.put('/talent/mine', talentData(over)));
  await ok(admin.post(`/admin/listings/talent/${profile.id}/review`, { decision: 'approve' }));
  return profile;
}

/* ── CV time limit ── */
test('the time limit counts from when the job really ended', () => {
  const d = (s) => new Date(s);
  assert.equal(jobEndsAt({}), null);
  assert.deepEqual(jobEndsAt({ deadline: d('2026-03-10'), expiresAt: d('2026-04-01') }), d('2026-03-11')); // deadlines last all day
  assert.deepEqual(jobEndsAt({ deadline: d('2026-03-10'), closedAt: d('2026-02-01T10:00:00Z') }), d('2026-02-01T10:00:00Z'));
  assert.deepEqual(addMonths(d('2026-08-31T09:00:00Z'), 6), d('2027-02-28T09:00:00Z'));
  assert.deepEqual(addMonths(d('2026-12-19'), 6), d('2027-06-19'));
  assert.equal(cvAccessUntil({ closedAt: d('2020-01-01') }, 0), null); // off
  assert.equal(cvAccessUntil({}, 6), null); // a job that never ended
});

test('off by default: nothing ends, however old the job', async () => {
  const { employer, admin, c } = await cast();
  const job = await liveJob(employer, admin);
  const { cv } = await applyTo(job, c);
  await Job.updateOne({ _id: job.id }, { closedAt: ago(2000), status: 'closed' });
  await ok(employer.get(`/cvs/${cv.id}`));
});

test('after the limit the employer loses the CV, and the candidate loses nothing', async () => {
  const { employer, admin, c } = await cast();
  const job = await liveJob(employer, admin);
  const { cv, application } = await applyTo(job, c);
  config.cvAccessMonths = 6;
  await ok(employer.post(`/jobs/${job.id}/close`));
  await ok(employer.get(`/cvs/${cv.id}`));
  let [item] = (await ok(employer.get(`/applications/received/${job.id}`))).items;
  assert.deepEqual(new Date(item.cvUntil), addMonths((await Job.findById(job.id)).closedAt, 6));
  assert.equal(item.cvId, cv.id);

  await Job.updateOne({ _id: job.id }, { closedAt: addMonths(new Date(), -6) });
  await fails(employer.get(`/cvs/${cv.id}`), 404);
  [item] = (await ok(employer.get(`/applications/received/${job.id}`))).items;
  assert.equal(item.cvId, null);
  assert.equal(item.coverLetter, 'Hello'); // the application itself stays

  await ok(c.get(`/cvs/${cv.id}`));
  assert.equal((await listCvs(c.user._id)).length, 1);
  assert.equal((await ok(c.get('/applications/mine'))).items[0].id, application.id);
  assert.equal(await Application.countDocuments({ _id: application.id }), 1);
  config.cvAccessMonths = 12; // changing the setting works both ways, because nothing was deleted
  await ok(employer.get(`/cvs/${cv.id}`));
});

test('the same CV stays open for a newer job and for another employer', async () => {
  const { employer, admin, c } = await cast(); const second = await signedIn('employer');
  const old = await liveJob(employer, admin); const other = await liveJob(second, admin);
  const { cv } = await applyTo(old, c);
  await ok(c.post(`/applications/jobs/${other.id}`, { cvId: cv.id }), 201);
  config.cvAccessMonths = 6;
  await Job.updateOne({ _id: old.id }, { closedAt: ago(400), status: 'closed' });
  await fails(employer.get(`/cvs/${cv.id}`), 404);
  await ok(second.get(`/cvs/${cv.id}`));
});

test('taking a job down starts the limit, and publishing it again stops it', async () => {
  const { employer, admin } = await cast();
  const job = await liveJob(employer, admin);
  await ok(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'reject', note: 'Please check' }));
  assert.ok((await Job.findById(job.id)).closedAt);
  await ok(admin.post(`/admin/listings/job/${job.id}/review`, { decision: 'approve' }));
  assert.equal((await Job.findById(job.id)).closedAt, undefined);
});

test('a CV can be deleted once the candidate has been hired or refused', async () => {
  const { employer, admin, c } = await cast();
  const { cv, application } = await applyTo(await liveJob(employer, admin), c);
  await fails(c.del(`/cvs/${cv.id}`), 409);
  await Application.updateOne({ _id: application.id }, { status: 'hired' });
  const res = await c.del(`/cvs/${cv.id}`); assert.ok(res.status < 300);
  await fails(employer.get(`/cvs/${cv.id}`), 404);
});

/* ── Who sees talent contact details ── */
test('each contact policy shows details to exactly the right people', async () => {
  const { employer, admin, c } = await cast();
  const { slug } = await liveProfile(c, admin);
  const unconfirmed = await signedIn('employer', { emailVerifiedAt: null });
  const look = async (who) => { const r = await ok((who ?? browser()).get(`/talent/${slug}`)); assert.equal(!!r.profile.contactEmail, r.contact === 'shown'); assert.equal(!!r.profile.contactPhone, r.contact === 'shown'); return r.contact; };
  const approve = (approved) => ok(admin.post(`/admin/users/${employer.user._id}/employer-approval`, { approved }));

  assert.deepEqual([await look(), await look(unconfirmed), await look(employer), await look(admin), await look(c), await look(await signedIn('candidate'))],
    ['sign-in', 'confirm-email', 'shown', 'shown', 'shown', 'employers-only']);
  config.contactPolicy = 'approved-employer';
  assert.equal(await look(employer), 'not-approved');
  await approve(true);
  assert.equal(await look(employer), 'shown');
  config.contactPolicy = 'approved-job';
  assert.equal(await look(employer), 'needs-job');
  const job = await liveJob(employer, admin);
  assert.equal(await look(employer), 'shown');
  await ok(employer.post(`/jobs/${job.id}/close`)); // a job that was approved still counts
  assert.equal(await look(employer), 'shown');
  await approve(false);
  assert.equal(await look(employer), 'not-approved');
  assert.ok(await AuditLog.countDocuments({ action: 'talent.contact', actor: employer.user._id }) > 0);
  assert.equal((await ok(browser().get('/talent'))).items.some((t) => 'contactEmail' in t || 'contactPhone' in t), false);
});

test('only an administrator with a fresh code can approve employers, and only employers', async () => {
  const { employer, admin, c } = await cast();
  const path = `/admin/users/${employer.user._id}/employer-approval`;
  await fails(employer.post(path, { approved: true }), 403);
  await fails(c.post(path, { approved: true }), 403);
  await fails(admin.post(`/admin/users/${c.user._id}/employer-approval`, { approved: true }), 404);
  await fails(admin.post(path, { approved: 'yes' }), 400);
  await ok(admin.post(path, { approved: true }));
  const waiting = await ok(admin.get('/admin/users?status=employers-waiting'));
  assert.ok(!waiting.items.some((u) => u.email === employer.email) && waiting.items.every((u) => u.role === 'employer'));
});

/* ── The candidate's own choices ── */
test('a candidate chooses who finds the profile and whether the full name shows', async () => {
  const { employer, admin, c } = await cast();
  await User.updateOne({ _id: c.user._id }, { name: 'Awa Made-up Ceesay' });
  const { slug } = await liveProfile(c, admin);
  const stored = await TalentProfile.findOne({ slug });
  assert.ok(stored.consentAt); assert.equal(stored.visibility, 'public');
  const listed = async (who) => (await ok(who.get('/talent?limit=50'))).items.find((t) => t.slug === slug);
  const set = (visibility, showName = 'full') => ok(c.patch('/talent/mine/visibility', { visibility, showName }));
  assert.equal((await listed(browser())).name, stored.name);

  await set('public', 'short');
  for (const r of [await listed(browser()), (await ok(browser().get(`/talent/${slug}`))).profile]) assert.match(r.name, /^\S+ \S\.$/);
  assert.equal((await ok(employer.get(`/talent/${slug}`))).profile.name, stored.name); // someone who may contact them

  await set('employers');
  await fails(browser().get(`/talent/${slug}`), 404); assert.equal(await listed(browser()), undefined);
  assert.ok(await listed(employer)); await ok(employer.get(`/talent/${slug}`));

  await set('hidden');
  await fails(employer.get(`/talent/${slug}`), 404); assert.equal(await listed(employer), undefined);
  await ok(c.get(`/talent/${slug}`)); // their own
  assert.equal((await TalentProfile.findOne({ slug })).status, 'approved'); // no new review needed
  await fails(c.patch('/talent/mine/visibility', { visibility: 'public', showName: 'full', status: 'approved' }), 400);
  await fails(employer.patch('/talent/mine/visibility', { visibility: 'hidden', showName: 'full' }), 404);
});

test('a search by full name does not find someone who shows only a short name', async () => {
  const { admin, c } = await cast();
  await User.updateOne({ _id: c.user._id }, { name: 'Binta Zephyrine' });
  const { slug } = await liveProfile(c, admin);
  const find = async () => (await ok(browser().get('/talent?q=Zephyrine'))).items.length;
  await ok(c.patch('/talent/mine/visibility', { visibility: 'public', showName: 'short' }));
  assert.equal(await find(), 0);
  // The page address must not give the name away either.
  assert.ok(!slug.toLowerCase().includes('zephyrine'), slug);
});

test('a profile cannot be published without agreeing', async () => {
  const c = await signedIn('candidate');
  for (const consent of [undefined, false, 'yes']) await fails(c.put('/talent/mine', talentData({ consent })), 400);
  assert.equal(await TalentProfile.countDocuments({ owner: c.user._id }), 0);
});

/* ── What the owner sees ── */
test('the policy page shows the settings and what a change would do', async () => {
  const { employer, admin, c } = await cast();
  const job = await liveJob(employer, admin); await applyTo(job, c);
  await Job.updateOne({ _id: job.id }, { closedAt: ago(400), status: 'closed' });
  const p = await ok(admin.get('/admin/policies'));
  assert.equal(p.cvAccessMonths, 0); assert.equal(p.contactPolicy, 'confirmed-email'); assert.deepEqual(p.scanner, { state: 'not-set-up' });
  assert.equal(p.preview.months, 6);
  assert.ok(p.preview.applicationsEnded >= 1 && p.preview.employers.total >= 1);
  await fails(employer.get('/admin/policies'), 403);
});

/* ── Deleting an account ── */
test('deleting an administrator removes their authenticator, and the session with it', async () => {
  const admin = await signedIn('admin'); await signedIn('admin');
  await ok(admin.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' }).then((r) => { assert.ok(r.status < 300, JSON.stringify(r.body)); return { ...r, status: 200, req: r.req, body: r.body }; }));
  assert.equal(await User.countDocuments({ _id: admin.user._id }), 0);
  assert.equal(await Session.countDocuments({ user: admin.user._id }), 0);
  await fails(admin.get('/admin/report'), 401);
});
