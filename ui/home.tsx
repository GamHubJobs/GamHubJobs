// Homepage: every figure and row comes from the open jobs on the site right now.
import { render } from 'preact';
import { type Job, byDeadline, onJobs, place, plural, tally } from './bridge';
import { AppLink, Due } from './parts';
import { searchFor } from './search-link';

const at = (id: string) => document.getElementById(id)!;

function Row({ job }: { job: Job }) {
  return <li><AppLink class="home-row" href={`/job/${encodeURIComponent(job.id)}`} go={() => openJobPage(job)}>
    <Due job={job} /><span class="home-row-main"><strong>{job.title}</strong><span>{job.company}, {place(job)}</span></span>
  </AppLink></li>;
}

function draw() {
  const jobs = ghjOpenJobs();
  const closing = jobs.filter((j) => ghjDeadlineInfo(j)).sort(byDeadline).slice(0, 5);
  const list = at('home-closing');
  if (list.querySelector('.row-skel')) list.textContent = '';
  list.removeAttribute('aria-busy');
  render(closing.length ? closing.map((j) => <Row key={j.id} job={j} />)
    : <li class="home-none">No open jobs with a deadline right now. New ones are added every week.</li>, list);
  at('home-count').textContent = `All ${plural(jobs.length, 'open job')}`;

  render(tally(jobs, (j) => j.category).slice(0, 10).map(([name, n]) =>
    <li key={name}><AppLink href={`/job-search?cat=${encodeURIComponent(name)}`} go={() => searchFor({ cat: name })}><span>{name}</span><b>{n}</b></AppLink></li>), at('home-cats'));

  const hiring = tally(jobs, (j) => j.company).slice(0, 6);
  render(hiring.map(([name, n]) => {
    const job = jobs.find((j) => j.company === name)!;
    const open = () => job.companyId ? openCompanyProfile(job.companyId) : searchFor({ q: name });
    return <li key={name}><AppLink href={job.companyId ? `/company/${encodeURIComponent(job.companyId)}` : `/job-search?q=${encodeURIComponent(name)}`} go={open}>
      <span class="home-logo" dangerouslySetInnerHTML={{ __html: getCompanyLogoHTML(name, 36, 'js-logo') }} /><span>{name}</span><b>{plural(n, 'job')}</b></AppLink></li>;
  }), at('home-companies'));

  const loc = at('home-loc') as HTMLSelectElement;
  if (loc.options.length < 2) for (const [name, n] of tally(jobs, place)) loc.add(new Option(`${name} (${n})`, name));
}

export function start() {
  draw();
  onJobs(draw);
  at('home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    searchFor({ q: String(f.get('q') || '').trim(), loc: String(f.get('loc') || '') });
  });
}
