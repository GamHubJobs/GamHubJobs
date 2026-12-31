// The contributor page in the dashboard, and Discover in the admin dashboard. Opened by js/ghj-dashboards.js with ghjPanel().
// Every number comes from the database, and the database decides again on every button (database/supabase/16_discover.sql).
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { plural } from './bridge';
import { call, type Options, problem, say, track, working } from './discover-data';
import { shareVideo } from './discover-share';
import { Guard, Loading, Problem } from './parts';
import { type PlayerState, TikTok } from './tiktok';

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const NAME: Record<string, string> = { pending: 'Waiting for review', approved: 'Approved', rejected: 'Not approved', unavailable: 'Not available', removed: 'Taken down', duplicate: 'Duplicate' };
const Badge = ({ s }: { s: string }) => <span class={'ghj-pf-badge ghj-pf-' + s}>{NAME[s] || s}</span>;
const Stat = ({ n, l }: { n: number | string; l: string }) => <div class="ghj-pf-stat"><b>{n}</b><span>{l}</span></div>;
function useLoad<T>(load: () => Promise<T>, on: unknown[]) {
  const [data, set] = useState<T | null>(null), [error, setError] = useState<unknown>(null), [n, again] = useState(0);
  const key = JSON.stringify(on), last = useRef(key);
  useEffect(() => { let live = true; if (last.current !== key) { last.current = key; set(null); } setError(null); load().then((d) => { if (live) { set(d); setError(null); } }, (e) => { if (live) setError(e); }); return () => { live = false; }; }, [...on, n]);
  return { data, error, again: () => again((x) => x + 1) };
}
const Wait = ({ error, again }: { error: unknown; again: () => void }) => error ? <Problem error={error} retry={again} /> : <Loading />;

/* ════════════ My contributions ════════════ */
interface Mine { step: number; verified: number; into_step: number; next_at: number; submitted: number; by_status: Record<string, number>; earned: number; used: number; left: number; credit: { label: string; days: number } | null;
  name: string | null; level: string | null; featured: boolean; suspended: boolean; suspended_reason: string | null; rewards_on: boolean;
  videos: { id: string; kind: string; text: string; url: string | null; creator: string | null; status: string; counted: boolean; note: string | null; at: string }[];
  history: { event: string; milestone: number | null; videos: number | null; note: string | null; ref: string; at: string }[] }
