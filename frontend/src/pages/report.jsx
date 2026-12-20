import { useState } from 'react';
import { date } from '../api.js';
import * as reports from '../services/reports.service.js';
import { Action, Badge, Empty, Form, Load, Pager, SignInLink, useAuth } from '../ui.jsx';

const REASON = Object.fromEntries(reports.REASONS);
const reasonField = { name: 'reason', label: 'What is wrong?', required: true, options: [['', 'Choose one'], ...reports.REASONS] };
const detailsField = { name: 'details', label: 'Details (optional)', rows: 3, max: 1000, hint: 'What should we check? Up to 1000 characters.' };

/** "Report this listing", under a job, company page or talent profile. Our team reviews every report. */
export function ReportListing({ type, listing }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState('');
  if (done) return <p className="notice ok small" role="status">{done}</p>;
  if (!open) return <button type="button" className="link small" onClick={() => setOpen(true)}>Report this listing</button>;
  if (!user) return <p className="small">Please sign in to report a listing. <SignInLink>Sign in</SignInLink></p>;
  return <section className="card"><h2>Report this listing</h2>
    <Form button="Send report" fields={[reasonField, detailsField]}
      submit={async (data) => { await reports.create({ targetType: type, targetId: listing.id, ...data }); setDone('Thank you. Our team will look at it. You can see your report under Account.'); }} />
    <button type="button" className="link small" onClick={() => setOpen(false)}>Cancel</button>
  </section>;
}

/** The person's own reports, under Account. Open ones can be changed or taken back. */
export function MyReports() {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  return <section className="card"><h2>Your reports</h2>
    <Load from={reports.mine} args={[{ page }]}>{(data, reload) => data.items.length ? <>
      <ul className="list">{data.items.map((r) => <li key={r.id} className="stack">
        <div className="row between"><span><strong>{r.targetName}</strong> · {REASON[r.reason]} · {date(r.createdAt)}</span><Badge value={r.status} /></div>
        {r.details && <p className="muted small">{r.details}</p>}
        {r.note && <p className="small">Our answer: {r.note}</p>}
        {r.status === 'open' && (editing === r.id
          ? <Form button="Save" initial={r} fields={[reasonField, detailsField]} submit={async (d) => { await reports.update(r.id, d); setEditing(null); await reload(); }} />
          : <div className="row"><button type="button" className="btn ghost" onClick={() => setEditing(r.id)}>Change</button>
            <Action confirm="Take back this report?" run={async () => { await reports.remove(r.id); await reload(); }}>Take back</Action></div>)}
      </li>)}</ul>
      <Pager {...data} go={setPage} />
    </> : <Empty title="No reports">If a listing looks wrong or like a scam, use "Report this listing" on its page.</Empty>}</Load>
  </section>;
}
