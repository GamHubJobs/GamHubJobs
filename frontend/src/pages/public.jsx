import { lazy, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { date } from '../api.js';
import * as applications from '../services/applications.service.js';
import * as companies from '../services/companies.service.js';
import * as documents from '../services/documents.service.js';
import * as jobs from '../services/jobs.service.js';
import * as talent from '../services/talent.service.js';
import { ReportListing } from './report.jsx';
import { deviceStats } from '../practice-store.js';
import { SaveJob } from '../saved-jobs.jsx';
import { Empty, Form, Load, Page, Pager, Problem, SignInLink, useAuth, useNoIndex, useLoad, useTitle } from '../ui.jsx';
import { DETAIL, GRID } from '../layout.js';

/* ── Shared pieces ── */
const Text = ({ title, children }) => children ? <section><h2>{title}</h2><p className="prose">{children}</p></section> : null;
const Chips = ({ items }) => <div className="chips">{items.filter(Boolean).map((t, i) => <span key={i} className="chip">{t}</span>)}</div>;
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer nofollow">{children}</a>;

export function JobCard({ job, children }) {
  return (
    <article className="card">
      <h3><Link to={`/job/${job.slug}`}>{job.title}</Link></h3>
      <p className="muted">{job.companyName}</p>
      <Chips items={[!job.open && 'Closed', job.featured && 'Featured', job.type, job.category, job.location]} />
      {children}
      <p className="clamp">{job.description}</p>
      <div className="row between"><span className="muted small">{job.deadline ? `Apply by ${date(job.deadline)}` : 'No closing date given'}{job.salary && ` · ${job.salary}`}</span><SaveJob job={job} /></div>
    </article>
  );
}

/** A list with search, filters and pages, all kept in the address so it can be shared. */
function Listing({ title, intro, actions, from, filters = [], none, children }) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(['q', 'page', ...filters.map((f) => f.name)].map((k) => [k, params.get(k)]));
  const { data, stale, error, reload } = useLoad(from, values);
  const shown = data ?? stale; // keep the old results on screen while new ones load
  const search = (e) => {
    e.preventDefault();
    const next = [...new FormData(e.currentTarget)].filter(([, v]) => String(v).trim());
    setParams(next);
  };
  return (
    <Page title={title} intro={intro} actions={actions}>
      <form className="search" role="search" onSubmit={search} key={params.toString()}>
        <input name="q" defaultValue={values.q ?? ''} maxLength={100} placeholder="Search by keyword" aria-label="Search by keyword" />
        {filters.map((f) => (
          <select key={f.name} name={f.name} defaultValue={values[f.name] ?? ''} aria-label={f.label}>
            <option value="">{f.label}</option>
            {f.options.map((o) => <option key={o}>{o}</option>)}
          </select>
        ))}
        <button className="btn gold">Search</button>
      </form>
      {error && <Problem error={error} retry={reload} />}
      {!shown && !error && <p className="muted" role="status">Loading…</p>}
      {shown && !error && <>
        <p className="muted" role="status">{shown.total} {shown.total === 1 ? 'result' : 'results'}</p>
        {shown.items.length ? <div className={GRID} aria-busy={!data}>{shown.items.map(children)}</div> : <Empty title={none}>Try fewer or different words.</Empty>}
        <Pager {...shown} go={(p) => { params.set('page', p); setParams(params); }} />
      </>}
    </Page>
  );
}

/* ── Pages ── */
export function Home() {
  useTitle('');
  return (
    <>
      <section className="hero">
        <h1>Find work in The Gambia</h1>
        <p>Browse open jobs, apply with your CV and follow every application in one place.</p>
        <div className="row"><Link className="btn gold" to="/jobs">See open jobs</Link><Link className="btn ghost" to="/job-match">Find jobs that fit you</Link><Link className="btn ghost" to="/sign-up?role=employer">Hire someone</Link></div>
      </section>
      <div className="page">
        <h2>Latest jobs</h2>
        <Load from={jobs.list} args={[{ limit: 6 }]}>{({ items }) => items.length
          ? <div className={GRID}>{items.map((j) => <JobCard key={j.id} job={j} />)}</div>
          : <Empty title="No open jobs right now">New jobs appear here once they are approved.</Empty>}</Load>
      </div>
    </>
  );
}

export function Jobs() {
  const { data } = useLoad(jobs.filters);
  return (
    <Listing title="Jobs" intro="Every job here is still open." actions={<div className="row"><Link className="btn ghost" to="/job-match">Find jobs that fit you</Link><Link className="btn ghost" to="/saved-jobs">Saved jobs</Link></div>} from={jobs.list} none="No open jobs match"
      filters={[{ name: 'category', label: 'All categories', options: data?.categories ?? [] }, { name: 'type', label: 'All types', options: data?.types ?? [] }]}>
      {(j) => <JobCard key={j.id} job={j} />}
    </Listing>
  );
}

