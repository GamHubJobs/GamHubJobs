/* ============================================================
   GAMHUB JOBS — LISTING UPDATE REQUEST  (update-request.js)

   Logic for the three dedicated Update Request pages added to
   index.html: #view-update-company, #view-update-job and
   #view-update-talent — reached via the "Update Your Company" /
   "Update My Profile" / "Update a Job" buttons placed directly
   beside their creation-flow counterparts (co-update-company-btn,
   tb-update-profile-btn, ep-update-job-btn), each already wired
   with onclick="showView('update-…')" in index.html.

   This is an UPDATE REQUEST, not a live editor:
     • Nothing is pre-filled from any existing listing — every
       field on these pages starts empty; the user types the
       updated version themselves (per spec).
     • Nothing is written to Supabase or localStorage as "the"
       listing — Submit only opens the same admin WhatsApp number
       used by the existing Post a Job / List Your Company /
       Post My Profile flows (sendJobNotificationWhatsApp() /
       submitCompanyForm() / tbSendAdminNotification() all point
       at the same '2206371941' number — reused here directly
       rather than re-deriving it).
     • The description/summary-type fields reuse the *exact*
       existing AI "answer questions" wizards (job-post-helpers.js,
       companies.js, talent-board.js) via a small redirect hook —
       see the matching `if (window._ghjUpdRedirect) …` guards
       added to jdQaGenerate/jrQaGenerate/acQaGenerate/tbQaGenerate/
       tbPfQaGenerate and their Cancel/Close counterparts. Those
       wizards are themselves dedicated pages already (view-job-
       desc-helper etc.), so returning from one is just another
       showView() call back to the update-request page — no modal
       machinery involved. No second guided-question system is
       created.

   Everything here is namespaced under ghjUpd* to avoid colliding
   with the site's existing globals.
   ============================================================ */

const GHJ_UPDATE_WA_NUM = '2206371941'; // same admin number as every other submission flow

/* Short DOM-id namespace per listing type — matches the "ns" used
   when index.html's view-update-* markup was generated (upd-co-*,
   upd-job-*, upd-tal-*). */
const GHJ_UPD_NS = { company: 'co', job: 'job', talent: 'tal' };

/* Field label + AI-helper + char-limit metadata per type, in the
   same order the fields appear on the page. Used only for
   validation and for building the WhatsApp message — the inputs
   themselves already live in index.html. */
