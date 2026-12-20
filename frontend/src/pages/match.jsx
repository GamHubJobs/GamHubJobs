import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import * as jobsApi from '../services/jobs.service.js';
import * as savedJobs from '../services/savedJobs.service.js';
import { useSavedJobs } from '../saved-jobs.jsx';
import { careerPath, matchJobs } from '../site/match.js';
import { Empty, Form, Page, useAuth, useLoad } from '../ui.jsx';
import { JobCard } from './public.jsx';
import { JOB_TYPES } from './employer.jsx';
import { GRID } from '../layout.js';

const KEY = 'ghj_ss_last_prefs'; // the website remembers the same choices
const last = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : undefined; } catch { return undefined; } };
const LEVELS = [['', 'Any'], ['0', 'Entry level (0 to 1 year)'], ['1', 'Junior (1 to 3 years)'], ['2', 'Middle (3 to 5 years)'], ['3', 'Senior (5 to 8 years)'], ['4', 'Lead or manager (8 years or more)']];
const PLACES = ['Banjul', 'Serrekunda', 'Bakau', 'Fajara', 'Kololi', 'Kairaba Avenue', 'Brikama', 'Kanifing', 'Lamin', 'Basse', 'Remote'];

/** Every open job, up to 300. They are compared on the device, so nobody's wishes are sent to us. */
async function allJobs() {
  const jobs = [];
  for (let page = 1; page <= 6; page++) {
    const r = await jobsApi.list({ limit: 50, page });
    jobs.push(...r.items);
    if (page >= r.pages) break;
  }
  return jobs;
}

function Match({ job, score, matchedSkills, missingSkills }) {
  return <JobCard job={job}>
    <p><strong>{score}% match</strong></p>
    {matchedSkills.length > 0 && <p className="small">You have: {matchedSkills.join(', ')}</p>}
    {missingSkills.length > 0 && <p className="small muted">Not mentioned in this job: {missingSkills.join(', ')}</p>}
  </JobCard>;
}

export function JobMatch() {
  const [result, setResult] = useState(null);
  const { data } = useLoad(jobsApi.filters);
  const path = result && careerPath(result.fits[0]?.job.category);
  return (
    <Page title="Find jobs that fit you" intro="Tell us what you are looking for. We compare it with every open job. Your answers stay on this device.">
      {data && <section className="card"><Form button="Show my matches" initial={last()}
        submit={async (wishes) => {
          if (!Object.values(wishes).some(Boolean)) throw new Error('Fill in at least one field.');
          try { localStorage.setItem(KEY, JSON.stringify(wishes)); } catch { /* private mode */ }
          setResult(matchJobs(await allJobs(), wishes));
        }}
        fields={[
          { name: 'skills', label: 'Your skills', max: 300, wide: true, hint: 'Separate with commas. This counts most', placeholder: 'Excel, customer service, driving' },
          { name: 'title', label: 'Job you want', max: 100, placeholder: 'Accountant' },
          { name: 'industry', label: 'Field of work', options: [['', 'Any'], ...data.categories] },
          { name: 'location', label: 'Place', options: [['', 'Anywhere'], ...PLACES] },
          { name: 'experience', label: 'Your experience', options: LEVELS },
          { name: 'type', label: 'Job type', options: [['', 'Any'], ...JOB_TYPES] },
        ]} /></section>}
      {result && <section aria-live="polite">
        <h2>{result.fits.length ? `Best matches (${result.fits.length})` : 'No close matches today'}</h2>
        {result.fits.length ? <div className={GRID}>{result.fits.map((m) => <Match key={m.job.id} {...m} />)}</div>
          : <Empty title="Nothing fits well yet">Try fewer wishes, or <Link to="/jobs">look at every open job</Link>.</Empty>}
      </section>}
      {result?.maybe.length > 0 && <section><h2>Also worth a look</h2><div className={GRID}>{result.maybe.map((m) => <Match key={m.job.id} {...m} />)}</div></section>}
      {path && <section className="card"><h2>Where this can lead</h2><p>{path.join(' → ')}</p><p><Link to="/career-guide">Plan it in the career guide</Link></p></section>}
    </Page>
  );
}

export function SavedJobsPage() {
  const { slugs } = useSavedJobs();
  return (
    <Page title="Saved jobs" actions={<Link className="btn gold" to="/jobs">Find jobs</Link>}>
      {slugs && <SavedList slugs={slugs} />}
    </Page>
  );
}
/** Jobs saved on this device, for people who are not signed in. A job that no longer exists is left out. */
const fromDevice = async (slugs) => (await Promise.all(slugs.map((s) => jobsApi.bySlug(s).then((r) => r.job, () => null)))).filter(Boolean);
function SavedList({ slugs }) {
  const { user } = useAuth();
  const [jobs, setJobs] = useState(null); const [error, setError] = useState('');
  useEffect(() => {
    (user ? savedJobs.list().then((r) => r.items) : fromDevice(slugs)).then(setJobs, (err) => setError(err.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A job stays on screen after "Saved" is switched off, so a wrong tap can be undone
  if (error) return <p className="notice error" role="alert">{error}</p>;
  if (!jobs) return <p className="muted" role="status">Loading…</p>;
  if (!jobs.length) return <Empty title="No saved jobs yet">Choose “Save” on any job to find it here again.</Empty>;
  return <div className={GRID}>{jobs.map((job) => <JobCard key={job.id} job={job} />)}</div>;
}
