import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { date } from '../api.js';
import { cleanSession, moveToAccount, onAccount, onDevice } from '../practice-store.js';
import { SaveStatus, useSaved } from '../saved.jsx';
import * as companies from '../services/companies.service.js';
import { IAM_METHODS, IAM_METHOD_NAME, IP_CRITERIA, IP_CRITERION_GUIDE, IP_GUIDES, IP_LEVELS, IP_TYPE_LABEL, iamBuilderSteps, iamCtx, iamOptions, iamSamples,
  ipBand, ipCoverage, ipEvaluate, ipFinaliseSession, ipFmtTime, ipSelectQuestions, ipShort, ipSnapshot, ipTimerStage, ipWordCount, jobPlan } from '../site/interview.js';
import { Action, Empty, Loading, Page, Problem, useAuth, useLoad } from '../ui.jsx';
import { GRID, WIDE_GRID } from '../layout.js';

const MAX = 5000; // characters in one answer
const BRACKET = /\[[^\]\n]{2,160}\]/g;
const List = ({ items }) => <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>;
const Bar = ({ value, label }) => <progress className="bar" max={100} value={value} aria-label={label}>{value}%</progress>;
const Score = ({ value }) => <span className={`score ${ipBand(value).cls}`}>{value}%</span>;
const Ring = ({ value }) => <div className={`ring score ${ipBand(value).cls}`} style={{ '--score': value }} role="img" aria-label={`Score ${value} out of 100, ${ipBand(value).name}`}><span>{value}</span></div>;
const Pick = ({ label, options, value, set }) => <div><p className="small" aria-hidden="true">{label}</p><div className="choices" role="group" aria-label={label}>
  {options.map(([v, text]) => <button key={String(v)} type="button" className={`choice${value === v ? ' on' : ''}`} aria-pressed={value === v} onClick={() => set(v)}>{text}</button>)}</div></div>;
const Marked = ({ text }) => <p>{text.split(/(\[[^\]\n]{2,160}\])/).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}</p>;
const Guide = ({ guide, prefix = '' }) => (
  <details><summary><span aria-hidden="true">{guide.icon} </span>{prefix}{guide.title}</summary>
    <p className="muted small">{guide.summary}</p><ol>{guide.points.map((p) => <li key={p}>{p}</li>)}</ol>
    {guide.example && <p className="notice"><strong>Example: </strong>{guide.example}</p>}
  </details>
);
const guideFor = (criterion) => IP_GUIDES.find((g) => g.id === IP_CRITERION_GUIDE[criterion]);
const Coverage = ({ items, kind }) => (
  <ul className="checks">{items.map((c) => (
    <li key={c.text} className={c.covered ? 'yes' : ''}><span role="img" aria-label={c.covered ? 'Shown' : 'Not shown yet'}>{c.covered ? '✓' : '○'}</span>
      <span>{ipShort(c.text, 140)}{kind && <span className="muted small"> {IP_TYPE_LABEL[c.type] ?? 'Requirement'}{c.optional && ', an advantage'}</span>}</span></li>
  ))}</ul>
);

/** /job/:slug?practice=interview. Questions come from this job and its employer's page. */
export function Practice({ job }) {
  const { user } = useAuth();
  const company = useLoad(job.companySlug ? companies.bySlug : null, job.companySlug);
  if (user === undefined || (job.companySlug && !company.data && !company.error)) return <Loading />;
  return <ForJob key={`${job.slug} ${user?.id}`} job={job} employer={company.data?.company ?? null} user={user} />;
}

