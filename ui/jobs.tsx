// Job search: filters with live counts, sorting, and an address that can be shared.
// The results themselves are the site's own job cards (createJobCard in script.js).
import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type Job, byDeadline, onJobs, place, plural, tally } from './bridge';
import { Icon } from './parts';
import { toQuery } from './search-link';

type Sort = 'featured' | 'latest' | 'closing' | 'title';
interface Search { q: string; cat: string[]; type: string[]; loc: string[]; week: boolean; sort: Sort }
type Facet = 'cat' | 'type' | 'loc';

const EMPTY: Search = { q: '', cat: [], type: [], loc: [], week: false, sort: 'featured' };
const PAGE = 12;
const FACETS: { key: Facet; title: string; of: (j: Job) => string }[] = [
  { key: 'cat', title: 'Field', of: (j) => j.category },
  { key: 'type', title: 'Job type', of: (j) => j.type },
  { key: 'loc', title: 'Location', of: place },
];
const field = (id: string) => document.getElementById(id) as HTMLInputElement | HTMLSelectElement;

function fromAddress(): Search {
  const p = new URLSearchParams(location.search);
  const sort = p.get('sort');
  return { q: p.get('q') || '', cat: p.getAll('cat'), type: p.getAll('type'), loc: p.getAll('loc'), week: p.get('week') === '1',
    sort: sort === 'latest' || sort === 'closing' || sort === 'title' ? sort : 'featured' };
}

function toAddress(s: Search) {
  if (location.pathname.replace(/\/$/, '') !== '/job-search') return;
  const p = new URLSearchParams(toQuery({ q: s.q, week: s.week ? '1' : '', sort: s.sort === 'featured' ? '' : s.sort }));
  for (const { key } of FACETS) for (const v of s[key]) p.append(key, v);
  const query = p.toString();
  const next = '/job-search' + (query ? '?' + query : '');
  if (next !== location.pathname + location.search) history.replaceState(history.state, '', next);
}

/** `skip` leaves one filter group out, so its own counts show what choosing another value would give. */
function match(jobs: Job[], s: Search, skip?: Facet) {
  const words = s.q.toLowerCase().split(/\s+/).filter(Boolean);
  return jobs.filter((j) => {
    const text = `${j.title} ${j.company} ${j.category} ${j.location} ${j.description}`.toLowerCase();
    if (!words.every((w) => text.includes(w))) return false;
    if (s.week) { const d = ghjDeadlineInfo(j); if (!d || d.days > 7) return false; }
    return FACETS.every((f) => f.key === skip || !s[f.key].length || s[f.key].includes(f.of(j)));
  });
}

function Filters({ jobs, s, set }: { jobs: Job[]; s: Search; set: (p: Partial<Search>) => void }) {
  const toggle = (key: Facet, v: string) => set({ [key]: s[key].includes(v) ? s[key].filter((x) => x !== v) : [...s[key], v] });
  return <>
    {FACETS.map((f) => {
      const rows = tally(match(jobs, s, f.key), f.of);
      for (const v of s[f.key]) if (!rows.some(([r]) => r === v)) rows.push([v, 0]);
      return rows.length > 0 && <fieldset key={f.key}><legend>{f.title}</legend>
        {rows.map(([v, n]) => <label key={v} class="pick"><input type="checkbox" checked={s[f.key].includes(v)} onChange={() => toggle(f.key, v)} /><span>{v}</span><b>{n}</b></label>)}
      </fieldset>;
    })}
    <fieldset><legend>Deadline</legend>
      <label class="pick"><input type="checkbox" checked={s.week} onChange={() => set({ week: !s.week })} /><span>Closing within 7 days</span></label>
    </fieldset>
  </>;
}

function Card({ job, i }: { job: Job; i: number }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current!.replaceChildren(createJobCard(job, i)); }, [job, i]);
  return <div class="card-slot" ref={box} />;
}

