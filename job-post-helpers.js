/* ============================================================
   POST A JOB — AI-ASSISTED QA HELPERS
   Two dedicated-page wizards (never modals) that generate the
   Job Description and Requirements text for the Post a Job form.
   Mirrors the pattern used by the Talent Board Summary Assistant
   in talent-board.js, but scoped to the employer job-post fields.
   ============================================================ */

/* ---------- small local utilities (namespaced to avoid clashes) ---------- */
function jhVal(id) {
  return (document.getElementById(id)?.value || '').trim();
}
function jhCap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
function jhLowerFirst(s) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}
function jhSplitList(raw) {
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

/* ============================================================
   JOB DESCRIPTION ASSISTANT
   ============================================================ */
function jdOpenQA() {
  ['jd-qa-purpose','jd-qa-department','jd-qa-manager','jd-qa-schedule',
   'jd-qa-responsibilities','jd-qa-tasks','jd-qa-growth','jd-qa-whyjoin',
   'jd-qa-additional'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const env = document.getElementById('jd-qa-environment');
  if (env) env.selectedIndex = 0;

  // Pre-fill employment type from the main form's Job Type selection, if set
  const selectedType = document.querySelector('input[name="jobtype"]:checked')?.value;
  const empSelect = document.getElementById('jd-qa-employment');
  if (empSelect && selectedType) {
    const match = Array.from(empSelect.options).find(o => o.value === selectedType);
    if (match) empSelect.value = selectedType;
  }

  showView('job-desc-helper');
  jdQaGoTo(1);
}

function jdCloseQA() {
  // Reused by the Listing Update Request flow (update-request.js): when
  // this wizard was opened from an update request instead of the normal
  // Post a Job form, hand control back there instead of the employer
  // portal — see the matching check in jdQaGenerate() below.
  if (window._ghjUpdRedirect && typeof window.ghjUpdHelperCancelled === 'function') {
    window.ghjUpdHelperCancelled();
    return;
  }
  showView('employer');
}

function jdQaGoTo(step) {
  [1, 2, 3].forEach(n => {
    const el = document.getElementById('jd-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  ['jd-qa-d1','jd-qa-d2','jd-qa-d3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('done', (i + 1) <= step);
  });
  const labels = [
    'Step 1 of 3 — The role',
    'Step 2 of 3 — Day to day',
    'Step 3 of 3 — Why join',
  ];
  const labelEl = document.getElementById('jd-qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';

  const firstField = document.querySelector('#jd-qa-step' + step + ' input, #jd-qa-step' + step + ' select, #jd-qa-step' + step + ' textarea');
  if (firstField) setTimeout(() => firstField.focus(), 50);
}

function jdQaBuildDescription() {
  const purpose         = jhVal('jd-qa-purpose')        || 'contribute to the success of our team';
  const department      = jhVal('jd-qa-department')     || 'our team';
  const manager         = jhVal('jd-qa-manager');
  const environment     = document.getElementById('jd-qa-environment')?.value || 'on-site';
  const employment      = jhVal('jd-qa-employment')     || 'Full Time';
  const schedule        = jhVal('jd-qa-schedule');
  const responsibilities = jhVal('jd-qa-responsibilities');
  const tasks           = jhVal('jd-qa-tasks');
  const growth          = jhVal('jd-qa-growth');
  const whyJoin         = jhVal('jd-qa-whyjoin');
  const additional      = jhVal('jd-qa-additional');

  const envLabel = { 'on-site': 'on-site', 'remote': 'remote', 'hybrid': 'hybrid' }[environment] || 'on-site';

  let intro = `We are looking for a ${employment.toLowerCase()} team member to join ${department}` +
    (manager ? `, reporting to the ${manager}` : '') + `.`;
  intro += ` In this ${envLabel} role, you will ${jhLowerFirst(purpose).replace(/\.$/, '')}.`;
  if (schedule) intro += ` The typical schedule is ${schedule}.`;

  const blocks = [intro];

  if (responsibilities) {
    const items = jhSplitList(responsibilities);
    if (items.length) {
      blocks.push(
        `Key Responsibilities:\n` + items.map(i => `• ${jhCap(i)}`).join('\n')
      );
    }
  }

  if (tasks) {
    blocks.push(`A typical day involves ${jhLowerFirst(tasks).replace(/\.$/, '')}.`);
  }

  const whyParts = [];
  if (growth)  whyParts.push(`We offer real opportunities for career growth, including ${jhLowerFirst(growth).replace(/\.$/, '')}.`);
  if (whyJoin) whyParts.push(jhCap(jhLowerFirst(whyJoin)));
  if (whyParts.length) blocks.push(whyParts.join(' '));

  if (additional) blocks.push(additional);

  return blocks.filter(Boolean).join('\n\n');
}

async function jdQaGenerate() {
  const text = jdQaBuildDescription();

  // Reused by the Listing Update Request flow (update-request.js): when
  // this wizard was launched from an update request rather than the
  // normal Post a Job form, the generated text goes back to the update
  // request's own field instead of #pj-description — see
  // GHJUpd.launchAiHelper()/returnFromHelper().
  if (window._ghjUpdRedirect && typeof window.ghjUpdReceiveGenerated === 'function') {
    window.ghjUpdReceiveGenerated(text);
    return;
  }

  // showView() triggers initEmployerPortal(), which can throw for reasons
  // unrelated to this generator (e.g. a portal panel that isn't in the
  // DOM). That unrelated error must never stop the generated text below
  // from being written into the textarea, so it's isolated here.
  try {
    showView('employer');
  } catch (err) {
    console.error('[jdQaGenerate] showView("employer") threw, continuing to populate the field:', err);
  }

  const ta = document.getElementById('pj-description');
  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 6));
  }
  ta.value = text;

  // Fire the same events a real keystroke would, so any existing char
  // counter / validation / autosave / input listener updates too.
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.dispatchEvent(new Event('change', { bubbles: true }));

  if (typeof updateJobPreview === 'function') updateJobPreview();
  if (typeof updateCharCount === 'function') updateCharCount('pj-description', 'pj-desc-count', 2000);

  if (typeof toast === 'function') {
    toast('Job description generated ✦ Edit it to make it your own.', 'gold', 4000);
  }
}

/* ============================================================
   REQUIREMENTS ASSISTANT
   ============================================================ */
function jrOpenQA() {
  ['jr-qa-experience','jr-qa-qualifications','jr-qa-technical','jr-qa-soft',
   'jr-qa-certs','jr-qa-languages','jr-qa-nice','jr-qa-physical','jr-qa-other']
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
  const edu = document.getElementById('jr-qa-education');
  if (edu) edu.selectedIndex = 0;

  showView('job-req-helper');
  jrQaGoTo(1);
}

function jrCloseQA() {
  // See the matching comment in jdCloseQA() — same redirect handling for
  // the Listing Update Request flow (update-request.js).
  if (window._ghjUpdRedirect && typeof window.ghjUpdHelperCancelled === 'function') {
    window.ghjUpdHelperCancelled();
    return;
  }
  showView('employer');
}

function jrQaGoTo(step) {
  [1, 2, 3].forEach(n => {
    const el = document.getElementById('jr-qa-step' + n);
    if (el) el.style.display = n === step ? '' : 'none';
  });
  ['jr-qa-d1','jr-qa-d2','jr-qa-d3'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('done', (i + 1) <= step);
  });
  const labels = [
    'Step 1 of 3 — Education & experience',
    'Step 2 of 3 — Skills',
    'Step 3 of 3 — Additional requirements',
  ];
  const labelEl = document.getElementById('jr-qa-step-label');
  if (labelEl) labelEl.textContent = labels[step - 1] || '';

  const firstField = document.querySelector('#jr-qa-step' + step + ' input, #jr-qa-step' + step + ' select, #jr-qa-step' + step + ' textarea');
  if (firstField) setTimeout(() => firstField.focus(), 50);
}

