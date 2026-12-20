import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { resendVerification } from './services/auth.service.js';
import { FIELDS } from './layout.js';

/* ── Signed-in user ── */
export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function Require({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Empty title="This page is for another type of account">You are signed in as {user.email}.</Empty>;
  return children;
}

/* ── Loading data ── */
// Names change when the code is minified, so each function gets its own number.
const ids = new WeakMap();
let lastId = 0;
const idOf = (f) => { if (!ids.has(f)) ids.set(f, ++lastId); return ids.get(f); };

/** Calls a service function (nothing if it is null) with its arguments, and keeps the newest answer,
    even if an older one arrives later. useLoad(jobs.bySlug, slug) */
export function useLoad(load, ...args) {
  const key = load ? `${idOf(load)} ${JSON.stringify(args)}` : null;
  const [state, setState] = useState({});
  const latest = useRef(0);
  const call = useRef();
  call.current = () => load(...args);
  const reload = useCallback(async () => {
    if (!key) return;
    const mine = ++latest.current;
    try {
      const data = await call.current();
      if (mine === latest.current) setState({ data, key });
    } catch (error) {
      if (mine === latest.current) setState({ error, key });
    }
  }, [key]);
  useEffect(() => { reload(); return () => { latest.current++; }; }, [reload]);
  return { ...(state.key === key ? state : { stale: state.data }), reload };
}
/** Shows a loading message, then the data, or the problem with a way to try again. <Load from={jobs.mine}> */
export function Load({ from, args = [], children }) {
  const { data, error, reload } = useLoad(from, ...args);
  if (error) return <Problem error={error} retry={reload} />;
  return data ? children(data, reload) : <Loading />;
}

export const Loading = () => <p className="muted center" role="status">Loading…</p>;
export const Problem = ({ error, retry }) => (
  <div className="notice error" role="alert">{error.message}{retry && error.status !== 404 && <> <button className="link" onClick={retry}>Try again</button></>}</div>
);
export const Empty = ({ title, children }) => <div className="empty"><h2>{title}</h2><p className="muted">{children}</p></div>;
export const Badge = ({ value }) => <span className={`badge ${value}`}>{LABELS[value] ?? value}</span>;
const LABELS = { pending: 'In review', approved: 'Live', submitted: 'Sent', reviewing: 'Being reviewed', offered: 'Offer made' };
export const label = (v) => LABELS[v] ?? v;

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | GamHub Jobs` : 'GamHub Jobs'; }, [title]);
}
/** Asks search engines not to list this page. */
export function useNoIndex() {
  useEffect(() => {
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
    document.head.append(meta);
    return () => meta.remove();
  }, []);
}
export function Page({ title, intro, actions, children, narrow }) {
  useTitle(title);
  return (
    <div className={narrow ? 'page narrow' : 'page'}>
      <header className="page-head"><div><h1>{title}</h1>{intro && <p className="muted">{intro}</p>}</div>{actions}</header>
      {children}
    </div>
  );
}
export function Pager({ page, pages, go }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="btn ghost" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn ghost" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
    </nav>
  );
}

/** A button that runs one request at a time and shows any error beside it. */
export function Action({ run, confirm, children, className = 'btn ghost' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const click = async () => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true); setError('');
    try { await run(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return <><button type="button" className={className} disabled={busy} onClick={click}>{children}</button>{error && <span className="field-error" role="alert">{error}</span>}</>;
}

/* ── Forms ── */
function Field({ f, value, error }) {
  const id = useId();
  const common = { id, name: f.name, defaultValue: value ?? f.value ?? '', required: f.required, 'aria-invalid': !!error,
    'aria-describedby': error || f.hint ? `${id}-note` : undefined, minLength: f.min, maxLength: f.max, autoComplete: f.autoComplete };
  let input;
  if (f.options) {
    input = <select {...common}>{f.options.map((o) => { const [v, text] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{text}</option>; })}</select>;
  } else if (f.rows) input = <textarea {...common} rows={f.rows} />;
  else if (f.type === 'checkbox') {
    return <div className={f.wide ? 'field wide' : undefined}><label className="check"><input type="checkbox" name={f.name} defaultChecked={value ?? f.value} required={f.required} aria-invalid={!!error} /> {f.label}</label>{error && <p className="field-error">{error}</p>}</div>;
  } else input = <input {...common} type={f.type || 'text'} placeholder={f.placeholder} />;
  return (
    <div className={f.wide || f.rows ? 'field wide' : 'field'}>
      <label htmlFor={id}>{f.label}{f.required && <span aria-hidden="true"> *</span>}</label>
      {input}
      {(error || f.hint) && <p id={`${id}-note`} className={error ? 'field-error' : 'hint'}>{error || f.hint}</p>}
    </div>
  );
}

/** fields: { name, label, type?, options?, rows?, required?, omitEmpty?, read?(text) } */
export function Form({ fields, initial = {}, submit, button, children }) {
  const [state, setState] = useState({ errors: {} });
  const ref = useRef(null);
  useEffect(() => { ref.current?.querySelector('[aria-invalid="true"]')?.focus(); }, [state.errors]);

  async function onSubmit(event) {
    event.preventDefault();
    if (state.busy) return;
    const form = event.currentTarget;
    const data = {};
    for (const f of fields) {
      const el = form.elements.namedItem(f.name);
      const value = f.type === 'checkbox' ? el.checked : el.value;
      if (value === '' && f.omitEmpty) continue;
      data[f.name] = f.read ? f.read(value) : value;
    }
    setState({ errors: {}, busy: true });
    try {
      const message = await submit(data, form);
      setState({ errors: {}, message });
    } catch (e) {
      const errors = {};
      for (const d of e.details ?? []) errors[d.field.split('.')[0]] ??= d.message;
      const shown = fields.some((f) => errors[f.name]);
      setState({ errors, error: shown ? 'Please fix the marked fields.' : e.message });
    }
  }
  return (
    <form ref={ref} onSubmit={onSubmit}>
      <div className={FIELDS}>{fields.map((f) => <Field key={f.name} f={f} value={initial[f.name]} error={state.errors[f.name]} />)}</div>
      {children}
      {state.error && <div className="notice error" role="alert">{state.error}</div>}
      {state.message && <div className="notice ok" role="status">{state.message}</div>}
      <button className="btn gold" disabled={state.busy}>{state.busy ? 'Please wait…' : button}</button>
    </form>
  );
}

export const VerifyNotice = () => {
  const { user } = useAuth();
  const [sent, setSent] = useState('');
  if (!user || user.emailVerified) return null;
  return (
    <div className="notice" role="status">
      Please confirm your email address to post or apply. We sent a link to {user.email}.{' '}
      {sent || <Action className="link" run={async () => setSent((await resendVerification()).message)}>Send it again</Action>}
    </div>
  );
};
export const SignInLink = ({ children }) => <Link className="btn gold" to="/sign-in" state={{ from: useLocation().pathname }}>{children}</Link>;
