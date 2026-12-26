// The server's reading of TikTok share links (supabase/functions/_shared/tiktok.ts). TikTok is a stand-in here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLink } from '../../supabase/functions/_shared/tiktok.ts';

const V = 'https://www.tiktok.com/@maker/video/7000000000000000001';
/** Answers like TikTok: a redirect for each known address. Anything else is a page without one. */
const site = (map) => { const asked = []; const f = async (u) => { asked.push(u); return new Response(null, map[u] ? { status: 302, headers: { location: map[u] } } : { status: 200 }); }; f.asked = asked; return f; };
const refused = (p, code) => assert.rejects(p, (e) => e.code === code || assert.fail(`${e.code}: ${e.message}`));

test('a full link needs no request, and loses its tracking part', async () => {
  const f = site({});
  assert.equal(await resolveLink('https://m.tiktok.com/@Maker/video/7000000000000000001?_r=1', f), V);
  assert.deepEqual(f.asked, []);
});
test('short links are followed to the video', async () => {
  const f = site({ 'https://vm.tiktok.com/ZMabc/': 'https://www.tiktok.com/t/x', 'https://www.tiktok.com/t/x': V + '?_r=1&u_code=secret' });
  assert.equal(await resolveLink('http://vm.tiktok.com/ZMabc/', f), V);
});
test('other sites are never contacted, not even when TikTok points to one', async () => {
  for (const u of ['https://youtu.be/abc', 'http://169.254.169.254/latest', 'http://localhost/', 'https://tiktok.com.evil.example/a', 'https://user@vm.tiktok.com/a', 'https://vm.tiktok.com:8443/a', 'file:///etc/passwd', 'x']) {
    const f = site({}); await refused(resolveLink(u, f), 'NOT_TIKTOK'); assert.deepEqual(f.asked, []);
  }
  const f = site({ 'https://vm.tiktok.com/a': 'https://evil.example/' });
  await refused(resolveLink('https://vm.tiktok.com/a', f), 'NOT_TIKTOK');
  assert.deepEqual(f.asked, ['https://vm.tiktok.com/a']);
});
test('a link to nothing, a loop and a silent TikTok end with a clear answer', async () => {
  await refused(resolveLink('https://vm.tiktok.com/a', site({})), 'NOT_A_VIDEO');
  const loop = site({ 'https://vm.tiktok.com/a': 'https://vm.tiktok.com/a' });
  await refused(resolveLink('https://vm.tiktok.com/a', loop), 'NOT_A_VIDEO');
  assert.equal(loop.asked.length, 4);
  await refused(resolveLink('https://vm.tiktok.com/a', async () => { throw new Error('offline'); }), 'TIKTOK_DOWN');
});
