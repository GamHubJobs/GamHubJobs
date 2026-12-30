// Homepage: every figure and row comes from the open jobs on the site right now.
import { render } from 'preact';
import { type Job, allCounts, byDeadline, lists, onJobs, openTotal, place, plural } from './bridge';
import { FIELD_ICONS, ICONS } from './icons';
import { AppLink, Due, noConnection, Problem } from './parts';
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
  const state = lists() ? lists().listState('jobs') : 'here';   // "none" is only said when the list has really arrived
  if (closing.length || state !== 'busy') {
    if (list.querySelector('.row-skel')) list.textContent = '';
    list.removeAttribute('aria-busy');
    render(closing.length ? closing.map((j) => <Row key={j.id} job={j} />)
      : state === 'failed' ? <li><Problem error={noConnection} title="The jobs could not be loaded" retry={() => { lists().load('jobs').then(() => { draw(); document.dispatchEvent(new CustomEvent('ghj:jobs')); }); }} /></li>
      : <li class="home-none">No open jobs with a deadline right now. New ones are added every week.</li>, list);
  }
  at('features').hidden = !jobs.length && state === 'failed';   // two headings with nothing under them
  at('home-count').textContent = state === 'here' ? `All ${plural(openTotal(), 'open job')}` : 'All jobs';

  render(allCounts('cat', (j) => j.category).slice(0, 10).map(([name, n]) =>
    <li key={name}><AppLink href={`/job-search?cat=${encodeURIComponent(name)}`} go={() => searchFor({ cat: name })}><svg class="icon home-cat-icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: FIELD_ICONS[name] || ICONS.briefcase }} /><span>{name}</span><b>{n}</b></AppLink></li>), at('home-cats'));

  const hiring = allCounts('company', (j) => j.company).slice(0, 6);
  render(hiring.map(([name, n]) => {
    const job = jobs.find((j) => j.company === name);
    const open = () => job?.companyId ? openCompanyProfile(job.companyId) : searchFor({ q: name });
    return <li key={name}><AppLink href={job?.companyId ? `/company/${encodeURIComponent(job.companyId)}` : `/job-search?q=${encodeURIComponent(name)}`} go={open}>
      <span class="home-logo" dangerouslySetInnerHTML={{ __html: getCompanyLogoHTML(name, 36, 'js-logo') }} /><span>{name}</span><b>{plural(n, 'job')}</b></AppLink></li>;
  }), at('home-companies'));

  const loc = at('home-loc') as HTMLSelectElement;
  if (!loc.value) { loc.length = 1; for (const [name, n] of allCounts('loc', place)) loc.add(new Option(`${name} (${n})`, name)); }
}

export function start() {
  draw();
  // The jobs can arrive before or after this moment; the ones that close first may not be in the first page.
  let asked = false;
  const arrived = () => {
    draw();
    if (asked || currentView !== 'landing' || !lists()?.jobNumbers()) return;
    asked = true;
    lists().fetchJobs({ sort: 'closing' }, 5).then(draw, () => { asked = false; });
  };
  onJobs(arrived);
  document.addEventListener('ghj:view', arrived);
  lists()?.load('jobs').then(arrived);
  at('home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement);
    searchFor({ q: String(f.get('q') || '').trim(), loc: String(f.get('loc') || '') });
  });
}
