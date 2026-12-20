import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { date, money } from '../api.js';
import * as admin from '../services/admin.service.js';
import { Action, Badge, Empty, Form, Load, Page, Pager, label } from '../ui.jsx';
import { JOB_TYPES } from './employer.jsx';
import { ReportedContent, ReviewLink, Statistics } from './statistics.jsx';
import { GRID, STATS } from '../layout.js';

const TABS = { report: 'Overview', statistics: 'Statistics', reported: 'Reported content', listings: 'Listings', changes: 'Job changes', payments: 'Payments', users: 'Users', policies: 'Policies', audit: 'Activity log' };

export function Admin() {
  const [params, setParams] = useSearchParams();
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'report';
  const View = { report: Report, statistics: Statistics, reported: ReportedContent, listings: Listings, changes: JobChanges, payments: Payments, users: Users, policies: Policies, audit: Audit }[tab];
  return (
    <Page title="Administration" actions={<Link className="btn gold" to="/admin/jobs/new">Add a job</Link>}>
      <nav className="tabs" aria-label="Administration">{Object.entries(TABS).map(([key, name]) => (
        <button key={key} className={key === tab ? 'btn gold' : 'btn ghost'} aria-current={key === tab ? 'page' : undefined} onClick={() => setParams({ tab: key })}>{name}</button>
      ))}</nav>
      <View key={tab} />
    </Page>
  );
}

/** A list with pages. Children receive one item and a reload function. */
function Paged({ from, params = {}, none, children }) {
  const [page, setPage] = useState(1);
  return <Load from={from} args={[{ ...params, page }]}>{(data, reload) => data.items.length
    ? <><div className="stack">{data.items.map((item) => children(item, reload))}</div><Pager {...data} go={setPage} /></>
    : <Empty title={none} />}</Load>;
}
const Choice = ({ name, value, set, options }) => (
  <label className="inline">{name} <select value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
);

const Stat = ({ name, value, note }) => <div className="card stat"><strong>{value}</strong><span>{name}</span>{note && <span className="muted small">{note}</span>}</div>;
const Counts = ({ title, data }) => (
  <div className="card"><h3>{title}</h3>{Object.keys(data).length
    ? <table><tbody>{Object.entries(data).map(([k, n]) => <tr key={k}><th scope="row">{k === 'approved' ? 'Approved, including ended' : label(k)}</th><td>{n}</td></tr>)}</tbody></table> : <p className="muted">None yet</p>}</div>
);
const Report = () => <Load from={admin.overview}>{(r) => <>
  <ReviewLink n={r.openReports} />
  <div className={STATS}>
    <Stat name="Open jobs" value={r.openJobs} note={`${r.jobs.pending ?? 0} waiting for review, ${r.jobChanges} changed`} />
    <Stat name="New users, 30 days" value={r.last30Days.users} />
    <Stat name="Applications, 30 days" value={r.last30Days.applications} />
    <Stat name="Payments received" value={r.payments.paid ? money(r.payments.total) : 'None'} note={`${r.payments.pending} waiting for payment`} />
  </div>
  <div className={GRID}>
    <Counts title="Users" data={r.users} /><Counts title="Applications" data={r.applications} />
    <Counts title="Jobs" data={r.jobs} /><Counts title="Companies" data={r.companies} /><Counts title="Talent profiles" data={r.talent} />
  </div>
</>}</Load>;

