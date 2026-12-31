// The Discover page (/discover): jobs, companies, talent, posts and TikTok videos in one list, a few at a time.
// What it shows and how it is ordered: ui/discover-data.ts and ui/discover-rank.ts.
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { onJobs, place, plural, lists } from './bridge';
import { call, type Card, companyCards, isHidden, jobCards, keep, loadPosts, local, type Next, type Options, type Post, postCard, problem, say, signedIn, type Talent, talentCards, TOOLS, track, whoAmI, working } from './discover-data';
import { type ItemType, type Me, NOBODY, ranked, weave } from './discover-rank';
import { chooseInterests, Reward, shareVideo, writePost } from './discover-share';
import type { IconName } from './icons';
import { AppLink, Art, Due, Guard, Icon, Loading, Problem } from './parts';
import { TikTok } from './tiktok';

const TABS = [['foryou', 'For You'], ['jobs', 'Jobs'], ['companies', 'Companies'], ['talent', 'Talent'], ['career', 'Career'], ['videos', 'Videos']] as const;
type Tab = (typeof TABS)[number][0];
/** The kinds each tab shows, in turn, and the posts it needs from the database. */
const MIX: Record<Tab, { pattern: ItemType[]; posts?: string | null }> = {
  foryou: { pattern: ['job', 'video', 'job', 'post', 'company', 'job', 'video', 'talent'], posts: null },
  jobs: { pattern: ['job'] }, companies: { pattern: ['post', 'company', 'company'], posts: 'companies' }, talent: { pattern: ['talent'] },
  career: { pattern: ['post', 'post', 'tool'], posts: 'career' }, videos: { pattern: ['video'], posts: 'videos' } };
const STEP = 8;
const NO_OPTIONS: Options = { categories: [], on: false, submissions: false, rewards: false, step: 10 };
const tabNow = (): Tab => { const t = new URLSearchParams(location.search).get('tab'); return TABS.some(([k]) => k === t) ? t as Tab : 'foryou'; };
const ago = (iso: string) => { const d = Math.floor((Date.now() - Date.parse(iso)) / 86400000); return d < 1 ? 'Today' : d < 7 ? plural(d, 'day') + ' ago' : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const cut = (s: string | undefined, n: number) => { const t = (s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t; };
const needAccount = (then: () => void) => { if (signedIn()) return true; showAuthModal(then); return false; };
const EVENT: Record<ItemType, string> = { job: 'discovery_job', company: 'discovery_company', talent: 'discovery_talent', video: 'discovery_video', post: 'discovery_post', tool: 'discovery_tool' };
const about = (c: Card) => ({ item_type: c.type, category: c.post?.category || c.field, ...(c.job ? { job_id: c.job.id } : {}), ...(c.sponsored ? { sponsored: true } : {}) });

async function share(c: Card) {
  const url = location.origin + (c.job ? '/job/' + encodeURIComponent(c.job.id) : c.firm ? '/company/' + encodeURIComponent(c.firm.id) : c.person ? '/talent/' + encodeURIComponent(c.person.id) : '/discover?post=' + c.post!.id);
  const title = c.job?.title || c.firm?.name || c.person?.name || c.post?.title || (c.post?.talent && `Video by ${c.post.talent.name}`) || 'A video on GamHub Jobs';
  try {
    if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); say('Link copied.', 'success'); }
    track(c.post ? 'discovery_post_share' : EVENT[c.type] + '_share', about(c));
  } catch (e) { if ((e as Error).name !== 'AbortError') say('The link is ' + url); }
}

