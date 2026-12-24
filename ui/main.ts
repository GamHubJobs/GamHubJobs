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
  if (view === 'employer' || view === 'add-company' || view === 'talent-post') once('steps', () => import('./steps'));
}

document.addEventListener('ghj:view', (e) => show((e as CustomEvent<string>).detail));
show(currentView);
