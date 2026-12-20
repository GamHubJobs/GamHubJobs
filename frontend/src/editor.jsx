import { useEffect, useId, useRef, useState } from 'react';
import { uploadCv } from './services/applications.service.js';
import { fileName, download, makePdf } from './site/pdf.js';
import { Action, useAuth } from './ui.jsx';
import './site/paper.css';

/** A field whose value lives in the parent, for documents that save as you type. */
export function Input({ label, value, set, hint, rows, options, required, wide, type = 'text', ...rest }) {
  const id = useId();
  const common = { id, value, onChange: (e) => set(e.target.value), required, 'aria-describedby': hint ? `${id}-hint` : undefined, ...rest };
  return (
    <div className={wide || rows ? 'field wide' : 'field'}>
      <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      {options ? <select {...common}>{options.map((o) => { const [v, text] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{text}</option>; })}</select>
        : rows ? <textarea {...common} rows={rows} /> : <input {...common} type={type} />}
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
    </div>
  );
}

/** A list of entries that can be added, removed and reordered. */
export function Rows({ items, set, blank, name, max, children }) {
  const box = useRef(null);
  const [added, setAdded] = useState(0);
  useEffect(() => { if (added) box.current?.querySelector(':scope > .entry:last-of-type')?.querySelector('input, textarea, select')?.focus(); }, [added]);
  const move = (i, by) => { const next = [...items]; [next[i], next[i + by]] = [next[i + by], next[i]]; set(next); };
  return (
    <div className="stack" ref={box}>
      {items.map((item, i) => (
        <fieldset key={i} className="entry">
          <legend>{name} {i + 1}</legend>
          {children(item, (change) => set(items.map((x, n) => (n === i ? { ...x, ...change } : x))), i)}
          <div className="row">
            {i > 0 && <button type="button" className="link" onClick={() => move(i, -1)}>Move up</button>}
            {i < items.length - 1 && <button type="button" className="link" onClick={() => move(i, 1)}>Move down</button>}
            <button type="button" className="link" aria-label={`Remove ${name.toLowerCase()} ${i + 1}`} onClick={() => set(items.filter((_, n) => n !== i))}>Remove</button>
          </div>
        </fieldset>
      ))}
      {items.length < max && <div><button type="button" className="btn ghost" onClick={() => { set([...items, { ...blank }]); setAdded(added + 1); }}>Add {name.toLowerCase()}</button></div>}
    </div>
  );
}

/** Shows the A4 page at the width available. Phones get a version that is easy to read. */
export function PaperPreview({ children }) {
  const box = useRef(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = box.current; // the observer can fire once more after the page is left, when the ref is already empty
    const fit = () => setZoom(window.innerWidth <= 600 ? 0 : Math.min(1, el.clientWidth / 794));
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className="cv-wrapper paper-box"><div style={zoom ? { width: 794, zoom } : undefined}>{children}</div></div>;
}

/** Editor beside its preview. Small screens show one at a time. */
export function Split({ editor, preview }) {
  const [showing, setShowing] = useState('edit');
  return (
    <div className={`split show-${showing}`}>
      <div className="split-switch tabs">
        {[['edit', 'Edit'], ['preview', 'Preview']].map(([k, t]) => <button key={k} type="button" className={`btn ${showing === k ? 'gold' : 'ghost'}`} aria-pressed={showing === k} onClick={() => setShowing(k)}>{t}</button>)}
      </div>
      <div className="split-edit stack">{editor}</div>
      <div className="split-preview">{preview}</div>
    </div>
  );
}

/** build() returns a fresh paper element. check() returns what must be fixed first. */
export function PdfActions({ build, check, name, kind, title }) {
  const { user } = useAuth();
  const [note, setNote] = useState('');
  const make = async () => {
    setNote('');
    const problem = check();
    if (problem) throw new Error(problem);
    setNote('Making your PDF…');
    try { return await makePdf(build(), { letter: kind === 'cover-letter', title }); } catch (e) { setNote(''); throw e; }
  };
  const file = fileName(name, kind);
  return (
    <div>
      <div className="row">
        <Action className="btn gold" run={async () => { const { blob, pages } = await make(); download(blob, file); setNote(`${file} downloaded, ${pages} ${pages === 1 ? 'page' : 'pages'}.`); }}>Download PDF</Action>
        {kind === 'cv' && user?.role === 'candidate' && <Action run={async () => {
          const { blob } = await make();
          try { await uploadCv(new File([blob], file, { type: 'application/pdf' })); } catch (e) { setNote(''); throw e; }
          setNote('Added to your CVs. You can now choose it when you apply for a job.');
        }}>Use for applications</Action>}
      </div>
      <p className="muted small" role="status">{note}</p>
    </div>
  );
}
