import { Link } from 'react-router';
import { date } from '../api.js';
import * as applications from '../services/applications.service.js';
import * as documents from '../services/documents.service.js';
import * as talent from '../services/talent.service.js';
import { Action, Badge, Empty, Form, Load, Page, label } from '../ui.jsx';
import { PlanPicker } from './plans.jsx';
import { CvUpload } from './public.jsx';
import { GRID } from '../layout.js';

const FINISHED = ['withdrawn', 'hired', 'rejected'];

export const Candidate = () => (
  <Page title="Your job search" actions={<div className="row"><Link className="btn ghost" to="/saved-jobs">Saved jobs</Link><Link className="btn ghost" to="/job-match">Find jobs that fit you</Link><Link className="btn gold" to="/jobs">Find jobs</Link></div>}>
    <section><h2>Applications</h2>
      <Load from={applications.mine}>{({ items }, reload) => items.length ? <div className="stack">{items.map((a) => (
        <article key={a.id} className="card">
          <div className="row between"><h3>{a.jobSlug ? <Link to={`/job/${a.jobSlug}`}>{a.jobTitle}</Link> : a.jobTitle}</h3><Badge value={a.status} /></div>
          <p className="muted">{a.companyName}{a.cvUntil && a.status !== 'withdrawn' && ` · ${new Date(a.cvUntil) > new Date() ? 'Can' : 'Could'} open your CV until ${date(a.cvUntil)}`}</p>
          <ol className="steps">{a.history.map((h, i) => <li key={i}>{label(h.status)} <span className="muted small">{date(h.at)}</span></li>)}</ol>
          {!FINISHED.includes(a.status) && <Action confirm="Withdraw this application? The employer will no longer see it." run={async () => { await applications.withdraw(a.id); await reload(); }}>Withdraw</Action>}
        </article>
      ))}</div> : <Empty title="No applications yet">When you apply for a job, you can follow it here.</Empty>}</Load>
    </section>
    <section><h2>Career tools</h2>
      <div className={GRID}>
        <div className="card"><h3><Link to="/cv-builder">CV Builder</Link></h3><p className="muted">Build your CV and download it as a PDF.</p></div>
        <div className="card"><h3><Link to="/cover-letter">Cover letters</Link></h3><p className="muted">Write a letter for each job you apply to.</p></div>
        <div className="card"><h3><Link to="/career-guide">Career guide</Link></h3><p className="muted">Compare careers, follow a roadmap and find your skills gaps.</p></div>
      </div>
    </section>
    <section><h2>Interview practice</h2>
      <Load from={documents.practice}>{({ items }) => items.length ? <ul className="list">{items.map((i) => <li key={i.jobSlug} className="row between">
        <span>{i.jobTitle} <span className="muted small">{i.companyName}{i.sessions > 0 && ` · ${i.sessions} ${i.sessions === 1 ? 'session' : 'sessions'}, best ${i.best}%`}</span></span>
        <Link to={`/job/${i.jobSlug}?practice=interview`} aria-label={`${i.active ? 'Continue' : 'Practise again'}: ${i.jobTitle}`}>{i.active ? 'Continue' : 'Practise again'}</Link></li>)}</ul>
        : <p className="muted">Open any job and choose “Practise the interview” to start.</p>}</Load>
    </section>
    <section className="card"><h2>Your CVs</h2>
      <Load from={applications.cvs}>{({ items }, reload) => <>
        <ul className="list">{items.map((c) => <li key={c.id} className="row between"><a href={applications.cvUrl(c.id)}>{c.name}</a>
          <Action confirm={`Delete ${c.name}?`} run={async () => { await applications.removeCv(c.id); await reload(); }}>Delete</Action></li>)}</ul>
        <CvUpload done={reload} first={!items.length} />
        <p className="muted small">Only you and employers you apply to can open your CV.</p>
      </>}</Load>
    </section>
    <section className="card"><h2>Talent profile</h2>
      <p className="muted">Let employers find you. We review every profile before it goes live, and again after changes.</p>
      <Load from={talent.mine}>{({ profile }, reload) => <TalentForm profile={profile} reload={reload} />}</Load>
    </section>
  </Page>
);