function Contributor() {
  const { data: m, error, again } = useLoad(() => Promise.all([call<Mine>('get_my_contributor'), call<Options>('get_discover_options')]), []);
  const [name, setName] = useState<string | null>(null);
  useEffect(() => { track('contributor_dashboard_view'); }, []);
  if (!m) return <Wait error={error} again={again} />;
  const [d, o] = m, pct = Math.round(d.verified / d.next_at * 100), k = d.by_status;
  const EVENT: Record<string, string> = { earned: 'Earned', used: 'Used for your talent profile', given: 'Given by GamHub Jobs', withdrawn: 'Withdrawn by GamHub Jobs' };
  const save = async (e: Event) => { e.preventDefault(); await working(e, async () => { await call('set_my_contributor_name', { p_name: name || null }); say('Saved.', 'success'); setName(null); again(); }); };
  return <>
    {d.suspended && <p class="ghj-pf-note"><b>You cannot earn rewards at the moment.</b> {d.suspended_reason} The credits you have stay yours.</p>}
    {!d.rewards_on && <p class="ghj-pf-note">Rewards are paused at the moment. Videos approved now do not count. The credits you have stay yours.</p>}
    <div class="ghj-profile-card" id="contrib-progress"><h3>Share. Discover. Get Rewarded.</h3>
      <p>Help the GamHub Jobs community discover useful opportunities, career advice, education, business content, and professional insights by sharing interesting TikTok videos.</p>
      <p>Every {d.step} unique TikTok links you submit that are successfully verified and approved earns you 1 free talent listing credit{d.credit ? ` (${d.credit.label}, ${d.credit.days} days)` : ''}. The more valuable content you contribute, the more rewards you can earn.</p>
      <p><strong>{d.verified} / {d.next_at} verified TikTok links</strong> · {d.next_at - d.verified} more to your next free credit</p>
      <div class="contrib-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to the next free credit"><span style={{ width: pct + '%' }} /></div>
      <p class="ghj-pf-muted">{pct}%. Waiting, rejected, duplicate and ineligible videos do not count. <a href="/terms#terms-14">Programme terms</a></p>
      <div class="ghj-pf-row">{o.submissions && <button type="button" class="btn btn-gold btn-sm" onClick={() => shareVideo(o)}>Share a TikTok video</button>}<a class="btn btn-ghost btn-sm" href="/discover?tab=videos" data-act="notice">See the videos</a>
        {d.left > 0 && <button type="button" class="btn btn-gold btn-sm" data-act="dash-tab" data-tab="talent">Use a free credit</button>}</div></div>
    <div class="ghj-pf-stats"><Stat n={d.submitted} l="Videos sent" /><Stat n={d.verified} l="Verified" /><Stat n={k.pending || 0} l="Waiting for review" /><Stat n={k.rejected || 0} l="Not approved" /><Stat n={k.duplicate || 0} l="Duplicates" />
      <Stat n={d.earned} l="Free credits earned" /><Stat n={d.used} l="Credits used" /><Stat n={d.left} l="Credits left" /></div>
    {(d.level || d.featured) && <p class="contrib-level">Recognition: {d.level && <span class="disc-level">{d.level}</span>} {d.featured && <span class="disc-level">Featured Contributor</span>}</p>}
    <div class="ghj-profile-card"><h3>Your videos and posts</h3>{d.videos.length ? <ul class="ghj-pf-list">{d.videos.map((v) => <li key={v.id}><span>{v.text.slice(0, 110)}<br /><small>{v.creator && <>by @{v.creator} · </>}{day(v.at)}{v.url && <> · <a href={v.url} target="_blank" rel="noopener noreferrer">Open on TikTok</a></>}</small>{v.note && <><br /><small>{v.note}</small></>}</span>
      <span>{v.counted && <small>Counts </small>}<Badge s={v.status} />{v.status === 'pending' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => { if (confirm('Take this back?')) call('withdraw_my_post', { p_id: v.id }).then(again, problem); }}>Take back</button>}</span></li>)}</ul> : <p>Nothing yet. Share your first video.</p>}</div>
    <div class="ghj-profile-card"><h3>Reward history</h3>{d.history.length ? <ul class="ghj-pf-list">{d.history.map((h, i) => <li key={i}><span>{EVENT[h.event]}{h.event === 'earned' && `: ${h.videos} verified videos`}{h.note && <><br /><small>{h.note}</small></>}</span><small>{h.ref} · {day(h.at)}</small></li>)}</ul> : <p>Your free credits are listed here when you earn them.</p>}</div>
    <div class="ghj-profile-card"><h3>Name shown with your videos</h3><p class="ghj-pf-muted">Now: {d.name || 'none, so people see "a community member"'}. Your email address is never shown.</p>
      <form class="ghj-pf-inline" onSubmit={save}><input class="ghj-auth-input" aria-label="Name shown with your videos" maxLength={40} value={name ?? d.name ?? ''} onInput={(e) => setName(e.currentTarget.value)} /><button class="btn btn-ghost btn-sm">Save</button></form></div>
  </>;
}

/* ════════════ Administrators ════════════ */
interface Row { id: string; kind: string; title: string | null; body: string; link: string | null; category: string; category_label: string; tags: string[]; video_id: string | null; video_url: string; creator: string; status: string;
  review_note: string | null; internal_note: string | null; counted: boolean; featured: boolean; likes: number; comments: number; sponsor: string | null; sponsor_from: string | null; sponsor_until: string | null; created_at: string; author: string; company: string | null;
  talent: { name: string; ref: string; shown: boolean } | null; duplicates: number; earlier: number; reports: { reason: string; detail: string }[]; history: { action: string; by: string; at: string; note: string | null }[] }