function ForJob({ job, employer, user }) {
  const plan = useMemo(() => jobPlan(job, employer), [job, employer]);
  const place = useMemo(() => (user ? onAccount(job) : onDevice(job)), [user, job]);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [screen, setScreen] = useState({ name: 'overview' });
  const [notice, setNotice] = useState('');
  const load = async () => { setError(null); try { setItems(await place.list()); } catch (e) { setError(e); } };
  useEffect(() => { load(); }, [place]); // eslint-disable-line
  const go = (name, rest) => { setScreen({ name, ...rest }); window.scrollTo(0, 0); };
  const finishData = (data) => {
    const s = ipFinaliseSession(data, plan);
    return { ...data, summary: { avg: s.avg, criteria: s.criteria, count: s.count, reqTotal: s.reqTotal, reqCovered: s.reqCovered } };
  };
  /** Ends what is in progress. Answers already submitted are kept in the history. */
  const end = async (item) => {
    const data = cleanSession(item.data);
    if (Object.keys(data.answers).length) await place.finish(item, finishData(data)); else await place.remove(item);
  };
  const start = async (questions, timeLimit) => {
    const active = items.find((s) => s.status === 'active');
    if (active) await end(active);
    const item = await place.create({ ...cleanSession({ level: plan.level, timed: timeLimit > 0, timeLimit }), questions: questions.map(ipSnapshot) });
    setNotice(''); go('session', { item });
  };
  const title = `Practice interview: ${job.title}`;
  const back = <Link className="btn ghost" to={`/job/${job.slug}`}>Back to job</Link>;
  const overview = async (message = '') => { setNotice(message); await load(); go('overview'); };
  return (
    <Page title={title} intro={plan.company || 'Employer not named in the listing'} actions={back}>
      {screen.name === 'session' ? <Session key={screen.item.id} {...{ plan, place, finishData }} item={screen.item} exit={() => overview()}
        done={async (item) => { if (!item) return overview('Session ended. You submitted no answers, so there is no score.'); await load(); return go('summary', { item }); }} />
        : error ? <Problem error={error} retry={load} /> : !items ? <Loading />
          : screen.name === 'summary' ? <Summary {...{ plan, items, start }} item={screen.item} review={() => go('review', { item: screen.item })} back={() => go('overview')} />
            : screen.name === 'review' ? <Review {...{ start }} item={screen.item} back={() => go('overview')} />
              : <>{notice && <p className="notice" role="status">{notice}</p>}<Overview {...{ job, plan, items, user, start, end, go, place, reload: load }} /></>}
    </Page>
  );
}

