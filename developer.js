/* ============================================================
   MEET THE DEVELOPER — full-screen page overlay
   developer.js

   Renders the content in developer-data.js (DEVELOPER_PROFILE)
   into a full-page overlay. It deliberately does NOT touch the
   showView()/router system, so no other file needs to know it
   exists — just call openDeveloper() (the footer link does).
   Esc, the ✕ button and the backdrop close it; page scroll is
   locked while it is open and focus returns to the opener.
   ============================================================ */

(function () {
  'use strict';

  let devEl = null;
  let lastFocus = null;
  let prevTitle = null;
  let openedViaPush = false;   // did *we* push '/developer', vs. arriving via direct load/refresh/share link?

  /* Independent of script.js's VIEW_ROUTES/showView() history system
     (see ghjIsKnownPath in script.js for the one line that keeps a
     direct load here from being flagged as an unrecognised path) —
     this overlay owns its own single history entry, the same
     isRestore/pushState-vs-replaceState pattern script.js itself
     uses elsewhere. */
  const DEV_PATH = '/developer';
  function normalizedPath() {
    const p = window.location.pathname.replace(/\/$/, '');
    return p || '/';
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Multi-line headings: '\n' → <br> (escaped first, so it stays safe). */
  function lines(v) { return esc(v).replace(/\n/g, '<br>'); }

  function paras(arr) {
    return (arr || []).filter(Boolean).map(p => '<p>' + esc(p) + '</p>').join('');
  }

  /* Same URL / local-path handling as the Talent Board avatars. */
  function resolveImage(src) {
    src = String(src || '').trim();
    if (!src) return '';
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return src;
    const base = (typeof GHJRouter !== 'undefined' && GHJRouter.getAssetBaseDir)
      ? GHJRouter.getAssetBaseDir()
      : (function () {
          const p = window.location.pathname;
          return p.endsWith('/') ? p : p.substring(0, p.lastIndexOf('/') + 1);
        })();
    return base + src.replace(/^(?:\.\/|\/)+/, '');
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '✦';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  function isExternal(url) { return /^https?:\/\//i.test(url); }

  function build() {
    const d = (typeof DEVELOPER_PROFILE !== 'undefined') ? DEVELOPER_PROFILE : null;
    if (!d) return null;

    const img = resolveImage(d.avatar);
    const avatar = img
      ? `<img class="dev-avatar-img" src="${esc(img)}" alt="${esc(d.name)}"
              onerror="this.parentNode.classList.add('dev-avatar-fallback');this.remove();">`
      : '';
    const avatarCls = 'dev-avatar' + (img ? '' : ' dev-avatar-fallback');

    const cards = ((d.solution && d.solution.cards) || []).map(c => `
      <div class="dev-card">
        <div class="dev-card-icon">${esc(c.icon)}</div>
        <div class="dev-card-title">${esc(c.title)}</div>
        <p>${esc(c.text)}</p>
      </div>`).join('');

    const punch = ((d.story && d.story.punchlines) || []).filter(Boolean)
      .map(l => '<span>' + esc(l) + '</span>').join('');

    const links = (d.links || []).filter(l => l && l.url).map(l => `
      <a class="dev-link" href="${esc(l.url)}"
         ${isExternal(l.url) ? 'target="_blank" rel="noopener noreferrer"' : ''}>${esc(l.label)}</a>`).join('');

    const cta = (d.cta && d.cta.url) ? `
      <section class="dev-cta">
        <h3>${esc(d.cta.heading)}</h3>
        <p>${esc(d.cta.text)}</p>
        <a class="btn btn-gold" href="${esc(d.cta.url)}"
           ${isExternal(d.cta.url) ? 'target="_blank" rel="noopener noreferrer"' : ''}>${esc(d.cta.label || 'Get in touch')} →</a>
      </section>` : '';

    const el = document.createElement('div');
    el.id = 'dev-overlay';
    el.className = 'dev-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Meet the Developer');
    el.innerHTML = `
      <div class="dev-topbar">
        <div class="dev-topbar-title">Meet the Developer</div>
        <button class="dev-close" type="button" aria-label="Close">✕</button>
      </div>
      <div class="dev-scroll">
        <main class="dev-page">

          <header class="dev-hero">
            <div class="dev-eyebrow">${esc(d.eyebrow)}</div>
            <div class="${avatarCls}" data-initials="${esc(initials(d.name))}">${avatar}</div>
            <h1 class="dev-name">${esc(d.name)}</h1>
            ${d.role  ? `<div class="dev-role">${esc(d.role)}</div>` : ''}
            ${d.badge ? `<div class="dev-badge">${esc(d.badge)}</div>` : ''}
            <p class="dev-intro">${esc(d.intro)}</p>
            ${links ? `<div class="dev-links">${links}</div>` : ''}
          </header>

          ${d.story ? `
          <section class="dev-section">
            <div class="dev-label">${esc(d.story.label)}</div>
            <h2 class="dev-h2">${esc(d.story.title)}</h2>
            <div class="dev-copy">${paras(d.story.paragraphs)}</div>
            ${punch ? `<div class="dev-punch">${punch}</div>` : ''}
          </section>` : ''}

          ${d.problem ? `
          <section class="dev-section">
            <div class="dev-label">${esc(d.problem.label)}</div>
            <h2 class="dev-h2 dev-h2-caps">${lines(d.problem.title)}</h2>
            <div class="dev-copy">${paras(d.problem.paragraphs)}</div>
          </section>` : ''}

          ${d.solution ? `
          <section class="dev-section">
            <div class="dev-label">${esc(d.solution.label)}</div>
            <h2 class="dev-h2 dev-h2-caps">${lines(d.solution.title)}</h2>
            <div class="dev-cards">${cards}</div>
          </section>` : ''}

          ${d.ahead ? `
          <section class="dev-section">
            <div class="dev-label">${esc(d.ahead.label)}</div>
            <h2 class="dev-h2">${esc(d.ahead.title)}</h2>
            <div class="dev-copy"><p>${esc(d.ahead.text)}</p></div>
          </section>` : ''}

          ${d.closing ? `
          <section class="dev-closing">
            <p class="dev-closing-text">${esc(d.closing.text)}</p>
            <div class="dev-closing-rule"></div>
            <div class="dev-thanks">${esc(d.closing.thanks)}</div>
            <div class="dev-thanks dev-thanks-alt">${esc(d.closing.thanksAlt)}</div>
            <div class="dev-sign">— ${esc(d.name)}${d.role ? ', ' + esc(d.role) : ''}</div>
          </section>` : ''}

          ${cta}
        </main>
      </div>`;

    el.querySelector('.dev-close').addEventListener('click', closeDeveloper);
    /* Backdrop = the empty gutters beside the page column. */
    el.querySelector('.dev-scroll').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closeDeveloper();
    });
    return el;
  }

  function onKey(e) {
    if (e.key === 'Escape') closeDeveloper();
  }

  /* opts.isRestore: true for a direct load/refresh/Forward landing
     on /developer — skips pushState (the URL is already correct)
     and skips capturing lastFocus (there's no prior in-page focus
     to return to). */
  window.openDeveloper = function (opts) {
    const isRestore = !!(opts && opts.isRestore);
    if (devEl) return;
    devEl = build();
    if (!devEl) return;
    lastFocus = isRestore ? null : document.activeElement;
    prevTitle = document.title;
    document.title = (typeof DEVELOPER_PROFILE !== 'undefined' && DEVELOPER_PROFILE.name)
      ? 'Meet the Developer — ' + DEVELOPER_PROFILE.name
      : 'Meet the Developer';
    if (!isRestore && normalizedPath() !== DEV_PATH) {
      history.pushState({ devOverlay: true }, '', DEV_PATH);
      openedViaPush = true;
    }
    document.body.appendChild(devEl);
    document.body.classList.add('dev-open');
    document.addEventListener('keydown', onKey);
    /* Next frame so the fade-in transition actually runs. */
    const el = devEl;   // captured: devEl may already be null if closed before this frame
    requestAnimationFrame(function () {
      if (!el.isConnected) return;
      el.classList.add('dev-visible');
      const btn = el.querySelector('.dev-close');
      if (btn) btn.focus();
    });
  };

  /* fromPopstate: true when the browser's own Back/Forward already
     moved the address bar off /developer — in that case we only do
     the visual teardown and must NOT also call history.back()/
     replaceState(), or we'd fight the navigation that got us here. */
  window.closeDeveloper = function closeDeveloper(fromPopstate) {
    if (!devEl) return;
    const el = devEl;
    devEl = null;
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('dev-open');
    el.classList.remove('dev-visible');
    setTimeout(function () { el.remove(); }, 220);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (_) {} }
    lastFocus = null;
    if (prevTitle !== null) { document.title = prevTitle; prevTitle = null; }

    if (!fromPopstate && normalizedPath() === DEV_PATH) {
      if (openedViaPush) {
        history.back();   // restores whatever page the user opened this from
      } else {
        // Arrived directly (refresh/shared link) — no meaningful
        // prior entry to go back to in this tab, so land on home.
        history.replaceState(null, '', '/');
      }
    }
    openedViaPush = false;
  };

  window.addEventListener('popstate', function () {
    if (devEl && normalizedPath() !== DEV_PATH) {
      closeDeveloper(true);
    } else if (!devEl && normalizedPath() === DEV_PATH) {
      openDeveloper({ isRestore: true });
    }
  });

  // Direct load / refresh / shared link landing on /developer.
  // developer.js is a deferred script loaded after developer-data.js
  // (see index.html), so DEVELOPER_PROFILE is already defined and
  // document.body already exists by the time this runs.
  if (normalizedPath() === DEV_PATH) openDeveloper({ isRestore: true });
})();