function Review({ d, again }: { d: Row; again: () => void }) {
  const [show, setShow] = useState(false), [seen, setSeen] = useState<PlayerState>('idle'), [hand, setHand] = useState(false), [note, setNote] = useState(''), [memo, setMemo] = useState(d.internal_note || ''), [busy, setBusy] = useState(false);
  const [ad, setAd] = useState({ sponsor: d.sponsor || '', from: (d.sponsor_from || '').slice(0, 10), until: (d.sponsor_until || '').slice(0, 10), payment: '' });
  const video = !!d.video_id, checked = seen === 'ready' ? 'player' : hand ? 'by_hand' : null;
  const run = async (work: () => Promise<unknown>, done: string) => { setBusy(true); try { await work(); say(done, 'success'); again(); } catch (e) { problem(e); } setBusy(false); };
  const decide = (p_decision: string, done: string) => run(async () => {
    const r = await call<{ credits: number }>('admin_review_post', { p_id: d.id, p_decision, p_note: note || null, p_checked: video ? checked : null });
    if (r.credits) say('They reached the next 10 videos, so they got a free credit automatically.', 'success');
  }, done);
  const edit = (p: Record<string, unknown>, done: string) => run(() => call('admin_edit_post', { p_id: d.id, p }), done);
  return <div class="ghj-profile-card" data-post={d.id}>
    <div class="ghj-pf-head"><div><b>{d.title || (d.talent ? `Profile video of ${d.talent.name}, by @${d.creator}` : video ? `TikTok video by @${d.creator}` : d.kind)}</b><br /><small>{d.author}{d.company && ` · ${d.company}`} · {day(d.created_at)} · {d.category_label}{d.tags.length > 0 && ` · ${d.tags.join(', ')}`}</small></div><Badge s={d.status} /></div>
    {d.talent && <p class="ghj-pf-muted">For a Premium talent profile and Discover. Check that it shows this person or their work. {d.talent.shown ? <a href={'/talent/' + encodeURIComponent(d.talent.ref)} target="_blank">Open the profile</a> : 'The profile is not live with Premium now, so the video is not shown.'}</p>}
    {d.body && <p class="ghj-pf-letter">{d.body}</p>}{d.link && <p>Link: {d.link}</p>}
    {(d.duplicates > 0 || d.earlier > 0) && <p class="ghj-pf-note">{d.duplicates > 0 && `Sent ${plural(d.duplicates, 'more time')} by others or again. `}{d.earlier > 0 && `The same video was not approved ${plural(d.earlier, 'time')} before.`}</p>}
    {d.reports.map((r, i) => <p key={i} class="ghj-pf-note"><b>Reported:</b> {r.reason.replace(/_/g, ' ')}. {r.detail}</p>)}
    {video && <p class="ghj-pf-muted"><a href={d.video_url} target="_blank" rel="noopener noreferrer">Open on TikTok</a>{d.counted && ' · counts towards a reward'}</p>}
    {video && d.status !== 'duplicate' && (show ? <TikTok id={d.video_id!} url={d.video_url} creator={d.creator} open onState={setSeen} /> : <button type="button" class="btn btn-outline btn-sm" onClick={() => setShow(true)}>Preview the video</button>)}
    {d.status !== 'duplicate' && <>
      {video && d.status !== 'approved' && <label class="ghj-pf-check"><input type="checkbox" checked={hand} onChange={(e) => setHand(e.currentTarget.checked)} /> The preview does not work here, and I watched it on TikTok</label>}
      <label class="ghj-auth-label" for={'note-' + d.id}>Reason (the person who sent it sees this)</label><input id={'note-' + d.id} class="ghj-auth-input" maxLength={1000} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
      <div class="ghj-pf-row">
        {d.status !== 'approved' && <button type="button" class="btn btn-gold btn-sm" disabled={busy || (video && !checked)} title={video && !checked ? 'Watch the video first' : ''} onClick={() => decide('approve', d.talent ? 'Approved. It is shown on the profile and on Discover while the profile is live with Premium.' : 'Approved. It is on Discover now.')}>Approve</button>}
        {d.status === 'pending' && <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => decide('reject', 'Rejected. The person was told why.')}>Reject</button>}
        {d.status !== 'removed' && <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => decide('remove', 'Taken down.')}>Remove</button>}
        {video && d.status === 'approved' && <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => decide('unavailable', 'Marked as not available.')}>Not available on TikTok</button>}
        {d.status === 'approved' && <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => edit({ featured: !d.featured }, 'Saved.')}>{d.featured ? 'Stop featuring' : 'Feature as a weekly discovery'}</button>}
        {d.counted && <button type="button" class="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(async () => { const r = await call<{ credits_over: number }>('admin_uncount_video', { p_id: d.id, p_reason: note }); if (r.credits_over) say(`They now have ${plural(r.credits_over, 'credit')} more than their videos earn. Nothing was taken back: decide under Contributors.`); }, 'This video no longer counts.')}>Do not count for a reward</button>}</div></>}
    <details><summary>Notes, sponsor and history</summary>
      <label class="ghj-auth-label" for={'memo-' + d.id}>Internal note (administrators only)</label><textarea id={'memo-' + d.id} class="ghj-auth-input" rows={2} maxLength={2000} value={memo} onInput={(e) => setMemo(e.currentTarget.value)} />
      <button type="button" class="btn btn-ghost btn-sm" onClick={() => edit({ internal_note: memo }, 'Note saved.')}>Save the note</button>
      {d.status === 'approved' && <form class="ghj-pf-inline" onSubmit={(e) => { e.preventDefault(); edit({ ...ad, from: ad.from && ad.from + 'T00:00:00Z', until: ad.until && ad.until + 'T23:59:59Z' }, 'Sponsor saved.'); }}>
        <input class="ghj-auth-input" aria-label="Sponsor (empty: none)" placeholder="Sponsor (empty: none)" maxLength={80} value={ad.sponsor} onInput={(e) => setAd({ ...ad, sponsor: e.currentTarget.value })} />
        <input class="ghj-auth-input" type="date" aria-label="First day" value={ad.from} onInput={(e) => setAd({ ...ad, from: e.currentTarget.value })} /><input class="ghj-auth-input" type="date" aria-label="Last day" value={ad.until} onInput={(e) => setAd({ ...ad, until: e.currentTarget.value })} />
        <button class="btn btn-ghost btn-sm">Save sponsor</button><small class="ghj-pf-muted">Shown with the word Sponsored. There is no price for this yet.</small></form>}
      <ol class="ghj-pf-timeline">{d.history.map((h, i) => <li key={i}>{h.action} · {h.by || 'automatic'} · {new Date(h.at).toLocaleString('en-GB')}{h.note && `: ${h.note}`}</li>)}</ol></details></div>;
}
const Pages = ({ at, total, size, set }: { at: number; total: number; size: number; set: (n: number) => void }) => total > size ? <div class="ghj-pf-row"><button type="button" class="btn btn-ghost btn-sm" disabled={at === 0} onClick={() => set(at - size)}>Previous</button>
  <span class="ghj-pf-muted">{at + 1} to {Math.min(at + size, total)} of {total}</span><button type="button" class="btn btn-ghost btn-sm" disabled={at + size >= total} onClick={() => set(at + size)}>Next</button></div> : null;