/* ── Overview ── */
function Overview({ job, plan, items, user, start, end, go, place, reload }) {
  const [length, setLength] = useState('quick');
  const [minutes, setMinutes] = useState(0);
  const [waiting, setWaiting] = useState(0);
  useEffect(() => { if (user) onDevice(job).list().then((s) => setWaiting(s.length)); }, [user, job, items]);
  const active = items.find((s) => s.status === 'active');
  const done = items.filter((s) => s.status === 'completed');
  const quick = ipSelectQuestions(plan, 'quick');
  const texts = items.flatMap((s) => Object.values(s.data.answers).map((a) => a.text));
  const coverage = ipCoverage(plan, texts);
  const score = (s) => s.data.summary?.avg ?? 0;
  return <>
    {plan.closed && <p className="notice">This job has closed. You can still practise, but the employer may no longer take applications.</p>}
    {plan.notes.map((n) => <p key={n} className="notice">{n}</p>)}
    {waiting > 0 && !active && <div className="notice">There {waiting === 1 ? 'is 1 practice interview' : `are ${waiting} practice interviews`} for this job on this device from before you signed in. <Action className="link" run={async () => { await moveToAccount(job); await reload(); }}>Add to my account</Action> or <Action className="link" confirm="Delete this practice from the device?" run={async () => { await onDevice(job).clear(); setWaiting(0); }}>delete</Action></div>}
    {active && <section className="card row between"><div><h2>Practice in progress</h2><p className="muted">Question {Math.min(active.data.idx + 1, active.data.questions.length)} of {active.data.questions.length}</p></div>
      <div className="row"><button type="button" className="btn gold" onClick={() => go('session', { item: active })}>Resume</button><Action confirm="End this session? Answers you submitted are kept in your history." run={async () => { await end(active); await reload(); }}>End session</Action></div></section>}
    <div className={WIDE_GRID}>
      <section className="card stack"><h2>Start a practice interview</h2>
        <p>Questions come from this listing{plan.companyProfile && ' and the employer’s page'}. They suit a <strong>{IP_LEVELS[plan.level].name.toLowerCase()}</strong> position because {plan.levelWhy}.</p>
        <Pick label="Length" value={length} set={setLength} options={[['quick', `Quick, ${quick.length} questions`], ...(plan.questions.length > quick.length ? [['full', `Full, ${plan.questions.length} questions`]] : [])]} />
        <Pick label="Time for each answer" value={minutes} set={setMinutes} options={[[0, 'No limit'], [2, '2 minutes'], [3, '3 minutes'], [5, '5 minutes']]} />
        <div><Action className="btn gold" confirm={active && 'Start again? This ends the session in progress. Answers you submitted are kept.'} run={() => start(ipSelectQuestions(plan, length), minutes * 60)}>{active ? 'Start a new session' : 'Start practice interview'}</Action></div>
      </section>
      <section className="card"><h2>What this interview covers</h2>
        {coverage.length ? <><Coverage items={coverage} kind />
          <p className="muted small">{texts.length ? `Your practice answers show ${coverage.filter((c) => c.covered).length} of ${coverage.length} requirements so far.` : 'Requirements are ticked when your practice answers show them.'}</p></>
          : <p className="muted">The listing does not name requirements.</p>}
        {plan.resps.length > 0 && <><h3>Responsibilities</h3><List items={plan.resps.map((r) => ipShort(r.text, 120))} /></>}
        {plan.assessmentNote && <p className="notice"><strong>Selection process in the listing: </strong>{plan.assessmentNote}</p>}
      </section>
    </div>
    <section className="card"><h2>Your practice for this job</h2>
      <p className="muted small">{user ? 'Saved to your account. Only you can see it.' : <>Saved on this device only. <Link to="/sign-in" state={{ from: `/job/${job.slug}?practice=interview` }}>Sign in</Link> to keep it on your account.</>}</p>
      {done.length ? <>
        <p><strong>{done.length}</strong> {done.length === 1 ? 'session' : 'sessions'} · best <strong>{Math.max(...done.map(score))}%</strong> · latest <strong>{score(done.at(-1))}%</strong></p>
        <ul className="list">{done.toReversed().map((s) => <li key={s.id} className="row between">
          <span>{date(s.endedAt)} <span className="muted small">{s.data.summary.count} answered{s.data.timed && ', timed'}{s.data.summary.reqTotal > 0 && ` · ${s.data.summary.reqCovered} of ${s.data.summary.reqTotal} requirements shown`}</span></span>
          <span className="row"><Score value={score(s)} /><button type="button" className="link" onClick={() => go('review', { item: s })}>Review</button><Action className="link" confirm={active && 'This ends the session in progress. Continue?'} run={() => start(s.data.questions, s.data.timeLimit)}>Retry</Action></span>
        </li>)}</ul>
        <Action className="link" confirm="Delete all practice for this job? This cannot be undone." run={async () => { await place.clear(); await reload(); }}>Clear practice for this job</Action>
      </> : <p className="muted">No sessions yet. Your answers and feedback for this job will appear here.</p>}
    </section>
    <section className="card"><h2>Interview technique</h2>{IP_GUIDES.filter((g) => ['star', 'introduce', 'ask', 'etiquette', 'prepost', 'difficult', 'salary', 'mistakes'].includes(g.id)).map((g) => <Guide key={g.id} guide={g} />)}</section>
    <p className="muted small">Questions are made from the listing by fixed rules and may differ from the real interview. Scores are practice feedback, not a judgement of your employability.</p>
  </>;
}

