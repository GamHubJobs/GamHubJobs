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
     • Structured sections — Job Benefits/Perks, and Talent Skills /
       Work Experience / Education / Portfolio — reuse the *actual*
       normal-form controls and functions instead of a generic
       textarea: the same perk-chip grid (togglePerk(), script.js)
       and the same repeatable dynamic-list blocks talent-board.js
       already renders for the Post My Profile form (tbAddSkill(),
       tbAddWorkEntry(), tbAddEducationEntry(), tbAddPortfolioProject()
       — each now accepts an optional target-list id as a second
       argument so it can render into an Update page's own empty
       list instead of the normal form's #tpp-*-list, with no change
       to how the normal form calls them). Their matching
       tbCollect*() readers accept the same optional list id and are
       used here to build each field's "UPDATED VERSION" text for the
       WhatsApp message via the ghjUpdFormat*() helpers below — the
       exact same block formatting tbSendAdminNotification() uses.
       Per-project/per-entry description helpers (Portfolio Project
       description, Work Experience description) are opened straight
       from their own block via closest() — see tbOpenPortfolioDescHelper()
       / tbOpenWorkDescHelper() — and need no redirect flag of their
       own; they already write back into the exact block that opened
       them regardless of which page that block lives on.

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
    emailTitle: 'Job Listing Update Request',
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
      { key: 'benefits', label: 'Benefits / Perks', kind: 'perks' },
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
      { key: 'skills', label: 'Skills', kind: 'skills' },
      { key: 'work_experience', label: 'Work Experience', kind: 'workhistory' },
      { key: 'education', label: 'Education', kind: 'education' },
      { key: 'portfolio', label: 'Portfolio', kind: 'portfolio' },
      { key: 'job_type', label: 'Job Type Preference' },
      { key: 'salary', label: 'Salary Expectation' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
    ],
  },
};

/* Opens the SAME existing QA wizard page the create forms use.
   jdQaGenerate()/jrQaGenerate()/acQaGenerate()/tbQaGenerate()
   (and their Cancel/Close counterparts) each check
   window._ghjUpdRedirect and, when set, hand the generated text
   back to ghjUpdReceiveGenerated() instead of writing into the
   original create-form field.

   Portfolio has no entry here on purpose: it's a repeatable
   structured section (kind:'portfolio' below), and its AI helper
   is the actual per-project "Tap here to answer questions to
   generate project description" button already built into each
   Portfolio Project block (tbOpenPortfolioDescHelper) — opened
   straight off the block itself, same as on the normal Post My
   Profile form. */
