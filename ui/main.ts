// Starts the TypeScript interface. Each page's module is downloaded when that page is first shown.
// If a module cannot be downloaded, the page underneath keeps working in its plain form. Discover has no plain form: it says so.
const started = new Set<string>();
const once = (name: string, load: () => Promise<{ start: () => void }>) => {
  if (started.has(name)) return;
  started.add(name);
  load().then((m) => m.start(), (err) => {
    started.delete(name); console.warn('[ui]', name, err);
    if (name !== 'discover') return;
    const f = (window as unknown as { GHJFeedback: { problem(o: object): HTMLElement } }).GHJFeedback;
    document.querySelector('#discover-root [role="status"], #discover-root .ghj-state')?.replaceWith(f.problem({ title: 'Discover could not be loaded', retry: () => location.reload(),
      error: { code: 'NETWORK', message: 'GamHub Jobs could not be reached. Check your connection and try again.' } }));
  });
};

function show(view: string) {
  if (view === 'landing') once('home', () => import('./home'));
  if (view === 'job-search') once('jobs', () => import('./jobs'));
  if (view === 'discover') once('discover', () => import('./discover'));
  if (view === 'employer' || view === 'add-company' || view === 'talent-post') once('steps', () => import('./steps'));
}

declare global { interface Window { ghjPanel?: (name: 'contributor' | 'admin', el: HTMLElement) => Promise<void> } }
/** The contributor page and the administrators' Discover page, drawn inside the dashboards (js/ghj-dashboards.js). */
window.ghjPanel = (name, el) => import('./community').then((m) => m.panel(name, el));

declare global { interface Window { ghjTalentVideo?: (what: 'show' | 'manage', el: HTMLElement, video?: import('./discover-data').Video) => Promise<void> } }
/** The TikTok video of a Premium talent profile: on the profile page (talent-board.js) and its settings in the dashboard (js/ghj-dashboards.js). */
window.ghjTalentVideo = (what, el, video) => import('./talent-video').then((m) => (what === 'show' ? m.show(el, video!) : m.manage(el)));

document.addEventListener('ghj:view', (e) => show((e as CustomEvent<string>).detail));
show(currentView);
export {};