/* ── Session ── */
function Session({ item, plan, place, finishData, exit, done }) {
  const [store] = useState(() => place.store(item));
  const doc = useSaved({ source: place.source(item), store, clean: cleanSession });
  const timer = useRef(null);
  const heading = useRef(null);
  const s = doc.data;
  const idx = s?.idx;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [idx]);
  if (doc.loadError) return <><Problem error={doc.loadError} retry={doc.reload} /><button type="button" className="btn ghost" onClick={exit}>Practice overview</button></>;
  if (!s) return <Loading />;
  const total = s.questions.length;
  const q = s.questions[Math.min(idx, total - 1)];
  const act = { ...s, jobId: plan.jobId, jobTitle: plan.title, company: plan.company };
  const answer = s.answers[q.id];
  const answered = !!answer && s.drafts[q.id] === undefined;
  const last = idx >= total - 1;
  const spent = (seconds) => doc.set((old) => ({ timeUsed: { ...old.timeUsed, [q.id]: Math.min(86_400, seconds) } }));
  const next = async () => {
    if (!last) return doc.set({ idx: idx + 1 });
    const rev = await doc.release();
    const data = doc.latest();
    const finished = Object.keys(data.answers).length ? await place.finish({ ...item, rev }, finishData(data)) : await place.remove(item).then(() => null);
    doc.close();
    return done(finished);
  };
  const leave = async () => { if (timer.current) spent(timer.current()); await doc.release(); doc.close(); exit(); };
  const submit = (text) => {
    const result = ipEvaluate(q, text);
    const from = s.origin[q.id];
    doc.set((old) => {
      const { [q.id]: _, ...drafts } = old.drafts;
      return { drafts, answers: { ...old.answers, [q.id]: { text, score: Math.round(result.total), criteria: result.criteria.map((c) => Math.round(c.pct * 100)),
        timeUsed: s.timed ? Math.min(86_400, Math.round(timer.current?.() ?? 0)) : 0, at: Date.now(), attempts: (old.answers[q.id]?.attempts ?? 0) + 1,
        method: from?.method ?? 'write', ...(from && { edited: text !== from.base.trim() }), ...(old.mcq[q.id] && { mcq: old.mcq[q.id] }), ...(old.hints[q.id] && { hints: true }) } } };
    });
  };
  const c = iamCtx(q, act);
  return (
    <div className="stack session">
      <div className="row between"><div><Action run={leave}>Save and exit</Action></div><SaveStatus doc={doc} what="practice" /></div>
      {s.timed && !answered && <Timer key={`time ${q.id}`} limit={s.timeLimit} used={s.timeUsed[q.id] ?? 0} read={timer} save={spent} />}
      <div><Bar value={Math.round((idx / total) * 100)} label="Interview progress" /><p className="muted small">Question {idx + 1} of {total}</p></div>
      <section className="card stack">
        <h2 ref={heading} tabIndex={-1}>{q.q}</h2>
        <p className="muted small">Based on: {q.source}</p>
        <details><summary>What is the interviewer assessing?</summary><p>{q.assess}</p>{q.star && <p>Use a real example and the STAR structure: situation, task, action, result.</p>}</details>
        {!answered && <details key={q.id} open={!!s.hints[q.id]} onToggle={(e) => e.currentTarget.open && !s.hints[q.id] && doc.set((old) => ({ hints: { ...old.hints, [q.id]: true } }))}>
          <summary>Show hints and talking points</summary>
          <div className={GRID}><div><h3>Talking points</h3><List items={q.include} /></div><div><h3>The interviewer listens for</h3><List items={q.keys.map((k) => k.label)} /></div><div><h3>Avoid</h3><List items={q.avoid} /></div></div>
          {q.kind !== 'closing' && <p className="muted small">Useful words for this job: {c.jobTerms}</p>}
          {c.senior && <p className="muted small">For a senior role, interviewers expect strategy, stakeholders and risk, not only tasks.</p>}
        </details>}
      </section>
      {answered ? <Feedback key={`feedback ${q.id} ${answer.attempts}`} {...{ q, act, answer, last, next }} edit={() => doc.set((old) => ({ drafts: { ...old.drafts, [q.id]: answer.text } }))} />
        : <AnswerEditor key={`answer ${q.id}`} {...{ q, act, submit, next, last }} set={doc.set} />}
    </div>
  );
}