const Practice = lazy(async () => ({ default: (await import('./practice.jsx')).Practice }));
function PracticeCard({ job }) {
  const { user } = useAuth();
  const { data } = useLoad(user ? documents.practice : null);
  const past = user ? data?.items.find((i) => i.jobSlug === job.slug) : deviceStats(job.slug);
  return <section className="card"><h2>Prepare for this job</h2>
    <p>Practise with questions made from this job’s requirements, and get feedback on your answers.</p>
    {past?.best != null && <p className="muted small">Your best score: {past.best}%</p>}
    <Link className="btn ghost" to={`/job/${job.slug}?practice=interview`}>{past?.active ? 'Continue your practice' : 'Practise the interview'}</Link>
    <p className="small"><Link to={`/cover-letter?job=${encodeURIComponent(job.slug)}`}>Write a cover letter</Link> or <Link to="/cv-builder">build your CV</Link></p>
  </section>;
}

export function Job() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  return <Load from={jobs.bySlug} args={[slug]}>{({ job, applied }, reload) => params.get('practice') === 'interview' ? <Practice job={job} /> : (
    <Page title={job.title} intro={job.companySlug ? <Link to={`/company/${job.companySlug}`}>{job.companyName}</Link> : job.companyName} actions={<SaveJob job={job} />}>
      <Chips items={[!job.open && 'Closed', job.type, job.category, job.location, job.salary, job.deadline && `Apply by ${date(job.deadline)}`]} />
      <div className={DETAIL}>
        <div>
          <Text title="About the job">{job.description}</Text>
          <Text title="Requirements">{job.requirements}</Text>
          <Text title="Experience">{job.experience}</Text>
          <Text title="Benefits">{job.perks}</Text>
        </div>
        <aside className="stack"><section className="card"><h2>Apply</h2><Apply job={job} applied={applied} reload={reload} /></section><PracticeCard job={job} /><ReportListing type="job" listing={job} /></aside>
      </div>
    </Page>
  )}</Load>;
}

function Apply({ job, applied, reload }) {
  const { user } = useAuth();
  if (applied) return <p className="notice ok">You have applied. <Link to="/candidate">Follow your application</Link></p>;
  if (!job.open) return <p>Applications for this job have closed.</p>;
  if (!job.canApplyHere) {
    return <>
      <p className="prose">{job.applyInfo || 'Use the link below to apply.'}</p>
      {job.applyUrl && <Out href={job.applyUrl}>Open the application page</Out>}
      <p className="muted small">This job takes applications outside GamHub Jobs.</p>
    </>;
  }
  if (!user) return <><p>Sign in to apply with your CV.</p><SignInLink>Sign in to apply</SignInLink></>;
  if (user.role !== 'candidate') return <p>Only candidate accounts can apply.</p>;
  if (!user.emailVerified) return <p>Confirm your email address first, then you can apply.</p>;
  return <Load from={applications.cvs}>{({ items }, reloadCvs) => <ApplyForm job={job} cvs={items} done={reload} reloadCvs={reloadCvs} />}</Load>;
}

function ApplyForm({ job, cvs, done, reloadCvs }) {
  const box = useRef(null);
  const { data } = useLoad(documents.letters);
  const letters = (data?.items ?? []).filter((l) => l.data.paraOpening || l.data.paraSkills).sort((a, b) => (b.data.jobSlug === job.slug) - (a.data.jobSlug === job.slug));
  const useLetter = async (e) => {
    const letter = letters.find((l) => l.id === e.target.value)?.data;
    if (!letter) return;
    const { gaps, letterText } = await import('../site/letter.js');
    if (gaps(letter).length) { e.target.value = ''; return window.alert('This letter still has parts in [brackets]. Finish it first, then choose it here.'); }
    const text = letterText(letter);
    if (text.length > 5000) { e.target.value = ''; return window.alert('This letter is too long to send here. The limit is 5,000 characters.'); }
    const field = box.current.querySelector('[name="coverLetter"]');
    if (field.value.trim() && !window.confirm('Replace the cover letter you typed?')) { e.target.value = ''; return; }
    field.value = text;
  };
  return <div ref={box}>
    <CvUpload done={reloadCvs} first={!cvs.length} />
    <p className="small">No CV file? <Link to="/cv-builder">Make one with the CV Builder</Link>. <Link to={`/cover-letter?job=${encodeURIComponent(job.slug)}`}>Write a cover letter for this job</Link>.</p>
    {cvs.length > 0 && letters.length > 0 && <div className="field">
      <label htmlFor="saved-letter">Use a saved cover letter</label>
      <select id="saved-letter" defaultValue="" onChange={useLetter}><option value="">Choose a letter</option>{letters.map((l) => <option key={l.id} value={l.id}>{[l.data.jobTitle || 'Untitled', l.data.company].filter(Boolean).join(', ')}</option>)}</select>
    </div>}
    {cvs.length > 0 && <Form key={cvs[0].id} button="Send application" submit={async (data) => { await applications.apply(job.id, data); await done(); }}
      fields={[
        { name: 'cvId', label: 'CV to send', options: cvs.map((c) => [c.id, `${c.name} (${date(c.uploadedAt)})`]), wide: true },
        { name: 'coverLetter', label: 'Cover letter (optional)', rows: 6, max: 5000 },
      ]} />}
  </div>;
}

