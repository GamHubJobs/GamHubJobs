import { Link, useNavigate, useParams } from 'react-router';
import { date } from '../api.js';
import * as applications from '../services/applications.service.js';
import * as companiesApi from '../services/companies.service.js';
import * as jobsApi from '../services/jobs.service.js';
import * as payments from '../services/payments.service.js';
import { Action, Badge, Empty, Form, Load, Page, label } from '../ui.jsx';
import { PlanPicker } from './plans.jsx';

export const JOB_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Freelance', 'Internship', 'Remote'];
const PLAN = { free: 'Free', premium30: 'Standard', premium60: 'Premium' };

export const Employer = () => (
  <Page title="Hiring" actions={<Link className="btn gold" to="/employer/post">Post a job</Link>}>
    <section><h2>Your jobs</h2>
      <Load from={jobsApi.mine}>{({ items }, reload) => items.length ? <div className="stack">{items.map((j) => (
        <article key={j.id} className="card">
          <div className="row between"><h3><Link to={`/job/${j.slug}`}>{j.title}</Link></h3><Badge value={j.status === 'approved' && !j.open ? 'ended' : j.status} /></div>
          <p className="muted">{PLAN[j.plan]} · Apply by {date(j.deadline)}{j.expiresAt && ` · Listed until ${date(j.expiresAt)}`}</p>
          {j.reviewNote && <p className="notice">{j.reviewNote}</p>}
          {j.changeNote && <p className="notice">Your changes were not approved: {j.changeNote}</p>}
          {j.change && <p className="notice">Your changes are being reviewed. Until then the old text stays up. <Action className="link" run={async () => { await jobsApi.cancelChange(j.id); await reload(); }}>Take them back</Action></p>}
          <div className="row">
            <Link className="btn ghost" to={`/employer/jobs/${j.id}`}>Applicants ({j.applications})</Link>
            {j.status !== 'closed' && <Link className="btn ghost" to={`/employer/jobs/${j.id}/edit`}>Edit</Link>}
            {j.status !== 'closed' && <Action confirm="Close this job? Its page stays up and says it is closed. This cannot be undone." run={async () => { await jobsApi.close(j.id); await reload(); }}>Close job</Action>}
            <Action className="btn danger" confirm={`Delete "${j.title}"? Its page and link stop working, and applicants see it as ended. A paid post is not given back. This cannot be undone.`} run={async () => { await jobsApi.remove(j.id); await reload(); }}>Delete</Action>
          </div>
        </article>
      ))}</div> : <Empty title="No jobs yet">Your first job post is free.</Empty>}</Load>
    </section>
    <section><h2>Your company page</h2>
      <Load from={companiesApi.mine}>{({ items }, reload) => <div className="card"><CompanyForm company={items[0]} reload={reload} /></div>}</Load>
    </section>
    <section><h2>Job post plans</h2>
      <Load from={payments.mine}>{({ credits }) => credits.filter((c) => c.left > 0).map((c, i) => <p key={i} className="notice ok">{c.left} of {c.total} {PLAN[c.plan]} posts left{c.expiresAt && `, until ${date(c.expiresAt)}`}</p>)}</Load>
      <PlanPicker type="job" />
    </section>
  </Page>
);

function CompanyForm({ company, reload }) {
  return <>
    {company && <p className="row"><Badge value={company.status} />{company.status === 'approved' && <Link to={`/company/${company.slug}`}>View it</Link>}{company.expiresAt && <span className="muted">Until {date(company.expiresAt)}</span>}</p>}
    {company?.reviewNote && <p className="notice">{company.reviewNote}</p>}
    {company?.status === 'approved' && <p className="muted">After you save changes, the page is hidden until we review it again.</p>}
    <Form button={company ? 'Save and send for review' : 'Add company'} initial={company}
      submit={async (data) => { await (company ? companiesApi.update(company.id, data) : companiesApi.create(data)); await reload(); return 'Sent for review.'; }}
      fields={[
        { name: 'name', label: 'Company name', required: true, min: 2, max: 100 }, { name: 'industry', label: 'Industry', required: true, max: 80 },
        { name: 'description', label: 'About the company', rows: 5, required: true, min: 50, max: 4000, hint: 'At least 50 characters' },
        { name: 'location', label: 'Location', required: true, max: 100 }, { name: 'email', label: 'Public email', type: 'email', required: true },
        { name: 'phone', label: 'Public phone', type: 'tel', max: 30 }, { name: 'website', label: 'Website', type: 'url', placeholder: 'https://' },
        { name: 'size', label: 'Number of staff', max: 40 }, { name: 'founded', label: 'Year founded', max: 4 },
      ]} />
    {company && <PlanPicker type="company" listing={company} />}
    {company && <p><Action className="btn danger" confirm={`Delete the company page "${company.name}"? Your jobs stay, under the same company name. What is left of a paid plan is not given back. This cannot be undone.`} run={async () => { await companiesApi.remove(company.id); await reload(); }}>Delete company page</Action></p>}
  </>;
}

export function JobForm() {
  const { id } = useParams();
  return (
    <Page title={id ? 'Edit job' : 'Post a job'} intro="We review every job before it goes live.">
      <Load from={companiesApi.mine}>{({ items: companies }) => (
        <Load from={jobsApi.mine}>{({ items: jobs }) => (
          <Load from={payments.mine}>{({ credits }) => {
            const job = id && jobs.find((j) => j.id === id);
            if (id && !job) return <Empty title="Job not found"><Link to="/employer">Back to your jobs</Link></Empty>;
            return <JobFields job={job} companies={companies} credits={credits} />;
          }}</Load>
        )}</Load>
      )}</Load>
    </Page>
  );
}

