// The order of the Discover page (ui/discover-rank.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near, NOBODY, ranked, score, weave } from '../../ui/discover-rank.ts';

const NOW = Date.parse('2026-12-26'), DAY = 86400000;
const job = (n, more = {}) => ({ key: 'job:' + n, type: 'job', company: 'c' + n, ...more });
const keys = (l) => l.map((x) => x.key);

test('a field chosen by the person comes before a paid plan or a newer date, and the reason is said', () => {
  const list = ranked([job(1, { field: 'Hospitality', paid: true, featured: true, at: NOW }), job(2, { field: 'Accounting & Finance', at: NOW - 20 * DAY })], { ...NOBODY, fields: ['Finance'] }, NOW);
  assert.deepEqual(keys(list), ['job:2', 'job:1']);
  assert.equal(list[0].why, 'Because you chose Finance');
});
test('without any interests the newest and the ones closing soon come first', () => {
  assert.deepEqual(keys(ranked([job(1, { at: NOW - 40 * DAY }), job(2, { at: NOW }), job(3, { at: NOW - 40 * DAY, closes: 2 })], NOBODY, NOW)), ['job:2', 'job:3', 'job:1']);
});
test('skills, place, job type and followed companies each help', () => {
  const me = { ...NOBODY, skills: ['Excel', 'Customer care'], location: 'Banjul', jobTypes: ['Part-Time'], follows: ['c9'] };
  const base = score(job(1), me, NOW).points;
  for (const more of [{ text: 'Good Excel needed' }, { text: 'customer care officer' }, { location: 'Banjul, The Gambia' }, { jobType: 'Part-Time' }, { company: 'c9' }]) assert.ok(score(job(1, more), me, NOW).points > base, JSON.stringify(more));
  assert.equal(score(job(1, { text: 'excellent customer' }), me, NOW).points, base);
  assert.equal(near('General Services', 'Other Services'), false);
});
test('the mix follows the pattern, never repeats, and goes on when a kind runs out', () => {
  const pools = { job: [1, 2, 3, 4, 5].map((n) => job(n)), video: [{ key: 'post:1', type: 'video' }] };
  const first = weave(pools, ['job', 'video', 'job'], [], 4), rest = weave(pools, ['job', 'video', 'job'], first, 20);
  assert.deepEqual(keys(first), ['job:1', 'post:1', 'job:2', 'job:3']);
  assert.deepEqual(keys(rest), ['job:4', 'job:5']);
  assert.deepEqual(weave(pools, ['job', 'video'], [...first, ...rest], 5), []);
});
test('one company does not fill the page, and at most one in eight is sponsored', () => {
  const a = weave({ job: [job(1, { company: 'x' }), job(2, { company: 'x' }), job(3), job(4)] }, ['job'], [], 4);
  assert.deepEqual(keys(a), ['job:1', 'job:3', 'job:4', 'job:2']);
  const ads = Array.from({ length: 10 }, (_, n) => ({ key: 'ad' + n, type: 'post', sponsored: true })), jobs = Array.from({ length: 30 }, (_, n) => job(n));
  const mix = weave({ post: ads, job: jobs }, ['post', 'job'], [], 24);
  const at = mix.map((x, n) => (x.sponsored ? n : -1)).filter((n) => n >= 0);
  assert.ok(at.length >= 2 && at.every((n, k) => !k || n - at[k - 1] >= 8), String(at));
});
