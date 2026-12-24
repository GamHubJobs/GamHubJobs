/* ============================================================
   GAMHUB JOBS — APP CONFIGURATION
   ============================================================ */
/* Line icons for this file's UI templates (inline SVG). Message text
   (WhatsApp) and CV content deliberately keep their emoji. */
const GHJ_UI_ICON = {
  pin: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  briefcase: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  cash: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>',
  clipboard: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>',
  note: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/></svg>',
  check: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
  gift: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="4" x="3" y="8" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>',
  building: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/></svg>',
  rocket: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
  clock: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
};

const APP_CONFIG = {
  SUPABASE_URL:      'https://whrlhlssojgpbcwregmf.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndocmxobHNzb2pncGJjd3JlZ21mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2NTg4NjUsImV4cCI6MjA4OTIzNDg2NX0.4T2hePXxyJ8KdKjbVpGax7wh2ruPCkd2BxHUlcuedno',
};

(function validateConfig() {
  const required = [
    ['SUPABASE_URL',      APP_CONFIG.SUPABASE_URL],
    ['SUPABASE_ANON_KEY', APP_CONFIG.SUPABASE_ANON_KEY],
  ];
  const missing = required.filter(([, val]) =>
    !val || val.includes('REPLACE') || val.trim() === ''
  );
  if (missing.length > 0) {
    window.addEventListener('DOMContentLoaded', () => {
      missing.forEach(([key]) =>
        toast('Configuration error — ' + key + ' is missing. Please contact support.', 'error', 8000)
      );
    });
  }
})();

/* ============================================================
   UTILITIES
   ============================================================ */
function h(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#39;');
}

function sanitizeText(val, maxLen) {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, maxLen || 2000);
}

function sanitizeUrl(val) {
  const s = String(val || '').trim();
  return /^https?:\/\//i.test(s) ? s.slice(0, 500) : '';
}

function sanitizeEmail(val) {
  const s = String(val || '').trim().slice(0, 254);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
}

function sanitizeNumber(val, min, max) {
  const n = parseInt(val, 10);
  if (isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeCVPhoto(val) {
  const s = String(val || '');
  // Only accept small base64 JPEG/PNG data URLs (as produced by the photo
  // upload flow itself) — anything else is dropped rather than persisted.
  if (!/^data:image\/(jpe?g|png);base64,[a-z0-9+/=]+$/i.test(s)) return '';
  if (s.length > 700000) return ''; // safety ceiling, ~500KB decoded
  return s;
}

function sanitizeJobPayload(payload) {
  return {
    title:        sanitizeText(payload.title,        120),
    company:      sanitizeText(payload.company,      100),
    email:        sanitizeEmail(payload.email)  || '',
    location:     sanitizeText(payload.location,     100),
    deadline:     sanitizeText(payload.deadline,      50),
    description:  sanitizeText(payload.description, 5000),
    requirements: sanitizeText(payload.requirements,2000),
    type:         sanitizeText(payload.type,          50),
    salary:       sanitizeText(payload.salary,        80),
    experience:   sanitizeText(payload.experience,    80),
    industry:     sanitizeText(payload.industry,      80),
    website:      sanitizeUrl(payload.website),
    apply_url:    sanitizeUrl(payload.apply_url),
    logo_url:     sanitizeUrl(payload.logo_url),
    perks:        sanitizeText(payload.perks,        500),
    plan:         sanitizeText(payload.plan,           30) || 'free',
    plan_label:   sanitizeText(payload.plan_label,     60) || 'Free Listing',
    plan_price:   Number(payload.plan_price) || 0,
    approved:     false,
    submitted_at: payload.submitted_at || new Date().toISOString(),
  };
}

/* ============================================================
   PLAN CARD SELECTION (shared by Post-a-Job & Talent Board)
   Each .plan-card carries data-plan / data-label / data-price.
   Clicking a card selects it exclusively within its own
   .plan-cards container and refreshes the submit button copy.
   ============================================================ */
function selectPlanCard(el, scope) {
  const container = el.closest('.plan-cards');
  if (!container) return;
  container.querySelectorAll('.plan-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  if (scope === 'talent') {
    if (typeof tbUpdatePlanSubmitUI === 'function') tbUpdatePlanSubmitUI(el);
  } else if (scope === 'company') {
    if (typeof updateCompanyPlanSubmitUI === 'function') updateCompanyPlanSubmitUI(el);
  } else {
    updateJobPlanSubmitUI(el);
  }
}

function updateJobPlanSubmitUI(el) {
  const plan  = el.dataset.plan  || 'free';
  const label = el.dataset.label || 'Free Listing';
  const price = Number(el.dataset.price || 0);
  const labelEl = document.getElementById('submit-btn-label');
  const noteEl  = document.getElementById('submit-btn-note');
  // Short, fixed button label so it never overflows on small screens. The
  // plan name (which used to make the label long) now lives in the note.
  if (labelEl) labelEl.textContent = 'Submit via WhatsApp';
  if (noteEl) {
    noteEl.textContent = plan === 'free'
      ? 'Free listings are reviewed manually within 24 hours. No payment required.'
      : `${label}: reviewed within 24 hours. GMD ${price.toLocaleString()} — our team will reach out to arrange payment.`;
  }
  // Plan card selection is a click-toggled CSS class, not a native
  // form control, so it's invisible to the delegated draft-save
  // listener — save explicitly on every plan change.
  if (typeof pjSaveDraftDebounced === 'function') pjSaveDraftDebounced();
  if (typeof ghjHideGmailStatus === 'function') ghjHideGmailStatus();
}

function toast(msg, type='default', duration=3500) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icons = { success:'✅', error:'❌', gold:'✦', default:'ℹ️' };
  el.innerHTML = `<span>${icons[type]||'ℹ️'}</span> ${h(msg)}`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';
    el.style.transition = 'all 0.3s';
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* Form validation feedback: highlights the field with an inline
   message (motion.js → GHJFeedback.fieldError) AND shows the toast,
   so the user sees both what is wrong and where. Falls back to the
   toast alone if the feedback layer isn't loaded. Returns null so
   validators can write: return ghjInvalid('pj-title', '…'); */
function ghjInvalid(fieldId, msg) {
  try {
    if (window.GHJFeedback && typeof GHJFeedback.fieldError === 'function') GHJFeedback.fieldError(fieldId, msg);
  } catch (e) {}
  toast(msg, 'error');
  return null;
}

function slug(s) {
  return (s||'unnamed').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}

/* ============================================================
   GHJ LIGHTBOX — SITE-WIDE IMAGE VIEWER
   One reusable full-size image viewer for every image on the
   site (company logos, talent avatars, portfolio work samples,
   CV Builder photo, etc). Any <img> opts in with just:
     class="ghj-lightbox-trigger"
   Optional extras:
     data-ghj-lightbox="<url>"          — override the URL shown
       in the viewer (default: the image's own current `src`, so
       logos/avatars that swap through onerror fallback chains
       always show whichever file actually loaded, not a stale
       first guess).
     data-ghj-lightbox-caption="<text>" — caption text (default:
       the image's own `alt` text).
     data-ghj-lightbox-group="<key>"    — images sharing the same
       group key become one browsable gallery with Prev/Next
       (e.g. every work-sample image in one talent's portfolio).
       Omit for a standalone image.
   No other markup or per-section wiring is needed anywhere else
   in the codebase — every section just adds these attributes to
   its own <img> tags.

   Click handling runs on a CAPTURE-phase document listener, so it
   always intercepts and stops the click before it can bubble into
   a card's own "open profile/detail page" handler — regardless of
   whether that handler is attached directly to the card or
   delegated on document — so clicking a logo/avatar/photo opens
   the viewer instead of navigating away, everywhere, with zero
   changes needed to any existing card-click logic.
   ============================================================ */
const GHJLightbox = (function () {
  let items = [];   // [{src, caption}, ...] currently open gallery
  let index = 0;
  let zoomed = false;
  let touchStartX = null;

  function el() {
    let lb = document.getElementById('ghj-lightbox');
    if (lb) return lb;
    lb = document.createElement('div');
    lb.id = 'ghj-lightbox';
    lb.className = 'ghj-lightbox';
    lb.innerHTML = `
      <button type="button" class="ghj-lightbox-close" aria-label="Close">&times;</button>
      <button type="button" class="ghj-lightbox-nav ghj-lightbox-prev" aria-label="Previous image">&#10094;</button>
      <img class="ghj-lightbox-img" src="" alt="">
      <button type="button" class="ghj-lightbox-nav ghj-lightbox-next" aria-label="Next image">&#10095;</button>
      <div class="ghj-lightbox-caption"></div>
      <div class="ghj-lightbox-counter"></div>
    `;
    document.body.appendChild(lb);
    return lb;
  }

  function render() {
    const lb = el();
    const item = items[index];
    if (!item) return;
    const img = lb.querySelector('.ghj-lightbox-img');
    img.src = item.src;
    img.alt = item.caption || '';
    img.classList.remove('ghj-lightbox-zoomed');
    zoomed = false;
    lb.querySelector('.ghj-lightbox-caption').textContent = item.caption || '';
    const counter = lb.querySelector('.ghj-lightbox-counter');
    counter.textContent = items.length > 1 ? (index + 1) + ' / ' + items.length : '';
    const showNav = items.length > 1;
    lb.querySelector('.ghj-lightbox-prev').style.display = showNav ? '' : 'none';
    lb.querySelector('.ghj-lightbox-next').style.display = showNav ? '' : 'none';
  }

  function open(list, startIndex) {
    items = (list || []).filter(it => it && it.src);
    if (!items.length) return;
    index = Math.min(Math.max(startIndex || 0, 0), items.length - 1);
    render();
    el().classList.add('ghj-lightbox-open');
    document.body.style.overflow = 'hidden';
  }
  function openSingle(src, caption) { open([{ src, caption }], 0); }
  function close() {
    const lb = document.getElementById('ghj-lightbox');
    if (!lb) return;
    lb.classList.remove('ghj-lightbox-open');
    document.body.style.overflow = '';
  }
  function prev() {
    if (items.length < 2) return;
    index = (index - 1 + items.length) % items.length;
    render();
  }
  function next() {
    if (items.length < 2) return;
    index = (index + 1) % items.length;
    render();
  }
  function toggleZoom() {
    const lb = document.getElementById('ghj-lightbox');
    if (!lb) return;
    zoomed = !zoomed;
    lb.querySelector('.ghj-lightbox-img').classList.toggle('ghj-lightbox-zoomed', zoomed);
  }

  function srcFor(node) {
    if (node.dataset.ghjLightbox) return node.dataset.ghjLightbox;
    return (node.tagName === 'IMG') ? (node.currentSrc || node.src) : '';
  }
  function captionFor(node) {
    return node.dataset.ghjLightboxCaption || node.getAttribute('alt') || '';
  }
  /* Gathers every trigger sharing this element's group (in DOM
     order) into a gallery list; an ungrouped/lone element just
     becomes a 1-item "gallery" (no Prev/Next shown). */
  function galleryFor(triggerEl) {
    const group = triggerEl.dataset.ghjLightboxGroup;
    if (!group) return { list: [{ src: srcFor(triggerEl), caption: captionFor(triggerEl) }], index: 0 };
    const nodes = Array.from(document.querySelectorAll('.ghj-lightbox-trigger[data-ghj-lightbox-group="' + CSS.escape(group) + '"]'));
    const list = nodes.map(n => ({ src: srcFor(n), caption: captionFor(n) }));
    return { list, index: Math.max(nodes.indexOf(triggerEl), 0) };
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.ghj-lightbox-trigger');
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      const { list, index: idx } = galleryFor(trigger);
      open(list, idx);
      return;
    }
    const lb = document.getElementById('ghj-lightbox');
    if (!lb || !lb.classList.contains('ghj-lightbox-open')) return;
    if (e.target.closest('.ghj-lightbox-close') || e.target.id === 'ghj-lightbox') { close(); return; }
    if (e.target.closest('.ghj-lightbox-prev')) { prev(); return; }
    if (e.target.closest('.ghj-lightbox-next')) { next(); return; }
    if (e.target.classList.contains('ghj-lightbox-img')) { toggleZoom(); }
  }, true); // capture phase — always wins over card-level click handlers

  document.addEventListener('keydown', (e) => {
    const lb = document.getElementById('ghj-lightbox');
    if (!lb || !lb.classList.contains('ghj-lightbox-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') prev();
    if (e.key === 'ArrowRight') next();
  });

  /* Basic swipe support for mobile Prev/Next. */
  document.addEventListener('touchstart', (e) => {
    const lb = document.getElementById('ghj-lightbox');
    if (!lb || !lb.classList.contains('ghj-lightbox-open')) return;
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const lb = document.getElementById('ghj-lightbox');
    if (!lb || !lb.classList.contains('ghj-lightbox-open') || touchStartX === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(dx) >= 40) { if (dx > 0) prev(); else next(); }
  }, { passive: true });

  return { open, openSingle, close, prev, next };
})();

/* ============================================================
   COMPANY LOGO HELPER
   Tries to load assets/logos/{company-slug}.png/.jpg/.webp
   Falls back to initials if no logo file exists.
   ============================================================ */
function getCompanyLogoHTML(companyName, size, cssClass) {
  const sz       = size     || 40;
  const cls      = cssClass || 'job-card-logo';
  const safeSlg  = slug(companyName || 'company');
  const initials = (companyName || 'CO').split(' ')
    .slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('');

  /* Resolve base path relative to where index.html lives, so it
     works at the root AND on GitHub Pages subdirectories — and,
     importantly, whether the current URL is a real static path or
     one of our virtual /job/<id>, /company/<id> routes (see
     js/ghj-router.js#getAssetBaseDir). */
  const basePath = (function() {
    const dir = (typeof GHJRouter !== 'undefined')
      ? GHJRouter.getAssetBaseDir()
      : (function () {
          const path = window.location.pathname;
          return path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
        })();
    return dir + 'assets/logos/' + safeSlg;
  })();

  // The build lists the logo files that exist, so initials appear at once instead of after three failed downloads.
  if (typeof GHJ_LOGOS !== 'undefined' && !GHJ_LOGOS.includes(safeSlg)) {
    return `<div class="company-logo-wrap" style="width:${sz}px;height:${sz}px;" aria-hidden="true"><span class="company-logo-initials" style="display:flex">${h(initials)}</span></div>`;
  }

  const formats = [basePath + '.png', basePath + '.jpg', basePath + '.webp'];

  return `
    <div class="company-logo-wrap" style="width:${sz}px;height:${sz}px;" aria-label="${h(companyName || 'Company')} logo">
      <img
        src="${formats[0]}"
        data-fallbacks="${formats[1]}|${formats[2]}"
        alt="${h(companyName || '')} logo"
        loading="lazy" decoding="async"
        class="${cls} company-logo-img ghj-lightbox-trigger"
        onerror="
          var fb = this.dataset.fallbacks ? this.dataset.fallbacks.split('|') : [];
          if (fb.length) {
            this.src = fb[0];
            this.dataset.fallbacks = fb.slice(1).join('|');
          } else {
            this.style.display='none';
            var wrap = this.closest('.company-logo-wrap');
            if (wrap) { var sp = wrap.querySelector('.company-logo-initials'); if(sp) sp.style.display='flex'; }
          }
        "
      >
      <span class="company-logo-initials" style="display:none;">${initials}</span>
    </div>
  `;
}
/* ============================================================
   VIEW ROUTING
   ============================================================ */
const VIEWS = ['landing','wizard','builder','preview','job-search','job-details','employer','coverletter','privacy','terms','talent-board','talent-post','talent-profile','smart-search','account','summary-helper','portfolio-helper','portfolio-desc-helper','work-desc-helper','job-desc-helper','job-req-helper','career-guide','interview-prep','companies','company-profile','add-company','add-company-desc-helper','not-found','update-company','update-job','update-talent','dashboard','admin'];

/* ── Known deep-linkable path patterns ──────────────────────────
   Everything else typed/linked into the address bar (typos, dead
   links, removed pages) falls through to the 'not-found' view.
   Kept as a function (not a static list) since a couple of the
   "known" paths are patterns (/job/<id>), not exact strings. */
function ghjIsKnownPath(pathname) {
  const p = pathname.replace(/\/$/, '') || '/';
  if (p === '/' || p === '/index.html') return true;
  if (/^\/job\/.+/.test(p)) return true;
  if (p === '/career-guidance') return true;
  // Retired standalone Interview Prep URL — redirected to Job Search on load.
  if (p === '/interview-prep') return true;
  // "Meet the Developer" overlay (developer.js) manages its own
  // history entries independently of showView()/VIEW_ROUTES — this
  // just stops a direct load or refresh on /developer from being
  // treated as an unrecognised path and showing the 404 view
  // underneath the overlay.
  if (p === '/developer') return true;
  // Company and Talent profile pages share the same clean-path
  // scheme as /job/<id> — see js/ghj-router.js.
  if (typeof GHJRouter !== 'undefined' && GHJRouter.isKnownEntityPath(p)) return true;
  // Main-nav pages (Smart AI Search, Cover Letter, Job Search,
  // Companies, Talent Board, Career Guide, Interview Prep, Post a
  // Job, CV Builder) — see VIEW_ROUTES/GHJ_PATH_TO_VIEW above.
  if (Object.prototype.hasOwnProperty.call(GHJ_PATH_TO_VIEW, p)) return true;
  return false;
}

/* ── Entity detail views: which route type each one belongs to,
   and which list view to fall back to when the shared id no
   longer exists or when leaving via Back. Shared by showView(),
   the popstate handler, and the deep-link restorer below. ── */
const ENTITY_VIEW_TYPE = {
  'job-details':     'job',
  'company-profile':  'company',
  'talent-profile':   'talent',
};
const ENTITY_LIST_VIEW = { job: 'job-search', company: 'companies', talent: 'talent-board' };
let currentView = 'landing';

/* ── Dedicated-page QA helpers: hash routes + back/forward support ──
   These three views are reached via buttons (never modals) and get
   their own URL so the browser Back button and deep-linking work. */
const QA_HELPER_ROUTES = {
  'summary-helper':  '#/talent-board/summary-assistant',
  'job-desc-helper': '#/post-job/description-assistant',
  'job-req-helper':  '#/post-job/requirements-assistant',
  'add-company-desc-helper': '#/add-company/description-assistant',
};
const QA_HELPER_FIRST_FIELD = {
  'summary-helper':  'tb-qa-jobtitle',
  'job-desc-helper': 'jd-qa-purpose',
  'job-req-helper':  'jr-qa-education',
  'add-company-desc-helper': 'ac-qa-whatwedo',
};

/* ── Refresh persistence: remember the current page so a browser
   refresh returns the user to it instead of the landing page.
   Only views that render fully from their own persisted/loaded
   data (not a runtime-only selection) are safe to restore cold —
   'job-details' and 'talent-profile' need a specific job/profile
   object handed to them by whatever list the user clicked from,
   so they're deliberately left out; a refresh there falls back to
   the last safe view instead (job-search / talent-board). The QA
   helper pages already get their own restore via QA_HELPER_ROUTES
   + location.hash, so they're excluded here too. */
const GHJ_LAST_VIEW_KEY = 'ghj_last_view';
const GHJ_RESTORABLE_VIEWS = [
  'wizard', 'builder', 'preview', 'job-search', 'employer',
  'coverletter', 'privacy', 'terms', 'talent-board', 'talent-post',
  'smart-search', 'account', 'career-guide', 'companies', 'dashboard', 'admin',
];

/* ── Main-nav pages: one clean, shareable, bookmarkable path per
   top-level section, so the address bar shows /cover-letter,
   /job-search, etc instead of staying on '/' (or a bare '#') for
   every section. Entity detail pages (/job/<id> etc, ghj-router.js)
   and the QA helper pages (QA_HELPER_ROUTES, hash-based) already
   manage their own URL, so they're deliberately left out of this
   map — showView() below only applies VIEW_ROUTES to ids that
   aren't one of those. 'landing' → '/' is included so Back/Forward
   into the homepage (see popstate handler) is handled the same way
   as every other nav page. */
const VIEW_ROUTES = {
  'landing':        '/',
  'smart-search':   '/smart-ai-search',
  'coverletter':    '/cover-letter',
  'job-search':     '/job-search',
  'companies':      '/companies',
  'talent-board':   '/talent-board',
  'career-guide':   '/career-guide',
  // No 'interview-prep' route: interview practice is job-integrated and
  // lives at /job/<id>?practice=interview (see ghjOpenEntityFromRoute).
  'employer':       '/post-a-job',
  'wizard':         '/cv-builder',
  'dashboard':      '/dashboard',
  'admin':          '/admin',
};
const GHJ_PATH_TO_VIEW = Object.keys(VIEW_ROUTES).reduce((map, viewId) => {
  map[VIEW_ROUTES[viewId]] = viewId;
  return map;
}, {});
function ghjNormalizedPathname(pathname) {
  return pathname.replace(/\/$/, '') || '/';
}
/* Set true only while the initial-load restorer (bottom of this
   file) is calling showView() for a path already in the address
   bar — makes showView() replaceState instead of pushState so a
   plain refresh doesn't grow browser history. Every real click/nav
   call leaves this false and gets its own Back/Forward entry. */
let _ghjRestoringRoute = false;
/* Set true only while opening a shared Career Guidance results
   link (window.location.pathname === '/career-guidance'). That
   path is a distinct, pre-existing share-link format for a specific
   quiz result (see cgShareResults()/GHJSEO's 'career-guide' entry)
   — separate from '/career-guide', the plain nav-page path this
   same view id now also owns. Without this guard the VIEW_ROUTES
   block below would immediately overwrite a visitor's shared
   /career-guidance link with /career-guide the moment the page
   they landed on called showView('career-guide'). */
let _ghjSuppressViewRoute = false;

/* The typefaces people can choose for a CV. Only the CV and letter pages need them. */
function ghjLoadCvFonts() {
  if (document.getElementById('ghj-cv-fonts')) return;
  const l = document.createElement('link');
  l.id = 'ghj-cv-fonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;0,700;1,300;1,400&family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Poppins:wght@300;400;500;600&family=Roboto+Slab:wght@300;400;600&family=Pacifico&family=Baloo+2:wght@400;600&family=Orbitron:wght@400;600&display=swap';
  document.head.appendChild(l);
}

function showView(id) {
  // Always close the mobile drawer on navigation — guaranteed, even if
  // something later in this function throws, so "Post a Job" (and every
  // other drawer link) never leaves the menu open over the new page.
  closeMobileNav();

  // Leaving a job's interview practice: stop the timer and keep the
  // draft answer (interview-prep.js).
  if (currentView === 'interview-prep' && id !== 'interview-prep' && typeof ipTeardown === 'function') {
    ipTeardown();
  }

  VIEWS.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (!el) return;
    el.classList.remove('active');
  });
  const target = document.getElementById(`view-${id}`);
  if (!target) return;
  target.classList.add('active');
  currentView = id;
  window.scrollTo({ top: 0, behavior: 'smooth' });

  document.body.className = document.body.className
    .replace(/\bview-\S+/g, '').trim();
  document.body.classList.add('view-' + id);

  updateActiveNavLink(id);

  /* ── GA4: virtual page view for this SPA "page" ──────────────
     showView() is the single place every view switch funnels
     through, so this is the one spot that needs to fire a
     page_view for GA4's default Pages/engagement reports to see
     anything beyond the very first real page load. */
  _gtag('page_view', {
    page_title:    document.title,
    page_location: window.location.href,
    page_path:     '/' + id,
  });

  /* ── Refresh persistence: remember where the user is ──────
     Landing clears the saved view (refreshing there should stay
     on landing, its normal default). Views that need a runtime
     selection (job-details, talent-profile) and the QA helper
     pages (which use their own hash route) intentionally leave
     the last saved view untouched. */
  try {
    if (id === 'landing') {
      localStorage.removeItem(GHJ_LAST_VIEW_KEY);
    } else if (GHJ_RESTORABLE_VIEWS.includes(id)) {
      localStorage.setItem(GHJ_LAST_VIEW_KEY, id);
    }
  } catch {}

  if (id === 'builder')     setupBuilderContext();
  if (id === 'preview')     renderCV();
  if (id === 'employer')    initEmployerPortal();
  if (id === 'coverletter') initCoverLetter();
  if (id === 'job-search')  initJobSearchView();
  // Career Guide is now a hub (career-hub.js); its "Match Quiz" tab
  // still runs the original assessment via cgInit() (career-guide.js).
  if (id === 'career-guide') {
    if (typeof chInit === 'function') chInit();
    else if (typeof cgInit === 'function') cgInit();
  }
  // Interview practice is job-integrated: it is only ever opened for a
  // specific listing via ipOpenForJob(jobId) (interview-prep.js).
  if (id === 'interview-prep' && typeof ipInit === 'function') ipInit();
  if (id === 'companies'    && typeof initCompaniesView === 'function')  initCompaniesView();
  if (id === 'add-company'  && typeof initAddCompanyForm === 'function') initAddCompanyForm();

  /* ── QA helper dedicated pages: own URL + focus management ── */
  if (QA_HELPER_ROUTES[id]) {
    if (location.hash !== QA_HELPER_ROUTES[id]) {
      history.pushState({ qaHelper: id }, '', QA_HELPER_ROUTES[id]);
    }
    const firstField = document.getElementById(QA_HELPER_FIRST_FIELD[id]);
    if (firstField) setTimeout(() => firstField.focus(), 350);
  } else if (Object.values(QA_HELPER_ROUTES).includes(location.hash)) {
    // Navigated away from a helper page without going through its
    // own back button (e.g. clicked a nav link) — clear the route.
    history.pushState(null, '', location.pathname + location.search);
  }

  /* ── Entity detail pages (job-details/company-profile/talent-
     profile) set their own canonical /job/<id> (etc) URL via
     GHJRouter.setEntityUrl() from openJobPage()/openCompanyProfile()/
     tbOpenProfilePage() — nothing to do here when landing on one.
     Leaving one any other way (nav link, search, filters) needs
     the URL cleared back to '/' so it doesn't keep pointing at
     content no longer on screen. ── */
  if (!ENTITY_VIEW_TYPE[id] && !_ghjOpeningEntityRoute && typeof GHJRouter !== 'undefined' && GHJRouter.isKnownEntityPath(location.pathname)) {
    GHJRouter.clearEntityUrl();
  }

  /* ── Main-nav pages: sync the address bar to VIEW_ROUTES[id] ──
     (Smart AI Search, Cover Letter, Job Search, Companies, Talent
     Board, Career Guide, Interview Prep, Post a Job, CV Builder,
     Home). Skipped when the URL already matches — that covers both
     "already on this page" clicks and popstate restores, where the
     browser has already moved the address bar for us. Runs after
     the entity-URL cleanup above so leaving a /job/<id> page for,
     say, Companies ends on '/companies', not '/'. */
  if (VIEW_ROUTES[id] && !_ghjSuppressViewRoute) {
    const targetPath = VIEW_ROUTES[id];
    if (ghjNormalizedPathname(location.pathname) !== targetPath) {
      const state = { ghjView: id };
      if (_ghjRestoringRoute) history.replaceState(state, '', targetPath);
      else history.pushState(state, '', targetPath);
    }
  }

  if (['wizard', 'builder', 'preview', 'coverletter'].includes(id)) ghjLoadCvFonts();
  document.dispatchEvent(new CustomEvent('ghj:view', { detail: id }));

  /* ── fire tour hints for every view ── */
  if (typeof GHJTour !== 'undefined') GHJTour.triggerView(id);

  /* ── SEO: sync title/meta/canonical for this view (no-op for
     job-details/company-profile/talent-profile — those get their
     meta from openJobPage()/openCompanyProfile()/tbOpenProfilePage()
     just before this runs) ── */
  if (typeof GHJSEO !== 'undefined') GHJSEO.applyView(id);
}

/* Browser Back/Forward support for the QA helper dedicated pages
   AND for Job/Company/Talent detail pages (see js/ghj-router.js). */
