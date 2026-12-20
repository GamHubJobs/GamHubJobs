import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { query } from '../api.js';
import { SaveStatus, device, useSaved } from '../saved.jsx';
import { draft } from '../services/documents.service.js';
import * as jobs from '../services/jobs.service.js';
import { CAREERS, GROUPS, GUIDES, LOCAL, NEW_QUIZ, QUESTIONS, QUIZ_CAREERS, QUIZ_MAP, STAGES, analyse, cleanProgress, hasProgress, jobsFor, quizResults, roadmapPercent, stagePercent } from '../site/career.js';
import { cvHasContent } from '../site/cv.js';
import { Action, Empty, Loading, Page, Problem, useAuth, useLoad } from '../ui.jsx';
import { useCv } from './cv.jsx';
import { GRID, STATS, WIDE_GRID } from '../layout.js';

// The same two places the website uses, so progress carries over on the same device.
const PROGRESS = 'ghj_progress_v1:guest';
const QUIZ = 'gamhubjobs_career_guide_v1';
const store = {
  read() { const p = cleanProgress({ ...device.read(PROGRESS)?.career, quiz: device.read(QUIZ) }); return hasProgress(p) ? p : null; },
  write({ quiz, ...career }) { return device.write(PROGRESS, { ...device.read(PROGRESS), v: 1, updatedAt: Date.now(), career }) && device.write(QUIZ, quiz); },
  remove() { const all = device.read(PROGRESS); if (all) device.write(PROGRESS, { ...all, career: undefined }); device.remove(QUIZ); },
};

const TABS = [['explore', 'Explore'], ['roadmap', 'Roadmaps'], ['gap', 'Skills gap'], ['grow', 'Grow'], ['local', 'Gambia & Africa'], ['quiz', 'Match quiz']];
const at = (tab, career, extra) => `/career-guide${query({ tab: tab === 'explore' ? null : tab, career, ...extra })}`;
const toggle = (list, item, on) => [...list.filter((x) => x !== item), ...(on ? [item] : [])];
const List = ({ items }) => <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;
const Links = ({ items }) => <ul>{items.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.name}</a></li>)}</ul>;
const More = ({ title, open, children }) => <details open={open} className="card"><summary>{title}</summary>{children}</details>;
const Bar = ({ value, label }) => <progress className="bar" max={100} value={value} aria-label={label}>{value}%</progress>;
const Check = ({ on, set, children }) => <label className="check"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span>{children}</span></label>;
const Stats = ({ items }) => <div className={STATS}>{items.map(([n, t]) => <div key={t} className="card stat"><strong>{n}</strong><span className="muted">{t}</span></div>)}</div>;
const Pick = ({ label, options, value, set }) => <div className="choices" role="group" aria-label={label}>
  {options.map(([v, text]) => <button key={v} type="button" className={`choice${value === v ? ' on' : ''}`} aria-pressed={value === v} onClick={() => set(v)}>{text}</button>)}
</div>;

/** /career-guide, and /career-guidance which opens the quiz (the address people share). */
export function CareerGuide() {
  const doc = useSaved({ source: draft('career'), store, clean: cleanProgress });
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const index = useLoad(jobs.index);
  const asked = params.get('tab') ?? (pathname.startsWith('/career-guidance') ? 'quiz' : 'explore');
  const tab = TABS.some(([k]) => k === asked) ? asked : 'explore';
  const career = Object.hasOwn(CAREERS, params.get('career')) ? params.get('career') : null;
  const profile = tab === 'explore' && career;
  useEffect(() => { window.scrollTo(0, 0); }, [tab, profile]);
  const p = doc.data;
  const page = {
    p, set: doc.set, jobs: index.data?.items ?? null, id: career ?? (p?.target || 'it'),
    choose: (id) => setParams({ tab, career: id }, { replace: true }),
    setGoal: (id) => doc.set((old) => ({ target: old.target === id ? '' : id })),
  };
  return (
    <Page title="Career guide" intro="Explore careers, follow a roadmap, close your skills gaps and grow professionally." actions={<Link className="btn ghost" to="/jobs">Browse jobs</Link>}>
      <nav className="tabs steps-nav" aria-label="Career guide sections">
        {TABS.map(([k, text]) => <Link key={k} className={`tab${tab === k ? ' on' : ''}`} aria-current={tab === k ? 'page' : undefined} to={at(k)}>{text}</Link>)}
      </nav>
      {doc.loadError ? <Problem error={doc.loadError} retry={doc.reload} /> : !p ? <Loading /> : <>
        <SaveStatus doc={doc} what="career guide progress" />
        {p.target && tab !== 'quiz' && <Goal id={p.target} p={p} />}
        {tab === 'explore' && (profile ? <Profile key={profile} {...page} /> : <Explore {...page} />)}
        {tab === 'roadmap' && <Roadmap key={page.id} {...page} stage={params.get('stage')} />}
        {tab === 'gap' && <Gap {...page} />}
        {tab === 'grow' && <Grow {...page} />}
        {tab === 'local' && <Local {...page} failed={index.error} />}
        {tab === 'quiz' && <Quiz {...page} />}
      </>}
    </Page>
  );
}

