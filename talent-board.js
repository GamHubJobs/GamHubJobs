/* ============================================================
   GAMHUB JOBS — TALENT BOARD
   talent-board.js
   ============================================================ */

/* ============================================================
   SAMPLE PROFILES
   ============================================================ */
/* TB_SAMPLE_PROFILES now lives in talent-board-data.js (loaded before
   this file — see index.html / build.mjs). Edit that file to add,
   update, or remove profiles; nothing below needs to change. */

/* ============================================================
   STATE & CONSTANTS
   ============================================================ */
let TB_PROFILES        = [...TB_SAMPLE_PROFILES];
let _tbSelectedProfile = null;   // currently open profile page

const TB_STORAGE_KEY  = 'ghj_talent_profiles';
const TB_ADMIN_WA_NUM = '2206371941';
/* ============================================================
   AVATAR IMAGE HELPER
   Tries .jpg first, then .png, then .webp.
   Falls back to initials if none exist.
   ============================================================ */
function tbGetAvatarHTML(profile, size) {
  const sz       = size || 52;
  const initials = (profile.name || 'XX').split(' ')
    .slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('');

  /* Build a base path that works whether the site is at the root
     or served from a GitHub Pages subdirectory like /GamHubJobs/  */
  const basePath = (function() {
    const path = window.location.pathname;
    /* If index.html is at /GamHubJobs/index.html the base is /GamHubJobs/ */
    const dir = path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
    return dir + 'assets/avatars/' + (profile.id || 'unknown');
  })();

  /* Try jpg → png → webp in sequence using a data attribute chain.
     When one format 404s we move to the next; if all fail show initials. */
  const formats = [basePath + '.jpg', basePath + '.png', basePath + '.webp'];

  return `
    <div class="tb-avatar tb-avatar-wrap" style="width:${sz}px;height:${sz}px;"
         aria-label="${tbEsc(profile.name || 'Candidate')} profile photo">
      <img
        src="${formats[0]}"
        data-fallbacks="${formats[1]}|${formats[2]}"
        alt="${tbEsc(profile.name || '')}"
        class="tb-avatar-img"
        onerror="
          var fb = this.dataset.fallbacks ? this.dataset.fallbacks.split('|') : [];
          if (fb.length) {
            this.src = fb[0];
            this.dataset.fallbacks = fb.slice(1).join('|');
          } else {
            this.style.display='none';
            var wrap = this.closest('.tb-avatar-wrap');
            if (wrap) { var sp = wrap.querySelector('.tb-avatar-initials'); if(sp) sp.style.display='flex'; }
          }
        "
      >
      <span class="tb-avatar-initials" style="display:none;">${initials}</span>
    </div>
  `;
}
/* ============================================================
   TALENT DOCUMENT (PREVIEW / DOWNLOAD) HELPERS
   Default relationship (unchanged, needs zero setup):
     Talent ID → assets/documents/{id}.pdf

   A Talent that needs MORE THAN ONE document (e.g. CV + certificate)
   can opt in with an explicit `documents` array on its profile —
   never required for normal single-document Talents:
     documents: [
       { file: 'cv.pdf',          label: 'CV' },
       { file: 'certificate.pdf', label: 'Certificate' },
     ]
   Multi-document files live in a per-Talent subfolder so filenames
   never collide across Talents:
     assets/documents/{id}/cv.pdf
     assets/documents/{id}/certificate.pdf

   A single-file override (profile.document = 'custom-name.pdf',
   resolved flat under assets/documents/) is still supported too.
   ============================================================ */

/** Cache of in-flight/completed existence checks, keyed by resolved
 *  document URL, so re-opening the same profile doesn't re-fetch. */
const _tbDocExistsCache = new Map();

const TB_DOC_ICON_PREVIEW = `
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
    <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="8" cy="8" r="2.1" stroke="currentColor" stroke-width="1.4"/>
  </svg>`;

const TB_DOC_ICON_DOWNLOAD = `
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
    <path d="M8 1.5v8.5M8 10l-3-3M8 10l3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M2 12.5v1a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`;

const TB_DOC_ICON_CLOSE = `
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
    <path d="M2 2l12 12M14 2 2 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`;

/** Base assets/documents/ path — same subdirectory-safe logic as
 *  tbGetAvatarHTML(), so this works at / or under /GamHubJobs/. */
function tbGetDocumentBasePath() {
  const path = window.location.pathname;
  const dir  = path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
  return dir + 'assets/documents/';
}

/** Turns a filename into a readable fallback label when a `documents`
 *  entry doesn't specify one — "reference-letter.pdf" → "Reference Letter". */
function tbLabelFromFilename(file) {
  const name = String(file).replace(/\.[a-zA-Z0-9]+$/, '').replace(/[-_]+/g, ' ').trim();
  if (!name) return 'Document';
  return name.replace(/\b\w/g, c => c.toUpperCase());
}

/** Resolves the full list of candidate documents for a Talent —
 *  before existence checks are run. Always returns at least one
 *  entry (the default id-based path) unless the profile is invalid. */
function tbGetDocumentEntries(profile) {
  if (!profile || !profile.id) return [];
  const base = tbGetDocumentBasePath();

  /* Multiple documents — optional opt-in, only for Talents that need it. */
  if (Array.isArray(profile.documents) && profile.documents.length) {
    return profile.documents
      .filter(d => d && d.file)
      .map((d, i) => {
        const file = String(d.file).trim().replace(/^\/+/, '');
        return {
          key:   'doc' + i,
          label: (d.label && String(d.label).trim()) || tbLabelFromFilename(file),
          url:   base + profile.id + '/' + file,
        };
      });
  }

  /* Single explicit filename override — unchanged from before. */
  if (profile.document && String(profile.document).trim()) {
    const file = String(profile.document).trim().replace(/^\/+/, '');
    return [{ key: 'doc0', label: 'Document', url: base + file }];
  }

  /* Default — profile.id → assets/documents/{id}.pdf */
  return [{ key: 'doc0', label: 'Document', url: base + profile.id + '.pdf' }];
}

/** Back-compat convenience: resolves just the first candidate document's
 *  URL for a Talent (used when only a single path is needed). */
function tbGetDocumentPath(profile) {
  const entries = tbGetDocumentEntries(profile);
  return entries.length ? entries[0].url : null;
}

/** Checks whether a document actually exists at the resolved URL,
 *  so we never show Preview/Download buttons for a missing PDF or
 *  render a broken iframe. Result is cached per URL. */
