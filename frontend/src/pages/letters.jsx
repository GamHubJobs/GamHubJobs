import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { date } from '../api.js';
import * as documents from '../services/documents.service.js';
import * as jobs from '../services/jobs.service.js';
import { Input, PaperPreview, PdfActions, Split } from '../editor.jsx';
import { SaveStatus, device, useSaved } from '../saved.jsx';
import { cvHasContent, isEmail } from '../site/cv.js';
import { CLOSINGS, LETTER_LIMITS, PARTS, THEME_NAMES, TONES, cleanLetter, gaps, letterText, matchJob, today, writePart } from '../site/letter.js';
import { Action, Load, Loading, Page, Problem, useAuth, useLoad } from '../ui.jsx';
import { Choices, useCv } from './cv.jsx';
import { FIELDS, GRID } from '../layout.js';

const KEY = 'folio_cover_letter'; // the website's own key
const store = { read: () => device.read(KEY), write: (v) => device.write(KEY, v), remove: () => device.remove(KEY) };
const jobDetails = (job) => ({ jobSlug: job.slug, jobTitle: job.title.slice(0, 120), company: job.companyName.slice(0, 100) });
const personal = (cv, user) => ({ fullname: cv?.fullname || user?.name || '', myTitle: cv?.title ?? '', email: cv?.email || user?.email || '', phone: cv?.phone || user?.phone || '', location: cv?.location ?? '' });

/** /cover-letter: your letters when signed in, or one letter on this device. */
export function CoverLetters() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  if (user === undefined) return <Loading />;
  if (!user) return <LetterEditor source={null} jobSlug={params.get('job')} />;
  return <Page title="Cover letters" intro="Write one letter for each job. Letters that answer the job’s own requirements do best.">
    <NewLetter jobSlug={params.get('job')} />
    <Load from={documents.letters}>{({ items }, reload) => items.length ? <div className={GRID}>{items.map((l) => (
      <article key={l.id} className="card">
        <h2><Link to={`/cover-letter/${l.id}`}>{l.data.jobTitle || 'Untitled letter'}</Link></h2>
        <p className="muted">{l.data.company || 'No employer yet'}</p>
        <p className="row between"><span className="muted small">Changed {date(l.updatedAt)}</span>
          <Action className="link" confirm="Delete this cover letter?" run={async () => { await documents.removeLetter(l.id); await reload(); }}>Delete</Action></p>
      </article>
    ))}</div> : <div className="empty"><h2>No cover letters yet</h2><p className="muted">Choose a job above to write one for it.</p></div>}</Load>
  </Page>;
}

function NewLetter({ jobSlug }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cv = useCv();
  const job = useLoad(jobSlug ? jobs.bySlug : jobs.filters, ...(jobSlug ? [jobSlug] : []));
  const onDevice = store.read();
  const create = async (data) => {
    const { item } = await documents.createLetter(cleanLetter(data));
    navigate(`/cover-letter/${item.id}`, { replace: !!jobSlug });
    return item;
  };
  const chosen = jobSlug && job.data?.job;
  return <section className="card">
    <h2>{chosen ? `Write a letter for ${chosen.title}` : 'New letter'}</h2>
    {jobSlug && job.error && <Problem error={job.error} />}
    <div className="row">
      {chosen && <Action className="btn gold" run={() => create({ ...personal(cv.data, user), ...jobDetails(chosen) })}>Start this letter</Action>}
      <Action className={chosen ? 'btn ghost' : 'btn gold'} run={() => create(personal(cv.data, user))}>{chosen ? 'Start without a job' : 'Start a letter'}</Action>
      {onDevice && <Action run={async () => { await create(onDevice); store.remove(); }}>Add the letter on this device</Action>}
    </div>
  </section>;
}

export function SavedLetter() {
  const { id } = useParams();
  return <LetterEditor key={id} source={documents.letter(id)} />;
}

function LetterEditor({ source, jobSlug }) {
  const doc = useSaved({ source, store: source ? null : store, clean: cleanLetter });
  const cv = useCv();
  const letter = doc.data;
  const slug = letter?.jobSlug || jobSlug;
  const title = 'Cover letter';
  if (doc.loadError) return <Page title={title}><Problem error={doc.loadError} retry={doc.reload} /><Link to="/cover-letter">All cover letters</Link></Page>;
  if (!letter || (!cv.data && !cv.loadError)) return <Page title={title}><Loading /></Page>;
  return <Page title={title} intro="Choose the job, let us draft each part, then make it yours."
    actions={source ? <Link className="btn ghost" to="/cover-letter">All cover letters</Link> : <Link className="btn ghost" to="/cv-builder">CV Builder</Link>}>
    <SaveStatus doc={doc} what="a cover letter" />
    {slug ? <WithJob slug={slug}>{(job, problem) => <Editor letter={letter} set={doc.set} cv={cv.data} job={job} jobProblem={problem} offered={!letter.jobSlug} />}</WithJob>
      : <Editor letter={letter} set={doc.set} cv={cv.data} />}
  </Page>;
}
function WithJob({ slug, children }) {
  const { data, error } = useLoad(jobs.bySlug, slug);
  return data || error ? children(data?.job, error) : <Loading />;
}