/** Shrinks from green to orange to red. The real clock decides, so a sleeping tab stays correct. */
function Timer({ limit, used, read, save }) {
  const [start] = useState(() => ({ at: Date.now(), used }));
  const [now, setNow] = useState(start.at);
  const keep = useRef(save);
  useEffect(() => { keep.current = save; });
  useLayoutEffect(() => {
    const elapsed = () => start.used + (Date.now() - start.at) / 1000;
    read.current = elapsed;
    let ticks = 0;
    const tick = () => { setNow(Date.now()); if (++ticks % 15 === 0) keep.current(elapsed()); };
    const every = setInterval(tick, 1000);
    const back = () => { if (document.visibilityState === 'visible') setNow(Date.now()); else keep.current(elapsed()); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(every); document.removeEventListener('visibilitychange', back); keep.current(elapsed()); read.current = null; };
  }, [start, read]);
  const left = Math.max(0, limit - start.used - (now - start.at) / 1000);
  const stage = ipTimerStage(left, limit);
  return (
    <div className={`timer ${stage}`}>
      <span className="small timer-label">Time for this question</span>
      <div className="timer-track" role="progressbar" aria-label="Time left for this question" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.round(left)} aria-valuetext={left > 0 ? `${ipFmtTime(left)} left` : 'Time is up'}><div style={{ transform: `scaleX(${left / limit})` }} /></div>
      <strong>{left > 0 ? ipFmtTime(left) : 'Time’s up'}</strong>
      <span className="sr-only" role="status">{stage === 'over' ? 'Time is up. Finish your sentence and submit when ready.' : stage === 'low' ? 'Little time left.' : ''}</span>
    </div>
  );
}

/** Four ways to build an answer. All of them fill the one answer box, which is what gets scored. */
function AnswerEditor({ q, act, set, submit, next, last }) {
  const box = useRef(null);
  const [offer, setOffer] = useState(null);
  const [problem, setProblem] = useState('');
  const text = act.drafts[q.id] ?? '';
  const open = text.match(BRACKET) ?? [];
  const write = (value) => set((old) => ({ drafts: { ...old.drafts, [q.id]: value } }));
  const fill = (value, method, how) => {
    const mine = text.trim();
    if (!how && mine && mine !== value.trim()) return setOffer({ value, method });
    const full = (how === 'add' && mine ? `${mine}${/[.!?]$/.test(mine) ? ' ' : '. '}${value}` : value).slice(0, MAX);
    setOffer(null);
    set((old) => ({ drafts: { ...old.drafts, [q.id]: full }, origin: { ...old.origin, [q.id]: { method, base: full } } }));
    return requestAnimationFrame(() => {
      const el = box.current; if (!el) return;
      el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true });
      const first = full.match(BRACKET)?.[0];
      if (first) el.setSelectionRange(full.indexOf(first), full.indexOf(first) + first.length);
    });
  };
  const method = act.method;
  const setMethod = (m) => set({ method: m });
  return <>
    <section className="card stack" aria-label="Build your answer">
      <div className="choices methods" role="group" aria-label="How do you want to build your answer?">{IAM_METHODS.map((m) => (
        <button key={m.id} type="button" className={`choice${method === m.id ? ' on' : ''}`} aria-pressed={method === m.id} onClick={() => setMethod(m.id)}><span aria-hidden="true">{m.icon}</span><span><strong>{m.label}</strong><br /><span className="muted small">{m.sub}</span></span></button>
      ))}</div>
      {method === 'write' && <p className="muted">Write your answer as you would say it. You can switch to another method at any time and your text is kept.</p>}
      {method === 'guided' && <Builder {...{ q, act, set, fill }} filled={!!text.trim()} />}
      {method === 'suggested' && <Samples {...{ q, act, fill }} />}
      {method === 'mcq' && <BestApproach {...{ q, act, set, fill, setMethod }} />}
    </section>
    <section className="card stack">
      <label htmlFor="answer"><strong>Your answer</strong> <span className="muted small">This is what gets scored, however you build it.</span></label>
      {offer && <div className="notice row" role="alert">You already have an answer.
        <button type="button" className="btn gold" onClick={() => fill(offer.value, offer.method, 'replace')}>Replace it</button><button type="button" className="btn ghost" onClick={() => fill(offer.value, offer.method, 'add')}>Add to the end</button><button type="button" className="btn ghost" onClick={() => setOffer(null)}>Keep mine</button></div>}
      <textarea id="answer" ref={box} rows={9} maxLength={MAX} value={text} onChange={(e) => { setProblem(''); write(e.target.value); }} aria-describedby="answer-note" />
      <p id="answer-note" className="muted small">{ipWordCount(text)} words. Aim for about {q.words[0]} to {q.words[1]}.{text.length >= MAX && ' You have reached the longest answer we can save.'}</p>
      {open.length > 0 && <p className="notice">Replace {open.length === 1 ? 'the part' : `${open.length} parts`} in [brackets] with your own details, such as {open[0]}. Your score is limited until you do.</p>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
      <div className="row between"><Action run={next}>{last ? 'Skip and finish' : 'Skip'}</Action>
        <button type="button" className="btn gold" onClick={() => { const t = text.trim(); if (t) submit(t); else { setProblem('Write an answer first.'); box.current.focus(); } }}>Submit answer</button></div>
    </section>
  </>;
}