function tbDocumentExists(url) {
  if (!url) return Promise.resolve(false);
  if (_tbDocExistsCache.has(url)) return _tbDocExistsCache.get(url);

  const check = (async () => {
    try {
      const headRes = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (headRes.status === 405) throw new Error('HEAD not supported');
      return headRes.ok;
    } catch (e) {
      /* Some static hosts reject HEAD — fall back to a 1-byte ranged
         GET so we still confirm existence without downloading the PDF. */
      try {
        const getRes = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers: { Range: 'bytes=0-0' },
        });
        return getRes.ok || getRes.status === 206;
      } catch (e2) {
        return false;
      }
    }
  })();

  _tbDocExistsCache.set(url, check);
  return check;
}

/** Suggested download filename based on the Talent's name, e.g.
 *  "Fatou Jallow" → "Fatou-Jallow.pdf" — plus the document's label
 *  when a Talent has more than one ("Fatou-Jallow-Certificate.pdf").
 *  Never touches the actual repository filename on disk. */
function tbGetDocumentDownloadName(profile, doc) {
  const base = (profile.name || profile.id || 'document')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9\-_.]/g, '');
  const suffix = (doc && doc.label && doc.label !== 'Document')
    ? '-' + doc.label.trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9\-_.]/g, '')
    : '';
  return (base || 'document') + suffix + '.pdf';
}

/** Populates (or hides) the Document section on the Talent profile
 *  page for the given profile. Always resets synchronously first so
 *  a previous Talent's document(s) can never briefly show through
 *  while the new ones are being checked (and never at all if the
 *  check loses a race against the user opening a different profile).
 *  Renders the original single-button layout when exactly one
 *  document is available, or a list of labelled rows when a Talent
 *  has more than one. */
function tbUpdateProfileDocumentSection(profile) {
  const sec       = document.getElementById('tp-profile-sec-document');
  const actionsEl = document.getElementById('tp-profile-doc-actions');
  if (!sec || !actionsEl) return;

  sec.style.display = 'none';
  actionsEl.innerHTML = '';
  actionsEl.classList.remove('tb-doc-list');

  const entries = tbGetDocumentEntries(profile);
  if (!entries.length) return;

  Promise.all(
    entries.map(e => tbDocumentExists(e.url).then(exists => Object.assign({}, e, { exists })))
  ).then(results => {
    /* Stale-profile guard — ignore this result if the user has since
       navigated to a different Talent profile. */
    if (_tbSelectedProfile !== profile) return;

    const available = results.filter(r => r.exists);
    if (!available.length) return;

    if (available.length === 1) {
      const doc = available[0];
      actionsEl.innerHTML = `
        <button type="button" class="jd-apply-btn jd-apply-btn-primary" data-doc-preview="${tbEsc(doc.key)}">
          ${TB_DOC_ICON_PREVIEW} Preview Document
        </button>
        <button type="button" class="jd-apply-btn jd-apply-btn-ghost" data-doc-download="${tbEsc(doc.key)}">
          ${TB_DOC_ICON_DOWNLOAD} Download Document
        </button>
      `;
      tbWireDocumentButtons(profile, [doc], actionsEl);
    } else {
      actionsEl.classList.add('tb-doc-list');
      actionsEl.innerHTML = available.map(doc => `
        <div class="tb-doc-item">
          <span class="tb-doc-item-label">${tbEsc(doc.label)}</span>
          <div class="tb-doc-item-actions">
            <button type="button" class="jd-apply-btn jd-apply-btn-primary tb-doc-btn-sm" data-doc-preview="${tbEsc(doc.key)}">
              ${TB_DOC_ICON_PREVIEW} Preview
            </button>
            <button type="button" class="jd-apply-btn jd-apply-btn-ghost tb-doc-btn-sm" data-doc-download="${tbEsc(doc.key)}">
              ${TB_DOC_ICON_DOWNLOAD} Download
            </button>
          </div>
        </div>
      `).join('');
      tbWireDocumentButtons(profile, available, actionsEl);
    }

    sec.style.display = '';
  });
}

/** Wires Preview/Download click handlers for each rendered document
 *  row, matching buttons to their document by data-doc-* key. */
function tbWireDocumentButtons(profile, docs, container) {
  docs.forEach(doc => {
    const previewBtn  = container.querySelector(`[data-doc-preview="${doc.key}"]`);
    const downloadBtn = container.querySelector(`[data-doc-download="${doc.key}"]`);
    if (previewBtn)  previewBtn.addEventListener('click', () => tbOpenDocumentModal(profile, doc));
    if (downloadBtn) downloadBtn.addEventListener('click', () => tbDownloadDocument(profile, doc));
  });
}

/** Triggers a same-origin download of the Talent's document without
 *  ever touching or copying the file on disk. */
