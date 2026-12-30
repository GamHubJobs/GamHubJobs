/* ============================================================
   GAMHUB JOBS — MOTION & FEEDBACK RUNTIME   (motion.js)

   Loaded LAST (index.html / build.mjs JS_FILES), so every global it
   refines (showView, toast, closeAuthModal, the async actions …)
   already exists. It never changes WHAT those functions do — it only
   adds feedback around them. Styles live in motion.css.

   Public API (window.GHJFeedback):
     toast(msg, type, duration, { action:{label,onClick}, id })
     busy(button, true|false, loadingText?)
     fieldError(fieldOrId, message) / clearFieldError(fieldOrId)
     state({ variant, icon, title, text, actions, compact }) → Element
     unavailable('job'|'company'|'talent')
     skeleton.cards(kind, n) / skeleton.detail() / skeleton.docs(n)
     progress.start() / progress.done()
     problem({ error, title, retry }) → Element ("Try again" panel)
     leaving() → a promise for the moment the browser goes to another site
     net.report()

   Every request to the database has a time limit here, so nothing can
   load for ever. A question that only reads is asked once more by
   itself; anything that saves or pays is never repeated.

   Principles: no fake delays (the only timed element is the brand
   intro on a visitor's very first visit, ≤ ~1.1s and skippable), no
   internal error details shown to users, everything degrades to
   instant under prefers-reduced-motion, and every piece is wrapped
   in try/catch so a problem here can never break the app itself.
   ============================================================ */