function Builder({ q, act, set, fill, filled }) {
  const steps = iamBuilderSteps(q, act);
  const parts = act.builder[q.id] ?? [];
  const change = (i, value) => set((old) => ({ builder: { ...old.builder, [q.id]: steps.map((_, n) => (n === i ? value : old.builder[q.id]?.[n] ?? '')) } }));
  const joined = parts.map((p) => p.trim()).filter(Boolean).map((p) => (/[.!?]$/.test(p) ? p : `${p}.`)).join(' ');
  return <>
    <p className="muted">Answer each short prompt, then put the parts into your answer below.</p>
    {steps.map((s, i) => <div key={i} className="field"><label htmlFor={`part-${i}`}>{s.label} <span className="muted small">{s.prompt}</span></label>
      <textarea id={`part-${i}`} rows={2} maxLength={1500} placeholder={s.placeholder} value={parts[i] ?? ''} onChange={(e) => change(i, e.target.value)} />{s.keyHint && <p className="hint">{s.keyHint}</p>}</div>)}
    <div className="row"><button type="button" className="btn gold" disabled={!joined} onClick={() => fill(joined, 'guided')}>Put into my answer</button>
      {filled && <button type="button" className="btn ghost" disabled={!joined} onClick={() => fill(joined, 'guided', 'add')}>Add to the end</button>}</div>
  </>;
}

const Samples = ({ q, act, fill }) => <>
  <p className="muted">Sample answers for this question and job. Parts in <mark>[brackets]</mark> are for your own real details. Interviewers will ask about them.</p>
  {iamSamples(q, act).map((s) => <article key={s.label} className="entry">
    <h3>{s.weak ? 'A weaker answer, for comparison' : s.label} {s.style && <span className="chip">{s.style}</span>}</h3>
    <Marked text={s.text} />
    <details><summary>{s.weak ? 'Why this answer is weaker' : 'Why this works'}</summary><List items={s.why} /></details>
    {!s.weak && <button type="button" className="btn ghost" aria-label={`Use and personalise: ${s.label}`} onClick={() => fill(s.text, 'suggested')}>Use and personalise</button>}
  </article>)}
</>;

function BestApproach({ q, act, set, fill, setMethod }) {
  const options = iamOptions(q, act);
  const choice = act.mcq[q.id];
  const reset = () => set((old) => { const { [q.id]: _, ...mcq } = old.mcq; return { mcq }; });
  return <>
    <p id="approach" className="muted">Which approach makes the strongest answer? Choose one to see why each works or does not.</p>
    <div className="stack" role="radiogroup" aria-labelledby="approach">{options.map((o) => <div key={o.id}>
      <label className={`choice${choice?.picked === o.id ? ' on' : ''}${choice && o.best ? ' best' : ''}`}><input type="radio" name={`approach-${q.id}`} disabled={!!choice} checked={choice?.picked === o.id} onChange={() => set((old) => ({ mcq: { ...old.mcq, [q.id]: { picked: o.id, correct: !!o.best } } }))} />{o.text}</label>
      {choice && <p className="small muted">{o.best ? '✓ Strongest. ' : '✗ '}{o.why}</p>}
    </div>)}</div>
    {choice && <><p className={`notice ${choice.correct ? 'ok' : ''}`} role="status">{choice.correct ? 'Well spotted. That is the strongest approach.' : 'Not quite. The strongest approach is marked above.'}</p>
      <div className="row"><button type="button" className="btn gold" onClick={() => fill(iamSamples(q, act).find((s) => !s.weak).text, 'mcq')}>Start from the best approach</button><button type="button" className="btn ghost" onClick={() => setMethod('guided')}>Build it step by step</button><button type="button" className="btn ghost" onClick={reset}>Try again</button></div></>}
  </>;
}

