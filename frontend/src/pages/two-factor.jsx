import { useEffect, useRef, useState } from 'react';
import { date } from '../api.js';
import * as auth from '../services/auth.service.js';
import { onCodeNeeded } from '../services/http.js';
import { Action, Form, Load, useAuth } from '../ui.jsx';

const code = (label = 'Code') => ({ name: 'code', label, required: true, min: 6, max: 40, autoComplete: 'one-time-code', hint: '6 digits from your authenticator app, or one of your recovery codes', wide: true });

/** After the password: an administrator enters a code, or sets this up the first time. */
export function TwoFactorStep({ step }) {
  const { refresh } = useAuth();
  if (step === 'setup') return <Setup first done={refresh} />;
  return <>
    <Form button="Continue" fields={[code()]} submit={async (data) => { await auth.verifyCode(data); await refresh(); }} />
    <p className="muted small">Lost your phone and your recovery codes? Ask whoever runs the server to reset your two-step verification.</p>
  </>;
}

/** Scan, confirm with a code, then save the recovery codes. The old phone works until the new one is confirmed. */
export function Setup({ first, done }) {
  const [key, setKey] = useState(null);
  const [codes, setCodes] = useState(null);
  if (codes) return <RecoveryCodes codes={codes} done={done} />;
  if (!key) {
    const start = async (data) => setKey(await auth.setupTwoFactor(data));
    return first ? <>
      <p>Administrator accounts need a second step: a code from an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or Aegis.</p>
      <Form button="Start" submit={start} fields={[{ name: 'setupCode', label: 'Setup code', required: true, min: 20, max: 100, autoComplete: 'off', hint: 'From the person who made you an administrator', wide: true }]} />
    </> : <Action run={() => start({})}>Use a new phone or app</Action>;
  }
  return <>
    <p>1. Scan this with your authenticator app, or <a href={key.uri}>open it on this phone</a>.</p>
    <Qr text={key.uri} />
    <p className="small">Or type this key: <code className="key">{key.secret.match(/.{1,4}/g).join(' ')}</code></p>
    <p>2. Enter the code the app shows.</p>
    <Form button="Turn on" fields={[{ ...code(), hint: '6 digits', max: 10 }]} submit={async (data) => setCodes((await auth.enableTwoFactor(data)).recoveryCodes)} />
  </>;
}
function Qr({ text }) {
  const [lib, setLib] = useState(null); // loaded only here, as almost nobody needs it
  useEffect(() => { import('qrcode-generator').then((m) => setLib(() => m.default), () => {}); }, []);
  if (!lib) return null;
  const qr = lib(0, 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label="QR code for your authenticator app"><path d={d} /></svg>;
}
function RecoveryCodes({ codes, done }) {
  return <>
    <p className="notice" role="status">Save these recovery codes now. They are shown only once. Each one signs you in one time if you lose your phone.</p>
    <ul className="codes">{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
    <p>Print them or keep them in a password manager, not on the same phone.</p>
    <Action className="btn gold" run={done}>I have saved them</Action>
  </>;
}

export function TwoFactorCard() {
  const [codes, setCodes] = useState(null);
  return (
    <section className="card"><h2>Two-step verification</h2>
      <Load from={auth.twoFactorStatus}>{({ enabledAt, recoveryLeft }, reload) => codes ? <RecoveryCodes codes={codes} done={async () => { setCodes(null); await reload(); }} /> : <>
        <p>On since {date(enabledAt)}. {recoveryLeft} recovery {recoveryLeft === 1 ? 'code' : 'codes'} left.</p>
        {recoveryLeft < 4 && <p className="notice">You have few recovery codes left. Make new ones.</p>}
        <Action confirm="Make new recovery codes? The old ones stop working." run={async () => setCodes((await auth.newRecoveryCodes()).recoveryCodes)}>New recovery codes</Action>
        <Setup done={reload} />
      </>}</Load>
    </section>
  );
}

/** Asks for a code when an action needs one, then the action continues by itself. */
export function CodePrompt() {
  const dialog = useRef(null); const answer = useRef(null);
  const [asking, setAsking] = useState(0);
  useEffect(() => onCodeNeeded(() => new Promise((resolve) => {
    answer.current?.(false); answer.current = resolve;
    setAsking((n) => n + 1); dialog.current.showModal();
  })), []);
  const finish = (ok) => { answer.current?.(ok); answer.current = null; };
  return (
    <dialog ref={dialog} aria-labelledby="code-title" onClose={() => finish(false)}>
      <h2 id="code-title">Confirm it is you</h2>
      <p>This action needs a new code from your authenticator app.</p>
      <Form key={asking} button="Confirm" fields={[code()]} submit={async (data) => { await auth.verifyCode(data); finish(true); dialog.current.close(); }} />
      <button type="button" className="link" onClick={() => dialog.current.close()}>Cancel</button>
    </dialog>
  );
}