function Editor({ letter, set, cv, job, jobProblem, offered }) {
  const { user } = useAuth();
  const linked = job && !offered;
  const match = useMemo(() => (linked && cv && cvHasContent(cv) ? matchJob(job, cv) : null), [linked, job, cv]);
  const [notice, setNotice] = useState('');
  const text = (k, label, rest) => <Input label={label} value={letter[k]} set={(v) => set({ [k]: v })} maxLength={LETTER_LIMITS[k]} {...rest} />;
  const source = cv ?? { title: '', summary: '', skills: [], competencies: [], experience: [], education: [], certifications: [], achievements: [], languages: [] };
  const write = (keys) => set(Object.fromEntries(PARTS.filter(([k]) => keys.includes(k)).map(([k, part]) => [k, writePart(part, letter, source, linked ? job : null)])));
  const left = gaps(letter);
  const empty = PARTS.every(([k]) => !letter[k].trim());
  const check = () => {
    const missing = [!letter.fullname.trim() && 'your name', !isEmail(letter.email) && 'a valid email address', !letter.jobTitle.trim() && 'the job title'].filter(Boolean);
    if (missing.length) return `Please add ${missing.join(', ')} first.`;
    if (empty) return 'Your letter is still empty.';
    return left.length ? `Fill in the parts in [brackets] first: ${left[0]}` : '';
  };
  return <Split
    editor={<>
      <section className="card stack"><h2>The job</h2>
        {offered && job && <p className="notice">Write this letter for {job.title} at {job.companyName}? <button type="button" className="link" onClick={() => set(jobDetails(job))}>Use this job</button></p>}
        {jobProblem && <p className="notice">The job this letter was for is no longer listed. Your letter is safe.</p>}
        {linked ? <p>For <Link to={`/job/${job.slug}`}>{job.title}</Link> at {job.companyName}.{!job.open && ' This job has closed.'} <button type="button" className="link" onClick={() => set({ jobSlug: '' })}>Choose another job</button></p>
          : !letter.jobSlug && <JobPicker choose={(j) => { set(jobDetails(j)); setNotice('Job added. You can now draft the letter for it.'); }} />}
        {notice && <p className="muted small" role="status">{notice}</p>}
        <div className={FIELDS}>
          {text('jobTitle', 'Job title', { required: true })}{text('company', 'Employer')}
          {text('hiringMgr', 'Addressed to', { placeholder: 'Ms Ceesay', hint: 'Leave empty for “Hiring Manager”' })}{text('companyAddr', 'Employer’s address')}
          {text('jobSource', 'Where you saw the job', { placeholder: 'GamHub Jobs' })}
        </div>
      </section>

      {linked && <section className="card"><h2>How your CV matches</h2>
        {!match ? <p>Add your details in the <Link to="/cv-builder">CV Builder</Link> and we will compare them with this job.</p>
          : !match.requirements.length ? <p className="muted">This listing does not name specific requirements.</p> : <>
            <p className="muted small">We look for the listing’s key words in your CV.</p>
            <ul className="checks">{match.requirements.map((r) => <li key={r.text} className={r.found ? 'yes' : ''}><span aria-hidden="true">{r.found ? '✓' : '○'}</span><span>{r.text}<span className="muted small"> {r.found ? 'In your CV' : 'Not in your CV'}{r.optional && ' · an advantage'}</span></span></li>)}</ul>
            {match.missing.length > 0 && <p className="muted small">If you do have these, add them to your <Link to="/cv-builder">CV</Link>. The letter only uses what your CV shows.</p>}
          </>}
      </section>}

      <section className="card stack"><h2>Your letter</h2>
        <h3>Tone</h3><Choices name="Tone" value={letter.tone} set={(v) => set({ tone: v })} options={TONES} />
        <div className="row">
          <button type="button" className="btn gold" onClick={() => { if (empty || window.confirm('Replace every paragraph with a new draft?')) write(PARTS.map(([k]) => k)); }}>Draft the whole letter</button>
          <span className="muted small">Made from your CV{linked && ' and this job'} with ready-made sentences. Read it through before you send it.</span>
        </div>
        {left.length > 0 && <p className="notice" role="status">{left.length} {left.length === 1 ? 'part' : 'parts'} in [brackets] still to fill in.</p>}
        {PARTS.map(([k, , label]) => <div key={k}>
          {text(k, label, { rows: 5, hint: gaps({ ...cleanLetter(), [k]: letter[k] }).length ? 'Replace the part in [brackets] with your own words.' : undefined })}
          <button type="button" className="link" aria-label={`Draft: ${label}`} onClick={() => { if (!letter[k].trim() || window.confirm('Replace this paragraph?')) write([k]); }}>Draft this part</button>
        </div>)}
        <div className={FIELDS}>
          {text('closingPhrase', 'Sign off', { options: CLOSINGS.includes(letter.closingPhrase) ? CLOSINGS : [letter.closingPhrase, ...CLOSINGS] })}
          {text('date', 'Date', { placeholder: today(), hint: 'Leave empty for today' })}
        </div>
      </section>

      <section className="card stack"><h2>Your details</h2>
        {cv && cvHasContent(cv) && <div><button type="button" className="btn ghost" onClick={() => set(personal(cv, user))}>Copy from my CV</button></div>}
        <div className={FIELDS}>
          {text('fullname', 'Full name', { required: true })}{text('myTitle', 'Professional title')}
          {text('email', 'Email', { type: 'email', required: true })}{text('phone', 'Phone', { type: 'tel' })}{text('location', 'Location')}
        </div>
      </section>
    </>}
    preview={<div className="stack">
      <PdfActions kind="cover-letter" name={letter.fullname} title={`Cover letter, ${letter.fullname}`} check={check}
        build={() => { const el = document.querySelector('.split-preview .cl-paper').cloneNode(true); return el; }} />
      <div className="row">
        <Action run={async () => { const problem = check(); if (problem) throw new Error(problem); await navigator.clipboard.writeText(letterText(letter)); setNotice('Letter copied.'); }}>Copy as text</Action>
        {linked && job.open && job.canApplyHere && <Link className="btn ghost" to={`/job/${job.slug}`}>Apply for this job</Link>}
      </div>
      <Choices name="Style" value={letter.theme} set={(v) => set({ theme: v })} options={THEME_NAMES} />
      <PaperPreview><LetterPaper letter={letter} /></PaperPreview>
    </div>} />;
}