function Goal({ id, p }) {
  const done = roadmapPercent(id, p);
  return (
    <section className="card row between" aria-label="My career goal">
      <div><span className="muted small">My career goal</span><br /><strong><span aria-hidden="true">{CAREERS[id].icon} </span>{CAREERS[id].name}</strong></div>
      <div><Bar value={done} label="Roadmap completed" /> <span className="small">{done}% of roadmap</span></div>
      <div className="row"><Link to={at('roadmap', id)}>Roadmap</Link><Link to={at('gap', id)}>Skills gap</Link></div>
    </section>
  );
}
const GoalButton = ({ id, p, setGoal }) => (
  <button type="button" className={`btn ${p.target === id ? 'ghost' : 'gold'}`} aria-pressed={p.target === id} onClick={() => setGoal(id)}>{p.target === id ? '✓ My career goal' : 'Set as my career goal'}</button>
);
const CareerSelect = ({ label, id, choose }) => (
  <label className="field">{label}<select value={id} onChange={(e) => choose(e.target.value)}>{Object.entries(CAREERS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></label>
);

/* ── Explore ── */
function Explore({ p, jobs }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const word = q.trim().toLowerCase();
  const shown = Object.entries(CAREERS).filter(([id, c]) => (!group || GROUPS[group].ids.includes(id))
    && [c.name, c.role, c.overview, c.industry, ...c.entryRoles, ...c.tools, ...c.technical.map((t) => t.name), ...c.certifications, ...c.progression].join(' ').toLowerCase().includes(word));
  return <>
    <section className="stack">
      <h2>Explore careers</h2>
      <p>Browse {Object.keys(CAREERS).length} career paths: what the work involves, the skills and qualifications needed, and how to get started. Not sure where to begin? <Link to={at('quiz')}>Take the career match quiz</Link>.</p>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, such as Excel, nursing, design" aria-label="Search careers" />
      <Pick label="Filter by area" value={group} set={setGroup} options={[['', 'All'], ...Object.entries(GROUPS).map(([k, g]) => [k, g.name])]} />
    </section>
    {shown.length ? <div className={GRID}>{shown.map(([id, c]) => {
      const n = jobs ? jobsFor(id, jobs).length : 0;
      return (
        <article key={id} className="card">
          <p className="row between"><span className="icon" aria-hidden="true">{c.icon}</span>{p.target === id && <span className="chip">My goal</span>}</p>
          <h3><Link to={at('explore', id)}>{c.name}</Link></h3>
          <p>{c.role}</p>
          <p className="muted small">{c.entryRoles.slice(0, 2).join(' · ')}</p>
          {jobs && <p className="small">{n ? `${n} open ${n === 1 ? 'role' : 'roles'} on GamHub Jobs` : 'No matching listings right now'}</p>}
        </article>
      );
    })}</div> : <Empty title="No careers match">Try a broader word, or choose All.</Empty>}
  </>;
}

function Profile({ id, p, set, jobs, setGoal }) {
  const c = CAREERS[id];
  const open = jobs ? jobsFor(id, jobs) : [];
  return <>
    <Link to={at('explore')}>← All careers</Link>
    <section className="stack">
      <div className="row"><span className="icon" aria-hidden="true">{c.icon}</span><div><h2>{c.name}</h2><span className="muted">{c.role}</span></div></div>
      <p>{c.overview}</p>
      <div className="row"><GoalButton {...{ id, p, setGoal }} /><Link className="btn ghost" to={at('roadmap', id)}>View roadmap</Link><Link className="btn ghost" to={at('gap', id)}>Check my skills gap</Link></div>
    </section>
    <section><h3>Typical career progression</h3>
      <ol className="path">{c.progression.map((x, i) => <li key={x}><strong>{i + 1}. {x}</strong><br /><span className="muted small">{STAGES[i].name}</span></li>)}</ol>
    </section>
    {jobs && <section className="card"><h3>Prepare for a real vacancy</h3>
      {open.length ? <>
        <p className="muted">Interview practice is built into each job, with questions taken from that job’s own requirements.</p>
        <ul className="list">{open.map((j) => (
          <li key={j.slug} className="row between">
            <span><Link to={`/job/${j.slug}`}>{j.title}</Link> <span className="muted small">{j.companyName}</span></span>
            <Link to={`/job/${j.slug}?practice=interview`} aria-label={`Practise the interview for ${j.title}`}>Practise interview</Link>
          </li>
        ))}</ul>
      </> : <p className="muted">There are no open roles for this path on GamHub Jobs right now. When one is listed, you can practise an interview for it from its job page.</p>}
    </section>}
    <More title="Main responsibilities" open><List items={c.responsibilities} /></More>
    <More title="Education and qualifications" open><List items={c.qualifications} /></More>
    <div className={WIDE_GRID}>
      <section className="card"><h3>Essential technical skills</h3><List items={c.technical.map((t) => t.name)} /></section>
      <section className="card"><h3>Relevant soft skills</h3><List items={c.soft.map((t) => t.name)} /></section>
    </div>
    <More title="Recommended certifications"><List items={c.certifications} /><p className="muted small">Options, not requirements. Check what employers in your target role ask for.</p></More>
    <More title="Typical entry-level positions"><List items={c.entryRoles} /></More>
    <More title="Tools and software"><List items={c.tools} /></More>
    <More title="Practical ways to gain experience"><List items={c.gainExperience} /></More>
    <More title="In The Gambia and Africa"><List items={c.local} /><p className="muted small">General guidance, not official statistics.</p></More>
    <More title="Learning resources"><Links items={c.resources} /><p className="muted small">These sites open in a new tab. Many offer free courses or financial aid.</p></More>
  </>;
}

/* ── Roadmaps ── */
function Roadmap({ id, p, set, choose, setGoal, stage }) {
  const c = CAREERS[id];
  const list = useRef(null);
  const checks = p.checks[id] ?? [];
  const done = STAGES.map((_, i) => stagePercent(id, i, p));
  const unfinished = done.findIndex((n) => n < 100);
  const current = unfinished === -1 ? STAGES.length - 1 : unfinished;
  const wanted = /^[0-5]$/.test(stage ?? '') ? Number(stage) : null;
  const [first] = useState(wanted ?? current); // stays open while its boxes are ticked
  const show = (i) => {
    const el = list.current.children[i];
    el.open = true; el.scrollIntoView({ block: 'start' });
    el.querySelector('summary').focus({ preventScroll: true });
  };
  useEffect(() => { if (wanted !== null) show(wanted); }, [wanted]);
  const box = (key, text) => (
    <Check key={key} on={checks.includes(key)} set={(on) => set((old) => ({ checks: { ...old.checks, [id]: toggle(old.checks[id] ?? [], key, on) } }))}>{text}</Check>
  );
  return <>
    <section className="stack">
      <h2>Career roadmap</h2>
      <p>Six stages from beginner to leadership. Tick projects and signs of readiness as you achieve them.</p>
      <div className="row end"><CareerSelect label="Career path" id={id} choose={choose} /><GoalButton {...{ id, p, setGoal }} /></div>
    </section>
    <ol className="path">{STAGES.map((s, i) => (
      <li key={s.key} className={i === current ? 'now' : ''}>
        <button type="button" className="link" aria-current={i === current ? 'step' : undefined} onClick={() => show(i)}>{i + 1}. {s.name}</button><br />
        <span className="small">{done[i] === 100 ? '✓ Done' : `${done[i]}%`}</span>
      </li>
    ))}</ol>
    <div className="stack" ref={list}>{c.roadmap.map((r, i) => {
      const s = STAGES[i];
      return (
        <details key={s.key} className="card" open={i === first}>
          <summary><strong>{i + 1}. {s.name}</strong>, {c.progression[i]} <span className="muted small">{s.short} · {done[i]}%</span></summary>
          <div className={GRID}>{[['Skills to develop', r.skills], ['Knowledge to acquire', s.knowledge], ['Practical experience', s.experience], ['Certifications and training', r.certs]]
            .map(([t, items]) => <div key={t}><h3>{t}</h3><List items={items} /></div>)}</div>
          <h3>Suggested projects</h3>{r.projects.map((x, j) => box(`s${i}p${j}`, x))}
          <h3>You are ready to move on when</h3>{[...s.readiness, r.ready].map((x, j) => box(`s${i}r${j}`, x))}
          {i <= 2 && <><h3>Learning resources</h3><Links items={c.resources} /></>}
        </details>
      );
    })}</div>
    <p className="muted small">Roadmaps are general guidance. Real career paths vary by employer, sector and country, so use them as a planning tool, not a rule.</p>
  </>;
}

/* ── Skills gap ── */
function Gap({ id, p, set, choose, setGoal }) {
  const cv = useCv();
  const a = useMemo(() => analyse(id, p, cv.data && cvHasContent(cv.data) ? cv.data : null), [id, p, cv.data]);
  if (!cv.data && !cv.loadError) return <Loading />;
  const c = CAREERS[id];
  const missing = a.tech.filter((s) => !s.have).sort((x, y) => x.stage - y.stage);
  const priority = (s) => (s.stage <= a.stage + 1 ? 'High priority' : s.stage <= a.stage + 2 ? 'Medium priority' : 'Later');
  const mark = (key, v) => set((old) => {
    const mine = { ...old.selfSkills[id] };
    if (v) mine[key] = v; else delete mine[key];
    return { selfSkills: { ...old.selfSkills, [id]: mine } };
  });
  const source = (s) => {
    if (s.fromCv) return `Found in your CV (“${s.matched}”)`;
    if (s.self === 'have') return 'You marked this as a skill you have';
    if (s.learning) return 'Currently learning';
    return a.hasCv ? 'Not found in your CV' : 'Not marked yet';
  };
  const skill = (s, technical) => (
    <li key={s.key} className="stack skill">
      <span><span aria-hidden="true">{s.have ? '✓' : s.learning ? '…' : '○'}</span> <strong>{s.name}</strong><br />
        <span className="muted small">{source(s)}{technical && ` · expected at ${STAGES[s.stage].name}`}</span></span>
      {!s.fromCv && <Pick label={`Your level for ${s.name}`} value={s.self} set={(v) => mark(s.key, v)} options={[['have', 'Have it'], ['learning', 'Learning'], ['', 'Not yet']]} />}
    </li>
  );
  const next = Math.min(STAGES.length - 1, a.stage + 1);
  return <>
    <section className="stack">
      <h2>Skills gap analysis</h2>
      <p>See which skills you already have for a career and what is missing, and get a development plan.</p>
      <div className="row end"><CareerSelect label="Compare me with" id={id} choose={choose} /><GoalButton {...{ id, p, setGoal }} /></div>
      {cv.loadError ? <Problem error={cv.loadError} retry={cv.reload} />
        : a.hasCv ? <p className="muted">Compared with your <Link to="/cv-builder">CV Builder</Link> CV. You can correct anything below.</p>
          : <p className="notice">You have no CV here yet. <Link to="/cv-builder">Build your CV</Link> to compare it automatically, or mark the skills you have below.</p>}
    </section>
    <Stats items={[[`${a.techPct}%`, 'Technical skills matched'], [`${a.softPct}%`, 'Soft skills matched'], [missing.length, 'Technical skills to develop'], [STAGES[a.stage].name, 'Estimated stage']]} />
    <p className="muted small">The estimated stage is a simple rule: the share of technical skills matched ({a.techPct}%) and the number of roles in your CV ({a.expCount}). Intermediate needs 2 roles and 55% of skills. Senior needs 4 roles and 80%. It is a rough guide, not an assessment.</p>
    <div className={WIDE_GRID}>
      <section className="card"><h3>Technical skills</h3><ul className="list">{a.tech.map((s) => skill(s, true))}</ul></section>
      <section className="card"><h3>Soft skills</h3><ul className="list">{a.soft.map((s) => skill(s))}</ul></section>
    </div>
    <section className="card">
      <h2>Your development plan</h2>
      {missing.length ? <ol>{missing.slice(0, 6).map((s) => {
        const { projects, certs } = c.roadmap[s.stage];
        return <li key={s.key}><strong>{s.name}</strong> <span className="chip">{priority(s)}</span><p className="muted small">Practise with: {projects[0]}.{certs[0] && ` Training: ${certs[0]}.`}</p></li>;
      })}</ol> : <p>✓ You have every technical skill listed for this path. Focus on experience, certifications and the signs of readiness in your roadmap.</p>}
      <h3>Certifications and training</h3>
      <ul>{a.certs.map((x) => <li key={x.name}>{x.has && <strong>✓ On your CV: </strong>}{x.name}</li>)}</ul>
      <h3>Practical projects for your stage</h3>
      <List items={[...new Set([...c.roadmap[a.stage].projects, c.roadmap[next].projects[0]])]} />
      <div className="row">
        <Link className="btn gold" to={at('roadmap', id, { stage: String(a.stage) })}>Open my roadmap stage</Link>
        <Link className="btn ghost" to="/cv-builder">Update my CV</Link>
        <Link className="btn ghost" to={at('explore', id)}>See related jobs</Link>
      </div>
    </section>
    <p className="muted small">This comparison uses key words in your CV and your own answers. It cannot judge your actual ability, so treat it as a planning aid.</p>
  </>;
}

/* ── Grow ── */
const TOOLS = { wizard: '/cv-builder', coverletter: '/cover-letter' };
function Grow({ p, set }) {
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const checks = p.checks.grow ?? [];
  const word = q.trim().toLowerCase();
  const shown = GUIDES.filter((g) => (!tag || g.tag === tag) && [g.title, g.summary, g.tag, ...g.points].join(' ').toLowerCase().includes(word));
  return <>
    <section className="stack">
      <h2>Professional development</h2>
      <p>{GUIDES.filter((g) => p.guidesDone.includes(g.id)).length} of {GUIDES.length} guides completed.</p>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, such as networking, remote, portfolio" aria-label="Search guides" />
      <Pick label="Filter guides" value={tag} set={setTag} options={[['', 'All'], ...[...new Set(GUIDES.map((g) => g.tag))].map((t) => [t, t])]} />
    </section>
    {shown.length ? <div className="stack">{shown.map((g) => {
      const done = p.guidesDone.includes(g.id);
      const tick = (i) => (on) => set((old) => ({ checks: { ...old.checks, grow: toggle(old.checks.grow ?? [], `${g.id}:${i}`, on) } }));
      return (
        <details key={g.id} className="card">
          <summary><span aria-hidden="true">{g.icon} </span><strong>{g.title}</strong> <span className="chip">{done ? '✓ Completed' : g.tag}</span><br /><span className="muted small">{g.summary}</span></summary>
          <ol>{g.points.map((x) => <li key={x}>{x}</li>)}</ol>
          {g.checklist && <><h3>Checklist</h3>{g.checklist.map((x, i) => <Check key={x} on={checks.includes(`${g.id}:${i}`)} set={tick(i)}>{x}</Check>)}</>}
          <div className="row">
            {TOOLS[g.tool?.view] && <Link className="btn gold" to={TOOLS[g.tool.view]}>{g.tool.label}</Link>}
            <button type="button" className="btn ghost" onClick={() => set((old) => ({ guidesDone: toggle(old.guidesDone, g.id, !done) }))}>{done ? 'Mark as not completed' : 'Mark as completed'}</button>
          </div>
        </details>
      );
    })}</div> : <Empty title="No guides match">Try a different word, or choose All.</Empty>}
  </>;
}

/* ── Gambia & Africa ── */
function Local({ jobs, failed }) {
  return <>
    <section className="stack">
      <h2>Careers in The Gambia and Africa</h2>
      <h3>Live from GamHub Jobs</h3>
      {failed ? <Problem error={failed} /> : !jobs ? <Loading /> : jobs.length ? <LiveJobs jobs={jobs} /> : <Empty title="No open listings right now">Please check back soon.</Empty>}
      <p className="muted small">Counted from the open roles on GamHub Jobs. They describe this site only, not the whole job market.</p>
      <div className="row"><Link className="btn gold" to="/jobs">Browse all jobs</Link><Link className="btn ghost" to="/companies">Explore companies</Link></div>
    </section>
    <section className="stack">
      <h3>General guidance</h3>
      <p className="muted">Practical career advice, not official statistics.</p>
      <div className={WIDE_GRID}>{LOCAL.map((s) => <div key={s.title} className="card"><h3><span aria-hidden="true">{s.icon} </span>{s.title}</h3><List items={s.points} /></div>)}</div>
      <p className="muted small">This guidance may not reflect current conditions. For official labour-market information, salaries or programme requirements, ask government sources, professional bodies, employers or your institution’s careers office. Never pay a fee to be offered a job.</p>
    </section>
  </>;
}
function LiveJobs({ jobs }) {
  const byCategory = {};
  for (const j of jobs) byCategory[j.category || 'Other'] = (byCategory[j.category || 'Other'] ?? 0) + 1;
  const most = (pairs) => pairs.filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const categories = most(Object.entries(byCategory));
  const paths = most(Object.keys(CAREERS).map((id) => [id, jobsFor(id, jobs).length])).slice(0, 6);
  const interns = jobs.filter((j) => /\bintern(ship)?s?\b/i.test(j.type) || /\bintern(ship)?s?\b|attachment|graduate trainee/i.test(j.title));
  const remote = jobs.filter((j) => /remote/i.test(`${j.type} ${j.location}`));
  return <>
    <Stats items={[[jobs.length, 'Open roles listed'], [categories.length, 'Job categories'], [interns.length, 'Internship and graduate roles'], [remote.length, 'Remote roles']]} />
    <div className={WIDE_GRID}>
      <section className="card"><h3>Open roles by category</h3>
        <ul className="list">{categories.map(([k, n]) => <li key={k} className="row between"><Link to={`/jobs${query({ category: k })}`}>{k}</Link><span>{n}</span></li>)}</ul></section>
      <section className="card"><h3>Career paths with open roles</h3>
        {paths.length ? <ul className="list">{paths.map(([id, n]) => <li key={id} className="row between"><Link to={at('explore', id)}>{CAREERS[id].name}</Link><span>{n}</span></li>)}</ul> : <p className="muted">No matches right now.</p>}</section>
    </div>
  </>;
}

/* ── Match quiz ── */
function Quiz({ p, set, jobs }) {
  const { quiz } = p;
  const [playing, setPlaying] = useState(false);
  const change = (next) => set((old) => ({ quiz: { ...old.quiz, ...next } }));
  const answered = Object.keys(quiz.answers).length;
  if (quiz.completed) return <Results quiz={quiz} jobs={jobs} retake={() => { if (window.confirm('Clear your answers and start again?')) { change(NEW_QUIZ); setPlaying(false); } }} />;
  if (playing) return <Question quiz={quiz} change={change} leave={() => setPlaying(false)} />;
  return (
    <section className="card stack">
      <h2>Find the career that fits you</h2>
      <p>Answer {QUESTIONS.length} quick questions about your interests, skills, personality and goals. Fixed rules match you with {Object.keys(QUIZ_CAREERS).length} careers, so the same answers always give the same result. It takes about 5 minutes.</p>
      {answered > 0 && <p className="notice">You have answered {answered} of {QUESTIONS.length} questions.</p>}
      <div className="row">
        <button type="button" className="btn gold" onClick={() => setPlaying(true)}>{answered ? 'Resume' : 'Start the quiz'}</button>
        {answered > 0 && <button type="button" className="btn ghost" onClick={() => { change(NEW_QUIZ); setPlaying(true); }}>Start over</button>}
      </div>
    </section>
  );
}

function Question({ quiz, change, leave }) {
  const q = QUESTIONS[quiz.index];
  const picked = quiz.answers[q.id];
  const heading = useRef(null);
  const choose = (id) => change({ answers: { ...quiz.answers, [q.id]: id } });
  const last = quiz.index === QUESTIONS.length - 1;
  const next = () => {
    if (!picked) return;
    const skipped = QUESTIONS.findIndex((x) => !quiz.answers[x.id]);
    if (!last) change({ index: quiz.index + 1 });
    else change(skipped === -1 ? { completed: true } : { index: skipped });
  };
  useEffect(() => { heading.current.focus({ preventScroll: true }); }, [quiz.index]);
  useEffect(() => {
    const key = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const option = /^[1-9]$/.test(e.key) && q.options[e.key - 1];
      if (option) choose(option.id);
      // On a button or link, Enter already does what that control says.
      else if (e.key === 'Enter' && !e.target.closest('button, a')) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  return (
    <section className="card stack">
      <Bar value={Math.round((quiz.index / QUESTIONS.length) * 100)} label="Quiz progress" />
      <p className="muted small" role="status">Question {quiz.index + 1} of {QUESTIONS.length}, {q.section}</p>
      <h2 id="quiz-question" ref={heading} tabIndex={-1}>{q.text}</h2>
      <div className="stack" role="radiogroup" aria-labelledby="quiz-question">{q.options.map((o) => (
        <label key={o.id} className={`choice${picked === o.id ? ' on' : ''}`}><input type="radio" name={q.id} checked={picked === o.id} onChange={() => choose(o.id)} />{o.label}</label>
      ))}</div>
      <div className="row between">
        <button type="button" className="btn ghost" disabled={!quiz.index} onClick={() => change({ index: quiz.index - 1 })}>Previous</button>
        <button type="button" className="btn gold" disabled={!picked} onClick={next}>{last ? 'See my results' : 'Next'}</button>
      </div>
      <p className="muted small">You can press 1 to {q.options.length} to answer and Enter to continue. <button type="button" className="link" onClick={leave}>Save and exit</button></p>
    </section>
  );
}

function Results({ quiz, jobs, retake }) {
  const { user } = useAuth();
  const [note, setNote] = useState('');
  const [top, ...rest] = quizResults(quiz.answers);
  const c = QUIZ_CAREERS[top.careerId];
  const related = (jobs ?? []).filter((j) => j.category === c.categoryMatch || j.title.toLowerCase().includes(c.searchKeyword.toLowerCase())).slice(0, 3);
  const share = async () => {
    const text = `🎯 I just found out my top career match on GamHub Jobs is ${c.name} (${top.matchPct}% Match)!\nDiscover your ideal career by taking the free Career Guidance assessment:\n${window.location.origin}/career-guidance`;
    if (navigator.share) { await navigator.share({ text }).catch(() => {}); return; }
    await navigator.clipboard.writeText(text);
    setNote('Copied. Paste it anywhere to share.');
  };
  return <>
    <section className="card stack">
      <p className="muted">Your top match</p>
      <div className="row between"><h2><span aria-hidden="true">{c.icon} </span>{c.name}</h2><strong className="price">{top.matchPct}% match</strong></div>
      <p>{c.description}</p>
      <p className="muted">Your answers leaned towards the traits this career uses, especially {c.strengths.slice(0, 2).join(' and ').toLowerCase()}.</p>
      <div className="row">
        <Link className="btn gold" to={at('explore', QUIZ_MAP[top.careerId])}>Explore this career path</Link>
        <Action run={share}>Share my result</Action>
        <button type="button" className="btn ghost" onClick={retake}>Retake the quiz</button>
      </div>
      <p className="muted small" role="status">{note}</p>
    </section>
    <div className={GRID}>{[['Strengths it uses', c.strengths], ['Skills to learn', c.skillsToLearn], ['Industries', c.industries], ['Certifications', c.certifications]]
      .map(([t, items]) => <section key={t} className="card"><h3>{t}</h3><List items={items} /></section>)}</div>
    <section><h3>Other good matches</h3>
      <ul className="list">{rest.slice(0, 3).map((r) => <li key={r.careerId} className="row between"><Link to={at('explore', QUIZ_MAP[r.careerId])}>{QUIZ_CAREERS[r.careerId].name}</Link><span>{r.matchPct}%</span></li>)}</ul>
    </section>
    {related.length > 0 && <section><h3>Open jobs to look at</h3>
      <ul className="list">{related.map((j) => <li key={j.slug}><Link to={`/job/${j.slug}`}>{j.title}</Link> <span className="muted small">{j.companyName}</span></li>)}</ul>
    </section>}
    <p className="muted small">This quiz is a starting point for ideas, not a professional assessment.{user ? ' Only you can see your answers.' : ' Your answers stay on this device.'}</p>
  </>;
}