const TYPES = [['job', 'Jobs'], ['company', 'Companies'], ['talent', 'Talent profiles']];
const STATUSES = [['pending', 'In review'], ['approved', 'Live'], ['rejected', 'Rejected'], ['closed', 'Closed']];
function Listings() {
  // Kept in the address, so going back from a job returns to the same list.
  const [params, setParams] = useSearchParams();
  const type = TYPES.some(([t]) => t === params.get('type')) ? params.get('type') : 'job';
  const status = STATUSES.some(([s]) => s === params.get('status')) ? params.get('status') : 'pending';
  const go = (change) => setParams({ tab: 'listings', type, status, ...change });
  return <>
    <div className="row">
      <Choice name="Show" value={type} set={(v) => go({ type: v })} options={TYPES} />
      <Choice name="Status" value={status} set={(v) => go({ status: v })} options={STATUSES} />
    </div>
    <Paged key={type + status} from={(params) => admin.listings(type, params)} params={{ status }} none="Nothing here">{(d, reload) => {
      const review = async (body) => { await admin.review(type, d.id, { ...body, seen: d.updatedAt }); await reload(); };
      return (
        <article key={d.id} className="card">
          <div className="row between"><h3>{d.title ?? d.name}</h3><Badge value={type === 'job' && d.status === 'approved' && !d.open ? 'ended' : d.status} /></div>
          <p className="muted">{[d.companyName ?? (d.title && d.name), d.location, d.category ?? d.industry, d.ours ? 'Added by GamHub Jobs' : `Plan: ${d.plan}`, d.deadline && `Apply by ${date(d.deadline)}`, `${d.ours ? 'Added' : 'Sent'} ${date(d.createdAt)}`].filter(Boolean).join(' · ')}</p>
          <details><summary>Read everything</summary>
            {['description', 'summary', 'requirements', 'perks', 'salary', 'applyInfo', 'applyUrl', 'website', 'link', 'contactEmail', 'contactPhone', 'email', 'phone'].filter((k) => d[k]).map((k) => <p key={k} className="prose"><strong>{k}:</strong> {d[k]}</p>)}
          </details>
          {['pending', 'rejected'].includes(d.status) && <Action className="btn gold" run={() => review({ decision: 'approve' })}>Approve</Action>}
          {d.ours && <div className="row">
            <Link className="btn ghost" to={`/admin/jobs/${d.id}`}>Edit</Link><Link className="btn ghost" to={`/job/${d.slug}`}>View</Link>
            {['approved', 'closed'].includes(d.status) && <Action confirm={d.status === 'approved' ? 'Close this job? Its page stays, but nobody can apply.' : undefined}
              run={async () => { await admin.reopenOurJob(d.id, { open: d.status === 'closed' }); await reload(); }}>{d.status === 'closed' ? 'Open again' : 'Close job'}</Action>}
          </div>}
          {!d.ours && ['pending', 'approved'].includes(d.status) && <details><summary>Reject</summary>
            <Form button="Reject" submit={(data) => review({ decision: 'reject', ...data })} fields={[{ name: 'note', label: 'Reason (the owner sees this)', required: true, max: 500, wide: true }]} /></details>}
        </article>
      );
    }}</Paged>
  </>;
}

const TEXT = { title: 'Title', companyName: 'Employer', location: 'Location', category: 'Field', type: 'Type', salary: 'Salary', experience: 'Experience', description: 'About the job', requirements: 'Requirements',
  perks: 'Benefits', applyInfo: 'How to apply', applyUrl: 'Link', deadline: 'Apply by', contactEmail: 'Contact email' };
/** New text for live jobs: the old and the new of everything that differs. */
const JobChanges = () => <Paged from={admin.jobChanges} none="No changes to review">{(d, reload) => {
  const review = async (body) => { await admin.decideJobChange(d.id, { ...body, seen: d.changeAt }); await reload(); };
  const shown = (o, k) => (k === 'deadline' ? date(o[k]) : o[k]) || 'Empty';
  const different = Object.keys(TEXT).filter((k) => shown(d, k) !== shown(d.change, k));
  return (
    <article key={d.id} className="card">
      <div className="row between"><h3><Link to={`/job/${d.slug}`}>{d.title}</Link></h3><span className="muted">Changed {date(d.changeAt)}</span></div>
      {d.companyId !== d.change.companyId && <p>The link to a company page changes.</p>}
      {different.length ? different.map((k) => <div key={k}><strong>{TEXT[k]}</strong><p className="prose muted">Now: {shown(d, k)}</p><p className="prose">New: {shown(d.change, k)}</p></div>) : <p className="muted">The text is the same.</p>}
      <Action className="btn gold" run={() => review({ decision: 'approve' })}>Approve changes</Action>
      <details><summary>Reject</summary><Form button="Reject" submit={(data) => review({ decision: 'reject', ...data })} fields={[{ name: 'note', label: 'Reason (the owner sees this)', required: true, max: 500, wide: true }]} /></details>
    </article>
  );
}}</Paged>;