function tbDownloadDocument(profile, doc) {
  const link = document.createElement('a');
  link.href     = doc.url;
  link.download = tbGetDocumentDownloadName(profile, doc);
  link.rel      = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/* ============================================================
   DOCUMENT PREVIEW MODAL
   Dedicated overlay (mirrors the showUnlockModal pattern used
   elsewhere) rather than navigating away from the Talent profile.
   ============================================================ */
let _tbDocModalLastFocused = null;

function tbOpenDocumentModal(profile, doc) {
  document.getElementById('tb-doc-modal-overlay')?.remove();
  _tbDocModalLastFocused = document.activeElement;

  const titleText = (doc.label && doc.label !== 'Document')
    ? `${profile.name || 'Candidate'} — ${doc.label}`
    : (profile.name || 'Document');

  const overlay = document.createElement('div');
  overlay.id = 'tb-doc-modal-overlay';
  overlay.innerHTML = `
    <div class="tb-doc-modal-backdrop" id="tb-doc-modal-backdrop"></div>
    <div class="tb-doc-modal" id="tb-doc-modal" role="dialog" aria-modal="true" aria-labelledby="tb-doc-modal-title">
      <div class="tb-doc-modal-header">
        <h3 class="tb-doc-modal-title" id="tb-doc-modal-title">${tbEsc(titleText)}</h3>
        <button type="button" class="tb-doc-modal-close" id="tb-doc-modal-close" aria-label="Close document preview">
          ${TB_DOC_ICON_CLOSE}
        </button>
      </div>
      <div class="tb-doc-modal-body">
        <iframe
          src="${doc.url}"
          class="tb-doc-modal-frame"
          title="${tbEsc(titleText)} preview"
        ></iframe>
      </div>
      <div class="tb-doc-modal-footer">
        <button type="button" class="jd-apply-btn jd-apply-btn-primary" id="tb-doc-modal-download">
          ${TB_DOC_ICON_DOWNLOAD} Download Document
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => overlay.classList.add('visible'));

  const closeBtn    = document.getElementById('tb-doc-modal-close');
  const backdrop    = document.getElementById('tb-doc-modal-backdrop');
  const downloadBtn = document.getElementById('tb-doc-modal-download');

  if (closeBtn)    closeBtn.addEventListener('click', tbCloseDocumentModal);
  if (backdrop)    backdrop.addEventListener('click', tbCloseDocumentModal);
  if (downloadBtn) downloadBtn.addEventListener('click', () => tbDownloadDocument(profile, doc));

  document.addEventListener('keydown', tbDocumentModalKeydown);
  if (closeBtn) closeBtn.focus();
}

function tbDocumentModalKeydown(e) {
  if (e.key === 'Escape') tbCloseDocumentModal();
}

function tbCloseDocumentModal() {
  document.removeEventListener('keydown', tbDocumentModalKeydown);
  const overlay = document.getElementById('tb-doc-modal-overlay');
  if (!overlay) return;
  overlay.classList.remove('visible');
  document.body.style.overflow = '';
  setTimeout(() => overlay.remove(), 300);
  if (_tbDocModalLastFocused && typeof _tbDocModalLastFocused.focus === 'function') {
    _tbDocModalLastFocused.focus();
  }
  _tbDocModalLastFocused = null;
}

/* ============================================================
   PLAN HELPERS
   ============================================================ */
function tbGetSelectedPlan() {
  const el = document.querySelector('#tb-plan-cards .plan-card.selected');
  return el ? (el.dataset.plan || 'free') : 'free';
}

function tbGetSelectedPlanMeta() {
  const el = document.querySelector('#tb-plan-cards .plan-card.selected');
  return {
    plan:  el ? (el.dataset.plan  || 'free')         : 'free',
    label: el ? (el.dataset.label || 'Free Profile') : 'Free Profile',
    price: el ? Number(el.dataset.price || 0)        : 0,
  };
}

/* Mirrors updateJobPlanSubmitUI() in script.js for the Talent Board form */
function tbUpdatePlanSubmitUI(el) {
  const plan  = el.dataset.plan  || 'free';
  const label = el.dataset.label || 'Free Profile';
  const price = Number(el.dataset.price || 0);
  const labelEl = document.getElementById('tp-submit-label');
  const noteEl  = document.getElementById('tp-submit-note');
  if (labelEl) labelEl.textContent = plan === 'free' ? '✦ Post My Profile Free' : `✦ Post My ${label}`;
  if (noteEl) {
    noteEl.textContent = plan === 'free'
      ? 'Free · Unlocked by sharing with 5 contacts on WhatsApp'
      : `Reviewed within 24 hours. GMD ${price.toLocaleString()} — our team will reach out to arrange payment.`;
  }
}

/* ============================================================
   SKILL BLOCKS — dynamic list identical to CV builder
   ============================================================ */
function tbAddSkill(name) {
  const list = document.getElementById('tpp-skills-list');
  if (!list) return;
  const div  = document.createElement('div');
  div.className = 'dynamic-item skill-entry';
  div.innerHTML = `
    <div class="skill-row">
      <input type="text" class="form-control skill-name-input"
        value="${tbEsc(name || '')}"
        placeholder="e.g. Microsoft Excel, Photoshop, Public Speaking">
      <button class="btn-remove"
        onclick="this.closest('.skill-entry').remove()">✕</button>
    </div>
  `;
  list.appendChild(div);
}

function tbInitSkillBlocks() {
  const list = document.getElementById('tpp-skills-list');
  if (!list) return;
  if (list.children.length === 0) {
    tbAddSkill();
    tbAddSkill();
  }
}

function tbCollectSkills() {
  return Array.from(
    document.querySelectorAll('#tpp-skills-list .skill-name-input')
  ).map(i => i.value.trim()).filter(Boolean).join(', ');
}

/* ============================================================
   BODY SCROLL LOCK HELPERS
   ============================================================ */
let _tbScrollLockCount = 0;
let _tbSavedScrollY    = 0;

function tbLockScroll() {
  if (_tbScrollLockCount === 0) {
    _tbSavedScrollY              = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top      = '-' + _tbSavedScrollY + 'px';
    document.body.style.width    = '100%';
    document.body.style.overflow = 'hidden';
  }
  _tbScrollLockCount++;
}

function tbUnlockScroll() {
  if (_tbScrollLockCount <= 0) return;
  _tbScrollLockCount--;
  if (_tbScrollLockCount === 0) {
    document.body.style.position = '';
    document.body.style.top      = '';
    document.body.style.width    = '';
    document.body.style.overflow = '';
    window.scrollTo(0, _tbSavedScrollY);
  }
}

function tbForceUnlockScroll() {
  _tbScrollLockCount           = 0;
  document.body.style.position = '';
  document.body.style.top      = '';
  document.body.style.width    = '';
  document.body.style.overflow = '';
}

/* ============================================================
   INIT
   ============================================================ */
function initTalentBoard() {
  tbForceUnlockScroll();
  tbLoadLocalProfiles();
  tbRenderProfiles(TB_PROFILES);
}

/* ============================================================
   LOAD LOCALLY SUBMITTED PROFILES
   ============================================================ */
function tbLoadLocalProfiles() {
  try {
    const local    = JSON.parse(localStorage.getItem(TB_STORAGE_KEY) || '[]');
    // Whitelist: only profiles explicitly marked approved === true are
    // shown publicly. Anything else (approved:false, or the field
    // missing/undefined entirely) stays pending and hidden — a newly
    // submitted profile must never appear just because this flag wasn't set.
    const approved = local.filter(p => p.approved === true);
    const featured = approved.filter(p => p.featured);
    const standard = approved.filter(p => !p.featured);
    TB_PROFILES    = [...featured, ...standard, ...TB_SAMPLE_PROFILES];
  } catch(e) {
    TB_PROFILES = [...TB_SAMPLE_PROFILES];
  }
}

function tbSaveLocalProfile(profile) {
  try {
    const existing = JSON.parse(localStorage.getItem(TB_STORAGE_KEY) || '[]');
    existing.unshift(profile);
    localStorage.setItem(TB_STORAGE_KEY, JSON.stringify(existing));
  } catch(e) {}
}

/* ============================================================
   FILTER
   ============================================================ */
let _tbSearchTrackTimer = null;
function tbFilterProfiles() {
  const kw    = (document.getElementById('tb-keyword')?.value || '').toLowerCase().trim();
  const cat   = document.getElementById('tb-cat')?.value   || '';
  const avail = document.getElementById('tb-avail')?.value || '';

  const filtered = TB_PROFILES.filter(p => {
    const inText = !kw ||
      (p.name   || '').toLowerCase().includes(kw) ||
      (p.title  || '').toLowerCase().includes(kw) ||
      (p.skills || '').toLowerCase().includes(kw) ||
      (p.summary|| '').toLowerCase().includes(kw);
    const inCat   = !cat   || p.category     === cat;
    const inAvail = !avail || p.availability === avail;
    return inText && inCat && inAvail;
  });

  tbRenderProfiles(filtered);

  clearTimeout(_tbSearchTrackTimer);
  if (kw || cat || avail) {
    _tbSearchTrackTimer = setTimeout(() => {
      if (typeof trackTalentSearchUsed === 'function') {
        trackTalentSearchUsed(kw, filtered.length);
      }
    }, 800);
  }
}

/* ============================================================
   RENDER PROFILE GRID — featured profiles always first
   ============================================================ */
function tbRenderProfiles(list) {
  const grid  = document.getElementById('tb-profile-grid');
  const empty = document.getElementById('tb-empty');
  const meta  = document.getElementById('tb-result-meta');
  if (!grid) return;

  grid.innerHTML = '';

  if (!list.length) {
    grid.style.display = 'none';
    if (empty) empty.style.display = '';
    if (meta)  meta.innerHTML = 'Showing <strong>0</strong> profiles';
    return;
  }

  const sorted = [
    ...list.filter(p => p.featured),
    ...list.filter(p => !p.featured),
  ];

  grid.style.display = '';
  if (empty) empty.style.display = 'none';
  if (meta)  meta.innerHTML =
    `Showing <strong>${sorted.length}</strong> of <strong>${TB_PROFILES.length}</strong> professionals`;

  sorted.forEach(profile => grid.appendChild(tbCreateCard(profile)));
}

/* ============================================================
   CREATE PROFILE CARD
   Entire card is clickable — matches job search card pattern.
   ============================================================ */
function tbCreateCard(profile) {
  const card = document.createElement('div');
  card.className = 'tb-card' + (profile.featured ? ' tb-card-featured' : '');

  /* Whole card is a button — matches openJobPage() pattern */
  card.style.cursor = 'pointer';
  card.addEventListener('click', () => tbOpenProfilePage(profile));

  const initials = (profile.name || 'XX').split(' ')
    .slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const availClass = {
    'Immediately':    'avail-now',
    '2 Weeks':        'avail-soon',
    '1 Month':        'avail-month',
    'Open to Offers': 'avail-open',
  }[profile.availability] || 'avail-open';

  const skills    = (profile.skills || '')
    .split(',').map(s => s.trim()).filter(Boolean).slice(0, 4);
  const extraCount = (profile.skills || '').split(',').filter(s => s.trim()).length - 4;
  const postedAgo = tbTimeAgo(profile.submitted_at);

  card.innerHTML = `
    ${profile.featured
      ? '<div class="tb-plan-badge-featured" style="margin-bottom:10px">⭐ Featured</div>'
      : ''}
    <div class="tb-card-head">
      ${tbGetAvatarHTML(profile, 52)}
      <div class="tb-card-info">
        <h3 class="tb-card-name">${tbEsc(profile.name)}</h3>
        <p class="tb-card-title">${tbEsc(profile.title)}</p>
      </div>
      <div class="tb-avail-badge ${availClass}">${tbEsc(profile.availability || 'Open')}</div>
    </div>
    <div class="tb-card-meta">
      ${profile.category   ? `<span class="tb-meta-item">🎯 ${tbEsc(profile.category)}</span>` : ''}
      ${profile.experience ? `<span class="tb-meta-item">⏱ ${tbEsc(profile.experience)}</span>` : ''}
      ${profile.location   ? `<span class="tb-meta-item">📍 ${tbEsc(profile.location)}</span>`  : ''}
      ${profile.job_type   ? `<span class="tb-meta-item">💼 ${tbEsc(profile.job_type)}</span>`  : ''}
    </div>
    <p class="tb-card-summary">${tbEsc(profile.summary || '')}</p>
    ${skills.length ? `
      <div class="tb-card-skills">
        ${skills.map(s => `<span class="tb-skill-tag">${tbEsc(s)}</span>`).join('')}
        ${extraCount > 0 ? `<span class="tb-skill-more">+${extraCount} more</span>` : ''}
      </div>` : ''}
    <div class="tb-card-footer">
      <span class="tb-posted-ago">${postedAgo}</span>
      <div class="tb-card-actions">
        <button class="tb-btn-view"
          onclick="event.stopPropagation();tbOpenProfilePage(TB_PROFILES.find(p=>p.id==='${tbEsc(profile.id)}'))">
          View Profile →
        </button>
        <button class="tb-btn-contact"
          onclick="event.stopPropagation();tbContactCandidate('${tbEsc(profile.id)}')">
          Contact →
        </button>
        <div class="js-share-wrap" onclick="event.stopPropagation()">
          <button class="js-btn-share tb-share-btn"
            id="tb-sharebtn-${tbEsc(profile.id)}"
            aria-haspopup="true"
            aria-expanded="false"
            aria-controls="tb-drop-${tbEsc(profile.id)}">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="13" cy="2.5" r="1.75" stroke="currentColor" stroke-width="1.4"/>
              <circle cx="13" cy="13.5" r="1.75" stroke="currentColor" stroke-width="1.4"/>
              <circle cx="3"  cy="8"   r="1.75" stroke="currentColor" stroke-width="1.4"/>
              <line x1="4.7" y1="7.1" x2="11.3" y2="3.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
              <line x1="4.7" y1="8.9" x2="11.3" y2="12.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
            Share
          </button>
          <div class="js-share-dropdown"
            id="tb-drop-${tbEsc(profile.id)}"
            role="menu"
            aria-labelledby="tb-sharebtn-${tbEsc(profile.id)}">
            <div class="js-share-dropdown-title">Share this profile</div>
            <button class="js-share-item priority" role="menuitem" data-action="whatsapp" data-id="${tbEsc(profile.id)}">
              <span class="js-share-item-icon">💬</span>
              <span class="js-share-item-label">WhatsApp</span>
            </button>
            <button class="js-share-item" role="menuitem" data-action="copy" data-id="${tbEsc(profile.id)}">
              <span class="js-share-item-icon">🔗</span>
              <span class="js-share-item-label">Copy Link</span>
            </button>
            <button class="js-share-item" role="menuitem" data-action="email" data-id="${tbEsc(profile.id)}">
              <span class="js-share-item-icon">✉️</span>
              <span class="js-share-item-label">Email a Friend</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  // ── Share dropdown logic (must come AFTER card.innerHTML is set) ──
  const tbShareBtn = card.querySelector(`#tb-sharebtn-${profile.id}`);
  const tbDrop     = card.querySelector(`#tb-drop-${profile.id}`);

  if (tbShareBtn && tbDrop) {
    tbShareBtn.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = tbDrop.classList.contains('open');
      // Close all other open share dropdowns first (also restores
      // them to their original spot in the DOM — see closeAllShareDropdowns
      // / openShareDropdown in script.js).
      closeAllShareDropdowns();
      if (!isOpen) {
        openShareDropdown(tbShareBtn, tbDrop);
      }
    });

    tbDrop.querySelectorAll('.js-share-item').forEach(item => {
      item.addEventListener('click', e => {
        e.stopPropagation();
        const action     = item.dataset.action;
        const profileUrl = tbGetProfileUrl(profile.id);
        const shareText  = profile.name + ' — ' + profile.title + ' | GamHub Jobs Talent Board';

        if (action === 'whatsapp') tbShareProfileWhatsApp(profile, profileUrl);
        if (action === 'copy')     tbCopyProfileLink(profileUrl, item);
        if (action === 'email')    tbShareProfileEmail(profile, profileUrl, shareText);

        if (action !== 'copy') closeShareDropdown(tbDrop);
      });
    });

    tbDrop.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeShareDropdown(tbDrop);
        tbShareBtn.focus();
      }
    });
  }

  return card;
}

