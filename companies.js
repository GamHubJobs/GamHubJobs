/* ============================================================
   COMPANIES PLATFORM
   companies.js

   Built around the existing GamHub Jobs architecture:
     - Companies live in companyListings (companies-data.js), the
       single source of truth for company info. Jobs live in
       jobListings (job-listings-data.js) and reference a company
       by companyId — never duplicated into a second company
       database. See getCompanies().
     - Company job cards reuse the exact same createJobCard()/
       openJobPage()/applyNowEmail() functions as the Job Search
       page (script.js) — same full-page job details, Apply Now,
       Share, mobile behavior, everything.
     - Company logos reuse the existing getCompanyLogoHTML() helper
       and assets/logos/ convention — no second logo system.
     - The Free + Premium Company Listing plan cards reuse the exact
       same .plan-cards/.plan-card markup, selectPlanCard()/
       FREE_LISTING_RULES rate limiter, and WhatsApp pre-filled
       message pattern as Premium Job Listings — see
       "COMPANY LISTING PLANS" below and the source-of-truth pricing
       note there.
     - Deep links follow the existing ?job=<id> pattern with a new
       ?company=<id> equivalent.
     - Analytics reuse the existing _gtag() helper — no second
       analytics system.

   ── "Active jobs" note ──────────────────────────────────────
   The Job Search page (script.js: initJobSearchView(), renderJobs())
   shows every entry in JOB_LISTINGS with no deadline/status
   filtering — `deadline` is display-only text there, never checked
   against today's date (the only place JOB_LISTINGS IS filtered by
   deadline is ghjGetActiveJobs() in unlock-share-feature.js, which
   only picks a job to feature in the "share on WhatsApp" message —
   unrelated to what's shown on the Job Search page itself). Per the
   "respect existing logic, don't invent a conflicting definition"
   rule, a company's Open Positions list mirrors the Job Search page:
   every JOB_LISTINGS entry for that company is shown.
   ============================================================ */

/* ============================================================
   DATA — companies come straight from companyListings
   (companies-data.js), the single source of truth. Jobs are
   attached from JOB_LISTINGS (job-listings-data.js, itself
   built from jobListings + companyListings) by matching
   job.companyId === company.id — no data is duplicated between
   the two arrays.
   ============================================================ */
