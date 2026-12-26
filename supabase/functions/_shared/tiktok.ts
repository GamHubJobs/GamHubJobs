// The full link of one TikTok video, from any link TikTok's Share button gives. Only the address a short link leads to is read
// (the Location header, on tiktok.com alone): no page is opened, and nothing about the video is copied.
const FULL = /^https?:\/\/(?:www\.|m\.)?tiktok\.com\/@([A-Za-z0-9._]{2,30})\/(video|photo)\/([0-9]{15,20})\/?(?:[?#]\S*)?$/i;
const HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com']);

export class LinkError extends Error {
  code: string; status: number;
  constructor(code: string, message: string, status = 400) { super(message); this.code = code; this.status = status; }
}
export const fullLink = (url: string): string | null => {
  const m = FULL.exec(url);
  return m && `https://www.tiktok.com/@${m[1].toLowerCase()}/${m[2].toLowerCase()}/${m[3]}`;
};
function onTikTok(value: string, base?: string): URL {
  let u: URL;
  try { u = new URL(value, base); } catch { throw new LinkError('NOT_TIKTOK', 'Only TikTok video links can be shared here.'); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port || !HOSTS.has(u.hostname)) throw new LinkError('NOT_TIKTOK', 'Only TikTok video links can be shared here.');
  u.protocol = 'https:';
  return u;
}

export async function resolveLink(value: string, fetchFn: typeof fetch = fetch): Promise<string> {
  let u = onTikTok(String(value).trim().slice(0, 500));
  for (let hop = 0; hop < 4; hop++) {
    const full = fullLink(u.href);
    if (full) return full;
    let answer: Response;
    try { answer = await fetchFn(u.href, { redirect: 'manual', signal: AbortSignal.timeout(6000) }); }
    catch { throw new LinkError('TIKTOK_DOWN', 'TikTok did not answer. Please try again in a minute.', 502); }
    await answer.body?.cancel();
    const to = answer.headers.get('location');
    if (!to) break;
    u = onTikTok(to, u.href);
  }
  throw new LinkError('NOT_A_VIDEO', 'That link does not lead to a TikTok video. Open the video in TikTok, press Share, then Copy link.');
}