/* ── Feedback ── */
const howBuilt = (a) => [a.method && `${IAM_METHOD_NAME[a.method]}${['suggested', 'mcq'].includes(a.method) ? (a.edited ? ', personalised' : ', not personalised yet') : ''}`,
  a.mcq && (a.mcq.correct ? 'picked the strongest approach' : 'did not pick the strongest approach'), a.hints && 'used hints'].filter(Boolean).join(' · ');

function Feedback({ q, act, answer, edit, next, last }) {
  const result = ipEvaluate(q, answer.text);
  const heading = useRef(null);
  useEffect(() => { heading.current.scrollIntoView({ block: 'start' }); heading.current.focus({ preventScroll: true }); }, []);
  const guide = guideFor(result.weakest);
  const sample = iamSamples(q, act).find((s) => !s.weak);
  const total = Math.round(result.total);
  return <>
    <section className="card stack">
      <div className="row"><Ring value={total} /><div><h2 ref={heading} tabIndex={-1}>{result.band.name}: {total} out of 100</h2><p className="muted small">Measured by the rules below. A guide for improvement, not a judgement of your employability.</p></div></div>
      <div className={WIDE_GRID}><div><h3>Strengths</h3><List items={result.strengths.length ? result.strengths : ['Your strengths will show as your answers develop.']} /></div>
        <div><h3>To improve</h3><List items={result.improvements.length ? result.improvements : ['No major gaps found. Practise saying it out loud.']} /></div></div>
      <div>{result.criteria.map((c) => <details key={c.key}><summary>{c.name} <span className="muted small">{Math.round(c.score)} of {c.max}</span> <Bar value={Math.round(c.pct * 100)} label={c.name} /></summary>
        <p className="muted small">{IP_CRITERIA.find((x) => x.key === c.key).how}</p>{c.good.map((x) => <p key={x}>✓ {x}</p>)}{c.bad.map((x) => <p key={x}>→ {x}</p>)}</details>)}</div>
      <div className={WIDE_GRID}><div><h3>For this job, a strong answer includes</h3><List items={[...q.include, ...(result.missing.length ? [`Not covered yet: ${result.missing.join('; ')}`] : [])]} /></div><div><h3>Avoid</h3><List items={q.avoid} /></div></div>
      <details><summary>Show an answer outline</summary><ol>{q.outline.map((x) => <li key={x}>{x}</li>)}</ol><p className="muted small">An outline, not a script. Fill it with your own experience.</p></details>
      {sample && <details><summary>Compare with a strong sample answer</summary><Marked text={sample.text} /><List items={sample.why} /></details>}
      {guide && <Guide guide={guide} prefix="Technique: " />}
    </section>
    <section className="card"><h3>Your answer</h3><p className="muted small">{result.wordCount} words{answer.timeUsed > 0 && ` · ${ipFmtTime(answer.timeUsed)}`} · {howBuilt(answer)}</p><p className="prose">{answer.text}</p><button type="button" className="link" onClick={edit}>Edit and submit again</button></section>
    {q.follow.length > 0 && <FollowUp q={q} />}
    <div className="row end-row"><Action className="btn gold" run={next}>{last ? 'Finish session' : 'Next question'}</Action></div>
  </>;
}

function FollowUp({ q }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  return <section className="card stack"><h3>Follow-up question</h3><p>{q.follow[0]}</p>{q.follow[1] && <p className="muted small">Also be ready for: “{q.follow[1]}”</p>}
    <details><summary>Practise the follow-up</summary><div className="stack">
      <textarea rows={4} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} aria-label="Your answer to the follow-up" />
      <div><button type="button" className="btn ghost" disabled={!text.trim()} onClick={() => setResult(ipEvaluate({ ...q, words: [35, 140], star: false }, text))}>Get quick feedback</button></div>
      <div role="status">{result && <><strong>{Math.round(result.total)} out of 100, {result.band.name}</strong><List items={[...result.strengths.slice(0, 1).map((x) => `✓ ${x}`), ...result.improvements.slice(0, 2).map((x) => `→ ${x}`)]} /></>}</div>
      <p className="muted small">Follow-up answers are not saved or scored in your session.</p>
    </div></details></section>;
}