const GHJ_UPD_AI_HELPERS = {
  'company-description': () => { if (typeof acOpenQA === 'function') acOpenQA(); },
  'job-description':     () => { if (typeof jdOpenQA === 'function') jdOpenQA(); },
  'job-requirements':    () => { if (typeof jrOpenQA === 'function') jrOpenQA(); },
  'talent-summary':      () => { if (typeof tbOpenSummaryHelper === 'function') tbOpenSummaryHelper(); },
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
    toast('Updated version generated. Edit it to make it your own.', 'gold', 4000);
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

/* Reads one selected field's value off the actual normal-form
   control(s) it now uses. Plain fields (text/select/textarea) are
   unchanged from before — read straight off #upd-<ns>-field-<key>.
   Structured fields (kind set) are read via the same tbCollect*()
   readers the normal Post My Profile form itself uses, scoped to
   this page's own list via the optional listId argument those
   readers now accept — see the note at the top of this file. A
   reader that reports a partially-filled block returns that error
   string back up so ghjUpdSubmit() can block submission with the
   same message the normal form would show. */
function ghjUpdCollectFieldValue(ns, f) {
  switch (f.kind) {
    case 'perks': {
      const grid = document.getElementById(`upd-${ns}-field-${f.key}`);
      const chips = grid ? grid.querySelectorAll('.perk-chip.selected') : [];
      return Array.from(chips).map(c => c.textContent.trim()).join(', ');
    }
    case 'skills':
      return typeof tbCollectSkills === 'function' ? tbCollectSkills(`upd-${ns}-${f.key}-list`) : '';
    case 'workhistory': {
      if (typeof tbCollectWorkHistory !== 'function') return '';
      const r = tbCollectWorkHistory(`upd-${ns}-${f.key}-list`);
      return r.error ? { error: r.error } : ghjUpdFormatWorkHistory(r.workHistory);
    }
    case 'education': {
      if (typeof tbCollectEducationHistory !== 'function') return '';
      const r = tbCollectEducationHistory(`upd-${ns}-${f.key}-list`);
      return r.error ? { error: r.error } : ghjUpdFormatEducation(r.educationHistory);
    }
    case 'portfolio': {
      if (typeof tbCollectPortfolio !== 'function') return '';
      const r = tbCollectPortfolio(`upd-${ns}-${f.key}-list`);
      return r.error ? { error: r.error } : ghjUpdFormatPortfolio(r);
    }
    default: {
      const el = document.getElementById(`upd-${ns}-field-${f.key}`);
      return (el?.value || '').trim();
    }
  }
}

/* Same block-per-entry formatting tbSendAdminNotification() (the
   normal Post My Profile submit) already builds for these three
   sections, minus its emoji section headers — ghjUpdBuildMessage()
   below supplies its own "FIELD TO UPDATE" / "UPDATED VERSION"
   framing around whichever of these it calls. */
function ghjUpdFormatPortfolio(pf) {
  const projects = [pf.featured, ...(pf.projects || [])].filter(Boolean);
  if (!projects.length) return '';
  return projects.map((p, i) => {
    const lines = [`${i + 1}. ${p.title || 'Untitled Project'}${p === pf.featured ? ' (Featured)' : ''}`];
    if (p.category)             lines.push('   Category: ' + p.category);
    if (p.role)                 lines.push('   Role: ' + p.role);
    if (p.description)          lines.push('   Description: ' + p.description);
    if (p.technologies?.length) lines.push('   Tech: ' + p.technologies.join(', '));
    if (p.liveUrl)               lines.push('   Live/Portfolio URL: ' + p.liveUrl);
    if (p.githubUrl)             lines.push('   GitHub URL: ' + p.githubUrl);
    if (p.caseStudyUrl)          lines.push('   Case Study URL: ' + p.caseStudyUrl);
    return lines.join('\n');
  }).join('\n\n');
}

function ghjUpdFormatWorkHistory(list) {
  const items = (list || []).filter(Boolean);
  if (!items.length) return '';
  return items.map((w, i) => {
    const lines = [`${i + 1}. ${w.role || 'Untitled Role'}${w.company ? ' — ' + w.company : ''}${w.period ? ' (' + w.period + ')' : ''}`];
    if (w.description)          lines.push('   Description: ' + w.description);
    if (w.achievements?.length) lines.push('   Achievements: ' + w.achievements.join('; '));
    return lines.join('\n');
  }).join('\n\n');
}

function ghjUpdFormatEducation(list) {
  const items = (list || []).filter(Boolean);
  if (!items.length) return '';
  return items.map((e, i) =>
    `${i + 1}. ${e.degree || 'Untitled Qualification'}${e.institution ? ' — ' + e.institution : ''}${e.year ? ', ' + e.year : ''}${e.type ? ' (' + e.type + ')' : ''}`
  ).join('\n');
}

function ghjUpdCollectSelectedFields(type) {
  const ns = GHJ_UPD_NS[type];
  const selected = [];
  for (const f of GHJ_UPD_META[type].fields) {
    if (!ghjUpdIsSelected(type, f.key)) continue;
    const result = ghjUpdCollectFieldValue(ns, f);
    if (result && typeof result === 'object' && result.error) return { error: result.error };
    selected.push({ key: f.key, label: f.label, value: result || '' });
  }
  return { selected };
}

/* Shared validation + collection for every update channel (WhatsApp and
   Email). Returns { meta, identify, selected } or null after showing the
   relevant error toast. */
function ghjUpdCollectAndValidate(type) {
  const meta = GHJ_UPD_META[type];
  const identify = ghjUpdCollectIdentify(type);

  for (const idf of meta.identify) {
    if (idf.required && !identify[idf.key]) {
      if (typeof toast === 'function') toast('Please tell us which ' + meta.listingWord + ' this is', 'error');
      return null;
    }
  }

  const collectResult = ghjUpdCollectSelectedFields(type);
  if (collectResult.error) {
    if (typeof toast === 'function') toast(collectResult.error, 'error', 4500);
    return null;
  }
  const selected = collectResult.selected;
  if (selected.length === 0) {
    if (typeof toast === 'function') toast('Please choose at least one field to update', 'error');
    return null;
  }
  const empty = selected.filter(f => !f.value).map(f => f.label);
  if (empty.length) {
    if (typeof toast === 'function') toast('Please fill in: ' + empty.join(', '), 'error', 4500);
    return null;
  }
  return { meta, identify, selected };
}

function ghjUpdSubmit(type) {
  const collected = ghjUpdCollectAndValidate(type);
  if (!collected) return;
  const { meta, identify, selected } = collected;

  /* Share-to-Unlock gate — applies ONLY to Profile (talent) update
     requests. Updating an existing Company or Job listing never needs
     WhatsApp shares (showUnlockModal() also exempts 'update-company' /
     'update-job' centrally, unlock-share-feature.js). Profile updates
     keep the same shared progress counter as Post Profile. All
     validation above has already passed, so the gate only fires for a
     request that is ready to send. */
  const sendUpdate = () => {
    const msg = ghjUpdBuildMessage(meta, identify, selected);
    const waUrl = 'https://wa.me/' + GHJ_UPDATE_WA_NUM + '?text=' + encodeURIComponent(msg);
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    if (typeof toast === 'function') {
      toast('Press Send in WhatsApp to finish sending your request.', 'gold', 7000);
    }

    const ns = GHJ_UPD_NS[type];
    const formEl = document.getElementById(`upd-${ns}-form`);
    const successEl = document.getElementById(`upd-${ns}-success`);
    if (formEl) formEl.style.display = 'none';
    if (successEl) successEl.classList.add('show');
  };

  if (type === 'company' || type === 'job') {
    sendUpdate(); // no share requirement for company/job updates
  } else if (typeof showUnlockModal === 'function') {
    showUnlockModal('update-' + type, sendUpdate);
  } else {
    sendUpdate(); // gate script failed to load — never block the request
  }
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
   EMAIL CHANNEL — "Submit via Email"
   Same validated data as the WhatsApp request, sent as a prepared
   email through the device's DEFAULT email app (mailto:), with
   Gmail in the browser offered as a secondary link. Reuses the
   email helpers in script.js. It never sends anything, never shows
   the "Request Sent" screen, never clears the form and skips the
   share gate: opening an email app is not proof the email was sent.
   ============================================================ */
function ghjUpdBuildEmail(meta, identify, selected) {
  const submittedAt = new Date().toLocaleString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const title = meta.emailTitle || meta.waTitle;

  const subject = title + ' – ' +
    meta.identify.map(idf => identify[idf.key]).filter(Boolean).join(' – ');

  const lines = [
    title.toUpperCase(),
    '',
    'Submitted through GamHub Jobs',
    'Website: https://gamhubjobs.com',
    '',
    'LISTING TO UPDATE',
  ];
  meta.identify.forEach(idf => {
    const val = identify[idf.key] || '';
    if (!val && !idf.required) return;
    lines.push('- ' + idf.label + ': ' + (val || '—'));
  });
  lines.push('');

  if (selected.length === 1) {
    lines.push('FIELD TO UPDATE', selected[0].label, '', 'UPDATED VERSION', selected[0].value);
  } else {
    lines.push('FIELDS TO UPDATE', '');
    selected.forEach((f, i) => {
      lines.push((i + 1) + '. ' + f.label, 'UPDATED VERSION', f.value, '');
    });
    lines.pop(); // trailing blank line
  }

  lines.push(
    '',
    'Submitted: ' + submittedAt,
    '',
    'Please review this update request for the listing on GamHub Jobs.',
    '',
    'End of request.'
  );

  return { to: GHJ_SUBMISSION_EMAIL, subject, body: lines.join('\n') };
}

function ghjUpdHideEmailStatus(type) {
  const box = document.getElementById(`upd-${GHJ_UPD_NS[type]}-email-status`);
  if (box) box.hidden = true;
}

function ghjUpdSubmitViaEmail(type) {
  const collected = ghjUpdCollectAndValidate(type);
  if (!collected) return;

  let email, links;
  try {
    email = ghjUpdBuildEmail(collected.meta, collected.identify, collected.selected);
    links = ghjPrepareEmailLinks(email);
  } catch (err) {
    console.error('[Update email] Could not build email:', err);
    if (typeof toast === 'function') toast('Could not prepare the email. Please check your text for unusual characters.', 'error', 5000);
    return;
  }

  if (links.truncated && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(email.body).catch(() => {});
  }

  const ns = GHJ_UPD_NS[type];
  const box      = document.getElementById(`upd-${ns}-email-status`);
  const mailtoEl = document.getElementById(`upd-${ns}-email-mailto`);
  const gmailEl  = document.getElementById(`upd-${ns}-email-gmail`);
  const longNote = document.getElementById(`upd-${ns}-email-long`);
  if (mailtoEl) mailtoEl.href = links.mailtoUrl;
  if (gmailEl)  gmailEl.href  = links.gmailUrl;
  if (longNote) longNote.hidden = !links.truncated;
  if (box) box.hidden = false;

  ghjOpenMailtoLink(links.mailtoUrl);
}

// The prepared links are a snapshot of the form: hide the instructions as
// soon as anything changes so nobody acts on a stale email.
['input', 'change'].forEach(evt => {
  document.addEventListener(evt, (e) => {
    if (e.target.closest?.('#upd-job-form')) ghjUpdHideEmailStatus('job');
  });
});
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!t.closest?.('#upd-job-form') || t.closest('.ghj-upd-email-status')) return;
  if (t.closest('.perk-chip, .ghj-upd-chip, [onclick*="ghjUpdToggleField"]')) ghjUpdHideEmailStatus('job');
});

