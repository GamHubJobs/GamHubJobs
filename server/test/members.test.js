// Changing email and account type, saved jobs, Google sign-in, and bringing members over.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, browser, fails, jobData, lastMail, liveJob, ok, setup, signedIn, uploadCv } from './helpers.js';
import { config } from '../src/config.js';
import { outbox } from '../src/lib/mail.js';
import { importMembers, readCsv } from '../src/scripts/import-members.js';
import { SavedJob, User } from '../src/models/index.js';

setup();
const token = (mail) => mail.text.match(/#([\w-]+)/)[1];
const soon = () => new Promise((r) => setTimeout(r, 100)); // emails are sent after the answer

test('an email changes only when the link sent to the new address is used', async () => {
  const [me, elsewhere] = [await signedIn('candidate'), browser()];
  await ok(elsewhere.post('/auth/sign-in', { email: me.email, password: PASSWORD }));
  await ok(browser().post('/auth/forgot-password', { email: me.email }));
  const oldReset = token(lastMail(me.email));
  await fails(me.post('/account/email', { email: 'new@example.test', password: 'wrong' }), 403);
  await fails(me.post('/account/email', { email: me.email, password: PASSWORD }), 409, 'SAME_EMAIL');
  await ok(me.post('/account/email', { email: 'New@Example.test', password: PASSWORD }));
  await soon();
  assert.equal((await ok(me.get('/auth/me'))).user.email, me.email);
  const link = token(lastMail('new@example.test'));
  // A stranger who gets the link cannot be tricked into confirming it, and the link stays usable.
  for (const b of [browser(), await signedIn('candidate')]) await fails(b.post('/auth/verify-email', { token: link }), 403, 'SIGN_IN_FIRST');
  await ok(me.post('/auth/verify-email', { token: link }));
  await fails(me.post('/auth/verify-email', { token: link }), 400, 'BAD_TOKEN');
  const { user } = await ok(me.get('/auth/me'));
  assert.deepEqual([user.email, user.emailVerified], ['new@example.test', true]);
  await soon();
  assert.match(lastMail(me.email).subject, /was changed/); // the old address hears about it
  assert.equal((await ok(elsewhere.get('/auth/me'))).user, null); // other devices are signed out
  await fails(browser().post('/auth/reset-password', { token: oldReset, password: 'another password' }), 400, 'BAD_TOKEN');
  await fails(browser().post('/auth/sign-in', { email: me.email, password: PASSWORD }), 401);
  await ok(browser().post('/auth/sign-in', { email: 'new@example.test', password: PASSWORD }));
});

test('an address that is in use is not given away, and cannot be taken', async () => {
  const [me, other] = [await signedIn('candidate'), await signedIn('candidate')];
  const free = await ok(me.post('/account/email', { email: 'free@example.test', password: PASSWORD }));
  const used = await ok(me.post('/account/email', { email: other.email, password: PASSWORD }));
  assert.equal(free.message.replace('free@example.test', '@'), used.message.replace(other.email, '@'));
  await soon();
  assert.ok(!lastMail(other.email).text.includes('#'));
  // Someone signs up with the address before the link is used.
  await ok(me.post('/account/email', { email: 'race@example.test', password: PASSWORD }));
  await soon();
  await User.create({ email: 'race@example.test', name: 'Faster', role: 'candidate', passwordHash: 'x' });
  await fails(me.post('/auth/verify-email', { token: token(lastMail('race@example.test')) }), 409, 'EMAIL_USED');
  assert.equal((await ok(me.get('/auth/me'))).user.email, me.email);
});

test('the account type can change until the account is used', async () => {
  const [a, b, admin] = [await signedIn('candidate'), await signedIn('employer'), await signedIn('admin')];
  assert.equal((await ok(a.post('/account/role', { role: 'employer' }))).user.role, 'employer');
  await ok(a.post('/jobs', jobData()), 201);
  await fails(a.post('/account/role', { role: 'candidate' }), 409, 'ACCOUNT_USED');
  await ok(b.post('/account/role', { role: 'candidate' }));
  await ok(uploadCv(b), 201);
  await fails(b.post('/account/role', { role: 'employer' }), 409, 'ACCOUNT_USED');
  await fails(a.post('/account/role', { role: 'admin' }), 400);
  await fails(admin.post('/account/role', { role: 'candidate' }), 409);
  await fails(browser().post('/account/role', { role: 'employer' }), 401);
});

test('saved jobs are private, and only jobs with a public page can be saved', async () => {
  const [employer, admin, a, b] = [await signedIn('employer'), await signedIn('admin'), await signedIn('candidate'), await signedIn('candidate')];
  const job = await liveJob(employer, admin);
  const { job: hidden } = await ok((await signedIn('employer')).post('/jobs', jobData()), 201);
  for (let i = 0; i < 2; i++) assert.deepEqual((await ok(a.post('/saved-jobs', { slugs: [job.slug, hidden.slug, 'no-such-job'] }))).items.map((j) => j.slug), [job.slug]);
  assert.equal((await ok(b.get('/saved-jobs'))).items.length, 0);
  await ok(b.del(`/saved-jobs/${job.slug}`), 204);
  await ok(employer.post(`/jobs/${job.id}/close`));
  const [kept] = (await ok(a.get('/saved-jobs'))).items;
  assert.deepEqual([kept.slug, kept.open, 'contactEmail' in kept], [job.slug, false, false]);
  await ok(a.del(`/saved-jobs/${job.slug}`), 204);
  assert.equal((await ok(a.get('/saved-jobs'))).items.length, 0);
  await fails(browser().get('/saved-jobs'), 401);
  await ok(a.post('/saved-jobs', { slugs: [job.slug] }));
  await ok(employer.post('/account/delete', { password: PASSWORD, confirm: 'DELETE' }));
  assert.equal(await SavedJob.countDocuments(), 0);
});

/* ── Google, with a pretend Google ── */
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; Object.assign(config, { googleId: '', googleSecret: '' }); });
function pretendGoogle(claims = {}, status = 200) {
  Object.assign(config, { googleId: 'our-app', googleSecret: 'made-up-secret' });
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push({ url, body: options.body });
    const body = { aud: 'our-app', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 60, email_verified: true, sub: 'g-1', email: 'Google.Person@example.test', name: 'Google Person', ...claims };
    return new Response(JSON.stringify({ id_token: `h.${Buffer.from(JSON.stringify(body)).toString('base64url')}.s` }), { status });
  };
  return sent;
}
async function withGoogle(b, { role, state } = {}) {
  const res = await b.get(`/auth/google${role ? `?role=${role}` : ''}`);
  assert.equal(res.status, 302);
  const url = new URL(res.headers.location);
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), `${config.appUrl}/api/auth/google/callback`);
  return (await b.get(`/auth/google/callback?code=made-up&state=${state ?? url.searchParams.get('state')}`)).headers.location;
}