function jrQaBuildRequirements() {
  const education      = document.getElementById('jr-qa-education')?.value || '';
  const experience      = jhVal('jr-qa-experience');
  const qualifications  = jhVal('jr-qa-qualifications');
  const technical       = jhVal('jr-qa-technical');
  const soft            = jhVal('jr-qa-soft');
  const certs           = jhVal('jr-qa-certs');
  const languages       = jhVal('jr-qa-languages');
  const nice            = jhVal('jr-qa-nice');
  const physical        = jhVal('jr-qa-physical');
  const other           = jhVal('jr-qa-other');

  const lines = [];

  if (education) lines.push(`• Minimum education: ${education}`);
  if (experience) lines.push(`• ${experience} of relevant experience`);
  if (qualifications) lines.push(`• ${qualifications}`);

  if (technical) {
    lines.push(`• Proficiency in ${jhSplitList(technical).join(', ')}`);
  }
  if (soft) {
    lines.push(`• Strong ${jhSplitList(soft).map(s => s.toLowerCase()).join(', ')} skills`);
  }
  if (certs) lines.push(`• Certifications: ${certs}`);
  if (languages) lines.push(`• Fluency in ${languages}`);
  if (physical) lines.push(`• ${physical}`);
  if (nice) lines.push(`• Nice to have: ${nice}`);
  if (other) lines.push(`• ${other}`);

  return lines.join('\n');
}

async function jrQaGenerate() {
  const text = jrQaBuildRequirements();

  // See the matching comment in jdQaGenerate() — same redirect handling
  // for the Listing Update Request flow (update-request.js).
  if (window._ghjUpdRedirect && typeof window.ghjUpdReceiveGenerated === 'function') {
    window.ghjUpdReceiveGenerated(text);
    return;
  }

  // See the matching comment in jdQaGenerate(): an unrelated error thrown
  // while switching views must never stop the generated text below from
  // being written into the textarea.
  try {
    showView('employer');
  } catch (err) {
    console.error('[jrQaGenerate] showView("employer") threw, continuing to populate the field:', err);
  }

  const ta = document.getElementById('pj-requirements');
  if (!ta) return;

  ta.value = '';
  for (let i = 0; i < text.length; i++) {
    ta.value += text[i];
    if (i % 3 === 0) await new Promise(r => setTimeout(r, 6));
  }
  ta.value = text;

  // Fire the same events a real keystroke would, so any existing char
  // counter / validation / autosave / input listener updates too.
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.dispatchEvent(new Event('change', { bubbles: true }));

  if (typeof updateJobPreview === 'function') updateJobPreview();
  if (typeof updateCharCount === 'function') updateCharCount('pj-requirements', 'pj-req-count', 1000);

  if (typeof toast === 'function') {
    toast('Requirements generated ✦ Edit them to make them your own.', 'gold', 4000);
  }
}