/* ============================================================
   RESET — "Submit Another Update" on the success screen.
   ============================================================ */
/* Clears one field's control(s) back to empty. Structured fields
   (kind set) have no single #upd-<ns>-field-<key> input to clear —
   perks live as chip selections inside that id, and the four
   dynamic-list sections live in their own #upd-<ns>-<key>-list
   container — so each kind is cleared the same way the normal
   Post My Profile form would clear it. */
function ghjUpdResetFieldValue(ns, f) {
  switch (f.kind) {
    case 'perks': {
      const grid = document.getElementById(`upd-${ns}-field-${f.key}`);
      if (grid) grid.querySelectorAll('.perk-chip.selected').forEach(c => c.classList.remove('selected'));
      return;
    }
    case 'skills':
    case 'workhistory':
    case 'education':
    case 'portfolio': {
      const list = document.getElementById(`upd-${ns}-${f.key}-list`);
      if (list) list.innerHTML = '';
      return;
    }
    default: {
      const el = document.getElementById(`upd-${ns}-field-${f.key}`);
      if (el) el.value = '';
    }
  }
}

function ghjUpdResetForm(type) {
  const ns = GHJ_UPD_NS[type];
  const meta = GHJ_UPD_META[type];

  meta.identify.forEach(idf => {
    const el = document.getElementById(`upd-${ns}-idf-${idf.key}`);
    if (el) el.value = '';
  });

  meta.fields.forEach(f => {
    ghjUpdResetFieldValue(ns, f);
    ghjUpdSetFieldSelected(type, f.key, false);
    if (f.max) {
      const counter = document.getElementById(`upd-${ns}-count-${f.key}`);
      if (counter) updateCharCountSafe(`upd-${ns}-field-${f.key}`, counter.id, f.max);
    }
  });

  ghjUpdHideEmailStatus(type);
  const formEl = document.getElementById(`upd-${ns}-form`);
  const successEl = document.getElementById(`upd-${ns}-success`);
  if (formEl) formEl.style.display = '';
  if (successEl) successEl.classList.remove('show');
}