const GHJ_UPD_META = {
  company: {
    waTitle: 'COMPANY LISTING UPDATE REQUEST',
    listingWord: 'company',
    identify: [{ key: 'name', label: 'Company Name', required: true }],
    identifyWaLabel: 'Company',
    fields: [
      { key: 'name', label: 'Company Name' },
      { key: 'industry', label: 'Industry' },
      { key: 'location', label: 'Location' },
      { key: 'description', label: 'Company Description', ai: 'company-description', max: 1000 },
      { key: 'website', label: 'Company Website' },
      { key: 'email', label: 'Company Email' },
      { key: 'social', label: 'Social Media Link' },
      { key: 'size', label: 'Company Size' },
      { key: 'founded', label: 'Founded Year' },
    ],
  },
  job: {
    waTitle: 'JOB LISTING UPDATE REQUEST',
    listingWord: 'job listing',
    identify: [
      { key: 'title', label: 'Job Title', required: true },
      { key: 'company', label: 'Company', required: true },
    ],
    fields: [
      { key: 'title', label: 'Job Title' },
      { key: 'company', label: 'Company' },
      { key: 'location', label: 'Location' },
      { key: 'employment_type', label: 'Employment Type' },
      { key: 'salary', label: 'Salary' },
      { key: 'experience', label: 'Experience Required' },
      { key: 'description', label: 'Job Description', ai: 'job-description', max: 2000 },
      { key: 'requirements', label: 'Requirements', ai: 'job-requirements', max: 1000 },
      { key: 'benefits', label: 'Benefits / Perks' },
      { key: 'apply_method', label: 'Application Method' },
      { key: 'deadline', label: 'Application Deadline' },
      { key: 'contact', label: 'Contact Information' },
    ],
  },
  talent: {
    waTitle: 'TALENT PROFILE UPDATE REQUEST',
    listingWord: 'talent profile',
    identify: [{ key: 'name', label: 'Full Name on the profile', required: true }],
    identifyWaLabel: 'Profile',
    fields: [
      { key: 'title', label: 'Professional Title' },
      { key: 'category', label: 'Profession Category' },
      { key: 'experience', label: 'Years of Experience' },
      { key: 'location', label: 'Location' },
      { key: 'availability', label: 'Availability' },
      { key: 'summary', label: 'Professional Summary', ai: 'talent-summary', max: 600 },
      { key: 'skills', label: 'Skills' },
      { key: 'work_experience', label: 'Work Experience' },
      { key: 'education', label: 'Education' },
      { key: 'portfolio', label: 'Portfolio', ai: 'talent-portfolio', max: 500 },
      { key: 'job_type', label: 'Job Type Preference' },
      { key: 'salary', label: 'Salary Expectation' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
    ],
  },
};

/* Opens the SAME existing QA wizard page the create forms use.
   jdQaGenerate()/jrQaGenerate()/acQaGenerate()/tbQaGenerate()/
   tbPfQaGenerate() (and their Cancel/Close counterparts) each
   check window._ghjUpdRedirect and, when set, hand the generated
   text back to ghjUpdReceiveGenerated() instead of writing into
   the original create-form field. */
const GHJ_UPD_AI_HELPERS = {
  'company-description': () => { if (typeof acOpenQA === 'function') acOpenQA(); },
  'job-description':     () => { if (typeof jdOpenQA === 'function') jdOpenQA(); },
  'job-requirements':    () => { if (typeof jrOpenQA === 'function') jrOpenQA(); },
  'talent-summary':      () => { if (typeof tbOpenSummaryHelper === 'function') tbOpenSummaryHelper(); },
  'talent-portfolio':    () => { if (typeof tbOpenPortfolioHelper === 'function') tbOpenPortfolioHelper(); },
};

/* Global one-shot redirect flag consulted by the patched helper
   functions in job-post-helpers.js / companies.js / talent-board.js. */
window._ghjUpdRedirect = null;

/* ============================================================
   CHIP TOGGLE — show/hide the matching field block. Nothing is
   re-rendered, so any text already typed in other fields is
   naturally preserved.
   ============================================================ */
function ghjUpdToggleField(type, key) {
  ghjUpdSetFieldSelected(type, key, !ghjUpdIsSelected(type, key));
}

function ghjUpdIsSelected(type, key) {
  const ns = GHJ_UPD_NS[type];
  const chip = document.getElementById(`upd-${ns}-chip-${key}`);
  return !!(chip && chip.classList.contains('selected'));
}

function ghjUpdSetFieldSelected(type, key, selected) {
  const ns = GHJ_UPD_NS[type];
  const chip = document.getElementById(`upd-${ns}-chip-${key}`);
  const block = document.getElementById(`upd-${ns}-block-${key}`);
  if (!chip || !block) return;
  chip.classList.toggle('selected', selected);
  const label = (GHJ_UPD_META[type].fields.find(f => f.key === key) || {}).label || key;
  chip.textContent = (selected ? '☑ ' : '☐ ') + label;
  block.style.display = selected ? '' : 'none';
}

/* ============================================================
   AI HELPER REDIRECT
   ============================================================ */
function ghjUpdLaunchAiHelper(type, key) {
  const fieldDef = (GHJ_UPD_META[type].fields || []).find(f => f.key === key);
  if (!fieldDef || !fieldDef.ai) return;
  const opener = GHJ_UPD_AI_HELPERS[fieldDef.ai];
  if (!opener) return;
  window._ghjUpdRedirect = { type, key };
  opener();
}

/* Called by the patched jdQaGenerate/jrQaGenerate/acQaGenerate/
   tbQaGenerate/tbPfQaGenerate when a redirect is active. */
window.ghjUpdReceiveGenerated = function (text) {
  const redirect = window._ghjUpdRedirect;
  window._ghjUpdRedirect = null;
  if (!redirect) return;
  const { type, key } = redirect;
  const ns = GHJ_UPD_NS[type];

  showView('update-' + type);

  ghjUpdSetFieldSelected(type, key, true);
  const input = document.getElementById(`upd-${ns}-field-${key}`);
  if (input) {
    input.value = text;
    const fieldDef = (GHJ_UPD_META[type].fields || []).find(f => f.key === key);
    const counter = document.getElementById(`upd-${ns}-count-${key}`);
    if (counter && fieldDef && fieldDef.max) updateCharCountSafe(input.id, counter.id, fieldDef.max);
  }

  if (typeof toast === 'function') {
    toast('Updated version generated ✦ Edit it to make it your own.', 'gold', 4000);
  }
};

/* Called by the patched Cancel/Close functions when a redirect is
   active — just returns to the update-request page unchanged. */
window.ghjUpdHelperCancelled = function () {
  const redirect = window._ghjUpdRedirect;
  window._ghjUpdRedirect = null;
  if (!redirect) return;
  showView('update-' + redirect.type);
};

function updateCharCountSafe(inputId, countId, max) {
  if (max && typeof updateCharCount === 'function') updateCharCount(inputId, countId, max);
}

/* ============================================================
   VALIDATION + SUBMIT
   ============================================================ */
function ghjUpdCollectIdentify(type) {
  const ns = GHJ_UPD_NS[type];
  const values = {};
  GHJ_UPD_META[type].identify.forEach(idf => {
    const el = document.getElementById(`upd-${ns}-idf-${idf.key}`);
    values[idf.key] = (el?.value || '').trim();
  });
  return values;
}

function ghjUpdCollectSelectedFields(type) {
  const ns = GHJ_UPD_NS[type];
  const selected = [];
  GHJ_UPD_META[type].fields.forEach(f => {
    if (ghjUpdIsSelected(type, f.key)) {
      const el = document.getElementById(`upd-${ns}-field-${f.key}`);
      selected.push({ key: f.key, label: f.label, value: (el?.value || '').trim() });
    }
  });
  return selected;
}

function ghjUpdSubmit(type) {
  const meta = GHJ_UPD_META[type];
  const identify = ghjUpdCollectIdentify(type);

  for (const idf of meta.identify) {
    if (idf.required && !identify[idf.key]) {
      if (typeof toast === 'function') toast('Please tell us which ' + meta.listingWord + ' this is', 'error');
      return;
    }
  }

  const selected = ghjUpdCollectSelectedFields(type);
  if (selected.length === 0) {
    if (typeof toast === 'function') toast('Please choose at least one field to update', 'error');
    return;
  }
  const empty = selected.filter(f => !f.value).map(f => f.label);
  if (empty.length) {
    if (typeof toast === 'function') toast('Please fill in: ' + empty.join(', '), 'error', 4500);
    return;
  }

  const msg = ghjUpdBuildMessage(meta, identify, selected);
  const waUrl = 'https://wa.me/' + GHJ_UPDATE_WA_NUM + '?text=' + encodeURIComponent(msg);
  window.open(waUrl, '_blank', 'noopener,noreferrer');

  if (typeof toast === 'function') {
    toast('Update request sent ✦ We\'ll review it shortly.', 'success', 5000);
  }

  const ns = GHJ_UPD_NS[type];
  const formEl = document.getElementById(`upd-${ns}-form`);
  const successEl = document.getElementById(`upd-${ns}-success`);
  if (formEl) formEl.style.display = 'none';
  if (successEl) successEl.classList.add('show');
}

function ghjUpdBuildMessage(meta, identify, selected) {
  const submittedAt = new Date().toLocaleString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const lines = [
    '✏️ *' + meta.waTitle + ' — GamHub Jobs*',
    '━━━━━━━━━━━━━━━━━━━━',
    '',
  ];

  meta.identify.forEach(idf => {
    const val = identify[idf.key] || '';
    if (!val && !idf.required) return;
    const label = meta.identifyWaLabel && meta.identify.length === 1 ? meta.identifyWaLabel : idf.label;
    lines.push(label + ':', val || '—', '');
  });

  if (selected.length === 1) {
    lines.push('FIELD TO UPDATE:', selected[0].label, '', 'UPDATED VERSION:', selected[0].value);
  } else {
    lines.push('FIELDS TO UPDATE:', '');
    selected.forEach((f, i) => {
      lines.push((i + 1) + '. ' + f.label, 'UPDATED VERSION:', f.value, '');
    });
  }

  lines.push('', '🕐 Submitted: ' + submittedAt);
  return lines.join('\n');
}

/* ============================================================
   RESET — "Submit Another Update" on the success screen.
   ============================================================ */
function ghjUpdResetForm(type) {
  const ns = GHJ_UPD_NS[type];
  const meta = GHJ_UPD_META[type];

  meta.identify.forEach(idf => {
    const el = document.getElementById(`upd-${ns}-idf-${idf.key}`);
    if (el) el.value = '';
  });

  meta.fields.forEach(f => {
    const el = document.getElementById(`upd-${ns}-field-${f.key}`);
    if (el) el.value = '';
    ghjUpdSetFieldSelected(type, f.key, false);
    if (f.max) {
      const counter = document.getElementById(`upd-${ns}-count-${f.key}`);
      if (counter) updateCharCountSafe(`upd-${ns}-field-${f.key}`, counter.id, f.max);
    }
  });

  const formEl = document.getElementById(`upd-${ns}-form`);
  const successEl = document.getElementById(`upd-${ns}-success`);
  if (formEl) formEl.style.display = '';
  if (successEl) successEl.classList.remove('show');
}
