// The one place where the TypeScript interface touches the existing site. Data and actions still belong to
// script.js, js/ghj-platform.js and js/ghj-dashboards.js; nothing here talks to Supabase.
export interface Job {
  postedDate?: string; id: string; title: string; company: string; companyId?: string; location: string; category: string; type: string;
  deadline?: string; salary?: string; description: string; logo?: string; created_at?: string; plan?: string;
}
export interface Deadline { days: number; day: number; month: string; at: number; label: string; tone: 'open' | 'soon' | 'closed' }

type Counts = Record<string, number>;
/** One search of a public list, a page at a time (browse() in js/ghj-platform.js). */
export interface Found<T> { items: T[]; total: number; of: number; facets: Record<'cat' | 'type' | 'loc' | 'company', Counts> | null; more: boolean; busy: boolean; failed: boolean; searching: boolean;
  next(): void; retry(): void; stop(): void; redraw(): void }
interface Lists {
  browse(kind: 'jobs', o: { ask: Record<string, unknown>; local(): Job[]; own(): Job[]; before(a: Job, b: Job): boolean; size?: number; wait?: number }, changed: (b: Found<Job>) => void): Found<Job>;
  jobNumbers(): { total: number; facets: NonNullable<Found<Job>['facets']> } | null;
  fetchJobs(p: Record<string, unknown>, limit?: number): Promise<Job[]>;
  find(kind: 'jobs' | 'companies' | 'talent', ids: string[]): Promise<unknown[]>;
  extend(kind: 'jobs' | 'companies' | 'talent'): Promise<boolean>;
  load(kind: 'jobs' | 'companies' | 'talent'): Promise<number>;
  isWhole(kind: 'jobs' | 'companies' | 'talent'): boolean;
  listState(kind: 'jobs' | 'companies' | 'talent'): 'busy' | 'here' | 'failed';
}
export const lists = () => (window as unknown as { GHJPlatform: Lists }).GHJPlatform;

declare global {
  const JOB_LISTINGS: Job[];
  const currentView: string;
  function ghjOpenJobs(): Job[];
  function ghjDeadlineInfo(job: Job): Deadline | null;
  function createJobCard(job: Job, idx: number): HTMLElement;
  /** Premium 2, Standard 1, the rest 0. */
  function ghjPlanRank(job: Job): number;
  function openJobPage(job: Job): void;
  function openCompanyProfile(id: string): void;
  function getCompanyLogoHTML(name: string, size: number, cls: string): string;
  function trackJobSearchUsed(q: string, cat: string, type: string, count: number, location: string): void;
  function showView(id: string): void;
  /** "Answer a few questions to generate" (js/ghj-guided.js). */
  function ghjGuide(button: HTMLElement): void;
  interface Window { filterJobs: () => void; initJobSearchView: () => void; renderJobs: (jobs: Job[]) => void }
}

export const place = (job: Job) => (job.location || '').replace(/, (The )?Gambia$/, '');
export const onJobs = (run: () => void) => document.addEventListener('ghj:jobs', run);
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** How often each value appears, most common first. */
export function tally(jobs: Job[], of: (j: Job) => string): [string, number][] {
  const n = new Map<string, number>();
  for (const j of jobs) { const k = of(j); if (k) n.set(k, (n.get(k) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** The entries written into the website itself; the rest live in the database. */
export const ownJobs = () => ghjOpenJobs().filter((j) => !(j as Job & { _db?: unknown })._db);

/** How often each value appears among all open jobs, also those that are not on this device. */
export function allCounts(key: 'cat' | 'type' | 'loc' | 'company', of: (j: Job) => string): [string, number][] {
  const n = lists()?.jobNumbers();
  return n ? addCounts(tally(ownJobs(), of), n.facets[key]) : tally(ghjOpenJobs(), of);
}
export function addCounts(rows: [string, number][], more: Record<string, number>): [string, number][] {
  const n = new Map(rows);
  for (const [k, v] of Object.entries(more)) n.set(k, (n.get(k) || 0) + v);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
export const openTotal = () => { const n = lists()?.jobNumbers(); return n ? ownJobs().length + n.total : ghjOpenJobs().length; };

/** Jobs that close first come first; jobs without a deadline come last. */
export const byDeadline = (a: Job, b: Job) => (ghjDeadlineInfo(a)?.at ?? Infinity) - (ghjDeadlineInfo(b)?.at ?? Infinity);