/** Adds or changes a job that GamHub Jobs lists itself. */
export function OurJob() {
  const { id } = useParams();
  return (
    <Page title={id ? 'Edit job' : 'Add a job'} intro={id ? 'Changes show on the website at once.' : 'It goes live as soon as you publish it. Add only jobs you have checked.'}
      actions={<Link className="btn ghost" to={LIVE_JOBS}>Back to live jobs</Link>}>
      <Load from={admin.companyNames}>{({ items }) => id ? <Load from={admin.ourJob} args={[id]}>{({ job }) => <OurJobForm job={job} companies={items} />}</Load> : <OurJobForm companies={items} />}</Load>
    </Page>
  );
}
const LIVE_JOBS = '/admin?tab=listings&type=job&status=approved';

function OurJobForm({ job, companies }) {
  const navigate = useNavigate();
  return <Form button={job ? 'Save changes' : 'Publish job'} initial={job && { ...job, deadline: job.deadline?.slice(0, 10) }}
    submit={async (data) => {
      const saved = await (job ? admin.updateOurJob(job.id, { ...data, seen: job.updatedAt }) : admin.createOurJob(data));
      navigate(`/job/${saved.job.slug}`);
    }}
    fields={[
      { name: 'title', label: 'Job title', required: true, min: 3, max: 120, wide: true },
      { name: 'companyName', label: 'Employer name', required: true, max: 100 },
      { name: 'companyId', label: 'Link to a company page', options: [['', 'No'], ...companies.map((c) => [c.id, c.name])], omitEmpty: true },
      { name: 'location', label: 'Location', required: true, max: 100 }, { name: 'category', label: 'Field of work', required: true, max: 60 },
      { name: 'type', label: 'Job type', options: JOB_TYPES }, { name: 'deadline', label: 'Apply by', type: 'date', hint: 'Without a date it stays open until you close it' },
      { name: 'salary', label: 'Salary', max: 80 }, { name: 'experience', label: 'Experience needed', max: 120 },
      { name: 'description', label: 'About the job', rows: 10, required: true, min: 30, max: 5000 },
      { name: 'requirements', label: 'Requirements', rows: 6, max: 3000 }, { name: 'perks', label: 'Benefits', rows: 3, max: 1000 },
      { name: 'applyInfo', label: 'How to apply', rows: 4, max: 1500, hint: 'Everyone can read this. Fill in this or the link below' },
      { name: 'applyUrl', label: 'Application link', type: 'url', placeholder: 'https://', max: 500, wide: true },
      { name: 'featured', label: 'Show at the top of the list', type: 'checkbox', wide: true },
    ]} />;
}

function Payments() {
  const [status, setStatus] = useState('pending');
  return <>
    <Choice name="Status" value={status} set={setStatus} options={[['pending', 'Waiting for payment'], ['paid', 'Paid'], ['cancelled', 'Cancelled'], ['attention', 'Needs attention']]} />
    <Paged key={status} from={admin.payments} params={{ status }} none="No payments here">{(p, reload) => (
      <article key={p.id} className="card">
        <div className="row between"><h3>{money(p.amount, p.currency)}</h3><span className="muted">{date(p.createdAt)}</span></div>
        <p>{p.user ? `${p.user.name}, ${p.user.email} ${p.user.phone}` : 'Deleted account'} · {p.listingType} plan ({p.plan})</p>
        <p className="muted small">Order {p.id}{p.reference && ` · Reference ${p.reference}`}</p>
        {p.problem && <div className="notice error"><p>{p.problem}</p><Action confirm="Is this solved?" run={async () => { await admin.solvedPayment(p.id); await reload(); }}>Mark as solved</Action></div>}
        {p.status === 'pending' && p.onlineAt && <p>Started on ModemPay {date(p.onlineAt)}. <Action run={async () => { await admin.checkPayment(p.id); await reload(); }}>Ask ModemPay now</Action></p>}
        {p.status === 'pending' && <>
          <Form button="Confirm payment" submit={async (data) => { await admin.confirmPayment(p.id, data); await reload(); }}
            fields={[{ name: 'reference', label: 'Payment reference', required: true, min: 3, max: 100, hint: 'Confirm only after the money has arrived' }]} />
          <Action confirm="Cancel this order?" run={async () => { await admin.cancelPayment(p.id); await reload(); }}>Cancel order</Action>
        </>}
      </article>
    )}</Paged>
  </>;
}