/** The profile behind a video. It may not be on this device yet. */
async function openTalent(ref: string) {
  try { const [t] = await lists().find('talent', [ref]) as Talent[]; if (t) tbOpenProfilePage(t); else say('This profile is no longer shown.'); } catch (e) { problem(e); }
}
const Face = ({ name, photo }: { name: string; photo?: string }) => photo ? <span class="disc-logo round"><img src={photo} alt="" width="44" height="44" loading="lazy" decoding="async" /></span>
  : <span class="disc-logo round" aria-hidden="true">{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>;

interface Ctx { me: Me; hide: (item: string, what: string) => void; follow: (ref: string, on: boolean) => void }
function Menu({ c, x }: { c: Card; x: Ctx }) {
  const box = useRef<HTMLDetailsElement>(null);
  const kind = { job: 'jobs', company: 'companies', talent: 'talent profiles', video: 'videos', post: 'posts', tool: '' }[c.type];
  const target = c.post ? ['post', c.post.id] : c.job ? ['job', (c.job as { _db?: { id: string } })._db?.id || String(c.job.id)] : c.firm ? ['company', c.firm._db?.id || c.firm.id] : ['talent', c.person!._db.id];
  const go = (f: () => void) => () => { box.current!.open = false; f(); };
  useEffect(() => { const off = (e: Event) => { if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false; }; document.addEventListener('click', off); return () => document.removeEventListener('click', off); }, []);
  return <details class="disc-menu" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') { box.current!.open = false; box.current!.querySelector('summary')!.focus(); } }}><summary aria-label="More choices"><Icon name="more" /></summary><div>
    <button type="button" onClick={go(() => { x.hide(c.key, 'We will show less like this.'); track('discovery_not_interested', about(c)); })}>Not interested</button>
    {c.category && <button type="button" onClick={go(() => x.hide('category:' + c.category, `Posts about ${c.post!.category_label} are hidden.`))}>Hide this topic</button>}
    <button type="button" onClick={go(() => x.hide('type:' + c.type, `Discover no longer shows ${kind}. You can change this under Interests.`))}>Hide all {kind}</button>
    <button type="button" data-act="report" data-type={target[0]} data-target={target[1]} onClick={go(() => {})}>Report</button></div></details>;
}
const Act = (p: { icon: IconName; label: string; on?: boolean; count?: number; press: () => void }) =>
  <button type="button" class={'disc-act' + (p.on ? ' on' : '')} aria-pressed={p.on} aria-label={p.count ? `${p.label}, ${p.count}` : p.label} title={p.label} onClick={p.press}><Icon name={p.icon} />{p.count ? <span>{p.count}</span> : null}</button>;

function Comments({ post }: { post: Post }) {
  const [list, setList] = useState<{ id: string; body: string; at: string; by: string; mine: boolean }[] | null>(null), [text, setText] = useState(''), [failed, setFailed] = useState<unknown>(null);
  const load = () => call<NonNullable<typeof list>>('get_discover_comments', { p_post: post.id }).then((l) => { setList(l); setFailed(null); }, setFailed);
  useEffect(() => { load(); }, []);
  const send = async (e?: Event) => { e?.preventDefault(); if (!needAccount(() => send())) return; await working(e, async () => { await call('add_discover_comment', { p_post: post.id, p_body: text }); setText(''); load(); }); };
  return <div class="disc-comments">{failed ? <Problem error={failed} title="The comments could not be loaded" retry={load} /> : list === null ? <Loading rows={2} /> : list.length ? <ul>{list.map((k) => <li key={k.id}><p><strong>{k.by}</strong> <small>{ago(k.at)}</small></p><p>{k.body}</p>
    {k.mine ? <button type="button" class="disc-link" onClick={() => call('delete_my_comment', { p_id: k.id }).then(load, problem)}>Delete</button> : <button type="button" class="disc-link" data-act="report" data-type="comment" data-target={k.id}>Report</button>}</li>)}</ul> : <p class="disc-small">No comments yet.</p>}
    <form onSubmit={send}><label class="disc-sr" for={'cm-' + post.id}>Your comment</label><input id={'cm-' + post.id} class="form-control" maxLength={500} required placeholder="Write a comment" value={text} onInput={(e) => setText(e.currentTarget.value)} /><button class="btn btn-gold btn-sm">Send</button></form></div>;
}

function PostBody({ c }: { c: Card }) {
  const [all, setAll] = useState(false), p = c.post!, long = p.body.length > 280;
  return <><p class="disc-text">{all || !long ? p.body : cut(p.body, 260)}</p>{long && <button type="button" class="disc-link" onClick={() => setAll(!all)}>{all ? 'Show less' : 'Read more'}</button>}
    {p.link && <p><a href={p.link} target="_blank" rel="noopener noreferrer nofollow">Open the link</a></p>}
    {p.tags.length > 0 && <p class="disc-tags">{p.tags.map((t) => <span key={t}>#{t}</span>)}</p>}</>;
}

function View({ c, x, n }: { c: Card; x: Ctx; n: number }) {
  const [, again] = useState(0), box = useRef<HTMLElement>(null), p = c.post, [talk, setTalk] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); track(c.type === 'video' ? 'discovery_video_impression' : EVENT[c.type] + '_view', about(c)); } }, { threshold: .5 });
    seen.observe(box.current!); return () => seen.disconnect();
  }, [c.key]);
  const mark = async (m: 'like' | 'save') => {
    if (!needAccount(() => mark(m))) return;
    const key = m === 'like' ? 'liked' as const : 'saved' as const, on = !p![key];
    p![key] = on; if (m === 'like') p!.likes += on ? 1 : -1; again((v) => v + 1);   // at once; corrected by the answer
    try { const r = await call<{ likes: number | null }>('mark_post', { p_id: p!.id, p_mark: m, p_on: on }); if (r.likes !== null) p!.likes = r.likes; if (on) track(m === 'like' ? 'discovery_post_like' : 'discovery_post_save', about(c)); }
    catch (e) { p![key] = !on; if (m === 'like') p!.likes += on ? -1 : 1; problem(e); }
    again((v) => v + 1);
  };
  const go = (f: () => void) => () => { track(EVENT[c.type] + '_click', about(c)); f(); };
  const ref = c.firm?.id || p?.company?.ref || c.company, follows = !!ref && x.me.follows.includes(ref);
  const followable = !!ref && /^[A-Za-z0-9_-]{1,100}$/.test(ref) && companyListings.some((f) => f.id === ref);
  const Follow = () => followable ? <button type="button" class="btn btn-ghost btn-sm" aria-pressed={follows} onClick={() => x.follow(ref!, !follows)}>{follows ? 'Following' : 'Follow'}</button> : null;
  const Logo = ({ name, logo }: { name: string; logo?: string }) => <span class="disc-logo">{logo ? <img src={logo} alt="" width="44" height="44" loading="lazy" decoding="async" /> : <span dangerouslySetInnerHTML={{ __html: getCompanyLogoHTML(name, 44, 'js-logo') }} />}</span>;
  let label = '', body: preact.ComponentChildren = null;
  if (c.job) {
    const j = c.job, db = (j as { _db?: { mode: string; closed: boolean } })._db, here = db && db.mode !== 'external' && !db.closed;
    label = 'Job';
    body = <><div class="disc-head"><Logo name={j.company} logo={j.logo} /><div class="disc-main"><h3><AppLink href={'/job/' + encodeURIComponent(j.id)} go={go(() => openJobPage(j))}>{j.title}</AppLink></h3><p>{j.company}</p></div><Due job={j} /></div>
      <p class="disc-facts">{[place(j), j.type, j.salary].filter(Boolean).map((f) => <span key={f}>{f}</span>)}</p><p class="disc-text is-short">{cut(j.description, 170)}</p>
      <div class="disc-row">{here ? <button type="button" class="btn btn-gold btn-sm" onClick={() => { track('discovery_job_apply', about(c)); GHJDashboards.apply(j); }}>Apply</button> : null}
        <button type="button" class={'btn btn-sm ' + (here ? 'btn-ghost' : 'btn-gold')} onClick={go(() => openJobPage(j))}>{here ? 'See the job' : 'See the job and apply'}</button><Follow />
        <button type="button" class="btn btn-ghost btn-sm" data-act="save-job" data-ref={j.id} data-title={j.title} aria-pressed={GHJDashboards.isSaved(String(j.id))} onClick={(e) => { if (e.currentTarget.getAttribute('aria-pressed') !== 'true') track('discovery_job_save', about(c)); }}>{GHJDashboards.isSaved(String(j.id)) ? 'Saved' : 'Save job'}</button></div></>;
  } else if (c.firm) {
    const f = c.firm; label = 'Company';
    body = <><div class="disc-head"><Logo name={f.name} logo={f.logo} /><div class="disc-main"><h3><AppLink href={'/company/' + encodeURIComponent(f.id)} go={go(() => openCompanyProfile(f.id))}>{f.name}</AppLink></h3><p>{[f.industry, f.location].filter(Boolean).join(' · ')}</p></div></div>
      <p class="disc-text is-short">{cut(f.description, 200)}</p><div class="disc-row"><button type="button" class="btn btn-gold btn-sm" onClick={go(() => openCompanyProfile(f.id))}>{c.jobs ? `See ${plural(c.jobs, 'open job')}` : 'See the company'}</button><Follow /></div></>;
  } else if (c.person) {
    const t = c.person, pf = t.portfolio, work = (pf.featured ? 1 : 0) + pf.projects.length; label = 'Talent';
    body = <><div class="disc-head"><Face name={t.name} photo={t.image} />
      <div class="disc-main"><h3><AppLink href={'/talent/' + encodeURIComponent(t.id)} go={go(() => tbOpenProfilePage(t))}>{t.name}</AppLink></h3><p>{t.title}</p></div></div>
      <p class="disc-facts">{[t.location.replace(/, (The )?Gambia$/, ''), t.experience, t.educationHistory[0]?.degree, work ? plural(work, 'project') : ''].filter(Boolean).map((f) => <span key={f}>{f}</span>)}</p>
      {t.skills && <p class="disc-tags">{t.skills.split(', ').slice(0, 6).map((s) => <span key={s}>{s}</span>)}</p>}<p class="disc-text is-short">{cut(t.summary, 170)}</p>
      <div class="disc-row"><button type="button" class="btn btn-gold btn-sm" onClick={go(() => tbOpenProfilePage(t))}>See the profile</button><button type="button" class="btn btn-ghost btn-sm" onClick={() => { track('discovery_talent_interest', about(c)); GHJDashboards.contactTalent(t); }}>Write to them</button></div></>;
  } else if (c.tool) {
    const t = c.tool; label = 'Career tool';
    body = <><h3>{t.title}</h3><p class="disc-text">{t.text}</p><div class="disc-row"><a class="btn btn-gold btn-sm" href={t.href} data-go={t.view} onClick={() => track('discovery_tool_click', { category: t.id })}>{t.button}</a></div></>;
  } else if (p) {
    const own = p.kind === 'talent_video' ? p.talent : undefined, seeTalent = go(() => openTalent(p.talent!.ref)), profileHref = p.talent && '/talent/' + encodeURIComponent(p.talent.ref);
    label = p.video ? 'Video' : p.kind === 'announcement' ? 'Announcement' : p.kind === 'opportunity' ? 'Opportunity' : p.kind === 'career' ? 'Career' : 'Community';
    const from = p.company?.name || p.by || (p.kind === 'video' ? 'a community member' : 'A community member');
    body = <>{own ? <div class="disc-head"><Face name={own.name} photo={own.photo} /><div class="disc-main"><h3><AppLink href={profileHref!} go={seeTalent}>{own.name}</AppLink></h3>{own.headline && <p>{own.headline}</p>}</div></div>
      : p.kind === 'video' ? <p class="disc-by">Shared by {from}{p.level && <span class="disc-level">{{ featured: 'Featured Contributor', community: 'Community Contributor', active: 'Active Contributor', trusted: 'Trusted Contributor' }[p.level]}</span>} · {ago(p.published_at)}</p>
      : <div class="disc-head">{p.company && <Logo name={p.company.name} logo={p.company.logo} />}<div class="disc-main"><h3>{p.title}</h3><p>{from} · {ago(p.published_at)}</p></div></div>}
      {p.body && <PostBody c={c} />}
      {p.video && <TikTok id={p.video.id} url={p.video.url} creator={p.video.creator} onLoaded={() => track('discovery_video_embed_loaded', about(c))} onPlay={() => track('discovery_video_play', about(c))}
        onLeave={() => track('discovery_video_external_click', about(c))}><button type="button" class="btn btn-ghost btn-sm" data-act="report" data-type="post" data-target={p.id} data-reason="unavailable">Tell us it is gone</button></TikTok>}
      {p.talent && <div class="disc-row"><button type="button" class={'btn btn-sm ' + (own ? 'btn-gold' : 'btn-ghost')} onClick={seeTalent}>{own ? 'See the profile' : `See the profile of ${p.talent.name}`}</button></div>}
      {p.company && <div class="disc-row"><button type="button" class="btn btn-ghost btn-sm" onClick={go(() => openCompanyProfile(p.company!.ref))}>See the company</button><Follow /></div>}</>;
  }
  return <article class={`disc-card disc-${c.type}`} ref={box} aria-posinset={n} aria-setsize={-1} tabIndex={-1}>
    <div class="disc-top"><span class="disc-kind">{label}</span>{c.sponsored ? <span class="disc-ad">Sponsored: {p!.sponsor}</span> : p?.featured ? <span class="disc-ad">Weekly discovery</span> : null}<span class="disc-topic">{p?.category_label}</span>{c.type !== 'tool' && !p && <Act icon="share" label="Share" press={() => share(c)} />}{c.type !== 'tool' && <Menu c={c} x={x} />}</div>
    {body}
    {c.why && <p class="disc-why">{c.why}</p>}
    {p && <div class="disc-acts"><Act icon="heart" label="Like" on={p.liked} count={p.likes} press={() => mark('like')} />
      {p?.comments_on && <Act icon="comment" label="Comments" on={talk} count={p.comments} press={() => setTalk(!talk)} />}
      <Act icon="bookmark" label="Save" on={p.saved} press={() => mark('save')} /><Act icon="share" label="Share" press={() => share(c)} /></div>}
    {talk && p && <Comments post={p} />}
  </article>;
}

