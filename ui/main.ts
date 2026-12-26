// Starts the TypeScript interface. Each page's module is downloaded when that page is first shown.
// If a module cannot be downloaded, the page underneath keeps working in its plain form.
const started = new Set<string>();
const once = (name: string, load: () => Promise<{ start: () => void }>) => {
  if (started.has(name)) return;
  started.add(name);
  load().then((m) => m.start(), (err) => { started.delete(name); console.warn('[ui]', name, err); });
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

document.addEventListener('ghj:view', (e) => show((e as CustomEvent<string>).detail));
show(currentView);
export {};
