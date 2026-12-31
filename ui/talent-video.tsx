// The one TikTok video of a Premium talent profile: shown on the profile page, and added, replaced or removed in the dashboard.
// Same player and link check as Discover. The database decides who may do what (database/supabase/20_talent_video.sql).
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { call, findVideo, say, type Video, working } from './discover-data';
import { Guard, Loading, Problem } from './parts';
import { type PlayerState, TikTok } from './tiktok';

let last: HTMLElement | null = null;   // one profile is open at a time
export function show(el: HTMLElement, v: Video) {
  if (last) render(null, last);
  el.replaceChildren(last = document.createElement('div'));
  render(<Guard><TikTok id={v.id} url={v.url} creator={v.creator} /></Guard>, last);
}

interface Mine { slug: string; premium: boolean; live: boolean; video: Video | null; waiting: Video | null; note: { status: string; text: string | null } | null }
const NOTE: Record<string, string> = { rejected: 'Your last video was not approved.', removed: 'Your video was taken down.', unavailable: 'Your video is no longer available on TikTok.' };

/** The link, then a look at the video, then sending it. */
function LinkForm({ replaces, done, cancel }: { replaces: boolean; done: (m: Mine) => void; cancel?: () => void }) {
  const [link, setLink] = useState(''), [video, setVideo] = useState<Video | null>(null), [seen, setSeen] = useState<PlayerState>('loading'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const run = async (e: Event, work: () => Promise<void>) => { e.preventDefault(); setError(''); setBusy(true); try { await work(); } catch (x) { setError((x as Error).message); } setBusy(false); };
  const check = (e: Event) => run(e, async () => { setSeen('loading'); setVideo(await findVideo(link)); });
  const send = (e: Event) => run(e, async () => { done(await call<Mine>('set_my_talent_video', { p_url: video!.url })); say('Sent. Our team watches it before it is shown.', 'success'); });
  const wrong = error && <p class="disc-error" role="alert">{error}</p>;
  if (video) return <form class="disc-form" onSubmit={send}>
    <TikTok key={video.id} id={video.id} url={video.url} creator={video.creator} open onState={setSeen} busyNote="You can still send it: our team watches every video before it is shown." />
    {replaces && <p class="ghj-pf-muted">Your present video stays until this one is approved.</p>}
    {wrong}<div class="disc-row"><button class="btn btn-gold btn-sm" disabled={busy || seen === 'gone'}>{busy ? 'Sending…' : 'Send for review'}</button><button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setVideo(null); setError(''); }}>Use another link</button></div></form>;
  return <form class="disc-form" onSubmit={check}>
    <div class="disc-field"><label for="talent-video-link">TikTok link</label>
      <input id="talent-video-link" class="form-control" type="url" inputMode="url" required autocomplete="off" placeholder="https://www.tiktok.com/@name/video/…" value={link} onInput={(e) => setLink(e.currentTarget.value)} />
      <small>In TikTok, open the video, press Share, then Copy link.</small></div>
    {wrong}<div class="disc-row"><button class="btn btn-gold btn-sm" disabled={busy}>{busy ? 'Checking the link…' : 'Look at the video'}</button>{cancel && <button type="button" class="btn btn-ghost btn-sm" onClick={cancel}>Cancel</button>}</div></form>;
}

function Manage() {
  const [m, setM] = useState<Mine | null>(null), [error, setError] = useState<unknown>(null), [form, setForm] = useState(false);
  const load = () => { setError(null); call<Mine>('get_my_talent_video').then(setM, setError); };
  useEffect(load, []);
  const put = (n: Mine) => {
    setM(n); setForm(false);
    const p = (window.TB_DB_PROFILES || []).find((x) => x.id === n.slug);   // the profile page of this visit follows at once
    if (p) p.video = n.live ? n.video : null;
  };
  const remove = (e: Event) => {
    if (!confirm('Remove your video from your profile and from Discover?')) return;
    return working(e, async () => { put(await call<Mine>('remove_my_talent_video')); say('Your video is removed.', 'success'); });
  };
  const head = (badge?: preact.ComponentChildren) => <div class="ghj-pf-head"><h3>Profile video</h3>{badge}</div>;
  if (error) return <>{head()}<Problem error={error} retry={load} /></>;
  if (!m) return <>{head()}<Loading rows={2} /></>;
  if (!m.premium) return <>{head()}<p class="ghj-pf-note">{m.video ? 'Your video is kept, but nobody sees it now, because it needs an active Premium plan. It comes back by itself when you renew Premium.'
    : 'With the Premium plan you can show one TikTok video on your profile. It is also shown on Discover.'} <button type="button" class="btn btn-ghost btn-sm" data-act="dash-tab" data-tab="payments">See the Premium plan</button></p></>;
  const now = m.video || m.waiting;
  return <>{head(now && (m.video ? <span class="ghj-pf-badge ghj-pf-approved">{m.live ? 'Shown' : 'Approved'}</span> : <span class="ghj-pf-badge ghj-pf-pending">Waiting for review</span>))}
    <p class="ghj-pf-muted">{!now ? 'Show employers who you are: one TikTok video of you or your work. It appears on your profile and on Discover after our team has checked it.'
      : !m.video ? 'Our team watches it first. Then it appears on your profile and on Discover.' : m.live ? 'On your profile and on Discover.' : 'It appears on your profile and on Discover when your profile is live.'}</p>
    {m.note && <p class="ghj-pf-note">{NOTE[m.note.status]} {m.note.text}</p>}
    {m.video && m.waiting && <p class="ghj-pf-note">Your new video by @{m.waiting.creator} is waiting for review. <a href={m.waiting.url} target="_blank" rel="noopener noreferrer">Open it on TikTok</a></p>}
    {now && !form && <TikTok key={now.id} id={now.id} url={now.url} creator={now.creator} />}
    {form || !now ? <LinkForm replaces={!!m.video} done={put} cancel={now ? () => setForm(false) : undefined} />
      : <div class="disc-row"><button type="button" class="btn btn-outline btn-sm" onClick={() => setForm(true)}>Replace video</button><button type="button" class="btn btn-ghost btn-sm" onClick={remove}>Remove video</button></div>}</>;
}
export function manage(el: HTMLElement) { el.textContent = ''; render(<Guard><Manage /></Guard>, el); }
