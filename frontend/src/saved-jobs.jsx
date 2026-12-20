import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, post } from './api.js';
import { useAuth } from './ui.jsx';

/* Jobs to come back to: in the account when signed in, otherwise on this device.
   The website keeps its bookmarks under the same name, so those appear here too. */
const KEY = 'ghj_ss_bookmarks';
const onDevice = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s && s.length <= 120).slice(0, 100) : []; } catch { return []; } };
const keep = (slugs) => { try { if (slugs.length) localStorage.setItem(KEY, JSON.stringify(slugs)); else localStorage.removeItem(KEY); } catch { /* private mode: lasts until reload */ } };

const Saved = createContext(null);
export const useSavedJobs = () => useContext(Saved);

export function SavedJobs({ children }) {
  const { user } = useAuth();
  const [slugs, setSlugs] = useState(null); // null: not known yet
  const id = user?.id;
  useEffect(() => {
    if (user === undefined) return undefined;
    const device = onDevice();
    if (!id) { setSlugs(device); return undefined; }
    let current = true;
    setSlugs(null);
    // Jobs saved before signing in move to the account.
    (device.length ? post('/saved-jobs', { slugs: device }).then((r) => { keep([]); return r; }) : api('/saved-jobs'))
      .then((r) => { if (current) setSlugs(r.items.map((j) => j.slug)); }, () => { if (current) setSlugs([]); });
    return () => { current = false; };
  }, [id, user === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = useCallback(async (slug) => {
    const on = !slugs.includes(slug);
    const next = on ? [slug, ...slugs] : slugs.filter((s) => s !== slug);
    if (!id) keep(next);
    else if (on) await post('/saved-jobs', { slugs: [slug] });
    else await api(`/saved-jobs/${encodeURIComponent(slug)}`, { method: 'DELETE' });
    setSlugs((now) => (on ? [slug, ...now.filter((s) => s !== slug)] : now.filter((s) => s !== slug)));
  }, [id, slugs]);
  return <Saved value={useMemo(() => ({ slugs, toggle }), [slugs, toggle])}>{children}</Saved>;
}

export function SaveJob({ job }) {
  const { slugs, toggle } = useSavedJobs();
  const [state, setState] = useState({});
  const on = !!slugs?.includes(job.slug);
  const click = async () => {
    setState({ busy: true });
    try { await toggle(job.slug); setState({}); } catch (err) { setState({ error: err.message }); }
  };
  return <>
    <button type="button" className="link" aria-pressed={on} aria-label={`Save ${job.title}`} disabled={!slugs || state.busy} onClick={click}>{on ? '★ Saved' : '☆ Save'}</button>
    {state.error && <span className="field-error" role="alert">{state.error}</span>}
  </>;
}
