import { useState } from 'react';
import { Link } from 'react-router';
import { date } from '../api.js';
import * as admin from '../services/admin.service.js';
import { REASONS } from '../services/reports.service.js';
import { Badge, Empty, Form, Load, Pager, label } from '../ui.jsx';
import { GRID, STATS } from '../layout.js';

const MONTH = (key) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const REASON = Object.fromEntries(REASONS);
const TREND = [['jobsPosted', 'Jobs posted'], ['jobsApproved', 'Jobs approved'], ['applications', 'Applications'], ['hires', 'Hires'], ['newCandidates', 'New candidates'], ['newEmployers', 'New employers']];

/** A bar chart: each bar is the width of its share of the largest value, and the number is always written too. */
function Bars({ rows }) {
  const max = Math.max(1, ...rows.map(([, , n]) => n));
  return <ul className="bars tw:grid tw:gap-2">{rows.map(([key, name, n]) => (
    <li key={key} className="tw:grid tw:grid-cols-[6rem_1fr_2.5rem] tw:sm:grid-cols-[8rem_1fr_3rem] tw:gap-2.5 tw:items-center">
      <span>{name}</span>
      <span className="tw:block tw:h-3 tw:rounded tw:overflow-hidden tw:bg-(--line) tw:print:bg-[#ddd]" aria-hidden="true">
        <span className="tw:block tw:h-full tw:bg-(--gold) tw:print:bg-[#555] tw:[print-color-adjust:exact]" style={{ width: `${Math.round(n / max * 100)}%` }} />
      </span>
      <span className="tw:text-right tw:tabular-nums">{n}</span>
    </li>))}</ul>;
}

