/* ============================================================
   GHJ PROGRESS — shared progress store for Interview Prep and
   the Career Guide
   ghj-progress.js

   • Full detail (incl. interview answers) is kept in localStorage,
     scoped per signed-in user (or "guest").
   • When the user is signed in, a COMPACT summary is also synced to
     their existing Supabase account as auth user_metadata
     (`ghj_progress`) via supabase.auth.updateUser({ data }). No new
     tables or columns are needed. Written answers are never sent —
     they stay on the device.
   • Works fully offline / without Supabase: the stub client in
     script.js returns an error, so we simply stay "on this device".

   Public API (window.GHJProgress):
     get(ns)              → object for namespace ('interview'|'career')
     update(ns, fn)       → fn(draft) mutates; saved + synced
     status()             → { mode: 'guest'|'synced'|'pending'|'local', label }
     onChange(fn)         → fn(reason): 'local' | 'remote' (account merge /
                            sign-in/out) | 'sync' (account save finished)
   Load order: after script.js (needs supabaseClient/currentUser),
   before interview-prep.js / career-hub.js.
   ============================================================ */

const GHJProgress = (function () {
  const LS_PREFIX = 'ghj_progress_v1:';
  const META_KEY = 'ghj_progress';
  const MAX_SYNC_SESSIONS = 30;

  let cache = null;          // { interview:{...}, career:{...}, updatedAt }
  let authUserId;            // set from our own auth listener (undefined = not yet known)
  let cacheOwner = null;     // user id or 'guest'
  let syncTimer = null;
  let syncState = 'idle';    // idle | pending | ok | error
  const listeners = [];

  const blank = () => ({
    v: 1,
    updatedAt: 0,
    interview: { sessions: [], activeByJob: {}, guidesRead: [], checklist: [] },
    career: { target: '', checks: {}, selfSkills: {}, guidesDone: [], viewed: [] },
  });

  function owner() {
    if (authUserId !== undefined) return authUserId || 'guest';
    try { return (typeof currentUser !== 'undefined' && currentUser && currentUser.id) ? currentUser.id : 'guest'; }
    catch (e) { return 'guest'; }
  }

  function normalize(d) {
    const b = blank();
    if (!d || typeof d !== 'object') return b;
    const iv = d.interview || {}, cr = d.career || {};
    return {
      v: 1,
      updatedAt: Number(d.updatedAt) || 0,
      interview: {
        sessions: Array.isArray(iv.sessions) ? iv.sessions.filter(s => s && s.id) : [],
        // In-progress practice, one per job (interview practice is
        // job-integrated: sessions never mix between vacancies). The
        // old single generic `active` slot is intentionally dropped.
        activeByJob: iv.activeByJob && typeof iv.activeByJob === 'object' && !Array.isArray(iv.activeByJob) ? iv.activeByJob : {},
        guidesRead: Array.isArray(iv.guidesRead) ? iv.guidesRead.filter(x => typeof x === 'string') : [],
        checklist: Array.isArray(iv.checklist) ? iv.checklist.filter(x => typeof x === 'string') : [],
      },
      career: {
        target: typeof cr.target === 'string' ? cr.target : '',
        checks: cr.checks && typeof cr.checks === 'object' ? cr.checks : {},
        selfSkills: cr.selfSkills && typeof cr.selfSkills === 'object' ? cr.selfSkills : {},
        guidesDone: Array.isArray(cr.guidesDone) ? cr.guidesDone.filter(x => typeof x === 'string') : [],
        viewed: Array.isArray(cr.viewed) ? cr.viewed.filter(x => typeof x === 'string').slice(-30) : [],
      },
    };
  }

  function readLocal(id) {
    try { return normalize(JSON.parse(localStorage.getItem(LS_PREFIX + id) || 'null')); }
    catch (e) { return blank(); }
  }
  function writeLocal(id, data) {
    try { localStorage.setItem(LS_PREFIX + id, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  }

  function ensure() {
    const id = owner();
    if (!cache || cacheOwner !== id) {
      cacheOwner = id;
      cache = readLocal(id);
      // First sign-in on this device: adopt any guest progress so
      // nothing the user did before logging in is lost.
      if (id !== 'guest') {
        const guest = readLocal('guest');
        if (guest.updatedAt && (guest.interview.sessions.length || guest.career.target ||
            Object.keys(guest.career.checks).length || guest.interview.guidesRead.length || guest.career.guidesDone.length)) {
          cache = merge(cache, guest);
          writeLocal(id, cache);
          try { localStorage.removeItem(LS_PREFIX + 'guest'); } catch (e) {}
          scheduleSync();
        }
      }
    }
    return cache;
  }

  /* ── Merge two progress snapshots (local ⊕ remote/guest) ── */
  function uniq(arr) { return Array.from(new Set(arr)); }
  function merge(a, b) {
    a = normalize(a); b = normalize(b);
    const out = blank();
    const newer = (a.updatedAt >= b.updatedAt) ? a : b;
    out.updatedAt = Math.max(a.updatedAt, b.updatedAt);

    // Sessions: union by id. A local entry (with full answers) wins
    // over a compact remote summary of the same session.
    const byId = new Map();
    [...b.interview.sessions, ...a.interview.sessions].forEach(s => {
      const prev = byId.get(s.id);
      if (!prev || (s.answers && !prev.answers) || ((s.answers ? 1 : 0) === (prev.answers ? 1 : 0) && (s.endedAt || 0) >= (prev.endedAt || 0))) byId.set(s.id, s);
    });
    out.interview.sessions = Array.from(byId.values()).sort((x, y) => (x.endedAt || 0) - (y.endedAt || 0)).slice(-200);
    out.interview.activeByJob = Object.assign({}, b.interview.activeByJob, a.interview.activeByJob);
    out.interview.guidesRead = uniq([...a.interview.guidesRead, ...b.interview.guidesRead]);
    out.interview.checklist = newer.interview.checklist.slice();

    out.career.target = newer.career.target || a.career.target || b.career.target || '';
    const checks = {};
    [b.career.checks, a.career.checks].forEach(src => Object.entries(src).forEach(([k, v]) => {
      if (Array.isArray(v)) checks[k] = uniq([...(checks[k] || []), ...v]);
    }));
    out.career.checks = checks;
    out.career.selfSkills = Object.assign({}, b.career.selfSkills, a.career.selfSkills);
    if (newer === b) out.career.selfSkills = Object.assign({}, a.career.selfSkills, b.career.selfSkills);
    out.career.guidesDone = uniq([...a.career.guidesDone, ...b.career.guidesDone]);
    out.career.viewed = uniq([...b.career.viewed, ...a.career.viewed]).slice(-30);
    return out;
  }

  /* ── Compact form stored on the Supabase account ── */
  function compact(d) {
    return {
      v: 1,
      updatedAt: d.updatedAt,
      interview: {
        // Only job-linked sessions are synced; answers and question
        // snapshots stay on the device.
        sessions: d.interview.sessions.filter(s => s.status === 'completed' && s.jobId).slice(-MAX_SYNC_SESSIONS).map(s => ({
          id: s.id, jobId: s.jobId, companyId: s.companyId || '', jobTitle: s.jobTitle || '', company: s.company || '',
          level: s.level, startedAt: s.startedAt, endedAt: s.endedAt,
          status: 'completed', timed: !!s.timed, avg: s.avg, criteria: s.criteria, count: s.count,
          reqTotal: s.reqTotal, reqCovered: s.reqCovered, questionIds: s.questionIds,
        })),
        guidesRead: d.interview.guidesRead,
        checklist: d.interview.checklist,
      },
      career: {
        target: d.career.target, checks: d.career.checks,
        selfSkills: d.career.selfSkills, guidesDone: d.career.guidesDone,
      },
    };
  }

  function notify(reason) { listeners.forEach(fn => { try { fn(reason || 'local'); } catch (e) {} }); }

  function scheduleSync() {
    if (owner() === 'guest') return;
    syncState = 'pending';
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushRemote, 1500);
  }

  async function pushRemote() {
    if (owner() === 'guest' || typeof supabaseClient === 'undefined') return;
    try {
      // js/auth.js normally toasts "Account updated" on USER_UPDATED —
      // background progress saves must stay silent.
      window._ghjSilentUserUpdateUntil = Date.now() + 8000;
      const { error } = await supabaseClient.auth.updateUser({ data: { [META_KEY]: compact(ensure()) } });
      syncState = error ? 'error' : 'ok';
    } catch (e) {
      syncState = 'error';
    }
    // Close the silent window shortly after our own update settles so a
    // user-initiated account change right afterwards still gets its toast.
    window._ghjSilentUserUpdateUntil = Date.now() + 500;
    notify('sync');
  }

  function pullRemote(user) {
    if (!user) return;
    const remote = user.user_metadata && user.user_metadata[META_KEY];
    const local = ensure();
    if (remote && typeof remote === 'object') {
      const merged = merge(local, remote);
      cache = merged;
      writeLocal(cacheOwner, cache);
      syncState = 'ok';
      // Push back only if the device held something the account didn't.
      if (JSON.stringify(compact(merged)) !== JSON.stringify(compact(normalize(remote)))) scheduleSync();
    } else if (local.updatedAt) {
      scheduleSync();
    }
    notify('remote');
  }

  function init() {
    try {
      if (typeof supabaseClient === 'undefined' || !supabaseClient.auth) return;
      supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === 'USER_UPDATED') return; // our own pushes
        authUserId = (session && session.user && session.user.id) || null;
        cache = null; // owner may have changed
        if (session && session.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
          setTimeout(() => pullRemote(session.user), 0);
        } else {
          notify('remote');
        }
      });
    } catch (e) { /* stay local */ }
  }

  return {
    get(ns) { return ensure()[ns]; },
    update(ns, fn) {
      const d = ensure();
      fn(d[ns]);
      d.updatedAt = Date.now();
      const ok = writeLocal(cacheOwner, d);
      if (!ok) syncState = syncState === 'ok' ? 'ok' : 'error';
      scheduleSync();
      notify('local');
      return ok;
    },
    status() {
      if (owner() === 'guest') return { mode: 'guest', label: 'Saved on this device — sign in to keep your progress across devices' };
      if (syncState === 'pending') return { mode: 'pending', label: 'Saving to your account…' };
      if (syncState === 'error') return { mode: 'local', label: 'Saved on this device — account sync unavailable right now' };
      return { mode: 'synced', label: 'Synced to your GamHub Jobs account' };
    },
    onChange(fn) { if (typeof fn === 'function') listeners.push(fn); },
    _merge: merge,
    init,
  };
})();

GHJProgress.init();