function Posts({ o }: { o: Options }) {
  const [f, setF] = useState({ status: 'pending', kind: '', category: '', search: '' }), [q, setQ] = useState(''), [at, setAt] = useState(0);
  const { data, error, again } = useLoad(() => call<{ total: number; rows: Row[] }>('admin_discover_list', { p_status: f.status || null, p_kind: f.kind || null, p_category: f.category || null, p_search: f.search || null, p_limit: 20, p_offset: at }), [f, at]);
  const put = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setAt(0); };
  return <><form class="ghj-pf-filter" onSubmit={(e) => { e.preventDefault(); put({ search: q }); }}>
    <select class="ghj-auth-input ghj-pf-wide" aria-label="Status" value={f.status} onChange={(e) => put({ status: e.currentTarget.value })}><option value="">Every status</option>{Object.entries(NAME).map(([v, l]) => <option key={v} value={v}>{l}</option>)}<option value="reported">Reported</option><option value="featured">Featured</option><option value="sponsored">Sponsored</option></select>
    <select class="ghj-auth-input" aria-label="Kind" value={f.kind} onChange={(e) => put({ kind: e.currentTarget.value })}><option value="">Every kind</option>{['video', 'talent_video', 'career', 'opportunity', 'announcement', 'community'].map((k) => <option key={k} value={k}>{k === 'talent_video' ? 'profile video' : k}</option>)}</select>
    <select class="ghj-auth-input" aria-label="Category" value={f.category} onChange={(e) => put({ category: e.currentTarget.value })}><option value="">Every category</option>{o.categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
    <input class="ghj-auth-input ghj-pf-wide" aria-label="Search" placeholder="Words, @creator or email" value={q} onInput={(e) => setQ(e.currentTarget.value)} /><div class="ghj-pf-acts"><button class="btn btn-outline btn-sm">Search</button></div></form>
    {!data || error ? <Wait error={error} again={again} /> : data.rows.length ? <><p class="ghj-pf-muted">{plural(data.total, 'post')}</p>{data.rows.map((d) => <Review key={d.id + d.status} d={d} again={again} />)}<Pages at={at} total={data.total} size={20} set={setAt} /></>
      : <div class="ghj-profile-card ghj-pf-center"><p>{f.status === 'pending' ? 'Nothing is waiting for review.' : 'Nothing to show here.'}</p></div>}</>;
}