function toCsv(s) {
  const rows = [['Month', ...TREND.map(([, name]) => name)], ...s.trend.map((m) => [m.month, ...TREND.map(([k]) => m[k])]),
    [], ['Outcome', 'Applications'], ...Object.entries(s.outcomes).map(([k, n]) => [label(k), n]),
    [], ['Category', 'Jobs', 'Applications', 'Hired'], ...s.categories.map((c) => [c.category, c.jobs, c.applications, c.hired])];
  return rows.map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
}
function download(s) {
  const url = URL.createObjectURL(new Blob([toCsv(s)], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: `gamhub-jobs-statistics-${s.months}-months.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Recruitment statistics: jobs, applications and outcomes by month, by category and by employer. */
export function Statistics() {
  const [months, setMonths] = useState(6);
  return <Load from={admin.statistics} args={[months]}>{(s) => {
    const t = s.totals;
    return <div className="stack report">
      <div className="row between no-print">
        <label className="inline">Period <select value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          {[3, 6, 12].map((m) => <option key={m} value={m}>Last {m} months</option>)}</select></label>
        <div className="row"><button type="button" className="btn ghost" onClick={() => window.print()}>Print or save as PDF</button>
          <button type="button" className="btn ghost" onClick={() => download(s)}>Download CSV</button></div>
      </div>
      <h2 className="print-only">GamHub Jobs recruitment report, since {date(s.from)}</h2>
      <div className={STATS}>
        <div className="card stat"><strong>{t.jobsApproved}</strong><span>Jobs approved</span></div>
        <div className="card stat"><strong>{t.applications}</strong><span>Applications</span><span className="muted small">{t.applicationsPerJob} per job</span></div>
        <div className="card stat"><strong>{t.hireRate === null ? '–' : `${t.hireRate}%`}</strong><span>Hire rate</span><span className="muted small">Of applications with a final answer</span></div>
        <div className="card stat"><strong>{t.daysToHire === null ? '–' : t.daysToHire}</strong><span>Days from applying to hire</span><span className="muted small">Average</span></div>
      </div>

      <section className="card"><h3>Month by month</h3>
        <div className="table-wrap"><table className="figures"><thead><tr><th scope="col">Month</th>{TREND.map(([k, name]) => <th key={k} scope="col">{name}</th>)}</tr></thead>
          <tbody>{s.trend.map((m) => <tr key={m.month}><th scope="row">{MONTH(m.month)}</th>{TREND.map(([k]) => <td key={k}>{m[k]}</td>)}</tr>)}</tbody></table></div>
        <h4>Applications each month</h4>
        <Bars rows={s.trend.map((m) => [m.month, MONTH(m.month), m.applications])} />
      </section>

      <div className={GRID}>
        <section className="card"><h3>Application outcomes</h3>
          <Bars rows={Object.entries(s.outcomes).map(([k, n]) => [k, label(k), n])} />
        </section>
        <section className="card"><h3>Reports about listings</h3>
          <table><tbody>{Object.entries(s.reports).map(([k, n]) => <tr key={k}><th scope="row">{REASON[k]}</th><td>{n}</td></tr>)}</tbody></table>
        </section>
      </div>

      <section className="card"><h3>By job category</h3>{s.categories.length
        ? <div className="table-wrap"><table className="figures"><thead><tr><th scope="col">Category</th><th scope="col">Jobs</th><th scope="col">Applications</th><th scope="col">Hired</th></tr></thead>
          <tbody>{s.categories.map((c) => <tr key={c.category}><th scope="row">{c.category}</th><td>{c.jobs}</td><td>{c.applications}</td><td>{c.hired}</td></tr>)}</tbody></table></div>
        : <p className="muted">No jobs approved in this period.</p>}</section>

      <section className="card"><h3>Employers with the most applications</h3>{s.employers.length
        ? <div className="table-wrap"><table className="figures"><thead><tr><th scope="col">Employer</th><th scope="col">Applications</th><th scope="col">Hired</th></tr></thead>
          <tbody>{s.employers.map((e) => <tr key={e.company}><th scope="row">{e.company}</th><td>{e.applications}</td><td>{e.hired}</td></tr>)}</tbody></table></div>
        : <p className="muted">No applications in this period.</p>}</section>
    </div>;
  }}</Load>;
}

/** Listings people reported. An administrator dismisses the report, or resolves it and can take the listing down. */
export function ReportedContent() {
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  return <>
    <label className="inline">Status <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
      {[['open', 'Waiting for a decision'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
    <Load from={admin.reports} args={[{ status, page }]}>{(data, reload) => data.items.length ? <>
      <div className="stack">{data.items.map((r) => <article key={r.id} className="card">
        <div className="row between"><h3>{r.link ? <Link to={r.link}>{r.targetName}</Link> : r.targetName}</h3><Badge value={r.status} /></div>
        <p>{REASON[r.reason]} · {label(r.targetType)} · {date(r.createdAt)}{r.openReports > 1 && <strong> · {r.openReports} open reports about it</strong>}</p>
        {r.details && <p className="prose">{r.details}</p>}
        <p className="muted small">The listing is {r.listingStatus === 'deleted' ? 'deleted' : label(r.listingStatus)}.</p>
        {r.note && <p className="small">Decision: {r.note}</p>}
        {r.status === 'open' && <Form button="Save decision" submit={async (d) => { await admin.decideReport(r.id, d); await reload(); }}
          fields={[{ name: 'status', label: 'Decision', required: true, options: [['resolved', 'The report is right'], ['dismissed', 'Nothing wrong']] },
            { name: 'takeDown', label: 'Take the listing down now. Its owner is told why and can correct it.', type: 'checkbox', wide: true },
            { name: 'note', label: 'Reason', required: true, min: 3, max: 1000, rows: 2, hint: 'The owner sees this if the listing is taken down.' }]} />}
      </article>)}</div>
      <Pager {...data} go={setPage} />
    </> : <Empty title="No reports here" />}</Load>
  </>;
}
/** On the overview: a way to the reports waiting for a decision. */
export const ReviewLink = ({ n }) => n ? <Link className="btn ghost" to="/admin?tab=reported">{n} reported listing{n === 1 ? '' : 's'} to review</Link> : null;