/* ── After a session ── */
function Summary({ item, plan, items, start, review, back }) {
  const { summary: s, questions, answers, timed, timeLimit } = item.data;
  const coverage = ipCoverage(plan, Object.values(answers).map((a) => a.text));
  const missing = coverage.filter((c) => !c.covered && !c.optional);
  const weakest = s.criteria.indexOf(Math.min(...s.criteria));
  const strongest = s.criteria.indexOf(Math.max(...s.criteria));
  const earlier = items.filter((x) => x.status === 'completed' && x.id !== item.id).at(-1)?.data.summary;
  const change = earlier && s.avg - earlier.avg;
  const guide = guideFor(IP_CRITERIA[weakest].key);
  return <>
    <section className="card row"><Ring value={s.avg} /><div><h2>Session complete: {ipBand(s.avg).name}</h2><p className="muted">{s.count} of {questions.length} questions answered{timed && ', timed'}{earlier && ` · ${change > 0 ? '+' : ''}${change} compared with your last session for this job`}</p></div></section>
    <div className={WIDE_GRID}>
      <section className="card"><h2>This job’s requirements</h2>{coverage.length ? <><p>You showed {coverage.filter((c) => c.covered).length} of {coverage.length} in this session.</p><Coverage items={coverage} />
        <p>{missing.length ? `Next time, give evidence for: ${missing.slice(0, 3).map((c) => ipShort(c.text, 60)).join('; ')}.` : '✓ You gave evidence for every essential requirement.'}</p></> : <p className="muted">The listing does not name requirements to check against.</p>}</section>
      <section className="card"><h2>Your performance</h2><ul className="list">{IP_CRITERIA.map((c, i) => <li key={c.key} className="row between"><span>{c.name}</span><span><Bar value={s.criteria[i]} label={c.name} /> {s.criteria[i]}%</span></li>)}</ul>
        <p>✓ Strongest: {IP_CRITERIA[strongest].name}</p><p>→ Focus on: {IP_CRITERIA[weakest].name}</p>{guide && <Guide guide={guide} prefix="Technique: " />}</section>
    </div>
    <section className="card"><h2>Your answers</h2><ol>{questions.map((q) => <li key={q.id}>{q.q} {answers[q.id] ? <Score value={answers[q.id].score} /> : <span className="muted small">Skipped</span>}</li>)}</ol></section>
    <div className="row"><button type="button" className="btn gold" onClick={back}>Practice overview</button><button type="button" className="btn ghost" onClick={review}>Review answers and feedback</button><Action run={() => start(questions, timeLimit)}>Retry these questions</Action></div>
  </>;
}

function Review({ item, start, back }) {
  const { questions, answers, timeLimit, summary } = item.data;
  if (!questions.length) return <Empty title="This session has no saved answers"><button type="button" className="link" onClick={back}>Practice overview</button></Empty>;
  return <>
    <div className="row between"><button type="button" className="btn ghost" onClick={back}>Practice overview</button><span>{date(item.endedAt)} <Score value={summary.avg} /></span></div>
    {questions.map((q, i) => {
      const a = answers[q.id];
      const result = a && ipEvaluate(q, a.text);
      return <section key={q.id} className="card stack"><h2>{i + 1}. {q.q}</h2><p className="muted small">Based on: {q.source}</p>
        {a ? <><p><Score value={a.score} /> <span className="muted small">{howBuilt(a)}</span></p><p className="prose">{a.text}</p>{result.improvements.length > 0 && <div><h3>To improve</h3><List items={result.improvements.slice(0, 4)} /></div>}</> : <p className="muted">Skipped</p>}
        <details><summary>Answer outline</summary><ol>{q.outline.map((x) => <li key={x}>{x}</li>)}</ol></details></section>;
    })}
    <div><Action className="btn gold" run={() => start(questions, timeLimit)}>Retry these questions</Action></div>
  </>;
}
