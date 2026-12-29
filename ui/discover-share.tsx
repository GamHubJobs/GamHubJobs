// The three small windows of the Discover page: share a TikTok video, write a post, choose interests.
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { allCounts } from './bridge';
import { call, expandLink, keep, local, type Options, problem, readLink, say, signedIn, track } from './discover-data';
import { Art, Icon } from './parts';
import { type PlayerState, TikTok } from './tiktok';

function Window({ title, onClose, children }: { title: string; onClose: () => void; children: preact.ComponentChildren }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current!.showModal(); }, []);
  return <dialog class="disc-window" ref={box} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current!.close(); }}>
    <div class="disc-window-in"><header><h2>{title}</h2><button type="button" class="icon-btn" aria-label="Close" onClick={() => box.current!.close()}><Icon name="x" /></button></header>{children}</div>
  </dialog>;
}
function open(make: (close: () => void) => preact.JSX.Element) {
  const host = document.body.appendChild(document.createElement('div'));
  const back = document.activeElement as HTMLElement | null;
  const close = () => { render(null, host); host.remove(); back?.focus?.(); };
  render(make(close), host);
}
const Field = (p: { id: string; label: string; note?: string; children: preact.ComponentChildren }) =>
  <div class="disc-field"><label for={p.id}>{p.label}</label>{p.children}{p.note && <small>{p.note}</small>}</div>;