function JobFields({ job, companies, credits }) {
  const navigate = useNavigate();
  const now = new Date();
  const left = (plan) => credits.filter((c) => c.plan === plan && (!c.expiresAt || new Date(c.expiresAt) > now)).reduce((n, c) => n + c.left, 0);
  const plans = job ? [[job.plan, PLAN[job.plan]]]
    : [['free', 'Free: one post, 7 days'], ...['premium30', 'premium60'].filter(left).map((p) => [p, `${PLAN[p]}: 30 days (${left(p)} left)`])];
  const text = job && { ...job, ...job.change }; // continue with changes that are still waiting
  const initial = job ? { ...text, deadline: text.deadline?.slice(0, 10) } : { companyName: companies[0]?.name, companyId: companies[0]?.id };
  return <>
    {job?.status === 'approved' && <p className="notice">This job is live. It stays as it is until we have reviewed your changes.</p>}
    <Form button={job ? 'Save and send for review' : 'Send for review'} initial={initial}
      submit={async (data) => { await (job ? jobsApi.update(job.id, data) : jobsApi.create(data)); navigate('/employer'); }}
      fields={[
        { name: 'title', label: 'Job title', required: true, min: 3, max: 120, wide: true },
        { name: 'companyName', label: 'Company name', required: true, max: 100 },
        { name: 'companyId', label: 'Link to your company page', options: [['', 'No'], ...companies.map((c) => [c.id, c.name])], omitEmpty: true },
        { name: 'contactEmail', label: 'Contact email', type: 'email', required: true, hint: 'For GamHub Jobs only, not shown publicly' },
        { name: 'location', label: 'Location', required: true, max: 100 }, { name: 'category', label: 'Field of work', required: true, max: 60 },
        { name: 'type', label: 'Job type', options: JOB_TYPES },
        { name: 'salary', label: 'Salary', max: 80 }, { name: 'experience', label: 'Experience needed', max: 120 },
        { name: 'description', label: 'About the job', rows: 8, required: true, min: 100, max: 5000, hint: 'At least 100 characters' },
        { name: 'requirements', label: 'Requirements', rows: 5, max: 3000 }, { name: 'perks', label: 'Benefits', rows: 3, max: 1000 },
        { name: 'deadline', label: 'Apply by', type: 'date', required: true }, { name: 'plan', label: 'Plan', options: plans },
      ]} />
    {!job && <p className="muted">Need more posts? <Link to="/employer">See job post plans</Link></p>}
  </>;
}

const NEXT = ['reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected'];
/** The CV link with what is known about the file. A file that was not scanned is never called safe. */
function CvLine({ a }) {
  if (!a.cvId) return <p className="muted small">The time for opening this CV ended on {date(a.cvUntil)}. Ask the candidate if you still need it.</p>;
  if (!a.cvScan) return <p className="muted small">The candidate has deleted this CV.</p>;
  if (a.cvScan === 'infected') return <p><Badge value="rejected" /> This CV is blocked. The virus scanner found a problem in it.</p>;
  return <p className="row"><a href={applications.cvUrl(a.cvId)}>Download CV</a>
    <span className="muted small">{a.cvScan === 'clean' ? `Virus scan found nothing${a.cvScannedAt ? `, ${date(a.cvScannedAt)}` : ''}.` : 'This CV has not been checked for viruses. Open it with care.'}{a.cvUntil && ` You can open it until ${date(a.cvUntil)}.`}</span></p>;
}

export function Applicants() {
  return <Load from={applications.received} args={[useParams().id]}>{({ job, items }, reload) => (
    <Page title={`Applicants for ${job.title}`} intro={`${items.length} ${items.length === 1 ? 'application' : 'applications'}`} actions={<Link className="btn ghost" to="/employer">Back</Link>}>
      {items.length ? <div className="stack">{items.map((a) => (
        <article key={a.id} className="card">
          <div className="row between"><h3>{a.candidate?.name ?? 'Deleted account'}</h3><Badge value={a.status} /></div>
          {a.candidate && <p className="row"><a href={`mailto:${a.candidate.email}`}>{a.candidate.email}</a>{a.candidate.phone && <a href={`tel:${a.candidate.phone}`}>{a.candidate.phone}</a>}</p>}
          {a.candidate && <CvLine a={a} />}
          {a.coverLetter && <details><summary>Cover letter</summary><p className="prose">{a.coverLetter}</p></details>}
          {a.history.length > 1 && <details><summary>History and notes</summary><ol className="steps">{a.history.map((h, i) => <li key={i}>{label(h.status)} <span className="muted small">{date(h.at)}</span>{h.note && <p className="prose">{h.note}</p>}</li>)}</ol></details>}
          <Form key={a.history.length} button="Update" initial={{ status: NEXT.includes(a.status) ? a.status : 'reviewing' }}
            submit={async (data) => { await applications.setStatus(a.id, data); await reload(); }}
            fields={[{ name: 'status', label: 'New status', options: NEXT.map((s) => [s, label(s)]) }, { name: 'note', label: 'Private note', max: 1000, hint: 'The candidate sees the status, not the note' }]} />
        </article>
      ))}</div> : <Empty title="No applications yet">You will get a notification when someone applies.</Empty>}
    </Page>
  )}</Load>;
}