interface Person { user_id: string; email: string; display_name: string | null; level_name: string | null; featured: boolean; suspended_at: string | null; suspended_reason: string | null; submitted: number; verified: number; pending: number; rejected: number; duplicates: number; earned: number; used: number; into_step: number; flags: string[] }
function PersonCard({ c, step, again }: { c: Person; step: number; again: () => void }) {
  const [more, setMore] = useState<{ videos: { id: string; url: string; body: string; status: string; counted: boolean; uncounted: boolean; at: string }[]; log: { event: string; milestone: number | null; ref: string; by: string; note: string | null; at: string }[] } | null>(null), [note, setNote] = useState('');
  const run = async (fn: string, args: Record<string, unknown>, done: string) => { try { await call(fn, args); say(done, 'success'); again(); } catch (e) { problem(e); } };
  return <div class="ghj-profile-card"><div class="ghj-pf-head"><div><b>{c.email}</b>{c.display_name && ` (${c.display_name})`}<br /><small>{[c.level_name, c.featured && 'Featured Contributor'].filter(Boolean).join(' · ') || 'No recognition yet'}</small></div>{c.suspended_at && <span class="ghj-pf-badge ghj-pf-rejected">Suspended</span>}</div>
    {c.flags.length > 0 && <p class="ghj-pf-note"><b>Please look:</b> {c.flags.join(', ')}. This is only a hint; nothing was done.</p>}{c.suspended_reason && <p class="ghj-pf-note">{c.suspended_reason}</p>}
    <p>{c.verified} verified of {c.submitted} sent · {c.pending} waiting · {c.rejected} not approved · {plural(c.duplicates, 'duplicate')}<br />Credits: {c.earned} earned, {c.used} used, {c.earned - c.used} left · {c.into_step} of {step} to the next</p>
    <label class="ghj-auth-label" for={'why-' + c.user_id}>Reason</label><input id={'why-' + c.user_id} class="ghj-auth-input" maxLength={500} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
    <div class="ghj-pf-row"><button type="button" class="btn btn-ghost btn-sm" onClick={() => call<NonNullable<typeof more>>('admin_contributor', { p_user: c.user_id }).then(setMore, problem)}>Videos and credits</button>
      <button type="button" class="btn btn-ghost btn-sm" onClick={() => run('admin_set_contributor', { p_user: c.user_id, p: { suspended: !c.suspended_at, reason: note || null } }, 'Saved.')}>{c.suspended_at ? 'Allow rewards again' : 'Suspend from rewards'}</button>
      <button type="button" class="btn btn-ghost btn-sm" onClick={() => run('admin_set_contributor', { p_user: c.user_id, p: { featured: !c.featured } }, 'Saved.')}>{c.featured ? 'Stop featuring' : 'Make Featured Contributor'}</button>
      <button type="button" class="btn btn-ghost btn-sm" onClick={() => run('admin_correct_talent_credit', { p_user: c.user_id, p_give: true, p_note: note }, 'One credit given.')}>Give a credit</button>
      <button type="button" class="btn btn-ghost btn-sm" onClick={() => run('admin_correct_talent_credit', { p_user: c.user_id, p_give: false, p_note: note }, 'One unused credit withdrawn.')}>Withdraw a credit</button></div>
    {more && <><h4>Credits</h4><ul class="ghj-pf-list">{more.log.map((l, i) => <li key={i}><span>{l.event}{l.milestone && ` (${l.milestone * step} videos)`}{l.note && `: ${l.note}`}</span><small>{l.ref} · {l.by} · {day(l.at)}</small></li>)}</ul>
      <h4>Videos</h4><ul class="ghj-pf-list">{more.videos.map((v) => <li key={v.id}><span><a href={v.url} target="_blank" rel="noopener noreferrer">{v.body.slice(0, 80)}</a><br /><small>{day(v.at)}{v.counted && ' · counts'}{v.uncounted && ' · count removed'}</small></span><Badge s={v.status} /></li>)}</ul></>}</div>;
}
function People() {
  const [f, setF] = useState({ p_filter: '', p_search: '', p_min_verified: 0, p_min_earned: 0 }), [at, setAt] = useState(0);
  const { data, error, again } = useLoad(() => call<{ step: number; total: number; rows: Person[] }>('admin_contributors', { ...f, p_filter: f.p_filter || null, p_search: f.p_search || null, p_limit: 20, p_offset: at }), [f, at]);
  const send = (e: Event) => { e.preventDefault(); const v = new FormData(e.target as HTMLFormElement); setAt(0); setF({ p_filter: String(v.get('filter')), p_search: String(v.get('search')), p_min_verified: Number(v.get('verified')) || 0, p_min_earned: Number(v.get('earned')) || 0 }); };
  return <><form class="ghj-pf-filter" onSubmit={send}><select name="filter" class="ghj-auth-input" aria-label="Show"><option value="">Everyone</option><option value="flagged">Please look</option><option value="suspended">Suspended</option><option value="featured">Featured</option></select>
    <input name="search" class="ghj-auth-input" aria-label="Search" placeholder="Name or email" /><input name="verified" type="number" min="0" class="ghj-auth-input" aria-label="At least this many verified videos" placeholder="Min. verified" /><input name="earned" type="number" min="0" class="ghj-auth-input" aria-label="At least this many credits earned" placeholder="Min. credits" /><div class="ghj-pf-acts"><button class="btn btn-outline btn-sm">Show</button></div></form>
    {!data || error ? <Wait error={error} again={again} /> : data.rows.length ? <><p class="ghj-pf-muted">{plural(data.total, 'contributor')}</p>{data.rows.map((c) => <PersonCard key={c.user_id} c={c} step={data.step} again={again} />)}<Pages at={at} total={data.total} size={20} set={setAt} /></> : <div class="ghj-profile-card ghj-pf-center"><p>No contributors to show.</p></div>}</>;
}