function Users() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  return <>
    <Choice name="Show" value={status} set={setStatus} options={[['', 'Everyone'], ['employers-waiting', 'Employers waiting for approval']]} />
    <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); setQ(new FormData(e.currentTarget).get('q')); }}>
      <input name="q" maxLength={100} placeholder="Name or email" aria-label="Name or email" /><button className="btn gold">Search</button>
    </form>
    <Paged key={q + status} from={admin.users} params={{ q, status }} none="No users found">{(u, reload) => (
      <article key={u.id} className="card row between">
        <div><strong>{u.name}</strong> <Badge value={u.disabled ? 'suspended' : u.role} /><br /><span className="muted">{u.email} · Joined {date(u.createdAt)}{!u.emailVerified && ' · Email not confirmed'}{u.role === 'employer' && ` · ${u.employerApproved ? 'Approved employer' : 'Not approved yet'}`}</span></div>
        {u.role === 'employer' && <Action confirm={u.employerApproved ? `Take away the approval of ${u.email}?` : undefined} run={async () => { await admin.setEmployerApproval(u.id, { approved: !u.employerApproved }); await reload(); }}>{u.employerApproved ? 'Remove approval' : 'Approve employer'}</Action>}
        {u.role !== 'admin' && <Action confirm={u.disabled ? undefined : `Suspend ${u.email}? They will be signed out.`} run={async () => { await admin.setUserStatus(u.id, { disabled: !u.disabled }); await reload(); }}>{u.disabled ? 'Restore' : 'Suspend'}</Action>}
      </article>
    )}</Paged>
  </>;
}

const CONTACT_POLICY = { 'confirmed-email': 'Every employer with a confirmed email', 'approved-employer': 'Employers approved by an administrator', 'approved-job': 'Approved employers with at least one approved job' };
const Policies = () => <Load from={admin.policies}>{({ cvAccessMonths, contactPolicy, scanner, preview: p }) => <div className="stack">
  <p className="muted">These are set by whoever runs the server. docs/PRIVACY.md explains each choice.</p>
  <section className="card"><h2>How long employers can open CVs</h2>
    <p><strong>{cvAccessMonths ? `${cvAccessMonths} months after the job ends` : 'No time limit'}</strong></p>
    <p>{p.applicationsEnded} {p.applicationsEnded === 1 ? 'application is' : 'applications are'} past {p.months} months. {cvAccessMonths ? 'Those CVs are closed to employers.' : `With a ${p.months}-month limit, employers could no longer open those CVs.`} Candidates always keep their own files.</p>
  </section>
  <section className="card"><h2>Who sees talent contact details</h2>
    <p><strong>{CONTACT_POLICY[contactPolicy]}</strong></p>
    <p>Employers with a confirmed email: {p.employers.total}. Approved: {p.employers.approved}. Approved, with an approved job: {p.employers.approvedWithJob}.</p>
  </section>
  <section className="card"><h2>Virus scanner</h2>
    <p><strong>{{ working: 'Working', 'not-answering': 'Not answering: new CVs are refused until it is back', 'not-set-up': 'Not set up: CVs are not scanned' }[scanner.state]}</strong>{scanner.version && <span className="muted"> {scanner.version}</span>}</p>
  </section>
</div>}</Load>;

const Audit = () => (
  <Paged from={admin.audit} none="Nothing recorded yet">{(a) => (
    <p key={a.id} className="log"><span className="muted">{new Date(a.at).toLocaleString('en-GB', { timeZone: 'UTC' })}</span> <strong>{a.action}</strong> by {a.actor ?? 'system'}{a.details && <span className="muted"> {Object.entries(a.details).map(([k, v]) => `${k}: ${v}`).join(', ')}</span>}</p>
  )}</Paged>
);
