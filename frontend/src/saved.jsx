import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from './ui.jsx';

export const device = {
  read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* storage is off */ } },
};

/**
 * A document that saves itself. Signed in: on the person's account (`source`, from services/documents.service.js). Signed out:
 * on this device only (`store` reads and writes it). `clean` turns anything read into a
 * complete, known shape.
 */
export function useSaved({ source, store, clean }) {
  const path = source?.key;
  const { user } = useAuth();
  const owner = user === undefined ? undefined : user?.id ?? null;
  const [state, setState] = useState({});
  const [round, setRound] = useState(0);
  const now = useRef(null);
  const options = useRef({ store, clean, source });
  options.current.source = source;

  const save = useCallback(async (box) => {
    clearTimeout(box.timer);
    if (box.busy || box.conflict) return;
    box.busy = true;
    while (box.dirty) {
      box.dirty = false; box.show({ status: 'saving' });
      try { box.rev = (await box.source.save({ data: box.data, rev: box.rev })).item.rev; } catch (error) {
        box.dirty = true; box.conflict = error.code === 'CHANGED_ELSEWHERE';
        box.error = error; box.show({ status: box.conflict ? 'conflict' : 'error', error });
        break;
      }
    }
    box.busy = false;
    if (!box.dirty) box.show({ status: 'saved' });
  }, []);

  useEffect(() => {
    if (owner === undefined) return undefined;
    const { store: local, clean: tidy } = options.current;
    const box = { path, source: options.current.source, rev: 0, show: (s) => setState((old) => ({ ...old, ...s })) };
    now.current = box;
    setState({});
    const open = (data, extra) => { box.data = tidy(data ?? {}); setState({ data: box.data, ...extra }); };
    if (!owner) { box.local = true; open(local.read(), { status: 'device' }); } else {
      box.source.load().then(({ item }) => {
        if (now.current !== box) return;
        box.rev = item?.rev ?? 0;
        // Work done before signing in is offered, not added: someone else may own this account.
        open(item?.data, { status: item ? 'saved' : 'new', onDevice: !item && !!local?.read() });
      }, (loadError) => now.current === box && setState({ loadError }));
    }
    const leaving = (e) => { if (box.dirty || box.busy) e.preventDefault(); };
    const retry = () => box.dirty && save(box);
    window.addEventListener('beforeunload', leaving); window.addEventListener('online', retry);
    return () => {
      window.removeEventListener('beforeunload', leaving); window.removeEventListener('online', retry);
      box.show = () => {}; now.current = null;
      if (box.dirty) save(box);
    };
  }, [owner, path, round, save]);

  const set = useCallback((change) => {
    const box = now.current;
    if (!box?.data || box.closed) return;
    box.data = { ...box.data, ...(typeof change === 'function' ? change(box.data) : change) };
    if (box.local) return box.show({ data: box.data, status: options.current.store.write(box.data) ? 'device' : 'full' });
    box.dirty = true; box.show({ data: box.data, ...(!box.conflict && { status: 'saving' }) });
    clearTimeout(box.timer);
    box.timer = setTimeout(() => save(box), 800);
  }, [save]);

  return {
    ...state, set, latest: () => now.current.data,
    /** Saves what is waiting and gives the saved version's number. Throws if it could not be saved. */
    async release() {
      const box = now.current;
      if (box.local) return null;
      clearTimeout(box.timer);
      while (box.busy) await new Promise((done) => setTimeout(done, 50));
      await save(box);
      if (box.dirty) throw box.error;
      return box.rev;
    },
    /** Ignores later changes, once the document is finished or has been handed on. */
    close() { if (now.current) now.current.closed = true; },
    retry: () => save(now.current), reload: () => { now.current.dirty = false; setRound((n) => n + 1); },
    async keepMine() { const box = now.current; box.rev = (await box.source.load()).item?.rev ?? 0; box.conflict = false; box.dirty = true; save(box); },
    useDevice() { set(options.current.clean(options.current.store.read())); options.current.store.remove(); setState((s) => ({ ...s, onDevice: false })); },
    dropDevice() { options.current.store.remove(); setState((s) => ({ ...s, onDevice: false })); },
  };
}

export function SaveStatus({ doc, what }) {
  const from = useLocation();
  const text = { saving: 'Saving…', saved: 'Saved to your account', new: 'Saves to your account as you type', full: 'This device has no room to save your work. Sign in to save it.' }[doc.status];
  return <>
    <p className="muted small" role="status">
      {text}
      {doc.status === 'device' && <>Saved on this device only. <Link to="/sign-in" state={{ from: from.pathname + from.search }}>Sign in</Link> to keep it on your account.</>}
      {doc.status === 'error' && <>Not saved: {doc.error.message} <button type="button" className="link" onClick={doc.retry}>Try again</button></>}
    </p>
    {doc.status === 'conflict' && <div className="notice error" role="alert">
      This was changed in another tab or device. Your latest changes here are not saved.{' '}
      <button type="button" className="link" onClick={doc.reload}>Load the other version</button> or <button type="button" className="link" onClick={doc.keepMine}>keep this one</button>.
    </div>}
    {doc.onDevice && <div className="notice">
      There is {what} on this device from before you signed in.{' '}
      <button type="button" className="link" onClick={doc.useDevice}>Add it to my account</button> or <button type="button" className="link" onClick={() => window.confirm(`Delete ${what} from this device?`) && doc.dropDevice()}>delete it</button>.
    </div>}
  </>;
}