interface Insights { videos: Record<string, number>; posts: number; talent_videos: number; likes: number; saves: number; comments: number; follows: number; reports: number; credits_issued: number; credits_given: number; credits_used: number; average: number | null; categories: { label: string; videos: number; likes: number }[]; top: { who: string; videos: number }[]; weeks: { week: string; videos: number }[] }
function Numbers() {
  const iso = (d: Date) => d.toISOString().slice(0, 10), [f, setF] = useState({ p_from: iso(new Date(Date.now() - 29 * 86400000)), p_to: iso(new Date()) });
  const { data: d, error, again } = useLoad(() => call<Insights>('admin_discover_insights', f), [f]);
  const Table = ({ title, heads, rows }: { title: string; heads: string[]; rows: (string | number)[][] }) => <div class="ghj-profile-card"><h3>{title}</h3>{rows.length ? <table class="ghj-pf-table"><thead><tr>{heads.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody></table> : <p class="ghj-pf-muted">Nothing in these days.</p>}</div>;
  return <><div class="ghj-pf-filter"><label>From<input type="date" class="ghj-auth-input" aria-label="First day" value={f.p_from} onChange={(e) => e.currentTarget.value && setF({ ...f, p_from: e.currentTarget.value })} /></label><label>To<input type="date" class="ghj-auth-input" aria-label="Last day" value={f.p_to} onChange={(e) => e.currentTarget.value && setF({ ...f, p_to: e.currentTarget.value })} /></label></div>
    {!d || error ? <Wait error={error} again={again} /> : <><p class="ghj-pf-muted">Counted from our own records, so these are exact. How many people looked at posts or pressed play is in Google Analytics, only for visitors who allowed it, so that is less than the real number. TikTok does not tell us how long people watch.</p>
      <div class="ghj-pf-stats"><Stat n={d.videos.submitted} l="Videos sent" /><Stat n={d.videos.verified} l="Verified" /><Stat n={d.videos.pending} l="Waiting" /><Stat n={d.videos.rejected} l="Not approved" /><Stat n={d.videos.duplicate} l="Duplicates" /><Stat n={d.videos.contributors} l="Active contributors" />
        <Stat n={d.average ?? 0} l="Verified videos per contributor" /><Stat n={d.credits_issued} l="Free credits earned" /><Stat n={d.credits_used} l="Free credits used" /><Stat n={d.credits_given} l="Credits given by hand" /><Stat n={d.talent_videos} l="Profile videos sent" /><Stat n={d.posts} l="Written posts" /><Stat n={d.likes} l="Likes" /><Stat n={d.saves} l="Saves" /><Stat n={d.comments} l="Comments" /><Stat n={d.follows} l="Company follows" /><Stat n={d.reports} l="Reports" /></div>
      <Table title="Topics" heads={['Topic', 'Posts published', 'Likes']} rows={d.categories.map((c) => [c.label, c.videos, c.likes])} /><Table title="Videos sent each week" heads={['Week from', 'Videos']} rows={d.weeks.map((w) => [day(w.week), w.videos])} />
      <Table title="Most active contributors" heads={['Who', 'Verified videos']} rows={d.top.map((t) => [t.who, t.videos])} /></>}</>;
}

interface SetupData { step: number; rules: { plan: string; active_at: number; trusted_at: number; trusted_max_rejected: number }; plans: { plan: string; label: string; days: number }[]; categories: { id: string; label: string; sort: number; active: boolean; posts: number }[] }
function Setup() {
  const { data: d, error, again } = useLoad(() => call<SetupData>('admin_discover_setup'), []);
  if (!d) return <Wait error={error} again={again} />;
  const send = (fn: string, make: (v: FormData) => unknown) => async (e: Event) => { e.preventDefault(); const f = e.target as HTMLFormElement; try { await call(fn, { p: make(new FormData(f)) }); say('Saved.', 'success'); f.reset(); again(); } catch (x) { problem(x); } };
  const category = (id?: string) => send('admin_set_discover_category', (v) => ({ id, label: v.get('label'), sort: Number(v.get('sort')) || 100, active: id ? v.get('active') === 'on' : true }));
  return <><div class="ghj-profile-card"><h3>Rewards</h3><p>{d.step} verified videos = 1 free talent listing credit. This rule is fixed in the database.</p>
    <form class="ghj-pf-form" onSubmit={send('admin_set_contributor_rules', (v) => ({ plan: v.get('plan'), active_at: Number(v.get('active_at')), trusted_at: Number(v.get('trusted_at')), trusted_max_rejected: Number(v.get('trusted_max_rejected')) }))}>
      <label class="ghj-auth-label" for="rule-plan">What one new credit buys (credits already earned keep their plan)</label><select id="rule-plan" name="plan" class="ghj-auth-input">{d.plans.map((p) => <option key={p.plan} value={p.plan} selected={p.plan === d.rules.plan}>{p.label}, {p.days} days</option>)}</select>
      {([['active_at', 'Active Contributor from this many verified videos'], ['trusted_at', 'Trusted Contributor from this many verified videos'], ['trusted_max_rejected', 'Trusted: at most this share not approved, in percent']] as const).map(([k, l]) => <><label class="ghj-auth-label" for={'rule-' + k}>{l}</label><input id={'rule-' + k} name={k} type="number" min="0" required class="ghj-auth-input" defaultValue={String(d.rules[k])} /></>)}
      <button class="btn btn-gold btn-sm">Save</button></form></div>
    <div class="ghj-profile-card"><h3>Categories</h3><p class="ghj-pf-muted">A category that is off keeps its posts but can no longer be chosen. Low numbers come first.</p>
      {d.categories.map((c) => <form key={c.id} class="ghj-pf-inline" onSubmit={category(c.id)}><input name="label" class="ghj-auth-input" aria-label={'Name of ' + c.label} required maxLength={60} defaultValue={c.label} /><input name="sort" type="number" class="ghj-auth-input" aria-label={'Order of ' + c.label} defaultValue={String(c.sort)} />
        <label class="ghj-pf-check"><input type="checkbox" name="active" defaultChecked={c.active} /> On</label><small class="ghj-pf-muted">{plural(c.posts, 'post')}</small><button class="btn btn-ghost btn-sm">Save</button></form>)}
      <form class="ghj-pf-inline" onSubmit={category()}><input name="label" class="ghj-auth-input" aria-label="New category" placeholder="New category" required maxLength={60} /><button class="btn btn-outline btn-sm">Add</button></form></div>
    <p class="ghj-pf-muted">Discover, sending, comments and rewards are switched on and off under Switches and prices.</p></>;
}

const PARTS = [['posts', 'Review'], ['people', 'Contributors'], ['numbers', 'Numbers'], ['setup', 'Rewards and categories']] as const;
function Admin() {
  const [part, setPart] = useState<string>('posts'), { data: o, error, again } = useLoad(() => call<Options>('get_discover_options'), []);
  if (!o) return <Wait error={error} again={again} />;
  return <><div class="disc-parts" role="group" aria-label="Discover">{PARTS.map(([k, l]) => <button key={k} type="button" class={'btn btn-sm ' + (k === part ? 'btn-gold' : 'btn-ghost')} aria-pressed={k === part} onClick={() => setPart(k)}>{l}</button>)}</div>
    {part === 'posts' ? <Posts o={o} /> : part === 'people' ? <People /> : part === 'numbers' ? <Numbers /> : <Setup />}</>;
}

export function panel(name: 'contributor' | 'admin', el: HTMLElement) { el.textContent = ''; render(<Guard>{name === 'admin' ? <Admin /> : <Contributor />}</Guard>, el); }