(function () {
  'use strict';

  const doc = document;
  const root = doc.documentElement;
  const reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const reduced = () => !!reduceMQ.matches;
  const now = () => (window.performance && performance.now) ? performance.now() : Date.now();
  const safe = (fn) => { try { return fn(); } catch (e) { console.warn('[GHJ motion]', e); } };

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ── Icons (inline SVG, stroke = currentColor) ─────────────── */
  const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    success: svg('<polyline points="20 6 9 17 4 12"/>'),
    error:   svg('<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><line x1="12" y1="16" x2="12.01" y2="16"/>'),
    warning: svg('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),
    info:    svg('<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><line x1="12" y1="8" x2="12.01" y2="8"/>'),
    gold:    svg('<path d="M12 3l2.2 5.6L20 9.3l-4.5 3.9L17 19l-5-3-5 3 1.5-5.8L4 9.3l5.8-.7z"/>'),
    close:   svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
    wifiOff: svg('<line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M19 12.9a10 10 0 0 0-2.5-1.7"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8A15 15 0 0 0 11 5"/><line x1="12" y1="20" x2="12.01" y2="20"/>'),
    search:  svg('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
    briefcase: svg('<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>'),
    building:  svg('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>'),
    user:    svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  };
  const TOAST_ICON = { success: ICON.success, error: ICON.error, warning: ICON.warning, gold: ICON.gold, default: ICON.info };

  /* ============================================================
     PROGRESS BAR — real work only
     ============================================================ */
  const progress = (function () {
    let el, fill, active = 0, value = 0, trickle = null, hideT = null, showT = null;
    function ensure() {
      if (el) return;
      el = doc.createElement('div');
      el.id = 'ghj-progress';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="ghj-progress-fill"></div>';
      doc.body.appendChild(el);
      fill = el.firstChild;
    }
    function set(v) { value = v; if (fill) fill.style.transform = 'scaleX(' + v + ')'; }
    function show() {
      ensure();
      clearTimeout(hideT);
      el.classList.add('active');
      if (value === 0 || value >= 1) { fill.style.transition = 'none'; set(0.08); fill.offsetWidth; fill.style.transition = ''; }
      set(Math.max(value, 0.2));
      clearInterval(trickle);
      // nprogress-style trickle while the real request is still pending
      trickle = setInterval(() => { if (value < 0.9) set(value + (0.9 - value) * 0.12); }, 350);
    }
    return {
      /* delay: only appear if the work is still running after `delay` ms */
      start(delay) {
        active++;
        if (active > 1) return;
        clearTimeout(showT);
        if (delay) showT = setTimeout(() => { if (active > 0) show(); }, delay);
        else show();
      },
      done() {
        active = Math.max(0, active - 1);
        if (active > 0) return;
        clearTimeout(showT);
        clearInterval(trickle);
        if (!el || !el.classList.contains('active')) { value = 0; return; }
        set(1);
        hideT = setTimeout(() => { el.classList.remove('active'); setTimeout(() => { if (!active) { fill.style.transition = 'none'; set(0); fill.offsetWidth; fill.style.transition = ''; } }, 280); }, 220);
      },
      /* quick sweep acknowledging a page switch (no waiting involved) */
      flash() { this.start(); requestAnimationFrame(() => setTimeout(() => this.done(), 160)); },
    };
  })();

  /* ============================================================
     TOASTS — richer replacement for script.js toast()
     Same signature, so every existing call keeps working:
       toast(msg, type = 'default', duration = 3500, options?)
     Types: success | error | warning | gold | default
     options: { action: { label, onClick }, id, dismissible }
     Returns { dismiss }.
     ============================================================ */
  const _recentToasts = new Map();
  function showToast(msg, type, duration, opts) {
    type = type || 'default';
    opts = opts || {};
    const container = doc.getElementById('toast-container');
    if (!container) { console.log('[toast]', msg); return { dismiss() {} }; }

    // De-duplicate identical messages fired in quick succession
    const key = opts.id || (type + '|' + msg);
    const prev = _recentToasts.get(key);
    if (prev && prev.el.isConnected && now() - prev.t < 1500) return prev.handle;

    if (duration == null) duration = 3500;
    if (type === 'error' && duration > 0 && duration < 5000) duration = 5000;
    if (opts.action && duration > 0 && duration < 7000) duration = 7000;

    // Keep the stack short
    const existing = container.querySelectorAll('.toast:not(.ghj-toast-out)');
    if (existing.length >= 4) dismissEl(existing[0]);

    const el = doc.createElement('div');
    el.className = 'toast ghj-toast ' + type;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    el.innerHTML =
      '<span class="ghj-toast-icon">' + (TOAST_ICON[type] || ICON.info) + '</span>' +
      '<div class="ghj-toast-body"><div class="ghj-toast-msg">' + esc(msg) + '</div>' +
      (opts.action ? '<button type="button" class="ghj-toast-action">' + esc(opts.action.label) + '</button>' : '') +
      '</div>' +
      (opts.dismissible === false ? '' : '<button type="button" class="ghj-toast-close" aria-label="Dismiss notification">' + ICON.close + '</button>') +
      (duration > 0 ? '<span class="ghj-toast-timer" style="animation-duration:' + duration + 'ms"></span>' : '');
    container.appendChild(el);

    let timer = null, remaining = duration, started = now();
    const handle = { dismiss: () => dismissEl(el) };
    function arm() { if (remaining > 0) { started = now(); timer = setTimeout(() => dismissEl(el), remaining); } }
    el.addEventListener('mouseenter', () => { if (timer) { clearTimeout(timer); timer = null; remaining -= now() - started; } });
    el.addEventListener('mouseleave', () => { if (!timer && duration > 0) arm(); });
    const closeBtn = el.querySelector('.ghj-toast-close');
    if (closeBtn) closeBtn.addEventListener('click', () => dismissEl(el));
    const actBtn = el.querySelector('.ghj-toast-action');
    if (actBtn) actBtn.addEventListener('click', () => { dismissEl(el); safe(() => opts.action.onClick()); });
    arm();

    _recentToasts.set(key, { el, t: now(), handle });
    return handle;
  }
  function dismissEl(el) {
    if (!el || el.classList.contains('ghj-toast-out')) return;
    el.classList.add('ghj-toast-out');
    const remove = () => el.remove();
    if (reduced()) remove();
    else { el.addEventListener('animationend', remove, { once: true }); setTimeout(remove, 400); }
  }

  /* ============================================================
     BUTTON BUSY STATES + DUPLICATE-SUBMIT PROTECTION
     ============================================================ */
  function hasOwnSpinner(btn) {
    return !!btn.querySelector('.ghj-spin, .submit-spinner');
  }
  function busy(btn, on, text) {
    if (!btn) return;
    if (on) {
      if (btn.dataset.ghjBusy === '1') return;
      btn.dataset.ghjBusy = '1';
      btn.classList.add('ghj-busy');
      btn.setAttribute('aria-busy', 'true');
      if (!hasOwnSpinner(btn)) {
        const sp = doc.createElement('span');
        sp.className = 'ghj-btn-spinner';
        sp.setAttribute('aria-hidden', 'true');
        btn.insertBefore(sp, btn.firstChild);
        const label = text || btn.getAttribute('data-ghj-loading');
        if (label && btn.childElementCount <= 1) {   // plain-text button only
          btn.dataset.ghjLabel = btn.textContent;
          sp.nextSibling ? (sp.nextSibling.textContent = label) : btn.appendChild(doc.createTextNode(label));
        }
      }
    } else {
      if (btn.dataset.ghjBusy !== '1') return;
      delete btn.dataset.ghjBusy;
      btn.classList.remove('ghj-busy');
      btn.removeAttribute('aria-busy');
      const sp = btn.querySelector(':scope > .ghj-btn-spinner');
      if (sp) sp.remove();
      if (btn.dataset.ghjLabel != null) { btn.textContent = btn.dataset.ghjLabel; delete btn.dataset.ghjLabel; }
    }
  }

  /* Remember which button the user just pressed, so an async action
     triggered by its onclick can show feedback on that exact button. */
  let _lastPress = { el: null, t: 0 };
  doc.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('button, .btn, [role="button"]');
    if (b) _lastPress = { el: b, t: now() };
  }, true);

  /* Wrap the app's async (Promise-returning) actions. While one is in
     flight, its button shows a spinner and repeated clicks return the
     same pending promise instead of starting a second submission. */
  const ASYNC_ACTIONS = [
    // auth
    'ghjSignIn', 'ghjSignUp', 'ghjForgot', 'ghjResetPassword', 'ghjChangePassword',
    'ghjDeleteAccount', 'ghjSendMagicLink', 'ghjSignInWithGoogle', 'authSignOut',
    // employer / company / admin
    'submitJobPost', 'submitCompanyForm',
    // documents
    'downloadPDF', 'downloadCoverLetter', 'downloadBundle',
    // AI-style writing helpers
    'aiWriteAll', 'aiWriteParagraph', 'ghjGuide',
  ];
  function wrapAsyncActions() {
    ASYNC_ACTIONS.forEach((name) => {
      const orig = window[name];
      if (typeof orig !== 'function' || orig.__ghjWrapped) return;
      let inflight = null;
      const wrapped = function () {
        if (inflight) return inflight;                       // duplicate click → same promise
        const press = _lastPress;
        const btn = (press.el && press.el.isConnected && now() - press.t < 1000) ? press.el : null;
        const result = orig.apply(this, arguments);
        if (result && typeof result.then === 'function') {
          inflight = result;
          if (btn) busy(btn, true);
          const clear = () => { inflight = null; if (btn) busy(btn, false); };
          result.then(clear, clear);
        }
        return result;
      };
      wrapped.__ghjWrapped = true;
      window[name] = wrapped;
    });
  }

  /* ============================================================
     INLINE FIELD VALIDATION
     ============================================================ */
  function resolveField(f) { return typeof f === 'string' ? doc.getElementById(f) : f; }
  function clearFieldError(f) {
    const el = resolveField(f);
    if (!el) return;
    el.classList.remove('ghj-invalid');
    el.removeAttribute('aria-invalid');
    const msgId = el.dataset.ghjMsg;
    if (msgId) { const m = doc.getElementById(msgId); if (m) m.remove(); delete el.dataset.ghjMsg; }
  }
  let _fieldSeq = 0;
  function fieldError(f, message) {
    const el = resolveField(f);
    if (!el) return false;
    clearFieldError(el);
    el.classList.add('ghj-invalid');
    el.setAttribute('aria-invalid', 'true');
    const m = doc.createElement('div');
    m.className = 'ghj-field-msg';
    m.id = 'ghj-field-msg-' + (++_fieldSeq);
    m.setAttribute('role', 'alert');
    m.innerHTML = ICON.error + '<span>' + esc(message) + '</span>';
    // Place the message after the field (or after its counter / wrapper)
    let anchor = el;
    const wrap = el.closest('.ghj-auth-input-wrap, .input-wrap');
    if (wrap) anchor = wrap;
    const next = anchor.nextElementSibling;
    if (next && next.classList.contains('char-counter')) anchor = next;
    anchor.insertAdjacentElement('afterend', m);
    el.dataset.ghjMsg = m.id;
    el.setAttribute('aria-describedby', ((el.getAttribute('aria-describedby') || '') + ' ' + m.id).trim());

    const onFix = () => { clearFieldError(el); el.removeEventListener('input', onFix); el.removeEventListener('change', onFix); };
    el.addEventListener('input', onFix);
    el.addEventListener('change', onFix);

    safe(() => el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }));
    setTimeout(() => safe(() => el.focus({ preventScroll: true })), reduced() ? 0 : 250);
    if (!reduced()) { el.classList.remove('ghj-invalid-shake'); void el.offsetWidth; el.classList.add('ghj-invalid-shake'); setTimeout(() => el.classList.remove('ghj-invalid-shake'), 450); }
    return true;
  }

  /* ============================================================
     STATE PANELS (empty / error / warning / success)
     ============================================================ */
  function state(o) {
    o = o || {};
    const variant = o.variant || 'empty';
    const el = doc.createElement('div');
    el.className = 'ghj-state ' + variant + (o.compact ? ' compact' : '');
    el.setAttribute('role', variant === 'error' ? 'alert' : 'status');
    const icon = ICON[o.icon] || (variant === 'error' ? ICON.error : variant === 'warning' ? ICON.warning : variant === 'success' ? ICON.success : ICON.search);
    el.innerHTML =
      '<div class="ghj-state-icon">' + icon + '</div>' +
      '<div class="ghj-state-text"><h3>' + esc(o.title || '') + '</h3>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') + '</div>' +
      '<div class="ghj-state-actions"></div>';
    const actions = el.querySelector('.ghj-state-actions');
    (o.actions || []).forEach((a) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-sm ' + (a.primary ? 'btn-gold' : 'btn-outline');
      b.textContent = a.label;
      b.addEventListener('click', (e) => safe(() => a.onClick(e, el)));
      actions.appendChild(b);
    });
    if (!o.actions || !o.actions.length) actions.remove();
    return el;
  }
  /** What went wrong while loading, with a way on. error.code: NETWORK, TIMEOUT, AUTH_REQUIRED or anything else. */
  function problem(o) {
    const code = (o.error && o.error.code) || '', offline = code === 'NETWORK' || code === 'TIMEOUT';
    const actions = [];
    if (code === 'AUTH_REQUIRED' && typeof showAuthModal === 'function') actions.push({ label: 'Sign in', primary: true, onClick: () => showAuthModal(o.retry) });
    else if (o.retry) actions.push({ label: 'Try again', primary: true, onClick: () => o.retry() });
    if (!offline && code !== 'AUTH_REQUIRED' && typeof GHJ_SUBMISSION_EMAIL === 'string') {
      actions.push({ label: 'Contact us', onClick: () => { location.href = 'mailto:' + GHJ_SUBMISSION_EMAIL + '?subject=' + encodeURIComponent('Problem on GamHub Jobs'); } });
    }
    const el = state({ variant: 'error', icon: offline ? 'wifiOff' : 'error', title: o.title || 'This could not be loaded',
      text: code ? o.error.message : 'Something went wrong on our side. Please try again in a moment.', actions: actions.concat(o.actions || []) });
    if (o.retry && offline) {   // loads by itself when the connection is back
      const again = () => { doc.removeEventListener('ghj:online', again); if (el.isConnected && el.getClientRects().length) o.retry(); };
      doc.addEventListener('ghj:online', again);
    }
    return el;
  }
  /** For a button that sends the browser to another site (Google, ModemPay): stays pending until the page is left, or
      until the person comes back with the Back button, so the button is neither pressed twice nor stuck. */
  function leaving() {
    return new Promise((done) => {
      window.addEventListener('pageshow', (e) => { if (e.persisted) done(); }, { once: true });
      setTimeout(done, 20000);
    });
  }
  function removeState(el) {
    if (!el || !el.isConnected) return;
    if (reduced()) return el.remove();
    el.classList.add('ghj-state-out');
    setTimeout(() => el.remove(), 210);
  }

  /* "This job / company / profile is no longer available" — a calm
     inline notice at the top of the matching list page (replaces the
     easy-to-miss toast), with a way forward. */
  const UNAVAILABLE = {
    job:     { view: 'view-job-search',   before: '#js-job-grid', icon: 'briefcase', title: 'This job is no longer available', text: 'It may have closed or been removed by the employer. Here are all the jobs that are open right now.', cta: 'Browse all jobs' },
    company: { view: 'view-companies',    before: '#co-grid, .co-grid', icon: 'building', title: 'We couldn\'t find that company', text: 'The profile may have been removed or the link is incomplete. Browse the companies currently hiring below.', cta: 'Browse companies' },
    talent:  { view: 'view-talent-board', before: '#tb-grid, .tb-grid', icon: 'user', title: 'That profile isn\'t available', text: 'It may have been removed or the link is incomplete. Explore other talent on the board below.', cta: 'Browse talent' },
  };
  function unavailable(type) {
    const cfg = UNAVAILABLE[type];
    if (!cfg) return;
    const view = doc.getElementById(cfg.view);
    if (!view) return;
    const old = view.querySelector('.ghj-state[data-ghj-unavailable]');
    if (old) old.remove();
    const panel = state({
      variant: 'warning', compact: true, icon: cfg.icon, title: cfg.title, text: cfg.text,
      actions: [{ label: 'Dismiss', onClick: (e, el) => removeState(el) }],
    });
    panel.setAttribute('data-ghj-unavailable', type);
    const target = view.querySelector(cfg.before);
    if (target && target.parentNode) target.parentNode.insertBefore(panel, target);
    else view.insertBefore(panel, view.firstChild);
    // Leaving the page clears it
    const clear = () => removeState(panel);
    setTimeout(() => doc.addEventListener('ghj:viewchange', clear, { once: true }), 0);
  }

  /* ============================================================
     SKELETONS — shaped like the real content
     ============================================================ */
  const skeleton = {
    card(kind) {
      const head = kind === 'talent'
        ? '<div class="ghj-skel ghj-skel-circle"></div>'
        : '<div class="ghj-skel ghj-skel-logo"></div>';
      return '<div class="ghj-skel-card" aria-hidden="true">' +
        '<div class="ghj-skel-card-head">' + head +
          '<div><div class="ghj-skel ghj-skel-line lg w70"></div><div class="ghj-skel ghj-skel-line w40" style="margin:0"></div></div></div>' +
        '<div class="ghj-skel ghj-skel-line w90"></div><div class="ghj-skel ghj-skel-line w60"></div>' +
        '<div style="margin-top:14px"><span class="ghj-skel ghj-skel-pill"></span><span class="ghj-skel ghj-skel-pill"></span>' + (kind === 'job' ? '<span class="ghj-skel ghj-skel-pill"></span>' : '') + '</div>' +
        '<div class="ghj-skel-card-foot"><div class="ghj-skel ghj-skel-line w30" style="margin:0"></div><div class="ghj-skel ghj-skel-btn"></div></div>' +
      '</div>';
    },
    cards(kind, n) {
      let out = '<div class="ghj-skel-grid" role="status" aria-label="Loading">';
      for (let i = 0; i < (n || 6); i++) out += this.card(kind);
      return out + '<span class="ghj-sr-only">Loading…</span></div>';
    },
    detail() {
      return '<div class="ghj-skel-detail" role="status" aria-label="Loading">' +
        '<div class="ghj-skel-hero"><div class="ghj-skel ghj-skel-logo"></div><div><div class="ghj-skel ghj-skel-line lg w60"></div><div class="ghj-skel ghj-skel-line w40"></div><div class="ghj-skel ghj-skel-line w30" style="margin:0"></div></div></div>' +
        '<div class="ghj-skel-row"><div class="ghj-skel"></div><div class="ghj-skel"></div><div class="ghj-skel"></div><div class="ghj-skel"></div></div>' +
        '<div class="ghj-skel ghj-skel-line lg w30"></div><div class="ghj-skel ghj-skel-line w90"></div><div class="ghj-skel ghj-skel-line w80"></div><div class="ghj-skel ghj-skel-line w90"></div><div class="ghj-skel ghj-skel-line w50"></div>' +
        '<span class="ghj-sr-only">Loading…</span></div>';
    },
    docs(n) {
      let out = '<div role="status" aria-label="Checking documents">';
      for (let i = 0; i < (n || 1); i++) {
        out += '<div class="ghj-skel-doc" aria-hidden="true"><div><div class="ghj-skel ghj-skel-line w50"></div><div class="ghj-skel ghj-skel-line w30" style="margin:0"></div></div><div class="ghj-skel ghj-skel-btn"></div></div>';
      }
      return out + '<span class="ghj-sr-only">Checking documents…</span></div>';
    },
    list(n) {   // stacked rows, e.g. admin pending jobs
      let out = '<div role="status" aria-label="Loading">';
      for (let i = 0; i < (n || 3); i++) out += '<div class="ghj-skel-card" style="margin-bottom:14px" aria-hidden="true"><div class="ghj-skel ghj-skel-line lg w50"></div><div class="ghj-skel ghj-skel-line w30"></div><div class="ghj-skel ghj-skel-line w80" style="margin:0"></div></div>';
      return out + '<span class="ghj-sr-only">Loading…</span></div>';
    },
  };

  /* ============================================================
     CONNECTION STATUS — offline / servers unreachable
     ============================================================ */
  const net = (function () {
    let el, hideT, lastReport = 0;
    function supabaseBase() {
      try { return (typeof SB_URL !== 'undefined' && SB_URL) || (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.SUPABASE_URL) || ''; } catch (e) { return ''; }
    }
    function ensure() {
      if (el) return el;
      el = doc.createElement('div');
      el.id = 'ghj-net-banner';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<span class="ghj-net-dot"></span><span class="ghj-net-text"></span><button type="button">Retry</button>';
      el.querySelector('button').addEventListener('click', retry);
      doc.body.appendChild(el);
      return el;
    }
    function show(text, ok) {
      ensure();
      clearTimeout(hideT);
      el.querySelector('.ghj-net-text').textContent = text;
      el.classList.remove('slow');
      el.classList.toggle('ok', !!ok);
      el.classList.add('show');
      if (ok) hideT = setTimeout(hide, 2600);
    }
    function hide() { if (el) el.classList.remove('show'); }
    async function ping() {
      const base = supabaseBase();
      const url = base ? base.replace(/\/+$/, '') + '/auth/v1/health' : '/favicon.png';
      const ctl = window.AbortController ? new AbortController() : null;
      const t = setTimeout(() => ctl && ctl.abort(), 6000);
      try {
        // health may answer 401 without an apikey — any HTTP answer means "reachable"
        await _origFetch(url + (url.indexOf('?') < 0 ? '?' : '&') + '_=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined, headers: (base && typeof APP_CONFIG !== 'undefined') ? { apikey: APP_CONFIG.SUPABASE_ANON_KEY } : {} });
        return true;
      } catch (e) { return false; } finally { clearTimeout(t); }
    }
    async function retry() {
      const btn = el && el.querySelector('button');
      if (btn) busy(btn, true);
      el.querySelector('.ghj-net-text').textContent = 'Checking your connection…';
      const ok = navigator.onLine !== false && await ping();
      if (btn) busy(btn, false);
      if (ok) {
        show('You\'re back online.', true);
        doc.dispatchEvent(new CustomEvent('ghj:online'));
      } else {
        show(navigator.onLine === false
          ? 'You\'re offline. Check your Wi-Fi or mobile data, then retry.'
          : 'We still can\'t reach GamHub Jobs. Please try again in a moment.');
      }
    }
    window.addEventListener('offline', () => show('You\'re offline. You can keep reading and typing. Sending works again when you reconnect.'));
    window.addEventListener('online', () => { show('You\'re back online.', true); doc.dispatchEvent(new CustomEvent('ghj:online')); });
    let slow = 0;
    return {
      /** A request is still waiting after a while: say so, and stop saying it when the last slow one ends. */
      slow() {
        slow++;
        if (el && el.classList.contains('show') && !el.classList.contains('slow')) return;
        show('Still working. Your connection seems slow.'); el.classList.add('slow');
      },
      slowDone() { slow = Math.max(0, slow - 1); if (!slow && el && el.classList.contains('slow')) hide(); },
      report() {
        if (now() - lastReport < 15000) return;
        lastReport = now();
        show(navigator.onLine === false
          ? 'You\'re offline. Check your Wi-Fi or mobile data, then retry.'
          : 'We couldn\'t connect to GamHub Jobs. Check your connection and retry.');
      },
      hide, retry,
    };
  })();

  /* ============================================================
     REQUESTS TO SUPABASE — progress bar, time limit, one more try
     for questions that only read, and connection errors. Answers
     are passed on unchanged.
     ============================================================ */
  const LIMIT = { read: 30000, write: 45000, program: 60000 };   // slow phone connections need this long
  const READS = /\/rest\/v1\/rpc\/(get_|list_|browse_|count_|admin_list|admin_overview|admin_research|admin_contributors?$|admin_discover_(list|insights|setup|waiting)|document_path)/;
  const GATEWAY = [502, 503, 504];
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  /** One request with a time limit. The limit also covers an answer that starts and then stops arriving. */
  function timed(input, init, ms) {
    if (!window.AbortController) return _origFetch(input, init);
    const ctl = new AbortController(), own = init && init.signal;
    if (own) { if (own.aborted) ctl.abort(own.reason); else own.addEventListener('abort', () => ctl.abort(own.reason), { once: true }); }
    // The name keeps the library from asking three more times by itself.
    const late = Object.assign(new Error('Failed to fetch (no answer in time)'), { name: 'AbortError' });
    let onTime = true;
    setTimeout(() => { onTime = false; ctl.abort(late); }, ms);
    return _origFetch(input, Object.assign({}, init, { signal: ctl.signal })).catch((err) => { throw onTime ? err : late; });
  }
  const _origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (_origFetch) {
    window.fetch = function (input, init) {
      let url = '';
      try { url = typeof input === 'string' ? input : (input && input.url) || ''; } catch (e) {}
      const isSupabase = /supabase\.(co|in)\//.test(url) || (typeof SB_URL !== 'undefined' && SB_URL && url.indexOf(SB_URL) === 0);
      const background = /grant_type=refresh_token|\/auth\/v1\/health|\/rest\/v1\/jobs\?limit=1/.test(url);
      if (!isSupabase) return _origFetch(input, init);
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      const path = url.split('?')[0], reads = method === 'GET' || method === 'HEAD' || READS.test(path);
      const ms = /\/functions\/v1\//.test(path) ? LIMIT.program : reads ? LIMIT.read : LIMIT.write;
      let waiting = null, said = false;
      if (!background) { progress.start(250); waiting = setTimeout(() => { said = true; net.slow(); }, 10000); }
      const over = () => { if (background) return; progress.done(); clearTimeout(waiting); if (said) net.slowDone(); };
      // The library repeats GET by itself; the database's own functions are asked with POST.
      const again = reads && method === 'POST';
      const ask = () => timed(input, init, ms);
      return ask().then(
        (res) => (again && GATEWAY.includes(res.status) ? pause(1000).then(ask) : res),
        (err) => { if (again && err && err.name === 'TypeError' && navigator.onLine !== false) return pause(1000).then(ask); throw err; }
      ).then(
        (res) => { over(); if (res.status >= 500) console.warn('[GHJ]', path.split('/').pop(), res.status); return res; },
        (err) => {
          over();
          // The connection failed or the time limit passed (not a request that was cancelled on purpose)
          if (err && (err.name !== 'AbortError' || /no answer in time/.test(err.message)) && err.name !== 'TimeoutError') net.report();
          throw err;
        }
      );
    };
  }

  /* ============================================================
     PAGE TRANSITIONS — direction-aware, wraps showView()
     ============================================================ */
  const DETAIL_VIEWS = { 'job-details': 1, 'company-profile': 1, 'talent-profile': 1 };
  let _navBack = false, _navBackT = null, _backUsedAt = -1e9;
  // The app's own popstate handler may switch views on a later tick, so
  // the "Back" flag stays armed briefly and is consumed by the next switch.
  window.addEventListener('popstate', () => {
    if (now() - _backUsedAt < 50) return;   // this Back was already handled synchronously
    _navBack = true;
    clearTimeout(_navBackT);
    _navBackT = setTimeout(() => { _navBack = false; }, 500);
  }, true);

  function wrapShowView() {
    const orig = window.showView;
    if (typeof orig !== 'function' || orig.__ghjWrapped) return;
    const wrapped = function (id) {
      const prev = (typeof currentView !== 'undefined') ? currentView : null;
      const result = orig.apply(this, arguments);
      safe(() => {
        const el = doc.getElementById('view-' + id);
        if (!el || !el.classList.contains('active')) return;
        if (prev === id) return;            // re-showing the same page: leave its animation alone
        el.classList.remove('ghj-enter-detail', 'ghj-enter-back', 'ghj-enter-none');
        // window.event is the event being handled right now — true when the
        // app's own popstate handler (registered before ours) is the caller.
        const ev = window.event;
        if (_navBack || (ev && ev.type === 'popstate')) { el.classList.add('ghj-enter-back'); _navBack = false; _backUsedAt = now(); }
        else if (DETAIL_VIEWS[id] && !DETAIL_VIEWS[prev]) el.classList.add('ghj-enter-detail');
        progress.flash();
        doc.dispatchEvent(new CustomEvent('ghj:viewchange', { detail: { from: prev, to: id } }));
      });
      return result;
    };
    wrapped.__ghjWrapped = true;
    window.showView = wrapped;
  }

  /* ============================================================
     AUTH MODAL — animated close (open already animates)
     ============================================================ */
  function wrapAuthModal() {
    const origClose = window.closeAuthModal;
    const origShow = window.showAuthModal;
    if (typeof origClose !== 'function' || origClose.__ghjWrapped) return;
    let closeTimer = null;
    const overlay = () => doc.getElementById('ghj-auth-overlay');
    const close = function () {
      const ov = overlay();
      const args = arguments, self = this;
      if (!ov || !ov.classList.contains('open') || reduced()) return origClose.apply(self, args);
      if (closeTimer) return;
      ov.classList.add('ghj-closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        ov.classList.remove('ghj-closing');
        origClose.apply(self, args);
      }, 180);
    };
    close.__ghjWrapped = true;
    window.closeAuthModal = close;
    if (typeof origShow === 'function') {
      const show = function () {
        if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
        const ov = overlay();
        if (ov) ov.classList.remove('ghj-closing');
        return origShow.apply(this, arguments);
      };
      window.showAuthModal = show;
    }
  }

  /* ============================================================
     UNEXPECTED ERRORS — friendly, throttled, no technical details
     ============================================================ */
  let _lastCrashToast = 0;
  function looksLikeNetwork(reason) {
    const m = String((reason && (reason.message || reason)) || '').toLowerCase();
    return m.includes('failed to fetch') || m.includes('networkerror') || m.includes('network request failed') || m.includes('load failed');
  }
  function fromOurCode(stack) {
    return !stack || String(stack).indexOf(location.origin) !== -1;
  }
  function friendlyCrash() {
    if (now() - _lastCrashToast < 20000) return;
    _lastCrashToast = now();
    showToast('Something didn\'t work as expected. Please try again. If it keeps happening, refresh the page.', 'error', 8000, {
      action: { label: 'Refresh page', onClick: () => location.reload() },
    });
  }
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    if (looksLikeNetwork(r)) { net.report(); return; }
    if (r && r.name === 'AbortError') return;
    if (fromOurCode(r && r.stack)) friendlyCrash();
  });
  window.addEventListener('error', (e) => {
    if (!e || !e.filename || e.filename.indexOf(location.origin) !== 0) return;   // ignore extensions / third-party
    if (e.message && /ResizeObserver loop/.test(e.message)) return;
    friendlyCrash();
  });

  /* ============================================================
     OPENING EXPERIENCE — dismiss #ghj-boot when the app is ready
     ============================================================ */
  function finishBoot() {
    const mode = root.getAttribute('data-ghj-boot');
    const boot = doc.getElementById('ghj-boot');
    if (!mode || !boot) { if (boot) boot.remove(); return; }

    const started = window.__ghjBootStart || 0;
    const minShow = mode === 'intro' ? 1100 : 0;      // intro: first-ever visit only
    const entity = /^\/(job|company|talent)\/[^/]+/.test(location.pathname);

    const reveal = () => {
      if (!root.hasAttribute('data-ghj-boot')) return;
      const isLanding = !!doc.querySelector('#view-landing.active');
      const done = () => {
        root.removeAttribute('data-ghj-boot');
        boot.remove();
        if (mode === 'intro' && isLanding && !reduced()) {
          root.classList.add('ghj-hero-stagger');
          setTimeout(() => root.classList.remove('ghj-hero-stagger'), 1400);
        }
      };
      if (reduced()) return done();
      boot.classList.add('ghj-boot-leaving');
      setTimeout(done, 400);
    };

    const waitEntity = (cb) => {
      if (!entity) return cb();
      const t0 = now();
      (function check() {
        if (doc.querySelector('#view-job-details.active, #view-company-profile.active, #view-talent-profile.active') || now() - t0 > 900) cb();
        else setTimeout(check, 40);
      })();
    };

    waitEntity(() => {
      const elapsed = now() - started;
      const wait = Math.max(0, minShow - elapsed);
      requestAnimationFrame(() => setTimeout(reveal, wait));
    });

    const skip = boot.querySelector('.ghj-boot-skip');
    if (skip) skip.addEventListener('click', reveal);
  }

  /* ============================================================
     INIT
     ============================================================ */
  // toast is replaced immediately so early calls get the new look
  window.toast = function (msg, type, duration, opts) { return showToast(msg, type, duration, opts); };

  window.GHJFeedback = {
    toast: showToast, busy, fieldError, clearFieldError,
    state, removeState, problem, leaving, unavailable, skeleton, progress, net,
  };

  // The career guide or interview practice could not be downloaded: its page says so instead of "Loading" for ever.
  doc.addEventListener('ghj:chunkfailed', (e) => {
    if (e.detail !== 'career') return;
    ['ch-root', 'ip-root'].forEach((id) => {
      const wait = doc.querySelector('#' + id + ' > .ip-empty');
      if (wait) wait.replaceWith(problem({ title: 'This page could not be loaded', retry: () => location.reload(),
        error: { code: 'NETWORK', message: 'GamHub Jobs could not be reached. Check your connection and try again.' } }));
    });
  });

  function init() {
    safe(wrapShowView);
    safe(wrapAuthModal);
    safe(wrapAsyncActions);
    safe(finishBoot);
  }
  // Deferred scripts run BEFORE DOMContentLoaded (readyState is already
  // "interactive" then). This file is last, so a DOMContentLoaded
  // listener added here runs after script.js's own startup (routing,
  // refresh-restore) and after smart-search.js's showView hook, making
  // our showView wrapper the outermost one.
  if (doc.readyState === 'complete') init();
  else doc.addEventListener('DOMContentLoaded', init);
})();