/* ============================================================
   OPEN PROFILE PAGE — full page view, mirrors openJobPage()
   ============================================================ */
function tbOpenProfilePage(profile) {
  if (!profile) return;
  tbCloseDocumentModal();
  _tbSelectedProfile = profile;

  const initials = (profile.name || 'XX').split(' ')
    .slice(0, 2).map(w => w[0]).join('').toUpperCase();

  /* Avatar */
  const avatarEl = document.getElementById('tp-profile-avatar');
  if (avatarEl) {
    const newHTML = tbGetAvatarHTML(profile, 64).replace(
      /class="tb-avatar tb-avatar-wrap"/,
      'class="tb-avatar tb-avatar-wrap" id="tp-profile-avatar"'
    );
    avatarEl.outerHTML = newHTML;
  }

  /* Name & role */
  const nameEl = document.getElementById('tp-profile-name');
  const roleEl = document.getElementById('tp-profile-role');
  if (nameEl) nameEl.textContent = profile.name  || '';
  if (roleEl) roleEl.textContent = (profile.title || '') +
    (profile.category ? ' · ' + profile.category : '');

  /* Chips row */
  const availClass = {
    'Immediately':    'avail-now',
    '2 Weeks':        'avail-soon',
    '1 Month':        'avail-month',
    'Open to Offers': 'avail-open',
  }[profile.availability] || 'avail-open';

  const chipsEl = document.getElementById('tp-profile-chips');
  if (chipsEl) chipsEl.innerHTML = [
    profile.featured     && `<span class="jd-chip" style="background:rgba(200,155,60,0.12);border:1px solid rgba(200,155,60,0.35);color:var(--gold2)">⭐ Featured</span>`,
    profile.availability && `<span class="jd-chip jd-chip-type ${availClass}">⚡ ${tbEsc(profile.availability)}</span>`,
    profile.job_type     && `<span class="jd-chip jd-chip-type">💼 ${tbEsc(profile.job_type)}</span>`,
    profile.salary       && `<span class="jd-chip jd-chip-salary">💰 ${tbEsc(profile.salary)}</span>`,
  ].filter(Boolean).join('');

  /* Details grid */
  const detailItems = [
    { label: 'Experience', value: profile.experience },
    { label: 'Location',   value: profile.location   },
    { label: 'Education',  value: profile.education  },
    { label: 'Salary Expectation', value: profile.salary },
  ].filter(i => i.value);

  const detailsGrid = document.getElementById('tp-profile-details-grid');
  if (detailsGrid) {
    detailsGrid.innerHTML = detailItems.map(i => `
      <div class="jd-detail-item">
        <div class="jd-detail-label">${tbEsc(i.label)}</div>
        <div class="jd-detail-value">${tbEsc(i.value)}</div>
      </div>
    `).join('');
  }
  const secDetails = document.getElementById('tp-profile-sec-details');
  if (secDetails) secDetails.style.display = detailItems.length ? '' : 'none';

  /* About / Summary */
  const summaryEl    = document.getElementById('tp-profile-summary');
  const secAbout     = document.getElementById('tp-profile-sec-about');
  if (summaryEl) summaryEl.textContent = profile.summary || '';
  if (secAbout)  secAbout.style.display = profile.summary ? '' : 'none';

  /* Skills */
  const skills    = (profile.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  const skillsEl  = document.getElementById('tp-profile-skills');
  const secSkills = document.getElementById('tp-profile-sec-skills');
  if (skillsEl)  skillsEl.innerHTML  = skills.map(s =>
    `<span class="tb-skill-tag">${tbEsc(s)}</span>`).join('');
  if (secSkills) secSkills.style.display = skills.length ? '' : 'none';

  /* Links */
  const linksEl  = document.getElementById('tp-profile-links');
  const secLinks = document.getElementById('tp-profile-sec-links');
  if (linksEl) {
    linksEl.innerHTML = [
      profile.link    && `<a href="${tbEsc(profile.link)}" target="_blank" rel="noopener noreferrer" class="tb-link-btn">LinkedIn / Portfolio ↗</a>`,
      profile.cv_link && `<a href="${tbEsc(profile.cv_link)}" target="_blank" rel="noopener noreferrer" class="tb-link-btn">View CV ↗</a>`,
    ].filter(Boolean).join('');
  }
  if (secLinks) secLinks.style.display = (profile.link || profile.cv_link) ? '' : 'none';

  /* Manually maintained document (assets/documents/{id}.pdf) —
     independent of profile.cv_link, which continues to work as-is. */
  tbUpdateProfileDocumentSection(profile);

  /* Contact actions */
  const actionsEl = document.getElementById('tp-profile-actions');
  if (actionsEl) {
    actionsEl.innerHTML = '';

    const contactBtn = document.createElement('button');
    contactBtn.className   = 'jd-apply-btn jd-apply-btn-primary';
    contactBtn.textContent = '✉ Send Email →';
    contactBtn.addEventListener('click', () => tbContactCandidate(profile.id));
    actionsEl.appendChild(contactBtn);

    const backBtn = document.createElement('button');
    backBtn.className   = 'jd-apply-btn jd-apply-btn-ghost';
    backBtn.textContent = '← Back to Talent Board';
    backBtn.addEventListener('click', tbCloseProfilePage);
    actionsEl.appendChild(backBtn);
  }

  /* Navigate */
  if (typeof GHJSEO !== 'undefined') GHJSEO.applyProfile(profile);
  if (typeof showView === 'function') showView('talent-profile');
}

/* ============================================================
   CLOSE PROFILE PAGE — back to talent board
   ============================================================ */
function tbCloseProfilePage() {
  tbCloseDocumentModal();
  _tbSelectedProfile = null;
  if (typeof showView === 'function') showView('talent-board');
}

/* ============================================================
   CONTACT CANDIDATE
   ============================================================ */
function tbContactCandidate(id) {
  const profile = TB_PROFILES.find(p => String(p.id) === String(id));
  if (!profile || !profile.email) {
    tbToast('No contact email available for this profile.', 'error');
    return;
  }
  if (typeof trackTalentContactClick === 'function') {
    trackTalentContactClick(profile.category);
  }
  const subject = encodeURIComponent('Employer Enquiry via GamHub Jobs — ' + profile.title);
  const body    = encodeURIComponent(
    'Hello ' + (profile.name || 'there') + ',\n\n' +
    'I found your profile on the GamHub Jobs Talent Board and I am interested in discussing a potential opportunity with you.\n\n' +
    'Please let me know if you are available for a conversation.\n\n' +
    'Kind regards'
  );
  window.location.href = 'mailto:' + profile.email + '?subject=' + subject + '&body=' + body;
}

/* ============================================================
   SHOW POST FORM — navigates to dedicated page
   ============================================================ */
function tbShowPostForm() {
  if (typeof currentUser !== 'undefined' && !currentUser) {
    if (typeof showAuthModal === 'function') {
      showAuthModal(() => tbShowPostForm());
      return;
    }
  }

  const formEl    = document.getElementById('tp-page-form');
  const successEl = document.getElementById('tp-page-success');
  if (formEl)    formEl.style.display    = '';
  if (successEl) successEl.style.display = 'none';

  const btn    = document.getElementById('tp-submit-btn');
  const noteEl = document.getElementById('tp-submit-note');
  if (btn)    btn.textContent    = '✦ Post My Profile Free';
  if (noteEl) noteEl.textContent = 'Free · Unlocked by sharing with 5 contacts on WhatsApp';

  if (typeof showView === 'function') showView('talent-post');

  requestAnimationFrame(() => {
    tbInitSkillBlocks();
    tbAutoFillFromCV();
  });
   // Show remaining free listing count as a subtle hint
  requestAnimationFrame(() => {
    const noteEl = document.getElementById('tp-submit-note');
    if (noteEl && typeof freeListingCountRemaining === 'function') {
      const remaining = freeListingCountRemaining('talent');
      if (remaining <= 2) {
        noteEl.textContent =
          `Free · ${remaining} free profile${remaining === 1 ? '' : 's'} remaining this week`;
      }
    }
  });
}

/* ============================================================
   CLOSE POST FORM — no-op, kept so stale calls don't throw
   ============================================================ */
function tbClosePostForm() {}

/* ============================================================
   AUTO-FILL FROM CV BUILDER
   ============================================================ */
function tbAutoFillFromCV() {
  try {
    const cv = JSON.parse(localStorage.getItem('gamhubjobs_cv_data') || 'null');
    if (!cv) return;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val && !el.value) el.value = val;
    };

    setVal('tpp-name',    cv.fullname);
    setVal('tpp-title',   cv.title);
    setVal('tpp-email',   cv.email);
    setVal('tpp-phone',   cv.phone);
    setVal('tpp-summary', cv.summary);

    if (cv.skills && cv.skills.length) {
      const list = document.getElementById('tpp-skills-list');
      if (list && list.children.length <= 2) {
        list.innerHTML = '';
        cv.skills.forEach(s => { if (s.name) tbAddSkill(s.name); });
        if (list.children.length === 0) tbAddSkill();
      }
    }

    if (cv.education && cv.education.length) {
      const eduEl    = document.getElementById('tpp-education');
      const firstEdu = cv.education[0];
      if (eduEl && !eduEl.value && firstEdu)
        eduEl.value = [firstEdu.qualification, firstEdu.institution, firstEdu.year]
          .filter(Boolean).join(' — ');
    }
  } catch(e) {}
}

