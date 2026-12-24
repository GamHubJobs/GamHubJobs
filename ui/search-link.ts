/** Opens the job search with these choices, at an address that can be shared. */
export interface Choice { q?: string; cat?: string; type?: string; loc?: string }

export function toQuery(c: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(c)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function searchFor(c: Choice) {
  history.pushState({ ghjView: 'job-search' }, '', '/job-search' + toQuery({ ...c }));
  showView('job-search');
}
