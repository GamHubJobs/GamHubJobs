/* ============================================================
   GHJ ROUTER — canonical shareable URLs for Jobs, Companies, Talent
   js/ghj-router.js

   Problem this fixes:
     Every "share" button (Job, Company, Talent profile) built a
     ?job=/?company=/?profile= link correctly, but the moment that
     link was opened, the deep-link handler immediately stripped
     the query string back to the bare origin via replaceState.
     The address bar — and therefore any refresh, any manual copy
     of the URL, and browser Back/Forward — stopped matching the
     content actually on screen. Company and Talent also had no
     path-based route at all, unlike Job's legacy /job/<id>.

   What this module does:
     • Defines ONE canonical clean-path format per entity type:
         /job/<id>  /company/<id>  /talent/<id>
     • getEntityUrl(type, id)   → absolute shareable URL to hand to
       Copy Link / WhatsApp / Email / SEO meta tags.
     • setEntityUrl(type, id)   → push/replace the browser URL to
       that canonical path the moment the entity page is opened
       (from a click OR a deep link), so the address bar always
       matches what's on screen and can be refreshed, copied, or
       re-shared as-is.
     • parseCurrentRoute()      → reads the current location (path
       first, then legacy ?job=/?company=/?profile= query params
       so links already shared before this update keep working)
       and returns { type, id } or null.
     • clearEntityUrl()         → restore '/' when leaving an
       entity page any way other than its own Back control.
     • isKnownEntityPath()      → used by ghjIsKnownPath() in
       script.js so /company/<id> and /talent/<id> don't 404 the
       same way /job/<id> already didn't.

   Loaded first (before script.js/companies.js/talent-board.js)
   since all three call into it. No dependency on any data file.
   ============================================================ */
const GHJRouter = (function () {
  const TYPES = {
    job:     { segment: 'job',     legacyQuery: 'job' },
    company: { segment: 'company', legacyQuery: 'company' },
    // Talent's legacy share links used ?profile=, not ?talent= —
    // kept as-is so links already shared/indexed still resolve.
    talent:  { segment: 'talent',  legacyQuery: 'profile' },
  };

  function normalizedPath(pathname) {
    return pathname.replace(/\/$/, '') || '/';
  }

  function buildPath(type, id) {
    const t = TYPES[type];
    if (!t || id == null || id === '') return '/';
    return '/' + t.segment + '/' + encodeURIComponent(id);
  }

  /** Absolute shareable URL for an entity — use for Copy Link,
   *  WhatsApp/Email/LinkedIn/Twitter share text, and SEO meta. */
  function getEntityUrl(type, id) {
    return window.location.origin + buildPath(type, id);
  }

  /** Reads the *current* location for an entity route. Checks the
   *  clean path form first, then falls back to legacy query-param
   *  links so anything already shared keeps working. */
  function parseCurrentRoute() {
    const path = normalizedPath(window.location.pathname);
    for (const type of Object.keys(TYPES)) {
      const m = path.match(new RegExp('^/' + TYPES[type].segment + '/(.+)$'));
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (id) return { type, id };
      }
    }
    const params = new URLSearchParams(window.location.search);
    for (const type of Object.keys(TYPES)) {
      const val = params.get(TYPES[type].legacyQuery);
      if (val) return { type, id: val };
    }
    return null;
  }

  /** Push (or replace) the browser URL to an entity's canonical
   *  path, without a page reload. Call this every time an entity
   *  page is opened — click, deep link, or Back/Forward restore —
   *  so the URL bar is always the exact shareable link for what's
   *  currently on screen.
   *  { replace:true } avoids adding a history entry — use for the
   *  initial-load / popstate restore path so we don't double up. */
  function setEntityUrl(type, id, opts) {
    const replace = !!(opts && opts.replace);
    const url   = buildPath(type, id);
    const state = { ghjEntity: type, ghjId: String(id) };
    if (replace) history.replaceState(state, '', url);
    else         history.pushState(state, '', url);
  }

  /** Restore the site root when leaving an entity page any way
   *  other than its own Back control (nav link, browser tab close
   *  of a not-found id, etc). List views all live at '/'. */
  function clearEntityUrl(opts) {
    const replace = !(opts && opts.replace === false);
    if (replace) history.replaceState({}, '', '/');
    else         history.pushState({}, '', '/');
  }

  function isKnownEntityPath(pathname) {
    const p = normalizedPath(pathname);
    return Object.keys(TYPES).some(type =>
      new RegExp('^/' + TYPES[type].segment + '/.+').test(p)
    );
  }

  /** Directory assets (avatars, logos, portfolio images) should
   *  resolve relative to — works at the site root AND on a
   *  subdirectory deployment. window.location.pathname is NOT
   *  reliable for this on its own: once an entity page is open,
   *  it reads /job/<id>, /company/<id>, /talent/<id>, or
   *  /career-guidance — none of which correspond to a real
   *  directory on disk. Those are virtual client-side routes;
   *  the actual index.html (and therefore the real asset base)
   *  is always the site root/subdirectory the app was deployed
   *  under. Strip virtual routes back to that before deriving a
   *  directory from the path. */
  function getAssetBaseDir() {
    const path = window.location.pathname;
    const real = (isKnownEntityPath(path) || normalizedPath(path) === '/career-guidance')
      ? '/'
      : path;
    return real.endsWith('/') ? real : real.substring(0, real.lastIndexOf('/') + 1);
  }

  return {
    getEntityUrl,
    setEntityUrl,
    parseCurrentRoute,
    clearEntityUrl,
    isKnownEntityPath,
    getAssetBaseDir,
  };
})();