function tbSelectPill(radio) {
  const group = radio.closest('.type-pills');
  if (!group) return;
  group.querySelectorAll('.type-pill').forEach(p => p.classList.remove('selected'));
  radio.closest('.type-pill').classList.add('selected');
}

function tbCharCount(inputId, countId, max) {
  const val = document.getElementById(inputId)?.value || '';
  const el  = document.getElementById(countId);
  if (el) {
    el.textContent = `${val.length} / ${max}`;
    el.style.color = val.length > max * 0.9 ? '#EF4444' : 'var(--muted)';
  }
}

/* ============================================================
   SUBMIT PROFILE
   ============================================================ */
function tbSubmitProfile() {
  const name     = document.getElementById('tpp-name')?.value.trim()    || '';
  const title    = document.getElementById('tpp-title')?.value.trim()   || '';
  const category = document.getElementById('tpp-category')?.value       || '';
  const email    = document.getElementById('tpp-email')?.value.trim()   || '';
  const summary  = document.getElementById('tpp-summary')?.value.trim() || '';

  if (!name)                          { tbToast('Please enter your full name', 'error');            return; }
  if (!title)                         { tbToast('Please enter your professional title', 'error');   return; }
  if (!category)                      { tbToast('Please select a profession category', 'error');    return; }
  if (!email || !email.includes('@')) { tbToast('Please enter a valid email', 'error');             return; }
  if (summary.length < 80)            { tbToast('Summary must be at least 80 characters', 'error'); return; }

  const planMeta = tbGetSelectedPlanMeta();
  const plan     = planMeta.plan;

  // ── Rate limit check ── Free-tier weekly/session cap only applies to
  // the Free plan — Premium profiles are paid and are never subject to it.
  if (plan === 'free') {
    const talentSlotsLeft = freeListingCountRemaining('talent');
    if (talentSlotsLeft <= 0) {
      freeListingShowLimitMessage('talent');
      return;
    }
    if (talentSlotsLeft === 1) {
      if (typeof toast === 'function') {
        toast(
          'Heads up — this is your last free talent profile.',
          'gold',
          5000
        );
      }
    }
  }

  // Generate a stable token from name + timestamp truncated
const _stableToken = 'tb-' + (name.toLowerCase().replace(/\s+/g,'-').slice(0,12)) + '-' + Math.floor(Date.now()/1000);

const payload = {
  id:           _stableToken,
  name:         tbSanitize(name, 100),
  // ... rest of fields unchanged
    title:        tbSanitize(title, 120),
    category:     tbSanitize(category, 80),
    experience:   tbSanitize(document.getElementById('tpp-experience')?.value || '', 50),
    location:     tbSanitize(document.getElementById('tpp-location')?.value   || '', 100),
    availability: document.querySelector('input[name="tpp-avail"]:checked')?.value || 'Open to Offers',
    summary:      tbSanitize(summary, 1000),
    skills:       tbSanitize(tbCollectSkills(), 300),
    education:    tbSanitize(document.getElementById('tpp-education')?.value.trim() || '', 200),
    email:        tbSanitize(email, 254),
    phone:        tbSanitize(document.getElementById('tpp-phone')?.value.trim()     || '', 30),
    link:         tbSanitizeUrl(document.getElementById('tpp-link')?.value.trim()   || ''),
    cv_link:      tbSanitizeUrl(document.getElementById('tpp-cv-link')?.value.trim()|| ''),
    job_type:     document.querySelector('input[name="tpp-jobtype"]:checked')?.value || 'Full-Time',
    salary:       tbSanitize(document.getElementById('tpp-salary')?.value.trim()    || '', 80),
    plan:         plan,
    plan_label:   planMeta.label,
    plan_price:   planMeta.price,
    featured:     false,
    approved:     false,
    submitted_at: new Date().toISOString(),
  };

  if (typeof showUnlockModal === 'function') {
    showUnlockModal('talent', () => tbFinaliseProfileSubmit(payload));
  } else {
    tbFinaliseProfileSubmit(payload);
  }
}