/** Same structure as the website's letter, so the same styles apply. */
function LetterPaper({ letter: l }) {
  const name = l.fullname || 'Your name';
  return <div className={`cl-paper ${l.theme}`}>
    <div className="cl-letter-header">
      <div className="cl-letter-name">{name}</div>
      {l.myTitle && <div className="cl-letter-jobtitle">{l.myTitle}</div>}
      <div className="cl-letter-contacts">{[l.email, l.phone, l.location].filter(Boolean).map((v) => <span key={v}>{v}</span>)}</div>
    </div>
    <div className="cl-letter-body">
      <div className="cl-letter-date">{l.date || today()}</div>
      {(l.hiringMgr || l.company || l.companyAddr) && <div className="cl-letter-recipient">
        {l.hiringMgr && <div className="cl-letter-recipient-name">{l.hiringMgr}</div>}
        {l.company && <div className="cl-letter-recipient-sub">{l.company}</div>}
        {l.companyAddr && <div className="cl-letter-recipient-sub">{l.companyAddr}</div>}
      </div>}
      {l.jobTitle && <div className="cl-letter-subject">{`Re: Application for ${l.jobTitle}${l.company && `, ${l.company}`}`}</div>}
      <div className="cl-letter-salutation">{`Dear ${l.hiringMgr || 'Hiring Manager'},`}</div>
      <div className="cl-letter-paragraphs">{PARTS.map(([k]) => l[k].trim() && <div key={k} className="cl-letter-para">{l[k]}</div>)}</div>
      <div className="cl-letter-closing">
        <div className="cl-letter-closing-line">{l.closingPhrase}</div>
        <div className="cl-letter-sig">{name}</div>
        {l.myTitle && <div className="cl-letter-sig-sub">{l.myTitle}</div>}
      </div>
    </div>
  </div>;
}

function JobPicker({ choose }) {
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const { data, error } = useLoad(jobs.list, { q: asked, limit: '8' });
  return <div>
    <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); setAsked(q.trim()); }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} placeholder="Find the job on GamHub Jobs" aria-label="Find the job on GamHub Jobs" />
      <button className="btn ghost">Search</button>
    </form>
    {error && <Problem error={error} />}
    {data && (data.items.length ? <ul className="list picker">{data.items.map((j) => <li key={j.id}><button type="button" className="link" onClick={() => choose(j)}>{j.title}</button> <span className="muted small">{j.companyName}</span></li>)}</ul>
      : <p className="muted small">No open jobs match. You can also type the details below.</p>)}
  </div>;
}
