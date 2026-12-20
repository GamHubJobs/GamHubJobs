import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { date, money } from '../api.js';
import * as account from '../services/account.service.js';
import * as auth from '../services/auth.service.js';
import * as payments from '../services/payments.service.js';
import { MyReports } from './report.jsx';
import { Action, Badge, Form, Load, Page, useAuth, useLoad } from '../ui.jsx';
import { PayOnline, PaymentResult } from './plans.jsx';
import { TwoFactorCard, TwoFactorStep } from './two-factor.jsx';

const email = { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email', wide: true };
const newPassword = (name = 'password', label = 'Password') => ({ name, label, type: 'password', required: true, min: 8, max: 200, autoComplete: 'new-password', hint: 'At least 8 characters', wide: true });

const PROBLEM = { google: 'Google could not sign you in. Try again, or use your email and password.', suspended: 'This account has been suspended. Please contact GamHub Jobs.' };
/** Shown only when the server has Google sign-in set up. A normal link, because Google needs the whole page. */
function Google({ role }) {
  const { data } = useLoad(auth.options);
  return data?.google ? <><p><a className="btn ghost" href={auth.googleUrl(role)}>Continue with Google</a></p><p className="muted small">or use your email</p></> : null;
}

export function SignIn() {
  const [params] = useSearchParams();
  const { user, signIn, twoFactor, refresh } = useAuth();
  const from = useLocation().state?.from;
  if (user) {
    // Return to the page they came from, unless it is another role's dashboard.
    const otherRole = ['candidate', 'employer', 'admin'].some((r) => r !== user.role && from?.startsWith(`/${r}`));
    return <Navigate to={from && !otherRole ? from : `/${user.role}`} replace />;
  }
  if (twoFactor) return (
    <Page title={twoFactor === 'setup' ? 'Set up two-step verification' : 'Enter your code'} narrow>
      <TwoFactorStep step={twoFactor} />
      <Action className="link" run={async () => { await auth.signOut(); await refresh(); }}>Use another account</Action>
    </Page>
  );
  return (
    <Page title="Sign in" narrow>
      {PROBLEM[params.get('problem')] && <p className="notice error" role="alert">{PROBLEM[params.get('problem')]}</p>}
      <Google />
      <Form button="Sign in" submit={async (data) => { signIn(await auth.signIn(data)); }}
        fields={[email, { name: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password', wide: true },
          { name: 'remember', label: 'Keep me signed in on this device', type: 'checkbox', value: true }]} />
      <p><Link to="/forgot-password">Forgot your password?</Link></p>
      <p>New here? <Link to="/sign-up">Create an account</Link></p>
    </Page>
  );
}

export function SignUp() {
  const [params] = useSearchParams();
  const [done, setDone] = useState('');
  if (done) return <Page title="Check your email" narrow><p className="notice ok" role="status">{done}</p><p><Link to="/sign-in">Go to sign in</Link></p></Page>;
  return (
    <Page title="Create an account" narrow>
      <Google role={params.get('role') === 'employer' ? 'employer' : undefined} />
      <Form button="Create account" initial={{ role: params.get('role') === 'employer' ? 'employer' : 'candidate' }}
        submit={async (data) => setDone((await auth.signUp(data)).message)}
        fields={[{ name: 'role', label: 'I want to', options: [['candidate', 'Find work'], ['employer', 'Hire people']], wide: true },
          { name: 'name', label: 'Full name', required: true, max: 100, autoComplete: 'name', wide: true }, email,
          { name: 'phone', label: 'Phone (optional)', type: 'tel', omitEmpty: true, placeholder: '+2203123456', autoComplete: 'tel', read: (v) => v.replace(/[\s()-]/g, ''), wide: true },
          newPassword()]} />
      <p>Already have an account? <Link to="/sign-in">Sign in</Link></p>
    </Page>
  );
}

export const Forgot = () => (
  <Page title="Reset your password" narrow>
    <Form button="Send reset link" fields={[email]} submit={async (data) => (await auth.forgotPassword(data)).message} />
  </Page>
);

/** The link's token is after "#" so it never reaches server logs. */
const linkToken = () => window.location.hash.slice(1);

export function Reset() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  return (
    <Page title="Choose a new password" narrow>
      <Form button="Save password" fields={[newPassword('password', 'New password')]}
        submit={async (data) => { await auth.resetPassword({ ...data, token: linkToken() }); await refresh(); navigate('/sign-in', { replace: true }); }} />
    </Page>
  );
}
export function Verify() {
  const { user, refresh } = useAuth();
  const [done, setDone] = useState('');
  // A button, because some email scanners open links and would use it up.
  return (
    <Page title="Confirm your email" narrow>
      {done ? <><p className="notice ok" role="status">{done}</p><Link className="btn gold" to={user ? '/account' : '/sign-in'}>Continue</Link></>
        : <Action className="btn gold" run={async () => { const { message } = await auth.verifyEmail(linkToken()); await refresh(); setDone(message); }}>Confirm my email</Action>}
    </Page>
  );
}

export function Account() {
  const { user, setUser, refresh } = useAuth();
  const navigate = useNavigate();
  return (
    <Page title="Account" intro={user.email}>
      <section className="card"><h2>Notifications</h2>
        <Load from={account.notifications}>{({ items, unread }, reload) => items.length ? <>
          <ul className="list">{items.map((n) => <li key={n.id} className={n.read ? '' : 'unread'}>{n.link && n.link !== '/account' ? <Link to={n.link}>{n.message}</Link> : n.message} <span className="muted small">{date(n.createdAt)}</span></li>)}</ul>
          {unread > 0 && <Action run={async () => { await account.markNotificationsRead(); await reload(); }}>Mark all as read</Action>}
        </> : <p className="muted">Nothing yet.</p>}</Load>
      </section>
      {user.role === 'admin' ? <TwoFactorCard /> : <Payments />}
      {user.role !== 'admin' && <MyReports />}
      <section className="card"><h2>Your details</h2>
        <Form button="Save" initial={user} submit={async (data) => { setUser((await account.update(data)).user); return 'Saved.'; }}
          fields={[{ name: 'name', label: 'Full name', required: true, max: 100, autoComplete: 'name' }, { name: 'phone', label: 'Phone', type: 'tel', placeholder: '+2203123456', autoComplete: 'tel', read: (v) => v.replace(/[\s()-]/g, '') },
            ...(user.role === 'admin' ? [] : [{ name: 'emailNotices', label: 'Email me news about my jobs and applications', type: 'checkbox', wide: true }])]} />
      </section>
      <section className="card"><h2>Change email</h2>
        <p className="muted">We send a link to the new address. Nothing changes until you use it.</p>
        <Form button="Send the link" submit={async (data, form) => { const r = await account.changeEmail(data); form.reset(); return r.message; }}
          fields={[{ name: 'email', label: 'New email', type: 'email', required: true, autoComplete: 'off' }, { name: 'password', label: 'Your password', type: 'password', required: true, autoComplete: 'current-password' }]} />
      </section>
      <section className="card"><h2>Change password</h2>
        <p className="muted small">Do you always use Google? <Link to="/forgot-password">Set a password</Link> first. You also need one to change your email or delete your account.</p>
        <Form button="Change password" submit={async (data, form) => { const r = await account.changePassword(data); form.reset(); return r.message; }}
          fields={[{ name: 'currentPassword', label: 'Current password', type: 'password', required: true, autoComplete: 'current-password' }, newPassword('newPassword', 'New password')]} />
      </section>
      {user.role !== 'admin' && <section className="card"><h2>Type of account</h2>
        <p>{user.role === 'employer' ? 'This account is for hiring people.' : 'This account is for finding work.'} You can change that as long as you have not used it yet.</p>
        <Action run={async () => { setUser((await account.changeRole({ role: user.role === 'employer' ? 'candidate' : 'employer' })).user); }}>{user.role === 'employer' ? 'I want to find work' : 'I want to hire people'}</Action>
      </section>}
      <section className="card danger"><h2>Delete account</h2>
        <p>This removes your account, listings, applications and CVs for good. It cannot be undone. Payment records are kept without your name.</p>
        <Form button="Delete my account" submit={async (data) => { await account.deleteAccount(data); await refresh(); navigate('/', { replace: true }); }}
          fields={[{ name: 'password', label: 'Your password', type: 'password', required: true, autoComplete: 'current-password' }, { name: 'confirm', label: 'Type DELETE to confirm', required: true, autoComplete: 'off' }]} />
      </section>
    </Page>
  );
}

const Payments = () => {
  const [params] = useSearchParams();
  const [seen, setSeen] = useState(0);
  const back = params.get('payment');
  return <section className="card"><h2>Payments</h2>
    {/^[0-9a-f]{24}$/.test(back ?? '') && <PaymentResult id={back} done={() => setSeen(1)} />}
    <Load key={seen} from={payments.mine}>{({ payments }) => payments.length
      ? <ul className="list">{payments.map((p) => <li key={p.id}>{money(p.amount, p.currency)} for a {p.listingType} plan, {date(p.createdAt)} <Badge value={p.status === 'pending' ? 'awaiting payment' : p.status} />{p.status === 'pending' && <PayOnline order={p} />}</li>)}</ul>
      : <p className="muted">No payments yet.</p>}</Load>
  </section>;
};