/* ============================================================
   FINALISE PROFILE SUBMIT
   ============================================================ */
function tbFinaliseProfileSubmit(payload) {
  tbSaveLocalProfile(payload);
  // Pending-review submissions are NOT added to the live TB_PROFILES
  // list — they'll appear once approved, same moderation workflow as
  // job listings.

  // Record usage in the rate limiter ONLY for free plans
  if ((payload.plan || 'free') === 'free') {
    if (typeof freeListingRecordUsage === 'function') {
      freeListingRecordUsage('talent');
    }
  }

  const formEl    = document.getElementById('tp-page-form');
  const successEl = document.getElementById('tp-page-success');
  if (formEl)    formEl.style.display    = 'none';
  if (successEl) successEl.style.display = '';
   
  trackTalentProfilePosted(payload.category, payload.plan); // ← ADD THIS LINE
  tbSendAdminNotification(payload);
  tbRenderProfiles(TB_PROFILES);
  tbToast('Profile submitted for review ✦', 'success', 5000);
}

/* ============================================================
   ADMIN WHATSAPP NOTIFICATION
   ============================================================ */
function tbSendAdminNotification(profile) {
  try {
    const submittedAt = new Date().toLocaleString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
    const isFreePlan = (profile.plan || 'free') === 'free';
    const planLabel  = isFreePlan
      ? 'FREE (share-to-unlock)'
      : (profile.plan_label || profile.plan) + ' — GMD ' + Number(profile.plan_price || 0).toLocaleString() + ' (payment to be arranged)';

    const msg =
      '🌟 *NEW TALENT PROFILE — GamHub Jobs*\n' +
      '━━━━━━━━━━━━━━━━━━━━\n\n' +
      '👤 *CANDIDATE DETAILS*\n' +
      '• Name: '         + (profile.name         || '—') + '\n' +
      '• Title: '        + (profile.title        || '—') + '\n' +
      '• Category: '     + (profile.category     || '—') + '\n' +
      '• Experience: '   + (profile.experience   || '—') + '\n' +
      '• Location: '     + (profile.location     || '—') + '\n' +
      '• Availability: ' + (profile.availability || '—') + '\n' +
      '• Job Type: '     + (profile.job_type     || '—') + '\n' +
      '• Salary Exp: '   + (profile.salary       || '—') + '\n' +
      '• Plan: '         + planLabel                      + '\n\n' +
      '📧 *CONTACT*\n' +
      '• Email: '        + (profile.email        || '—') + '\n' +
      '• Phone: '        + (profile.phone        || '—') + '\n' +
      '• Link: '         + (profile.link         || '—') + '\n\n' +
      '📝 *SUMMARY*\n'  + (profile.summary       || '—') + '\n\n' +
      '🛠 *SKILLS*\n'   + (profile.skills        || '—') + '\n\n' +
      '🎓 *EDUCATION*\n'+ (profile.education     || '—') + '\n\n' +
      '🕐 Submitted: '  + submittedAt;

    const encoded = encodeURIComponent(msg);
    window.open('https://wa.me/' + TB_ADMIN_WA_NUM + '?text=' + encoded, '_blank', 'noopener,noreferrer');
  } catch(e) {
    console.warn('[TalentBoard] Admin notification failed:', e);
  }
}