test('Google sign-in is off without keys, and makes a confirmed account with them', async () => {
  await fails(browser().get('/auth/google'), 404);
  assert.equal((await ok(browser().get('/auth/options'))).google, false);
  const sent = pretendGoogle();
  assert.equal((await ok(browser().get('/auth/options'))).google, true);
  const b = browser();
  assert.equal(await withGoogle(b, { role: 'employer' }), '/sign-in');
  const { user } = await ok(b.get('/auth/me'));
  assert.deepEqual([user.email, user.role, user.emailVerified, user.name], ['google.person@example.test', 'employer', true, 'Google Person']);
  assert.ok(sent[0].body.get('code_verifier').length > 20);
  const again = browser();
  await withGoogle(again); // the second time it is the same account, and its type stays
  assert.deepEqual((await ok(again.get('/auth/me'))).user, user);
});

test('answers that do not add up sign nobody in', async () => {
  for (const claims of [{ aud: 'another-app' }, { iss: 'https://evil.example' }, { exp: 1 }, { email_verified: false }, { email: undefined }, { sub: '' }]) {
    pretendGoogle({ sub: 'g-bad', email: 'bad@example.test', ...claims });
    const b = browser();
    assert.equal(await withGoogle(b), '/sign-in?problem=google', JSON.stringify(claims));
    assert.equal((await ok(b.get('/auth/me'))).user, null);
  }
  const sent = pretendGoogle({ sub: 'g-bad', email: 'bad@example.test' });
  assert.equal(await withGoogle(browser(), { state: 'guessed' }), '/sign-in?problem=google');
  assert.equal((await browser().get('/auth/google/callback?code=x&state=undefined')).headers.location, '/sign-in?problem=google'); // not started in this browser
  assert.equal(sent.length, 0);
  pretendGoogle({ sub: 'g-bad', email: 'bad@example.test' }, 400);
  assert.equal(await withGoogle(browser()), '/sign-in?problem=google');
  assert.equal(await User.countDocuments({ email: 'bad@example.test' }), 0);
});