export function CvUpload({ done, first }) {
  const [state, setState] = useState({});
  const change = async (e) => {
    const input = e.target; const file = input.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { input.value = ''; return setState({ error: 'The file is too large. The limit is 5 MB.' }); }
    setState({ busy: true });
    try { await applications.uploadCv(file); setState({}); await done(); } catch (err) { setState({ error: err.message }); }
    input.value = '';
  };
  return (
    <div className="field">
      <label htmlFor="cv-file">{first ? 'Upload your CV' : 'Upload another CV'}</label>
      <input id="cv-file" type="file" accept=".pdf,.docx" disabled={state.busy} onChange={change} aria-describedby="cv-note" />
      <p id="cv-note" className={state.error ? 'field-error' : 'hint'} role={state.error ? 'alert' : undefined}>{state.error || (state.busy ? 'Uploading…' : 'PDF or Word (.docx), up to 5 MB')}</p>
    </div>
  );
}

export const Companies = () => (
  <Listing title="Companies" from={companies.list} none="No companies match">
    {(c) => <article key={c.id} className="card"><h3><Link to={`/company/${c.slug}`}>{c.name}</Link></h3><Chips items={[c.featured && 'Featured', c.industry, c.location]} /><p className="clamp">{c.description}</p></article>}
  </Listing>
);
export function Company() {
  return <Load from={companies.bySlug} args={[useParams().slug]}>{({ company: c, jobs }) => (
    <Page title={c.name}>
      <Chips items={[c.industry, c.location, c.size, c.founded && `Founded ${c.founded}`]} />
      <Text title="About">{c.description}</Text>
      <p className="row">{c.website && <Out href={c.website}>Website</Out>}{c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}{c.phone && <span>{c.phone}</span>}</p>
      <h2>Open jobs</h2>
      {jobs.length ? <div className={GRID}>{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div> : <p className="muted">No open jobs at the moment.</p>}
      <ReportListing type="company" listing={c} />
    </Page>
  )}</Load>;
}

export const Talent = () => (
  <Listing title="Talent" intro="People looking for work. Contact details are for employers only." from={talent.list} none="No profiles match">
    {(t) => <article key={t.id} className="card"><h3><Link to={`/talent/${t.slug}`}>{t.name}</Link></h3><p className="muted">{t.title}</p><Chips items={[t.featured && 'Featured', t.availability, t.location, ...t.skills.slice(0, 4)]} /><p className="clamp">{t.summary}</p></article>}
  </Listing>
);
const CONTACT = { 'sign-in': 'Contact details are for employers. Please sign in.', 'employers-only': 'Contact details are for employers only.', 'confirm-email': 'Confirm your email to see contact details.',
  'not-approved': 'We check employers before they see contact details. We have not approved your account yet.', 'needs-job': 'You can see contact details after we approve your first job.' };
export function Profile() {
  useNoIndex();
  const { user } = useAuth();
  return <Load from={talent.bySlug} args={[useParams().slug]}>{({ profile: t, contact }) => (
    <Page title={t.name} intro={t.title}>
      <Chips items={[t.availability, t.category, t.location, t.jobType, t.salary, t.experience]} />
      <div className={DETAIL}>
        <div>
          <Text title="About">{t.summary}</Text>
          {t.skills.length > 0 && <section><h2>Skills</h2><Chips items={t.skills} /></section>}
          {t.workHistory.length > 0 && <section><h2>Experience</h2><ul>{t.workHistory.map((w, i) => <li key={i}><strong>{w.role}</strong> {[w.company, w.period].filter(Boolean).join(', ')}</li>)}</ul></section>}
          {t.education.length > 0 && <section><h2>Education</h2><ul>{t.education.map((e, i) => <li key={i}><strong>{e.degree}</strong> {[e.institution, e.year].filter(Boolean).join(', ')}</li>)}</ul></section>}
        </div>
        <aside className="card"><h2>Contact</h2>
          {t.contactEmail ? <><p><a href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a></p><p>{t.contactPhone}</p></> : <p>{CONTACT[contact]}</p>}
          {t.link && <Out href={t.link}>Portfolio or website</Out>}
          {!user && <SignInLink>Sign in as an employer</SignInLink>}
          <ReportListing type="talent" listing={t} />
        </aside>
      </div>
    </Page>
  )}</Load>;
}
