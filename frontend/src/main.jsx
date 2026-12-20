import { StrictMode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router';
import * as authApi from './services/auth.service.js';
import { AuthContext, Empty, Loading, Require, VerifyNotice, useAuth } from './ui.jsx';
import { Companies, Company, Home, Job, Jobs, Profile, Talent } from './pages/public.jsx';
import { SavedJobs } from './saved-jobs.jsx';
import './tailwind.css';
import './styles.css';

// Most visitors never open these, so they load only when needed.
const page = (load, name) => lazy(async () => ({ default: (await load())[name] }));
const auth = () => import('./pages/auth.jsx');
const [SignIn, SignUp, Forgot, Reset, Verify, Account] = ['SignIn', 'SignUp', 'Forgot', 'Reset', 'Verify', 'Account'].map((n) => page(auth, n));
const Candidate = page(() => import('./pages/candidate.jsx'), 'Candidate');
const employer = () => import('./pages/employer.jsx');
const [Employer, JobForm, Applicants] = ['Employer', 'JobForm', 'Applicants'].map((n) => page(employer, n));
const CvBuilder = page(() => import('./pages/cv.jsx'), 'CvBuilder');
const letters = () => import('./pages/letters.jsx');
const [CoverLetters, SavedLetter] = ['CoverLetters', 'SavedLetter'].map((n) => page(letters, n));
const CareerGuide = page(() => import('./pages/career.jsx'), 'CareerGuide');
const match = () => import('./pages/match.jsx');
const [JobMatch, SavedJobsPage] = ['JobMatch', 'SavedJobsPage'].map((n) => page(match, n));
const legal = () => import('./pages/legal.jsx');
const [Privacy, Terms] = ['Privacy', 'Terms'].map((n) => page(legal, n));
const CodePrompt = page(() => import('./pages/two-factor.jsx'), 'CodePrompt');
const admin = () => import('./pages/admin.jsx');
const [Admin, OurJob] = ['Admin', 'OurJob'].map((n) => page(admin, n));

// Same setting as the main website, so the choice carries over.
const savedTheme = () => { try { return localStorage.getItem('ghj_theme'); } catch { return null; } };
document.documentElement.dataset.theme = savedTheme() === 'light' ? 'light' : 'dark';

function ThemeButton() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const next = theme === 'light' ? 'dark' : 'light';
  const toggle = () => {
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('ghj_theme', next); } catch { /* private mode: lasts until reload */ }
    setTheme(next);
  };
  return <button className="btn ghost" onClick={toggle} aria-label={`Switch to ${next} mode`}>{theme === 'light' ? '☾' : '☀'}</button>;
}

const HOME = { candidate: '/candidate', employer: '/employer', admin: '/admin' };
function Header() {
  const { user, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const first = useRef(pathname);
  useEffect(() => {
    setOpen(false); window.scrollTo(0, 0);
    // What the server wrote for search engines describes only the page that was opened first.
    if (pathname !== first.current) document.querySelectorAll('[data-page]').forEach((e) => e.remove());
  }, [pathname]);
  return (
    <header className="nav">
      <Link className="logo" to="/"><span aria-hidden="true">✦</span>GamHub Jobs</Link>
      <button className="btn ghost menu" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      <nav className={open ? 'open' : ''} aria-label="Main">
        <NavLink to="/jobs">Jobs</NavLink>
        <NavLink to="/companies">Companies</NavLink>
        <NavLink to="/talent">Talent</NavLink>
        <NavLink to="/career-guide">Career guide</NavLink>
        <NavLink to="/cv-builder">CV Builder</NavLink>
        {user && <NavLink to={HOME[user.role]}>Dashboard</NavLink>}
        {user && <NavLink to="/account">Account</NavLink>}
        {user && <button className="btn ghost" onClick={async () => { await authApi.signOut().catch(() => {}); refresh(); }}>Sign out</button>}
        {user === null && <><Link className="btn ghost" to="/sign-in">Sign in</Link><Link className="btn gold" to="/sign-up">Create account</Link></>}
        <ThemeButton />
      </nav>
    </header>
  );
}

function App() {
  const [user, setUser] = useState(undefined); // undefined: not known yet
  const [twoFactor, setTwoFactor] = useState(null); // an administrator who still has to enter a code
  const signIn = useCallback((r) => { setUser(r.user); setTwoFactor(r.twoFactor ?? null); return r.user; }, []);
  const refresh = useCallback(() => authApi.me().then(signIn, () => signIn({ user: null })), [signIn]);
  useEffect(() => { refresh(); }, [refresh]);
  const only = (role, el) => <Require role={role}>{el}</Require>;
  return (
    <AuthContext value={{ user, setUser, signIn, twoFactor, refresh }}>
      <SavedJobs>
      <BrowserRouter>
        <a className="skip" href="#main">Skip to content</a>
        <Header />
        <main id="main">
          <VerifyNotice />
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/job/:slug" element={<Job />} />
              <Route path="/job-match" element={<JobMatch />} />
              <Route path="/saved-jobs" element={<SavedJobsPage />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/company/:slug" element={<Company />} />
              <Route path="/talent" element={<Talent />} />
              <Route path="/talent/:slug" element={<Profile />} />
              <Route path="/cv-builder" element={<CvBuilder />} />
              <Route path="/cover-letter" element={<CoverLetters />} />
              <Route path="/cover-letter/:id" element={only(null, <SavedLetter />)} />
              <Route path="/career-guide" element={<CareerGuide />} />
              <Route path="/career-guidance" element={<CareerGuide />} />
              <Route path="/sign-in" element={<SignIn />} />
              <Route path="/sign-up" element={<SignUp />} />
              <Route path="/forgot-password" element={<Forgot />} />
              <Route path="/reset-password" element={<Reset />} />
              <Route path="/verify-email" element={<Verify />} />
              <Route path="/account" element={only(null, <Account />)} />
              <Route path="/candidate" element={only('candidate', <Candidate />)} />
              <Route path="/employer" element={only('employer', <Employer />)} />
              <Route path="/employer/post" element={only('employer', <JobForm />)} />
              <Route path="/employer/jobs/:id" element={only('employer', <Applicants />)} />
              <Route path="/employer/jobs/:id/edit" element={only('employer', <JobForm />)} />
              <Route path="/admin" element={only('admin', <Admin />)} />
              <Route path="/admin/jobs/new" element={only('admin', <OurJob key="new" />)} />
              <Route path="/admin/jobs/:id" element={only('admin', <OurJob />)} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="*" element={<Empty title="Page not found"><Link to="/jobs">See open jobs</Link></Empty>} />
            </Routes>
          </Suspense>
        </main>
        {user?.role === 'admin' && <Suspense><CodePrompt /></Suspense>}
        <footer>
          <span>GamHub Jobs</span>
          <nav className="row" aria-label="Career tools"><Link to="/cv-builder">CV Builder</Link><Link to="/cover-letter">Cover letters</Link><Link to="/career-guide">Career guide</Link></nav>
          <nav className="row" aria-label="About"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
        </footer>
      </BrowserRouter>
      </SavedJobs>
    </AuthContext>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