test('Google opens an existing account, but not with a password a stranger set', async () => {
  const me = await signedIn('candidate');
  pretendGoogle({ sub: 'g-2', email: me.email });
  const b = browser(); await withGoogle(b);
  assert.equal((await ok(b.get('/auth/me'))).user.id, String(me.user._id));
  await ok(browser().post('/auth/sign-in', { email: me.email, password: PASSWORD })); // their own password still works

  const stranger = await signedIn('employer', { emailVerifiedAt: null, name: 'Stranger' });
  pretendGoogle({ sub: 'g-3', email: stranger.email, name: 'Real Owner' });
  const owner = browser(); await withGoogle(owner);
  assert.equal((await ok(owner.get('/auth/me'))).user.name, 'Real Owner');
  assert.equal((await ok(stranger.get('/auth/me'))).user, null);
  await fails(browser().post('/auth/sign-in', { email: stranger.email, password: PASSWORD }), 401);

  pretendGoogle({ sub: 'g-4', email: stranger.email });
  assert.equal(await withGoogle(browser()), '/sign-in?problem=google'); // a different Google account with the same address
});

test('Google does not replace an administrator\'s phone code, and suspended people stay out', async () => {
  const [admin, gone] = [await signedIn('admin'), await signedIn('candidate')];
  pretendGoogle({ sub: 'g-5', email: admin.email });
  const b = browser(); await withGoogle(b);
  assert.deepEqual(await ok(b.get('/auth/me')), { user: null, twoFactor: 'code' });
  await fails(b.get('/admin/report'), 401);
  gone.user.disabledAt = new Date(); await gone.user.save();
  pretendGoogle({ sub: 'g-6', email: gone.email });
  assert.equal(await withGoogle(browser()), '/sign-in?problem=suspended');
});

test('members come over once, without passwords, and a trial run changes nothing', async () => {
  const csv = ['email,confirmed,created_at,name,phone,role', 'Old.One@example.test,true,2026-05-01T10:00:00Z,"Awa ""Made-up"", Test",+220 312 3456,user',
    'two@example.test,true,2026-05-02T10:00:00Z,,not a phone,user', 'never@example.test,false,2026-05-03T10:00:00Z,,,user', 'boss@example.test,true,2026-05-03T10:00:00Z,,,admin', 'broken,true,,,,user'].join('\r\n');
  const rows = readCsv(csv);
  const expected = { members: 5, added: 2, already: 0, unconfirmed: 1, administrators: 1, invalid: 1 };
  assert.deepEqual(await importMembers(rows), expected);
  assert.equal(await User.countDocuments({ email: 'old.one@example.test' }), 0);
  assert.deepEqual(await importMembers(rows, { write: true }), expected);
  assert.deepEqual(await importMembers(rows, { write: true }), { ...expected, added: 0, already: 2 });
  const [one, two] = [await User.findOne({ email: 'old.one@example.test' }), await User.findOne({ email: 'two@example.test' })];
  assert.deepEqual([one.name, one.phone, one.role, one.createdAt.toISOString()], ['Awa "Made-up", Test', '+2203123456', 'candidate', '2026-05-01T10:00:00.000Z']);
  assert.deepEqual([two.name, two.phone], ['two', '']);
  outbox.length = 0;
  await ok(browser().post('/auth/forgot-password', { email: one.email }));
  const b = browser();
  await ok(b.post('/auth/reset-password', { token: token(lastMail(one.email)), password: 'my own password' }));
  await ok(b.post('/auth/sign-in', { email: one.email, password: 'my own password' }));
});