/* ============================================================
   TB SUMMARY QA HELPER
   3-step modal with Talent Board-specific questions.
   ============================================================ */
function tbOpenSummaryHelper() {
  ['tb-qa-jobtitle','tb-qa-years','tb-qa-industry','tb-qa-rolelooking',
   'tb-qa-skills','tb-qa-orgtypes','tb-qa-strength',
   'tb-qa-achievement','tb-qa-certs'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const toneEl = document.getElementById('tb-qa-tone');
  if (toneEl) toneEl.selectedIndex = 0;

  showView('summary-helper');
  tbQaGoTo(1);
}

function tbCloseQA() {
  showView('talent-post');
}

function tbQaGoTo(step) {
  [1, 2, 3].forEach(n => {
    const el = document.getElementById('tb-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  ['tb-qa-d1','tb-qa-d2','tb-qa-d3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('done', (i + 1) <= step);
  });
  const labels = [
    'Step 1 of 3 — Who you are',
    'Step 2 of 3 — Your strengths',
    'Step 3 of 3 — What you bring',
  ];
  const labelEl = document.getElementById('tb-qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';

  const firstInput = document.querySelector('#tb-qa-step' + step + ' input, #tb-qa-step' + step + ' select');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
}

const TB_QA_TONES = {
  confident: ['accomplished', 'results-driven', 'confident'],
  warm:      ['collaborative', 'people-focused', 'approachable'],
  precise:   ['detail-oriented', 'methodical', 'analytical'],
  dynamic:   ['dynamic', 'high-impact', 'proactive'],
  seasoned:  ['experienced', 'trusted', 'dependable'],
};

function tbQaBuildSummary() {
  const jobTitle    = document.getElementById('tb-qa-jobtitle')?.value.trim()    || 'professional';
  const years       = document.getElementById('tb-qa-years')?.value.trim()       || 'several years';
  const industry    = document.getElementById('tb-qa-industry')?.value.trim()    || 'my field';
  const roleLooking = document.getElementById('tb-qa-rolelooking')?.value.trim() || '';
  const skillsRaw   = document.getElementById('tb-qa-skills')?.value.trim()      || '';
  const orgTypes    = document.getElementById('tb-qa-orgtypes')?.value.trim()    || 'a range of organisations';
  const strength    = document.getElementById('tb-qa-strength')?.value.trim()    || 'commitment to excellence';
  const achievement = document.getElementById('tb-qa-achievement')?.value.trim() || '';
  const toneKey     = document.getElementById('tb-qa-tone')?.value               || 'confident';
  const certs       = document.getElementById('tb-qa-certs')?.value.trim()       || '';

  const adj        = TB_QA_TONES[toneKey] || TB_QA_TONES.confident;
  const skillsList = skillsRaw.split(',').map(s => s.trim()).filter(Boolean);
  const skillStr   = skillsList.length >= 2
    ? skillsList.slice(0, 2).join(' and ')
    : (skillsList[0] || 'strong professional skills');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  const openers = [
    `A ${adj[0]} ${jobTitle} with ${years} of experience in the ${industry} sector.`,
    `An ${adj[1]} ${jobTitle} bringing ${years} of hands-on experience across ${industry}.`,
    `${cap(years)} ${industry} professional specialising as a ${jobTitle}.`,
  ];
  const opener = openers[Math.floor(Math.random() * openers.length)];

  return (
    `${opener} Specialising in ${skillStr}, with a proven track record of delivering results at ${orgTypes}.` +
    (achievement ? ` Most recently, ${achievement.toLowerCase().replace(/\.$/, '')}.` : '') +
    (certs       ? ` Holds ${certs}.` : '') +
    ` Recognised for ${strength.toLowerCase().replace(/\.$/, '')} and a commitment to continuous professional growth.` +
    (roleLooking ? ` Currently seeking ${roleLooking.toLowerCase().replace(/\.$/, '')}.` : '')
  ).trim();
}

async function tbQaGenerate() {
  const text = tbQaBuildSummary();
  showView('talent-post');

  const ta = document.getElementById('tpp-summary');
  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 12));
  }
  ta.value = text;
  tbCharCount('tpp-summary', 'tpp-sum-count', 600);

  if (typeof toast === 'function') {
    toast('Summary generated ✦ Edit it to make it your own.', 'gold', 4000);
  }
}
/* ============================================================
   PAYMENT RETURN HANDLER — removed (no paid tiers remain)
   ============================================================ */