function Explorer() {
  const [s, setAll] = useState<Search>(fromAddress);
  const [jobs, setJobs] = useState<Job[]>(() => ghjOpenJobs());
  const [shown, setShown] = useState(PAGE);
  const sheet = useRef<HTMLDialogElement>(null);
  const set = (p: Partial<Search>) => { setAll((old) => ({ ...old, ...p })); setShown(PAGE); };

  useEffect(() => {
    // The search box above, and the career pages, use the site's original fields and function.
    window.filterJobs = () => {
      const cat = field('js-cat').value, type = field('js-type').value;
      setJobs(ghjOpenJobs());
      set({ q: field('js-keyword').value.trim(), cat: cat ? [cat] : [], type: type ? [type] : [] });
    };
    field('js-keyword').oninput = () => set({ q: field('js-keyword').value.trim() });
    window.initJobSearchView = () => { setJobs(ghjOpenJobs()); setAll(fromAddress()); setShown(PAGE); };
    onJobs(() => setJobs(ghjOpenJobs()));
    setJobs(ghjOpenJobs()); // Jobs can arrive between the first drawing and this moment.
  }, []);

  // Before the screen is painted, so the address always matches the list the visitor sees.
  useLayoutEffect(() => {
    toAddress(s);
    if (field('js-keyword').value.trim() !== s.q) field('js-keyword').value = s.q;
    // One value goes back into the original fields; they cannot show several.
    for (const [id, v] of [['js-cat', s.cat], ['js-type', s.type]] as const) {
      const el = field(id) as HTMLSelectElement, one = v.length === 1 ? v[0] : '';
      if (one && ![...el.options].some((o) => o.value === one)) el.add(new Option(one, one));
      el.value = one;
    }
  }, [s]);

  const found = useMemo(() => {
    const list = match(jobs, s);
    // Jobs posted on the website arrive after the built-in ones, so the date decides, not the position.
    if (s.sort === 'latest' || s.sort === 'featured') list.sort((a, b) => (b.postedDate || '').localeCompare(a.postedDate || ''));
    if (s.sort === 'featured') list.sort((a, b) => ghjPlanRank(b) - ghjPlanRank(a)); // paid listings first, newest first within each plan
    if (s.sort === 'closing') list.sort(byDeadline);
    if (s.sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [jobs, s]);

  const active = s.cat.length + s.type.length + s.loc.length + (s.week ? 1 : 0);
  useEffect(() => {
    if (!s.q && !active) return;
    const t = setTimeout(() => trackJobSearchUsed(s.q, s.cat.join(', '), s.type.join(', '), found.length, s.loc.join(', ')), 800);
    return () => clearTimeout(t);
  }, [s, found.length]);

  const clear = () => set({ ...EMPTY, sort: s.sort });
  const chips: [string, () => void][] = [
    ...FACETS.flatMap((f) => s[f.key].map((v): [string, () => void] => [v, () => set({ [f.key]: s[f.key].filter((x) => x !== v) })])),
    ...(s.week ? [['Closing within 7 days', () => set({ week: false })] as [string, () => void]] : []),
  ];

  return <div class="explorer">
    <aside class="explorer-side" aria-label="Filters"><Filters jobs={jobs} s={s} set={set} /></aside>
    <div class="explorer-main">
      <div class="explorer-bar">
        <p role="status"><strong>{plural(found.length, 'job')}</strong>{found.length < jobs.length ? ` of ${jobs.length}` : ''}</p>
        <button type="button" class="btn btn-ghost btn-sm explorer-open" onClick={() => sheet.current!.showModal()}><Icon name="filter" /> Filters{active ? ` (${active})` : ''}</button>
        <label class="explorer-sort"><span>Sort by</span>
          <select aria-label="Sort by" value={s.sort} onChange={(e) => set({ sort: e.currentTarget.value as Sort })}>
            <option value="featured">Featured first</option><option value="latest">Latest added</option><option value="closing">Closing soonest</option><option value="title">Job title</option>
          </select></label>
      </div>
      {chips.length > 0 && <div class="chips">
        {chips.map(([name, off]) => <button key={name} type="button" class="chip" onClick={off} aria-label={`Remove filter: ${name}`}>{name}<Icon name="x" /></button>)}
        <button type="button" class="chip chip-clear" onClick={clear}>Clear all</button>
      </div>}
      {found.length > 0
        ? <div class="card-list">{found.slice(0, shown).map((j, i) => <Card key={j.id} job={j} i={i} />)}</div>
        : <div class="blank"><h3>No open jobs match this search</h3><p>Try a shorter word, or remove a filter.</p><button type="button" class="btn btn-gold btn-sm" onClick={clear}>Clear the search</button></div>}
      {found.length > shown && <button type="button" class="btn btn-ghost btn-full" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, found.length - shown)} more</button>}
    </div>
    <dialog class="sheet" ref={sheet} aria-label="Filters" onClick={(e) => { if (e.target === sheet.current) sheet.current!.close(); }}>
      <div class="sheet-in">
        <header><h2>Filters</h2><button type="button" class="icon-btn" aria-label="Close filters" onClick={() => sheet.current!.close()}><Icon name="x" /></button></header>
        <div class="sheet-body"><Filters jobs={jobs} s={s} set={set} /></div>
        <footer><button type="button" class="btn btn-ghost" onClick={clear}>Clear</button><button type="button" class="btn btn-gold" onClick={() => sheet.current!.close()}>Show {plural(found.length, 'job')}</button></footer>
      </div>
    </dialog>
  </div>;
}

export function start() {
  const grid = document.getElementById('js-job-grid')!;
  document.getElementById('js-empty')!.style.display = 'none';
  grid.style.display = '';
  grid.textContent = '';
  document.getElementById('view-job-search')!.classList.add('has-explorer');
  window.renderJobs = () => {};
  render(<Explorer />, grid);
}