/* One entry per line, with parts split by "|". */
const toLines = (rows, keys) => (rows ?? []).map((r) => keys.map((k) => r[k] ?? '').join(' | ').replace(/[ |]+$/, '')).join('\n');
const fromLines = (keys) => (text) => text.split('\n').filter((l) => l.trim()).map((line) => {
  const parts = line.split('|').map((p) => p.trim());
  return Object.fromEntries(keys.map((k, i) => [k, parts[i]]).filter(([, v]) => v));
});
const WORK = ['role', 'company', 'period'];
const STUDY = ['degree', 'institution', 'year'];

function TalentForm({ profile, reload }) {
  const initial = profile && { ...profile, skills: profile.skills.join(', '), workHistory: toLines(profile.workHistory, WORK), education: toLines(profile.education, STUDY) };
  return <>
    {profile && <p className="row"><Badge value={profile.status} />{profile.status === 'approved' && <Link to={`/talent/${profile.slug}`}>View it</Link>}{profile.expiresAt && <span className="muted">Until {date(profile.expiresAt)}</span>}</p>}
    {profile?.reviewNote && <p className="notice">{profile.reviewNote}</p>}
    <Form button={profile ? 'Save and send for review' : 'Create profile'} initial={initial ?? undefined}
      submit={async (data) => { await talent.save(data); await reload(); return 'Sent for review.'; }}
      fields={[
        { name: 'title', label: 'What you do', required: true, min: 2, max: 120, placeholder: 'Accountant' },
        { name: 'category', label: 'Field of work', required: true, max: 80 },
        { name: 'summary', label: 'About you', rows: 5, required: true, min: 80, max: 1000, hint: 'At least 80 characters' },
        { name: 'skills', label: 'Skills', wide: true, hint: 'Separate with commas', read: (v) => v.split(',').map((s) => s.trim()).filter(Boolean) },
        { name: 'experience', label: 'Years of experience', max: 50 }, { name: 'location', label: 'Location', max: 100 },
        { name: 'availability', label: 'Available', options: ['Open to Offers', 'Immediately', '2 Weeks', '1 Month'] },
        { name: 'jobType', label: 'Type of work you want', max: 40 }, { name: 'salary', label: 'Expected salary', max: 80 },
        { name: 'link', label: 'Portfolio or website', type: 'url', placeholder: 'https://' },
        { name: 'contactEmail', label: 'Contact email', type: 'email', required: true, hint: 'Shown to employers only' },
        { name: 'contactPhone', label: 'Contact phone', type: 'tel', max: 30, hint: 'Shown to employers only' },
        { name: 'workHistory', label: 'Work experience', rows: 4, hint: 'One per line: Job | Company | Years', read: fromLines(WORK) },
        { name: 'education', label: 'Education', rows: 3, hint: 'One per line: Qualification | School | Year', read: fromLines(STUDY) },
        { name: 'consent', label: 'I agree that GamHub Jobs publishes this profile. I can hide or delete it at any time.', type: 'checkbox', required: true, wide: true },
      ]} />
    {profile && <section className="gap"><h3>Who can find you</h3>
      <Form button="Save choices" initial={profile} submit={async (data) => { await talent.setVisibility(data); await reload(); return 'Saved. No new review is needed.'; }}
        fields={[{ name: 'visibility', label: 'Show my profile to', options: [['public', 'Everyone'], ['employers', 'Employers only'], ['hidden', 'Nobody for now']] },
          { name: 'showName', label: 'My name on it', options: [['full', 'Full name'], ['short', 'First name and initial']], hint: 'Employers who may contact you see the full name' }]} /></section>}
    {profile && <PlanPicker type="talent" listing={profile} />}
    {profile && <Action className="link" confirm="Delete your talent profile?" run={async () => { await talent.remove(); await reload(); }}>Delete profile</Action>}
  </>;
}