/* ============================================================
   UTILITIES
   ============================================================ */
function tbEsc(str) {
  return String(str || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function tbSanitize(val, max) {
  return String(val || '').trim().slice(0, max || 500);
}
function tbSanitizeUrl(val) {
  const s = String(val || '').trim();
  return /^https?:\/\//i.test(s) ? s.slice(0, 500) : '';
}
function tbToast(msg, type, duration) {
  if (typeof toast === 'function') toast(msg, type || 'default', duration || 3500);
  else console.log('[TalentBoard]', msg);
}
function tbTimeAgo(iso) {
  if (!iso) return '';
  const diff  = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (days  > 0) return days  + 'd ago';
  if (hours > 0) return hours + 'h ago';
  if (mins  > 0) return mins  + 'm ago';
  return 'Just now';
}
/* ============================================================
   TALENT BOARD — SHARE HELPERS
   ============================================================ */

/** Returns a unique shareable URL for a profile */
function tbGetProfileUrl(profileId) {
  return window.location.origin +
    window.location.pathname +
    '?profile=' + encodeURIComponent(profileId);
}

/** Share profile via WhatsApp */
function tbShareProfileWhatsApp(profile, profileUrl) {
  const msg = encodeURIComponent(
    '🌟 *Talent Profile on GamHub Jobs*\n\n' +
    '*' + profile.name + '*\n' +
    profile.title + (profile.category ? ' · ' + profile.category : '') + '\n' +
    '📍 ' + (profile.location || 'The Gambia') + '\n' +
    '⚡ ' + (profile.availability || 'Open to Opportunities') + '\n\n' +
    (profile.summary ? profile.summary.slice(0, 180) + (profile.summary.length > 180 ? '…' : '') + '\n\n' : '') +
    '👉 View full profile: ' + profileUrl
  );
  window.open('https://wa.me/?text=' + msg, '_blank', 'noopener,noreferrer');
}

/** Copy profile link to clipboard */
function tbCopyProfileLink(profileUrl, itemEl) {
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
      }, 1600);
    }
    if (typeof toast === 'function') toast('Profile link copied ✓', 'success', 3000);
  };

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(profileUrl).then(doFeedback).catch(() => {
      tbLegacyCopy(profileUrl, doFeedback);
    });
  } else {
    tbLegacyCopy(profileUrl, doFeedback);
  }
}

/** Fallback copy for older browsers */
function tbLegacyCopy(text, cb) {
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

/** Share profile via email */
function tbShareProfileEmail(profile, profileUrl, shareText) {
  const subject = encodeURIComponent('Check out this talent profile: ' + shareText);
  const body    = encodeURIComponent(
    'Hi,\n\nI found this professional on the GamHub Jobs Talent Board and thought you might be interested:\n\n' +
    profile.name + ' — ' + profile.title + '\n' +
    '📍 ' + (profile.location || 'The Gambia') + '\n\n' +
    (profile.summary ? profile.summary.slice(0, 200) + '\n\n' : '') +
    'View their full profile here:\n' + profileUrl
  );
  window.location.href = 'mailto:?subject=' + subject + '&body=' + body;
}
/* ============================================================
   HOOK INTO showView() — universal safety net

   IMPORTANT: this patch must run synchronously as soon as this
   script executes (top-level), NOT inside a DOMContentLoaded
   listener. All the app's <script> tags are `defer`red, so they
   already execute in document order after the DOM is parsed and
   before DOMContentLoaded fires — script.js runs first and
   registers its own DOMContentLoaded listener (which restores
   the last-saved view, e.g. 'talent-board', after a refresh).
   If this patch were only applied inside talent-board.js's own
   DOMContentLoaded listener, script.js's listener — registered
   earlier and therefore always fired first — would call the
   ORIGINAL unpatched showView() to restore the Talent Board view,
   which switches the DOM to that view but never calls
   initTalentBoard(), so the profile grid stayed empty after every
   refresh. Patching immediately, at load time, guarantees the
   restore-on-refresh logic always calls the patched version.
   ============================================================ */
(function () {
  const _originalShowView = window.showView;

  window.showView = function(id) {
    tbForceUnlockScroll();
    if (typeof _originalShowView === 'function') _originalShowView(id);
    if (id === 'talent-board') {
      requestAnimationFrame(() => initTalentBoard());
    }
    if (id === 'talent-post') {
      requestAnimationFrame(() => {
        tbInitSkillBlocks();
        tbAutoFillFromCV();
      });
    }
  };
})();

document.addEventListener('DOMContentLoaded', () => {

  /* Wire up back button on profile page */
  const backBtn = document.getElementById('tp-profile-back-btn');
  if (backBtn) backBtn.addEventListener('click', tbCloseProfilePage);

/* ── Profile deep link handler ── */
  (function handleProfileDeepLink() {
    const params    = new URLSearchParams(window.location.search);
    const profileId = params.get('profile');
    if (!profileId) return;

    // Clean the URL immediately so sharing again doesn't loop
    window.history.replaceState({}, '', window.location.pathname);

    // Wait for profiles to load, then open the matching one
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        tbLoadLocalProfiles();
        const found = TB_PROFILES.find(p => String(p.id) === String(profileId));
        if (found) {
          if (typeof showView === 'function') showView('talent-board');
          setTimeout(() => tbOpenProfilePage(found), 300);
        } else {
          if (typeof showView === 'function') showView('talent-board');
          if (typeof toast === 'function') {
            toast('Profile not found — showing all profiles.', 'default', 4000);
          }
        }
      });
    });
  })();

});