function getCompanies() {
  const companies = (typeof companyListings !== 'undefined') ? companyListings : [];
  const jobs = ghjOpenJobs();

  const merged = companies.map(c => Object.assign({}, c, {
    jobs: jobs.filter(job => job.companyId === c.id || (c._db && job._db && job._db.companyId === c._db.id)),
  }));

  // Featured (paid) companies surface first, same principle as the
  // "Featured" tag createJobCard() shows for job.plan === 'premium'.
  return merged.sort((a, b) => {
    if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

function getCompanyById(id) {
  return getCompanies().find(c => c.id === id) || null;
}

/* ============================================================
   COMPANIES DIRECTORY — search, filter, cards
   ============================================================ */
/* Line icons for this file's UI templates (inline SVG). Message text
   (WhatsApp) and CV content deliberately keep their emoji. */
const CO_ICON = {
  pin: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  building: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/></svg>',
  note: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/></svg>',
  briefcase: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  gift: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="4" x="3" y="8" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>',
  globe: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  phone: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
};

let _coSearchTrackTimer = null;

function filterCompanies() {
  const kw       = (document.getElementById('co-keyword')?.value || '').toLowerCase().trim();
  const industry = document.getElementById('co-industry')?.value || '';
  const location = document.getElementById('co-location')?.value || '';
  const openOnly = document.getElementById('co-open-only')?.checked || false;

  const filtered = getCompanies().filter(c => {
    const inText     = !kw ||
      c.name.toLowerCase().includes(kw) ||
      (c.industry || '').toLowerCase().includes(kw) ||
      (c.location || '').toLowerCase().includes(kw);
    const inIndustry = !industry || c.industry === industry;
    const inLocation = !location || c.location === location;
    const hasJobs     = !openOnly || c.jobs.length > 0;
    return inText && inIndustry && inLocation && hasJobs;
  });

  renderCompanyDirectory(filtered);

  clearTimeout(_coSearchTrackTimer);
  if (kw || industry || location || openOnly) {
    _coSearchTrackTimer = setTimeout(() => {
      trackCompanySearched(kw, industry, location, filtered.length);
    }, 800);
  }
}

function renderCompanyDirectory(list) {
  const grid  = document.getElementById('co-grid');
  const empty = document.getElementById('co-empty');
  const meta  = document.getElementById('co-result-meta');
  if (!grid) return;

  const total = getCompanies().length;
  grid.innerHTML = '';

  if (!list.length) {
    grid.style.display = 'none';
    if (empty) empty.style.display = '';
    if (meta) meta.innerHTML = 'Showing <strong>0</strong> companies';
    return;
  }

  grid.style.display = '';
  if (empty) empty.style.display = 'none';
  if (meta) meta.innerHTML = 'Showing <strong>' + list.length + '</strong> of <strong>' + total + '</strong> companies';

  list.forEach(company => grid.appendChild(createCompanyCard(company)));
}

function createCompanyCard(company) {
  const card = document.createElement('div');
  card.className = 'co-card';

  const logoHTML = company.logo
    ? '<img class="js-logo ghj-lightbox-trigger" src="' + escHtml(company.logo) + '" alt="' + escHtml(company.name) + ' logo" loading="lazy" data-company="' + escHtml(company.name) + '" onerror="coLogoFailed(this, 56)">'
    : getCompanyLogoHTML(company.name, 56, 'js-logo');

  const jobCount = company.jobs.length;
  const badgeHTML = jobCount > 0
    ? '<span class="co-badge co-badge-open">' + jobCount + ' Open Position' + (jobCount === 1 ? '' : 's') + '</span>'
    : '<span class="co-badge co-badge-closed">No Open Positions</span>';

  card.innerHTML =
    (company.featured ? '<span class="js-featured-tag">Featured</span>' : '') +
    '<div class="co-card-head">' +
      logoHTML +
      '<div class="co-card-title-wrap">' +
        '<h3 class="co-card-name">' + escHtml(company.name) + '</h3>' +
        (company.industry ? '<p class="co-card-industry">' + escHtml(company.industry) + '</p>' : '') +
      '</div>' +
    '</div>' +
    (company.location ? '<div class="co-card-loc">' + CO_ICON.pin + ' ' + escHtml(company.location) + '</div>' : '') +
    (company.description ? '<p class="co-card-desc">' + escHtml(company.description) + '</p>' : '') +
    '<div class="co-card-footer">' +
      badgeHTML +
      '<button class="btn btn-outline btn-sm co-card-btn">View company</button>' +
    '</div>';

  card.style.cursor = 'pointer';
  card.addEventListener('click', () => openCompanyProfile(company.id));

  return card;
}

/* ============================================================
   COMPANY PROFILE — full page
   ============================================================ */
let _selectedCompanyId = null;

function getCompanyUrl(company) {
  return (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getEntityUrl('company', company.id)
    : window.location.origin + '/company/' + encodeURIComponent(company.id);
}

function openCompanyProfile(companyId, opts) {
  const company = getCompanyById(companyId);
  if (!company) {
    showView('companies');
    if (window.GHJFeedback) GHJFeedback.unavailable('company');
    else toast('Company not found — showing all companies.', 'default', 4000);
    if (typeof GHJRouter !== 'undefined') GHJRouter.clearEntityUrl();
    return;
  }

  _selectedCompanyId = company.id;
  trackCompanyProfileOpened(company.name);

  document.getElementById('cop-logo').innerHTML = company.logo
    ? '<img class="js-logo ghj-lightbox-trigger" src="' + escHtml(company.logo) + '" alt="' + escHtml(company.name) + ' logo" loading="lazy" data-company="' + escHtml(company.name) + '" onerror="coLogoFailed(this, 64)">'
    : getCompanyLogoHTML(company.name, 64, 'js-logo');
  document.getElementById('cop-name').textContent = company.name;
  document.getElementById('cop-tagline').textContent = company.industry
    ? company.industry + (company.location ? ' · ' + company.location : '')
    : (company.location || '');

  const chips = [];
  if (company.featured) chips.push('<span class="jd-chip" style="background:linear-gradient(135deg,var(--gold-fill),var(--gold-fill2));color:#111827;border:none;font-weight:800">Featured</span>');
  if (company.industry) chips.push('<span class="jd-chip">' + escHtml(company.industry) + '</span>');
  if (company.location) chips.push('<span class="jd-chip">' + CO_ICON.pin + ' ' + escHtml(company.location) + '</span>');
  chips.push('<span class="jd-chip">' + company.jobs.length + ' Open Position' + (company.jobs.length === 1 ? '' : 's') + '</span>');
  document.getElementById('cop-chips').innerHTML = chips.join('');

  const actionsEl = document.getElementById('cop-actions');
  actionsEl.innerHTML = '';
  if (company.website) {
    const websiteBtn = document.createElement('a');
    websiteBtn.className = 'jd-apply-btn jd-apply-btn-primary';
    websiteBtn.href = company.website;
    websiteBtn.target = '_blank';
    websiteBtn.rel = 'noopener noreferrer';
    websiteBtn.textContent = 'Visit Website ↗';
    websiteBtn.addEventListener('click', () => trackCompanyWebsiteClicked(company.name));
    actionsEl.appendChild(websiteBtn);
  }
  const shareBtn = document.createElement('button');
  shareBtn.className = 'jd-apply-btn jd-apply-btn-ghost';
  shareBtn.textContent = 'Share Company';
  shareBtn.addEventListener('click', () => shareCompanyWhatsApp(company));
  actionsEl.appendChild(shareBtn);
  const copyBtn = document.createElement('button');
  copyBtn.className = 'jd-apply-btn jd-apply-btn-ghost';
  copyBtn.textContent = 'Copy Link';
  copyBtn.addEventListener('click', () => copyCompanyLink(company));
  actionsEl.appendChild(copyBtn);

  // About section — only shown when a description actually exists.
  const aboutSec = document.getElementById('cop-sec-about');
  document.getElementById('cop-about-title').textContent = 'About ' + company.name;
  document.getElementById('cop-description').textContent = company.description || '';
  aboutSec.style.display = company.description ? '' : 'none';

  // Mission / Vision — optional, admin-curated (companies-data.js).
  const missionVision = [
    company.mission && { label: 'Mission', value: company.mission },
    company.vision  && { label: 'Vision',  value: company.vision  },
  ].filter(Boolean);
  document.getElementById('cop-mission-vision').innerHTML = missionVision.map(i =>
    '<div class="jd-detail-item"><div class="jd-detail-label">' + escHtml(i.label) + '</div><div class="jd-detail-value">' + escHtml(i.value) + '</div></div>'
  ).join('');
  document.getElementById('cop-sec-mission').style.display = missionVision.length ? '' : 'none';

  // History — optional.
  document.getElementById('cop-history').textContent = company.history || '';
  document.getElementById('cop-sec-history').style.display = company.history ? '' : 'none';

  // Pictures uploaded by the company (js/ghj-platform.js passes only our own storage's addresses).
  const gallery = Array.isArray(company.gallery) ? company.gallery : [];
  document.getElementById('cop-gallery').innerHTML = gallery.map((u, i) =>
    '<img class="ghj-pf-thumb ghj-lightbox-trigger" src="' + escHtml(u) + '" alt="' + escHtml(company.name) + ' picture ' + (i + 1) + '" loading="lazy">'
  ).join('');
  document.getElementById('cop-sec-gallery').style.display = gallery.length ? '' : 'none';

  // Overview grid — company facts only; contact details moved to
  // their own Contact tab below so they're not duplicated.
  const info = [
    { label: 'Industry', value: company.industry },
    { label: 'Location', value: company.location },
    { label: 'Company Size', value: company.size },
    { label: 'Founded',  value: company.founded },
  ].filter(i => i.value);
  document.getElementById('cop-info-grid').innerHTML = info.map(i =>
    '<div class="jd-detail-item"><div class="jd-detail-label">' + escHtml(i.label) + '</div><div class="jd-detail-value">' + escHtml(i.value) + '</div></div>'
  ).join('');

  // Benefits — optional, admin-curated array of strings.
  const benefits = Array.isArray(company.benefits) ? company.benefits.filter(Boolean) : [];
  document.getElementById('cop-benefits').innerHTML = benefits.map(b =>
    '<div class="jd-list-item"><span class="jd-list-bullet"></span><span>' + escHtml(b) + '</span></div>'
  ).join('');

  // Culture — optional, free text.
  document.getElementById('cop-culture').textContent = company.culture || '';

  // Contact — website/email/phone/social, pulled out of the old
  // Overview grid so contact details live in one predictable place.
  const contact = [
    { label: 'Website', value: company.website, link: company.website },
    { label: 'Email',   value: company.email,   link: company.email ? 'mailto:' + company.email : null },
    { label: 'Phone',   value: company.phone,   link: company.phone ? 'tel:' + company.phone.replace(/[^\d+]/g, '') : null },
  ];
  if (company.social && typeof company.social === 'object') {
    Object.keys(company.social).forEach(key => {
      const val = company.social[key];
      if (val) contact.push({ label: key.charAt(0).toUpperCase() + key.slice(1), value: val, link: val });
    });
  }
  const contactItems = contact.filter(i => i.value);
  document.getElementById('cop-contact-grid').innerHTML = contactItems.map(i =>
    '<div class="jd-detail-item"><div class="jd-detail-label">' + escHtml(i.label) + '</div><div class="jd-detail-value">' +
    (i.link ? '<a href="' + escHtml(i.link) + '" target="_blank" rel="noopener noreferrer">' + escHtml(i.value) + '</a>' : escHtml(i.value)) +
    '</div></div>'
  ).join('');

  renderCompanyOpenPositions(company);

  if (typeof GHJSEO !== 'undefined') GHJSEO.applyCompany(company);
  // Sync the address bar to this company's canonical URL — pushState
  // for a normal click, replaceState when restoring from a deep
  // link/Back-Forward so we don't stack a duplicate history entry.
  if (typeof GHJRouter !== 'undefined') {
    GHJRouter.setEntityUrl('company', company.id, { replace: !!(opts && opts.isRestore) });
  }

  /* ── Section tabs: Overview / About / Jobs / Benefits / Culture /
     Contact — only the ones with real content (see
     js/ghj-detail-nav.js). Visit Website/Share/Copy Link stay in
     the hero above, outside every panel. ── */
  const copTabsAll = [
    { id: 'overview', label: 'Overview', icon: CO_ICON.building, has: info.length > 0 },
    { id: 'about',    label: 'About',    icon: CO_ICON.note, has: !!(company.description || missionVision.length || company.history || gallery.length) },
    { id: 'jobs',     label: 'Jobs',     icon: CO_ICON.briefcase, has: true }, // always show — includes the "no open positions" empty state
    { id: 'benefits', label: 'Benefits', icon: CO_ICON.gift, has: benefits.length > 0 },
    { id: 'culture',  label: 'Culture',  icon: CO_ICON.globe, has: !!company.culture },
    { id: 'contact',  label: 'Contact',  icon: CO_ICON.phone, has: contactItems.length > 0 },
  ];
  const copTabs = copTabsAll.filter(t => t.has);
  if (copTabs.length && typeof GHJDetailNav !== 'undefined') {
    GHJDetailNav.init({
      type: 'company',
      entityId: company.id,
      tabsEl: document.getElementById('cop-tabs'),
      panelsEl: document.getElementById('cop-tab-panels'),
      sections: copTabs,
      defaultSection: 'overview',
      initialSection: opts && opts.section,
    });
  }

  showView('company-profile');
}

function closeCompanyProfile() {
  showView('companies');
}

function renderCompanyOpenPositions(company) {
  const grid  = document.getElementById('cop-jobs-grid');
  const empty = document.getElementById('cop-jobs-empty');
  const count = document.getElementById('cop-jobs-count');
  if (!grid) return;

  const jobs = company.jobs || [];
  if (count) count.textContent = String(jobs.length);
  grid.innerHTML = '';

  if (!jobs.length) {
    grid.style.display = 'none';
    if (empty) empty.style.display = '';
    return;
  }

  grid.style.display = '';
  if (empty) empty.style.display = 'none';

  jobs.forEach((job, idx) => {
    // Full reuse of the existing Job Search job-card system — same
    // click-to-open, full-page details, Apply Now, Share, mobile
    // behavior, and analytics as everywhere else on the site.
    const card = createJobCard(job, idx);
    // Capture-phase listener: fires before createJobCard's own bubble-
    // phase click handlers, so it reliably runs on every click inside
    // the card (including Apply/Share, which stopPropagation() at the
    // bubble phase) without touching createJobCard itself.
    card.addEventListener('click', (e) => {
      _jobDetailsReturnTo = { view: 'company-profile', companyId: company.id };
      if (e.target.closest && e.target.closest('.js-btn-apply')) {
        trackCompanyApplicationInitiated(company.name, job.title);
      } else {
        trackCompanyJobOpened(company.name, job.title);
      }
    }, true);
    grid.appendChild(card);
  });
}

/* ── Return-to-company navigation ────────────────────────────
   When a job is opened from inside a Company Profile, "← Back to
   Jobs" on the full-page job details should return to that
   company's profile instead of the general Job Search page. This
   wraps the existing closeJobPage() additively — default behavior
   (return to Job Search) is untouched when a job was opened from
   anywhere else. ──────────────────────────────────────────── */
let _jobDetailsReturnTo = { view: 'job-search' };
(function wrapCloseJobPage() {
  const originalCloseJobPage = window.closeJobPage;
  if (typeof originalCloseJobPage !== 'function') return;
  window.closeJobPage = function () {
    const ret = _jobDetailsReturnTo;
    _jobDetailsReturnTo = { view: 'job-search' };
    if (ret && ret.view === 'company-profile' && ret.companyId) {
      openCompanyProfile(ret.companyId);
      return;
    }
    originalCloseJobPage();
  };
})();

/* ============================================================
   SHARE / COPY LINK — company profile
   ============================================================ */
function shareCompanyWhatsApp(company) {
  const url = getCompanyUrl(company);
  const msg = encodeURIComponent(
    '🏢 *' + company.name + '*\n' +
    (company.industry ? company.industry : '') + (company.location ? '  |  ' + company.location : '') + '\n\n' +
    (company.jobs.length ? company.jobs.length + ' open position' + (company.jobs.length === 1 ? '' : 's') + ' on GamHub Jobs\n\n' : '') +
    '👉 ' + url
  );
  window.open('https://wa.me/?text=' + msg, '_blank', 'noopener,noreferrer');
}

function copyCompanyLink(company) {
  const url = getCompanyUrl(company);
  const done = () => toast('Link copied ✓', 'success', 3000);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(url).then(done).catch(() => legacyCopy(url, done));
  } else {
    legacyCopy(url, done);
  }
}

/* ============================================================
   VIEW INIT
   ============================================================ */
function initCompaniesView() {
  trackCompaniesPageViewed();
  filterCompanies();
}

/* ============================================================
   COMPANY LISTING PLANS — Free + Premium
   Source of truth: the existing Premium Job Listing plans
   (index.html #job-plan-cards / script.js FREE_LISTING_RULES).
   Company pricing/durations are set EQUAL to the job plans — this
   codebase's Premium Job Listing is Free (10 days) / Premium 30
   Days (GMD 2,500) / Premium 60 Days (GMD 5,000); the Company
   Listing tiers below use those same three price points, only the
   feature copy and the free duration (30 days, appropriate for a
   company profile vs. a single job post) are adapted for a company
   profile rather than a job post. See #company-plan-cards in
   index.html for the actual cards.

   Selection/submit-button-copy wiring reuses the exact same
   selectPlanCard(el, scope) dispatcher as Job/Talent plans
   (script.js) — scope: 'company' routes here via
   updateCompanyPlanSubmitUI().
   ============================================================ */
function updateCompanyPlanSubmitUI(el) {
  const plan  = el.dataset.plan  || 'free';
  const label = el.dataset.label || 'Free Company Listing';
  const price = Number(el.dataset.price || 0);
  const labelEl = document.getElementById('submit-company-btn-label');
  const noteEl  = document.getElementById('submit-company-note');
  // Short, fixed button label so it never overflows on small screens —
  // same as updateJobPlanSubmitUI() (script.js). The plan name now lives
  // in the note under the two submit buttons.
  if (labelEl) labelEl.textContent = 'Submit via WhatsApp';
  if (noteEl) {
    if (plan === 'free') {
      const remaining = typeof freeListingCountRemaining === 'function' ? freeListingCountRemaining('company') : 1;
      noteEl.textContent = remaining > 0
        ? 'Free company listings are reviewed manually within 24 hours. No payment required.'
        : 'You\'ve used your free company listing — choose a premium plan, or contact us on WhatsApp.';
    } else {
      noteEl.textContent = label + ': reviewed within 24 hours. GMD ' + price.toLocaleString() + ' — our team will reach out to arrange payment.';
    }
  }
  // Plan card selection is a click-toggled CSS class, not a native
  // form control, so it's invisible to the delegated draft-save
  // listener — save explicitly on every plan change.
  if (typeof acSaveDraftDebounced === 'function') acSaveDraftDebounced();
  if (typeof acHideEmailStatus === 'function') acHideEmailStatus();
}

function getSelectedCompanyPlanMeta() {
  const el = document.querySelector('#company-plan-cards .plan-card.selected');
  return {
    plan:  el ? (el.dataset.plan  || 'free')                  : 'free',
    label: el ? (el.dataset.label || 'Free Company Listing')  : 'Free Company Listing',
    price: el ? Number(el.dataset.price || 0)                 : 0,
  };
}

/* ============================================================
   ADD COMPANY FORM
   Collects company information ONLY — no job fields. Mirrors the
   Post a Job form's UX/validation/styling/submission pattern
   (script.js: submitJobPost() family in unlock-share-feature.js)
   exactly, including its Free + Premium "Your Listing" plan cards,
   the same FREE_LISTING_RULES rate limiter (script.js) — one free
   company listing per user, exactly like one free job listing,
   Premium Company Listings are paid and are never subject to that
   limit. Like job posts, company listings have NO WhatsApp
   share-to-unlock gate (only Profile listings are share-gated):
   rate-limit check, then save — see
   submitJobPost()/_saveJobAndNotify() for the reference
   implementation this mirrors line for line.

   Submitted companies are saved locally (for the submitter's own
   record) and sent to the same admin WhatsApp number used for job
   submissions — including the selected plan, price, and payment
   status, exactly like sendJobNotificationWhatsApp() — exactly
   like the existing free/premium job listing flow: an admin
   reviews, arranges payment for premium plans, and adds the
   company to companies-data.js (companyListings, including
   `featured: true` once a premium plan is paid) manually. This
   matches the site's existing "no auto-publish" pattern for all
   user-submitted content and avoids inventing a second, parallel
   moderation/database/payment system.
   ============================================================ */
const COMPANY_SUBMISSIONS_KEY = 'ghj_submitted_companies';
let _skipNextAddCompanyFormReset = false;

/* ============================================================
   ADD COMPANY — DRAFT PERSISTENCE
   Unlike Post a Job / Talent Board, this form doesn't just fail to
   restore some fields on refresh — initAddCompanyForm() actively
   WIPES every field via resetCompanyForm() every single time the
   view is shown, including on a refresh that lands back here (see
   GHJ_RESTORABLE_VIEWS in script.js) and on ordinary in-app
   navigation away and back. (The one existing guard,
   _skipNextAddCompanyFormReset, is a one-shot in-memory flag used
   internally by acQaGenerate()'s own showView() call — it resets to
   false on every real page load, so it never helps here.)
   This saves the whole form on every change and, when the view is
   shown, restores that draft instead of blanking the form — falling
   back to the original reset only when there's genuinely no draft
   to restore (e.g. a real first visit).
   ============================================================ */
const AC_DRAFT_KEY = 'gamhubjobs_addcompany_draft';
let _acDraftSaveTimer = null;

function acSaveDraft() {
  try {
    const formEl = document.getElementById('add-company-form');
    if (!formEl || formEl.style.display === 'none') return;
    const draft = {
      name:        document.getElementById('ac-name')?.value        || '',
      industry:    document.getElementById('ac-industry')?.value    || '',
      location:    document.getElementById('ac-location')?.value    || '',
      email:       document.getElementById('ac-email')?.value       || '',
      website:     document.getElementById('ac-website')?.value     || '',
      social:      document.getElementById('ac-social')?.value      || '',
      description: document.getElementById('ac-description')?.value || '',
      size:        document.getElementById('ac-size')?.value        || '',
      founded:     document.getElementById('ac-founded')?.value     || '',
      plan:        document.querySelector('#company-plan-cards .plan-card.selected')?.dataset.plan || '',
    };
    localStorage.setItem(AC_DRAFT_KEY, JSON.stringify(draft));
  } catch(e) {}
}

function acSaveDraftDebounced() {
  clearTimeout(_acDraftSaveTimer);
  _acDraftSaveTimer = setTimeout(acSaveDraft, 400);
}

function acClearDraft() {
  try { localStorage.removeItem(AC_DRAFT_KEY); } catch(e) {}
}

/** Returns true if a draft was actually applied to the form. */
function acRestoreDraft() {
  try {
    const raw = localStorage.getItem(AC_DRAFT_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d) return false;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };
    setVal('ac-name',        d.name);
    setVal('ac-industry',    d.industry);
    setVal('ac-location',    d.location);
    setVal('ac-email',       d.email);
    setVal('ac-website',     d.website);
    setVal('ac-social',      d.social);
    setVal('ac-description', d.description);
    setVal('ac-size',        d.size);
    setVal('ac-founded',     d.founded);
    if (typeof updateCharCount === 'function') updateCharCount('ac-description', 'ac-desc-count', 1000);

    const plan = d.plan || 'free';
    const card = document.querySelector(`#company-plan-cards .plan-card[data-plan="${CSS.escape(plan)}"]`)
      || document.querySelector('#company-plan-cards .plan-card');
    if (card) {
      document.querySelectorAll('#company-plan-cards .plan-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      updateCompanyPlanSubmitUI(card);
    }

    document.getElementById('add-company-form').style.display = '';
    document.getElementById('ac-submission-success').classList.remove('show');
    const submitBtn = document.getElementById('submit-company-btn');
    if (submitBtn) { submitBtn.classList.remove('btn-submitting'); submitBtn.disabled = false; }
    acHideEmailStatus();
    return true;
  } catch(e) { return false; }
}

document.addEventListener('input',  (e) => { if (e.target.closest?.('#add-company-form')) acSaveDraftDebounced(); });
document.addEventListener('change', (e) => { if (e.target.closest?.('#add-company-form')) acSaveDraftDebounced(); });
// Email links are built from a snapshot of the form; hide the instructions
// once the user edits anything so they never act on a stale email
// (same as the Post a Job form in script.js).
document.addEventListener('input',  (e) => { if (e.target.closest?.('#add-company-form')) acHideEmailStatus(); });
document.addEventListener('change', (e) => { if (e.target.closest?.('#add-company-form')) acHideEmailStatus(); });

function initAddCompanyForm() {
  if (_skipNextAddCompanyFormReset) {
    _skipNextAddCompanyFormReset = false;
    return;
  }
  // Prefer restoring whatever the user already typed over wiping it —
  // only fall back to a blank form when there's genuinely no draft.
  if (acRestoreDraft()) return;
  resetCompanyForm();
}

function resetCompanyForm() {
  ['ac-name', 'ac-email', 'ac-website', 'ac-description', 'ac-founded', 'ac-social'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const industryEl = document.getElementById('ac-industry');
  if (industryEl) industryEl.value = '';
  const locationEl = document.getElementById('ac-location');
  if (locationEl) locationEl.value = '';
  const sizeEl = document.getElementById('ac-size');
  if (sizeEl) sizeEl.value = '';

  const companyPlanCards = document.querySelectorAll('#company-plan-cards .plan-card');
  companyPlanCards.forEach((c, i) => c.classList.toggle('selected', i === 0));
  if (companyPlanCards[0]) updateCompanyPlanSubmitUI(companyPlanCards[0]);

  document.getElementById('add-company-form').style.display = '';
  document.getElementById('ac-submission-success').classList.remove('show');

  const submitBtn = document.getElementById('submit-company-btn');
  if (submitBtn) { submitBtn.classList.remove('btn-submitting'); submitBtn.disabled = false; }
  acHideEmailStatus();
}

/* ============================================================
   ADD COMPANY — SHARED FORM COLLECTION + VALIDATION
   Single source of truth for the Add Company form, exactly like
   ghjCollectJobFormData() (script.js) is for Post a Job. Both
   submission channels — WhatsApp (submitCompanyForm) and Email
   (acSubmitCompanyViaEmail) — read the form through this one
   function, so validation rules and the payload shape can never
   drift apart. Returns { payload, plan, planMeta } or null (after
   showing the relevant error toast) when validation fails.
   ============================================================ */
function acCollectCompanyFormData() {
  const name     = document.getElementById('ac-name')?.value.trim()     || '';
  const industry = document.getElementById('ac-industry')?.value        || '';
  const location = document.getElementById('ac-location')?.value        || '';
  const email    = document.getElementById('ac-email')?.value.trim()    || '';
  const website  = document.getElementById('ac-website')?.value.trim()  || '';
  const description = document.getElementById('ac-description')?.value.trim() || '';
  const size     = document.getElementById('ac-size')?.value            || '';
  const founded  = document.getElementById('ac-founded')?.value.trim()  || '';
  const social   = document.getElementById('ac-social')?.value.trim()   || '';

  if (!name)                          return ghjInvalid('ac-name',     'Please enter your company name');
  if (!location)                      return ghjInvalid('ac-location', 'Please select a location');
  if (!email || !email.includes('@')) return ghjInvalid('ac-email',    'Please enter a valid contact email');

  const planMeta = typeof getSelectedCompanyPlanMeta === 'function'
    ? getSelectedCompanyPlanMeta()
    : { plan: 'free', label: 'Free Company Listing', price: 0 };
  const plan = planMeta.plan;

  const payload = {
    id: slug(name) + '-' + Date.now().toString(36),
    name:        sanitizeText(name, 100),
    industry:    sanitizeText(industry, 80),
    location:    sanitizeText(location, 100),
    email:       sanitizeEmail(email) || '',
    website:     sanitizeUrl(website),
    description: sanitizeText(description, 1000),
    size:        sanitizeText(size, 40),
    founded:     sanitizeText(founded, 20),
    social:      sanitizeText(social, 300),
    plan,
    plan_label:  planMeta.label,
    plan_price:  planMeta.price,
    submitted_at: new Date().toISOString(),
  };

  return { payload, plan, planMeta };
}

/* Login requirement shared by both channels. Same as Post a Job
   (unlock-share-feature.js: submitJobPost()) — company listings go
   through admin review, so they need a real user behind them.
   Returns true when the caller should stop (auth modal opened). */
function acRequireLogin(retry) {
  if (typeof currentUser !== 'undefined' && !currentUser) {
    if (typeof showAuthModal === 'function') {
      showAuthModal(retry);
      return true;
    }
  }
  return false;
}

/* Free-plan rate-limit CHECK (read-only — never records usage).
   Same rate limiter as the Free Job Listing (script.js:
   FREE_LISTING_RULES) — one free company listing per user. Premium
   plans are paid and never subject to it. Returns false to stop. */
function acCheckFreeLimit(plan) {
  if (plan !== 'free') return true;
  const companySlotsLeft = freeListingCountRemaining('company');
  if (companySlotsLeft <= 0) {
    freeListingShowLimitMessage('company');
    return false;
  }
  if (companySlotsLeft === 1) {
    toast('Heads up — this is your last free company listing.', 'gold', 5000);
  }
  return true;
}

/* ============================================================
   SUBMIT VIA WHATSAPP (primary, gold button)
   Flow: auth → validation → free-plan rate limit → save → WhatsApp.
   NO WhatsApp share gate for company listings (only Profile
   listings are share-gated). The button is disabled while saving,
   so a double-click can never create two records.
   ============================================================ */
async function submitCompanyForm() {
  if (acRequireLogin(() => submitCompanyForm())) return;

  const collected = acCollectCompanyFormData();
  if (!collected) return;
  const { payload, plan } = collected;

  if (!acCheckFreeLimit(plan)) return;

  const submitBtn = document.getElementById('submit-company-btn');
  if (submitBtn && submitBtn.disabled) return; // already submitting
  if (submitBtn) { submitBtn.classList.add('btn-submitting'); submitBtn.disabled = true; }
  acHideEmailStatus();
  try {
    await _saveCompanyAndNotify(payload);
  } catch (err) {
    console.error('[Add Company] Submission failed:', err);
    toast('Something went wrong submitting your company. Please try again.', 'error', 5000);
  } finally {
    if (submitBtn) { submitBtn.classList.remove('btn-submitting'); submitBtn.disabled = false; }
  }
}

/* ============================================================
   INTERNAL: save company + send admin WhatsApp notification.
   Called directly (no share gate) — mirrors
   _saveJobAndNotify() (unlock-share-feature.js) exactly.
   ============================================================ */
async function _saveCompanyAndNotify(payload) {
  try {
    const list = loadData_raw(COMPANY_SUBMISSIONS_KEY) || [];
    list.unshift(payload);
    saveData_raw(COMPANY_SUBMISSIONS_KEY, list);
  } catch (err) {
    console.warn('[Add Company] Local save failed:', err);
  }

  // Free plan only — matches freeListingRecordUsage('job') in
  // unlock-share-feature.js.
  const plan = payload.plan || 'free';
  if (plan === 'free') freeListingRecordUsage('company');

  document.getElementById('add-company-form').style.display = 'none';
  document.getElementById('ac-submission-success').classList.add('show');
  if (typeof acClearDraft === 'function') acClearDraft();

  sendCompanyNotificationWhatsApp(payload);
  trackCompanyListed(payload.name, plan);

  toast('Press Send in WhatsApp to finish submitting your company.', 'gold', 7000);
}

function sendCompanyNotificationWhatsApp(payload) {
  try {
    const submittedAt = new Date().toLocaleString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });

    const isFreePlan    = (payload.plan || 'free') === 'free';
    const planLabel     = payload.plan_label || (isFreePlan ? 'Free Company Listing' : payload.plan);
    const paymentStatus = isFreePlan
      ? 'FREE LISTING — No payment required'
      : 'PAID — GMD ' + Number(payload.plan_price || 0).toLocaleString() + ' (payment to be arranged)';

    const msg =
      '🆕 *NEW COMPANY SUBMISSION — GamHub Jobs*\n' +
      '━━━━━━━━━━━━━━━━━━━━\n\n' +
      '🏢 *COMPANY DETAILS*\n' +
      '• Company: ' + (payload.name || '—') + '\n' +
      '• Industry: ' + (payload.industry || '—') + '\n' +
      '• Location: ' + (payload.location || '—') + '\n' +
      '• Contact Email: ' + (payload.email || '—') + '\n' +
      '• Website: ' + (payload.website || '—') + '\n' +
      '• Company Size: ' + (payload.size || '—') + '\n' +
      '• Founded: ' + (payload.founded || '—') + '\n' +
      '• Social: ' + (payload.social || '—') + '\n' +
      '• Plan: ' + planLabel + '\n' +
      '• Payment: ' + paymentStatus + '\n\n' +
      '📝 *ABOUT*\n' +
      (payload.description || '—') + '\n\n' +
      '🕐 Submitted: ' + submittedAt + '\n\n' +
      '📎 *ACTION REQUIRED:* Please attach the company logo image to this message before sending.';

    const encoded = encodeURIComponent(msg);
    const waUrl = 'https://wa.me/2206371941?text=' + encoded;
    ghjOpenWhatsAppSubmission('company', waUrl, 'ac-wa-link');
  } catch (err) {
    console.error('[WhatsApp notify] Failed:', err);
  }
}

/* ============================================================
   SUBMIT VIA EMAIL (secondary, outlined button)
   Second submission channel next to WhatsApp — mirrors
   ghjSubmitJobViaGmail() (script.js) and reuses its shared helpers
   (GHJ_SUBMISSION_EMAIL, ghjPrepareEmailLinks, ghjOpenMailtoLink).
   It builds a prepared email from the SAME sanitized payload the
   WhatsApp message uses and opens the device's default email app.

   It never sends anything, never writes to local storage / the
   database, never records free-listing usage, never clears the
   draft and never shows the success screen — an open compose window
   is not proof the email was sent. Because it saves nothing, it can
   never create a duplicate company record, no matter how many times
   it is clicked or combined with the WhatsApp button.
   ============================================================ */

/* Builds { to, subject, body } from the sanitized company payload.
   Fields mirror sendCompanyNotificationWhatsApp() one-for-one. */
function acBuildCompanyEmail(payload) {
  const submittedAt = new Date().toLocaleString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  const isFreePlan    = (payload.plan || 'free') === 'free';
  const planLabel     = payload.plan_label || (isFreePlan ? 'Free Company Listing' : payload.plan);
  const paymentStatus = isFreePlan
    ? 'FREE LISTING — No payment required'
    : 'PAID — GMD ' + Number(payload.plan_price || 0).toLocaleString() + ' (payment to be arranged)';

  const v = (s, fallback) => (s && String(s).trim()) ? s : (fallback || '—');

  const subject = 'New Company Listing – ' + v(payload.name) + ' – ' + planLabel;

  const body = [
    'NEW COMPANY LISTING SUBMISSION',
    '',
    'Submitted through GamHub Jobs',
    'Website: https://gamhubjobs.com',
    '',
    'COMPANY INFORMATION',
    '- Company Name: ' + v(payload.name),
    '- Industry: ' + v(payload.industry),
    '- Location: ' + v(payload.location),
    '- Company Email: ' + v(payload.email),
    '- Company Website: ' + v(payload.website),
    '- Social Media: ' + v(payload.social),
    '- Company Size: ' + v(payload.size),
    '- Founded: ' + v(payload.founded),
    '',
    'ABOUT THE COMPANY',
    v(payload.description),
    '',
    'LISTING PLAN',
    '- Plan: ' + planLabel,
    '- Payment: ' + paymentStatus,
    '',
    'Submitted: ' + submittedAt,
    '',
    'ATTACHMENT: Please attach your company logo image to this email before sending.',
    '',
    'Please review this company for listing on GamHub Jobs.',
    '',
    'End of submission.'
  ].join('\n');

  return { to: GHJ_SUBMISSION_EMAIL, subject, body };
}

function acHideEmailStatus() {
  const box = document.getElementById('ac-email-status');
  if (box) box.hidden = true;
}

/* Click handler for "Submit via Email". Same auth, validation and
   free-plan check as the WhatsApp button, then hands a mailto: link to
   the device's default email app (synchronously inside the click, so it
   can't be popup-blocked). Gmail in the browser is offered only as a
   secondary fallback link. */
function acSubmitCompanyViaEmail() {
  if (acRequireLogin(() => acSubmitCompanyViaEmail())) return;

  const collected = acCollectCompanyFormData();
  if (!collected) return;
  if (!acCheckFreeLimit(collected.plan)) return;

  let email, links;
  try {
    email = acBuildCompanyEmail(collected.payload);
    links = ghjPrepareEmailLinks(email);
  } catch (err) {
    console.error('[Company email submit] Could not build email:', err);
    toast('Could not prepare the email. Please check your text for unusual characters.', 'error', 5000);
    return;
  }

  if (links.truncated && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(email.body).catch(() => {});
  }

  // Inline instructions + fallback links (plain anchors are never blocked).
  const box      = document.getElementById('ac-email-status');
  const reopen   = document.getElementById('ac-email-gmail');
  const mailtoEl = document.getElementById('ac-email-mailto');
  const longNote = document.getElementById('ac-email-long-note');
  if (reopen)   reopen.href   = links.gmailUrl;
  if (mailtoEl) mailtoEl.href = links.mailtoUrl;
  if (longNote) longNote.hidden = !links.truncated;
  if (box) box.hidden = false;

  ghjOpenMailtoLink(links.mailtoUrl);

  try { if (typeof _gtag === 'function') _gtag('company_email_submit_opened', { plan: collected.plan, event_category: 'employer' }); }
  catch (err) { /* analytics is non-critical */ }

  // Deliberately no save, no success screen, no draft clear, no form
  // reset, no freeListingRecordUsage().
}

/* ============================================================
   COMPANY DESCRIPTION ASSISTANT
   Same "Tap here to answer questions" pattern as the Job
   Description / Requirements assistants (job-post-helpers.js),
   as a dedicated 2-step page wizard — never a modal. Small local
   utilities are namespaced (ac*) rather than shared with
   job-post-helpers.js, since each QA helper in this codebase is
   self-contained.
   ============================================================ */
function acVal(id) {
  return (document.getElementById(id)?.value || '').trim();
}
function acCap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
function acLowerFirst(s) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}
function acSplitList(raw) {
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function acOpenQA() {
  ['ac-qa-whatwedo', 'ac-qa-mission', 'ac-qa-culture', 'ac-qa-strengths', 'ac-qa-achievements']
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

  showView('add-company-desc-helper');
  acQaGoTo(1);
}

function acCloseQA() {
  // Reused by the Listing Update Request flow (update-request.js): when
  // this wizard was opened from an update request instead of the normal
  // Add Company form, hand control back there instead — see the
  // matching check in acQaGenerate() below.
  if (window._ghjUpdRedirect && typeof window.ghjUpdHelperCancelled === 'function') {
    window.ghjUpdHelperCancelled();
    return;
  }
  // Cancelling the assistant should return to the form exactly as the
  // user left it — not reset it. See the matching comment in
  // acQaGenerate().
  _skipNextAddCompanyFormReset = true;
  showView('add-company');
}

function acQaGoTo(step) {
  [1, 2].forEach(n => {
    const el = document.getElementById('ac-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  ['ac-qa-d1', 'ac-qa-d2'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('done', (i + 1) <= step);
  });
  const labels = [
    'Step 1 of 2 — What you do',
    'Step 2 of 2 — Culture & why join',
  ];
  const labelEl = document.getElementById('ac-qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';

  const firstField = document.querySelector('#ac-qa-step' + step + ' input, #ac-qa-step' + step + ' select, #ac-qa-step' + step + ' textarea');
  if (firstField) setTimeout(() => firstField.focus(), 50);
}

function acQaBuildDescription() {
  const name        = acVal('ac-name') || 'This company';
  const industry    = document.getElementById('ac-industry')?.value || '';
  const location    = document.getElementById('ac-location')?.value || '';
  const whatWeDo    = acVal('ac-qa-whatwedo');
  const mission     = acVal('ac-qa-mission');
  const culture     = acVal('ac-qa-culture');
  const strengths   = acVal('ac-qa-strengths');
  const achievements = acVal('ac-qa-achievements');

  // Built as short standalone sentences rather than one long clause, so
  // there's no article ("a"/"an") or subject-verb agreement to get
  // wrong regardless of how the industry name or answers are phrased.
  let intro = name + ' is a company';
  if (location) intro += ' based in ' + location;
  intro += industry ? ', operating in the ' + industry + ' industry.' : '.';

  const blocks = [intro];

  if (whatWeDo) blocks.push('We ' + acLowerFirst(whatWeDo).replace(/\.$/, '') + '.');
  if (mission) blocks.push('Our mission is to ' + acLowerFirst(mission).replace(/\.$/, '') + '.');
  if (culture) blocks.push(acCap(acLowerFirst(culture)));

  if (strengths) {
    const items = acSplitList(strengths);
    if (items.length) {
      blocks.push('What makes us a great place to work: ' + items.map(i => acLowerFirst(i)).join(', ') + '.');
    }
  }

  if (achievements) blocks.push(achievements);

  return blocks.filter(Boolean).join('\n\n');
}

async function acQaGenerate() {
  const text = acQaBuildDescription();

  // Reused by the Listing Update Request flow (update-request.js): when
  // this wizard was launched from an update request rather than the
  // normal Add Company form, the generated text goes back to the update
  // request's own field instead of #ac-description — see
  // GHJUpd.launchAiHelper()/returnFromHelper().
  if (window._ghjUpdRedirect && typeof window.ghjUpdReceiveGenerated === 'function') {
    window.ghjUpdReceiveGenerated(text);
    return;
  }

  // showView() re-runs initAddCompanyForm(), which would otherwise reset
  // the whole form (see resetCompanyForm()). That reset must never wipe
  // the company name/industry/location/plan the user already picked, or
  // the generated description below, so it's skipped for this one
  // return — matching the pattern in jdQaGenerate()/jrQaGenerate()
  // (job-post-helpers.js), which rely on initEmployerPortal() not
  // resetting fields at all.
  _skipNextAddCompanyFormReset = true;
  try {
    showView('add-company');
  } catch (err) {
    console.error('[acQaGenerate] showView("add-company") threw, continuing to populate the field:', err);
  }

  const ta = document.getElementById('ac-description');
  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 6));
  }
  ta.value = text;

  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.dispatchEvent(new Event('change', { bubbles: true }));

  if (typeof updateCharCount === 'function') updateCharCount('ac-description', 'ac-desc-count', 1000);
  if (typeof toast === 'function') {
    toast('Company description generated. Edit it to make it your own.', 'gold', 4000);
  }
}

/* ============================================================
   ANALYTICS — reuses the existing _gtag() helper (script.js),
   no second analytics system.
   ============================================================ */
function trackCompaniesPageViewed() {
  _gtag('companies_page_viewed', { event_category: 'engagement' });
}
function trackCompanySearched(keyword, industry, location, resultCount) {
  _gtag('company_searched', {
    keyword: keyword || '(none)',
    industry: industry || '(any)',
    location: location || '(any)',
    result_count: resultCount,
    event_category: 'engagement',
  });
}
function trackCompanyProfileOpened(companyName) {
  _gtag('company_profile_opened', { company: companyName, event_category: 'engagement' });
}
function trackCompanyJobOpened(companyName, jobTitle) {
  _gtag('company_job_opened', { company: companyName, job_title: jobTitle, event_category: 'engagement' });
}
function trackCompanyWebsiteClicked(companyName) {
  _gtag('company_website_clicked', { company: companyName, event_category: 'engagement' });
}
function trackCompanyApplicationInitiated(companyName, jobTitle) {
  _gtag('company_application_initiated', { company: companyName, job_title: jobTitle, event_category: 'conversion' });
}
function trackCompanyListed(companyName, plan) {
  _gtag('company_listed', { company: companyName, plan: plan || 'free', event_category: 'employer' });
}

/* ============================================================
   DEEP LINK — /company/<id> (canonical) and ?company=<id> (legacy)
   Handled centrally by ghjOpenEntityFromRoute() in script.js via
   GHJRouter, alongside Job and Talent — see js/ghj-router.js. That
   single handler covers initial page load AND browser Back/Forward,
   and (unlike the old per-file version this replaced) leaves the
   URL pointing at the canonical /company/<id> path instead of
   stripping it after opening.
   ============================================================ */

/* A logo on the company's own website can disappear: show the initials instead of a broken picture. */
function coLogoFailed(img, size) { img.outerHTML = getCompanyLogoHTML(img.dataset.company, size, 'js-logo'); }
