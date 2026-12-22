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

/* Line icons for the Talent Board UI (inline SVG; inherit text colour).
   WhatsApp / share message bodies deliberately keep their emoji. */
const TB_ICON = {
  target: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
  pin: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  briefcase: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  star: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  cash: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>',
  clipboard: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>',
  wrench: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  cap: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
  palette: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.12a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/></svg>',
  rocket: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
  clock: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  layers: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>',
  folder: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/></svg>',
};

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

  /* Asset base dir that works whether the site is at the root or
     served from a GitHub Pages subdirectory like /GamHubJobs/, and
     — importantly — whether the current URL is a real static path
     or one of our virtual /talent/<id> routes (see
     js/ghj-router.js#getAssetBaseDir). */
  const baseDir = (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getAssetBaseDir()
    : (function () {
        const path = window.location.pathname;
        return path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
      })();

  /* Source order:
       1. profile.image — optional. Accepts a full URL (https://…,
          //cdn…, data:image/…) OR a local path ("assets/avatars/me.jpg",
          "/assets/avatars/me.jpg", "./me.jpg"), which is resolved
          against the site's asset base so it works under a
          subdirectory and on /talent/<id> routes.
       2. assets/avatars/{id}.jpg → .png → .webp (existing behavior,
          zero setup for profiles without an `image` field).
       3. Initials, if every source fails.
     Each 404 advances to the next source via the data-fallbacks chain. */
  const idBase  = baseDir + 'assets/avatars/' + (profile.id || 'unknown');
  const sources = [];

  const customImage = (typeof profile.image === 'string') ? profile.image.trim() : '';
  if (customImage) {
    const isRemote = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(customImage);
    sources.push(isRemote
      ? customImage
      : baseDir + customImage.replace(/^(?:\.\/|\/)+/, ''));
  }
  sources.push(idBase + '.jpg', idBase + '.png', idBase + '.webp');

  /* '|' separates the fallback chain, so escape it inside any URL. */
  const formats = sources.map(u => u.replace(/\|/g, '%7C'));

  return `
    <div class="tb-avatar tb-avatar-wrap" style="width:${sz}px;height:${sz}px;"
         aria-label="${tbEsc(profile.name || 'Candidate')} profile photo">
      <img
        src="${tbEsc(formats[0])}"
        data-fallbacks="${tbEsc(formats.slice(1).join('|'))}"
        alt="${tbEsc(profile.name || '')}"
        loading="lazy" decoding="async"
        class="tb-avatar-img ghj-lightbox-trigger"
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

const TB_DOC_ICON_DOWNLOAD = `
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
    <path d="M8 1.5v8.5M8 10l-3-3M8 10l3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M2 12.5v1a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`;

/** Base assets/documents/ path — same subdirectory-safe, virtual-
 *  route-safe logic as tbGetAvatarHTML() (see
 *  js/ghj-router.js#getAssetBaseDir), so this works at / or under
 *  /GamHubJobs/, and whether we're on a real path or /talent/<id>. */
function tbGetDocumentBasePath() {
  const dir = (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getAssetBaseDir()
    : (function () {
        const path = window.location.pathname;
        return path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
      })();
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
 *  so we never show a Download button for a missing PDF or
 *  render a broken iframe. Result is cached per URL. */
function tbDocumentExists(url) {
  if (!url) return Promise.resolve(false);
  if (_tbDocExistsCache.has(url)) return _tbDocExistsCache.get(url);

  const check = (async () => {
    try {
      const headRes = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (headRes.status === 405) throw new Error('HEAD not supported');
      /* Guard against SPA-fallback hosting: a rewrite rule that
         serves index.html for any unmatched path can make a missing
         file look like a 200 OK. Reject anything that isn't really
         a document. */
      const ct = headRes.headers.get('content-type') || '';
      return headRes.ok && !ct.includes('text/html');
    } catch (e) {
      /* Some static hosts reject HEAD — fall back to a 1-byte ranged
         GET so we still confirm existence without downloading the PDF. */
      try {
        const getRes = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers: { Range: 'bytes=0-0' },
        });
        const ct = getRes.headers.get('content-type') || '';
        return (getRes.ok || getRes.status === 206) && !ct.includes('text/html');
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
        <button type="button" class="jd-apply-btn jd-apply-btn-primary" data-doc-download="${tbEsc(doc.key)}">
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
            <button type="button" class="jd-apply-btn jd-apply-btn-primary tb-doc-btn-sm" data-doc-download="${tbEsc(doc.key)}">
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

/** Wires the Download click handler for each rendered document row,
 *  matching buttons to their document by data-doc-download key. */
function tbWireDocumentButtons(profile, docs, container) {
  docs.forEach(doc => {
    const downloadBtn = container.querySelector(`[data-doc-download="${doc.key}"]`);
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
  if (labelEl) labelEl.textContent = 'Submit via WhatsApp';
  if (noteEl) {
    noteEl.textContent = plan === 'free'
      ? 'Free · Unlocked by sharing with 5 contacts on WhatsApp'
      : `Reviewed within 24 hours. GMD ${price.toLocaleString()} — our team will reach out to arrange payment.`;
  }
  // Plan card selection is a click-toggled CSS class, not a native
  // form control, so it's invisible to the delegated input/change
  // draft-save listener below — save explicitly on every plan change.
  if (typeof tbSaveDraftDebounced === 'function') tbSaveDraftDebounced();
}

/* ============================================================
   SKILL BLOCKS — dynamic list identical to CV builder
   ============================================================ */
function tbAddSkill(name, listId) {
  const list = document.getElementById(listId || 'tpp-skills-list');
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

function tbCollectSkills(listId) {
  return Array.from(
    document.querySelectorAll('#' + (listId || 'tpp-skills-list') + ' .skill-name-input')
  ).map(i => i.value.trim()).filter(Boolean).join(', ');
}

/* ============================================================
   PORTFOLIO PROJECT BLOCKS — repeatable structured entries,
   same dynamic-list pattern as Skills/Experience above. Each
   block is entirely self-contained (own tech-tag list, own
   featured checkbox) and scoped via closest()/querySelector from
   the block itself rather than by id, so blocks can be added or
   removed independently without ever colliding IDs. Maps onto the
   existing portfolio.{featured,projects} data model consumed by
   tbGetPortfolio() and the Talent Profile Portfolio renderer.
   ============================================================ */
function tbAddPortfolioProject(d, listId) {
  d = d || {};
  const list = document.getElementById(listId || 'tpp-portfolio-list');
  if (!list) return;
  const div = document.createElement('div');
  div.className = 'dynamic-item pf-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Portfolio Project</span>
      <button type="button" class="btn-remove" onclick="this.closest('.pf-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group">
      <label>Project Title *</label>
      <input type="text" class="form-control pf-title" value="${tbEsc(d.title || '')}"
        placeholder='e.g. Trust Bank "Bank From Home" Campaign'>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Category</label>
        <input type="text" class="form-control pf-category" value="${tbEsc(d.category || '')}"
          placeholder="e.g. Marketing Campaign">
      </div>
      <div class="form-group">
        <label>Your Role</label>
        <input type="text" class="form-control pf-role" value="${tbEsc(d.role || '')}"
          placeholder="e.g. Campaign Lead">
      </div>
    </div>
    <div class="form-group">
      <label>Description *</label>
      <textarea class="form-control pf-description" rows="3"
        placeholder="Describe what you did, the objective, your contribution, results, and other relevant details..."
        oninput="tbPfDescCharCount(this)">${tbEsc(d.description || '')}</textarea>
      <span class="char-counter pf-desc-count"
        style="position:static;display:block;text-align:right;margin-top:4px;font-size:11px;color:var(--muted)">
        ${(d.description || '').length} / 1000
      </span>
      <button type="button" class="btn btn-outline btn-sm"
        style="margin-top:10px;width:100%;text-align:left"
        onclick="tbOpenPortfolioDescHelper(this)">
        ✦ Tap here to answer questions to generate project description
      </button>
    </div>
    <div class="form-group">
      <label>Technologies / Tools</label>
      <div class="dynamic-list pf-tech-list"></div>
      <button type="button" class="btn btn-ghost btn-sm" style="margin-top:8px"
        onclick="tbAddPortfolioTech(this)">+ Add Technology</button>
    </div>
    <div class="form-group">
      <label>Live / Portfolio URL <span style="color:var(--muted);font-weight:400">(optional)</span></label>
      <input type="url" class="form-control pf-live-url" value="${tbEsc(d.liveUrl || '')}" placeholder="https://...">
    </div>
    <div class="form-group">
      <label>GitHub URL <span style="color:var(--muted);font-weight:400">(optional)</span></label>
      <input type="url" class="form-control pf-github-url" value="${tbEsc(d.githubUrl || '')}" placeholder="https://...">
    </div>
    <div class="form-group">
      <label>Case Study URL <span style="color:var(--muted);font-weight:400">(optional)</span></label>
      <input type="url" class="form-control pf-casestudy-url" value="${tbEsc(d.caseStudyUrl || '')}" placeholder="https://...">
    </div>
    <label class="pf-featured-toggle">
      <input type="checkbox" class="pf-featured-check" ${d.featured ? 'checked' : ''}>
      Make this my featured portfolio project
    </label>
  `;
  list.appendChild(div);

  const techList = div.querySelector('.pf-tech-list');
  if (Array.isArray(d.technologies)) {
    d.technologies.forEach(t => { if (t) tbAddPortfolioTech(techList, t); });
  }
}

/** Adds one technology tag row. Accepts either the "+ Add
 *  Technology" button (click, scoped via closest('.pf-entry')) or
 *  the .pf-tech-list element itself (programmatic prefill from
 *  tbAddPortfolioProject), so the same function serves both. */
function tbAddPortfolioTech(source, value) {
  const techList = (source && source.classList && source.classList.contains('pf-tech-list'))
    ? source
    : source?.closest('.pf-entry')?.querySelector('.pf-tech-list');
  if (!techList) return;
  const row = document.createElement('div');
  row.className = 'skill-row pf-tech-row';
  row.innerHTML = `
    <input type="text" class="form-control pf-tech-input" value="${tbEsc(value || '')}"
      placeholder="e.g. Meta Ads, Figma, Analytics">
    <button type="button" class="btn-remove" onclick="this.closest('.pf-tech-row').remove()">✕</button>
  `;
  techList.appendChild(row);
}

/* Only one project may be marked Featured at a time — checking one
   box unchecks any other, via delegation so it survives every
   add/remove of a .pf-entry block. Scoped to the enclosing
   .dynamic-list (rather than the hardcoded #tpp-portfolio-list) so
   the same delegated listener also governs any other Portfolio
   Projects list rendered elsewhere on the page — e.g. the Update My
   Profile Portfolio section, which reuses this exact block markup
   via tbAddPortfolioProject(d, listId). */
document.addEventListener('change', (e) => {
  if (!e.target.classList || !e.target.classList.contains('pf-featured-check')) return;
  if (e.target.checked) {
    const list = e.target.closest('.dynamic-list');
    if (!list) return;
    list.querySelectorAll('.pf-featured-check').forEach(cb => {
      if (cb !== e.target) cb.checked = false;
    });
  }
});

/** Reads every .pf-entry block into { featured, projects }, matching
 *  the data model tbGetPortfolio() and the Portfolio tab renderer
 *  already expect. A block left completely untouched is skipped
 *  silently (the whole section is optional); a block that's been
 *  partly filled in but is missing Title or Description returns an
 *  { error } describing which project needs finishing, so the
 *  caller can block submission with a clear message. The featured
 *  project (if any) is excluded from `projects` — no duplication. */
function tbCollectPortfolio(listId) {
  const blocks = Array.from(document.querySelectorAll('#' + (listId || 'tpp-portfolio-list') + ' .pf-entry'));
  const projects = [];
  let featured = null;
  let invalidAt = -1;

  blocks.forEach((block, i) => {
    const title        = block.querySelector('.pf-title')?.value.trim()        || '';
    const category      = block.querySelector('.pf-category')?.value.trim()     || '';
    const role           = block.querySelector('.pf-role')?.value.trim()          || '';
    const description   = block.querySelector('.pf-description')?.value.trim()  || '';
    const liveUrl        = block.querySelector('.pf-live-url')?.value.trim()      || '';
    const githubUrl      = block.querySelector('.pf-github-url')?.value.trim()    || '';
    const caseStudyUrl   = block.querySelector('.pf-casestudy-url')?.value.trim() || '';
    const isFeatured      = !!block.querySelector('.pf-featured-check')?.checked;
    const technologies   = Array.from(block.querySelectorAll('.pf-tech-input'))
      .map(t => t.value.trim()).filter(Boolean);

    const isEmpty = !title && !description && !category && !role &&
      !liveUrl && !githubUrl && !caseStudyUrl && !technologies.length;
    if (isEmpty) return;

    if (!title || !description) {
      if (invalidAt === -1) invalidAt = i + 1;
      return;
    }

    const project = {
      title:        tbSanitize(title, 120),
      category:     tbSanitize(category, 80),
      role:         tbSanitize(role, 80),
      description:  tbSanitize(description, 1000),
      technologies: technologies.map(t => tbSanitize(t, 40)).slice(0, 20),
      image: '', images: [],
      liveUrl:      tbSanitizeUrl(liveUrl),
      githubUrl:    tbSanitizeUrl(githubUrl),
      caseStudyUrl: tbSanitizeUrl(caseStudyUrl),
    };

    if (isFeatured && !featured) featured = project;
    else projects.push(project);
  });

  if (invalidAt !== -1) {
    return { error: `Please complete the Project Title and Description for Portfolio Project ${invalidAt}.` };
  }
  return { featured, projects };
}

/* ============================================================
   WORK EXPERIENCE BLOCKS — repeatable structured entries, same
   dynamic-list pattern as Portfolio Projects above. Each block is
   self-contained (own achievements tag list) and scoped via
   closest()/querySelector from the block itself. Maps onto the
   `workHistory: [{role,company,period,description,achievements,logo}]`
   data model consumed by the Talent Profile Experience tab renderer
   (tbRenderExperienceSection). There's no logo input here on purpose
   — company logos are collected via WhatsApp attachment after
   submit (see the note under the Work Experience section), same as
   Portfolio images.
   ============================================================ */
function tbAddWorkEntry(d, listId) {
  d = d || {};
  const list = document.getElementById(listId || 'tpp-workhistory-list');
  if (!list) return;
  const div = document.createElement('div');
  div.className = 'dynamic-item wh-entry';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Work Experience</span>
      <button type="button" class="btn-remove" onclick="this.closest('.wh-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Role / Job Title *</label>
        <input type="text" class="form-control wh-role" value="${tbEsc(d.role || '')}"
          placeholder="e.g. Senior Marketing Manager">
      </div>
      <div class="form-group">
        <label>Company / Organisation *</label>
        <input type="text" class="form-control wh-company" value="${tbEsc(d.company || '')}"
          placeholder="e.g. Trust Bank Gambia">
      </div>
    </div>
    <div class="form-group">
      <label>Period</label>
      <input type="text" class="form-control wh-period" value="${tbEsc(d.period || '')}"
        placeholder="e.g. 2021 – Present">
    </div>
    <div class="form-group">
      <label>Description</label>
      <textarea class="form-control wh-description" rows="3"
        placeholder="What did you own or manage in this role?"
        oninput="tbWhDescCharCount(this)">${tbEsc(d.description || '')}</textarea>
      <span class="char-counter wh-desc-count"
        style="position:static;display:block;text-align:right;margin-top:4px;font-size:11px;color:var(--muted)">
        ${(d.description || '').length} / 600
      </span>
      <button type="button" class="btn btn-outline btn-sm"
        style="margin-top:10px;width:100%;text-align:left"
        onclick="tbOpenWorkDescHelper(this)">
        ✦ Tap here to answer questions to generate role description
      </button>
    </div>
    <div class="form-group">
      <label>Key Achievements <span style="color:var(--muted);font-weight:400">(optional)</span></label>
      <div class="dynamic-list wh-achievements-list"></div>
      <button type="button" class="btn btn-ghost btn-sm" style="margin-top:8px"
        onclick="tbAddWorkAchievement(this)">+ Add Achievement</button>
    </div>
  `;
  list.appendChild(div);

  const achList = div.querySelector('.wh-achievements-list');
  if (Array.isArray(d.achievements)) {
    d.achievements.forEach(a => { if (a) tbAddWorkAchievement(achList, a); });
  }
}

/** Adds one achievement row. Accepts either the "+ Add Achievement"
 *  button (click, scoped via closest('.wh-entry')) or the
 *  .wh-achievements-list element itself (programmatic prefill from
 *  tbAddWorkEntry), so the same function serves both — mirrors
 *  tbAddPortfolioTech(). */
function tbAddWorkAchievement(source, value) {
  const achList = (source && source.classList && source.classList.contains('wh-achievements-list'))
    ? source
    : source?.closest('.wh-entry')?.querySelector('.wh-achievements-list');
  if (!achList) return;
  const row = document.createElement('div');
  row.className = 'skill-row wh-achievement-row';
  row.innerHTML = `
    <input type="text" class="form-control wh-achievement-input" value="${tbEsc(value || '')}"
      placeholder="e.g. Grew social reach 40% year-on-year">
    <button type="button" class="btn-remove" onclick="this.closest('.wh-achievement-row').remove()">✕</button>
  `;
  achList.appendChild(row);
}

/** Reads every .wh-entry block into a workHistory[] array, matching
 *  the data model tbRenderExperienceSection() expects. A block left
 *  completely untouched is skipped silently (the whole section is
 *  optional); a block that's partly filled in but missing Role or
 *  Company returns an { error } naming which entry needs finishing,
 *  so the caller can block submission with a clear message. */
function tbCollectWorkHistory(listId) {
  const blocks = Array.from(document.querySelectorAll('#' + (listId || 'tpp-workhistory-list') + ' .wh-entry'));
  const workHistory = [];
  let invalidAt = -1;

  blocks.forEach((block, i) => {
    const role        = block.querySelector('.wh-role')?.value.trim()        || '';
    const company      = block.querySelector('.wh-company')?.value.trim()     || '';
    const period        = block.querySelector('.wh-period')?.value.trim()      || '';
    const description  = block.querySelector('.wh-description')?.value.trim() || '';
    const achievements = Array.from(block.querySelectorAll('.wh-achievement-input'))
      .map(a => a.value.trim()).filter(Boolean);

    const isEmpty = !role && !company && !period && !description && !achievements.length;
    if (isEmpty) return;

    if (!role || !company) {
      if (invalidAt === -1) invalidAt = i + 1;
      return;
    }

    workHistory.push({
      role:         tbSanitize(role, 100),
      company:      tbSanitize(company, 100),
      period:       tbSanitize(period, 60),
      description:  tbSanitize(description, 600),
      achievements: achievements.map(a => tbSanitize(a, 200)).slice(0, 10),
    });
  });

  if (invalidAt !== -1) {
    return { error: `Please complete the Role and Company for Work Experience entry ${invalidAt}.` };
  }
  return { workHistory };
}

/** Lenient reader for drafts only — mirrors tbCollectDraftPortfolio():
 *  never validates or errors on an incomplete block, just saves back
 *  whatever's been typed so far. */
function tbCollectDraftWorkHistory() {
  return Array.from(document.querySelectorAll('#tpp-workhistory-list .wh-entry')).map(block => ({
    role:        block.querySelector('.wh-role')?.value        || '',
    company:     block.querySelector('.wh-company')?.value     || '',
    period:      block.querySelector('.wh-period')?.value      || '',
    description: block.querySelector('.wh-description')?.value || '',
    achievements: Array.from(block.querySelectorAll('.wh-achievement-input')).map(a => a.value || ''),
  })).filter(w =>
    w.role || w.company || w.period || w.description || w.achievements.some(Boolean)
  );
}

/* ============================================================
   EDUCATION HISTORY BLOCKS — repeatable structured entries, same
   dynamic-list pattern as Work Experience above. Maps onto the
   `educationHistory: [{degree,institution,year,type,logo}]` data
   model consumed by the Talent Profile Education tab renderer
   (tbRenderEducationSection). There's no logo input here on purpose
   — institution logos are collected via WhatsApp attachment after
   submit (see the note under the Education section), same as
   Portfolio images and Company Logos.
   ============================================================ */
function tbAddEducationEntry(d, listId) {
  d = d || {};
  const list = document.getElementById(listId || 'tpp-education-list');
  if (!list) return;
  const div = document.createElement('div');
  div.className = 'dynamic-item edu-entry';
  const type = d.type || 'degree';
  div.innerHTML = `
    <div class="dynamic-item-header">
      <span class="dynamic-item-title">Education</span>
      <button type="button" class="btn-remove" onclick="this.closest('.edu-entry').remove()">✕ Remove</button>
    </div>
    <div class="form-group">
      <label>Degree / Qualification *</label>
      <input type="text" class="form-control edu-degree" value="${tbEsc(d.degree || '')}"
        placeholder="e.g. BSc Computer Science">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Institution *</label>
        <input type="text" class="form-control edu-institution" value="${tbEsc(d.institution || '')}"
          placeholder="e.g. University of The Gambia">
      </div>
      <div class="form-group">
        <label>Year</label>
        <input type="text" class="form-control edu-year" value="${tbEsc(d.year || '')}"
          placeholder="e.g. 2020">
      </div>
    </div>
    <div class="form-group">
      <label>Type</label>
      <select class="form-control edu-type">
        <option value="degree"${type === 'degree' ? ' selected' : ''}>Degree</option>
        <option value="diploma"${type === 'diploma' ? ' selected' : ''}>Diploma</option>
        <option value="certificate"${type === 'certificate' ? ' selected' : ''}>Certificate</option>
        <option value="certification"${type === 'certification' ? ' selected' : ''}>Certification</option>
        <option value="other"${type === 'other' ? ' selected' : ''}>Other</option>
      </select>
    </div>
  `;
  list.appendChild(div);
}

/** Reads every .edu-entry block into an educationHistory[] array,
 *  matching the data model tbRenderEducationSection() expects. A
 *  block left completely untouched is skipped silently (the whole
 *  section is optional); a block that's partly filled in but
 *  missing Degree or Institution returns an { error } naming which
 *  entry needs finishing, so the caller can block submission with a
 *  clear message. */
function tbCollectEducationHistory(listId) {
  const blocks = Array.from(document.querySelectorAll('#' + (listId || 'tpp-education-list') + ' .edu-entry'));
  const educationHistory = [];
  let invalidAt = -1;

  blocks.forEach((block, i) => {
    const degree      = block.querySelector('.edu-degree')?.value.trim()      || '';
    const institution  = block.querySelector('.edu-institution')?.value.trim() || '';
    const year          = block.querySelector('.edu-year')?.value.trim()        || '';
    const type           = block.querySelector('.edu-type')?.value              || 'degree';

    const isEmpty = !degree && !institution && !year;
    if (isEmpty) return;

    if (!degree || !institution) {
      if (invalidAt === -1) invalidAt = i + 1;
      return;
    }

    educationHistory.push({
      degree:      tbSanitize(degree, 120),
      institution: tbSanitize(institution, 120),
      year:        tbSanitize(year, 20),
      type:        tbSanitize(type, 30),
    });
  });

  if (invalidAt !== -1) {
    return { error: `Please complete the Degree and Institution for Education entry ${invalidAt}.` };
  }
  return { educationHistory };
}

/** Lenient reader for drafts only — mirrors tbCollectDraftPortfolio()
 *  / tbCollectDraftWorkHistory(): never validates or errors on an
 *  incomplete block, just saves back whatever's been typed so far. */
function tbCollectDraftEducationHistory() {
  return Array.from(document.querySelectorAll('#tpp-education-list .edu-entry')).map(block => ({
    degree:      block.querySelector('.edu-degree')?.value      || '',
    institution: block.querySelector('.edu-institution')?.value || '',
    year:        block.querySelector('.edu-year')?.value        || '',
    type:        block.querySelector('.edu-type')?.value        || 'degree',
  })).filter(e => e.degree || e.institution || e.year);
}

/** Formats the first educationHistory entry as a single-line string
 *  (e.g. "BSc Computer Science — University of The Gambia, 2020"),
 *  kept for backward compatibility with the flat `education` field
 *  still used as a fallback wherever educationHistory isn't present
 *  (see tbRenderEducationSection). */
function tbFormatFlatEducation(educationHistory) {
  const first = (educationHistory || [])[0];
  if (!first) return '';
  return [first.degree, [first.institution, first.year].filter(Boolean).join(', ')]
    .filter(Boolean).join(' — ');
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
    TB_PROFILES    = [...(window.TB_DB_PROFILES || []), ...featured, ...standard, ...TB_SAMPLE_PROFILES];
  } catch(e) {
    TB_PROFILES = [...(window.TB_DB_PROFILES || []), ...TB_SAMPLE_PROFILES];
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
/* Demonstration entries use a "sample-" id in talent-board-data.js. */
function tbIsSample(profile) {
  return /^sample-/.test(String((profile && profile.id) || ''));
}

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

  // Portfolio project count — derived from the actual data every
  // render, never stored, so it can never drift out of sync (see
  // tbGetPortfolio()). Omitted entirely when there's nothing to show.
  const _pf = tbGetPortfolio(profile);
  const portfolioCount = (_pf.featured ? 1 : 0) + _pf.projects.length;

  card.innerHTML = `
    ${profile.featured
      ? '<div class="tb-plan-badge-featured" style="margin-bottom:10px">' + TB_ICON.star + ' Featured</div>'
      : ''}
    <div class="tb-card-head">
      ${tbGetAvatarHTML(profile, 52)}
      <div class="tb-card-info">
        <h3 class="tb-card-name">${tbEsc(profile.name)}</h3>
        <p class="tb-card-title">${tbEsc(profile.title)}</p>
        ${tbIsSample(profile) ? '<span class="tb-sample-tag">Sample profile</span>' : ''}
      </div>
      <div class="tb-avail-badge ${availClass}">${tbEsc(profile.availability || 'Open')}</div>
    </div>
    <div class="tb-card-meta">
      ${profile.category   ? `<span class="tb-meta-item">${TB_ICON.target} ${tbEsc(profile.category)}</span>` : ''}
      ${profile.experience ? `<span class="tb-meta-item">${TB_ICON.clock} ${tbEsc(profile.experience)}</span>` : ''}
      ${profile.location   ? `<span class="tb-meta-item">${TB_ICON.pin} ${tbEsc(profile.location)}</span>`  : ''}
      ${profile.job_type   ? `<span class="tb-meta-item">${TB_ICON.briefcase} ${tbEsc(profile.job_type)}</span>`  : ''}
      ${portfolioCount > 0 ? `<span class="tb-meta-item tb-portfolio-indicator">${TB_ICON.layers} ${portfolioCount} Project${portfolioCount === 1 ? '' : 's'}</span>` : ''}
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
            <div class="js-share-divider"></div>
            <button class="js-share-item" role="menuitem" data-action="linkedin" data-id="${tbEsc(profile.id)}">
              <span class="js-share-item-icon">🔵</span>
              <span class="js-share-item-label">LinkedIn</span>
            </button>
            <button class="js-share-item" role="menuitem" data-action="twitter" data-id="${tbEsc(profile.id)}">
              <span class="js-share-item-icon">🐦</span>
              <span class="js-share-item-label">X / Twitter</span>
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
        if (action === 'linkedin') tbShareProfileLinkedIn(profile, profileUrl);
        if (action === 'twitter')  tbShareProfileTwitter(profile, profileUrl);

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
function tbOpenProfilePage(profile, opts) {
  if (!profile) return;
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
    tbIsSample(profile) && '<span class="jd-chip jd-chip-closed">Sample profile — not a real candidate</span>',
    profile.featured     && `<span class="jd-chip" style="background:rgba(200,155,60,0.12);border:1px solid rgba(200,155,60,0.35);color:var(--gold2)">${TB_ICON.star} Featured</span>`,
    profile.availability && `<span class="jd-chip jd-chip-type ${availClass}">⚡ ${tbEsc(profile.availability)}</span>`,
    profile.job_type     && `<span class="jd-chip jd-chip-type">${TB_ICON.briefcase} ${tbEsc(profile.job_type)}</span>`,
    profile.salary       && `<span class="jd-chip jd-chip-salary">${TB_ICON.cash} ${tbEsc(profile.salary)}</span>`,
  ].filter(Boolean).join('');

  /* Details grid — Overview tab. Education moved to its own tab
     below so it isn't duplicated. */
  const detailItems = [
    { label: 'Experience', value: profile.experience },
    { label: 'Location',   value: profile.location   },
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

  /* Experience tab — structured work history (profile.workHistory).
     Optional: profiles without it simply don't get this tab (the
     years-of-experience figure already lives in the Overview grid
     above, so there's nothing meaningful to duplicate here). */
  const workHistory = Array.isArray(profile.workHistory) ? profile.workHistory.filter(Boolean) : [];
  tbRenderExperienceSection(workHistory);

  /* Skills tab — supports optional categorized skills
     (profile.skillsCategories: technical/professional/industry),
     falling back to the existing flat comma-separated string. */
  const skillsHasContent = tbRenderSkillsSection(profile);

  /* Education tab — supports optional structured history
     (profile.educationHistory), falling back to the existing flat
     `education` string so every existing profile keeps working
     without modification. */
  const educationItems = tbRenderEducationSection(profile);

  /* Portfolio tab — native, GitHub/repo-data-driven. See
     tbGetPortfolio() for the data-shape handling (new object shape
     + legacy simple-array shape + no-portfolio-at-all). */
  const portfolio = tbGetPortfolio(profile);
  const hasPortfolio = !!(portfolio.featured || portfolio.projects.length);
  tbRenderPortfolioSection(profile);

  /* Links — external destinations (LinkedIn/GitHub/Behance/personal
     site/etc), distinct from the native Portfolio tab above (see
     spec §12). Label generalized from "LinkedIn / Portfolio" to
     avoid implying it's the same thing as the Portfolio tab. */
  const linksEl  = document.getElementById('tp-profile-links');
  const secLinks = document.getElementById('tp-profile-sec-links');
  if (linksEl) {
    linksEl.innerHTML = [
      profile.link    && `<a href="${tbEsc(profile.link)}" target="_blank" rel="noopener noreferrer" class="tb-link-btn">Professional Link ↗</a>`,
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
    contactBtn.textContent = profile._db ? '✉ Send a Message →' : '✉ Send Email →';
    contactBtn.addEventListener('click', () => tbContactCandidate(profile.id));
    actionsEl.appendChild(contactBtn);

    // Mirrors the "Share Job" ghost button on the job detail page
    // (see openJobPage() in script.js) — same style, same
    // WhatsApp-first behavior, reusing tbGetProfileUrl/
    // tbShareProfileWhatsApp so the message format matches the
    // Share Profile dropdown on the talent card exactly.
    const shareBtn = document.createElement('button');
    shareBtn.className   = 'jd-apply-btn jd-apply-btn-ghost';
    shareBtn.textContent = 'Share Profile';
    shareBtn.addEventListener('click', () =>
      tbShareProfileWhatsApp(profile, tbGetProfileUrl(profile.id))
    );
    actionsEl.appendChild(shareBtn);

    const backBtn = document.createElement('button');
    backBtn.className   = 'jd-apply-btn jd-apply-btn-ghost';
    backBtn.textContent = '← Back to Talent Board';
    backBtn.addEventListener('click', tbCloseProfilePage);
    actionsEl.appendChild(backBtn);
  }

  /* Navigate */
  if (typeof GHJSEO !== 'undefined') GHJSEO.applyProfile(profile);
  // Sync the address bar to this profile's canonical URL — pushState
  // for a normal click, replaceState when restoring from a deep
  // link/Back-Forward so we don't stack a duplicate history entry.
  if (typeof GHJRouter !== 'undefined') {
    GHJRouter.setEntityUrl('talent', profile.id, { replace: !!(opts && opts.isRestore) });
  }

  /* ── Section tabs: Overview / Experience / Skills / Education /
     Portfolio — only the ones with real content (see
     js/ghj-detail-nav.js). Links/Document/Contact stay outside
     every panel so they're accessible no matter the active tab. ── */
  const tpTabsAll = [
    { id: 'overview',   label: 'Overview',   icon: TB_ICON.clipboard, has: true }, // hero + hero-details always meaningful
    { id: 'experience', label: 'Experience', icon: TB_ICON.briefcase, has: workHistory.length > 0 },
    { id: 'skills',     label: 'Skills',     icon: TB_ICON.wrench, has: skillsHasContent },
    { id: 'education',  label: 'Education',  icon: TB_ICON.cap, has: educationItems.length > 0 },
    { id: 'portfolio',  label: 'Portfolio',  icon: TB_ICON.palette, has: hasPortfolio },
  ];
  const tpTabs = tpTabsAll.filter(t => t.has);
  if (tpTabs.length && typeof GHJDetailNav !== 'undefined') {
    GHJDetailNav.init({
      type: 'talent',
      entityId: profile.id,
      tabsEl: document.getElementById('tp-tabs'),
      panelsEl: document.getElementById('tp-tab-panels'),
      sections: tpTabs,
      defaultSection: 'overview',
      initialSection: opts && opts.section,
    });
  }

  if (typeof showView === 'function') showView('talent-profile');
}

/* ============================================================
   CLOSE PROFILE PAGE — back to talent board
   ============================================================ */
function tbCloseProfilePage() {
  _tbSelectedProfile = null;
  if (typeof showView === 'function') showView('talent-board');
}

/* ============================================================
   CONTACT CANDIDATE
   ============================================================ */
function tbContactCandidate(id) {
  const profile = TB_PROFILES.find(p => String(p.id) === String(id));
  // Profiles from the database keep their email private: the message goes through GamHub Jobs.
  if (profile && profile._db && window.GHJDashboards) { GHJDashboards.contactTalent(profile); return; }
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
  document.getElementById('tp-direct-success')?.classList.remove('show');

  const btn    = document.getElementById('tp-submit-label')
  const noteEl = document.getElementById('tp-submit-note');
  if (btn)    btn.textContent    = 'Submit via WhatsApp';
  if (noteEl) noteEl.textContent = 'Free · Unlocked by sharing with 5 contacts on WhatsApp';

  if (typeof showView === 'function') showView('talent-post');

  requestAnimationFrame(() => {
    tbInitSkillBlocks();
    tbRestoreDraft();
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

    if (cv.experience && cv.experience.length) {
      const list = document.getElementById('tpp-workhistory-list');
      if (list && list.children.length === 0) {
        cv.experience.forEach(e => {
          if (e.title || e.org) {
            tbAddWorkEntry({
              role: e.title, company: e.org, period: e.duration, description: e.desc,
            });
          }
        });
      }
    }

    if (cv.education && cv.education.length) {
      const list = document.getElementById('tpp-education-list');
      if (list && list.children.length === 0) {
        cv.education.forEach(e => {
          if (e.qualification || e.institution) {
            tbAddEducationEntry({
              degree: e.qualification, institution: e.institution, year: e.year,
            });
          }
        });
      }
    }
  } catch(e) {}
}

/* ============================================================
   DRAFT PERSISTENCE — everything above (plain <input>/<textarea>
   elements present in the initial HTML) survives a refresh "for
   free" because browsers natively restore static form field values
   on reload. Portfolio Project blocks don't get that for free: they
   are created entirely at runtime by tbAddPortfolioProject() and
   start out completely absent from the page, so on a fresh reload
   there's nothing yet for the browser to restore a value onto — the
   block (and whatever was typed into it) is just gone.
   This explicitly saves the whole form — including skills and
   portfolio projects — to localStorage on every change, and restores
   it (rebuilding skill/portfolio blocks from scratch) whenever the
   post form is shown, so the same "survives a refresh" behavior
   users already see elsewhere in the form also applies to Portfolio.
   ============================================================ */
const TB_DRAFT_KEY = 'gamhubjobs_talent_post_draft';
let _tbDraftSaveTimer = null;

/** Lenient portfolio reader for drafts only — unlike tbCollectPortfolio()
 *  (used at submit time) this never validates or errors on an
 *  incomplete block; it just saves back whatever's been typed so far,
 *  including a block with only a title, or only a technology tag. */
function tbCollectDraftPortfolio() {
  return Array.from(document.querySelectorAll('#tpp-portfolio-list .pf-entry')).map(block => ({
    title:        block.querySelector('.pf-title')?.value        || '',
    category:     block.querySelector('.pf-category')?.value     || '',
    role:         block.querySelector('.pf-role')?.value         || '',
    description:  block.querySelector('.pf-description')?.value  || '',
    liveUrl:      block.querySelector('.pf-live-url')?.value     || '',
    githubUrl:    block.querySelector('.pf-github-url')?.value   || '',
    caseStudyUrl: block.querySelector('.pf-casestudy-url')?.value|| '',
    featured:     !!block.querySelector('.pf-featured-check')?.checked,
    technologies: Array.from(block.querySelectorAll('.pf-tech-input')).map(t => t.value || ''),
  })).filter(p =>
    p.title || p.category || p.role || p.description ||
    p.liveUrl || p.githubUrl || p.caseStudyUrl || p.technologies.some(Boolean)
  );
}

function tbSaveDraft() {
  try {
    const formEl = document.getElementById('tp-page-form');
    if (!formEl || formEl.style.display === 'none') return;

    const draft = {
      name:         document.getElementById('tpp-name')?.value        || '',
      title:        document.getElementById('tpp-title')?.value       || '',
      category:     document.getElementById('tpp-category')?.value    || '',
      experience:   document.getElementById('tpp-experience')?.value  || '',
      location:     document.getElementById('tpp-location')?.value    || '',
      availability: document.querySelector('input[name="tpp-avail"]:checked')?.value || '',
      summary:      document.getElementById('tpp-summary')?.value     || '',
      skills:       Array.from(document.querySelectorAll('#tpp-skills-list .skill-name-input')).map(i => i.value || ''),
      workHistory:      tbCollectDraftWorkHistory(),
      educationHistory: tbCollectDraftEducationHistory(),
      portfolio:    tbCollectDraftPortfolio(),
      email:        document.getElementById('tpp-email')?.value       || '',
      phone:        document.getElementById('tpp-phone')?.value       || '',
      link:         document.getElementById('tpp-link')?.value        || '',
      cv_link:      document.getElementById('tpp-cv-link')?.value     || '',
      job_type:     document.querySelector('input[name="tpp-jobtype"]:checked')?.value || '',
      salary:       document.getElementById('tpp-salary')?.value      || '',
      plan:         document.querySelector('#tb-plan-cards .plan-card.selected')?.dataset.plan || '',
    };
    localStorage.setItem(TB_DRAFT_KEY, JSON.stringify(draft));
  } catch(e) {}
}

function tbSaveDraftDebounced() {
  clearTimeout(_tbDraftSaveTimer);
  _tbDraftSaveTimer = setTimeout(tbSaveDraft, 400);
}

function tbClearDraft() {
  try { localStorage.removeItem(TB_DRAFT_KEY); } catch(e) {}
}

/** Rebuilds the form — including skill rows and Portfolio Project
 *  blocks — from a saved draft. Called once when the post form is
 *  shown, before tbAutoFillFromCV() (which only ever fills fields
 *  that are still empty, so it never clobbers a restored draft). */
function tbRestoreDraft() {
  try {
    const raw = localStorage.getItem(TB_DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d) return;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.value = val;
    };
    setVal('tpp-name',       d.name);
    setVal('tpp-title',      d.title);
    setVal('tpp-category',   d.category);
    setVal('tpp-experience', d.experience);
    setVal('tpp-location',   d.location);
    setVal('tpp-summary',    d.summary);
    setVal('tpp-email',      d.email);
    setVal('tpp-phone',      d.phone);
    setVal('tpp-link',       d.link);
    setVal('tpp-cv-link',    d.cv_link);
    setVal('tpp-salary',     d.salary);

    if (d.availability) {
      const radio = document.querySelector(`input[name="tpp-avail"][value="${CSS.escape(d.availability)}"]`);
      if (radio) { radio.checked = true; tbSelectPill(radio); }
    }
    if (d.job_type) {
      const radio = document.querySelector(`input[name="tpp-jobtype"][value="${CSS.escape(d.job_type)}"]`);
      if (radio) { radio.checked = true; tbSelectPill(radio); }
    }
    // Plan card: a click-toggled CSS class, not a native form control,
    // so nothing restores it on refresh unless we do it explicitly here.
    if (d.plan) {
      const card = document.querySelector(`#tb-plan-cards .plan-card[data-plan="${CSS.escape(d.plan)}"]`);
      if (card) selectPlanCard(card, 'talent');
    }

    if (Array.isArray(d.skills) && d.skills.some(Boolean)) {
      const list = document.getElementById('tpp-skills-list');
      if (list) {
        list.innerHTML = '';
        d.skills.forEach(s => tbAddSkill(s));
      }
    }

    if (Array.isArray(d.workHistory) && d.workHistory.length) {
      const list = document.getElementById('tpp-workhistory-list');
      if (list) {
        list.innerHTML = '';
        d.workHistory.forEach(w => tbAddWorkEntry(w));
      }
    }

    if (Array.isArray(d.educationHistory) && d.educationHistory.length) {
      const list = document.getElementById('tpp-education-list');
      if (list) {
        list.innerHTML = '';
        d.educationHistory.forEach(e => tbAddEducationEntry(e));
      }
    }

    if (Array.isArray(d.portfolio) && d.portfolio.length) {
      const list = document.getElementById('tpp-portfolio-list');
      if (list) {
        list.innerHTML = '';
        d.portfolio.forEach(p => tbAddPortfolioProject(p));
      }
    }

    // Char counters reflect the restored values rather than staying at "0 / N".
    tbCharCount('tpp-summary', 'tpp-sum-count', 600);
    document.querySelectorAll('#tpp-portfolio-list .pf-description').forEach(tbPfDescCharCount);
    document.querySelectorAll('#tpp-workhistory-list .wh-description').forEach(tbWhDescCharCount);
  } catch(e) {}
}

// Any change anywhere inside the Talent Profile form — including
// inputs inside dynamically-added skill/portfolio blocks, thanks to
// delegation — re-saves the draft.
document.addEventListener('input',  (e) => { if (e.target.closest?.('#tp-page-form')) tbSaveDraftDebounced(); });
document.addEventListener('change', (e) => { if (e.target.closest?.('#tp-page-form')) tbSaveDraftDebounced(); });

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

/** Same live-counter behavior as tbCharCount, but scoped to a single
 *  Portfolio Project textarea by direct element reference instead of
 *  an id — portfolio project blocks are repeatable (see
 *  tbAddPortfolioProject) and deliberately never carry unique ids, so
 *  the counter is found via the textarea's own .form-group instead. */
function tbPfDescCharCount(textarea) {
  const max     = 1000;
  const val     = textarea.value || '';
  const countEl = textarea.parentElement?.querySelector('.pf-desc-count');
  if (countEl) {
    countEl.textContent = `${val.length} / ${max}`;
    countEl.style.color = val.length > max * 0.9 ? '#EF4444' : 'var(--muted)';
  }
}

function tbWhDescCharCount(textarea) {
  const max     = 600;
  const val     = textarea.value || '';
  const countEl = textarea.parentElement?.querySelector('.wh-desc-count');
  if (countEl) {
    countEl.textContent = `${val.length} / ${max}`;
    countEl.style.color = val.length > max * 0.9 ? '#EF4444' : 'var(--muted)';
  }
}

/* ============================================================
   SUBMIT PROFILE
   ============================================================ */
/** Checks the form and returns the profile, or null after showing what is missing. Used by every way of submitting. */
function tbCollectProfileForm() {
  const name     = document.getElementById('tpp-name')?.value.trim()    || '';
  const title    = document.getElementById('tpp-title')?.value.trim()   || '';
  const category = document.getElementById('tpp-category')?.value       || '';
  const email    = document.getElementById('tpp-email')?.value.trim()   || '';
  const summary  = document.getElementById('tpp-summary')?.value.trim() || '';

  if (!name)                          { ghjInvalid('tpp-name',     'Please enter your full name');            return null; }
  if (!title)                         { ghjInvalid('tpp-title',    'Please enter your professional title');   return null; }
  if (!category)                      { ghjInvalid('tpp-category', 'Please select a profession category');    return null; }
  if (!email || !email.includes('@')) { ghjInvalid('tpp-email',    'Please enter a valid email');             return null; }
  if (summary.length < 80)            { ghjInvalid('tpp-summary',  'Summary must be at least 80 characters (' + summary.length + ' so far)'); return null; }

  // Portfolio is optional, but any project that's been started must
  // at least have a Title and Description before submission.
  const portfolio = tbCollectPortfolio();
  if (portfolio.error) { tbToast(portfolio.error, 'error'); return null; }

  // Work Experience and Education History are both optional, but any
  // entry that's been started must have its required fields filled
  // in before submission (same partial-block rule as Portfolio).
  const workHistoryResult = tbCollectWorkHistory();
  if (workHistoryResult.error) { tbToast(workHistoryResult.error, 'error'); return null; }

  const educationHistoryResult = tbCollectEducationHistory();
  if (educationHistoryResult.error) { tbToast(educationHistoryResult.error, 'error'); return null; }

  const planMeta = tbGetSelectedPlanMeta();
  const plan     = planMeta.plan;

  // ── Rate limit check ── Free-tier weekly/session cap only applies to
  // the Free plan — Premium profiles are paid and are never subject to it.
  if (plan === 'free') {
    const talentSlotsLeft = freeListingCountRemaining('talent');
    if (talentSlotsLeft <= 0) {
      freeListingShowLimitMessage('talent');
      return null;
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
    // Structured history is now the primary source; the flat `education`
    // string is derived from the first entry and kept only for backward
    // compatibility with tbRenderEducationSection()'s fallback path.
    education:        tbSanitize(tbFormatFlatEducation(educationHistoryResult.educationHistory), 200),
    educationHistory: educationHistoryResult.educationHistory,
    workHistory:      workHistoryResult.workHistory,
    email:        tbSanitize(email, 254),
    phone:        tbSanitize(document.getElementById('tpp-phone')?.value.trim()     || '', 30),
    link:         tbSanitizeUrl(document.getElementById('tpp-link')?.value.trim()   || ''),
    cv_link:      tbSanitizeUrl(document.getElementById('tpp-cv-link')?.value.trim()|| ''),
    portfolio:    { featured: portfolio.featured, projects: portfolio.projects },
    job_type:     document.querySelector('input[name="tpp-jobtype"]:checked')?.value || 'Full-Time',
    salary:       tbSanitize(document.getElementById('tpp-salary')?.value.trim()    || '', 80),
    plan:         plan,
    plan_label:   planMeta.label,
    plan_price:   planMeta.price,
    featured:     false,
    approved:     false,
    submitted_at: new Date().toISOString(),
  };

  return payload;
}

function tbSubmitProfile() {
  const payload = tbCollectProfileForm();
  if (!payload) return;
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
  tbClearDraft();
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
  tbToast('Press Send in WhatsApp to finish submitting your profile.', 'gold', 7000);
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

    const pf           = profile.portfolio || { featured: null, projects: [] };
    const pfProjects    = [pf.featured, ...(pf.projects || [])].filter(Boolean);
    const pfCount       = pfProjects.length;
    const pfDetails     = pfProjects.map((p, i) => {
      const lines = [`  ${i + 1}. ${p.title || 'Untitled Project'}${p === pf.featured ? ' (Featured)' : ''}`];
      if (p.category)                lines.push('     Category: '  + p.category);
      if (p.role)                    lines.push('     Role: '      + p.role);
      if (p.description)             lines.push('     Description: ' + p.description);
      if (p.technologies?.length)    lines.push('     Tech: '      + p.technologies.join(', '));
      if (p.liveUrl)                 lines.push('     Live/Portfolio URL: ' + p.liveUrl);
      if (p.githubUrl)                lines.push('     GitHub URL: ' + p.githubUrl);
      if (p.caseStudyUrl)             lines.push('     Case Study URL: ' + p.caseStudyUrl);
      return lines.join('\n');
    }).join('\n\n');
    const portfolioBlock = pfCount > 0
      ? `• ${pfCount} portfolio project${pfCount === 1 ? '' : 's'} submitted:\n${pfDetails}\n• Please attach the corresponding portfolio images/media to this WhatsApp message.`
      : '—';

    const workHistory  = Array.isArray(profile.workHistory) ? profile.workHistory.filter(Boolean) : [];
    const whCount       = workHistory.length;
    const whDetails      = workHistory.map((w, i) => {
      const lines = [`  ${i + 1}. ${w.role || 'Untitled Role'}${w.company ? ' — ' + w.company : ''}${w.period ? ' (' + w.period + ')' : ''}`];
      if (w.description)              lines.push('     Description: ' + w.description);
      if (w.achievements?.length)     lines.push('     Achievements: ' + w.achievements.join('; '));
      return lines.join('\n');
    }).join('\n\n');
    const workHistoryBlock = whCount > 0
      ? `• ${whCount} work experience entr${whCount === 1 ? 'y' : 'ies'} submitted:\n${whDetails}\n• Please attach the corresponding company logo(s) to this WhatsApp message.`
      : '—';

    const educationHistory = Array.isArray(profile.educationHistory) ? profile.educationHistory.filter(Boolean) : [];
    const eduCount           = educationHistory.length;
    const eduDetails          = educationHistory.map((e, i) =>
      `  ${i + 1}. ${e.degree || 'Untitled Qualification'}${e.institution ? ' — ' + e.institution : ''}${e.year ? ', ' + e.year : ''}${e.type ? ' (' + e.type + ')' : ''}`
    ).join('\n');
    const educationBlock = eduCount > 0
      ? `${eduDetails}\n• Please attach the corresponding institution logo(s) to this WhatsApp message.`
      : (profile.education || '—');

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
      '💼 *WORK EXPERIENCE*\n' + workHistoryBlock + '\n\n' +
      '🎓 *EDUCATION*\n'+ educationBlock + '\n\n' +
      '🗂 *PORTFOLIO / WORK SAMPLES*\n' + portfolioBlock + '\n\n' +
      '🕐 Submitted: '  + submittedAt;

    const encoded = encodeURIComponent(msg);
    ghjOpenWhatsAppSubmission('talent', 'https://wa.me/' + TB_ADMIN_WA_NUM + '?text=' + encoded, 'tp-wa-link');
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
  // Reused by the Listing Update Request flow (update-request.js): when
  // this wizard was opened from an update request instead of the normal
  // Post My Profile form, hand control back there instead — see the
  // matching check in tbQaGenerate() below.
  if (window._ghjUpdRedirect && typeof window.ghjUpdHelperCancelled === 'function') {
    window.ghjUpdHelperCancelled();
    return;
  }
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

  // Reused by the Listing Update Request flow (update-request.js): when
  // this wizard was launched from an update request rather than the
  // normal Post My Profile form, the generated text goes back to the
  // update request's own field instead of #tpp-summary — see
  // GHJUpd.launchAiHelper()/returnFromHelper().
  if (window._ghjUpdRedirect && typeof window.ghjUpdReceiveGenerated === 'function') {
    window.ghjUpdReceiveGenerated(text);
    return;
  }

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
   TB PORTFOLIO NOTES QA HELPER
   2-step modal — describe up to two work samples in plain
   language, we assemble it into the "Describe Your Work
   Samples" field.
   ============================================================ */
function tbOpenPortfolioHelper() {
  ['tb-pf-qa-name1','tb-pf-qa-did1','tb-pf-qa-result1',
   'tb-pf-qa-name2','tb-pf-qa-did2','tb-pf-qa-result2'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  showView('portfolio-helper');
  tbPfQaGoTo(1);
}

function tbClosePortfolioQA() {
  // See the matching comment in tbCloseQA() — same redirect handling for
  // the Listing Update Request flow (update-request.js).
  if (window._ghjUpdRedirect && typeof window.ghjUpdHelperCancelled === 'function') {
    window.ghjUpdHelperCancelled();
    return;
  }
  showView('talent-post');
}

function tbPfQaGoTo(step) {
  [1, 2].forEach(n => {
    const el = document.getElementById('tb-pf-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  const firstInput = document.querySelector('#tb-pf-qa-step' + step + ' input');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
}

function tbPfQaDescribeOne(name, did, result) {
  if (!name) return '';
  let s = name;
  if (did)    s += ' — ' + did.trim().replace(/\.$/, '');
  if (result) s += ' (' + result.trim().replace(/\.$/, '') + ')';
  return s;
}

function tbPfQaBuildNotes() {
  const name1   = document.getElementById('tb-pf-qa-name1')?.value.trim()   || '';
  const did1    = document.getElementById('tb-pf-qa-did1')?.value.trim()    || '';
  const result1 = document.getElementById('tb-pf-qa-result1')?.value.trim() || '';
  const name2   = document.getElementById('tb-pf-qa-name2')?.value.trim()   || '';
  const did2    = document.getElementById('tb-pf-qa-did2')?.value.trim()    || '';
  const result2 = document.getElementById('tb-pf-qa-result2')?.value.trim() || '';

  const items = [
    tbPfQaDescribeOne(name1, did1, result1),
    tbPfQaDescribeOne(name2, did2, result2),
  ].filter(Boolean);

  return tbSanitize(items.join('. ') + (items.length ? '.' : ''), 500);
}

async function tbPfQaGenerate() {
  const name1 = document.getElementById('tb-pf-qa-name1')?.value.trim() || '';
  if (!name1) { tbToast('Please name at least one project or work sample', 'error'); return; }

  const text = tbPfQaBuildNotes();

  // See the matching comment in tbQaGenerate() — same redirect handling
  // for the Listing Update Request flow (update-request.js).
  if (window._ghjUpdRedirect && typeof window.ghjUpdReceiveGenerated === 'function') {
    window.ghjUpdReceiveGenerated(text);
    return;
  }

  showView('talent-post');

  const ta = document.getElementById('tpp-portfolio-notes');
  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 12));
  }
  ta.value = text;
  tbCharCount('tpp-portfolio-notes', 'tpp-portfolio-notes-count', 500);

  if (typeof toast === 'function') {
    toast('Description generated ✦ Edit it to make it your own.', 'gold', 4000);
  }
}

/* ============================================================
   TB PORTFOLIO PROJECT DESCRIPTION QA HELPER
   3-step modal, same dedicated-page pattern and progress-dot UI
   as the Summary Assistant (tbOpenSummaryHelper), but tailored to
   a single Portfolio Project block. Portfolio projects are
   repeatable (see tbAddPortfolioProject above) and deliberately
   carry no per-block id, so the target textarea is captured by
   direct element reference (_tbPfDescTarget) at open time rather
   than by id — this lets multiple projects each open their own
   helper without colliding, and the generated text always lands
   back in the exact project that opened it.
   ============================================================ */
let _tbPfDescTarget = null;

function tbOpenPortfolioDescHelper(btn) {
  const block = btn.closest('.pf-entry');
  if (!block) return;
  _tbPfDescTarget = block.querySelector('.pf-description');
  if (!_tbPfDescTarget) return;

  ['pd-qa-what', 'pd-qa-objective', 'pd-qa-contribution', 'pd-qa-responsibilities',
   'pd-qa-tech', 'pd-qa-challenges', 'pd-qa-handled', 'pd-qa-results',
   'pd-qa-achievements'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const title = block.querySelector('.pf-title')?.value.trim() || '';
  const hint  = document.getElementById('pd-qa-project-hint');
  if (hint) hint.textContent = title ? `Answering for “${title}”` : 'Answering for this portfolio project';

  showView('portfolio-desc-helper');
  tbPdQaGoTo(1);
}

function tbClosePortfolioDescQA() {
  // Reused by the Listing Update Request flow (update-request.js): a
  // Portfolio Project block opened from the Update My Profile page's
  // Portfolio section returns there instead of the normal Post My
  // Profile page — detected by direct-reference target instead of
  // window._ghjUpdRedirect, since this helper (unlike the top-level
  // Summary/Portfolio-notes helpers) is opened per-block via closest().
  const back = (_tbPfDescTarget && _tbPfDescTarget.closest('#upd-tal-form')) ? 'update-talent' : 'talent-post';
  showView(back);
  _tbPfDescTarget = null;
}

function tbPdQaGoTo(step) {
  [1, 2, 3].forEach(n => {
    const el = document.getElementById('tb-pd-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  ['tb-pd-qa-d1', 'tb-pd-qa-d2', 'tb-pd-qa-d3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('done', (i + 1) <= step);
  });
  const labels = [
    'Step 1 of 3 — The project',
    'Step 2 of 3 — Your contribution',
    'Step 3 of 3 — Challenges & results',
  ];
  const labelEl = document.getElementById('tb-pd-qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';

  const firstField = document.querySelector('#tb-pd-qa-step' + step + ' input, #tb-pd-qa-step' + step + ' textarea');
  if (firstField) setTimeout(() => firstField.focus(), 50);
}

function tbPdQaBuildDescription() {
  const what           = document.getElementById('pd-qa-what')?.value.trim()           || '';
  const objective       = document.getElementById('pd-qa-objective')?.value.trim()       || '';
  const contribution     = document.getElementById('pd-qa-contribution')?.value.trim()     || '';
  const responsibilities  = document.getElementById('pd-qa-responsibilities')?.value.trim()  || '';
  const tech               = document.getElementById('pd-qa-tech')?.value.trim()               || '';
  const challenges          = document.getElementById('pd-qa-challenges')?.value.trim()          || '';
  const handled              = document.getElementById('pd-qa-handled')?.value.trim()              || '';
  const results                = document.getElementById('pd-qa-results')?.value.trim()                || '';
  const achievements            = document.getElementById('pd-qa-achievements')?.value.trim()            || '';

  const strip = s => s.replace(/\.$/, '');
  const cap   = s => s.charAt(0).toUpperCase() + s.slice(1);
  const parts = [];

  if (what)      parts.push(cap(strip(what)) + '.');
  if (objective) parts.push(`The goal was to ${strip(objective).toLowerCase()}.`);

  if (contribution && responsibilities) {
    parts.push(`I ${strip(contribution).toLowerCase()}, taking responsibility for ${strip(responsibilities).toLowerCase()}.`);
  } else if (contribution) {
    parts.push(`I ${strip(contribution).toLowerCase()}.`);
  } else if (responsibilities) {
    parts.push(`My responsibilities included ${strip(responsibilities).toLowerCase()}.`);
  }

  if (tech) parts.push(`This was delivered using ${tech}.`);

  if (challenges && handled) {
    parts.push(`A key challenge was ${strip(challenges).toLowerCase()}, which I addressed by ${strip(handled).toLowerCase()}.`);
  } else if (challenges) {
    parts.push(`A key challenge was ${strip(challenges).toLowerCase()}.`);
  } else if (handled) {
    parts.push(cap(strip(handled)) + '.');
  }

  if (results)       parts.push(`As a result, ${strip(results).toLowerCase()}.`);
  if (achievements)  parts.push(cap(strip(achievements)) + '.');

  return parts.join(' ').trim();
}

async function tbPdQaGenerate() {
  const what = document.getElementById('pd-qa-what')?.value.trim() || '';
  if (!what) { tbToast('Please describe what the project was', 'error'); return; }

  const text = tbSanitize(tbPdQaBuildDescription(), 1000);
  const ta = _tbPfDescTarget;

  // See the matching comment in tbClosePortfolioDescQA() above.
  showView((ta && ta.closest('#upd-tal-form')) ? 'update-talent' : 'talent-post');

  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 12));
  }
  ta.value = text;
  tbPfDescCharCount(ta);

  if (typeof toast === 'function') {
    toast('Description generated ✦ Edit it to make it your own.', 'gold', 4000);
  }
  _tbPfDescTarget = null;
}

/* ============================================================
   TB WORK EXPERIENCE DESCRIPTION QA HELPER
   3-step modal, same dedicated-page pattern and progress-dot UI
   as the Portfolio Project Description Assistant above
   (tbOpenPortfolioDescHelper), but tailored to a single Work
   Experience block's role description. Work History entries are
   repeatable (see tbAddWorkEntry above) and deliberately carry no
   per-block id, so the target textarea is captured by direct
   element reference (_tbWhDescTarget) at open time rather than by
   id — this lets multiple entries each open their own helper
   without colliding, and the generated text always lands back in
   the exact entry that opened it.
   ============================================================ */
let _tbWhDescTarget = null;

function tbOpenWorkDescHelper(btn) {
  const block = btn.closest('.wh-entry');
  if (!block) return;
  _tbWhDescTarget = block.querySelector('.wh-description');
  if (!_tbWhDescTarget) return;

  ['wd-qa-did', 'wd-qa-responsibilities', 'wd-qa-tools', 'wd-qa-scope',
   'wd-qa-challenges', 'wd-qa-handled', 'wd-qa-results'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const role    = block.querySelector('.wh-role')?.value.trim()    || '';
  const company = block.querySelector('.wh-company')?.value.trim() || '';
  const hint    = document.getElementById('wd-qa-role-hint');
  if (hint) hint.textContent = (role || company)
    ? `Answering for “${[role, company].filter(Boolean).join(' at ')}”`
    : 'Answering for this work experience entry';

  showView('work-desc-helper');
  tbWdQaGoTo(1);
}

function tbCloseWorkDescQA() {
  // See the matching comment in tbClosePortfolioDescQA() above — same
  // direct-reference redirect handling for the Listing Update Request
  // flow (update-request.js).
  const back = (_tbWhDescTarget && _tbWhDescTarget.closest('#upd-tal-form')) ? 'update-talent' : 'talent-post';
  showView(back);
  _tbWhDescTarget = null;
}

function tbWdQaGoTo(step) {
  [1, 2, 3].forEach(n => {
    const el = document.getElementById('tb-wd-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  ['tb-wd-qa-d1', 'tb-wd-qa-d2', 'tb-wd-qa-d3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('done', (i + 1) <= step);
  });
  const labels = [
    'Step 1 of 3 — Your role',
    'Step 2 of 3 — Tools & scope',
    'Step 3 of 3 — Challenges & results',
  ];
  const labelEl = document.getElementById('tb-wd-qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';

  const firstField = document.querySelector('#tb-wd-qa-step' + step + ' input, #tb-wd-qa-step' + step + ' textarea');
  if (firstField) setTimeout(() => firstField.focus(), 50);
}

function tbWdQaBuildDescription() {
  const did             = document.getElementById('wd-qa-did')?.value.trim()             || '';
  const responsibilities = document.getElementById('wd-qa-responsibilities')?.value.trim() || '';
  const tools             = document.getElementById('wd-qa-tools')?.value.trim()             || '';
  const scope               = document.getElementById('wd-qa-scope')?.value.trim()               || '';
  const challenges            = document.getElementById('wd-qa-challenges')?.value.trim()            || '';
  const handled                 = document.getElementById('wd-qa-handled')?.value.trim()                || '';
  const results                   = document.getElementById('wd-qa-results')?.value.trim()                  || '';

  const strip = s => s.replace(/\.$/, '');
  const cap   = s => s.charAt(0).toUpperCase() + s.slice(1);
  const parts = [];

  if (did)              parts.push(cap(strip(did)) + '.');
  if (responsibilities) parts.push(`Responsible for ${strip(responsibilities).toLowerCase()}.`);
  if (tools)            parts.push(`Worked with ${tools}.`);
  if (scope)            parts.push(cap(strip(scope)) + '.');

  if (challenges && handled) {
    parts.push(`A key challenge was ${strip(challenges).toLowerCase()}, which I addressed by ${strip(handled).toLowerCase()}.`);
  } else if (challenges) {
    parts.push(`A key challenge was ${strip(challenges).toLowerCase()}.`);
  } else if (handled) {
    parts.push(cap(strip(handled)) + '.');
  }

  if (results) parts.push(`As a result, ${strip(results).toLowerCase()}.`);

  return parts.join(' ').trim();
}

async function tbWdQaGenerate() {
  const did = document.getElementById('wd-qa-did')?.value.trim() || '';
  if (!did) { tbToast('Please describe what you did in this role', 'error'); return; }

  const text = tbSanitize(tbWdQaBuildDescription(), 600);
  const ta = _tbWhDescTarget;

  // See the matching comment in tbCloseWorkDescQA() above.
  showView((ta && ta.closest('#upd-tal-form')) ? 'update-talent' : 'talent-post');

  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 12));
  }
  ta.value = text;
  tbWhDescCharCount(ta);

  if (typeof toast === 'function') {
    toast('Description generated ✦ Edit it to make it your own.', 'gold', 4000);
  }
  _tbWhDescTarget = null;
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
/* ============================================================
   EXPERIENCE / SKILLS / EDUCATION TAB RENDERERS
   Generic — never reference a specific talent's name or data.
   Each accepts already-curated data from talent-board-data.js and
   falls back cleanly when the optional structured field is absent,
   so every existing profile keeps working unmodified.
   ============================================================ */

/** Company logo (or clean fallback) for a work-history entry.
 *  Accepts both local asset paths ('/assets/logos/...') and
 *  external URLs ('https://...') — both render through this same
 *  <img> markup, no separate handling needed. If `logo` is empty/
 *  missing, or the image fails to load, a generic briefcase icon
 *  is shown instead (never a broken-image icon). Company name is
 *  used as the alt text for accessibility. Shares the .tb-edu-logo*
 *  frame styling with the Education tab so both tabs stay visually
 *  consistent. */
function tbWorkLogoHTML(entry) {
  const logo = (entry && entry.logo || '').trim();
  const alt = tbEsc(entry && entry.company || 'Company');
  const fallback = `<div class="tb-edu-logo-fallback"><span class="tb-edu-logo-fallback-icon">${TB_ICON.briefcase}</span></div>`;
  if (!logo) return `<div class="tb-edu-logo">${fallback}</div>`;
  return `
    <div class="tb-edu-logo">
      <img src="${tbEsc(logo)}" alt="${alt}" loading="lazy"
        onerror="this.style.display='none'; var f=this.nextElementSibling; if (f) f.style.display='flex';">
      <div class="tb-edu-logo-fallback" style="display:none">
        <span class="tb-edu-logo-fallback-icon">${TB_ICON.briefcase}</span>
      </div>
    </div>
  `;
}

/** Experience tab — structured work history (profile.workHistory:
 *  [{role,company,period,description,achievements,logo}]).
 *  Tab itself is only shown when this returns non-empty content
 *  upstream in tbOpenProfilePage(); years-of-experience already
 *  appears in the Overview grid, so there's nothing to duplicate
 *  when a profile has no structured history. Each entry may carry
 *  its own `logo` (local asset path or external URL) — rendered
 *  beside that entry via tbWorkLogoHTML(), with a clean fallback
 *  icon when absent. */
function tbRenderExperienceSection(workHistory) {
  const el = document.getElementById('tp-profile-experience');
  if (!el) return;
  if (!workHistory.length) { el.innerHTML = ''; return; }
  el.innerHTML = workHistory.map(w => `
    <div class="jd-detail-item tb-edu-item" style="margin-bottom:14px">
      ${tbWorkLogoHTML(w)}
      <div class="tb-edu-item-body">
        ${w.period ? `<div class="jd-detail-label">${tbEsc(w.period)}</div>` : ''}
        <div class="jd-detail-value" style="font-weight:700">
          ${tbEsc(w.role || '')}${w.company ? ' · ' + tbEsc(w.company) : ''}
        </div>
        ${w.description ? `<div style="font-size:13px;color:var(--text2);margin-top:6px;line-height:1.6">${tbEsc(w.description)}</div>` : ''}
        ${Array.isArray(w.achievements) && w.achievements.length ? `
          <div style="margin-top:8px">
            ${w.achievements.filter(Boolean).map(a => `<div class="jd-list-item"><span class="jd-list-bullet">✦</span><span>${tbEsc(a)}</span></div>`).join('')}
          </div>` : ''}
      </div>
    </div>
  `).join('');
}

/** Skills tab — supports optional categorized skills
 *  (profile.skillsCategories: {technical,professional,industry}),
 *  falling back to the existing flat comma-separated `skills`
 *  string. Returns true/false so the caller knows whether the
 *  Skills tab has anything to show. */
function tbRenderSkillsSection(profile) {
  const el = document.getElementById('tp-profile-skills');
  if (!el) return false;

  const cats = (profile.skillsCategories && typeof profile.skillsCategories === 'object')
    ? profile.skillsCategories : null;
  const groups = cats ? [
    { label: 'Technical Skills',    items: cats.technical },
    { label: 'Professional Skills', items: cats.professional },
    { label: 'Industry Skills',     items: cats.industry },
  ].filter(g => Array.isArray(g.items) && g.items.length) : [];

  if (groups.length) {
    el.innerHTML = groups.map(g => `
      <div style="margin-bottom:16px">
        <div class="jd-detail-label" style="margin-bottom:8px">${tbEsc(g.label)}</div>
        <div class="tb-skills-wrap">${g.items.map(s => `<span class="tb-skill-tag">${tbEsc(s)}</span>`).join('')}</div>
      </div>
    `).join('');
    return true;
  }

  const skills = (profile.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  el.innerHTML = skills.length ? `<div class="tb-skills-wrap">${skills.map(s => `<span class="tb-skill-tag">${tbEsc(s)}</span>`).join('')}</div>` : '';
  return skills.length > 0;
}

/** Institution logo (or clean fallback) for an education entry.
 *  Accepts both local asset paths ('/assets/logos/...') and
 *  external URLs ('https://...') — both render through this same
 *  <img> markup, no separate handling needed. If `logo` is empty/
 *  missing, or the image fails to load, a generic education icon
 *  is shown instead (never a broken-image icon). Institution name
 *  is used as the alt text for accessibility. */
function tbEducationLogoHTML(entry) {
  const logo = (entry && entry.logo || '').trim();
  const alt = tbEsc(entry && entry.institution || 'Institution');
  const fallback = `<div class="tb-edu-logo-fallback"><span class="tb-edu-logo-fallback-icon">${TB_ICON.cap}</span></div>`;
  if (!logo) return `<div class="tb-edu-logo">${fallback}</div>`;
  return `
    <div class="tb-edu-logo">
      <img src="${tbEsc(logo)}" alt="${alt}" loading="lazy"
        onerror="this.style.display='none'; var f=this.nextElementSibling; if (f) f.style.display='flex';">
      <div class="tb-edu-logo-fallback" style="display:none">
        <span class="tb-edu-logo-fallback-icon">${TB_ICON.cap}</span>
      </div>
    </div>
  `;
}

/** Education tab — supports optional structured history
 *  (profile.educationHistory: [{degree,institution,year,type,logo}]),
 *  falling back to the existing flat `education` string as a
 *  single item so every existing profile keeps working unmodified.
 *  Each entry may carry its own `logo` (local asset path or
 *  external URL) — rendered beside that entry via
 *  tbEducationLogoHTML(), with a clean fallback icon when absent.
 *  Returns the resolved items array (caller uses its length to
 *  decide whether the tab exists). */
function tbRenderEducationSection(profile) {
  const el = document.getElementById('tp-profile-education');
  const items = (Array.isArray(profile.educationHistory) && profile.educationHistory.length)
    ? profile.educationHistory.filter(Boolean)
    : (profile.education ? [{ degree: profile.education }] : []);
  if (el) {
    el.innerHTML = items.map(e => `
      <div class="jd-detail-item tb-edu-item" style="margin-bottom:12px">
        ${tbEducationLogoHTML(e)}
        <div class="tb-edu-item-body">
          <div class="jd-detail-value" style="font-weight:700">${tbEsc(e.degree || '')}${e.type ? ' <span style="font-weight:400;color:var(--text2)">· ' + tbEsc(e.type) + '</span>' : ''}</div>
          ${(e.institution || e.year) ? `<div style="font-size:13px;color:var(--text2);margin-top:2px">${[e.institution, e.year].filter(Boolean).map(tbEsc).join(' · ')}</div>` : ''}
        </div>
      </div>
    `).join('');
  }
  return items;
}

/* ============================================================
   PORTFOLIO — native, GitHub/repo-data-driven work samples.
   Renders profile.portfolio (see data-model docs above
   tbOpenProfilePage()); never generates placeholder projects.
   Generic terminology throughout ("Project" / "Work Sample" /
   "Case Study") so it fits any profession, not just developers.
   ============================================================ */

/** Normalizes profile.portfolio into { featured, projects }.
 *  Supports the current object shape ({featured, projects}), the
 *  older simple-array shape (a flat list of {title,url,description}
 *  links — treated as plain projects, no featured), and every
 *  "nothing added yet" form (undefined / null / {} / {projects:[]}).
 *  URLs are validated through tbSanitizeUrl() (https/http only —
 *  blocks javascript: and other unsafe schemes). */
function tbGetPortfolio(profile) {
  const raw = profile && profile.portfolio;
  if (!raw) return { featured: null, projects: [] };

  const normalize = (p, fallbackId) => {
    if (!p) return null;
    const image = p.image || (Array.isArray(p.images) && p.images[0]) || '';
    return {
      id: p.id || fallbackId,
      title: p.title || 'Project',
      category: p.category || '',
      description: p.description || '',
      role: p.role || '',
      technologies: Array.isArray(p.technologies) ? p.technologies.filter(Boolean) : [],
      images: Array.isArray(p.images) && p.images.length ? p.images.filter(Boolean) : (image ? [image] : []),
      liveUrl: tbSanitizeUrl(p.liveUrl || p.url || ''),
      githubUrl: tbSanitizeUrl(p.githubUrl || ''),
      caseStudyUrl: tbSanitizeUrl(p.caseStudyUrl || ''),
    };
  };

  if (Array.isArray(raw)) {
    // Legacy shape: a flat list of simple {title,url,description}
    // links. No featured concept existed in that shape.
    return { featured: null, projects: raw.map((p, i) => normalize(p, 'legacy-' + i)).filter(Boolean) };
  }
  if (typeof raw !== 'object') return { featured: null, projects: [] };

  const featured = raw.featured ? normalize(raw.featured, 'featured') : null;
  const projects = Array.isArray(raw.projects) ? raw.projects.map((p, i) => normalize(p, 'project-' + i)).filter(Boolean) : [];
  return { featured, projects };
}

/** Image (or clean fallback) for a project card/featured card/
 *  detail view. Never shows a broken image or a stock photo —
 *  onerror swaps to the same fallback used when there's no image
 *  at all. */
function tbPortfolioMediaHTML(project, wrapperClass, profileId) {
  const img = project.images && project.images[0];
  const fallback = `<div class="ghj-pf-card-fallback"><span class="ghj-pf-card-fallback-icon">${TB_ICON.folder}</span><span>Work Sample</span></div>`;
  if (!img) return `<div class="${wrapperClass}">${fallback}</div>`;
  return `
    <div class="${wrapperClass}">
      <img src="${tbEsc(img)}" alt="${tbEsc(project.title)}" loading="lazy"
        class="ghj-lightbox-trigger" data-ghj-lightbox="${tbEsc(img)}" data-ghj-lightbox-caption="${tbEsc(project.title)}"
        data-ghj-lightbox-group="portfolio-${tbEsc(profileId || '')}"
        onerror="this.style.display='none'; var f=this.nextElementSibling; if (f) f.style.display='flex';">
      <div class="ghj-pf-card-fallback" style="display:none">
        <span class="ghj-pf-card-fallback-icon">${TB_ICON.folder}</span><span>Work Sample</span>
      </div>
    </div>
  `;
}

function tbPortfolioTechRow(project) {
  if (!project.role && !project.technologies.length) return '';
  return `
    <div class="ghj-pf-meta-row">
      ${project.role ? `<div class="ghj-pf-meta-block"><div class="ghj-pf-meta-label">Role</div><div class="ghj-pf-meta-value">${tbEsc(project.role)}</div></div>` : ''}
      ${project.technologies.length ? `<div class="ghj-pf-meta-block"><div class="ghj-pf-meta-label">Technologies</div><div class="ghj-pf-tech-list">${project.technologies.map(t => `<span class="ghj-pf-tech-tag">${tbEsc(t)}</span>`).join('')}</div></div>` : ''}
    </div>
  `;
}

/** Renders the Portfolio tab's grid view: Featured Project (if any)
 *  + a responsive grid of the rest. Empty-state text (no fake
 *  projects, no broken cards) when a profile has none. */
function tbRenderPortfolioSection(profile) {
  const el = document.getElementById('tp-profile-portfolio');
  if (!el) return;
  const { featured, projects } = tbGetPortfolio(profile);

  if (!featured && !projects.length) {
    el.innerHTML = `<div class="ghj-portfolio-empty">This talent hasn't added work samples yet.</div>`;
    return;
  }

  let html = '';
  if (featured) {
    html += `
      <div class="ghj-pf-featured-label">Featured Project</div>
      <div class="ghj-pf-featured-card" data-ghj-project="featured" role="button" tabindex="0" aria-label="View project: ${tbEsc(featured.title)}">
        ${tbPortfolioMediaHTML(featured, 'ghj-pf-featured-media', profile.id)}
        <div class="ghj-pf-featured-body">
          ${featured.category ? `<div class="ghj-pf-featured-cat">${tbEsc(featured.category)}</div>` : ''}
          <h4 class="ghj-pf-featured-title">${tbEsc(featured.title)}</h4>
          ${featured.description ? `<p class="ghj-pf-featured-desc">${tbEsc(featured.description)}</p>` : ''}
          ${tbPortfolioTechRow(featured)}
          <span class="ghj-pf-card-link" aria-hidden="true">View Project →</span>
        </div>
      </div>
    `;
  }
  if (projects.length) {
    html += `<div class="ghj-pf-grid-label">${featured ? 'Other Projects' : 'Projects'}</div><div class="ghj-pf-grid">`;
    html += projects.map(p => `
      <div class="ghj-pf-card" data-ghj-project="${tbEsc(p.id)}" role="button" tabindex="0" aria-label="View project: ${tbEsc(p.title)}">
        ${tbPortfolioMediaHTML(p, 'ghj-pf-card-media', profile.id)}
        <div class="ghj-pf-card-body">
          ${p.category ? `<div class="ghj-pf-card-cat">${tbEsc(p.category)}</div>` : ''}
          <div class="ghj-pf-card-title">${tbEsc(p.title)}</div>
          ${p.description ? `<div class="ghj-pf-card-desc">${tbEsc(p.description)}</div>` : ''}
          <span class="ghj-pf-card-link" aria-hidden="true">View Project →</span>
        </div>
      </div>
    `).join('');
    html += `</div>`;
  }
  el.innerHTML = html;
}

/** Renders a single project's dedicated detail view in place of the
 *  grid — "avoid an unnecessary modal", per spec — with a Back
 *  control and a Contact Talent CTA. Only renders link buttons for
 *  URLs that actually exist. */
function tbRenderProjectDetailHTML(profile, project) {
  const links = [
    project.liveUrl     && { label: 'Live Demo →',  url: project.liveUrl },
    project.githubUrl    && { label: 'GitHub →',     url: project.githubUrl },
    project.caseStudyUrl && { label: 'Case Study →', url: project.caseStudyUrl },
  ].filter(Boolean);

  return `
    <button type="button" class="ghj-pd-back">← Back to Portfolio</button>
    ${tbPortfolioMediaHTML(project, 'ghj-pd-media', profile.id)}
    ${project.category ? `<div class="ghj-pd-cat">${tbEsc(project.category)}</div>` : ''}
    <h3 class="ghj-pd-title">${tbEsc(project.title)}</h3>
    <p class="ghj-pd-by">${tbEsc(profile.name || '')}${profile.title ? ' · ' + tbEsc(profile.title) : ''}</p>
    ${project.description ? `<p class="ghj-pd-desc">${tbEsc(project.description)}</p>` : ''}
    ${tbPortfolioTechRow(project)}
    ${links.length ? `
      <div class="ghj-pd-links">
        ${links.map(l => `<a href="${tbEsc(l.url)}" target="_blank" rel="noopener noreferrer" class="jd-apply-btn jd-apply-btn-ghost">${tbEsc(l.label)}</a>`).join('')}
      </div>
    ` : ''}
    <section class="jd-section jd-section-apply" style="margin-top:24px">
      <h3 class="jd-section-title"><span class="jd-section-icon">${TB_ICON.rocket}</span> Interested in working with this talent?</h3>
      <div class="jd-apply-actions">
        <button type="button" class="jd-apply-btn jd-apply-btn-primary" data-ghj-pd-contact>Contact Talent →</button>
      </div>
    </section>
  `;
}

function tbShowProjectDetail(profile, project) {
  const el = document.getElementById('tp-profile-portfolio');
  if (!el || !project) return;
  el.innerHTML = tbRenderProjectDetailHTML(profile, project);
  el.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/* Single delegated listener for all Portfolio-tab interactions
   (View Project / Back to Portfolio / Contact Talent) — attached
   once, survives every innerHTML rebuild of the panel, so nothing
   needs re-wiring after switching between the grid and a project's
   detail view. */
document.addEventListener('click', (e) => {
  const panel = document.getElementById('tp-profile-portfolio');
  if (!panel || !panel.contains(e.target)) return;

  const projectBtn = e.target.closest('[data-ghj-project]');
  if (projectBtn) {
    if (!_tbSelectedProfile) return;
    const { featured, projects } = tbGetPortfolio(_tbSelectedProfile);
    const key = projectBtn.dataset.ghjProject;
    const project = key === 'featured' ? featured : projects.find(p => p.id === key);
    if (project) tbShowProjectDetail(_tbSelectedProfile, project);
    return;
  }
  if (e.target.closest('.ghj-pd-back')) {
    if (_tbSelectedProfile) tbRenderPortfolioSection(_tbSelectedProfile);
    return;
  }
  if (e.target.closest('[data-ghj-pd-contact]')) {
    if (_tbSelectedProfile) tbContactCandidate(_tbSelectedProfile.id);
  }
});

/* Keyboard support — the featured/grid project cards are whole-card
   clickable via [data-ghj-project] (role="button", tabindex="0"), so
   Enter/Space need to trigger the same behavior as a click. */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const panel = document.getElementById('tp-profile-portfolio');
  if (!panel || !panel.contains(e.target)) return;
  const card = e.target.closest('[data-ghj-project]');
  if (!card) return;
  e.preventDefault();
  card.click();
});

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
  return (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getEntityUrl('talent', profileId)
    : window.location.origin + '/talent/' + encodeURIComponent(profileId);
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

/** Share profile via LinkedIn */
function tbShareProfileLinkedIn(profile, profileUrl) {
  const url = encodeURIComponent(profileUrl);
  window.open(
    'https://www.linkedin.com/sharing/share-offsite/?url=' + url,
    '_blank', 'noopener,noreferrer,width=600,height=500'
  );
}

/** Share profile via X / Twitter */
function tbShareProfileTwitter(profile, profileUrl) {
  const text = encodeURIComponent(
    '🌟 ' + profile.name + ' — ' + profile.title + ' | check out this talent profile!'
  );
  const url = encodeURIComponent(profileUrl);
  window.open(
    'https://twitter.com/intent/tweet?text=' + text + '&url=' + url,
    '_blank', 'noopener,noreferrer,width=600,height=400'
  );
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

  /* Profile deep link handling is now centralized in script.js's
     ghjOpenEntityFromRoute() via GHJRouter — see js/ghj-router.js.
     It covers both the canonical /talent/<id> path and the legacy
     ?profile=<id> query link, on initial load AND browser
     Back/Forward, without stripping the URL after opening (the
     old per-file handler this replaced did, which is why a
     refresh on a shared profile link used to lose the profile). */

});