const GuideButton = (p: { kind: string; id: string; max: number }) => <button type="button" class="btn btn-outline btn-sm ghj-guide-btn" data-guide={p.kind} data-guide-for={p.id} data-guide-max={p.max} onClick={(e) => ghjGuide(e.currentTarget)}>Answer a few questions to generate</button>;
const Topics = ({ o, value, set }: { o: Options; value: string; set: (v: string) => void }) => <Field id="disc-cat" label="Category">
  <select id="disc-cat" class="form-control" required value={value} onChange={(e) => set(e.currentTarget.value)}><option value="">Choose a category</option>{o.categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>;
const tagsOf = (s: string) => s.split(',').map((x) => x.replace(/^#/, '').trim()).filter(Boolean);

export const Reward = ({ o }: { o: Options }) => o.rewards ? <div class="disc-reward">
  <Art name="discover" cls="" /><h3>Share. Discover. Get Rewarded.</h3>
  <p>Every {o.step} unique TikTok links you submit that are successfully verified and approved earns you 1 free talent listing credit{o.credit ? ` (${o.credit.label}, ${o.credit.days} days)` : ''}.</p>
  <p class="disc-small">Waiting, rejected, duplicate and ineligible videos do not count. <a href="/terms#terms-14" target="_blank">Programme terms</a></p></div> : null;

function ShareVideo({ o, close }: { o: Options; close: () => void }) {
  const [step, setStep] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [link, setLink] = useState(''), [video, setVideo] = useState<{ id: string; creator: string; url: string } | null>(null), [seen, setSeen] = useState<PlayerState>('loading');
  const [text, setText] = useState(''), [cat, setCat] = useState(''), [tags, setTags] = useState('');
  const [done, setDone] = useState<{ status: string; mine?: boolean } | null>(null);

  async function check(e: Event) {
    e.preventDefault(); setError('');
    let v = readLink(link);
    if (v === 'embed') return setError('Paste only the link of the video, not the embed code.');
    if (v === null) return setError('This is not a TikTok video link. Only TikTok videos can be shared here.');
    if (v === 'short') {
      setBusy(true);
      try { v = readLink(await expandLink(link.trim())); } catch (err) { setError((err as Error).message); return; } finally { setBusy(false); }
      if (!v || typeof v === 'string') return setError('That link does not lead to a TikTok video.');
    }
    setVideo(v); setSeen('loading'); setStep(2);
  }
  async function send(e: Event) {
    e.preventDefault(); setError(''); setBusy(true);
    try { setDone(await call('submit_tiktok', { p: { url: video!.url, description: text, category: cat, tags: tagsOf(tags) } })); setStep(3); }
    catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  const wrong = error && <p class="disc-error" role="alert">{error}</p>;
  return <Window title="Share a TikTok video" onClose={close}>
    {step === 1 && <form onSubmit={check} class="disc-form">
      <p>Found something interesting on TikTok? Share it with the GamHub community.</p>
      <Field id="disc-link" label="TikTok link" note="In TikTok, open the video, press Share, then Copy link."><input id="disc-link" class="form-control" type="url" inputMode="url" required autocomplete="off" placeholder="https://www.tiktok.com/@name/video/…" value={link} onInput={(e) => setLink(e.currentTarget.value)} /></Field>
      {wrong}<button class="btn btn-gold btn-full" disabled={busy}>{busy ? 'Checking the link…' : 'Continue'}</button>
      <Reward o={o} /></form>}
    {step === 2 && video && <form onSubmit={send} class="disc-form">
      <TikTok id={video.id} url={video.url} creator={video.creator} open onState={setSeen} busyNote="You can still send it: our team watches every video before it is shown."><button type="button" class="btn btn-ghost btn-sm" onClick={() => setStep(1)}>Use another link</button></TikTok>
      <p class="disc-small">Made by <strong>@{video.creator}</strong> on TikTok. Their name stays with the video; you are the person who shares it.</p>
      <Field id="disc-text" label="What is it about, and why is it useful?" note={`${text.length} of 500 letters`}><textarea id="disc-text" class="form-control" rows={3} required minLength={10} maxLength={500} value={text} onInput={(e) => setText(e.currentTarget.value)} /><GuideButton kind="discover-video" id="disc-text" max={500} /></Field>
      <Topics o={o} value={cat} set={setCat} />
      <Field id="disc-tags" label="Tags (optional)" note="Up to 5, with commas between them. For example: interview, cv"><input id="disc-tags" class="form-control" maxLength={160} value={tags} onInput={(e) => setTags(e.currentTarget.value)} /></Field>
      {wrong}<div class="disc-row"><button type="button" class="btn btn-ghost" onClick={() => setStep(1)}>Back</button><button class="btn btn-gold" disabled={busy || seen === 'gone'}>{busy ? 'Sending…' : 'Send for review'}</button></div>
    </form>}
    {step === 3 && done && <div class="disc-form" role="status">
      {done.status === 'duplicate' ? <><h3>{done.mine ? 'You have already shared this video' : 'Someone shared this video first'}</h3><p>Each video is on GamHub Jobs once, so this one does not count. Do you know another good one?</p></>
        : <><h3>Thank you, we have your video</h3><p>Our team watches it before it is shown. You get a notice when it is approved, or the reason if it is not.</p></>}
      <div class="disc-row"><button type="button" class="btn btn-gold" onClick={() => { setStep(1); setLink(''); setText(''); setTags(''); setDone(null); track('tiktok_submission_started'); }}>Share another</button>
        <a class="btn btn-ghost" href="/dashboard?tab=contributor" data-act="notice" onClick={close}>My videos and rewards</a></div></div>}
  </Window>;
}

const KINDS = [['career', 'Career advice or learning'], ['opportunity', 'Opportunity (scholarship, training, event)'], ['community', 'Community news'], ['announcement', 'Company announcement']];
function WritePost({ o, company, close }: { o: Options; company: boolean; close: () => void }) {
  const [p, setP] = useState({ kind: company ? 'announcement' : 'career', title: '', body: '', link: '', category: '', tags: '' }), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('');
  const set = (k: string) => (e: { currentTarget: { value: string } }) => setP({ ...p, [k]: e.currentTarget.value });
  async function send(e: Event) {
    e.preventDefault(); setBusy(true); setError('');
    try { setDone((await call<{ status: string }>('submit_post', { p: { ...p, tags: tagsOf(p.tags) } })).status); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  return <Window title="Write a post" onClose={close}>{done ? <div class="disc-form" role="status"><h3>{done === 'approved' ? 'Your post is live' : 'Thank you, we have your post'}</h3><p>{done === 'approved' ? 'It is on the Discover page now.' : 'Our team reads it before it is shown. You get a notice when it is.'}</p></div>
    : <form class="disc-form" onSubmit={send}>
      <Field id="disc-kind" label="Kind of post" note={p.kind === 'announcement' && !company ? 'Only for companies that are listed on GamHub Jobs.' : undefined}><select id="disc-kind" class="form-control" value={p.kind} onChange={set('kind')}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field id="disc-title" label="Title"><input id="disc-title" class="form-control" required maxLength={140} value={p.title} onInput={set('title')} /></Field>
      <Field id="disc-body" label="Text"><textarea id="disc-body" class="form-control" required rows={6} maxLength={3000} value={p.body} onInput={set('body')} /><GuideButton kind="discover-post" id="disc-body" max={3000} /></Field>
      <Field id="disc-url" label="Link (optional)"><input id="disc-url" class="form-control" type="url" maxLength={500} placeholder="https://…" value={p.link} onInput={set('link')} /></Field>
      <Topics o={o} value={p.category} set={(category) => setP({ ...p, category })} />
      <Field id="disc-tags" label="Tags (optional)" note="Up to 5, with commas between them."><input id="disc-tags" class="form-control" maxLength={160} value={p.tags} onInput={set('tags')} /></Field>
      {error && <p class="disc-error" role="alert">{error}</p>}<button class="btn btn-gold btn-full" disabled={busy}>{busy ? 'Sending…' : 'Send for review'}</button></form>}</Window>;
}

function Interests({ o, now, close, saved }: { o: Options; now: { categories: string[]; fields: string[]; jobTypes: string[]; location: string }; close: () => void; saved: () => void }) {
  const [s, setS] = useState(now);
  const pick = (k: 'categories' | 'fields' | 'jobTypes', v: string) => setS({ ...s, [k]: s[k].includes(v) ? s[k].filter((x) => x !== v) : [...s[k], v] });
  const Group = ({ name, k, list }: { name: string; k: 'categories' | 'fields' | 'jobTypes'; list: [string, string][] }) => <fieldset><legend>{name}</legend><div class="chips">
    {list.map(([v, l]) => <label key={v} class={'chip disc-pick' + (s[k].includes(v) ? ' on' : '')}><input type="checkbox" checked={s[k].includes(v)} onChange={() => pick(k, v)} />{l}</label>)}</div></fieldset>;
  const plain = (l: string[]) => l.map((x): [string, string] => [x, x]);
  async function send(e: Event) {
    e.preventDefault();
    keep({ interests: s });
    try { if (signedIn()) await call('save_my_interests', { p: { categories: s.categories, fields: s.fields, job_types: s.jobTypes, location: s.location } }); say('Saved. For You now follows your choices.', 'success'); } catch (err) { problem(err); }
    saved(); close();
  }
  async function showAll() { keep({ hidden: [] }); try { if (signedIn()) await call('hide_in_discover', { p_item: null }); say('Everything you hid is shown again.', 'success'); } catch (err) { problem(err); } saved(); close(); }
  return <Window title="Your interests" onClose={close}><form class="disc-form" onSubmit={send}>
    <p>For You is ordered by what you choose here, your talent profile, and what you save, follow and apply for on GamHub Jobs. Nothing else is used.</p>
    <Group name="Job fields" k="fields" list={plain([...new Set([...s.fields, ...allCounts('cat', (j) => j.category).slice(0, 14).map(([n]) => n)])])} />
    <Group name="Job types" k="jobTypes" list={plain([...new Set([...s.jobTypes, ...allCounts('type', (j) => j.type).map(([n]) => n)])])} />
    <Group name="Topics" k="categories" list={o.categories.map((c): [string, string] => [c.id, c.label])} />
    <Field id="disc-place" label="Place"><input id="disc-place" class="form-control" maxLength={100} placeholder="For example Banjul" value={s.location} onInput={(e) => setS({ ...s, location: e.currentTarget.value })} /></Field>
    <button class="btn btn-gold btn-full">Save</button><button type="button" class="btn btn-ghost btn-full" onClick={showAll}>Show everything I hid again</button></form></Window>;
}

export function shareVideo(o: Options) {
  if (!signedIn()) { say('Please sign in or create a free account to share a video.'); showAuthModal(() => shareVideo(o)); return; }
  track('tiktok_submission_started');
  open((close) => <ShareVideo o={o} close={close} />);
}
export function writePost(o: Options, company: boolean) {
  if (!signedIn()) { say('Please sign in or create a free account to post.'); showAuthModal(() => writePost(o, company)); return; }
  open((close) => <WritePost o={o} company={company} close={close} />);
}
export const chooseInterests = (o: Options, now: Parameters<typeof Interests>[0]['now'] | null, saved: () => void) => open((close) => <Interests o={o} now={now || local().interests} close={close} saved={saved} />);