window.addEventListener('popstate', (e) => {
  const hash = location.hash;
  const matchedId = Object.keys(QA_HELPER_ROUTES).find(k => QA_HELPER_ROUTES[k] === hash);
  if (matchedId) {
    showView(matchedId);
    return;
  }

  const route = typeof GHJRouter !== 'undefined' ? GHJRouter.parseCurrentRoute() : null;
  if (route) {
    // If Back/Forward only changed the *section* hash on an entity
    // page that's already open (path form only — parseCurrentRoute
    // doesn't look at the hash), just swap the visible tab instead
    // of re-fetching and re-rendering the whole page.
    const activeNav = typeof GHJDetailNav !== 'undefined'
      ? GHJDetailNav.getActiveFor(route.type, route.id)
      : null;
    // (Not when moving forward into a job's interview practice URL —
    // that needs the full open below so ?practice=interview is honoured.)
    const toPractice = new URLSearchParams(location.search).get('practice') === 'interview';
    if (activeNav && ENTITY_VIEW_TYPE[currentView] === route.type && !toPractice) {
      activeNav.restoreSection(location.hash.replace(/^#/, ''));
      return;
    }
    ghjOpenEntityFromRoute(route, { isRestore: true });
    return;
  }

  // Left a helper page via Back — return to its parent page.
  if (QA_HELPER_ROUTES[currentView]) {
    const parent = currentView === 'summary-helper' ? 'talent-post' : 'employer';
    showView(parent);
    return;
  }

  // Left an entity detail page via Back (URL no longer matches any
  // route) — return to the matching list view instead of leaving
  // the old entity content on screen under a bare '/' URL.
  if (ENTITY_VIEW_TYPE[currentView]) {
    showView(ENTITY_LIST_VIEW[ENTITY_VIEW_TYPE[currentView]]);
    return;
  }

  // Back/Forward landed on (or between) plain main-nav pages —
  // Smart AI Search, Cover Letter, Job Search, Companies, Talent
  // Board, Career Guide, Interview Prep, Post a Job, CV Builder, or
  // Home. showView() itself won't re-push here since the browser
  // has already moved the address bar to this exact path.
  const navViewId = GHJ_PATH_TO_VIEW[ghjNormalizedPathname(location.pathname)];
  if (navViewId && navViewId !== currentView) {
    showView(navViewId);
  }
});

/* ── Stop bare href="#" nav links from also following their own
   default action ─────────────────────────────────────────────
   Every top-nav link (desktop bar + mobile drawer) is written as
   <a href="#" onclick="showView('...')"> with no `return false`.
   The onclick runs first and correctly pushes the clean path
   (e.g. /post-a-job) — but immediately afterward, since nothing
   cancelled it, the browser still carries out the anchor's own
   default action: navigating to the empty in-page fragment on
   TOP of whatever showView() just pushed. That's what turns
   /post-a-job into /post-a-job#, and it also adds a SECOND,
   redundant history entry beside the one showView() already
   pushed — so Back needed two presses instead of one. Delegated
   + capture-phase so it covers every such link (including any
   added later) without editing 50+ individual onclick attributes.
   Exact match only — in-page anchors like #priv-3/#terms-7 (the
   Privacy/Terms table of contents) are left to navigate normally. */
document.addEventListener('click', function (e) {
  const a = e.target.closest('a[href="#"]');
  if (a) e.preventDefault();

  // Links to the site's own pages have real addresses, so they can be opened in a new tab,
  // copied and followed by search engines. A plain click stays inside the app.
  const go = e.target.closest('a[data-go]');
  if (!go || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  document.querySelectorAll('.nav-menu[open]').forEach(m => m.removeAttribute('open'));
  showView(go.dataset.go);
}, true);
document.addEventListener('click', function (e) {
  document.querySelectorAll('.nav-menu[open]').forEach(m => { if (!m.contains(e.target)) m.removeAttribute('open'); });
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.nav-menu[open]').forEach(m => { m.removeAttribute('open'); m.querySelector('summary').focus(); });
});

/* ── Single dispatch point for opening a Job/Company/Talent page
   from a route: initial page load, browser Back/Forward, or a
   plain in-app deep link. Looks the id up in each entity's own
   data source and shows a "not found" fallback (the matching list
   view, never the homepage) when the shared id no longer exists.
   { isRestore:true } tells the target open*Page() function to
   replaceState instead of pushState, so restoring from a URL
   that's already correct doesn't create a redundant history
   entry. ── */
let _ghjOpeningEntityRoute = false;

function ghjOpenEntityFromRoute(route, opts) {
  const isRestore = !!(opts && opts.isRestore);
  const { type, id } = route;
  // An approved company or profile from the database may still be loading: wait for it once before saying it is gone.
  if ((type === 'company' || type === 'talent') && !(opts && opts.loaded)) {
    const known = type === 'company' ? (typeof getCompanyById === 'function' && getCompanyById(id))
      : (typeof TB_PROFILES !== 'undefined' && TB_PROFILES.some(p => String(p.id) === String(id)));
    if (!known && document.readyState !== 'complete' && !window.GHJPlatform) {
      window.addEventListener('load', () => ghjOpenEntityFromRoute(route, opts), { once: true });
      return;
    }
    if (!known && window.GHJPlatform) {
      const path = location.pathname;
      const retry = () => { if (location.pathname === path) ghjOpenEntityFromRoute(route, Object.assign({}, opts, { loaded: true })); };
      // A company page lists its jobs, so wait for them too (4 seconds at most).
      const jobs = type === 'company' ? Promise.race([GHJPlatform.loadDatabaseJobs(), new Promise((r) => setTimeout(r, 4000))]) : null;
      Promise.all([GHJPlatform.loadDirectory(), jobs]).then(retry, retry);
      return;
    }
  }
  // Which section tab (if any) the shared/restored URL points at —
  // e.g. /talent/<id>#portfolio opens straight to the Portfolio tab.
  const section = location.hash ? location.hash.replace(/^#/, '') : null;

  if (type === 'job') {
    const job = (typeof JOB_LISTINGS !== 'undefined') ? JOB_LISTINGS.find(j => String(j.id) === String(id)) : null;
    // /job/<id>?practice=interview → that job's interview practice. Read
    // before the intermediate showView() below rewrites the address bar.
    // Only when restoring from the URL (refresh / deep link / Back-Forward):
    // a normal click such as "Back to job" must open the job page itself.
    const wantsPractice = isRestore && new URLSearchParams(location.search).get('practice') === 'interview';
    // job-search is preloaded (initJobSearchView) before the detail
    // overlay shows, so Back returns to a fully-rendered list. Guard
    // this intermediate showView() call so it doesn't trip the
    // "left an entity page" URL cleanup below while we're still on
    // our way to opening the job a moment later.
    _ghjOpeningEntityRoute = true;
    // On Back/Forward/deep-link restores, replace rather than push the
    // intermediate list URL — pushing here used to wipe the browser's
    // Forward history every time a job page was restored.
    const _wasRestoring = _ghjRestoringRoute;
    if (isRestore) _ghjRestoringRoute = true;
    showView('job-search');
    _ghjRestoringRoute = _wasRestoring;
    _ghjOpeningEntityRoute = false;
    if (job) {
      setTimeout(() => {
        openJobPage(job, { isRestore, section });
        if (wantsPractice && typeof ipOpenForJob === 'function') ipOpenForJob(job.id, { isRestore: true });
      }, 200);
    } else {
      if (window.GHJFeedback) GHJFeedback.unavailable('job');
      else toast('Job not found — showing all available jobs.', 'default', 4000);
      if (typeof GHJRouter !== 'undefined') GHJRouter.clearEntityUrl();
    }
    return;
  }

  if (type === 'company') {
    // openCompanyProfile() already handles the not-found case
    // (toast + showView('companies')) — just hand it the id.
    if (typeof openCompanyProfile === 'function') {
      setTimeout(() => openCompanyProfile(id, { isRestore, section }), 0);
    }
    return;
  }

  if (type === 'talent') {
    if (typeof tbLoadLocalProfiles === 'function') tbLoadLocalProfiles();
    const profile = (typeof TB_PROFILES !== 'undefined') ? TB_PROFILES.find(p => String(p.id) === String(id)) : null;
    _ghjOpeningEntityRoute = true;
    showView('talent-board');
    _ghjOpeningEntityRoute = false;
    if (profile) {
      setTimeout(() => tbOpenProfilePage(profile, { isRestore, section }), 300);
    } else {
      if (window.GHJFeedback) GHJFeedback.unavailable('talent');
      else toast('Profile not found — showing all profiles.', 'default', 4000);
      if (typeof GHJRouter !== 'undefined') GHJRouter.clearEntityUrl();
    }
  }
}

/* Highlight the nav link matching the current view (and any of its
   sub-views, e.g. job-details belongs under Job Search) */
const NAV_GROUP_MAP = {
  'smart-search':   'smart-search',
  'coverletter':    'coverletter',
  'wizard':         'wizard',
  'builder':        'wizard',
  'preview':        'wizard',
  'job-search':     'job-search',
  'job-details':    'job-search',
  'talent-board':   'talent-board',
  'talent-post':    'talent-board',
  'talent-profile': 'talent-board',
  'summary-helper': 'talent-board',
  'career-guide':   'career-guide',
  'interview-prep': 'job-search',   // job-integrated practice belongs under Job Search
  'employer':       'employer',
  'job-desc-helper': 'employer',
  'job-req-helper':  'employer',
  'companies':        'companies',
  'company-profile':  'companies',
  'add-company':      'companies',
  'add-company-desc-helper': 'companies'
};
function updateActiveNavLink(id) {
  const activeGroup = NAV_GROUP_MAP[id] || null;
  document.querySelectorAll('.nav-links a[data-view], #mobile-drawer a[data-view], #tabbar a[data-view]').forEach(a => {
    const on = a.dataset.view === (activeGroup || id);
    a.classList.toggle('active-nav-link', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.querySelectorAll('.nav-menu').forEach(m => m.classList.toggle('has-active', !!m.querySelector('.active-nav-link')));
}

/* ── Navbar: collapse links into the menu when they don't fit ──
   The space the link row needs depends on state, not just width:
   signed-in users get a wider account area (avatar, email, Log out,
   My Account), emails vary in length, and browser zoom/fonts vary.
   A fixed breakpoint can't cover that, and the old fallback (a
   sideways-scrolling link row) hid links off-screen. So measure:
   if the links would overflow, add #navbar.nav-collapsed, which shows
   the existing Menu button + drawer instead (styles.css). Phones
   (≤768px) already use the menu via CSS and are left alone. */
(function () {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;
  const links = navbar.querySelector('.nav-links');
  const actions = navbar.querySelector('.nav-actions');
  if (!links || !actions) return;
  const PHONE = window.matchMedia('(max-width: 768px)');
  let raf = 0;

  function fit() {
    raf = 0;
    if (PHONE.matches) { navbar.classList.remove('nav-collapsed'); return; }
    // Measure with the links shown (no paint happens in between).
    navbar.classList.remove('nav-collapsed', 'nav-tight');
    const items = links.querySelectorAll('a');
    const lastLink = items[items.length - 1];
    const doesNotFit = () => links.scrollWidth > links.clientWidth + 1 ||
      (lastLink && lastLink.getBoundingClientRect().right > actions.getBoundingClientRect().left - 8);
    let overflowing = doesNotFit();
    // Step 1: free space by showing only the avatar (email in its tooltip).
    if (overflowing) { navbar.classList.add('nav-tight'); overflowing = doesNotFit(); }
    // Step 2: still no room → Menu button + drawer.
    if (overflowing) navbar.classList.remove('nav-tight');
    navbar.classList.toggle('nav-collapsed', overflowing);
    const pill = document.getElementById('nav-user-pill');
    const email = document.getElementById('nav-user-email');
    // Only write when it changes — writing an attribute is itself a DOM
    // mutation and would re-trigger this check every frame.
    if (pill && email && pill.title !== (email.textContent || '')) pill.title = email.textContent || '';
    // Widened while the menu was open and the links fit again → close it.
    const drawer = document.getElementById('mobile-drawer');
    if (!overflowing && drawer && drawer.classList.contains('open') && typeof closeMobileNav === 'function') closeMobileNav();
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(fit); }

  window.addEventListener('resize', schedule, { passive: true });
  if (PHONE.addEventListener) PHONE.addEventListener('change', schedule);
  // Sign-in/out swaps the account buttons and email text.
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(actions, { attributes: true, childList: true, subtree: true, characterData: true });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  window.addEventListener('load', schedule);
  window.ghjFitNav = fit;
  fit();
})();

/* ── Navbar: background/shadow on scroll (all breakpoints) + ──
   auto-hide on scroll-down / reveal on scroll-up (mobile only) ── */
(function () {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;

  const MOBILE_QUERY = window.matchMedia('(max-width: 768px)');
  const REVEAL_THRESHOLD = 72;   // px scrolled past top before we ever hide
  const DIRECTION_BUFFER = 6;    // ignore tiny scroll jitters

  let lastY = window.scrollY;
  let ticking = false;
  let drawerOpen = false;

  // Keeps <body class="nav-hidden"> in lockstep with navbar's own
  // 'nav-hidden' class, so --navbar-h (styles.css) collapses to 0 at
  // the same time the navbar translates out of view — otherwise views
  // and their sticky sub-headers keep reserving 72px for a navbar
  // that's no longer there, leaving a blank gap at the top.
  function setNavHidden(hidden) {
    navbar.classList.toggle('nav-hidden', hidden);
    document.body.classList.toggle('nav-hidden', hidden);
  }

  function applyScrollState() {
    const y = Math.max(window.scrollY, 0);
    navbar.classList.toggle('scrolled', y > 20);

    if (!MOBILE_QUERY.matches || drawerOpen) {
      setNavHidden(false);
      lastY = y;
      ticking = false;
      return;
    }

    const delta = y - lastY;

    if (y <= REVEAL_THRESHOLD) {
      setNavHidden(false);
    } else if (delta > DIRECTION_BUFFER) {
      setNavHidden(true);        // scrolling down → hide
    } else if (delta < -DIRECTION_BUFFER) {
      setNavHidden(false);       // scrolling up → reveal
    }

    lastY = y;
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(applyScrollState);
      ticking = true;
    }
  }, { passive: true });

  // If the viewport crosses the mobile breakpoint, don't leave the
  // navbar stuck hidden on desktop widths.
  MOBILE_QUERY.addEventListener('change', () => {
    setNavHidden(false);
    lastY = window.scrollY;
  });

  // Exposed so toggleMobileNav()/closeMobileNav() can keep the navbar
  // visible (and pinned) while the mobile drawer is open.
  window.__setNavDrawerOpen = function (isOpen) {
    drawerOpen = isOpen;
    if (isOpen) setNavHidden(false);
  };
})();

function toggleMobileNav() {
  const drawer = document.getElementById('mobile-drawer');
  const burger = document.getElementById('hamburger');
  drawer.classList.toggle('open');
  burger.classList.toggle('open');
  if (typeof window.__setNavDrawerOpen === 'function') {
    window.__setNavDrawerOpen(drawer.classList.contains('open'));
  }
}
function closeMobileNav() {
  document.getElementById('mobile-drawer').classList.remove('open');
  document.getElementById('hamburger').classList.remove('open');
  if (typeof window.__setNavDrawerOpen === 'function') {
    window.__setNavDrawerOpen(false);
  }
}
function scrollToFeatures() { showView('landing'); setTimeout(()=>document.getElementById('features')?.scrollIntoView({behavior:'smooth'}),100); }
function scrollToHow()      { showView('landing'); setTimeout(()=>document.getElementById('how')?.scrollIntoView({behavior:'smooth'}),100); }

/* ============================================================
   FREE LISTING RATE LIMITER
   Tracks how many free listings a user has created within a
   rolling time window. Paid listings are never affected.
   ============================================================ */
const FREE_LISTING_RULES = {
  job:     { max: 1, windowDays: 3650,  label: 'job listing'     },
  talent:  { max: 1, windowDays: 3650,  label: 'talent profile'  },
  company: { max: 1, windowDays: 3650,  label: 'company listing' },
};

const FREE_LISTING_KEYS = {
  job:     'ghj_free_job_timestamps',
  talent:  'ghj_free_talent_timestamps',
  company: 'ghj_free_company_timestamps',
};

const FREE_LISTING_LIMIT_MESSAGES = {
  job:     'Free Job listing limit reached.',
  talent:  'Free Profile listing limit reached.',
  company: 'Free Company listing limit reached.',
};

/**
 * Cooldown is tracked per authenticated user, not globally — each
 * user id gets its own timestamp bucket in localStorage.
 * @param {'job'|'talent'|'company'} type
 */
function freeListingStorageKey(type) {
  const base = FREE_LISTING_KEYS[type];
  const uid  = (typeof currentUser !== 'undefined' && currentUser && currentUser.id)
    ? currentUser.id
    : 'anon';
  return base + '_' + uid;
}

/**
 * Returns all timestamps within the current window for a given type.
 * @param {'job'|'talent'|'company'} type
 */
function freeListingGetTimestamps(type) {
  const rule = FREE_LISTING_RULES[type];
  const key  = freeListingStorageKey(type);
  const windowMs = rule.windowDays * 24 * 60 * 60 * 1000;
  const cutoff   = Date.now() - windowMs;
  let stored = [];
  try {
    stored = JSON.parse(localStorage.getItem(key) || '[]');
  } catch(e) {
    stored = [];
  }
  // Only keep timestamps within the rolling window
  return stored.filter(ts => ts > cutoff);
}

/**
 * Returns how many free listings of this type remain in the current window.
 * @param {'job'|'talent'|'company'} type
 */
function freeListingCountRemaining(type) {
  const rule   = FREE_LISTING_RULES[type];
  const recent = freeListingGetTimestamps(type);
  return Math.max(0, rule.max - recent.length);
}

/**
 * Records a new free listing timestamp.
 * Counted when the WhatsApp message is prepared: the browser cannot tell
 * whether the user pressed Send.
 * @param {'job'|'talent'|'company'} type
 */
function freeListingRecordUsage(type) {
  const key  = freeListingStorageKey(type);
  const rule = FREE_LISTING_RULES[type];
  const windowMs = rule.windowDays * 24 * 60 * 60 * 1000;
  const cutoff   = Date.now() - windowMs;
  let stored = [];
  try {
    stored = JSON.parse(localStorage.getItem(key) || '[]');
  } catch(e) {
    stored = [];
  }
  // Prune old entries, then add the new one
  stored = stored.filter(ts => ts > cutoff);
  stored.push(Date.now());
  try {
    localStorage.setItem(key, JSON.stringify(stored));
  } catch(e) {}
}

/**
 * Shows a clear "rate limit reached" toast/banner to the user.
 * @param {'job'|'talent'|'company'} type
 */
function freeListingShowLimitMessage(type) {
  // The limit is counted when WhatsApp opens, not when the message is sent, so
  // give people who never pressed Send a way back to their submission.
  const lastUrl = ghjLastSubmissionUrl(type);
  toast(
    (FREE_LISTING_LIMIT_MESSAGES[type] || 'Free listing limit reached.') +
      (lastUrl ? ' Did you press Send in WhatsApp? You can open it again.' : ''),
    'error',
    lastUrl ? 12000 : 6000,
    lastUrl ? { action: { label: 'Open WhatsApp', onClick: () => window.open(lastUrl, '_blank', 'noopener,noreferrer') } } : undefined
  );
}

/* ============================================================
   WHATSAPP SUBMISSION HAND-OFF
   Shared by Post a Job, List Your Company and Post My Profile.
   GamHub Jobs only receives a submission when the user presses Send in
   WhatsApp, so the screens must never claim it already arrived.
   ============================================================ */
const GHJ_LAST_SUBMISSION_KEY = 'ghj_last_submission_';

function ghjLastSubmissionKey(type) {
  const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.id) || 'anon';
  return GHJ_LAST_SUBMISSION_KEY + type + '_' + uid;
}
function ghjLastSubmissionUrl(type) {
  let url = '';
  try { url = localStorage.getItem(ghjLastSubmissionKey(type)) || ''; } catch (e) {}
  return url.startsWith('https://wa.me/') ? url : '';
}
/** Opens WhatsApp and points the panel's visible link at the same message, in
    case the browser blocked the new tab. */
function ghjOpenWhatsAppSubmission(type, url, linkId) {
  try { localStorage.setItem(ghjLastSubmissionKey(type), url); } catch (e) {}
  const link = document.getElementById(linkId);
  if (link) link.href = url;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/* ============================================================
   DATA STORES
   ============================================================ */
const rateLimiter = (() => {
  const BUCKETS = {
    supabase_write:   { maxCalls: 5,  windowMs: 60000  },
    supabase_read:    { maxCalls: 20, windowMs: 60000  },
    supabase_profile: { maxCalls: 10, windowMs: 60000  },
    scraper:          { maxCalls: 2,  windowMs: 120000 },
    auth:             { maxCalls: 5,  windowMs: 60000  },
  };
  const log = {};

  function check(key) {
    const bucket = BUCKETS[key];
    if (!bucket) return true;
    const now = Date.now();
    if (!log[key]) log[key] = [];
    log[key] = log[key].filter(ts => now - ts < bucket.windowMs);
    if (log[key].length >= bucket.maxCalls) {
      const wait = Math.ceil((bucket.windowMs - (now - log[key][0])) / 1000);
      console.warn('[RateLimit] ' + key + ' blocked — retry in ' + wait + 's');
      return false;
    }
    log[key].push(now);
    return true;
  }

  function waitSeconds(key) {
    const bucket = BUCKETS[key];
    if (!bucket || !log[key] || !log[key].length) return 0;
    const now = Date.now();
    const active = log[key].filter(ts => now - ts < bucket.windowMs);
    if (!active.length || active.length < bucket.maxCalls) return 0;
    return Math.ceil((bucket.windowMs - (now - active[0])) / 1000);
  }

  return { check, waitSeconds };
})();

const STORAGE_KEYS = {
  wizard: 'gamhubjobs_cv_wizard',
  cvData: 'gamhubjobs_cv_data',
  theme:  'gamhubjobs_cv_theme',
  saved:  'folio_saved_jobs',
};

function loadData(key) {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEYS[key])) || null; } catch { return null; }
}
function saveData(key, val) {
  try { localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(val)); } catch(e) { console.warn('Storage error', e); }
}

/* ============================================================
   PROFESSION DATA
   ============================================================ */
const PROFESSIONS = [
  { id:'marketing', icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>', label:'Marketing Specialist',      desc:'Experts in brand, digital, and campaign strategy.',  tips:['Highlight campaigns & metrics','Show platforms you use','Include certifications like Google/HubSpot'] },
  { id:'business',  icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>', label:'Business Consultant',       desc:'Advisors who transform organisations and processes.',  tips:['List consulting engagements','Show measurable impact','Include frameworks used'] },
  { id:'teacher',   icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/></svg>', label:'Teacher / Academic',        desc:'Educators shaping the minds of tomorrow.',            tips:['List subjects & levels taught','Include curriculum experience','Add publications if any'] },
  { id:'software',  icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/></svg>', label:'Software Developer',        desc:'Builders of digital products and systems.',           tips:['Link to GitHub / portfolio','List programming languages','Include notable projects'] },
  { id:'engineer',  icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 10.27 7 3.34"/><path d="m11 13.73-4 6.93"/><path d="M12 22v-2"/><path d="M12 2v2"/><path d="M14 12h8"/><path d="m17 20.66-1-1.73"/><path d="m17 3.34-1 1.73"/><path d="M2 12h2"/><path d="m20.66 17-1.73-1"/><path d="m20.66 7-1.73 1"/><path d="m3.34 17 1.73-1"/><path d="m3.34 7 1.73 1"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="8"/></svg>',  label:'Engineer',                  desc:'Problem-solvers across mechanical, civil, and more.', tips:['List engineering tools','Include project outcomes','Add professional registration'] },
  { id:'data',      icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>', label:'Data Analyst',              desc:'Turning raw data into actionable insights.',          tips:['List tools: Excel, SQL, Python','Include data projects','Quantify insights delivered'] },
  { id:'product',   icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2"/><rect x="14" y="2" width="8" height="8" rx="1"/></svg>', label:'Product Manager',           desc:'Leaders who build products users love.',              tips:['Show product launches','List methodologies: Agile/Scrum','Quantify user growth'] },
  { id:'uxui',      icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 13-.654-4.736a4 4 0 0 0-2.756-3.266l-9.163-2.9a2 2 0 0 0-2.017.493l-.82.819a2 2 0 0 0-.492 2.017l2.9 9.163a4 4 0 0 0 3.266 2.756L13 18"/><path d="M18.648 12.352a1.205 1.205 0 0 1 1.704 0l1.296 1.296a1.205 1.205 0 0 1 0 1.704l-6.296 6.296a1.205 1.205 0 0 1-1.704 0l-1.296-1.296a1.205 1.205 0 0 1 0-1.704z"/><path d="m3 3 6.586 6.586"/><circle cx="11" cy="11" r="2"/></svg>', label:'UI/UX Designer',            desc:'Crafters of intuitive user experiences.',             tips:['Link to Figma/Behance portfolio','List design tools','Include case studies'] },
  { id:'graphic',   icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>', label:'Graphic Designer',          desc:'Visual storytellers for brands and media.',           tips:['Portfolio link is essential','List design software','Include client projects'] },
  { id:'writer',    icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 21h8"/><path d="m15 5 4 4"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/></svg>',  label:'Writer / Journalist',       desc:'Wordsmiths who inform, persuade and entertain.',      tips:['Add published work links','List publications/outlets','Include writing niches'] },
  { id:'photo',     icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/></svg>', label:'Photographer / Videographer',desc:'Visual artists capturing moments and stories.',       tips:['Portfolio/Instagram link key','List equipment & software','Include commercial work'] },
  { id:'architect', icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/></svg>', label:'Architect / Interior Designer',desc:'Designers of spaces and experiences.',             tips:['Link to project portfolio','List CAD tools','Include notable builds'] },
  { id:'finance',   icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>', label:'Finance / Accounting',      desc:'Stewards of financial health and compliance.',        tips:['List accounting software','Include certifications (ACCA, CPA)','Show cost-saving impact'] },
  { id:'scientist', icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/></svg>', label:'Scientist / Researcher',    desc:'Inquirers who advance knowledge.',                    tips:['List research publications','Include lab/field skills','Link to ResearchGate/ORCID'] },
  { id:'health',    icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></svg>', label:'Healthcare / Medical',      desc:'Practitioners dedicated to health and wellbeing.',    tips:['Include professional registration','List clinical skills','Show specialisations'] },
  { id:'legal',     icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/></svg>',  label:'Legal Professional',        desc:'Advisors, advocates, and legal experts.',            tips:['List bar admission/qualifications','Include practice areas','Add notable cases if possible'] },
  { id:'hr',        icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/></svg>', label:'HR Specialist',             desc:'People champions building great workplaces.',         tips:['Quantify people managed','Include HR software (Workday, BambooHR)','Show culture initiatives'] },
  { id:'sales',     icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>', label:'Sales / Customer Success',  desc:'Revenue drivers and relationship builders.',          tips:['Show revenue targets met','Include CRM tools (Salesforce)','List top deals closed'] },
  { id:'pm',        icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>', label:'Project Manager',           desc:'Orchestrators who deliver on time and budget.',       tips:['Include PM certifications (PMP, PRINCE2)','Show project budgets managed','List methodologies'] },
  { id:'student',   icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>', label:'Student / Graduate',        desc:'Fresh talent entering the professional world.',       tips:['Lead with education section','Include internships & extra-curriculars','Highlight GPA if strong'] },
  { id:'freelance', icon:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09"/><path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05"/></svg>', label:'Freelancer / Self-Employed',desc:'Independent professionals across every field.',       tips:['List major clients','Show range of services','Include testimonials / reviews'] },
];

/* ============================================================
   COLOR PALETTES
   ============================================================ */
const PALETTES = [
  { id:'gold-obsidian', name:'Gold Obsidian',   desc:'Luxury meets power',    colors:['#d4a853','#f0c97a','#1a1a2e','#080810'], primary:'#d4a853', accent:'#f0c97a', grad:'linear-gradient(90deg,#d4a853,#f0c97a)' },
  { id:'ocean-depth',   name:'Ocean Depth',     desc:'Deep & trustworthy',    colors:['#0a4f6e','#1a8fa8','#e0f4f8','#ffffff'], primary:'#0a4f6e', accent:'#1a8fa8', grad:'linear-gradient(90deg,#0a4f6e,#1a8fa8)' },
  { id:'ember',         name:'Ember',           desc:'Warm & energetic',      colors:['#c0392b','#e74c3c','#fff5f5','#ffffff'], primary:'#c0392b', accent:'#e74c3c', grad:'linear-gradient(90deg,#c0392b,#e74c3c)' },
  { id:'arctic',        name:'Arctic',          desc:'Clean & precise',       colors:['#2c3e50','#3498db','#ecf0f1','#ffffff'], primary:'#2c3e50', accent:'#3498db', grad:'linear-gradient(90deg,#2c3e50,#3498db)' },
  { id:'violet-noir',   name:'Violet Noir',     desc:'Creative & bold',       colors:['#6b21a8','#a855f7','#1a0a2e','#0a0010'], primary:'#6b21a8', accent:'#a855f7', grad:'linear-gradient(90deg,#6b21a8,#a855f7)' },
  { id:'sage-garden',   name:'Sage Garden',     desc:'Natural & calm',        colors:['#2d6a4f','#52b788','#f0f7f4','#ffffff'], primary:'#2d6a4f', accent:'#52b788', grad:'linear-gradient(90deg,#2d6a4f,#52b788)' },
  { id:'rose-gold',     name:'Rose Gold',       desc:'Elegant & refined',     colors:['#9b4d6d','#d4698c','#fff0f5','#ffffff'], primary:'#9b4d6d', accent:'#d4698c', grad:'linear-gradient(90deg,#9b4d6d,#d4698c)' },
  { id:'midnight-mono', name:'Midnight Mono',   desc:'Minimal & professional',colors:['#111111','#444444','#f0f0f0','#ffffff'], primary:'#111111', accent:'#555555', grad:'linear-gradient(90deg,#111,#555)' },
  { id:'citrus-punch',  name:'Citrus Punch',    desc:'Vibrant & youthful',    colors:['#d4660a','#f59e0b','#fffbeb','#ffffff'], primary:'#d4660a', accent:'#f59e0b', grad:'linear-gradient(90deg,#d4660a,#f59e0b)' },
  { id:'teal-coral',    name:'Teal & Coral',    desc:'Balanced & modern',     colors:['#0d6e6e','#2db5b5','#e84855','#fff'], primary:'#0d6e6e', accent:'#2db5b5', grad:'linear-gradient(90deg,#0d6e6e,#e84855)' },
  { id:'slate-pro',     name:'Slate Pro',       desc:'Corporate & dependable',colors:['#334155','#64748b','#f1f5f9','#ffffff'], primary:'#334155', accent:'#64748b', grad:'linear-gradient(90deg,#334155,#64748b)' },
  { id:'lavender-mist', name:'Lavender Mist',   desc:'Soft & approachable',   colors:['#5b4d9e','#8b7ec8','#f5f3ff','#ffffff'], primary:'#5b4d9e', accent:'#8b7ec8', grad:'linear-gradient(90deg,#5b4d9e,#8b7ec8)' },
];

/* ============================================================
   FONT STYLES
   ============================================================ */
const FONTS = [
  { id:'modern',      label:'Modern',      style:'Poppins',            display:'Poppins, sans-serif',                body:'Poppins, sans-serif',           sample:'Modern & Clean' },
  { id:'elegant',     label:'Elegant',     style:'Cormorant Garamond', display:'"Cormorant Garamond", serif',        body:'"Outfit", sans-serif',           sample:'Elegant & Refined' },
  { id:'slab',        label:'Slab Serif',  style:'Roboto Slab',        display:'"Roboto Slab", serif',              body:'"Outfit", sans-serif',           sample:'Strong & Structured' },
  { id:'handwritten', label:'Handwritten', style:'Pacifico',           display:'Pacifico, cursive',                  body:'"Outfit", sans-serif',           sample:'Creative & Personal' },
  { id:'playful',     label:'Playful',     style:'Baloo 2',            display:'"Baloo 2", cursive',                 body:'"Baloo 2", sans-serif',          sample:'Friendly & Approachable' },
  { id:'futuristic',  label:'Futuristic',  style:'Orbitron',           display:'Orbitron, sans-serif',               body:'"Outfit", sans-serif',           sample:'Bold & Futuristic' },
];

/* ============================================================
   WIZARD
   ============================================================ */
let wizardStep = 1;
let wizardData = loadData('wizard') || { profession: null, palette: null, font: null };

function initWizard() {
  renderProfessionGrid();
  renderPaletteGrid();
  renderFontGrid();
  if (wizardData.profession) {
    document.querySelectorAll('.profession-card').forEach(c => {
      if (c.dataset.id === wizardData.profession) c.classList.add('selected');
    });
    showProfessionHint(wizardData.profession);
  }
  if (wizardData.palette) {
    document.querySelectorAll('.palette-card').forEach(c => {
      if (c.dataset.id === wizardData.palette) c.classList.add('selected');
    });
  }
  if (wizardData.font) {
    document.querySelectorAll('.font-card').forEach(c => {
      if (c.dataset.id === wizardData.font) c.classList.add('selected');
    });
  }
  goToWizardStep(1);
}

function renderProfessionGrid() {
  const grid = document.getElementById('profession-grid');
  grid.innerHTML = PROFESSIONS.map(p => `
    <div class="profession-card" data-id="${p.id}" onclick="selectProfession('${p.id}')">
      <div class="p-icon">${p.icon}</div>
      <div class="p-label">${h(p.label)}</div>
    </div>
  `).join('');
}

function selectProfession(id) {
  document.querySelectorAll('.profession-card').forEach(c => c.classList.remove('selected'));
  document.querySelector(`.profession-card[data-id="${id}"]`).classList.add('selected');
  wizardData.profession = id;
  saveData('wizard', wizardData);
  showProfessionHint(id);
}

function showProfessionHint(id) {
  const p = PROFESSIONS.find(x => x.id === id);
  const hint = document.getElementById('profession-hint');
  if (!p) { hint.classList.remove('visible'); return; }
  hint.innerHTML = `
    <h4>${p.icon} ${h(p.label)}</h4>
    <p>${h(p.desc)}</p>
    <ul>${p.tips.map(t => `<li>${h(t)}</li>`).join('')}</ul>
  `;
  hint.classList.add('visible');
}

function renderPaletteGrid() {
  const grid = document.getElementById('palette-grid');
  grid.innerHTML = PALETTES.map(p => `
    <div class="palette-card" data-id="${p.id}" onclick="selectPalette('${p.id}')">
      <div class="palette-swatches">
        ${p.colors.map(c => `<div class="palette-swatch" style="background:${c}"></div>`).join('')}
      </div>
      <div class="palette-gradient" style="background:${p.grad}"></div>
      <div class="palette-name">${h(p.name)}</div>
      <div class="palette-desc">${h(p.desc)}</div>
    </div>
  `).join('');
}

function selectPalette(id) {
  document.querySelectorAll('.palette-card').forEach(c => c.classList.remove('selected'));
  document.querySelector(`.palette-card[data-id="${id}"]`).classList.add('selected');
  wizardData.palette = id;
  saveData('wizard', wizardData);
  const p = PALETTES.find(x => x.id === id);
  if (p) {
    document.documentElement.style.setProperty('--dw-primary', p.primary);
    document.documentElement.style.setProperty('--dw-accent', p.accent);
  }
}

function renderFontGrid() {
  const grid = document.getElementById('font-grid');
  grid.innerHTML = FONTS.map(f => `
    <div class="font-card" data-id="${f.id}" onclick="selectFont('${f.id}')">
      <div class="font-sample" style="font-family:${f.display}">${h(f.sample)}</div>
      <div class="font-meta-name">${h(f.label)}</div>
      <div class="font-meta-style" style="font-family:${f.display};font-size:11px">${h(f.style)}</div>
    </div>
  `).join('');
}

function selectFont(id) {
  document.querySelectorAll('.font-card').forEach(c => c.classList.remove('selected'));
  document.querySelector(`.font-card[data-id="${id}"]`).classList.add('selected');
  wizardData.font = id;
  saveData('wizard', wizardData);
  const f = FONTS.find(x => x.id === id);
  if (f) {
    document.documentElement.style.setProperty('--dw-font-display', f.display);
    document.documentElement.style.setProperty('--dw-font-body', f.body);
  }
}

function goToWizardStep(step) {
  wizardStep = step;
  document.querySelectorAll('.wizard-step-content').forEach((el,i) => {
    el.classList.toggle('active', i+1 === step);
  });
  document.querySelectorAll('.wsi-step').forEach((el,i) => {
    el.classList.toggle('active', i+1 === step);
    el.classList.toggle('done', i+1 < step);
  });
  document.getElementById('wizard-progress-fill').style.width = `${(step/3)*100}%`;
  document.getElementById('wizard-step-label').textContent = step;
  document.getElementById('wizard-prev-btn').style.visibility = step === 1 ? 'hidden' : 'visible';
  document.getElementById('wizard-next-btn').textContent = step === 3 ? 'Start Building →' : 'Continue →';
}

function wizardNext() {
  if (wizardStep === 1 && !wizardData.profession) { toast('Please select your profession first', 'error'); return; }
  if (wizardStep === 2 && !wizardData.palette)    { toast('Please choose a color palette', 'error'); return; }
  if (wizardStep === 3 && !wizardData.font)       { toast('Please select a font style', 'error'); return; }
 if (wizardStep < 3) { goToWizardStep(wizardStep + 1); return; }
  trackCVBuilderStarted(wizardData.profession); // ← ADD THIS LINE
  showView('builder');
  toast('Design saved! Now fill in your details.', 'gold');
}

function wizardPrev() {
  if (wizardStep > 1) goToWizardStep(wizardStep - 1);
}

/* ============================================================
   BUILDER
   ============================================================ */
let builderStep = 1;
let autoSaveTimer = null;

const BUILDER_TIPS = {
  personal: {
    default: 'Write a concise 2-3 sentence summary focusing on your most relevant experience and top skills.',
    marketing: 'Mention your key specialisations (digital, brand, content) and a notable achievement in your summary.',
    teacher: 'State the subjects, age groups, and curriculum systems you are experienced with.',
    sales: 'Lead with your track record — revenue targets hit, conversion rates, or deals closed.',
  },
  skills: {
    default: 'List 6-10 skills. Focus on what\'s most relevant to the roles you\'re applying for.',
    software: 'Include programming languages, frameworks, and tools. Be specific (React, not just "JavaScript").',
    data: 'List tools like Excel, SQL, Python, Tableau. Include statistical methods if relevant.',
    uxui: 'Include design tools (Figma, Sketch), prototyping methods, and research techniques.',
  },
  edu: {
    default: 'List your most recent qualification first. Include professional certifications too.',
    student: 'Your education is your strongest asset. Include your GPA, relevant coursework, and any honours.',
    finance: 'Professional qualifications (ACCA, CIMA, CFA) are as important as your degree here.',
  },
};

function getTip(section) {
  const wiz = loadData('wizard') || {};
  const prof = wiz.profession || 'default';
  const tips = BUILDER_TIPS[section] || {};
  return tips[prof] || tips.default || '';
}

function setupBuilderContext() {
  const wiz = loadData('wizard') || {};
  const prof = PROFESSIONS.find(p => p.id === wiz.profession) || { icon:GHJ_UI_ICON.briefcase, label:'Professional' };
  const pal  = PALETTES.find(p => p.id === wiz.palette) || { name:'Default' };
  const fnt  = FONTS.find(f => f.id === wiz.font) || { label:'Default' };

  document.getElementById('builder-badges').innerHTML = `
    <div class="context-badge"><span class="cb-icon">${prof.icon}</span>${h(prof.label)}</div>
    <div class="context-badge">${h(pal.name)}</div>
    <div class="context-badge"><span class="cb-icon">Aa</span>${h(fnt.label)}</div>
  `;

  const achievLabels = { uxui:'Case Studies', graphic:'Case Studies', writer:'Published Work', photo:'Portfolio', scientist:'Research & Publications' };
  const achLabel = achievLabels[wiz.profession] || 'Projects & Achievements';
  document.getElementById('achievements-title').textContent = achLabel;

  document.getElementById('tip-personal').innerHTML = `<strong>Tip:</strong> ${h(getTip('personal'))}`;
  document.getElementById('tip-skills').innerHTML   = `<strong>Tip:</strong> ${h(getTip('skills'))}`;
  document.getElementById('tip-edu').innerHTML      = `<strong>Tip:</strong> ${h(getTip('edu'))}`;

  const steps = ['Personal','Skills','Experience','Education','Projects','Contact'];
  document.getElementById('builder-progress').innerHTML = steps.map((s,i) => `
    <div class="bp-step ${i===0?'active':''}" data-step="${i+1}" onclick="goToBuilderStep(${i+1})">${i+1}. ${s}</div>
  `).join('');

  loadBuilderData();

  if (autoSaveTimer) clearInterval(autoSaveTimer);
  autoSaveTimer = setInterval(autoSave, 8000);

  goToBuilderStep(builderStep);
}

/* ============================================================
   CV BUILDER — PROFILE PHOTO
   ============================================================ */
let cvPhotoDataUrl = null;
const CV_PHOTO_MAX_BYTES  = 2 * 1024 * 1024; // 2MB, matches the on-screen "max 2MB" hint
const CV_PHOTO_OUTPUT_SIZE = 360;            // exported square size — small enough for autosave/localStorage and fast PDF export

function handleProfilePhotoUpload(event) {
  const input = event.target;
  const file  = input.files && input.files[0];
  input.value = ''; // reset so re-selecting the same file still fires 'change'
  if (!file) return;

  if (!/^image\/(jpe?g|png)$/i.test(file.type)) {
    toast('Please upload a JPG or PNG image.', 'error');
    return;
  }
  if (file.size > CV_PHOTO_MAX_BYTES) {
    toast('That photo is too large — please choose an image under 2MB.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onerror = () => toast('Could not read that image. Please try another file.', 'error');
  reader.onload = (e) => {
    const img = new Image();
    img.onerror = () => toast('Could not load that image. Please try another file.', 'error');
    img.onload = () => {
      try {
        const dataUrl = cropPhotoToSquareDataUrl(img);
        setProfilePhoto(dataUrl);
        autoSave();
        toast('Profile photo updated', 'gold', 2500);
      } catch (err) {
        console.error('[Photo]', err);
        toast('Could not process that image. Please try another file.', 'error');
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Centre-crops the uploaded image to a square and re-encodes it at a
// modest, fixed resolution — keeps the circular preview sharp while
// keeping autosave payloads and PDF exports small and fast.
function cropPhotoToSquareDataUrl(img) {
  const size   = CV_PHOTO_OUTPUT_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width  = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const iw = img.naturalWidth  || img.width;
  const ih = img.naturalHeight || img.height;
  const srcSize = Math.min(iw, ih);
  const sx = (iw - srcSize) / 2;
  const sy = (ih - srcSize) / 2;
  ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, size, size);

  return canvas.toDataURL('image/jpeg', 0.87);
}

function setProfilePhoto(dataUrl) {
  cvPhotoDataUrl = dataUrl || null;
  const img         = document.getElementById('photo-preview-img');
  const placeholder = document.getElementById('photo-preview-placeholder');
  const uploadBtn   = document.getElementById('photo-upload-btn');
  const removeBtn   = document.getElementById('photo-remove-btn');
  if (!img) return;

  if (cvPhotoDataUrl) {
    img.src = cvPhotoDataUrl;
    img.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
    if (uploadBtn) uploadBtn.textContent = 'Replace Photo';
    if (removeBtn) removeBtn.style.display = '';
  } else {
    img.removeAttribute('src');
    img.style.display = 'none';
    if (placeholder) placeholder.style.display = '';
    if (uploadBtn) uploadBtn.textContent = 'Upload Photo';
    if (removeBtn) removeBtn.style.display = 'none';
  }
}

function removeProfilePhoto() {
  setProfilePhoto(null);
  autoSave();
  toast('Profile photo removed', 'default', 2000);
}

function loadBuilderData() {
  const d = loadData('cvData') || {};
  setProfilePhoto(d.photo || null);
  if (d.fullname)  document.getElementById('b-fullname').value  = d.fullname;
  if (d.title)     document.getElementById('b-title').value     = d.title;
  if (d.location)  document.getElementById('b-location').value  = d.location;
  if (d.summary)   document.getElementById('b-summary').value   = d.summary;
  if (d.email)     document.getElementById('b-email').value     = d.email;
  if (d.phone)     document.getElementById('b-phone').value     = d.phone;
  if (d.linkedin)  document.getElementById('b-linkedin').value  = d.linkedin;

  const langList = document.getElementById('languages-list');
  langList.innerHTML = '';
  if (d.languages && d.languages.length) {
    d.languages.forEach(l => addLanguage(l));
  } else {
    addLanguage();
  }

  const certList = document.getElementById('certs-list');
  certList.innerHTML = '';
  if (d.certifications && d.certifications.length) {
    d.certifications.forEach(c => addCertification(c));
  } else {
    addCertification();
  }

  const refList = document.getElementById('refs-list');
  refList.innerHTML = '';
  if (d.references && d.references.length) {
    d.references.forEach(r => addReference(r));
  } else {
    addReference();
  }

  const refsOnRequestEl = document.getElementById('b-refs-on-request');
  if (refsOnRequestEl) refsOnRequestEl.checked = !!d.refsOnRequest;

  const skillsList = document.getElementById('skills-list');
  skillsList.innerHTML = '';
  if (d.skills && d.skills.length) d.skills.forEach(s => addSkill(s.name, s.level));
  else { addSkill(); addSkill(); }

  // Core competencies / soft skills — optional; older saved CVs simply
  // don't have this key, so they start with one blank row.
  const compList = document.getElementById('competencies-list');
  if (compList) {
    compList.innerHTML = '';
    if (d.competencies && d.competencies.length) d.competencies.forEach(c => addCompetency(c.name));
    else addCompetency();
  }

  const expList = document.getElementById('experience-list');
  expList.innerHTML = '';
  if (d.experience && d.experience.length) d.experience.forEach(e => addExperience(e));
  else addExperience();

  const eduList = document.getElementById('education-list');
  eduList.innerHTML = '';
  if (d.education && d.education.length) d.education.forEach(e => addEducation(e));
  else addEducation();

  const achList = document.getElementById('achievements-list');
  achList.innerHTML = '';
  if (d.achievements && d.achievements.length) d.achievements.forEach(a => addAchievement(a));
  else addAchievement();
}

function collectBuilderData() {
  // All selectors are scoped to the CV builder's own lists. The Talent
  // Board profile form re-uses the same entry classes (.skill-entry,
  // .edu-entry), so unscoped queries could pull its rows into the CV.
  const skills = [];
  document.querySelectorAll('#skills-list .skill-entry').forEach(el => {
    const name = el.querySelector('.skill-name-input')?.value || '';
    if (name.trim()) skills.push({ name });
  });

  const competencies = [];
  document.querySelectorAll('#competencies-list .comp-entry').forEach(el => {
    const name = el.querySelector('.comp-name-input')?.value || '';
    if (name.trim()) competencies.push({ name });
  });

  const experience = [];
  document.querySelectorAll('#experience-list .exp-entry').forEach(el => {
    experience.push({
      title:    el.querySelector('.exp-title')?.value || '',
      org:      el.querySelector('.exp-org')?.value   || '',
      duration: el.querySelector('.exp-dur')?.value   || '',
      desc:     el.querySelector('.exp-desc')?.value  || '',
    });
  });

  const education = [];
  document.querySelectorAll('#education-list .edu-entry').forEach(el => {
    education.push({
      institution:   el.querySelector('.edu-inst')?.value  || '',
      qualification: el.querySelector('.edu-qual')?.value  || '',
      year:          el.querySelector('.edu-year')?.value  || '',
    });
  });

  const achievements = [];
  document.querySelectorAll('#achievements-list .ach-entry').forEach(el => {
    achievements.push({
      title: el.querySelector('.ach-title')?.value  || '',
      tools: el.querySelector('.ach-tools')?.value  || '',
      desc:  el.querySelector('.ach-desc')?.value   || '',
      link:  el.querySelector('.ach-link')?.value   || '',
      link2: el.querySelector('.ach-link2')?.value  || '',
    });
  });

  const languages = [];
  document.querySelectorAll('#languages-list .lang-entry').forEach(el => {
    const lang  = el.querySelector('.lang-name')?.value  || '';
    const level = el.querySelector('.lang-level')?.value || '';
    if (lang.trim()) languages.push({ lang, level });
  });

  const certifications = [];
  document.querySelectorAll('#certs-list .cert-entry').forEach(el => {
    const name  = el.querySelector('.cert-name')?.value  || '';
    const org   = el.querySelector('.cert-org')?.value   || '';
    const year  = el.querySelector('.cert-year')?.value  || '';
    if (name.trim()) certifications.push({ name, org, year });
  });

  const references = [];
  document.querySelectorAll('#refs-list .ref-entry').forEach(el => {
    const name    = el.querySelector('.ref-name')?.value    || '';
    const pos     = el.querySelector('.ref-pos')?.value     || '';
    const company = el.querySelector('.ref-company')?.value || '';
    const contact = el.querySelector('.ref-contact')?.value || '';
    if (name.trim()) references.push({ name, pos, company, contact });
  });

  return {
    _filled: true,
    fullname:  document.getElementById('b-fullname')?.value  || '',
    title:     document.getElementById('b-title')?.value     || '',
    location:  document.getElementById('b-location')?.value  || '',
    summary:   document.getElementById('b-summary')?.value   || '',
    email:     document.getElementById('b-email')?.value     || '',
    phone:     document.getElementById('b-phone')?.value     || '',
    linkedin:  document.getElementById('b-linkedin')?.value  || '',
    photo:     cvPhotoDataUrl || '',
    languages,
    certifications,
    references,
    refsOnRequest: !!document.getElementById('b-refs-on-request')?.checked,
    skills, competencies, experience, education, achievements,
  };
}

function autoSave() {
  const dot   = document.getElementById('autosave-dot');
  const label = document.getElementById('autosave-label');
  const data  = sanitizeCVData(collectBuilderData());
  saveData('cvData', data);
  dot.classList.add('saved');
  label.textContent = 'Draft saved ✓';
  setTimeout(() => { dot.classList.remove('saved'); label.textContent = 'Auto saving...'; }, 2500);
}

/* CV profile/portfolio links: users commonly type "linkedin.com/in/name"
   (exactly what the LinkedIn placeholder suggests) without a protocol,
   which sanitizeUrl() would silently discard. Prefix https:// only when
   the value clearly looks like a bare domain/path, then run it through
   the normal sanitizer. Scoped to the CV — sanitizeUrl() is unchanged. */
function sanitizeCVLink(val) {
  let s = String(val || '').trim();
  if (s && !/^https?:\/\//i.test(s) && /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i.test(s)) {
    s = 'https://' + s;
  }
  return sanitizeUrl(s);
}

function sanitizeCVData(d) {
  if (!d) return d;
  return {
    ...d,
    fullname:  sanitizeText(d.fullname,   100),
    title:     sanitizeText(d.title,      100),
    email:     sanitizeEmail(d.email)   || '',
    phone:     sanitizeText(d.phone,       30),
    location:  sanitizeText(d.location,   100),
    linkedin:  sanitizeCVLink(d.linkedin),
    summary:   sanitizeText(d.summary,   1000),
    photo:     sanitizeCVPhoto(d.photo),
    refsOnRequest: !!d.refsOnRequest,
    languages: (d.languages || []).map(l => ({
      lang:  sanitizeText(l.lang,  80),
      level: sanitizeText(l.level, 40),
    })),
    certifications: (d.certifications || []).map(c => ({
      name: sanitizeText(c.name, 120),
      org:  sanitizeText(c.org,  100),
      year: sanitizeText(c.year,  20),
    })),
    references: (d.references || []).map(r => ({
      name:    sanitizeText(r.name,    100),
      pos:     sanitizeText(r.pos,     100),
      company: sanitizeText(r.company, 100),
      contact: sanitizeText(r.contact, 100),
    })),
    skills: (d.skills || []).map(s => ({
      name: sanitizeText(s.name, 60),
    })),
    competencies: (d.competencies || []).map(c => ({
      name: sanitizeText(c.name, 60),
    })),
    experience: (d.experience || []).map(e => ({
      title:    sanitizeText(e.title,    100),
      org:      sanitizeText(e.org,      100),
      duration: sanitizeText(e.duration,  60),
      desc:     sanitizeText(e.desc,    1000),
    })),
    education: (d.education || []).map(e => ({
      institution:   sanitizeText(e.institution,   100),
      qualification: sanitizeText(e.qualification, 100),
      year:          sanitizeText(e.year,            20),
    })),
    achievements: (d.achievements || []).map(a => ({
      title: sanitizeText(a.title, 100),
      tools: sanitizeText(a.tools, 200),
      desc:  sanitizeText(a.desc, 1000),
      link:  sanitizeCVLink(a.link),
      link2: sanitizeCVLink(a.link2),
    })),
  };
}

function goToBuilderStep(step) {
  builderStep = step;
  document.querySelectorAll('.builder-step').forEach((el,i) => {
    el.classList.toggle('active', i+1 === step);
  });
  document.querySelectorAll('.bp-step').forEach((el,i) => {
    el.classList.toggle('active', i+1 === step);
    el.classList.toggle('done', i+1 < step);
  });
  document.getElementById('builder-step-label').textContent = step;
  document.getElementById('builder-prev-btn').style.display = step === 1 ? 'none' : '';
  document.getElementById('builder-next-btn').style.display = step === 6 ? 'none' : '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function builderNext() {
  if (builderStep < 6) { autoSave(); goToBuilderStep(builderStep + 1); }
}
function builderPrev() {
  if (builderStep > 1) goToBuilderStep(builderStep - 1);
}

function addSkill(name='') {
  const list = document.getElementById('skills-list');
  const div  = document.createElement('div');
  div.className = 'dynamic-item skill-entry';
  div.innerHTML = `
    <div class="skill-row">
      <input type="text" class="form-control skill-name-input" value="${h(name)}"
        placeholder="e.g. Microsoft Excel, Photoshop, Public Speaking">
      <button class="btn-remove" onclick="this.closest('.skill-entry').remove()">✕</button>
    </div>
  `;
  list.appendChild(div);
}

/* Core competencies / soft skills — same lightweight row as a skill,
   with its own classes so the two lists never mix. */
function addCompetency(name='') {
  const list = document.getElementById('competencies-list');
  if (!list) return;
  const div  = document.createElement('div');
  div.className = 'dynamic-item comp-entry';
  div.innerHTML = `
    <div class="skill-row">
      <input type="text" class="form-control comp-name-input" value="${h(name)}"
        placeholder="e.g. Leadership, Communication, Problem Solving">
      <button class="btn-remove" onclick="this.closest('.comp-entry').remove()">✕</button>
    </div>
  `;
  list.appendChild(div);
}

function addExperience(d={}) {
  const list = document.getElementById('experience-list');
  const div  = document.createElement('div');
  div.className = 'dynamic-item exp-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Work Experience</span>
      <button class="btn-remove" onclick="this.closest('.exp-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group"><label>Job Title</label><input type="text" class="form-control exp-title" value="${h(d.title||'')}" placeholder="e.g. Marketing Manager"></div>
    <div class="form-group"><label>Organisation</label><input type="text" class="form-control exp-org" value="${h(d.org||'')}" placeholder="e.g. Trust Bank Gambia"></div>
    <div class="form-group"><label>Duration</label><input type="text" class="form-control exp-dur" value="${h(d.duration||'')}" placeholder="e.g. 2021 – Present"></div>
    <div class="form-group">
      <label>Description</label>
      <textarea class="form-control exp-desc" rows="3"
        placeholder="Describe your role, responsibilities, and key achievements...">${h(d.desc||'')}</textarea>
      <button class="btn btn-outline btn-sm" style="margin-top:10px;width:100%;text-align:left"
        onclick="openDescHelper(this)">Answer a few questions to write this for me</button>
    </div>
  `;
  list.appendChild(div);
}

function addEducation(d={}) {
  const list = document.getElementById('education-list');
  const div  = document.createElement('div');
  div.className = 'dynamic-item edu-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Education</span>
      <button class="btn-remove" onclick="this.closest('.edu-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group"><label>Institution</label><input type="text" class="form-control edu-inst" value="${h(d.institution||'')}" placeholder="e.g. University of The Gambia"></div>
    <div class="form-group"><label>Qualification</label><input type="text" class="form-control edu-qual" value="${h(d.qualification||'')}" placeholder="e.g. BSc Business Administration"></div>
    <div class="form-group"><label>Year</label><input type="text" class="form-control edu-year" value="${h(d.year||'')}" placeholder="e.g. 2019"></div>
  `;
  list.appendChild(div);
}

function addAchievement(d={}) {
  const list = document.getElementById('achievements-list');
  const wiz  = loadData('wizard') || {};
  const labelMap = { uxui:'Case Study', graphic:'Case Study', writer:'Published Work', photo:'Portfolio Item', scientist:'Publication', default:'Achievement' };
  const label = labelMap[wiz.profession] || labelMap.default;
  const div   = document.createElement('div');
  div.className = 'dynamic-item ach-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">${h(label)}</span>
      <button class="btn-remove" onclick="this.closest('.ach-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group"><label>Title</label><input type="text" class="form-control ach-title" value="${h(d.title||'')}" placeholder="e.g. Brand Refresh Campaign 2024"></div>
    <div class="form-group"><label>Tools / Methods</label><input type="text" class="form-control ach-tools" value="${h(d.tools||'')}" placeholder="e.g. Adobe Creative Suite, Canva"></div>
    <div class="form-group">
      <label>Description</label>
      <textarea class="form-control ach-desc" rows="3"
        placeholder="Describe the work and its impact...">${h(d.desc||'')}</textarea>
      <button class="btn btn-outline btn-sm" style="margin-top:10px;width:100%;text-align:left"
        onclick="openAchHelper(this)">Answer a few questions to write this for me</button>
    </div>
    <div class="form-group"><label>Link (optional)</label><input type="text" class="form-control ach-link" value="${h(d.link||'')}" placeholder="https://"></div>
    <div class="form-group"><label>Secondary Link (optional)</label><input type="text" class="form-control ach-link2" value="${h(d.link2||'')}" placeholder="https://"></div>
  `;
  list.appendChild(div);
}

/* ============================================================
   LANGUAGE BLOCKS
   ============================================================ */
const CV_LANGUAGE_LEVELS = ['Native / Bilingual', 'Fluent', 'Professional Working', 'Intermediate', 'Basic'];

function addLanguage(d={}) {
  const list = document.getElementById('languages-list');
  const div  = document.createElement('div');
  div.className = 'dynamic-item lang-entry';
  const current = String(d.level || '').trim();
  // Keep any previously saved free-text level selectable even if it is
  // not one of the standard options.
  const levels = current && !CV_LANGUAGE_LEVELS.includes(current)
    ? [current, ...CV_LANGUAGE_LEVELS] : CV_LANGUAGE_LEVELS;
  div.innerHTML = `
    <div class="skill-row lang-row">
      <input type="text" class="form-control lang-name" value="${h(d.lang||'')}"
        placeholder="e.g. English, Wolof, French, Mandinka">
      <select class="form-control lang-level" aria-label="Proficiency level">
        <option value="">Proficiency (optional)</option>
        ${levels.map(l => `<option value="${h(l)}"${l === current ? ' selected' : ''}>${h(l)}</option>`).join('')}
      </select>
      <button class="btn-remove" onclick="this.closest('.lang-entry').remove()">✕</button>
    </div>
  `;
  list.appendChild(div);
}

/* ============================================================
   CERTIFICATION BLOCKS
   ============================================================ */
function addCertification(d={}) {
  const list = document.getElementById('certs-list');
  const div  = document.createElement('div');
  div.className = 'dynamic-item cert-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Certification</span>
      <button class="btn-remove" onclick="this.closest('.cert-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group"><label>Certification Name</label><input type="text" class="form-control cert-name" value="${h(d.name||'')}" placeholder="e.g. Google Analytics Individual Qualification"></div>
    <div class="form-group"><label>Issuing Organisation</label><input type="text" class="form-control cert-org" value="${h(d.org||'')}" placeholder="e.g. Google, HubSpot, Coursera"></div>
    <div class="form-group"><label>Year</label><input type="text" class="form-control cert-year" value="${h(d.year||'')}" placeholder="e.g. 2023"></div>
  `;
  list.appendChild(div);
}

/* ============================================================
   REFERENCE BLOCKS
   ============================================================ */
function addReference(d={}) {
  const list = document.getElementById('refs-list');
  const div  = document.createElement('div');
  div.className = 'dynamic-item ref-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Reference</span>
      <button class="btn-remove" onclick="this.closest('.ref-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group"><label>Full Name</label><input type="text" class="form-control ref-name" value="${h(d.name||'')}" placeholder="e.g. Omar Touray"></div>
    <div class="form-group"><label>Position / Title</label><input type="text" class="form-control ref-pos" value="${h(d.pos||'')}" placeholder="e.g. Head of Marketing"></div>
    <div class="form-group"><label>Organisation</label><input type="text" class="form-control ref-company" value="${h(d.company||'')}" placeholder="e.g. Gambia National Brewery"></div>
    <div class="form-group"><label>Contact Info</label><input type="text" class="form-control ref-contact" value="${h(d.contact||'')}" placeholder="e.g. omar@gnb.gm or +220 XXX XXXX"></div>
  `;
  list.appendChild(div);
}

let isGeneratingCV = false;

function generateCV() {
  if (!currentUser) {
    showAuthModal(function() { generateCV(); });
    return;
  }

  // Prevent duplicate submissions if the button is clicked again
  // while a generation is already in progress.
  if (isGeneratingCV) return;

  autoSave();
  // Validate what the user actually typed. The saved copy has already been
  // sanitised, so a badly formatted email would otherwise look "empty" and
  // trigger the misleading "required field" message below.
  const data = collectBuilderData();

  // ── Validate required fields, matching the * markers in the form ──
  const REQUIRED_FIELDS = [
    { key: 'fullname', label: 'Full Name',           step: 1, elId: 'b-fullname' },
    { key: 'title',    label: 'Professional Title',  step: 1, elId: 'b-title'    },
    { key: 'email',    label: 'Email',                step: 6, elId: 'b-email'   },
  ];

  const missing = REQUIRED_FIELDS.filter(f => !data[f.key] || !String(data[f.key]).trim());

  // Clear any previous error highlighting before re-checking.
  document.querySelectorAll('.form-control.invalid').forEach(el => el.classList.remove('invalid'));

  if (missing.length) {
    const first = missing[0];
    goToBuilderStep(first.step);
    missing.forEach(f => {
      const el = document.getElementById(f.elId);
      if (el) el.classList.add('invalid');
    });
    const firstEl = document.getElementById(first.elId);
    if (firstEl) firstEl.focus();
    const names = missing.map(f => f.label).join(', ');
    toast(`Please fill in the required field${missing.length > 1 ? 's' : ''}: ${names}`, 'error');
    return;
  }

  if (String(data.email).trim() && !sanitizeEmail(data.email)) {
    goToBuilderStep(6);
    const el = document.getElementById('b-email');
    if (el) { el.classList.add('invalid'); el.focus(); }
    toast('Please enter a valid email address', 'error');
    return;
  }

  const btn = document.getElementById('generate-cv-btn');
  const originalLabel = btn ? btn.innerHTML : '';
  isGeneratingCV = true;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span> Generating…';
  }

  // A tiny delay lets the disabled/loading state actually paint before
  // the (synchronous) render work runs, and gives us a single place to
  // reset state whether generation succeeds or throws.
  setTimeout(() => {
    try {
      const wiz = loadData('wizard') || {};
      trackCVGenerated(wiz.profession);
      toast('CV generated', 'gold');
      showView('preview');
    } catch (err) {
      console.error('[generateCV] failed:', err);
      toast('Something went wrong generating your CV. Please try again.', 'error');
    } finally {
      isGeneratingCV = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalLabel;
      }
    }
  }, 150);
}

/* ============================================================
   CV RENDERER
   ============================================================ */
let currentTheme = loadData('theme') || 'classic';

function setTheme(theme) {
  currentTheme = theme;
  saveData('theme', theme);
  const paper = document.getElementById('cv-paper');
  paper.className = `cv-paper theme-${theme}`;
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tbtn-${theme}`)?.classList.add('active');
}

function renderCV() {
  const data = loadData('cvData') || {};
  const paper = document.getElementById('cv-paper');
  paper.className = `cv-paper theme-${currentTheme}`;
  paper.innerHTML = buildCVHTML(data);
  setTheme(currentTheme);
}

/* ============================================================
   CV CONTENT HELPERS
   The builder always starts each list with blank rows, so every list
   is filtered down to entries that actually contain text before
   anything is rendered. A section is only output when it has at least
   one real entry — no empty headings, "undefined" or placeholder text.
   ============================================================ */
function cvHasText(...vals) {
  return vals.some(v => v !== null && v !== undefined && String(v).trim());
}

function cvNormalize(d) {
  d = d || {};
  const list = (arr) => Array.isArray(arr) ? arr.filter(x => x && typeof x === 'object') : [];
  return {
    fullname: String(d.fullname || '').trim(),
    title:    String(d.title    || '').trim(),
    location: String(d.location || '').trim(),
    summary:  String(d.summary  || '').trim(),
    email:    String(d.email    || '').trim(),
    phone:    String(d.phone    || '').trim(),
    linkedin: String(d.linkedin || '').trim(),
    photo:    d.photo || '',
    refsOnRequest: !!d.refsOnRequest,
    skills:         list(d.skills).filter(s => cvHasText(s.name)),
    competencies:   list(d.competencies).filter(c => cvHasText(c.name)),
    experience:     list(d.experience).filter(e => cvHasText(e.title, e.org, e.duration, e.desc)),
    education:      list(d.education).filter(e => cvHasText(e.institution, e.qualification, e.year)),
    achievements:   list(d.achievements).filter(a => cvHasText(a.title, a.tools, a.desc, a.link, a.link2)),
    languages:      list(d.languages).filter(l => cvHasText(l.lang)),
    certifications: list(d.certifications).filter(c => cvHasText(c.name)),
    references:     list(d.references).filter(r => cvHasText(r.name)),
  };
}

/* True when the saved CV has anything worth rendering/exporting. */
function cvHasContent(d) {
  const n = cvNormalize(d);
  return cvHasText(n.fullname, n.title, n.summary, n.email, n.phone, n.location, n.linkedin) ||
    ['skills','competencies','experience','education','achievements','languages','certifications','references']
      .some(k => n[k].length);
}

function buildCVHTML(raw) {
  const d = cvNormalize(raw);

  // Nothing entered yet (e.g. the preview was opened directly) — show a
  // clear empty state instead of a CV full of placeholder text.
  if (!cvHasContent(d)) {
    return `
      <div class="cv-empty">
        <div class="cv-empty-title">Your CV is empty</div>
        <p class="cv-empty-text">Add your details in the CV Builder and they will appear here in a professional, ATS-friendly layout.</p>
        <button type="button" class="btn btn-gold btn-sm" onclick="showView('builder')">Start Building →</button>
      </div>
    `;
  }

  const bulletsHTML = (text) => {
    const lines = String(text || '').split(/\r?\n/)
      .map(l => l.replace(/^\s*[•\-–*·]+\s*/, '').trim()).filter(Boolean);
    return lines.length ? `<ul class="cv-bullets">${lines.map(l => `<li>${h(l)}</li>`).join('')}</ul>` : '';
  };
  const joinParts = (sep, ...parts) => parts.filter(p => cvHasText(p)).map(p => h(String(p).trim())).join(sep);
  const displayUrl = (url) => String(url).replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const linkHTML = (url) => url && /^https?:\/\//i.test(url)
    ? `<div class="cv-link"><a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(displayUrl(url))}</a></div>`
    : '';

  /* Generic entry: bold primary line with a right-aligned date, then a
     secondary line (organisation / institution / issuer). If the primary
     value is missing the secondary one is promoted so no line is blank. */
  const entryHead = (primary, secondary, date) => {
    let main = cvHasText(primary) ? String(primary).trim() : '';
    let sub  = cvHasText(secondary) ? String(secondary).trim() : '';
    if (!main && sub) { main = sub; sub = ''; }
    const dateHTML = cvHasText(date) ? `<div class="cv-entry-date">${h(String(date).trim())}</div>` : '';
    return `
      ${(main || dateHTML) ? `<div class="cv-entry-head">
        <div class="cv-entry-title">${h(main)}</div>${dateHTML}
      </div>` : ''}
      ${sub ? `<div class="cv-entry-sub">${h(sub)}</div>` : ''}
    `;
  };

  /* A section renders only when it has at least one item. The heading
     is wrapped together with the first item (.cv-keep) so the PDF export
     never leaves a heading stranded alone at the bottom of a page, while
     the remaining items can still flow naturally across pages. */
  const section = (key, title, items) => {
    const parts = (Array.isArray(items) ? items : [items]).filter(Boolean);
    if (!parts.length) return '';
    const [first, ...rest] = parts;
    return `<section class="cv-section cv-section-${key}">` +
      `<div class="cv-keep"><h2 class="cv-section-title">${h(title)}</h2>${first}</div>` +
      rest.join('') + `</section>`;
  };

  /* ── Header / contact details ── */
  const contactItems = [
    d.location,
    d.phone,
    d.email,
    d.linkedin ? displayUrl(d.linkedin) : '',
  ].filter(v => cvHasText(v)).map(v => `<span class="cv-contact-item">${h(v)}</span>`).join('');

  const headerHTML = `
    <header class="cv-header">
      <div class="cv-header-inner">
        ${d.photo ? `<img class="cv-photo ghj-lightbox-trigger" src="${h(d.photo)}" alt="${h(d.fullname || 'Profile photo')}">` : ''}
        <div class="cv-header-text">
          ${d.fullname ? `<h1 class="cv-name">${h(d.fullname)}</h1>` : ''}
          ${d.title ? `<div class="cv-jobtitle">${h(d.title)}</div>` : ''}
          ${contactItems ? `<div class="cv-contact-row">${contactItems}</div>` : ''}
        </div>
      </div>
    </header>
  `;

  /* ── Sections ── */
  const summaryHTML = d.summary ? `<div class="cv-summary">${h(d.summary)}</div>` : '';

  const expItems = d.experience.map(e => `
    <div class="cv-exp-item cv-entry">
      ${entryHead(e.title, e.org, e.duration)}
      ${bulletsHTML(e.desc)}
    </div>
  `);

  const eduItems = d.education.map(e => `
    <div class="cv-edu-item cv-entry">
      ${entryHead(e.qualification, e.institution, e.year)}
    </div>
  `);

  const listGrid = (items, extra) => items.length
    ? `<ul class="cv-skill-grid${extra ? ' ' + extra : ''}">${items.map(s => `<li>${h(String(s.name).trim())}</li>`).join('')}</ul>`
    : '';
  const skillsHTML = listGrid(d.skills);
  const compHTML   = listGrid(d.competencies, 'cv-comp-grid');

  const certItems = d.certifications.map(c => `
    <div class="cv-edu-item cv-entry">
      ${entryHead(c.name, c.org, c.year)}
    </div>
  `);

  const wiz = loadData('wizard') || {};
  const achLabelMap = { uxui:'Case Studies', graphic:'Case Studies', writer:'Published Work', photo:'Portfolio', scientist:'Research & Publications' };
  const achLabel = achLabelMap[wiz.profession] || 'Projects & Achievements';
  const achItems = d.achievements.map(a => `
    <div class="cv-exp-item cv-entry">
      ${entryHead(a.title, '', '')}
      ${cvHasText(a.tools) ? `<div class="cv-entry-meta"><span class="cv-entry-meta-label">Tools &amp; Methods:</span> ${h(String(a.tools).trim())}</div>` : ''}
      ${bulletsHTML(a.desc)}
      ${linkHTML(a.link)}${linkHTML(a.link2)}
    </div>
  `);

  const langsHTML = d.languages.length
    ? `<ul class="cv-skill-grid cv-lang-grid">${d.languages.map(l => `
        <li><span class="cv-lang-name">${h(String(l.lang).trim())}</span>${cvHasText(l.level) ? ` <span class="cv-lang-level">— ${h(String(l.level).trim())}</span>` : ''}</li>
      `).join('')}</ul>`
    : '';

  let refHTML = '';
  if (d.references.length) {
    refHTML = `<div class="cv-ref-grid">${d.references.map(r => `
      <div class="cv-ref">
        <div class="cv-ref-name">${h(String(r.name).trim())}</div>
        ${cvHasText(r.pos, r.company) ? `<div class="cv-ref-role">${joinParts(', ', r.pos, r.company)}</div>` : ''}
        ${cvHasText(r.contact) ? `<div class="cv-ref-contact">${h(String(r.contact).trim())}</div>` : ''}
      </div>
    `).join('')}</div>`;
  } else if (d.refsOnRequest) {
    refHTML = `<div class="cv-refs-note">Available upon request.</div>`;
  }

  return `
    ${headerHTML}
    <div class="cv-body">
      ${section('summary',      'Professional Summary',                  summaryHTML)}
      ${section('experience',   'Work Experience',                       expItems)}
      ${section('education',    'Education & Qualifications',            eduItems)}
      ${section('skills',       'Technical Skills',                      skillsHTML)}
      ${section('competencies', 'Core Competencies',                     compHTML)}
      ${section('certs',        'Certifications & Professional Training', certItems)}
      ${section('projects',     achLabel,                                achItems)}
      ${section('languages',    'Languages',                             langsHTML)}
      ${section('references',   'References',                            refHTML)}
    </div>
  `;
}

/* ============================================================
   PDF DOWNLOAD GATEWAY
   ============================================================ */
let _pdfLibrary = null;
// Large, and only needed here, so pages do not wait for it. Same pinned file as before.
function loadPdfLibrary() {
  if (typeof html2pdf !== 'undefined') return Promise.resolve();
  if (!_pdfLibrary) {
    _pdfLibrary = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      s.integrity = 'sha384-Yv5O+t3uE3hunW8uyrbpPW3iw6/5/Y7HitWJBLgqfMoA36NogMmy+8wWZMpn3HWc';
      s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => { _pdfLibrary = null; s.remove(); reject(new Error('PDF library not loaded')); };
      document.head.appendChild(s);
    });
  }
  return _pdfLibrary;
}

let _pdfWaiting = false; // a second click while the library loads must not make a second file
function executePDFDownload(type, libraryFailed) {
  if (typeof html2pdf === 'undefined' && !libraryFailed) {
    if (_pdfWaiting) return;
    _pdfWaiting = true;
    toast('Getting the PDF tool ready…', 'default', 6000);
    loadPdfLibrary().then(() => false, () => true).then((failed) => {
      _pdfWaiting = false;
      // Without the library the next step prints one document, so a bundle prints the CV.
      executePDFDownload(failed && type === 'bundle' ? 'cv' : type, failed);
    });
    return;
  }

  if (type === 'bundle') {
    executePDFDownload('cv');
    setTimeout(() => executePDFDownload('coverletter'), 3500);
    return;
  }

  const isCL = type === 'coverletter';

  if (isCL && currentView !== 'coverletter') {
    showView('coverletter');
    setTimeout(() => executePDFDownload(type, libraryFailed), 900);
    return;
  }
  if (!isCL && currentView !== 'preview') {
    showView('preview');
    setTimeout(() => executePDFDownload(type, libraryFailed), 900);
    return;
  }

  // Never export a blank CV page — send the user to the builder instead.
  if (!isCL && !cvHasContent(loadData('cvData') || {})) {
    toast('Your CV is empty. Add your details in the CV Builder first.', 'error');
    return;
  }

  if (typeof html2pdf === 'undefined') {
    toast('PDF library not loaded. Using print instead.', 'default');
    window.print();
    return;
  }

  const cvData  = loadData('cvData') || {};
  // Read the live form value: the autosaved copy can be up to 8s stale (or
  // missing entirely for a first-time user), which produced "cover-letter-…".
  const clName  = (document.getElementById('cl-fullname')?.value || '').trim();
  const rawName = isCL ? clName : (cvData.fullname || '');
  const name    = rawName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
  const filename = isCL
    ? (name ? name + '-cover-letter.pdf' : 'cover-letter.pdf')
    : (name ? name + '-cv.pdf'           : 'cv.pdf');

  toast('Preparing ' + (isCL ? 'cover letter' : 'CV') + ' PDF…', 'default', 6000);

  const EXPORT_W = 794;
  const shell = document.createElement('div');
  shell.id = 'ghj-pdf-export-shell';
  shell.setAttribute('aria-hidden', 'true');
  shell.style.cssText = isCL
    ? ('position:fixed;left:0;top:0;width:' + EXPORT_W + 'px;margin:0;padding:0;' +
       'transform:translate3d(-12000px,0,0);pointer-events:none;overflow:visible;')
    : ('position:fixed;left:0;top:0;width:' + EXPORT_W + 'px;margin:0;padding:0;' +
       'z-index:-1;pointer-events:none;overflow:visible;' +
       '-webkit-text-size-adjust:100%;text-size-adjust:100%;');

  const styleEl = document.createElement('style');
  styleEl.textContent =
    '#ghj-pdf-export-shell .cv-paper,#ghj-pdf-export-shell .cl-paper{' +
    'width:794px!important;max-width:794px!important;min-width:794px!important;' +
    'overflow:visible!important;background:#fff!important;box-shadow:none!important;' +
    'border-radius:0!important;-webkit-print-color-adjust:exact!important;' +
    'print-color-adjust:exact!important;box-sizing:border-box!important;' +
    '-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important;}' +
    '#ghj-pdf-export-shell .cv-paper *,#ghj-pdf-export-shell .cl-paper *{' +
    'max-width:100%!important;word-wrap:break-word!important;overflow-wrap:break-word!important;' +
    'word-break:break-word!important;}' +
    '#ghj-pdf-export-shell .cv-body{display:block!important;min-height:0!important;overflow:visible!important;}' +
    '#ghj-pdf-export-shell .cv-header,' +
    '#ghj-pdf-export-shell .cv-main,' +
    '#ghj-pdf-export-shell .cv-side{' +
    'overflow:visible!important;min-height:0!important;}' +
    '#ghj-pdf-export-shell .cv-header{width:100%!important;display:block!important;box-sizing:border-box!important;}' +
    '#ghj-pdf-export-shell .cv-exp-item,' +
    '#ghj-pdf-export-shell .cv-edu-item,' +
    '#ghj-pdf-export-shell .cv-entry-head,' +
    '#ghj-pdf-export-shell .cv-keep,' +
    '#ghj-pdf-export-shell .cv-ref-grid,' +
    '#ghj-pdf-export-shell .cv-refs-note,' +
    '#ghj-pdf-export-shell .cv-ref,' +
    '#ghj-pdf-export-shell .cv-tag,' +
    '#ghj-pdf-export-shell .cv-bullets li,' +
    '#ghj-pdf-export-shell .cv-skill-grid li,' +
    '#ghj-pdf-export-shell .cv-summary,' +
    '#ghj-pdf-export-shell .cl-letter-para,' +
    '#ghj-pdf-export-shell .cl-letter-closing,' +
    '#ghj-pdf-export-shell p{page-break-inside:avoid!important;break-inside:avoid!important;}' +
    '#ghj-pdf-export-shell .cv-section-title{page-break-after:avoid!important;break-after:avoid-page!important;page-break-inside:avoid!important;break-inside:avoid!important;}' +
    '#ghj-pdf-export-shell p,#ghj-pdf-export-shell .cl-letter-para{orphans:3!important;widows:3!important;}' +
    '#ghj-pdf-export-shell .cl-letter-sig{font-family:"Cormorant Garamond",Georgia,serif!important;font-style:italic!important;text-decoration:none!important;}' +
    '#ghj-pdf-export-shell .cv-name{text-decoration:none!important;}';

  let exportRoot;
  if (isCL) {
    renderCoverLetter();
    const src = document.getElementById('cl-paper');
    if (!src) {
      toast('Could not find document to export. Please try again.', 'error');
      return;
    }
    exportRoot = src.cloneNode(true);
    exportRoot.removeAttribute('id');
  } else {
    if (!document.getElementById('cv-paper')) {
      toast('Could not find document to export. Please try again.', 'error');
      return;
    }
    renderCV();
    exportRoot = document.createElement('div');
    exportRoot.className = 'cv-paper theme-' + currentTheme;
    exportRoot.innerHTML = buildCVHTML(loadData('cvData') || {});
  }

  shell.appendChild(styleEl);
  shell.appendChild(exportRoot);
  document.body.appendChild(shell);

  const fontWait = document.fonts ? document.fonts.ready : Promise.resolve();

  fontWait.then(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // A4 page is 1123px tall in the export coordinate space. The
        // CV export now reserves a 28px margin at the top and bottom
        // of every page (see jsPDF margin below) for consistent page
        // spacing, so the true single-page content budget is smaller
        // than the raw page height. Cover letters keep a flush 0
        // margin (their layout already bakes in its own padding), so
        // their budget is the full page height.
        const PAGE_H      = 1123;
        const CV_MARGIN_V = 28;
        const fitTarget   = isCL ? PAGE_H : (PAGE_H - CV_MARGIN_V * 2);

        // Cover letters should always fit a single A4 page — shrink
        // typography/spacing just enough to make that true before we
        // measure and lock in the export height.
        // CV clone: drop the on-screen A4 min-height (1123px) before
        // measuring. It is taller than the 1067px printable area, so it
        // made every CV look "too long" — forcing the shrink-to-fit to its
        // floor and spilling a blank second page.
        if (!isCL) exportRoot.style.minHeight = '0px';

        if (isCL) fitCoverLetterToOnePage(exportRoot, fitTarget);
        else       fitCVToOnePage(exportRoot, fitTarget);

        // A CV that fits is padded to just under one printable page so
        // sub-pixel rounding can never push an empty page out.
        const exportH = isCL
          ? Math.max(exportRoot.scrollHeight, fitTarget)
          : (exportRoot.scrollHeight <= fitTarget ? fitTarget - 2 : exportRoot.scrollHeight);
        exportRoot.style.minHeight = exportH + 'px';
        exportRoot.style.height = 'auto';

        html2pdf()
          .set({
            margin:   isCL ? 0 : [CV_MARGIN_V, 0, CV_MARGIN_V, 0],
            filename: filename,
            image:    { type: 'jpeg', quality: 0.98 },
            html2canvas: isCL
              ? {
                  scale:           2,
                  useCORS:         true,
                  allowTaint:      true,
                  logging:         false,
                  windowWidth:     EXPORT_W,
                  windowHeight:    fitTarget,
                  height:          fitTarget,
                  x:               0,
                  y:               0,
                  scrollX:         0,
                  scrollY:         0,
                  backgroundColor: '#ffffff',
                }
              : {
                  scale:           2,
                  useCORS:         true,
                  allowTaint:      true,
                  logging:         false,
                  windowWidth:     EXPORT_W,
                  x:               0,
                  y:               0,
                  scrollX:         0,
                  scrollY:         0,
                  backgroundColor: '#ffffff',
                },
            jsPDF: {
              unit:        'px',
              format:      [794, 1123],
              orientation: 'portrait',
              compress:    true,
            },
            pagebreak: {
              // Entry-level avoidance for both documents. 'avoid-all' made
              // every element atomic — including whole CV sections — so any
              // section shorter than a page jumped to the next page and left
              // large gaps. Entries (and heading + first entry, .cv-keep)
              // are still never split.
              mode:  ['css', 'legacy'],
              avoid: [
                '.cv-keep', '.cv-exp-item', '.cv-edu-item', '.cv-entry-head', '.cv-refs-note', '.cv-ref', '.cv-tag',
                '.cv-bullets li', '.cv-skill-grid li', '.cv-summary', '.cv-section-title',
                '.cl-letter-para', '.cl-letter-closing', 'p',
              ],
            },
          })
          .from(exportRoot)
          .save()
          .then(() => {
            shell.remove();
            toast(filename + ' downloaded', 'gold', 4000);
          })
          .catch((err) => {
            shell.remove();
            console.error('[PDF]', err);
            toast('PDF export failed — using print fallback', 'error');
            window.print();
          });
      });
    });
  });
}

/* ============================================================
   Shrink a cloned cover letter (in the off-screen export shell)
   just enough that its natural content height fits within a single
   A4 page (1123px at the 794×1123 export scale used above), rather
   than letting it spill onto a second page. Only ever shrinks —
   never stretches — and only touches the export CLONE, never the
   live editor. Stops at a readable floor so text never becomes
   illegibly small; if content still doesn't fit at that floor (an
   exceptionally long letter), it's left as-is and the existing
   page-break-avoid rules keep paragraphs and the signature block
   from being awkwardly split across the resulting second page.
   ============================================================ */
function fitCoverLetterToOnePage(root, targetHeight) {
  const MIN_SCALE = 0.72;
  const STEP      = 0.04;

  const BASE = {
    headerPadT: 26, headerPadX: 44, headerPadB: 20,
    bodyPadT:   26, bodyPadX:   44, bodyPadB:   40,
    fontSize:   12.5, lineHeight: 1.7, paraGap: 12,
    closingMt:  20, closingMb: 24,
  };

  function applyScale(scale) {
    root.style.setProperty('--cl-header-pad-t', (BASE.headerPadT * scale).toFixed(1) + 'px');
    root.style.setProperty('--cl-header-pad-x', (BASE.headerPadX * scale).toFixed(1) + 'px');
    root.style.setProperty('--cl-header-pad-b', (BASE.headerPadB * scale).toFixed(1) + 'px');
    root.style.setProperty('--cl-body-pad-t',   (BASE.bodyPadT   * scale).toFixed(1) + 'px');
    root.style.setProperty('--cl-body-pad-x',   (BASE.bodyPadX   * scale).toFixed(1) + 'px');
    root.style.setProperty('--cl-body-pad-b',   (BASE.bodyPadB   * scale).toFixed(1) + 'px');
    root.style.setProperty('--cl-font-size',    (BASE.fontSize   * scale).toFixed(2) + 'px');
    // Line-height shrinks a little faster than font-size so long
    // letters gain real page-space, while short ones barely change.
    root.style.setProperty('--cl-line-height',  Math.max(1.35, BASE.lineHeight - (1 - scale) * 0.9).toFixed(2));
    root.style.setProperty('--cl-para-gap',     Math.round(BASE.paraGap    * scale) + 'px');
    root.style.setProperty('--cl-closing-mt',   Math.round(BASE.closingMt * scale) + 'px');
    root.style.setProperty('--cl-closing-mb',   Math.round(BASE.closingMb * scale) + 'px');
  }

  applyScale(1);
  void root.offsetHeight; // force layout before the first measurement

  let scale = 1;
  while (root.scrollHeight > targetHeight && scale > MIN_SCALE) {
    scale = Math.max(MIN_SCALE, scale - STEP);
    applyScale(scale);
    void root.offsetHeight; // force reflow so scrollHeight reflects the new scale
  }
}

/* ============================================================
   Shrink a cloned CV (in the off-screen export shell) just enough
   that its natural content height fits within a single A4 page
   (1123px at the 794×1123 export scale used above). Uses a single
   --cv-scale custom property that every CV template rule (header
   padding, section spacing, font sizes, line-height) is wired to via
   calc(), so the whole document scales down as one coherent unit
   rather than individual pieces drifting out of proportion. Only
   ever shrinks — never stretches — and stops at a readable floor;
   CVs with an unusually large amount of content are left at that
   floor and spill onto additional pages — the page-break-avoid rules
   on each entry (job, education, achievement, certification,
   reference, skill, language) keep those entries from being
   awkwardly split across the resulting page break.
   ============================================================ */
function fitCVToOnePage(root, targetHeight) {
  const MIN_SCALE = 0.8;
  const STEP      = 0.02;

  root.style.setProperty('--cv-scale', '1');
  void root.offsetHeight; // force layout before the first measurement

  let scale = 1;
  while (root.scrollHeight > targetHeight && scale > MIN_SCALE) {
    scale = Math.max(MIN_SCALE, +(scale - STEP).toFixed(2));
    root.style.setProperty('--cv-scale', String(scale));
    void root.offsetHeight; // force reflow so scrollHeight reflects the new scale
  }
}

/* ============================================================
   CUSTOMIZER
   ============================================================ */
function toggleCustomizer() {
  document.getElementById('customizer-panel').classList.toggle('open');
  document.getElementById('customizer-overlay').classList.toggle('open');
  document.querySelectorAll('.cust-gear-btn').forEach(btn => {
    btn.classList.toggle('open',
      document.getElementById('customizer-panel').classList.contains('open')
    );
  });
}

function shareToTwitter() {
  trackSocialShareClick('twitter');
  const url = encodeURIComponent(window.location.href);
  window.open(`https://twitter.com/intent/tweet?text=Check+out+my+professional+CV+built+with+GamHub+Jobs!&url=${url}`, '_blank');
}

function shareToLinkedIn() {
  trackSocialShareClick('linkedin');
  const url = encodeURIComponent(window.location.href);
  window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${url}`, '_blank');
}

/* ============================================================
   EMPLOYER PORTAL
   ============================================================ */
const EMPLOYER_STORAGE = {
  config:    'folio_sb_config',
  draftPost: 'folio_employer_draft',
  myJobs:    'folio_employer_jobs',
};

let SB_URL = APP_CONFIG.SUPABASE_URL;
let SB_KEY  = APP_CONFIG.SUPABASE_ANON_KEY;
let SB_CONNECTED = false;

function sbLoad() {
  // Older versions cached the project URL and key here and then trusted the
  // copy, so a changed (or tampered) value could override APP_CONFIG.
  try { localStorage.removeItem(EMPLOYER_STORAGE.config); } catch (e) {}
  sbTestConnection();
}

function loadData_raw(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function saveData_raw(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) {}
}

async function sbTestConnection() {
  try {
    // Asks for one public column: once 07_platform.sql limits visitors to the public columns, "all columns" is refused.
    const res = await fetch(SB_URL + '/rest/v1/jobs?select=id&limit=1', {
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok || res.status === 406) {
      SB_CONNECTED = true;
      console.log('[Supabase] Connected ✓');
    } else {
      throw new Error('Status ' + res.status);
    }
  } catch(e) {
    SB_CONNECTED = false;
    console.warn('[Supabase] Could not connect:', e.message);
  }
}

async function sbUpdateJob(id, patch) {
  if (!rateLimiter.check('supabase_write')) {
    throw new Error('Too many updates — please wait ' + rateLimiter.waitSeconds('supabase_write') + 's.');
  }
  const res = await fetch(`${SB_URL}/rest/v1/jobs?id=eq.${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SB_KEY,
      'Authorization': `Bearer ${SB_KEY}`,
    },
    body: JSON.stringify(patch),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

function initEmployerPortal() {
  sbLoad();
  setDeadlineDefault();
  if (typeof pjRestoreDraft === 'function') pjRestoreDraft();
  renderManageJobs();
  updatePortalStats();
}

function setDeadlineDefault() {
  const input = document.getElementById('pj-deadline');
  if (!input.value) {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    input.value = d.toISOString().split('T')[0];
  }
}

function switchPortalTab(tab, btn) {
  trackEmployerTabSwitch(tab);
  document.querySelectorAll('.portal-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.querySelectorAll('.portal-panel').forEach(p => p.classList.remove('active'));
  document.getElementById(`panel-${tab}`)?.classList.add('active');
  if (tab === 'manage') renderManageJobs();
  if (tab === 'admin')  renderAdminPanel();
}
function updateJobPreview() {
  const title   = document.getElementById('pj-title')?.value       || '';
  const company = document.getElementById('pj-company')?.value     || '';
  const loc     = document.getElementById('pj-location')?.value    || '';
  const salary  = document.getElementById('pj-salary')?.value      || '';
  const desc    = document.getElementById('pj-description')?.value || '';
  const type    = document.querySelector('input[name="jobtype"]:checked')?.value || 'Full Time';

  document.getElementById('prev-title').textContent   = title   || 'Job Title';
  document.getElementById('prev-company').textContent = company || 'Company Name';

  const logoWrap = document.getElementById('prev-logo-wrap');
if (logoWrap) {
  logoWrap.innerHTML = getCompanyLogoHTML(company || 'Company', 32, 'job-card-logo');
}
  document.getElementById('prev-location').textContent = `${loc || 'Location'}`;
  document.getElementById('prev-type').textContent     = `${type}`;
  document.getElementById('prev-desc').textContent     = desc.slice(0, 160) || 'Your job description will appear here…';

  const salaryEl = document.getElementById('prev-salary');
  if (salary) {
    salaryEl.textContent = `${salary}`;
    salaryEl.style.display = '';
  } else {
    salaryEl.style.display = 'none';
  }
}

function updateCharCount(inputId, countId, max) {
  const val = document.getElementById(inputId)?.value || '';
  document.getElementById(countId).textContent = `${val.length} / ${max}`;
  document.getElementById(countId).style.color = val.length > max * 0.9 ? '#EF4444' : 'var(--muted)';
}

function selectPill(radio) {
  document.querySelectorAll('.type-pill').forEach(p => p.classList.remove('selected'));
  radio.closest('.type-pill').classList.add('selected');
  updateJobPreview();
}

function togglePerk(chip) {
  chip.classList.toggle('selected');
  if (typeof pjSaveDraftDebounced === 'function') pjSaveDraftDebounced();
  if (typeof ghjHideGmailStatus === 'function') ghjHideGmailStatus();
}

function getSelectedPlan() {
  const el = document.querySelector('#job-plan-cards .plan-card.selected');
  return el ? (el.dataset.plan || 'free') : 'free';
}

function getSelectedJobPlanMeta() {
  const el = document.querySelector('#job-plan-cards .plan-card.selected');
  return {
    plan:  el ? (el.dataset.plan  || 'free')          : 'free',
    label: el ? (el.dataset.label || 'Free Listing')  : 'Free Listing',
    price: el ? Number(el.dataset.price || 0)         : 0,
  };
}

function getSelectedPerks() {
  return Array.from(document.querySelectorAll('.perk-chip.selected'))
    .map(c => c.textContent.trim());
}

/* ============================================================
   POST A JOB — DRAFT PERSISTENCE
   Plain <input>/<textarea>/<select> fields here are already present
   in the page's initial HTML, so browsers natively restore their
   typed values on a refresh — same as most of the Talent Profile
   form. But Perk chips and the Plan card are just a CSS class
   toggled on a <span>/<div> by JS, not a real form control, so
   nothing restores them on refresh: the choice silently resets back
   to "no perks" / "Free Listing" with no indication anything was
   lost. This explicitly saves the whole form (perks and plan
   included) on every change and restores it whenever the Post a Job
   view is shown, closing that gap the same way the Talent Board fix
   does for Portfolio Projects.
   ============================================================ */
const PJ_DRAFT_KEY = 'gamhubjobs_postjob_draft';
let _pjDraftSaveTimer = null;

function pjSaveDraft() {
  try {
    const formEl = document.getElementById('post-job-form');
    if (!formEl || formEl.style.display === 'none') return;
    const draft = {
      company:      document.getElementById('pj-company')?.value       || '',
      industry:     document.getElementById('pj-industry')?.value      || '',
      email:        document.getElementById('pj-email')?.value         || '',
      website:      document.getElementById('pj-website')?.value       || '',
      title:        document.getElementById('pj-title')?.value         || '',
      location:     document.getElementById('pj-location')?.value      || '',
      deadline:     document.getElementById('pj-deadline')?.value      || '',
      job_type:     document.querySelector('input[name="jobtype"]:checked')?.value || '',
      salary:       document.getElementById('pj-salary')?.value        || '',
      experience:   document.getElementById('pj-experience')?.value    || '',
      description:  document.getElementById('pj-description')?.value   || '',
      requirements: document.getElementById('pj-requirements')?.value  || '',
      perks:        getSelectedPerks(),
      apply_url:    document.getElementById('pj-apply-url')?.value     || '',
      plan:         document.querySelector('#job-plan-cards .plan-card.selected')?.dataset.plan || '',
    };
    localStorage.setItem(PJ_DRAFT_KEY, JSON.stringify(draft));
  } catch(e) {}
}

function pjSaveDraftDebounced() {
  clearTimeout(_pjDraftSaveTimer);
  _pjDraftSaveTimer = setTimeout(pjSaveDraft, 400);
}

function pjClearDraft() {
  try { localStorage.removeItem(PJ_DRAFT_KEY); } catch(e) {}
}

function pjRestoreDraft() {
  try {
    const raw = localStorage.getItem(PJ_DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d) return;

    // Plain fields: only fill if still empty, since the browser may
    // already have natively restored a value here on this same
    // reload — never clobber that with a possibly-older draft.
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val && !el.value) el.value = val;
    };
    setVal('pj-company',      d.company);
    setVal('pj-industry',     d.industry);
    setVal('pj-email',        d.email);
    setVal('pj-website',      d.website);
    setVal('pj-title',        d.title);
    setVal('pj-location',     d.location);
    setVal('pj-deadline',     d.deadline);
    setVal('pj-salary',       d.salary);
    setVal('pj-experience',   d.experience);
    setVal('pj-description',  d.description);
    setVal('pj-requirements', d.requirements);
    setVal('pj-apply-url',    d.apply_url);
    updateCharCount('pj-description', 'pj-desc-count', 2000);
    updateCharCount('pj-requirements', 'pj-req-count', 1000);

    if (d.job_type) {
      const radio = document.querySelector(`input[name="jobtype"][value="${CSS.escape(d.job_type)}"]`);
      if (radio && !radio.checked) { radio.checked = true; selectPill(radio); }
    }

    // Perks and Plan are never native form state, so always restore
    // them from the draft — there's nothing else that could have.
    if (Array.isArray(d.perks) && d.perks.length) {
      document.querySelectorAll('.perk-chip').forEach(chip => {
        // Drafts saved before December 2026 had an emoji in front of each perk.
        chip.classList.toggle('selected', d.perks.some(p => String(p).endsWith(chip.textContent.trim())));
      });
    }
    if (d.plan) {
      const card = document.querySelector(`#job-plan-cards .plan-card[data-plan="${CSS.escape(d.plan)}"]`);
      if (card) selectPlanCard(card, 'job');
    }

    updateJobPreview();
  } catch(e) {}
}

document.addEventListener('input',  (e) => { if (e.target.closest?.('#post-job-form')) pjSaveDraftDebounced(); });
document.addEventListener('change', (e) => { if (e.target.closest?.('#post-job-form')) pjSaveDraftDebounced(); });
// Gmail links are built from a snapshot of the form; hide the instructions
// once the employer edits anything so they never act on a stale email.
document.addEventListener('input',  (e) => { if (e.target.closest?.('#post-job-form')) ghjHideGmailStatus(); });
document.addEventListener('change', (e) => { if (e.target.closest?.('#post-job-form')) ghjHideGmailStatus(); });

/* ============================================================
   WHATSAPP JOB NOTIFICATION
   ============================================================ */
function sendJobNotificationWhatsApp(jobPayload, plan) {
  try {
    const perks = (() => {
      try { return JSON.parse(jobPayload.perks || '[]').join(', '); }
      catch { return ''; }
    })();

    const submittedAt = new Date().toLocaleString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });

    const isFreePlan   = (plan || 'free') === 'free';
    const planLabel    = jobPayload.plan_label || (isFreePlan ? 'Free Listing' : plan);
    const paymentStatus = isFreePlan
      ? 'FREE LISTING — No payment required'
      : `PAID — GMD ${Number(jobPayload.plan_price || 0).toLocaleString()} (payment to be arranged)`;

    const msg =
      '🆕 *NEW JOB SUBMISSION — GamHub Jobs*\n' +
      '━━━━━━━━━━━━━━━━━━━━\n\n' +
      '🏢 *COMPANY DETAILS*\n' +
      '• Company: ' + (jobPayload.company || '—') + '\n' +
      '• Industry: ' + (jobPayload.industry || '—') + '\n' +
      '• Contact Email: ' + (jobPayload.email || '—') + '\n' +
      '• Website: ' + (jobPayload.website || '—') + '\n\n' +
      '📋 *JOB DETAILS*\n' +
      '• Title: ' + (jobPayload.title || '—') + '\n' +
      '• Location: ' + (jobPayload.location || '—') + '\n' +
      '• Type: ' + (jobPayload.type || '—') + '\n' +
      '• Salary: ' + (jobPayload.salary || 'Not specified') + '\n' +
      '• Experience: ' + (jobPayload.experience || '—') + '\n' +
      '• Deadline: ' + (jobPayload.deadline || '—') + '\n' +
      '• Plan: ' + planLabel + '\n' +
      '• Payment: ' + paymentStatus + '\n\n' +
      '📝 *DESCRIPTION*\n' +
      (jobPayload.description || '—') + '\n\n' +
      '✅ *REQUIREMENTS*\n' +
      (jobPayload.requirements || '—') + '\n\n' +
      '🎁 *PERKS*\n' +
      (perks || '—') + '\n\n' +
      '🔗 *APPLY URL*\n' +
      (jobPayload.apply_url || '—') + '\n\n' +
      '🕐 Submitted: ' + submittedAt + '\n\n' +
      '📎 *ACTION REQUIRED:* Please attach your company logo image to this message before sending.';

    const encoded = encodeURIComponent(msg);
    const waUrl = 'https://wa.me/2206371941?text=' + encoded;

    ghjOpenWhatsAppSubmission('job', waUrl, 'job-wa-link');

  } catch(err) {
    console.error('[WhatsApp notify] Failed:', err);
  }
}

/* ============================================================
   POST A JOB — SHARED FORM COLLECTION + VALIDATION
   Single source of truth for the Post a Job form. Both submission
   channels (WhatsApp via submitJobPost() in unlock-share-feature.js,
   and Gmail via ghjSubmitJobViaGmail() below) read the form through
   this one function, so validation rules and the payload shape can
   never drift apart. Returns { jobPayload, plan, planMeta } or null
   (after showing the relevant error toast) when validation fails.
   ============================================================ */
function ghjCollectJobFormData() {
  const title       = document.getElementById('pj-title')?.value.trim()        || '';
  const company     = document.getElementById('pj-company')?.value.trim()      || '';
  const email       = document.getElementById('pj-email')?.value.trim()        || '';
  const location    = document.getElementById('pj-location')?.value            || '';
  const deadline    = document.getElementById('pj-deadline')?.value            || '';
  const description = document.getElementById('pj-description')?.value.trim()  || '';

  if (!title)                         return ghjInvalid('pj-title',       'Please enter a job title');
  if (!company)                       return ghjInvalid('pj-company',     'Please enter your company name');
  if (!email || !email.includes('@')) return ghjInvalid('pj-email',       'Please enter a valid contact email');
  if (!location)                      return ghjInvalid('pj-location',    'Please select a location');
  if (!deadline)                      return ghjInvalid('pj-deadline',    'Please set an application deadline');
  if (description.length < 100)       return ghjInvalid('pj-description', 'Description must be at least 100 characters (' + description.length + ' so far)');

  const jobType      = document.querySelector('input[name="jobtype"]:checked')?.value || 'Full Time';
  const salary       = document.getElementById('pj-salary')?.value.trim()       || '';
  const experience   = document.getElementById('pj-experience')?.value          || '';
  const industry     = document.getElementById('pj-industry')?.value            || '';
  const website      = document.getElementById('pj-website')?.value.trim()      || '';
  const applyUrl     = document.getElementById('pj-apply-url')?.value.trim()    || '';
  const requirements = document.getElementById('pj-requirements')?.value.trim() || '';
  const perks        = getSelectedPerks();
  const planMeta     = typeof getSelectedJobPlanMeta === 'function'
    ? getSelectedJobPlanMeta()
    : { plan: getSelectedPlan(), label: 'Free Listing', price: 0 };
  const plan         = planMeta.plan;

  const rawPayload = {
    title, company, email, location, deadline,
    description, requirements,
    type:     jobType,
    salary, experience, industry,
    website,  apply_url: applyUrl,
    logo_url: '',
    perks:    JSON.stringify(perks),
    plan,
    plan_label: planMeta.label,
    plan_price: planMeta.price,
    approved:     false,
    submitted_at: new Date().toISOString(),
  };

  return { jobPayload: sanitizeJobPayload(rawPayload), plan, planMeta };
}

/* ============================================================
   GMAIL JOB SUBMISSION
   Second submission channel next to WhatsApp. Builds a prepared
   email from the same sanitized payload the WhatsApp message uses
   and opens Gmail's compose window. It never sends anything, never
   writes to Supabase / local storage, never clears the form and
   never marks the job as submitted — the employer must press Send
   in Gmail themselves.
   ============================================================ */
const GHJ_SUBMISSION_EMAIL    = 'gamhubjobs@gmail.com';
const GHJ_GMAIL_COMPOSE_BASE  = 'https://mail.google.com/mail/?view=cm&fs=1';
// Mail apps/browsers reject very long URLs; stay under practical limits.
const GHJ_GMAIL_URL_MAX_LEN   = 7500;
const GHJ_MAILTO_URL_MAX_LEN  = 6000;
const GHJ_EMAIL_TOO_LONG_NOTE =
  '\n\n[This message was too long to fit in a link. The complete submission has been ' +
  'copied to your clipboard — please paste it here, replacing this note.]';

/* Builds { to, subject, body } from the sanitized job payload.
   Fields mirror sendJobNotificationWhatsApp() one-for-one. */
function ghjBuildJobEmail(jobPayload, plan) {
  const perks = (() => {
    try { return JSON.parse(jobPayload.perks || '[]').join(', '); }
    catch { return ''; }
  })();

  const submittedAt = new Date().toLocaleString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  const isFreePlan    = (plan || 'free') === 'free';
  const planLabel     = jobPayload.plan_label || (isFreePlan ? 'Free Listing' : plan);
  const paymentStatus = isFreePlan
    ? 'FREE LISTING — No payment required'
    : `PAID — GMD ${Number(jobPayload.plan_price || 0).toLocaleString()} (payment to be arranged)`;

  const v = (s, fallback) => (s && String(s).trim()) ? s : (fallback || '—');

  const subject =
    'New Job Submission – ' + v(jobPayload.title) + ' – ' + v(jobPayload.company);

  const body = [
    'NEW JOB POSTING SUBMISSION',
    '',
    'Submitted through GamHub Jobs',
    'Website: https://gamhubjobs.com',
    '',
    'COMPANY INFORMATION',
    '- Company Name: ' + v(jobPayload.company),
    '- Industry: ' + v(jobPayload.industry),
    '- Company Email: ' + v(jobPayload.email),
    '- Company Website: ' + v(jobPayload.website),
    '',
    'JOB INFORMATION',
    '- Job Title: ' + v(jobPayload.title),
    '- Employment Type: ' + v(jobPayload.type),
    '- Job Location: ' + v(jobPayload.location),
    '- Salary / Compensation: ' + v(jobPayload.salary, 'Not specified'),
    '- Experience Required: ' + v(jobPayload.experience),
    '- Application Deadline: ' + v(jobPayload.deadline),
    '',
    'JOB DESCRIPTION',
    v(jobPayload.description),
    '',
    'JOB REQUIREMENTS',
    v(jobPayload.requirements),
    '',
    'PERKS & BENEFITS',
    v(perks),
    '',
    'APPLICATION INFORMATION',
    '- How to Apply (Email / URL): ' + v(jobPayload.apply_url),
    '',
    'LISTING PLAN',
    '- Plan: ' + planLabel,
    '- Payment: ' + paymentStatus,
    '',
    'Submitted: ' + submittedAt,
    '',
    'ATTACHMENT: Please attach your company logo image to this email before sending.',
    '',
    'Please review this submission for publication on GamHub Jobs.',
    '',
    'End of submission.'
  ].join('\n');

  return { to: GHJ_SUBMISSION_EMAIL, subject, body };
}

/* Reusable URL builders. Every dynamic value goes through
   encodeURIComponent(); newlines become %0A so multiline text keeps
   its formatting. */
function ghjBuildGmailComposeUrl(email) {
  return GHJ_GMAIL_COMPOSE_BASE +
    '&to='   + encodeURIComponent(email.to) +
    '&su='   + encodeURIComponent(email.subject) +
    '&body=' + encodeURIComponent(email.body);
}

function ghjBuildMailtoUrl(email) {
  // mailto bodies use CRLF line breaks per RFC 6068.
  return 'mailto:' + encodeURIComponent(email.to) +
    '?subject=' + encodeURIComponent(email.subject) +
    '&body='    + encodeURIComponent(email.body.replace(/\n/g, '\r\n'));
}

/* Returns { gmailUrl, mailtoUrl, truncated }. When the full email would
   make either URL too long, the body is trimmed (never mid-character) and
   a note tells the employer to paste the full text, which the caller
   copies to the clipboard. */
function ghjPrepareEmailLinks(email) {
  const build = (e) => ({ gmailUrl: ghjBuildGmailComposeUrl(e), mailtoUrl: ghjBuildMailtoUrl(e) });
  const fits  = (l) => l.gmailUrl.length <= GHJ_GMAIL_URL_MAX_LEN && l.mailtoUrl.length <= GHJ_MAILTO_URL_MAX_LEN;

  let links = build(email);
  if (fits(links)) return { ...links, truncated: false };

  let cut = email.body.length;
  while (cut > 500) {
    cut = Math.floor(cut * 0.9);
    let end = cut;
    const code = email.body.charCodeAt(end - 1);
    if (code >= 0xD800 && code <= 0xDBFF) end--; // don't split a surrogate pair
    links = build({ ...email, body: email.body.slice(0, end) + GHJ_EMAIL_TOO_LONG_NOTE });
    if (fits(links)) break;
  }
  return { ...links, truncated: true };
}

/* Hands a mailto: URL to the device's default email app. A temporary anchor
   click behaves like a normal link tap and never unloads or resets the page.
   Shared by Post a Job and Update a Job. */
function ghjOpenMailtoLink(url) {
  try {
    const a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (err) {
    console.warn('[Email submit] mailto hand-off failed:', err);
  }
}

function ghjHideGmailStatus() {
  const box = document.getElementById('pj-gmail-status');
  if (box) box.hidden = true;
}

/* Click handler for "Submit via Email". Opens the device's DEFAULT email
   app through a mailto: link (Gmail app, Apple Mail, Outlook, ...). The
   navigation happens synchronously inside the click, so nothing can be
   popup-blocked and no new tab is needed. Gmail in the browser is offered
   only as a secondary link. */
function ghjSubmitJobViaGmail() {
  const collected = ghjCollectJobFormData();
  if (!collected) return;

  let email, links;
  try {
    email = ghjBuildJobEmail(collected.jobPayload, collected.plan);
    links = ghjPrepareEmailLinks(email);
  } catch (err) {
    console.error('[Email submit] Could not build email:', err);
    toast('Could not prepare the email. Please check your text for unusual characters.', 'error', 5000);
    return;
  }

  if (links.truncated && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(email.body).catch(() => {});
  }

  // Inline instructions + fallback links (plain anchors are never blocked).
  const box      = document.getElementById('pj-gmail-status');
  const reopen   = document.getElementById('pj-gmail-reopen');
  const mailtoEl = document.getElementById('pj-gmail-mailto');
  const longNote = document.getElementById('pj-gmail-long-note');
  if (reopen)   reopen.href   = links.gmailUrl;
  if (mailtoEl) mailtoEl.href = links.mailtoUrl;
  if (longNote) longNote.hidden = !links.truncated;
  if (box) box.hidden = false;

  ghjOpenMailtoLink(links.mailtoUrl);

  // Deliberately no save, no success screen, no draft clear, no form reset:
  // an open compose window is not proof that the email was sent.
}

function resetPostForm() {
  document.getElementById('pj-title').value       = '';
  document.getElementById('pj-company').value     = '';
  document.getElementById('pj-email').value       = '';
  document.getElementById('pj-location').value    = '';
  document.getElementById('pj-salary').value      = '';
  document.getElementById('pj-description').value = '';
  document.getElementById('pj-requirements').value = '';
  document.getElementById('pj-apply-url').value   = '';
  document.querySelectorAll('.perk-chip').forEach(c => c.classList.remove('selected'));
  const jobPlanCards = document.querySelectorAll('#job-plan-cards .plan-card');
  jobPlanCards.forEach((c,i) => c.classList.toggle('selected', i===0));
  if (jobPlanCards[0]) updateJobPlanSubmitUI(jobPlanCards[0]);
  document.querySelector('input[name="jobtype"][value="Full Time"]').checked = true;
  document.querySelectorAll('.type-pill').forEach((p,i) => p.classList.toggle('selected', i===0));
  setDeadlineDefault();
  updateJobPreview();
  document.getElementById('post-job-form').style.display = '';
  document.getElementById('submission-success').classList.remove('show');

  const submitBtn = document.getElementById('submit-job-btn');
  if (submitBtn) { submitBtn.classList.remove('btn-submitting'); submitBtn.disabled = false; }
  if (typeof ghjHideGmailStatus === 'function') ghjHideGmailStatus();
}

function renderManageJobs() {
  const container = document.getElementById('manage-jobs-list');
  // The Manage Jobs tab/panel has been removed from the current
  // Employer Portal markup (only the Post a Job panel remains) —
  // this container no longer exists. Bail out quietly instead of
  // throwing, the same way updatePortalStats() below already
  // guards its own optional stat elements. Without this guard the
  // uncaught TypeError here aborted the rest of showView('employer')
  // every time — including the VIEW_ROUTES address-bar update — so
  // Post a Job silently never picked up its /post-a-job URL.
  if (!container) return;
  const jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];

  if (!jobs.length) {
    container.innerHTML = `
      <div class="manage-empty">
        <div class="manage-empty-icon">${GHJ_UI_ICON.clipboard}</div>
        <h3>No listings yet</h3>
        <p>Your submitted job posts will appear here.</p>
        <button class="btn btn-gold" onclick="switchPortalTab('post', document.querySelector('.portal-tab'))">Post Your First Job</button>
      </div>`;
    return;
  }

  container.innerHTML = jobs.map(job => {
    const statusClass = job.approved ? 'status-approved' : (job.rejected ? 'status-rejected' : 'status-pending');
    const statusLabel = job.approved ? '✓ Live' : (job.rejected ? '✗ Rejected' : '⏳ Pending Review');
    const perks = (() => { try { return JSON.parse(job.perks || '[]'); } catch { return []; } })();

    return `
      <div class="manage-job-card">
        <div>
          <div class="manage-job-title">${h(job.title)}</div>
          <div style="font-size:13px;color:var(--text2);margin-bottom:8px">${h(job.company)} · ${h(job.industry||'')}</div>
          <div class="manage-job-meta">
            <span>${GHJ_UI_ICON.pin} ${h(job.location)}</span>
            <span>${GHJ_UI_ICON.briefcase} ${h(job.type)}</span>
            ${job.salary ? `<span>${GHJ_UI_ICON.cash} ${h(job.salary)}</span>` : ''}
            <span>${GHJ_UI_ICON.clock} Closes ${h(job.deadline)}</span>
            <span>${GHJ_UI_ICON.clipboard} ${h(job.plan||'free')} plan</span>
          </div>
          ${perks.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${perks.map(p=>`<span style="font-size:11px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:100px;padding:2px 8px;color:var(--text2)">${h(p)}</span>`).join('')}</div>` : ''}
          <div style="font-size:11px;color:var(--muted);margin-top:10px">
            Submitted: ${new Date(job.submitted_at||Date.now()).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
            ${job._local ? ' · <span style="color:var(--gold)">Stored locally</span>' : ' · <span style="color:#22C55E">In database</span>'}
          </div>
        </div>
        <div class="manage-job-actions">
          <span class="status-badge ${statusClass}">${statusLabel}</span>
          <button class="btn btn-ghost btn-sm" onclick="deleteMyJob('${job.id}')">✕ Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function deleteMyJob(id) {
  if (!confirm('Delete this job listing?')) return;
  const jobs = (loadData_raw(EMPLOYER_STORAGE.myJobs) || []).filter(j => j.id !== id);
  saveData_raw(EMPLOYER_STORAGE.myJobs, jobs);
  renderManageJobs();
  updatePortalStats();
  toast('Listing deleted', 'default');
}

function updatePortalStats() {
  const jobs    = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
  const total   = jobs.length;
  const active  = jobs.filter(j => j.approved).length;
  const pending = jobs.filter(j => !j.approved && !j.rejected).length;
  const totalEl   = document.getElementById('stat-total');
  const activeEl  = document.getElementById('stat-active');
  const pendingEl = document.getElementById('stat-pending');
  if (totalEl)   totalEl.textContent   = total;
  if (activeEl)  activeEl.textContent  = active;
  if (pendingEl) pendingEl.textContent = pending;
}

let adminLoggedIn = false;

async function checkAdminAccess() {
  const statusEl = document.getElementById('admin-access-status');
  const btn      = document.getElementById('admin-check-btn');

  if (!currentUser) {
    if (statusEl) statusEl.innerHTML =
      '<span style="color:#EF4444">You must be logged in to access admin.</span>' +
      ' <button class="btn btn-gold btn-sm" style="margin-top:10px" onclick="showAuthModal(checkAdminAccess)">Log In →</button>';
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
  if (statusEl) statusEl.textContent = 'Verifying your role in Supabase…';

  try {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', currentUser.id)
      .single();

    if (error) throw new Error(error.message);

    if (data && data.role === 'admin') {
      adminLoggedIn = true;
      document.getElementById('admin-login').style.display = 'none';
      document.getElementById('admin-panel').classList.add('active');
      renderAdminPanel();
      toast('Admin access granted', 'gold');
    } else {
      if (statusEl) statusEl.innerHTML =
        '<span style="color:#EF4444">Access denied.</span> This page is for GamHub Jobs administrators.';
      toast('Access denied — you are not an admin', 'error');
    }
  } catch(err) {
    const msg = err.message || 'Could not verify role';
    if (statusEl) statusEl.innerHTML =
      '<span style="color:#EF4444">Error: ' + h(msg) + '</span><br>' +
      '<span style="font-size:12px;color:var(--muted)">Make sure the <code>profiles</code> table exists ' +
      'in your Supabase project with a <code>role</code> column.</span>';
    toast('Configuration error — please contact support', 'error', 6000);
  }

  if (btn) { btn.disabled = false; btn.textContent = 'Check Admin Access →'; }
}

function adminLogin() { checkAdminAccess(); }

function adminLogout() {
  adminLoggedIn = false;
  document.getElementById('admin-login').style.display = '';
  document.getElementById('admin-panel').classList.remove('active');
  const statusEl = document.getElementById('admin-access-status');
  if (statusEl) statusEl.textContent = 'Checking your access level…';
}

async function renderAdminPanel() {
  if (!adminLoggedIn || !currentUser) return;

  const container = document.getElementById('admin-jobs-list');
  if (!container) return;
  container.innerHTML = (window.GHJFeedback)
    ? GHJFeedback.skeleton.list(3)
    : `<div style="text-align:center;padding:40px;color:var(--muted)">Loading pending jobs…</div>`;

  let jobs = [];

  try {
    const { data, error } = await supabaseClient.rpc('get_all_jobs_admin');

    if (error) {
      if (error.message.includes('Access denied')) {
        container.innerHTML = `
          <div style="text-align:center;padding:40px;color:#EF4444">
            ⛔ Access denied — your account does not have admin role in the database.
          </div>`;
        adminLoggedIn = false;
        return;
      }
      throw error;
    }

    jobs = data || [];

  } catch (err) {
    console.warn('[Admin] RPC failed, trying local fallback:', err.message);
    jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
    toast('We could not reach the database, so only jobs saved on this device are shown.', 'warning', 7000,
      { action: { label: 'Retry', onClick: () => renderAdminPanel() } });
  }

  const pending = jobs.filter(j => !j.approved && !j.rejected);

  const countEl = document.getElementById('admin-pending-count');
  if (countEl) countEl.textContent = `(${pending.length} pending)`;

  if (!pending.length) {
    container.innerHTML = `
      <div class="manage-empty">
        <div class="manage-empty-icon">${GHJ_UI_ICON.check}</div>
        <h3>All clear!</h3>
        <p>No jobs pending review right now.</p>
      </div>`;
    return;
  }

  container.innerHTML = pending.map(job => `
    <div class="admin-job-row" id="admin-row-${job.id}">
      <div>
        <h4>${h(job.title)}<span style="font-weight:400;color:var(--muted)">— ${h(job.company)}</span></h4>
        <p>${GHJ_UI_ICON.pin} ${h(job.location)} · ${GHJ_UI_ICON.briefcase} ${h(job.type)} · ${GHJ_UI_ICON.clock} ${h(job.deadline)} · ${GHJ_UI_ICON.clipboard} ${h(job.plan || 'free')}</p>
        <p style="margin-top:6px;color:var(--text2);font-size:12px;max-width:600px;line-height:1.5">
          ${h((job.description || '').slice(0, 200))}…
        </p>
        <p style="margin-top:6px;font-size:11px;color:var(--muted)">
          Contact: ${h(job.email)}
          ${job._local ? '· <span style="color:var(--gold)">Local only</span>' : '· <span style="color:#22C55E">In database</span>'}
        </p>
      </div>
      <div class="admin-approve-btns">
        <button class="btn-approve" onclick="adminApprove('${h(job.id)}', ${!!job._local})">✓ Approve</button>
        <button class="btn-reject"  onclick="adminReject('${h(job.id)}', ${!!job._local})">✗ Reject</button>
      </div>
    </div>
  `).join('');
}

async function adminApprove(id, isLocal) {
  const row = document.getElementById(`admin-row-${id}`);
  if (row) { row.style.opacity = '0.4'; row.style.pointerEvents = 'none'; }

  if (!isLocal && SB_CONNECTED) {
    try {
      await sbUpdateJob(id, { approved: true });
      toast('Job approved and live!', 'success');
    } catch(e) {
      toast('Supabase update failed — approving locally', 'error');
      isLocal = true;
    }
  }

  const jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
  const idx  = jobs.findIndex(j => String(j.id) === String(id));
  if (idx !== -1) { jobs[idx].approved = true; saveData_raw(EMPLOYER_STORAGE.myJobs, jobs); }

  if (isLocal) toast('Approved locally ✓ (connect Supabase to make it live)', 'gold');

  setTimeout(() => { row?.remove(); updatePortalStats(); }, 600);
}

async function adminReject(id, isLocal) {
  const row = document.getElementById(`admin-row-${id}`);
  if (row) { row.style.opacity = '0.4'; row.style.pointerEvents = 'none'; }

  if (!isLocal && SB_CONNECTED) {
    try {
      await sbUpdateJob(id, { approved: false, rejected: true });
    } catch(e) { isLocal = true; }
  }

  const jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
  const idx  = jobs.findIndex(j => String(j.id) === String(id));
  if (idx !== -1) { jobs[idx].rejected = true; saveData_raw(EMPLOYER_STORAGE.myJobs, jobs); }

  toast('Job rejected', 'default');
  setTimeout(() => { row?.remove(); updatePortalStats(); }, 600);
}

function adminRefresh() { renderAdminPanel(); }

document.addEventListener('DOMContentLoaded', () => { sbLoad(); });

/* ============================================================
   JOB SEARCH
   ============================================================ */
/* JOB_LISTINGS now lives in job-listings-data.js (loaded before this
   file — see index.html / build.mjs). Edit that file to add, update,
   or remove listings; nothing below needs to change. */

function initJobSearchView() {
  renderJobs(ghjOpenJobs());
}

let _jobSearchTrackTimer = null;
function filterJobs() {
  const kw  = (document.getElementById('js-keyword')?.value || '').toLowerCase().trim();
  const cat = document.getElementById('js-cat')?.value  || '';
  const typ = document.getElementById('js-type')?.value || '';

  const filtered = ghjOpenJobs().filter(job => {
    const inText = !kw ||
      job.title.toLowerCase().includes(kw) ||
      job.description.toLowerCase().includes(kw) ||
      job.company.toLowerCase().includes(kw);
    const inCat  = !cat || job.category === cat;
    const inType = !typ || job.type === typ;
    return inText && inCat && inType;
  });

  renderJobs(filtered);

  clearTimeout(_jobSearchTrackTimer);
  if (kw || cat || typ) {
    _jobSearchTrackTimer = setTimeout(() => {
      trackJobSearchUsed(kw, cat, typ, filtered.length);
    }, 800);
  }
}

function renderJobs(list) {
  const grid  = document.getElementById('js-job-grid');
  const empty = document.getElementById('js-empty');
  const meta  = document.getElementById('js-result-meta');
  if (!grid) return;

  grid.innerHTML = '';

  if (!list.length) {
    grid.style.display = 'none';
    empty.style.display = '';
    if (meta) meta.innerHTML = 'Showing <strong>0</strong> jobs';
    return;
  }

  grid.style.display = '';
  empty.style.display = 'none';
  if (meta) meta.innerHTML = 'Showing <strong>' + list.length + '</strong> of <strong>' + ghjOpenJobs().length + '</strong> jobs';

  list.forEach((job, idx) => {
    grid.appendChild(createJobCard(job, idx));
  });

  /* Stamp the first Apply Now button so GHJTour can observe it */
  requestAnimationFrame(() => {
    const firstApply = grid.querySelector('.js-btn-apply');
    if (firstApply && !firstApply.id) firstApply.id = 'ghj-first-apply-btn';
  });
}

function getJobUrl(job) {
  const id = job.id || (job.title || 'job')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getEntityUrl('job', id)
    : window.location.origin + '/job/' + encodeURIComponent(id);
}

function extractApplyEmail(job) {
  const sources = [job.applyInfo || '', job.applyLink || '', job.email || ''];
  const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/;
  for (const src of sources) {
    const match = src.match(emailRegex);
    if (match) return match[0];
  }
  return null;
}

function applyNowEmail(jobId) {
  const job = JOB_LISTINGS.find(j => j.id === jobId);
  if (!job) return;
  if (ghjJobIsClosed(job)) {
    toast('Applications for this job have closed.', 'default', 5000);
    return;
  }

  // ── GA: track apply click ──
  trackApply(job.title || jobId);

  // Some employers accept applications only through their own online form.
  if (/^https?:\/\//i.test(job.applyLink || '')) {
    window.open(job.applyLink, '_blank', 'noopener,noreferrer');
    toast("This employer takes applications on its own website. It opens in a new tab.", 'gold', 6000);
    return;
  }

  // The employer's own mail link first: it holds the subject and copy they ask for.
  const mailLink = /^mailto:([^?]+)\??(.*)$/i.exec(job.applyLink || '');
  const wanted = new URLSearchParams(mailLink ? mailLink[2] : '');
  const email = mailLink ? mailLink[1] : extractApplyEmail(job);

  if (!email) {
    toast('No valid application email found for this job. Please check the job details for instructions.', 'error', 6000);
    return;
  }

  toast('📎 Make sure you have downloaded your CV and attach it before sending.', 'gold', 6000);

  const subject = encodeURIComponent(wanted.get('subject') || 'Job Application for ' + job.title);
  const cc = wanted.get('cc') ? '&cc=' + encodeURIComponent(wanted.get('cc')) : '';
  const body = encodeURIComponent(
  'Dear Hiring Manager,\n\nI came across your job posting for ' + job.title + ' on GamHubJobs.com and would like to express my interest in the position.\n\nPlease find my CV attached for your consideration.\n\nThank you for your time, and I look forward to hearing from you.\n\nKind regards,'
);

  setTimeout(() => {
    window.location.href = 'mailto:' + email + '?subject=' + subject + cc + '&body=' + body;
  }, 800);
}

/* The date a job closes, as a small calendar tile. Real deadlines only: no deadline, no tile. */
function ghjDeadlineInfo(job) {
  const at = Date.parse((job.deadline || '') + ' 23:59:59');
  if (!job.deadline || Number.isNaN(at)) return null;
  const d = new Date(at);
  const midnight = new Date(); midnight.setHours(23, 59, 59, 0);
  const days = Math.round((at - midnight) / 86400000);
  return {
    days, day: d.getDate(), month: d.toLocaleString('en-GB', { month: 'short' }), at,
    label: days < 0 ? 'Closed' : days === 0 ? 'Closes today' : days === 1 ? '1 day left' : days + ' days left',
    tone: days < 0 ? 'closed' : days <= 3 ? 'soon' : 'open',
  };
}
function ghjDeadlineTile(job) {
  const d = ghjDeadlineInfo(job);
  if (!d) return '';
  return `<div class="due due-${d.tone}"><span class="due-month">${d.month}</span><span class="due-day">${d.day}</span><span class="due-left">${d.label}</span></div>`;
}

function createJobCard(job, idx) {
  const card = document.createElement('article');
  card.className = 'js-card';
  card.dataset.idx = String(idx);

  const logoHTML = job.logo
    ? `<img class="js-logo" src="${escHtml(job.logo)}" alt="" loading="lazy">`
    : getCompanyLogoHTML(job.company, 48, 'js-logo');
  const dropId     = `js-drop-${idx}`;
  const shareBtnId = `js-sharebtn-${idx}`;
  const isFeatured = job.plan === 'premium' || job.plan === 'featured';
  const posted     = timeAgo(job.created_at);
  const saved      = !!(window.GHJDashboards && GHJDashboards.isSaved && GHJDashboards.isSaved(job.id));

  card.innerHTML = `
    ${logoHTML}
    <div class="js-card-main">
      <h3 class="js-card-title"><a href="${escHtml(new URL(getJobUrl(job), location.origin).pathname)}">${escHtml(job.title)}</a></h3>
      <p class="js-card-company">${escHtml(job.company)}</p>
      <p class="js-card-meta">
        ${isFeatured ? '<span class="js-featured-tag">Featured</span>' : ''}
        <span>${escHtml(String(job.location || '').replace(/, Gambia$/, ''))}</span>
        <span>${escHtml(job.type)}</span>
        <span>${escHtml(job.category)}</span>
        ${posted ? `<span>${posted}</span>` : ''}
      </p>
      <p class="js-card-desc">${escHtml(job.description)}</p>
      ${job.salary ? `<p class="js-card-salary">${escHtml(job.salary)}</p>` : ''}
    </div>
    ${ghjDeadlineTile(job)}
    <div class="js-card-actions">
      <button type="button" class="js-btn-apply" aria-label="Apply for ${escHtml(job.title)} at ${escHtml(job.company)}">Apply now</button>
      <button type="button" class="js-btn-save" data-act="save-job" data-ref="${escHtml(job.id)}" data-title="${escHtml(job.title)}" aria-pressed="${saved}" aria-label="Save ${escHtml(job.title)}">${saved ? 'Saved' : 'Save job'}</button>
      <div class="js-share-wrap">
        <button type="button" class="js-btn-share" id="${shareBtnId}" aria-haspopup="true" aria-expanded="false" aria-controls="${dropId}">Share</button>
        <div class="js-share-dropdown" id="${dropId}" role="menu" aria-labelledby="${shareBtnId}">
          <button type="button" class="js-share-item priority" role="menuitem" data-action="whatsapp"><span class="js-share-item-label">WhatsApp</span></button>
          <button type="button" class="js-share-item" role="menuitem" data-action="copy"><span class="js-share-item-label">Copy link</span></button>
          <button type="button" class="js-share-item" role="menuitem" data-action="email"><span class="js-share-item-label">Email a friend</span></button>
          <button type="button" class="js-share-item" role="menuitem" data-action="linkedin"><span class="js-share-item-label">LinkedIn</span></button>
          <button type="button" class="js-share-item" role="menuitem" data-action="twitter"><span class="js-share-item-label">X (Twitter)</span></button>
        </div>
      </div>
    </div>
  `;

  card.addEventListener('click', e => {
    if (e.target.closest('button, .js-share-dropdown')) return;
    // A new tab was asked for: let the browser follow the real link.
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    openJobPage(job);
  });
  card.querySelector('.js-btn-apply').addEventListener('click', () => applyNowEmail(job.id));

  const shareBtn = card.querySelector(`#${shareBtnId}`);
  const drop     = card.querySelector(`#${dropId}`);
  shareBtn.addEventListener('click', e => {
    e.stopPropagation();
    const isOpen = drop.classList.contains('open');
    closeAllShareDropdowns();
    if (!isOpen) {
      openShareDropdown(shareBtn, drop);
      drop.querySelector('.js-share-item')?.focus();
    }
  });

  drop.querySelectorAll('.js-share-item').forEach(item => {
    item.addEventListener('click', e => {
      e.stopPropagation();
      const action  = item.dataset.action;
      const jobUrl  = getJobUrl(job);
      const jobText = job.title + ' at ' + job.company;

      if (action === 'whatsapp') shareWhatsApp(job, jobUrl, jobText);
      if (action === 'copy')     copyJobLink(job, jobUrl, item);
      if (action === 'email')    shareEmail(job, jobUrl, jobText);
      if (action === 'linkedin') shareLinkedIn(job, jobUrl);
      if (action === 'twitter')  shareTwitter(job, jobUrl, jobText);

      if (action !== 'copy') closeShareDropdown(drop);
    });
  });

  drop.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeShareDropdown(drop);
      shareBtn.focus();
    }
  });

  return card;
}

/* ============================================================
   SHARE DROPDOWN — intelligent viewport-aware positioning
   Used by both job cards (this file) and Talent Board cards
   (talent-board.js).

   Two problems can clip/mis-position a `position:fixed` dropdown
   even though "fixed" is supposed to mean viewport-relative:
     1. Any ancestor with `overflow:hidden` (a rounded-corner card)
        will visually clip a child that overflows its box UNLESS
        that child has escaped the box entirely.
     2. Any ancestor with a CSS `transform` (e.g. the card's hover
        lift/scale effect — which mobile Safari/Chrome can leave
        "stuck" after a tap) creates a new containing block, so a
        `position:fixed` descendant is no longer positioned against
        the viewport at all, but against that transformed ancestor.
        That silently breaks all of the viewport-clamping math below
        and is exactly what causes a share menu to render partially
        off-screen on mobile.

   The fix for both is to temporarily reparent the dropdown to be a
   direct child of <body> while it's open, guaranteeing it is never
   inside a clipping or transformed ancestor, then move it back to
   its original spot in the card once it's closed.
   ============================================================ */
function positionShareDropdown(triggerEl, dropdownEl) {
  const margin = 10;

  dropdownEl.style.position = 'fixed';
  dropdownEl.style.bottom = 'auto';
  dropdownEl.style.right  = 'auto';

  const btnRect = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Clamp the dropdown's own width so it can never exceed the
  // viewport on very narrow phones, then measure it.
  dropdownEl.style.maxWidth = (vw - margin * 2) + 'px';
  const dw = dropdownEl.offsetWidth;
  const dh = dropdownEl.offsetHeight;

  // Horizontal: prefer right-aligned to the button (existing design),
  // fall back to left-aligned, then clamp fully inside the viewport.
  let left = btnRect.right - dw;
  let alignSide = 'right';
  if (left < margin) { left = btnRect.left; alignSide = 'left'; }
  if (left + dw > vw - margin) left = vw - dw - margin;
  if (left < margin) left = margin;

  // Vertical: prefer opening upward (existing animation), fall back
  // to opening downward when there isn't enough room above.
  const spaceAbove = btnRect.top;
  const spaceBelow = vh - btnRect.bottom;
  let top, alignVert;
  if (spaceAbove >= dh + margin || spaceAbove >= spaceBelow) {
    top = Math.max(margin, btnRect.top - dh - 8);
    alignVert = 'bottom';
  } else {
    top = Math.min(vh - dh - margin, btnRect.bottom + 8);
    alignVert = 'top';
  }

  dropdownEl.style.left = left + 'px';
  dropdownEl.style.top  = top + 'px';
  dropdownEl.style.transformOrigin = alignVert + ' ' + alignSide;
}

// Move the dropdown out to <body> (escaping any clipping/transformed
// ancestor), position it, then reveal it.
function openShareDropdown(triggerEl, dropdownEl) {
  if (!dropdownEl._shareHomeParent) {
    dropdownEl._shareHomeParent = dropdownEl.parentNode;
    dropdownEl._shareHomeNextSibling = dropdownEl.nextSibling;
  }
  document.body.appendChild(dropdownEl);
  positionShareDropdown(triggerEl, dropdownEl);
  dropdownEl.classList.add('open');
  triggerEl.setAttribute('aria-expanded', 'true');
}

// Hide the dropdown, then — once its closing transition has finished
// — move it back to its original place in the card's DOM so the card
// markup is clean if it's ever re-rendered or removed from the list.
function closeShareDropdown(dropdownEl) {
  if (!dropdownEl.classList.contains('open')) return;
  dropdownEl.classList.remove('open');
  const btn = document.querySelector(`[aria-controls="${dropdownEl.id}"]`);
  if (btn) btn.setAttribute('aria-expanded', 'false');

  const restoreHome = () => {
    // If it was reopened before this fired, leave it where it is.
    if (dropdownEl.classList.contains('open')) return;
    if (dropdownEl._shareHomeParent && dropdownEl._shareHomeParent.isConnected) {
      dropdownEl._shareHomeParent.insertBefore(dropdownEl, dropdownEl._shareHomeNextSibling || null);
    }
  };
  let restored = false;
  const onEnd = () => {
    if (restored) return;
    restored = true;
    dropdownEl.removeEventListener('transitionend', onEnd);
    restoreHome();
  };
  dropdownEl.addEventListener('transitionend', onEnd);
  // Fallback in case transitionend doesn't fire (e.g. reduced motion).
  setTimeout(onEnd, 250);
}

// A fixed-position dropdown would visually detach from its button
// while the page scrolls underneath it — close it instead.
window.addEventListener('scroll', () => closeAllShareDropdowns(), { passive: true, capture: true });
window.addEventListener('resize', () => closeAllShareDropdowns(), { passive: true });

function closeAllShareDropdowns() {
  document.querySelectorAll('.js-share-dropdown.open').forEach(d => closeShareDropdown(d));
}

document.addEventListener('click', () => closeAllShareDropdowns());

function renderListText(str) {
  if (!str) return '';
  return str.split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const text = line.replace(/^[•\-\*]\s*/, '');
      return `<div class="jd-list-item">
        <span class="jd-list-bullet">✦</span>
        <span>${escHtml(text)}</span>
      </div>`;
    })
    .join('');
}

document.addEventListener('DOMContentLoaded', () => {
  const closeBtn = document.getElementById('jd-close');
  const backdrop = document.getElementById('jd-backdrop');
  if (closeBtn) closeBtn.addEventListener('click', closeJobModal);
  if (backdrop) backdrop.addEventListener('click', e => {
    if (e.target === backdrop) closeJobModal();
  });
  document.addEventListener('keydown', e => {
    const b = document.getElementById('jd-backdrop');
    if (e.key === 'Escape' && b && b.classList.contains('jd-open')) closeJobModal();
  });
});

/* ============================================================
   JOB DETAIL MODAL
   ============================================================ */
function openJobModal(job) {
  // ── GA: track job view ──
  trackJobView(job.title || 'Unknown Job');

  const backdrop = document.getElementById('jd-backdrop');
  if (!backdrop) return;

  const initials = job.company.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  document.getElementById('jd-logo-wrap').innerHTML = job.logo
    ? `<img class="js-logo ghj-lightbox-trigger" src="${escHtml(job.logo)}" alt="${escHtml(job.company)} logo" loading="lazy">`
    : getCompanyLogoHTML(job.company, 52, 'js-logo');
  document.getElementById('jd-title').textContent   = job.title;
  document.getElementById('jd-company').textContent = job.company + (job.industry ? ' · ' + job.industry : '');

  const typeClass = { 'Remote':'remote','Part-Time':'part','Internship':'intern','Contract':'contract' }[job.type] || '';
  let chips = '';
  if (job.type)     chips += `<span class="jd-chip jd-chip-type ${typeClass}">${GHJ_UI_ICON.briefcase} ${escHtml(job.type)}</span>`;
  if (job.deadline) chips += `<span class="jd-chip jd-chip-deadline">Deadline: ${escHtml(job.deadline)}</span>`;
  if (job.salary)   chips += `<span class="jd-chip jd-chip-salary">${GHJ_UI_ICON.cash} ${escHtml(job.salary)}</span>`;
  document.getElementById('jd-chips-row').innerHTML = chips;

  const companyItems = [
    { label: 'Company',  value: job.company  },
    { label: 'Industry', value: job.industry },
    { label: 'Email',    value: job.email, link: job.email ? 'mailto:' + job.email : null },
    { label: 'Website',  value: job.website, link: job.website },
  ].filter(i => i.value);

  document.getElementById('jd-company-grid').innerHTML = companyItems.map(i => `
    <div class="jd-detail-item">
      <div class="jd-detail-label">${escHtml(i.label)}</div>
      <div class="jd-detail-value">${i.link
        ? `<a href="${escHtml(i.link)}" target="_blank" rel="noopener noreferrer">${escHtml(i.value)}</a>`
        : escHtml(i.value)
      }</div>
    </div>
  `).join('');

  const jobItems = [
    { label: 'Job Title',  value: job.title      },
    { label: 'Location',   value: job.location   },
    { label: 'Job Type',   value: job.type       },
    { label: 'Experience', value: job.experience },
    { label: 'Salary',     value: job.salary     },
    { label: 'Deadline',   value: job.deadline   },
  ].filter(i => i.value);

  document.getElementById('jd-details-grid').innerHTML = jobItems.map(i => `
    <div class="jd-detail-item">
      <div class="jd-detail-label">${escHtml(i.label)}</div>
      <div class="jd-detail-value">${escHtml(i.value)}</div>
    </div>
  `).join('');

  document.getElementById('jd-description').textContent = job.description || '';
  document.getElementById('jd-sec-desc').style.display = job.description ? '' : 'none';
  document.getElementById('jd-requirements').innerHTML = renderListText(job.requirements);
  document.getElementById('jd-sec-req').style.display = job.requirements ? '' : 'none';
  document.getElementById('jd-perks').innerHTML = renderListText(job.perks);
  document.getElementById('jd-sec-perks').style.display = job.perks ? '' : 'none';
  if (typeof jdocUpdateSection === 'function') jdocUpdateSection(job, 'jd-sec-documents', 'jd-documents-actions');
  document.getElementById('jd-apply-info').textContent = job.applyInfo || '';
  document.getElementById('jd-sec-apply').style.display = (job.applyInfo || job.applyLink) ? '' : 'none';

  const applyActionsEl = document.getElementById('jd-apply-actions');
  applyActionsEl.innerHTML = '';

  const applyBtnEl = document.createElement('button');
  applyBtnEl.className = 'jd-apply-btn jd-apply-btn-primary';
  applyBtnEl.textContent = 'Apply now';
  applyBtnEl.addEventListener('click', () => applyNowEmail(job.id));
  applyActionsEl.appendChild(applyBtnEl);

  // Job-integrated interview practice for THIS vacancy (interview-prep.js).
  if (typeof ipOpenForJob === 'function') {
    const practiceBtn = document.createElement('button');
    practiceBtn.className = 'jd-apply-btn jd-apply-btn-ghost jd-practice-btn';
    practiceBtn.id = 'jd-practice-btn';
    practiceBtn.textContent = (typeof ipPracticeButtonLabel === 'function') ? ipPracticeButtonLabel(job.id) : 'Practice interview';
    practiceBtn.setAttribute('aria-label', 'Practice an interview for ' + job.title + (job.company ? ' at ' + job.company : ''));
    practiceBtn.addEventListener('click', () => ipOpenForJob(job.id));
    applyActionsEl.appendChild(practiceBtn);
  }

  const backBtn = document.createElement('button');
  backBtn.className = 'jd-apply-btn jd-apply-btn-ghost';
  backBtn.textContent = 'Back to jobs';
  backBtn.addEventListener('click', closeJobModal);
  applyActionsEl.appendChild(backBtn);

  backdrop.style.display = 'flex';

  document.body.dataset.scrollY = window.scrollY;
  document.body.style.position = 'fixed';
  document.body.style.top = '-' + window.scrollY + 'px';
  document.body.style.width = '100%';

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      backdrop.classList.add('jd-open');
      const closeBtn = document.getElementById('jd-close');
      if (closeBtn) closeBtn.focus();
    });
  });

  const modalBody = document.getElementById('jd-modal-body');
  if (modalBody) modalBody.scrollTop = 0;
}

let _jdCloseTimer = null;
function closeJobModal() {
  const backdrop = document.getElementById('jd-backdrop');
  if (!backdrop || !backdrop.classList.contains('jd-open')) return;

  backdrop.classList.remove('jd-open');

  const scrollY = parseInt(document.body.dataset.scrollY || '0', 10);
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';
  window.scrollTo(0, scrollY);

  clearTimeout(_jdCloseTimer);
  _jdCloseTimer = setTimeout(() => { backdrop.style.display = 'none'; }, 320);
  backdrop.addEventListener('transitionend', function handler() {
    clearTimeout(_jdCloseTimer);
    backdrop.style.display = 'none';
    backdrop.removeEventListener('transitionend', handler);
  }, { once: true });
}

/* ============================================================
   JOB DETAILS — FULL PAGE VIEW
   ============================================================ */
let _selectedJobId = null;

function openJobPage(job, opts) {
  // ── GA: track job view ──
  trackJobView(job.title || 'Unknown Job');

  _selectedJobId = job.id;
  const initials = job.company.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();
  document.getElementById('jd-page-logo').innerHTML = job.logo
    ? '<img class="js-logo ghj-lightbox-trigger" src="'+escHtml(job.logo)+'" alt="'+escHtml(job.company)+' logo" loading="lazy">'
    : getCompanyLogoHTML(job.company, 64, 'js-logo');
  document.getElementById('jd-page-title').textContent   = job.title;
  document.getElementById('jd-page-company').textContent = job.company+(job.industry?' · '+job.industry:'');
  const typeClass={'Remote':'remote','Part-Time':'part','Internship':'intern','Contract':'contract'}[job.type]||'';
  const isClosed = ghjJobIsClosed(job);
  let chips='';
  if(isClosed)     chips+='<span class="jd-chip jd-chip-closed">Closed</span>';
  if(job.type)     chips+='<span class="jd-chip jd-chip-type '+typeClass+'">'+escHtml(job.type)+'</span>';
  if(job.deadline) chips+='<span class="jd-chip jd-chip-deadline">Deadline: '+escHtml(job.deadline)+'</span>';
  if(job.salary)   chips+='<span class="jd-chip jd-chip-salary">'+escHtml(job.salary)+'</span>';
  document.getElementById('jd-page-chips').innerHTML=chips;
  const ci=[
    {label:'Company',value:job.company},
    {label:'Industry',value:job.industry},
    {label:'Email',value:job.email,link:job.email?'mailto:'+job.email:null},
    {label:'Website',value:job.website,link:job.website},
  ].filter(i=>i.value);
  document.getElementById('jd-page-company-grid').innerHTML=ci.map(i=>'<div class="jd-detail-item"><div class="jd-detail-label">'+escHtml(i.label)+'</div><div class="jd-detail-value">'+(i.link?'<a href="'+escHtml(i.link)+'" target="_blank" rel="noopener noreferrer">'+escHtml(i.value)+'</a>':escHtml(i.value))+'</div></div>').join('');
  document.getElementById('jd-page-sec-company').style.display=ci.length?'':'none';
  const ji=[
    {label:'Job Title',value:job.title},{label:'Location',value:job.location},
    {label:'Job Type',value:job.type},{label:'Experience',value:job.experience},
    {label:'Salary',value:job.salary},{label:'Deadline',value:job.deadline},
  ].filter(i=>i.value);
  document.getElementById('jd-page-details-grid').innerHTML=ji.map(i=>'<div class="jd-detail-item"><div class="jd-detail-label">'+escHtml(i.label)+'</div><div class="jd-detail-value">'+escHtml(i.value)+'</div></div>').join('');
  document.getElementById('jd-page-sec-details').style.display=ji.length?'':'none';
  document.getElementById('jd-page-description').textContent=job.description||'';
  document.getElementById('jd-page-sec-desc').style.display=job.description?'':'none';
  document.getElementById('jd-page-requirements').innerHTML=renderListText(job.requirements);
  document.getElementById('jd-page-sec-req').style.display=job.requirements?'':'none';
  document.getElementById('jd-page-perks').innerHTML=renderListText(job.perks);
  document.getElementById('jd-page-sec-perks').style.display=job.perks?'':'none';
  if (typeof jdocUpdateSection === 'function') jdocUpdateSection(job, 'jd-page-sec-documents', 'jd-page-documents-actions');
  document.getElementById('jd-page-apply-info').textContent=isClosed
    ? 'Applications closed on '+job.deadline+'. This page is kept for reference.'
    : (job.applyInfo||'');
  document.getElementById('jd-page-sec-apply').style.display=(job.applyInfo||job.applyLink)?'':'none';

  const ae=document.getElementById('jd-page-actions');
  ae.innerHTML='';

  const applyBtn=document.createElement('button');
  applyBtn.className='jd-apply-btn jd-apply-btn-primary';
  if (isClosed) {
    applyBtn.textContent='Applications closed';
    applyBtn.disabled=true;
  } else {
    applyBtn.textContent='Apply now';
    applyBtn.addEventListener('click',()=>applyNowEmail(job.id));
  }
  ae.appendChild(applyBtn);

  const jobUrl = (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getEntityUrl('job', job.id)
    : window.location.origin + '/job/' + encodeURIComponent(job.id);

  // Job-integrated interview practice for THIS vacancy (interview-prep.js).
  if (typeof ipOpenForJob === 'function') {
    const pb=document.createElement('button');
    pb.className='jd-apply-btn jd-apply-btn-ghost jd-practice-btn';
    pb.id='jd-page-practice-btn';
    pb.textContent=(typeof ipPracticeButtonLabel==='function')?ipPracticeButtonLabel(job.id):'Practice interview';
    pb.setAttribute('aria-label','Practice an interview for '+job.title+(job.company?' at '+job.company:''));
    pb.addEventListener('click',()=>ipOpenForJob(job.id));
    ae.appendChild(pb);
  }

  const sb=document.createElement('button');
  sb.className='jd-apply-btn jd-apply-btn-ghost';
  sb.textContent='Share Job';
  sb.addEventListener('click',()=>shareWhatsApp(job, jobUrl, job.title+' at '+job.company));
  ae.appendChild(sb);

  if (typeof GHJSEO !== 'undefined') GHJSEO.applyJob(job);
  // Sync the address bar to this job's canonical URL — pushState
  // for a normal click (so Back returns to the list), replaceState
  // when restoring from a deep link/Back-Forward so we don't stack
  // a duplicate history entry on top of the one that got us here.
  if (typeof GHJRouter !== 'undefined') {
    GHJRouter.setEntityUrl('job', job.id, { replace: !!(opts && opts.isRestore) });
  }

  /* ── Section tabs: Overview / Description / Requirements /
     Benefits / Company / How to Apply — only the ones that
     actually have content (see js/ghj-detail-nav.js). The Apply
     Now / Share buttons above stay outside every panel so they're
     accessible no matter which tab is active. ── */
  const jdTabsAll = [
    { id: 'overview',     label: 'Overview',     icon: GHJ_UI_ICON.clipboard, has: ji.length > 0 },
    { id: 'description',  label: 'Description',  icon: GHJ_UI_ICON.note, has: !!job.description },
    { id: 'requirements', label: 'Requirements', icon: GHJ_UI_ICON.check, has: !!job.requirements },
    { id: 'benefits',     label: 'Benefits',     icon: GHJ_UI_ICON.gift, has: !!job.perks },
    { id: 'company',      label: 'Company',      icon: GHJ_UI_ICON.building, has: ci.length > 0 },
    { id: 'apply', label: 'How to Apply', icon: GHJ_UI_ICON.rocket,
      has: !!(job.applyInfo || job.applyLink || (Array.isArray(job.documents) && job.documents.length)) },
  ];
  const jdTabs = jdTabsAll.filter(t => t.has);
  if (jdTabs.length && typeof GHJDetailNav !== 'undefined') {
    GHJDetailNav.init({
      type: 'job',
      entityId: job.id,
      tabsEl: document.getElementById('jd-tabs'),
      panelsEl: document.getElementById('jd-tab-panels'),
      sections: jdTabs,
      defaultSection: 'overview',
      initialSection: opts && opts.section,
    });
  }

  showView('job-details');
}

function closeJobPage(){ showView('job-search'); }
document.addEventListener('DOMContentLoaded',()=>{
  const b=document.getElementById('jd-back-btn');
  if(b) b.addEventListener('click',closeJobPage);
});

/* ============================================================
   SHARE FUNCTIONS
   ============================================================ */

/* ── Application-prep CTAs appended to every shared job ──
   Requirement: every time a job is shared, invite the recipient to
   build a CV / Cover Letter for that specific job. Kept as its own
   helper so both WhatsApp and Email share content stay in sync and
   existing share formatting/links are left untouched above it. */
const GHJ_JOB_SHARE_CV_CTA =
  'Click this link ➡️ https://www.gamhubjobs.com/cv-builder to generate your CV for this job.';
const GHJ_JOB_SHARE_COVERLETTER_CTA =
  'Click this link ➡️ https://www.gamhubjobs.com/cover-letter to generate your Cover Letter for this job.';

function ghjAppendJobShareCTAs(message) {
  return message +
    '\n\n' + GHJ_JOB_SHARE_CV_CTA +
    '\n\n' + GHJ_JOB_SHARE_COVERLETTER_CTA;
}

function shareWhatsApp(job, jobUrl, jobText) {
  const msg = encodeURIComponent(
    ghjAppendJobShareCTAs(
      '🎯 *Job Opportunity*\n\n' +
      '*' + jobText + '*\n' +
      '📍 ' + job.location + '  |  ' + job.type + '\n\n' +
      job.description.slice(0, 200) + (job.description.length > 200 ? '…' : '') + '\n\n' +
      'For more information, visit:\n' + jobUrl
    )
  );
  window.open('https://wa.me/?text=' + msg, '_blank', 'noopener,noreferrer');
}

function copyJobLink(job, jobUrl, itemEl) {
  const label = itemEl?.querySelector('.js-share-item-label');

  const doFeedback = () => {
    if (label) {
      const orig = label.textContent;
      label.textContent = 'Copied! ✓';
      itemEl.classList.add('copied');
      setTimeout(() => {
        label.textContent = orig;
        itemEl.classList.remove('copied');
        const drop = itemEl.closest('.js-share-dropdown');
        const btn  = drop ? document.querySelector(`[aria-controls="${drop.id}"]`) : null;
        if (drop) drop.classList.remove('open');
        if (btn)  btn.setAttribute('aria-expanded', 'false');
      }, 1500);
    }
    toast('Link copied ✓', 'success', 3000);
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(jobUrl).then(doFeedback).catch(() => legacyCopy(jobUrl, doFeedback));
  } else {
    legacyCopy(jobUrl, doFeedback);
  }
}

function legacyCopy(text, cb) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try { document.execCommand('copy'); } catch(e) {}
  document.body.removeChild(ta);
  if (cb) cb();
}

function shareEmail(job, jobUrl, jobText) {
  const subject = encodeURIComponent('Job Opportunity: ' + jobText);
  const body    = encodeURIComponent(
    ghjAppendJobShareCTAs(
      'Hi,\n\nI thought you might be interested in this job:\n\n' +
      job.title + ' at ' + job.company + '\n' +
      '📍 ' + job.location + '  |  ' + job.type + '\n\n' +
      job.description + '\n\nApply here: ' + jobUrl
    )
  );
  window.location.href = 'mailto:?subject=' + subject + '&body=' + body;
}

function shareLinkedIn(job, jobUrl) {
  const url = encodeURIComponent(jobUrl);
  window.open(
    'https://www.linkedin.com/sharing/share-offsite/?url=' + url,
    '_blank', 'noopener,noreferrer,width=600,height=500'
  );
}

function shareTwitter(job, jobUrl, jobText) {
  const text = encodeURIComponent('🎯 ' + jobText + ' — check out this job!');
  const url  = encodeURIComponent(jobUrl);
  window.open(
    'https://twitter.com/intent/tweet?text=' + text + '&url=' + url,
    '_blank', 'noopener,noreferrer,width=600,height=400'
  );
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* Relative "posted X ago" label — returns '' if the date is missing/invalid
   so callers can safely skip rendering the chip. */
function timeAgo(dateStr) {
  if (!dateStr) return '';
  const then = new Date(dateStr).getTime();
  if (isNaN(then)) return '';
  const diffMs = Date.now() - then;
  if (diffMs < 0) return '';
  const mins  = Math.floor(diffMs / 60000);
  const hrs   = Math.floor(mins / 60);
  const days  = Math.floor(hrs / 24);
  if (mins < 60)  return mins <= 1 ? 'Just posted' : `${mins}m ago`;
  if (hrs  < 24)  return `${hrs}h ago`;
  if (days < 7)   return `${days}d ago`;
  if (days < 30)  return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/* ============================================================
   SCROLL REVEALS
   ============================================================ */
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'translateY(0)';
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

function setupScrollReveals() {
  document.querySelectorAll('.bento-card, .how-step, .template-card').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    observer.observe(el);
  });
}

/* ============================================================
   COVER LETTER GENERATOR
   ============================================================ */
const CL_STORAGE_KEY = 'folio_cover_letter';
let clTheme = 'clt-classic';
let clAutoSaveTimer = null;
let clMobileShowPreview = false;

const CL_TONES = {
  professional: { opener:'I am writing to express my interest in', fit:'I have a proven track record in', energy:'measured and results-focused' },
  confident:    { opener:'I am excited to apply for', fit:'I bring a strong background in', energy:'assertive and achievement-driven' },
  warm:         { opener:'It is with great enthusiasm that I apply for', fit:'Throughout my career, I have developed a passion for', energy:'personable and relationship-focused' },
  concise:      { opener:'I am applying for', fit:'My key qualifications include', energy:'direct and impact-focused' },
  creative:     { opener:'Storytelling, strategy, and results — these are the things I live for. I am applying for', fit:'I bring a blend of skills in', energy:'imaginative and bold' },
  formal:       { opener:'I respectfully wish to apply for', fit:'My professional background encompasses', energy:'formal and thorough' },
};

const CL_PLACEHOLDERS = {
  opening:     'I am writing to express my strong interest in this position at your organisation.',
  skills:      'With over [X] years of experience in [field], I have developed expertise in [skill 1], [skill 2], and [skill 3].',
  achievement: 'In my most recent position at [Company], I led a project that resulted in [outcome].',
  company:     'I am particularly drawn to [Company] because of [specific reason].',
  closing:     'Thank you sincerely for your time and consideration. I would welcome the opportunity to discuss how my background can contribute to your team.',
};

// Make a phrase read naturally mid-sentence without wrecking proper nouns.
//  - force=false (titles): only de-capitalise plain sentence-case phrases
//    ("Managed a team" -> "managed a team"); keep names like "Brand Refresh 2024".
//  - force=true (description sentences): always de-capitalise the first word
//    unless it is an acronym ("GRA ...") or "I".
function clLowerFirst(str, force) {
  const t = String(str || '').trim();
  if (!t) return '';
  if (/^[A-Z]{2,}/.test(t) || /^I\b/.test(t)) return t;
  if (!/^[A-Z]/.test(t)) return t;
  if (!force && /\s[A-Z]/.test(t)) return t;
  return t.charAt(0).toLowerCase() + t.slice(1);
}

// First sentence of a description, without breaking on decimals ("3.5 years") or "e.g."
function clFirstSentence(str) {
  const t = String(str || '').trim();
  const m = t.match(/^(.*?[^\d]|.*?)(?:[.!?](?=\s+[A-Z])|$)/s);
  return (m ? m[0] : t).replace(/[.!?]+$/, '').trim();
}

function generateParagraph(type, data) {
  const tone = CL_TONES[data.tone] || CL_TONES.professional;
  const jobTitle  = (data.jobTitle  && data.jobTitle.trim())  ? data.jobTitle.trim()  : 'this position';
  const company   = (data.company   && data.company.trim())   ? data.company.trim()   : 'your organisation';
  const myTitle   = (data.myTitle   && data.myTitle.trim())   ? data.myTitle.trim()   : 'professional';
  const source    = (data.jobSource && data.jobSource.trim()) ? `which I discovered through ${data.jobSource.trim()}` : 'advertised on GamHubJobs.com';
  const topSkills = (data.skills && data.skills.length)
    ? data.skills.slice(0,3).map(s => s.name).filter(Boolean).join(', ') || 'communication, organisation, and leadership'
    : 'communication, organisation, and leadership';
  const topExp    = (data.experience || []).find(e => e && e.title && e.title.trim() && e.org && e.org.trim()) || null;
  const topAch    = (data.achievements || []).find(a => a && a.title && a.title.trim()) || null;
  const summary   = (data.summary && data.summary.trim()) ? data.summary.trim() : '';
  const email     = (data.email && data.email.trim()) ? data.email.trim() : 'the contact details provided above';

  switch(type) {
    case 'opening':
      return `${tone.opener} the role of ${jobTitle} at ${company}, ${source}. As an experienced ${myTitle}, I am confident that my skills and background make me a strong candidate for this opportunity. ${summary ? clFirstSentence(summary) + '.' : `I am ${tone.energy} and eager to bring genuine value to your team.`}`;

    case 'skills':
      return `${tone.fit} ${topSkills}. ${
        topExp && topExp.title && topExp.org
          ? `In my role as ${topExp.title} at ${topExp.org}, I was responsible for ${clLowerFirst(clFirstSentence(topExp.desc).replace(/^(i\s+)?(was\s+)?responsible\s+for\s+/i, ''), true) || 'delivering key outcomes and building strong stakeholder relationships'}.`
          : 'My professional journey has given me a hands-on understanding of what drives results in fast-paced environments.'
      } I am adept at working both independently and within teams, and I consistently prioritise quality, accuracy, and timely delivery.`;

    case 'achievement':
      if (topAch && topAch.title && topAch.title.trim()) {
        return `One achievement I am particularly proud of is ${clLowerFirst(topAch.title)}. ${topAch.desc ? clFirstSentence(topAch.desc) + '.' : ''} This experience reinforced my ability to take initiative, manage complexity, and deliver outcomes that matter — skills I am eager to apply at ${company}.`;
      }
      return `Throughout my career, I have consistently delivered results that exceed expectations. I am recognised for my ability to identify opportunities, mobilise resources, and execute with precision — an approach I will bring with me to ${company}.`;

    case 'company':
      return `I am especially drawn to ${company} because of the meaningful impact your work has in The Gambia and the wider region. I admire your commitment to excellence and believe that joining your team would allow me to grow while contributing to goals I genuinely care about.`;

    case 'closing':
      return `Thank you sincerely for taking the time to consider my application. I would welcome the opportunity to discuss how my experience and enthusiasm can contribute to ${company}'s continued success. I am available for an interview at your earliest convenience and can be reached at ${email}. I look forward to the possibility of joining your team.`;

    default: return '';
  }
}

let _clStartTracked = false;
let _clLoaded = false;
let _clResizeBound = false;
const CL_THEMES = ['clt-classic','clt-minimal','clt-warm','clt-bold','clt-sage','clt-navy-gold'];

function todayCLDate() {
  return new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
}

function initCoverLetter() {
  if (!_clStartTracked) {
    _clStartTracked = true;
    trackCoverLetterStarted();
  }
  // Only restore the saved draft once per page load. Re-running it on every
  // visit overwrote newer, not-yet-autosaved edits with the older saved copy
  // and brought back fields the user had just cleared.
  if (!_clLoaded) {
    _clLoaded = true;
    loadCoverLetterData();
  }
  setDefaultDate();
  updateImportBadge();
  renderCoverLetter();

  const toggleBtn = document.getElementById('cl-toggle-btn');
  const isMobile  = window.innerWidth <= 1000;
  if (toggleBtn) {
    toggleBtn.style.display = isMobile ? '' : 'none';
    toggleBtn.textContent   = 'Preview Letter 👁';
  }
  if (!_clResizeBound) {
    _clResizeBound = true;
    window.addEventListener('resize', () => {
      const tb = document.getElementById('cl-toggle-btn');
      if (tb) tb.style.display = window.innerWidth <= 1000 ? '' : 'none';
    }, { passive: true });
  }

  if (clAutoSaveTimer) clearInterval(clAutoSaveTimer);
  clAutoSaveTimer = setInterval(saveCoverLetterData, 8000);
}

function setDefaultDate() {
  const el = document.getElementById('cl-date');
  if (el && !el.value) {
    el.value = todayCLDate();
  }
}

function updateImportBadge() {
  const cvData = loadData('cvData');
  const el     = document.getElementById('cl-cv-name');
  if (cvData?.fullname) {
    el.textContent = cvData.fullname;
    el.style.color = 'var(--gold)';
  } else {
    el.textContent = 'No CV found — build one first';
  }
}

function importFromCV() {
  const cv = loadData('cvData');
  if (!cv) { toast('No CV found. Build your CV first.', 'error'); return; }

  const set = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
  set('cl-fullname', cv.fullname);
  set('cl-title',    cv.title);
  set('cl-email',    cv.email);
  set('cl-phone',    cv.phone);
  set('cl-location', cv.location);

  renderCoverLetter();
  toast('CV details imported! ✦ Fill in the job details to personalise.', 'gold');
}

function selectTone(card) {
  document.querySelectorAll('.tone-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  renderCoverLetter();
}

function getSelectedTone() {
  return document.querySelector('.tone-card.selected')?.dataset?.tone || 'professional';
}

function collectCLData() {
  const cv = loadData('cvData') || {};
  return {
    fullname: document.getElementById('cl-fullname')?.value || '',
    myTitle:  document.getElementById('cl-title')?.value    || '',
    email:    document.getElementById('cl-email')?.value    || '',
    phone:    document.getElementById('cl-phone')?.value    || '',
    location: document.getElementById('cl-location')?.value || '',
    jobTitle:    document.getElementById('cl-job-title')?.value      || '',
    company:     document.getElementById('cl-company')?.value        || '',
    hiringMgr:   document.getElementById('cl-hiring-manager')?.value || '',
    companyAddr: document.getElementById('cl-company-address')?.value|| '',
    jobSource:   document.getElementById('cl-job-source')?.value     || '',
    tone:         getSelectedTone(),
    paraOpening:  document.getElementById('cl-para-opening')?.value     || '',
    paraSkills:   document.getElementById('cl-para-skills')?.value      || '',
    paraAchieve:  document.getElementById('cl-para-achievement')?.value || '',
    paraCompany:  document.getElementById('cl-para-company')?.value     || '',
    paraClosing:  document.getElementById('cl-para-closing')?.value     || '',
    closingPhrase:document.getElementById('cl-closing-phrase')?.value   || 'Yours sincerely,',
    date:         document.getElementById('cl-date')?.value             || '',
    skills:       cv.skills       || [],
    experience:   cv.experience   || [],
    achievements: cv.achievements || [],
    summary:      cv.summary      || '',
    theme:        clTheme,
  };
}

function renderCoverLetter() {
  const d = collectCLData();
  const paper = document.getElementById('cl-paper');
  if (!paper) return;

  const contacts = [
    d.email    && `<span>✉ ${h(d.email)}</span>`,
    d.phone    && `<span>📱 ${h(d.phone)}</span>`,
    d.location && `<span>📍 ${h(d.location)}</span>`,
  ].filter(Boolean).join('');

  const subject = d.jobTitle && d.company
    ? `Re: Application for ${h(d.jobTitle)} — ${h(d.company)}`
    : (d.jobTitle ? `Re: Application for ${h(d.jobTitle)}` : 'Cover Letter');

  const salutation = d.hiringMgr
    ? `Dear ${h(d.hiringMgr)},`
    : 'Dear Hiring Manager,';

  const paras = [
    d.paraOpening  || CL_PLACEHOLDERS.opening,
    d.paraSkills   || CL_PLACEHOLDERS.skills,
    d.paraAchieve  || CL_PLACEHOLDERS.achievement,
    d.paraCompany  || CL_PLACEHOLDERS.company,
    d.paraClosing  || CL_PLACEHOLDERS.closing,
  ];

  const parasHTML = paras
    .filter(p => p.trim())
    .map(p => `<div class="cl-letter-para">${h(p)}</div>`)
    .join('');

  paper.className = `cl-paper ${clTheme}`;
  paper.innerHTML = `
    <div class="cl-letter-header">
      <div class="cl-letter-name">${h(d.fullname || 'Your Name')}</div>
      <div class="cl-letter-jobtitle">${h(d.myTitle || 'Professional Title')}</div>
      ${contacts ? `<div class="cl-letter-contacts">${contacts}</div>` : ''}
    </div>
    <div class="cl-letter-body">
      <div class="cl-letter-date">${h(d.date || new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}))}</div>
      ${(d.hiringMgr || d.company || d.companyAddr) ? `
      <div class="cl-letter-recipient">
        ${d.hiringMgr   ? `<div class="cl-letter-recipient-name">${h(d.hiringMgr)}</div>` : ''}
        ${d.company     ? `<div class="cl-letter-recipient-sub">${h(d.company)}</div>` : ''}
        ${d.companyAddr ? `<div class="cl-letter-recipient-sub">${h(d.companyAddr)}</div>` : ''}
      </div>` : ''}
      <div class="cl-letter-subject">${subject}</div>
      <div class="cl-letter-salutation">${salutation}</div>
      <div class="cl-letter-paragraphs">${parasHTML}</div>
      <div class="cl-letter-closing">
        <div class="cl-letter-closing-line">${h(d.closingPhrase || 'Yours sincerely,')}</div>
        <div class="cl-letter-sig">${h(d.fullname || 'Your Name')}</div>
        <div class="cl-letter-sig-sub">${h(d.myTitle || '')}</div>
      </div>
    </div>
  `;
}

async function aiWriteParagraph(type) {
  const idMap = {
    opening: 'cl-para-opening',
    skills: 'cl-para-skills',
    achievement: 'cl-para-achievement',
    company: 'cl-para-company',
    closing: 'cl-para-closing',
  };

  const btnId    = `ai-btn-${type}`;
  const btn      = document.getElementById(btnId);
  const textarea = document.getElementById(idMap[type]);
  if (!btn || !textarea) return;

  if (btn.classList.contains('loading')) return; // ignore double-clicks while writing

  btn.classList.add('loading');
  btn.textContent = '⏳';
  textarea.value = '';
  textarea.placeholder = 'Writing…';
  textarea.style.background = 'rgba(200,155,60,0.04)';

  try {
    await new Promise(r => setTimeout(r, 700 + Math.random() * 400));

    const data = collectCLData();
    const generated = generateParagraph(type, data);

    textarea.value = '';
    textarea.style.background = '';
    textarea.placeholder = '';
    btn.classList.remove('loading');
    btn.innerHTML = '✦ AI Write';

    await typewriterFill(textarea, generated);
    renderCoverLetter();
    saveCoverLetterData();
    toast(`${type.charAt(0).toUpperCase() + type.slice(1)} paragraph written ✦`, 'gold', 2000);
  } catch (err) {
    console.error('[aiWriteParagraph]', err);
    toast('Could not write that paragraph. Please try again.', 'error');
  } finally {
    textarea.style.background = '';
    textarea.placeholder = CL_PLACEHOLDERS[type] || '';
    btn.classList.remove('loading');
    btn.innerHTML = '✦ AI Write';
  }
}

async function aiWriteAll() {
  trackAIWriteAll();
  const btn = document.getElementById('ai-write-all-btn');
  if (!btn || btn.disabled) return; // ignore double-clicks while writing
  btn.disabled = true;
  btn.textContent = '⏳ Writing…';

  const data = collectCLData();
  const types = ['opening','skills','achievement','company','closing'];
  const idMap = {
    opening:'cl-para-opening', skills:'cl-para-skills',
    achievement:'cl-para-achievement', company:'cl-para-company', closing:'cl-para-closing',
  };

  try {
    for (const type of types) {
      const ta = document.getElementById(idMap[type]);
      if (!ta) continue;
      await new Promise(r => setTimeout(r, 200));
      const text = generateParagraph(type, data);
      await typewriterFill(ta, text, 8);
      renderCoverLetter();
    }
    saveCoverLetterData();
    toast('Cover letter written! Review and personalise each paragraph. ✦', 'gold', 4000);
  } catch (err) {
    console.error('[aiWriteAll]', err);
    toast('Could not write the letter. Please try again.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '✦ AI Write Entire Letter';
  }
}

async function typewriterFill(textarea, text, speed = 12) {
  textarea.value = '';
  const chars = text.split('');
  for (let i = 0; i < chars.length; i++) {
    textarea.value += chars[i];
    if (i % 3 === 0) {
      textarea.scrollTop = textarea.scrollHeight;
      await new Promise(r => setTimeout(r, speed));
    }
  }
  textarea.value = text;
}

function setCLTheme(theme, btn) {
  clTheme = theme;
  document.querySelectorAll('.cl-tbtn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCoverLetter();
}

function toggleCLView() {
  clMobileShowPreview = !clMobileShowPreview;
  const layout    = document.getElementById('cl-layout');
  const toggleBtn = document.getElementById('cl-toggle-btn');
  layout.classList.toggle('show-preview', clMobileShowPreview);
  if (toggleBtn) {
    toggleBtn.textContent = clMobileShowPreview ? '✏ Edit Letter' : '👁 Preview Letter';
    toggleBtn.className   = clMobileShowPreview
      ? 'btn btn-outline btn-sm'
      : 'btn btn-ghost btn-sm';
  }
}

function saveCoverLetterData() {
  const dot   = document.getElementById('cl-autosave-dot');
  const label = document.getElementById('cl-autosave-label');
  const raw   = collectCLData();
  const data  = {
    fullname:     sanitizeText(raw.fullname,     100),
    myTitle:      sanitizeText(raw.myTitle,      100),
    email:        sanitizeEmail(raw.email)     || '',
    phone:        sanitizeText(raw.phone,         30),
    location:     sanitizeText(raw.location,     100),
    jobTitle:     sanitizeText(raw.jobTitle,     120),
    company:      sanitizeText(raw.company,      100),
    hiringMgr:    sanitizeText(raw.hiringMgr,    100),
    companyAddr:  sanitizeText(raw.companyAddr,  200),
    jobSource:    sanitizeText(raw.jobSource,    100),
    tone:         sanitizeText(raw.tone,          30),
    closingPhrase:sanitizeText(raw.closingPhrase, 60),
    // The auto-filled date must not be frozen into the draft, or every
    // letter would keep showing the day it was first opened.
    date:         raw.date === todayCLDate() ? '' : sanitizeText(raw.date, 40),
    theme:        CL_THEMES.includes(raw.theme) ? raw.theme : 'clt-classic',
    paraOpening:  sanitizeText(raw.paraOpening, 2000),
    paraSkills:   sanitizeText(raw.paraSkills,  2000),
    paraAchieve:  sanitizeText(raw.paraAchieve, 2000),
    paraCompany:  sanitizeText(raw.paraCompany, 2000),
    paraClosing:  sanitizeText(raw.paraClosing, 2000),
  };
  try { localStorage.setItem(CL_STORAGE_KEY, JSON.stringify(data)); } catch(e) {}
  if (dot) { dot.classList.add('saved'); }
  if (label) label.textContent = 'Draft saved ✓';
  setTimeout(() => {
    if (dot) dot.classList.remove('saved');
    if (label) label.textContent = 'Auto saving…';
  }, 2500);
}

function loadCoverLetterData() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(CL_STORAGE_KEY)); } catch(e) {}
  if (!saved) return;

  const set = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
  set('cl-fullname',          saved.fullname);
  set('cl-title',             saved.myTitle);
  set('cl-email',             saved.email);
  set('cl-phone',             saved.phone);
  set('cl-location',          saved.location);
  set('cl-job-title',         saved.jobTitle);
  set('cl-company',           saved.company);
  set('cl-hiring-manager',    saved.hiringMgr);
  set('cl-company-address',   saved.companyAddr);
  set('cl-job-source',        saved.jobSource);
  set('cl-para-opening',      saved.paraOpening);
  set('cl-para-skills',       saved.paraSkills);
  set('cl-para-achievement',  saved.paraAchieve);
  set('cl-para-company',      saved.paraCompany);
  set('cl-para-closing',      saved.paraClosing);
  set('cl-closing-phrase',    saved.closingPhrase);
  set('cl-date',              saved.date);

  if (saved.tone) {
    document.querySelectorAll('.tone-card').forEach(c => {
      c.classList.toggle('selected', c.dataset.tone === saved.tone);
    });
  }
  if (saved.theme && CL_THEMES.includes(saved.theme)) {
    clTheme = saved.theme;
    document.querySelectorAll('.cl-tbtn').forEach((b,i) => {
      b.classList.toggle('active', CL_THEMES[i] === saved.theme);
    });
  }
}

function printCoverLetter() {
  window.print();
}

/* ============================================================
   SUPABASE AUTH
   ============================================================ */
/* Guard against the Supabase CDN failing to load (network issue,
   ad-blocker, offline, etc). Previously, if window.supabase was
   undefined here, this top-level statement threw and silently
   aborted the rest of script.js — meaning `currentUser` and every
   function declared after this point never finished initializing,
   which broke unrelated features like the "Generate My CV" button. */
let supabaseClient;
try {
  if (!window.supabase) throw new Error('Supabase SDK failed to load from CDN');
  supabaseClient = window.supabase.createClient(
    APP_CONFIG.SUPABASE_URL,
    APP_CONFIG.SUPABASE_ANON_KEY
  );
} catch (err) {
  console.error('Supabase init failed — auth/cloud features are unavailable this session:', err);
  const offlineError = () => Promise.resolve({ data: null, error: { message: 'Service unavailable — check your connection and reload.' } });
  // Chainable stub for `.from('table').select().eq().upsert()` etc:
  // every property access returns a function that returns the same
  // chainable object, and the object itself resolves like a failed
  // query if awaited or .then()'d.
  const makeChain = () => new Proxy(function () {}, {
    get(target, prop) {
      if (prop === 'then') return (resolve) => resolve(offlineError());
      if (prop === 'catch' || prop === 'finally') return () => makeChain();
      return () => makeChain();
    },
    apply() { return makeChain(); },
  });
  supabaseClient = {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
      getSession: () => Promise.resolve({ data: { session: null }, error: null }),
      getUser: () => Promise.resolve({ data: { user: null }, error: null }),
      signInWithPassword: offlineError,
      signInWithOtp: offlineError,
      signUp: offlineError,
      signOut: () => Promise.resolve({ error: null }),
      resetPasswordForEmail: offlineError,
      updateUser: offlineError,
    },
    from: () => makeChain(),
    rpc: offlineError,
  };
}

let currentUser = null;
let pendingAuthAction = null;

function initAuth() {
  supabaseClient.auth.onAuthStateChange(function(event, session) {
    currentUser = session ? session.user : null;
    updateAuthUI();

    if (event === 'SIGNED_IN') {
      var isNewUser = false;
      try {
        var createdAt = new Date(currentUser.created_at).getTime();
        isNewUser = !isNaN(createdAt) && (Date.now() - createdAt) < 60000;
      } catch (e) {}
      if (isNewUser) trackNewUserSignup();
      trackUserLogin();
      setGA4UserProperties({ account_status: 'registered' });
      toast('Signed in as ' + (currentUser.email || 'user') + ' ✦', 'success', 4000);
      closeAuthModal();
      if (pendingAuthAction) {
        var action = pendingAuthAction;
        pendingAuthAction = null;
        setTimeout(action, 400);
      }
    }

    if (event === 'SIGNED_OUT') {
      toast('Signed out successfully', 'default');
    }
  });

  supabaseClient.auth.getSession().then(function(result) {
    var session = result.data.session;
    if (session) {
      currentUser = session.user;
      updateAuthUI();
    } else {
      updateAuthUI();
    }
  });
}

function updateAuthUI() {
  var pill         = document.getElementById('nav-user-pill');
  var loginBtn     = document.getElementById('nav-login-btn');
  var accountBtn   = document.getElementById('nav-account-btn');
  var avatar       = document.getElementById('nav-user-avatar');
  var emailEl      = document.getElementById('nav-user-email');
  var drawerRow    = document.getElementById('drawer-auth-row');
  var drawerEmail  = document.getElementById('drawer-auth-email');
  var drawerLogin  = document.getElementById('drawer-login-btn');
  var drawerDl     = document.getElementById('drawer-download-btn');
  var drawerAccount = document.getElementById('drawer-account-btn');

  if (currentUser) {
    if (pill)       { pill.style.display = 'flex'; }
    if (loginBtn)   { loginBtn.style.display = 'none'; }
    if (accountBtn) { accountBtn.style.display = ''; }
    if (emailEl)    { emailEl.textContent = currentUser.email || 'Signed in'; }
    if (avatar)     { avatar.textContent  = (currentUser.email || 'U')[0].toUpperCase(); }
    if (drawerRow)   { drawerRow.style.display = 'flex'; }
    if (drawerEmail) { drawerEmail.textContent = currentUser.email || 'Signed in'; }
    if (drawerLogin) { drawerLogin.style.display = 'none'; }
    if (drawerDl)    { drawerDl.style.display = ''; }
    if (drawerAccount) { drawerAccount.style.display = ''; }
  } else {
    if (pill)       { pill.style.display = 'none'; }
    if (loginBtn)   { loginBtn.style.display = ''; }
    if (accountBtn) { accountBtn.style.display = 'none'; }
    if (drawerRow)   { drawerRow.style.display = 'none'; }
    if (drawerLogin) { drawerLogin.style.display = ''; }
    if (drawerDl)    { drawerDl.style.display = 'none'; }
    if (drawerAccount) { drawerAccount.style.display = 'none'; }
  }
}

function showAuthModal(afterLoginAction) {
  if (typeof afterLoginAction === 'function') {
    pendingAuthAction = afterLoginAction;
  }

  var overlay   = document.getElementById('auth-overlay');
  var stepEmail = document.getElementById('auth-step-email');
  var stepSent  = document.getElementById('auth-step-sent');
  var input     = document.getElementById('auth-email-input');
  var errEl     = document.getElementById('auth-error-msg');

  if (stepEmail) stepEmail.style.display = '';
  if (stepSent)  stepSent.style.display  = 'none';
  if (errEl)     { errEl.style.display = 'none'; errEl.textContent = ''; }
  if (input)     { input.value = ''; }

  if (overlay) overlay.style.display = 'flex';
  setTimeout(function() { if (input) input.focus(); }, 100);
}

function closeAuthModal() {
  var overlay = document.getElementById('auth-overlay');
  if (overlay) overlay.style.display = 'none';
}

function handleAuthOverlayClick(event) {
  if (event.target === document.getElementById('auth-overlay')) {
    closeAuthModal();
  }
}

async function sendMagicLink() {
  if (!rateLimiter.check('auth')) {
    const wait = rateLimiter.waitSeconds('auth');
    const errEl = document.getElementById('auth-error-msg');
    if (errEl) { errEl.textContent = 'Too many attempts — wait ' + wait + ' seconds before trying again.'; errEl.style.display = 'block'; }
    return;
  }
  var input   = document.getElementById('auth-email-input');
  var sendBtn = document.getElementById('auth-send-btn');
  var label   = document.getElementById('auth-send-label');
  var errEl   = document.getElementById('auth-error-msg');
  var email   = (input ? input.value : '').trim();

  if (!email || !email.includes('@') || !email.includes('.')) {
    if (errEl) { errEl.textContent = 'Please enter a valid email address.'; errEl.style.display = 'block'; }
    if (input) input.focus();
    return;
  }

  if (errEl) errEl.style.display = 'none';
  if (sendBtn) sendBtn.disabled = true;
  if (label)   label.textContent = '⏳ Sending…';

  try {
    var redirectTo = window.location.href.split('?')[0].split('#')[0];

    var result = await supabaseClient.auth.signInWithOtp({
      email: email,
      options: {
        emailRedirectTo: redirectTo,
        shouldCreateUser: true,
      }
    });

    if (result.error) throw new Error(result.error.message);

    _gtag('magic_link_requested', { event_category: 'auth' });

    var stepEmail = document.getElementById('auth-step-email');
    var stepSent  = document.getElementById('auth-step-sent');
    var sentEmail = document.getElementById('auth-sent-email');
    if (stepEmail) stepEmail.style.display = 'none';
    if (stepSent)  stepSent.style.display  = 'block';
    if (sentEmail) sentEmail.textContent   = email;

  } catch(err) {
    var msg = err.message || 'Something went wrong. Please try again.';
    if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
    if (sendBtn) sendBtn.disabled = false;
    if (label)   label.textContent = '✉ Send Magic Link';
  }
}

async function authSignOut() {
  await supabaseClient.auth.signOut();
  currentUser = null;
  updateAuthUI();
}

function requireAuth(action) {
  if (currentUser) {
    action();
  } else {
    showAuthModal(action);
  }
}

/* ============================================================
   COOKIE CONSENT
   ============================================================ */
const COOKIE_CONSENT_KEY = 'folio_cookie_consent';

function initCookieBanner() {
  const accepted = localStorage.getItem(COOKIE_CONSENT_KEY);
  if (!accepted) {
    setTimeout(() => {
      const banner = document.getElementById('cookie-banner');
      if (banner) banner.style.display = 'flex';
      document.body.classList.add('cookie-visible');
    }, 1200);
  }
}

function acceptCookies() {
  localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted-' + Date.now());
  if (typeof gtag === 'function') {
    gtag('consent', 'update', { analytics_storage: 'granted' });
  }
  ghjHideCookieBanner();
}
/* Refusing is remembered too: analytics stays off (see the consent script in index.html). */
function declineCookies() {
  localStorage.setItem(COOKIE_CONSENT_KEY, 'declined-' + Date.now());
  ghjHideCookieBanner();
}
function ghjHideCookieBanner() {
  document.body.classList.remove('cookie-visible');
  const banner = document.getElementById('cookie-banner');
  if (banner) {
    banner.style.transition = 'transform 0.4s ease, opacity 0.4s ease';
    banner.style.transform  = 'translateY(100%)';
    banner.style.opacity    = '0';
    setTimeout(() => { banner.style.display = 'none'; }, 400);
  }
}

/* ============================================================
   WHATSAPP CHANNEL OVERLAY
   ============================================================ */
const WAC_SESSION_KEY = 'gamhubjobs_wac_shown';
const WAC_CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb7G5Zp8vd1XBVtBlt13';
let _wacTimer = null;

function initWACOverlay() {
  // Shown once per device, and never on top of someone who is filling in a form.
  if (localStorage.getItem(WAC_SESSION_KEY) || sessionStorage.getItem(WAC_SESSION_KEY)) return;
  _wacTimer = setTimeout(function() {
    if (!['landing', 'job-search', 'companies', 'career-guide'].includes(currentView)) { initWACOverlay(); return; }
    var overlay = document.getElementById('wa-channel-overlay');
    if (!overlay) return;
    overlay.style.display = 'flex';
    requestAnimationFrame(function() {
      requestAnimationFrame(function() { overlay.classList.add('visible'); });
    });
  }, 60000);
}

function wacJoin() {
  trackWhatsAppChannelJoin(); // ← ADD THIS LINE
  wacDismiss();
  window.open(WAC_CHANNEL_URL, '_blank', 'noopener,noreferrer');
}

function wacDismiss() {
  var _wacOpen = document.getElementById('wa-channel-overlay');
  if (!_wacOpen || !_wacOpen.classList.contains('visible')) return;
  localStorage.setItem(WAC_SESSION_KEY, '1');
  if (_wacTimer) { clearTimeout(_wacTimer); _wacTimer = null; }
  var overlay = document.getElementById('wa-channel-overlay');
  if (!overlay) return;
  overlay.classList.remove('visible');
  setTimeout(function() { overlay.style.display = 'none'; }, 600);
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') wacDismiss();
});

/* ============================================================
   Q&A TEXT GENERATOR — zero API cost, template-based
   ============================================================ */
let _qaDescTarget    = null;
let _qaAchTarget     = null;

const QA_TONES = {
  confident: ['accomplished', 'results-driven', 'confident'],
  warm:      ['collaborative', 'people-focused', 'approachable'],
  precise:   ['detail-oriented', 'methodical', 'analytical'],
  dynamic:   ['dynamic', 'high-impact', 'proactive'],
  seasoned:  ['experienced', 'trusted', 'dependable'],
};

function qaAddBlock(listId, placeholder) {
  const list = document.getElementById(listId);
  if (!list) return;
  const div = document.createElement('div');
  div.className = 'dynamic-item skill-entry';
  div.innerHTML = `
    <div class="skill-row">
      <input type="text" class="form-control skill-name-input"
        placeholder="${h(placeholder)}">
      <button class="btn-remove"
        onclick="this.closest('.skill-entry').remove()">✕</button>
    </div>
  `;
  list.appendChild(div);
}

function qaGetBlocks(listId) {
  return Array.from(
    document.querySelectorAll(`#${listId} .skill-name-input`)
  ).map(i => i.value.trim()).filter(Boolean);
}

function qaVal(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function qaGoTo(step) {
  [1, 2, 3, 4].forEach(n => {
    const el = document.getElementById('qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });

  const progressWrap = document.getElementById('qa-progress-wrap');
  if (progressWrap) {
    progressWrap.style.display = (step === 3 || step === 4) ? 'none' : '';
  }

  ['qa-d1', 'qa-d2', 'qa-d3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.background = (i + 1) <= step
      ? 'var(--gold)'
      : 'rgba(255,255,255,0.1)';
  });

  const labels = [
    'Step 1 of 3 — About you',
    'Step 2 of 3 — Your strengths',
    'Step 3 of 3 — Your recent role',
    'Your achievement',
  ];
  const labelEl = document.getElementById('qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';
}

function openSummaryHelper() {
  document.getElementById('qa-skills-list').innerHTML = '';
  qaAddBlock('qa-skills-list', 'e.g. Project Management');

  document.getElementById('qa-orgs-list').innerHTML = '';
  qaAddBlock('qa-orgs-list', 'e.g. International NGOs');

  qaGoTo(1);
  document.getElementById('qa-overlay').style.display = 'flex';
}

function openDescHelper(btn) {
  _qaDescTarget = btn.closest('.exp-entry').querySelector('.exp-desc');

  document.getElementById('qa-resp-list').innerHTML = '';
  qaAddBlock('qa-resp-list', 'e.g. Managing the company social media accounts');

  qaGoTo(3);
  document.getElementById('qa-overlay').style.display = 'flex';
}

function openAchHelper(btn) {
  _qaAchTarget = btn.closest('.ach-entry').querySelector('.ach-desc');

  document.getElementById('qa-ach-actions-list').innerHTML = '';
  qaAddBlock('qa-ach-actions-list', 'e.g. Designed and executed the content strategy');

  qaGoTo(4);
  document.getElementById('qa-overlay').style.display = 'flex';
}

function closeQAModal() {
  document.getElementById('qa-overlay').style.display = 'none';
}

async function qaTypewriter(textarea, text) {
  textarea.value = '';
  for (let i = 0; i < text.length; i++) {
    textarea.value += text[i];
    if (i % 4 === 0) await new Promise(r => setTimeout(r, 14));
  }
  textarea.value = text;
}

function qaBuildSummary() {
  const title    = qaVal('qa-title')    || 'professional';
  const years    = qaVal('qa-years')    || 'several years';
  const industry = qaVal('qa-industry') || 'my field';
  const skills   = qaGetBlocks('qa-skills-list');
  const orgs     = qaGetBlocks('qa-orgs-list');
  const strength = qaVal('qa-strength') || 'commitment to excellence';
  const tone     = qaVal('qa-tone');
  const achieve  = qaVal('qa-achieve');
  const adj      = QA_TONES[tone] || QA_TONES.confident;

  const skillStr = skills.length >= 2
    ? skills.slice(0, 2).join(' and ')
    : (skills[0] || 'strong interpersonal skills');

  const orgStr = orgs.length >= 2
    ? orgs.slice(0, 2).join(' and ')
    : (orgs[0] || 'a range of organisations');

  const achieveSentence = achieve
    ? ` Most recently, ${achieve.toLowerCase().replace(/\.$/, '')}.`
    : '';

  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  const an = s => (/^[aeiou]/i.test(s) ? 'An ' : 'A ') + s;
  const openers = [
    `${an(adj[0])} ${title} with ${years} of experience in the ${industry} sector.`,
    `${an(adj[1])} ${title} bringing ${years} of hands-on experience across ${industry}.`,
    `${cap(years)} ${industry} professional with a strong background as a ${title}.`,
  ];
  const opener = openers[Math.floor(Math.random() * openers.length)];

  return `${opener} Specialising in ${skillStr}, with a proven track record of delivering results at ${orgStr}.${achieveSentence} Recognised for ${strength.toLowerCase().replace(/\.$/, '')} and a commitment to continuous professional growth.`;
}

function qaBuildDesc() {
  const roleTitle = qaVal('qa-roletitle') || 'this position';
  const respItems = qaGetBlocks('qa-resp-list');
  const impact    = qaVal('qa-impact').toLowerCase().replace(/\.$/, '')
                    || 'contributing to measurable improvements';

  const resp = respItems.length
    ? respItems.join(', ').toLowerCase().replace(/\.$/, '')
    : 'supporting key operational functions';

  return `As ${roleTitle}, I was responsible for ${resp}. I worked closely with cross-functional teams to ensure timely and high-quality delivery of all assigned tasks, maintaining clear communication with stakeholders throughout. A key achievement in this role was to ${impact}, demonstrating my ability to take initiative and deliver results under pressure.`;
}

function qaBuildAchievement() {
  const title   = qaVal('qa-ach-title')  || 'this project';
  const goal    = qaVal('qa-ach-goal').toLowerCase().replace(/\.$/, '')
                  || 'address a key challenge';
  const actions = qaGetBlocks('qa-ach-actions-list');
  const result  = qaVal('qa-ach-result').toLowerCase().replace(/\.$/, '')
                  || 'delivering a measurable improvement';
  const proof   = qaVal('qa-ach-proof').toLowerCase().replace(/\.$/, '')
                  || 'the ability to deliver under pressure';

  const actionStr = actions.length
    ? actions.join(', ').toLowerCase().replace(/\.$/, '')
    : 'leading the initiative from planning through to delivery';

  return `${title} was initiated to ${goal}. In this project, I was responsible for ${actionStr}, coordinating with key stakeholders to ensure alignment at every stage. As a direct result of this work, I was able to ${result}, creating tangible value for the organisation. This achievement reflects my ${proof}.`;
}

async function qaGenerate() {
  const text = qaBuildSummary();
  closeQAModal();
  const ta = document.getElementById('b-summary');
  if (!ta) return;
  await qaTypewriter(ta, text);
  autoSave();
  toast('Summary generated ✦ Edit it to make it your own.', 'gold', 4000);
}

async function qaGenDesc() {
  const text = qaBuildDesc();
  closeQAModal();
  if (!_qaDescTarget) return;
  await qaTypewriter(_qaDescTarget, text);
  autoSave();
  toast('Description generated ✦ Personalise the details.', 'gold', 4000);
}

async function qaGenAchievement() {
  const text = qaBuildAchievement();
  closeQAModal();
  if (!_qaAchTarget) return;
  await qaTypewriter(_qaAchTarget, text);
  autoSave();
  toast('Achievement description generated ✦ Personalise the details.', 'gold', 4000);
}

/* ============================================================
   GOOGLE ANALYTICS TRACKING — EXTENDED
   All monetary values are in GMD (Gambian Dalasi).
   GA4 'value' parameter expects a number, currency a string.
   ============================================================ */

/* ── Helper: safely call gtag ── */
function _gtag(eventName, params) {
  if (typeof gtag === 'function') {
    gtag('event', eventName, params || {});
  }
}

/* ── Job viewed (detail page or modal opened) ── */
function trackJobView(jobTitle) {
  _gtag('job_view', {
    job_title:  jobTitle,
    event_category: 'engagement',
  });
}

/* ── Apply Now button clicked ── */
function trackApply(jobTitle) {
  trackUserTypeSignal('job_seeker');
  _gtag('apply_click', {
    job_title:  jobTitle,
    event_category: 'conversion',
  });
}

/* ── CV PDF downloaded (free) ── */
function trackCVDownload() {
  _gtag('cv_download', {
    download_type: 'cv',
    event_category: 'downloads',
    is_paid: false,
  });
}

/* ── Cover Letter PDF downloaded (free) ── */
function trackCoverLetterDownload() {
  _gtag('cover_letter_download', {
    download_type: 'cover_letter',
    event_category: 'downloads',
    is_paid: false,
  });
}

/* ── Bundle downloaded (free) ── */
function trackBundleDownload() {
  _gtag('bundle_download', {
    download_type: 'bundle',
    event_category: 'downloads',
    is_paid: false,
  });
}

/* ── Free job listing submitted ── */
function trackFreeJobPost(companyName, jobTitle) {
  trackUserTypeSignal('employer');
  _gtag('job_posted', {
    plan:           'free',
    company:        companyName,
    job_title:      jobTitle,
    value:          0,
    currency:       'GMD',
    event_category: 'employer',
  });
}

/* ── New user sign-up — fires ONLY for a genuinely new account,
   confirmed via created_at at SIGNED_IN (see initAuth). Requesting
   a magic link alone can't distinguish new signups from returning
   logins, since the same request path (shouldCreateUser:true)
   handles both. ── */
function trackNewUserSignup(method) {
  _gtag('sign_up', {
    method:         method || 'email',
    event_category: 'auth',
  });
}

/* ── User signed in ── */
function trackUserLogin(method) {
  _gtag('login', {
    method:         method || 'email',
    event_category: 'auth',
  });
}

/* ── CV builder started (entered wizard) ── */
function trackCVBuilderStarted(profession) {
  trackUserTypeSignal('job_seeker');
  _gtag('cv_builder_started', {
    profession:     profession || 'unknown',
    event_category: 'engagement',
  });
}

/* ── CV generated (hit Generate My CV) ── */
function trackCVGenerated(profession) {
  _gtag('cv_generated', {
    profession:     profession || 'unknown',
    event_category: 'engagement',
  });
}

/* ── Cover letter generation started ── */
function trackCoverLetterStarted() {
  _gtag('cover_letter_started', {
    event_category: 'engagement',
  });
}

/* ── AI Write All clicked ── */
function trackAIWriteAll() {
  _gtag('ai_write_all', {
    event_category: 'feature_usage',
  });
}

/* ── Talent profile posted (free) ── */
function trackTalentProfilePosted(category, plan) {
  _gtag('talent_profile_posted', {
    plan:           plan || 'free',
    category:       category || 'unknown',
    event_category: 'talent_board',
  });
}

/* ── WhatsApp channel join clicked ── */
function trackWhatsAppChannelJoin() {
  _gtag('whatsapp_channel_join', {
    event_category: 'growth',
  });
}

/* ── Share unlock completed (5 shares done) ── */
function trackShareUnlockCompleted(type) {
  _gtag('share_unlock_completed', {
    unlock_type:    type,
    event_category: 'growth',
  });
}

/* ── Share-unlock funnel: modal opened / each individual share ──
   Previously only the finish line (above) was visible in GA4 —
   these two fill in the funnel so drop-off between shares 1-5 can
   actually be measured. ── */
function trackShareUnlockStarted(type) {
  _gtag('share_unlock_started', {
    unlock_type:    type,
    event_category: 'growth',
  });
}
function trackShareProgress(type, shareNumber) {
  _gtag('share_progress', {
    unlock_type:    type,
    share_number:   shareNumber,
    event_category: 'growth',
  });
}

/* ── Job Search / Smart Search / Talent Board search usage ── */
function trackJobSearchUsed(keyword, category, jobType, resultCount) {
  _gtag('job_search_used', {
    keyword:        keyword || '',
    category:       category || '',
    job_type:       jobType || '',
    result_count:   resultCount,
    event_category: 'search',
  });
}
function trackSmartSearchUsed(hasSkills, hasLocation, resultCount) {
  _gtag('smart_search_used', {
    has_skills:     !!hasSkills,
    has_location:   !!hasLocation,
    result_count:   resultCount,
    event_category: 'search',
  });
}
function trackTalentSearchUsed(keyword, resultCount) {
  _gtag('talent_search_used', {
    keyword:        keyword || '',
    result_count:   resultCount,
    event_category: 'search',
  });
}

/* ── Bookmark add/remove ── */
function trackBookmarkToggled(jobId, action) {
  _gtag('bookmark_toggled', {
    job_id:         jobId,
    action:         action, // 'add' | 'remove'
    event_category: 'engagement',
  });
}

/* ── Share-your-CV-to-social button clicked ── */
function trackSocialShareClick(platform) {
  _gtag('social_share_click', {
    platform:       platform,
    content_type:   'cv',
    event_category: 'growth',
  });
}

/* ── Talent Board: employer clicked Contact on a candidate ── */
function trackTalentContactClick(category) {
  _gtag('talent_contact_click', {
    profile_category: category || 'unknown',
    event_category:   'talent_board',
  });
}

/* ── Employer Portal tab switch ── */
function trackEmployerTabSwitch(tab) {
  _gtag('employer_tab_switch', {
    tab:            tab,
    event_category: 'employer',
  });
}

/* ── GA4 user properties — set once auth state is known ── */
function setGA4UserProperties(props) {
  if (typeof gtag === 'function') {
    gtag('set', 'user_properties', props || {});
  }
}

/* ── Infer user_type from behavior: job_seeker | employer | both ── */
function trackUserTypeSignal(signal) {
  try {
    const key      = 'ghj_user_type';
    const existing = localStorage.getItem(key);
    const next     = (existing && existing !== signal) ? 'both' : signal;
    localStorage.setItem(key, next);
    setGA4UserProperties({ user_type: next });
  } catch (e) {}
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initCookieBanner();
  initWACOverlay();
  initWizard();
  setupScrollReveals();

  /* ── Deep link handler ─────────────────────────────────────────
     Handles URL formats:
       1. /job/<id>, /company/<id>, /talent/<id>  (canonical — see
          js/ghj-router.js; this is what Copy Link/Share now hand out)
       2. ?job=<id>, ?company=<id>, ?profile=<id> (legacy query-param
          links already shared/indexed before this update)
       3. /career-guidance                        (Career Guide results)
     All open the matching page immediately instead of the landing
     page — and, unlike before, the URL bar is left pointing at that
     exact canonical path rather than being stripped back to '/', so
     refreshing, copying the address bar, or sharing again all keep
     working from here on.
  ─────────────────────────────────────────────────────────────── */
  const _route = (typeof GHJRouter !== 'undefined') ? GHJRouter.parseCurrentRoute() : null;

  /* ── Career Guidance share link ─────────────────────────────────
     Shared via cgShareResults() as `<origin>/career-guidance`. Opens
     the Career Guide page directly instead of the homepage. ────── */
  const _isCareerGuideLink = window.location.pathname.replace(/\/$/, '') === '/career-guidance';

  /* ── Main-nav page loaded/refreshed directly ─────────────────────
     e.g. someone opens, bookmarks, or refreshes on /cover-letter or
     /job-search. '/' itself is excluded — that's already the default
     active view, so no showView() call (and its GA4 event/localStorage
     write) is needed just to stay put. _ghjRestoringRoute makes
     showView() replaceState instead of pushState, so this restore
     doesn't add an extra Back-button step. */
  const _navPath = ghjNormalizedPathname(window.location.pathname);
  const _navViewId = _navPath !== '/' ? GHJ_PATH_TO_VIEW[_navPath] : null;

  if (_route) {
    ghjOpenEntityFromRoute(_route, { isRestore: true });
  } else if (_isCareerGuideLink) {
    _ghjSuppressViewRoute = true;
    showView('career-guide');
    _ghjSuppressViewRoute = false;
    window.history.replaceState({}, '', window.location.pathname);
  } else if (_navViewId) {
    _ghjRestoringRoute = true;
    showView(_navViewId);
    _ghjRestoringRoute = false;
  } else if (_navPath === '/interview-prep') {
    /* The standalone Interview Prep page was retired: interview
       practice now starts from a specific job listing. Send old
       bookmarks/links to Job Search with a short explanation. */
    _ghjRestoringRoute = true;
    showView('job-search');
    _ghjRestoringRoute = false;
    setTimeout(() => toast('Interview practice now starts from a job: open any vacancy and select “Practice Interview”.', 'default', 7000), 600);
  } else if (!ghjIsKnownPath(window.location.pathname)) {
    /* Unrecognised path (typo, dead/removed link, bad share URL,
       etc) — show the 404 view instead of silently falling back
       to whatever the last visited page happened to be. */
    showView('not-found');
  } else {
    /* ── Restore the page the user was on before a refresh ──────
       Priority: a QA helper's own hash route first (it identifies
       an exact page), then the general last-saved view. Neither
       fires the initial landing tour trigger below — showView()
       already does that itself for whichever view it lands on. */
    const _hashRouteId = Object.keys(QA_HELPER_ROUTES).find(
      k => QA_HELPER_ROUTES[k] === location.hash
    );
    let _savedView = null;
    try { _savedView = localStorage.getItem(GHJ_LAST_VIEW_KEY); } catch {}

    if (_hashRouteId) {
      showView(_hashRouteId);
    } else if (_savedView && _savedView !== 'landing' && GHJ_RESTORABLE_VIEWS.includes(_savedView)) {
      showView(_savedView);
    } else if (typeof GHJTour !== 'undefined') {
      /* Staying on the default landing view — fire its tour hint
         the same way this always used to happen. */
      GHJTour.triggerView('landing');
    }
  }

  const savedTheme = loadData('theme');
  if (savedTheme) currentTheme = savedTheme;

  const wiz = loadData('wizard');
  if (wiz) {
    if (wiz.palette) {
      const p = PALETTES.find(x => x.id === wiz.palette);
      if (p) {
        document.documentElement.style.setProperty('--dw-primary', p.primary);
        document.documentElement.style.setProperty('--dw-accent', p.accent);
      }
    }
    if (wiz.font) {
      const f = FONTS.find(x => x.id === wiz.font);
      if (f) {
        document.documentElement.style.setProperty('--dw-font-display', f.display);
        document.documentElement.style.setProperty('--dw-font-body', f.body);
      }
    }
  }

  console.log('%c✦ GamHub Jobs — Gambia\'s Professional Job Platform', 'color:#C89B3C;font-size:14px;font-weight:bold');
});