const Bones = () => <div class="disc-card disc-bones" aria-hidden="true"><i /><i /><i /><i /></div>;
let lastY = 0, cameBack = false;   // where the person was, for the Back button

function Feed() {
  const [tab, setTab] = useState<Tab>(tabNow), [shown, setShown] = useState<Card[]>([]), [state, setState] = useState<'busy' | 'more' | 'end' | 'error'>('busy');
  const [me, setMe] = useState<Me>(NOBODY), [o, setO] = useState<Options>(NO_OPTIONS), [pinned, setPinned] = useState<Card | 'gone' | null>(null), [pinFailed, setPinFailed] = useState<unknown>(null), [pull, setPull] = useState(0);
  const run = useRef({ no: 0, posts: [] as Card[], next: undefined as Next, first: true, busy: false, hidden: new Set<string>(), me: NOBODY, shown: [] as Card[], deep: 0, company: false });
  const end = useRef<HTMLDivElement>(null), r = run.current;

  /** Adds the next few. Everything already on the screen stays where it is. */
  async function more(t: Tab, no = r.no) {
    if (r.busy) return;
    r.busy = true; setState('busy');
    const mix = MIX[t]; let failed = false;
    try {
      const waiting = () => r.posts.filter((p) => !r.shown.some((s) => s.key === p.key) && !isHidden(p, r.hidden)).length;
      while (mix.posts !== undefined && (r.first || r.next) && waiting() < STEP) {
        const page = await loadPosts(mix.posts, r.first ? undefined : r.next);
        if (no !== r.no) return;
        r.first = false; r.next = page.next; r.posts.push(...page.items.map(postCard));
      }
    } catch { failed = true; }
    if (no !== r.no) return;
    // Near the end of what is on this device, the next newest ones are fetched.
    const kinds = { job: ['jobs', jobCards], company: ['companies', companyCards], talent: ['talent', talentCards] } as const;
    for (const type of ['job', 'company', 'talent'] as const) {
      const [list, cards] = kinds[type];
      const left = () => cards().filter((c) => !r.shown.some((x) => x.key === c.key) && !isHidden(c, r.hidden)).length;
      try { while (mix.pattern.includes(type) && left() < STEP && await lists().extend(list)) if (no !== r.no) return; } catch { failed = true; }
      if (no !== r.no) return;
    }
    const all = [...(mix.pattern.includes('job') ? jobCards() : []), ...(mix.pattern.includes('company') ? companyCards() : []), ...(mix.pattern.includes('talent') ? talentCards() : []), ...r.posts]
      .filter((c) => !isHidden(c, t === 'foryou' ? r.hidden : new Set([...r.hidden].filter((h) => !h.startsWith('type:')))));
    const now = Date.now(), pools = { tool: TOOLS } as Partial<Record<ItemType, Card[]>>;
    for (const type of new Set(mix.pattern)) if (type !== 'tool') pools[type] = ranked(all.filter((c) => c.type === type), r.me, now);
    const add = weave(pools, mix.pattern, r.shown, STEP);
    r.shown = [...r.shown, ...add]; setShown(r.shown);
    r.busy = false;
    setState(failed ? 'error' : add.length < STEP && !r.next ? 'end' : 'more');
    const deep = [10, 25, 50, 100].filter((d) => r.shown.length >= d).pop() || 0;
    if (deep > r.deep) { r.deep = deep; track('feed_scroll', { tab: t, items: deep }); }
    if (add.length) track('feed_impression', { tab: t, items: add.length });
  }
  async function begin(t: Tab, forget = true) {
    const no = ++r.no;
    Object.assign(r, { posts: [], next: undefined, first: true, busy: false, shown: [], deep: 0 }); setShown([]); setState('busy');
    if (forget) { const w = await whoAmI(); if (no !== r.no) return; r.me = w.me; r.hidden = w.hidden; r.company = w.company; setMe(w.me); }
    if (t !== 'jobs' && t !== 'videos' && t !== 'career') await GHJPlatform.loadDirectory().catch(() => {});
    // The newest jobs, and those that fit the person, wherever they are in the list. A slow answer does not hold the page up.
    if (t === 'foryou' || t === 'jobs') {
      const fits = [...r.me.fields, r.me.field, ...r.me.applied, ...r.me.saved, ...r.me.skills].filter(Boolean).slice(0, 30);
      const jobs = Promise.all([lists().fetchJobs({ sort: 'latest' }), fits.length ? lists().fetchJobs({ any: fits, sort: 'match' }, 50) : null]).catch(() => {});
      await Promise.race([jobs, new Promise((d) => setTimeout(d, 1500))]);
    }
    if (no === r.no) more(t, no);
  }
  const choose = (t: Tab) => { if (t === tab) { refresh(); return; } history.replaceState(history.state, '', '/discover' + (t === 'foryou' ? '' : '?tab=' + t)); setPinned(null); setTab(t); track('feed_category_selected', { tab: t }); begin(t, false); };
  const refresh = () => { track('feed_refresh', { tab }); scrollTo({ top: 0 }); begin(tab); };
  const x: Ctx = { me,
    hide(item, what) {
      r.hidden.add(item); r.shown = r.shown.filter((c) => !isHidden(c, r.hidden)); setShown(r.shown); setPinned((p) => (p && p !== 'gone' && isHidden(p, r.hidden) ? null : p)); say(what);
      if (signedIn()) call('hide_in_discover', { p_item: item }).catch(problem); else keep({ hidden: [...local().hidden, item].slice(-300) });
    },
    async follow(ref, on) {
      if (!needAccount(() => x.follow(ref, on))) return;
      try { await call('follow_company', { p_ref: ref, p_on: on }); } catch (e) { problem(e); return; }
      r.me = { ...r.me, follows: on ? [...r.me.follows, ref] : r.me.follows.filter((f) => f !== ref) }; setMe(r.me);
      if (on) { track('discovery_company_follow'); say('You see more from this company in For You.', 'success'); }
    } };
  const latest = useRef({ tab, state, refresh }); latest.current = { tab, state, refresh };

  function pin() {
    const id = new URLSearchParams(location.search).get('post');
    setPinFailed(null);
    if (!id) { setPinned(null); return; }
    call<Post | null>('get_discover_post', { p_id: id }).then((p) => setPinned(p ? postCard(p) : 'gone'), (e) => { setPinned(null); setPinFailed(e); });   // not loaded is not the same as gone
  }
  useEffect(() => {
    track('feed_view', { tab }); call<Options>('get_discover_options').then(setO, () => setO({ ...NO_OPTIONS })); pin(); begin(tab);
    // Jobs from the database arrive a moment after the built-in ones: a page that is still short takes them in.
    onJobs(() => { if (latest.current.state === 'end') more(latest.current.tab); });
    document.addEventListener('ghj:view', (e) => {
      if ((e as CustomEvent).detail !== 'discover') return;
      track('feed_view', { tab: latest.current.tab });
      const t = tabNow();
      if (t !== latest.current.tab) { setTab(t); begin(t, false); }
      pin();
      if (cameBack) { const y = lastY; requestAnimationFrame(() => scrollTo({ top: y, behavior: 'instant' as ScrollBehavior })); }
    });
    let user = signedIn();
    const who = setInterval(() => { if (signedIn() !== user && currentView === 'discover') { user = signedIn(); begin(latest.current.tab); } }, 1500);
    return () => clearInterval(who);
  }, []);
  useEffect(() => {   // the next ones are fetched before the end of the list is reached
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting && latest.current.state === 'more') more(latest.current.tab); }, { rootMargin: '900px 0px' });
    near.observe(end.current!); return () => near.disconnect();
  }, [shown.length, state]);
  useEffect(() => {   // phone: pull down at the top to refresh
    let from = 0, by = 0;
    const start = (e: TouchEvent) => { from = currentView === 'discover' && scrollY <= 0 && !document.querySelector('dialog[open]') ? e.touches[0].clientY : 0; by = 0; };
    const move = (e: TouchEvent) => { if (from) { by = e.touches[0].clientY - from; setPull(scrollY <= 0 && by > 10 ? Math.min(by, 90) : 0); } };
    const stop = () => { if (from && by >= 90 && scrollY <= 0) latest.current.refresh(); from = 0; setPull(0); };
    addEventListener('touchstart', start, { passive: true }); addEventListener('touchmove', move, { passive: true }); addEventListener('touchend', stop); addEventListener('touchcancel', stop);
    return () => { removeEventListener('touchstart', start); removeEventListener('touchmove', move); removeEventListener('touchend', stop); removeEventListener('touchcancel', stop); };
  }, []);

  const interests = () => chooseInterests(o, { categories: me.categories, fields: me.fields, jobTypes: me.jobTypes, location: me.location }, () => begin(tab));
  const list = useMemo(() => shown.filter((c) => pinned === null || pinned === 'gone' || c.key !== pinned.key), [shown, pinned]);
  const chosen = me.categories.length + me.fields.length + me.jobTypes.length > 0;
  return <div class="disc">
    {pull > 0 && <p class="disc-pull" role="status">{pull >= 90 ? 'Let go to refresh' : 'Pull down to refresh'}</p>}
    <header class="disc-title"><div><h1>Discover</h1><p>Jobs, companies, talent and useful videos, chosen for you.</p></div>
      {/* The buttons keep their place until the answer is here, so the page does not jump. */}
      <div class="disc-row" style={o === NO_OPTIONS ? { visibility: 'hidden' } : undefined}>{(o.submissions || o === NO_OPTIONS) && <button type="button" class="btn btn-gold" id="disc-share" onClick={() => shareVideo(o)}><Icon name="plus" /> Share a TikTok video</button>}
        {(o.submissions || o === NO_OPTIONS) && <button type="button" class="btn btn-ghost" onClick={() => writePost(o, r.company)}>Write a post</button>}</div></header>
    <div class="disc-tabs"><div role="tablist" aria-label="Discover">{TABS.map(([k, l]) => <button key={k} type="button" role="tab" id={'disc-tab-' + k} aria-selected={k === tab} aria-controls="disc-feed" onClick={() => choose(k)}>{l}</button>)}</div>
      <button type="button" class="icon-btn" aria-label="Refresh" title="Refresh" onClick={refresh}><Icon name="refresh" /></button>
      <button type="button" class="icon-btn" id="disc-interests" aria-label="Your interests" title="Your interests" onClick={interests}><Icon name="filter" /></button></div>
    <div class="disc-grid">
      <div id="disc-feed" class="disc-feed" role="tabpanel" aria-labelledby={'disc-tab-' + tab}>
        {tab === 'foryou' && !chosen && state !== 'busy' && <div class="disc-tip"><p><strong>Make this page yours.</strong> Choose the job fields and topics you care about.</p><button type="button" class="btn btn-ghost btn-sm" onClick={interests}>Choose interests</button></div>}
        {pinFailed ? <Problem error={pinFailed} title="The post you opened could not be loaded" retry={pin} /> : null}
        {pinned === 'gone' && <div class="blank"><h3>This post is no longer available</h3><p>It may have been taken down. Here is what is new.</p></div>}
        {pinned && pinned !== 'gone' && <View c={pinned} x={x} n={1} />}
        <div role="feed" aria-busy={state === 'busy'} aria-label={TABS.find(([k]) => k === tab)![1]}>{list.map((c, i) => <View key={c.key} c={c} x={x} n={i + 1} />)}</div>
        {state === 'busy' && <div role="status" aria-label="Loading">{shown.length ? <Bones /> : <><Bones /><Bones /><Bones /></>}</div>}
        {state === 'error' && <div class="disc-tip" role="alert"><p>{shown.length ? 'Some posts and videos could not be loaded.' : 'This could not be loaded.'} Check your connection.</p><button type="button" class="btn btn-ghost btn-sm" onClick={() => more(tab)}>Try again</button></div>}
        {state === 'more' && <button type="button" class="btn btn-ghost btn-full" onClick={() => more(tab)}>Show more</button>}
        {state === 'end' && (shown.length ? <p class="disc-end">You have seen everything here for now.</p> : <div class="blank"><Art name={tab === 'videos' ? 'discover' : tab === 'talent' ? 'notalent' : tab === 'companies' ? 'nocompany' : 'nojobs'} /><h3>{tab === 'videos' ? 'No videos yet' : tab === 'talent' ? 'No talent profiles yet' : 'Nothing here yet'}</h3>
          <p>{tab === 'videos' ? 'Be the first to share a useful TikTok video.' : tab === 'talent' ? 'Approved profiles appear here.' : 'New things are added all the time.'}</p>
          {tab === 'videos' && o.submissions && <button type="button" class="btn btn-gold btn-sm" onClick={() => shareVideo(o)}>Share a TikTok video</button>}
          {tab === 'talent' && <a class="btn btn-gold btn-sm" href="/post-my-profile" data-go="talent-post">Post your profile</a>}</div>)}
        <div ref={end} />
      </div>
      <aside class="disc-side"><Reward o={o} />{o.top && <p class="disc-small"><strong>Top Discoverer this month:</strong> {o.top.name}, {plural(o.top.videos, 'approved video')}</p>}
        <p class="disc-small">Videos play from TikTok, in TikTok's own player. GamHub Jobs does not copy or store them.</p></aside>
    </div></div>;
}

export function start() {
  addEventListener('scroll', () => { if (currentView === 'discover' && !cameBack) lastY = scrollY; }, { passive: true });
  addEventListener('popstate', () => { cameBack = true; setTimeout(() => { cameBack = false; }, 700); }, true);
  const root = document.getElementById('discover-root')!;
  root.textContent = '';
  render(<Guard><Feed /></Guard>, root);
}
