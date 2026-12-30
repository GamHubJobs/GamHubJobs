/* ============================================================
   GAMHUB JOBS — DIRECT SUBMISSIONS  (js/ghj-direct.js)
   "Submit directly on GamHub Jobs" on Post a Job, Add Company, Post My
   Profile and the three Update pages: the form, its logo, pictures and files go straight to the database
   (database/supabase/10_direct_submissions.sql) with a reference
   number. WhatsApp and Email stay as they were, as alternatives.

   • Files are checked here (type from the first bytes, size) and
     again by storage and the database. Nothing is uploaded until
     the person presses Submit; if the submission fails, what was
     uploaded is removed and the form keeps everything typed.
   • Success is shown only after the database has answered.
   • With a paid plan the payment comes first: the form is kept, and is
     submitted for review by the confirmed payment.
   • The same job sent twice (a double click, or WhatsApp after the
     website) is kept once: the database returns the first one.
   Needs js/ghj-platform.js and js/ghj-dashboards.js.
   ============================================================ */
(function () {
  'use strict';
  const P = () => window.GHJPlatform;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, cur) => (cur || 'GMD') + ' ' + Number(n || 0).toLocaleString('en-GB');
  const say = (msg, kind) => { if (typeof toast === 'function') toast(msg, kind || 'gold', 6000); };
  const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

  /* ════════════════ A file picker with previews, remove and replace ════════════════ */
  /**
   * opts: { root, kind: 'picture' | 'file', max, fileKind }  root holds the elements made by pickerHtml().
   * Files are only chosen here; they are uploaded when the form is submitted.
   */
  function picker(root, opts) {
    if (!root || root._picker) return root && root._picker;
    const input = root.querySelector('input[type=file]');
    const list = root.querySelector('.ghj-up-list');
    const error = root.querySelector('.ghj-up-error');
    let chosen = [];
    let locked = false;   // true while the chosen plan does not include these files
    const urls = new Map();
    const setError = (msg) => { error.textContent = msg || ''; error.hidden = !msg; root.classList.toggle('ghj-up-invalid', !!msg); };
    function draw() {
      urls.forEach((u, f) => { if (!chosen.includes(f)) { URL.revokeObjectURL(u); urls.delete(f); } });
      list.innerHTML = chosen.map((f, i) => {
        let thumb = '';
        if (opts.kind === 'picture' || /^image\//.test(f.type)) {
          if (!urls.has(f)) urls.set(f, URL.createObjectURL(f));
          thumb = '<img src="' + urls.get(f) + '" alt="" class="ghj-up-thumb">';
        } else {
          thumb = '<span class="ghj-up-icon" aria-hidden="true">' + (/\.pdf$/i.test(f.name) ? 'PDF' : 'DOC') + '</span>';
        }
        return '<li>' + thumb + '<span class="ghj-up-name">' + esc(f.name) + ' <small>' + kb(f.size) + '</small></span>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-up-remove="' + i + '" aria-label="Remove ' + esc(f.name) + '">Remove</button></li>';
      }).join('');
      list.hidden = locked || !chosen.length;
      const label = root.querySelector('.ghj-up-pick-text');
      if (label) label.textContent = chosen.length ? (opts.max === 1 ? 'Replace' : (chosen.length < opts.max ? 'Add another' : 'Limit reached')) : root.dataset.pickText;
      root.querySelector('.ghj-up-pick').classList.toggle('is-disabled', locked || (opts.max > 1 && chosen.length >= opts.max));
      input.disabled = locked || opts.max > 1 && chosen.length >= opts.max;
      if (typeof opts.onChange === 'function') opts.onChange(locked ? [] : chosen.slice());
    }
    input.addEventListener('change', async () => {
      setError('');
      const files = Array.from(input.files || []);
      input.value = '';
      for (const f of files) {
        try {
          if (opts.kind === 'picture') await P().checkPicture(f); else await P().checkFile(f, opts.fileKind || 'other');
        } catch (err) { setError(err.message); continue; }
        if (opts.max === 1) chosen = [f];
        else if (chosen.length < opts.max) chosen.push(f);
        else { setError('You can add at most ' + opts.max + '.'); break; }
      }
      draw();
    });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-up-remove]');
      if (!b) return;
      chosen.splice(Number(b.dataset.upRemove), 1);
      setError(''); draw();
    });
    /** Without Premium nothing can be added; what was chosen before is kept and comes back with Premium. */
    function lock(on, cardsId) {
      locked = on;
      let note = root.querySelector('.ghj-up-lock');
      if (!note) { note = document.createElement('p'); note.className = 'ghj-up-lock'; root.appendChild(note); }
      note.hidden = !on;
      note.innerHTML = !on ? '' : 'Comes with the Premium plan. ' + (chosen.length ? 'What you chose is kept, and comes back with Premium. ' : '') +
        '<button type="button" class="btn btn-ghost btn-sm" data-direct="choose-premium" data-cards="' + esc(cardsId) + '">Choose Premium</button>';
      setError(''); draw();
    }
    const api = { files: () => (locked ? [] : chosen.slice()), lock, clear: () => { chosen = []; setError(''); draw(); }, setError, root };
    root._picker = api;
    draw();
    return api;
  }

  /** Keeps the pickers in step with the plan card that is selected. */
  function premiumOnly(cardsId, pickers) {
    const cards = $(cardsId);
    if (!cards) return;
    let last = null;
    const sync = () => {
      const on = !!cards.querySelector('.plan-card.selected[data-plan="premium60"]');
      if (on === last) return;
      last = on;
      pickers.forEach((p) => p && p.lock(!on, cardsId));
    };
    new MutationObserver(sync).observe(cards, { subtree: true, attributes: true, attributeFilter: ['class'] });
    sync();
  }

  /* ════════════════ Progress and errors beside the button ════════════════ */
  function progress(boxId) {
    const box = $(boxId);
    return {
      show(text, fraction) {
        if (!box) return;
        box.hidden = false;
        box.querySelector('p').textContent = text;
        const bar = box.querySelector('.ghj-up-bar span');
        bar.style.width = Math.round(Math.max(0, Math.min(1, fraction || 0)) * 100) + '%';
        box.querySelector('.ghj-up-bar').setAttribute('aria-valuenow', String(Math.round((fraction || 0) * 100)));
      },
      hide() { if (box) box.hidden = true; },
    };
  }
  /** problem: a sentence, or the error itself. Only errors made for people carry a code; the rest is logged and said in our words. */
  function showError(boxId, problem) {
    const box = $(boxId), late = !!problem && problem.code === 'TIMEOUT';
    if (problem && problem !== String(problem) && !problem.code) { console.error('[GHJ]', problem); problem = 'Something went wrong on our side. Please try again in a moment.'; }
    const msg = problem && problem.message || problem;
    if (!box) { say(msg, 'error'); return; }
    box.innerHTML = msg ? (late ? '' : '<strong>Not submitted.</strong> ') + esc(msg) + ' Everything you typed is still here.' : '';
    box.hidden = !msg;
    if (msg) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); say(msg, 'error'); }
  }
  /** Puts a database refusal next to the field it is about, where there is one. */
  function fieldFor(code, map) {
    for (const [pattern, id] of map) if (pattern.test(code || '')) return id;
    return null;
  }
  function busy(btn, on, label) {
    if (!btn) return;
    btn.disabled = on;
    btn.classList.toggle('btn-submitting', on);
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
    const text = btn.querySelector('.submit-text');
    if (text) { if (on) { text.dataset.idle = text.textContent; text.textContent = label || 'Submitting…'; } else if (text.dataset.idle) text.textContent = text.dataset.idle; }
  }

  /** Uploads the chosen pictures and files one by one, with progress. Returns what was uploaded, so it can be undone. */
  async function uploadAll(steps, bar) {
    const done = { pictures: [], documents: [] };
    try {
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i];
        const report = (f) => bar.show(s.label + ' (' + (i + 1) + ' of ' + steps.length + ')… ' + Math.round(f * 100) + '%', (i + f) / steps.length);
        report(0);
        if (s.picture) { const up = await P().uploadPicture(s.file, report); done.pictures.push(up); s.result = up; }
        else { const doc = await P().uploadFile(s.file, s.kind, report); done.documents.push(doc); s.result = doc; }
      }
    } catch (err) { await undoUploads(done); throw err; }
    return done;
  }
  async function undoUploads(done) {
    for (const p of done.pictures) await P().removePicture(p.path);
    for (const d of done.documents) { try { await P().deleteDocument(d.id); } catch (e) { /* best effort */ } }
  }

  /** The form is gone and the page is short now: show it from its title. Scrolling to the box hid the title under the top bar. */
  function toTop() { window.scrollTo({ top: 0, behavior: 'instant' }); }

  /** With a paid plan the button leads to the payment, unless the plan (or a job post) is already paid. */
  function payFirst(cardsId, btnId, type) {
    const cards = $(cardsId), text = $(btnId) && $(btnId).querySelector('.submit-text');
    if (!cards || !text) return;
    const sync = async () => {
      const card = cards.querySelector('.plan-card.selected');
      const plan = (card && card.dataset.plan) || 'free';
      let paid = false;
      if (plan !== 'free' && P() && P().signedIn()) {
        try {
          const acct = (await P().account()) || {};
          const mine = acct[type];
          paid = type === 'job' ? acct.credits_left > 0 : !!mine && mine.plan === plan && (!mine.expires_at || new Date(mine.expires_at) > new Date());
        } catch (e) { /* the database decides when the form is sent */ }
      }
      if (cards.querySelector('.plan-card.selected') === card && !$(btnId).disabled) text.textContent = plan !== 'free' && !paid ? 'Continue to payment' : type === 'talent' && $('tp-page-form').dataset.allSteps ? 'Save my changes' : 'Submit directly on GamHub Jobs';
    };
    new MutationObserver(sync).observe(cards, { subtree: true, attributes: true, attributeFilter: ['class'] });
    sync();
  }

  /** The payment comes first: everything is kept, but nothing is submitted until it is confirmed. */
  async function paymentStep(box, what, order, tab, live, formId) {
    const free = tab === 'talent' ? await P().call('get_my_talent_credits').catch(() => null) : null;
    box.innerHTML = '<div class="success-icon"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg></div>' +
      '<h3>Pay to submit your ' + what + '</h3>' +
      '<p><strong>' + esc(order.label) + ': ' + money(order.amount, order.currency) + '</strong><br>Order ' + esc(order.code) + '</p>' +
      '<p><strong>Not submitted yet.</strong> Everything you filled in is saved. ' + (live ? 'Your live page stays as it is. The changes go' : 'It goes') + ' to our team for review as soon as your payment is confirmed.</p>' +
      (free && free.left ? '<p id="tp-free-credit"><strong>You have ' + free.left + ' free talent listing credit' + (free.left > 1 ? 's' : '') + '.</strong> One credit pays for ' + esc(free.label) + ' for ' + esc(free.days) + ' days, with nothing to pay.<br><button class="btn btn-gold btn-sm" type="button" data-act="use-credit">Use a free credit instead</button></p>' : '') +
      await paymentButtons(order) +
      '<p class="ghj-pf-muted">Not ready to pay? Your ' + what + ' waits for you in <a href="/dashboard?tab=' + tab + '" data-act="go-dashboard">your dashboard</a>.</p>' +
      (formId ? '<p><button class="btn btn-ghost btn-sm" type="button" data-direct="back-to-form" data-form="' + formId + '" data-box="' + box.id + '">Change the plan or the details</button></p>' : '');
  }

  async function paymentButtons(order) {
    const s = await P().settings();
    return (s.unsure ? '<p>We could not check whether online payment is on. Open Payments in your dashboard to see every way to pay.</p>' : '') + '<div class="ghj-pf-row ghj-direct-pay">' +
      (s.online_payments ? '<button class="btn btn-gold btn-sm" data-act="pay-online" data-id="' + esc(order.id) + '">Pay online (ModemPay)</button>' : '') +
      (s.manual_payments ? '<button class="btn btn-outline btn-sm" data-act="pay-whatsapp" data-order="' + esc(JSON.stringify(order)) + '">Arrange payment on WhatsApp</button>' : '') +
      '</div>';
  }

  async function ready(kindLabel, retry, errorBox) {
    if (!P()) { showError(errorBox, 'GamHub Jobs could not be reached. Please use WhatsApp or Email below.'); return false; }
    const s = await P().settings();
    if (!s.platform_submissions) { showError(errorBox, 'Submitting on the website is paused at the moment. Please use WhatsApp or Email below.'); return false; }
    if (!P().signedIn()) {
      if (typeof showAuthModal === 'function') showAuthModal(retry);
      say('Please sign in (or create a free account) to submit your ' + kindLabel + ' directly. It is then saved to your dashboard.');
      return false;
    }
    return true;
  }

  /* ════════════════ Post a Job ════════════════ */
  let jobLogo = null, jobFiles = null, jobRunning = false;

  function setupJobForm() {
    jobLogo = picker($('pj-logo-picker'), { kind: 'picture', max: 1, onChange: (files) => previewLogo(files[0]) });
    jobFiles = picker($('pj-files-picker'), { kind: 'file', max: 3, fileKind: 'job_attachment' });
    premiumOnly('job-plan-cards', [jobLogo, jobFiles]);
    payFirst('job-plan-cards', 'submit-job-direct-btn', 'job');
  }
  /** Shows the chosen logo in the live preview card. */
  function previewLogo(file) {
    const wrap = $('prev-logo-wrap');
    if (!wrap) return;
    if (wrap._url) { URL.revokeObjectURL(wrap._url); wrap._url = null; }
    if (file) { wrap._url = URL.createObjectURL(file); wrap.innerHTML = '<img src="' + wrap._url + '" alt="" style="width:32px;height:32px;border-radius:6px;object-fit:cover">'; }
    else wrap.innerHTML = '<div class="job-card-logo-placeholder" style="width:32px;height:32px;font-size:13px"></div>';
  }

  const JOB_FIELDS = [[/TITLE/, 'pj-title'], [/EMAIL/, 'pj-email'], [/DEADLINE/, 'pj-deadline'], [/LOCATION/, 'pj-location'],
    [/DESCRIPTION/, 'pj-description'], [/REQUIREMENTS/, 'pj-requirements'], [/SALARY/, 'pj-salary'], [/COMPANY/, 'pj-company'], [/CATEGORY/, 'pj-category']];

  async function submitJobDirect() {
    if (jobRunning) return;
    showError('pj-direct-error', '');
    if (!(await ready('job', () => submitJobDirect(), 'pj-direct-error'))) return;
    const collected = ghjCollectJobFormData();   // the same checks as WhatsApp and Email, shown beside each field
    if (!collected) return;
    const { jobPayload, planMeta } = collected;
    const btn = $('submit-job-direct-btn');
    const bar = progress('pj-direct-progress');
    jobRunning = true; busy(btn, true);
    let uploaded = null;
    try {
      const steps = [];
      const logo = jobLogo && jobLogo.files()[0];
      if (logo) steps.push({ picture: true, file: logo, label: 'Uploading the logo' });
      (jobFiles ? jobFiles.files() : []).forEach((f) => steps.push({ file: f, kind: 'job_attachment', label: 'Uploading ' + f.name }));
      uploaded = await uploadAll(steps, bar);
      bar.show('Saving your job…', 1);
      const saved = await P().submitJob(jobPayload, {
        logo_url: uploaded.pictures[0] ? uploaded.pictures[0].url : null,
        attachments: uploaded.documents.map((d) => d.id),
      });
      if (!saved || !saved.id || !saved.reference) throw P().friendly({ hint: 'NO_REPLY', message: 'GamHub Jobs did not confirm the submission. Please try again.' });
      if (saved.duplicate) await undoUploads(uploaded);  // the first submission stands; these copies are not needed
      jobDone(jobPayload, planMeta, saved, uploaded);
    } catch (err) {
      if (uploaded && err.code !== 'TIMEOUT') await undoUploads(uploaded);   // no answer: it may have been saved with these files
      const code = err.code || '';
      if (/BAD_IMAGE|NO_FILE/.test(code) && jobLogo) jobLogo.setError(err.message);
      else if (/FILES/.test(code) && jobFiles) jobFiles.setError(err.message);
      else if (code === 'FREE_LIMIT') { showError('pj-direct-error', 'You have already used your free job listing. Choose the Standard or Premium plan above to post more.'); return; }
      else { const field = fieldFor(code, JOB_FIELDS); if (field && typeof ghjInvalid === 'function') ghjInvalid(field, err.message); }
      showError('pj-direct-error', err);
    } finally {
      bar.hide(); busy(btn, false); jobRunning = false;
    }
  }

  async function jobDone(payload, planMeta, saved, uploaded) {
    // The dashboard's local list knows this job is already in the database, so it is not offered as a draft.
    try {
      const jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
      jobs.unshift(Object.assign({}, payload, { id: 'direct-' + saved.id, _local: true, _dbId: saved.id }));
      saveData_raw(EMPLOYER_STORAGE.myJobs, jobs);
      if ((payload.plan || 'free') === 'free' && typeof freeListingRecordUsage === 'function' && !saved.duplicate) freeListingRecordUsage('job');
    } catch (e) { /* the local copy is a convenience only */ }
    if (typeof pjClearDraft === 'function') pjClearDraft();
    const order = saved.status === 'awaiting_payment' && saved.order;
    const box = $('pj-direct-success');
    if (order) await paymentStep(box, 'job', order, 'jobs');
    else box.innerHTML = ghjArt('sent', 'art-mid art-large') +
      '<h3>' + (saved.duplicate ? 'We already have this job' : 'Job submitted on GamHub Jobs') + '</h3>' +
      '<p class="ghj-direct-ref">Reference <strong id="pj-direct-ref">' + esc(saved.reference) + '</strong></p>' +
      '<p>' + (saved.duplicate ? 'You sent this job a moment ago, so we kept the first one. It is in your dashboard.'
        : 'Our team reviews it, usually within 24 hours. You will get a notice in your dashboard (and by email, when email notices are on) when it is live, or if anything needs correcting.') + '</p>' +
      (!saved.duplicate && (uploaded.pictures.length || uploaded.documents.length) ? '<p class="ghj-pf-muted">' + [uploaded.pictures.length ? 'Logo uploaded' : '',
        uploaded.documents.length ? uploaded.documents.length + ' file' + (uploaded.documents.length > 1 ? 's' : '') + ' attached' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
      '<div class="ghj-pf-row" style="justify-content:center"><button class="btn btn-gold" data-act="go-dashboard">Open my dashboard</button>' +
      '<button class="btn btn-outline" type="button" data-direct="another-job">Post another job</button></div>';
    $('post-job-form').style.display = 'none';
    box.classList.add('show');
    toTop();
    box.focus({ preventScroll: true });
    if (!order) say(saved.duplicate ? 'Already received: ' + saved.reference : 'Submitted. Your reference is ' + saved.reference + '.', 'success');
  }

  function anotherJob() {
    $('pj-direct-success').classList.remove('show');
    if (jobLogo) jobLogo.clear();
    if (jobFiles) jobFiles.clear();
    showError('pj-direct-error', '');
    if (typeof resetPostForm === 'function') resetPostForm(); else $('post-job-form').style.display = '';
  }

  /* ════════════════ Add Company ════════════════ */
  let coLogo = null, coPictures = null, coFiles = null, coRunning = false;

  function setupCompanyForm() {
    coLogo = picker($('ac-logo-picker'), { kind: 'picture', max: 1 });
    coPictures = picker($('ac-pictures-picker'), { kind: 'picture', max: 6 });
    coFiles = picker($('ac-files-picker'), { kind: 'file', max: 3, fileKind: 'company_document' });
    premiumOnly('company-plan-cards', [coLogo, coPictures, coFiles]);
    payFirst('company-plan-cards', 'submit-company-direct-btn', 'company');
  }
  const COMPANY_FIELDS = [[/NAME/, 'ac-name'], [/EMAIL/, 'ac-email'], [/LINK/, 'ac-website'], [/LOCATION/, 'ac-location'], [/DESCRIPTION/, 'ac-description']];

  async function submitCompanyDirect() {
    if (coRunning) return;
    showError('ac-direct-error', '');
    if (!(await ready('company', () => submitCompanyDirect(), 'ac-direct-error'))) return;
    const collected = acCollectCompanyFormData();
    if (!collected) return;
    const { payload } = collected;
    const btn = $('submit-company-direct-btn');
    const bar = progress('ac-direct-progress');
    coRunning = true; busy(btn, true);
    let uploaded = null;
    try {
      const acct = await P().account(true);
      const existing = (acct && acct.company) || {};
      const steps = [];
      const logo = coLogo && coLogo.files()[0];
      if (logo) steps.push({ picture: true, file: logo, label: 'Uploading the logo', role: 'logo' });
      (coPictures ? coPictures.files() : []).forEach((f) => steps.push({ picture: true, file: f, label: 'Uploading ' + f.name, role: 'gallery' }));
      (coFiles ? coFiles.files() : []).forEach((f) => steps.push({ file: f, kind: 'company_document', label: 'Uploading ' + f.name }));
      uploaded = await uploadAll(steps, bar);
      const newGallery = steps.filter((s) => s.role === 'gallery').map((s) => s.result.url);
      const logoStep = steps.find((s) => s.role === 'logo');
      // Pictures not chosen again are kept: an edit never removes the approved logo or pictures by accident.
      const media = { logo_url: logoStep ? logoStep.result.url : (existing.logo_url || null),
        gallery: (newGallery.length ? newGallery : (existing.gallery || [])).slice(0, 6) };
      bar.show('Saving your company…', 1);
      const saved = await P().saveCompany(payload, media);
      if (!saved || !saved.id) throw P().friendly({ hint: 'NO_REPLY', message: 'GamHub Jobs did not confirm the submission. Please try again.' });
      await companyDone(payload, saved, uploaded, saved.order);
    } catch (err) {
      if (uploaded && err.code !== 'TIMEOUT') await undoUploads(uploaded);   // no answer: it may have been saved with these files
      const code = err.code || '';
      if (/BAD_IMAGE|NO_FILE/.test(code) && coLogo) coLogo.setError(err.message);
      else if (/FILES/.test(code) && coFiles) coFiles.setError(err.message);
      else { const field = fieldFor(code, COMPANY_FIELDS); if (field && typeof ghjInvalid === 'function') ghjInvalid(field, err.message); }
      showError('ac-direct-error', err);
    } finally {
      bar.hide(); busy(btn, false); coRunning = false;
    }
  }

  async function companyDone(payload, saved, uploaded, order) {
    try {
      if ((payload.plan || 'free') === 'free' && typeof freeListingRecordUsage === 'function') freeListingRecordUsage('company');
      if (typeof acClearDraft === 'function') acClearDraft();
    } catch (e) { /* convenience only */ }
    const changes = saved.status === 'approved' && saved.pending_change;
    const box = $('ac-direct-success');
    if (order) await paymentStep(box, 'company profile', order, 'company', !!changes, 'add-company-form');
    else box.innerHTML = ghjArt('sent', 'art-mid art-large') +
      '<h3>' + (changes ? 'Your changes are saved' : 'Company submitted on GamHub Jobs') + '</h3>' +
      '<p class="ghj-direct-ref">Reference <strong id="ac-direct-ref">' + esc(saved.reference || '') + '</strong></p>' +
      '<p>' + (changes ? 'Your live company page keeps its current details until our team approves the changes.'
        : 'Our team reviews your company profile, usually within 24 hours. You will get a notice in your dashboard when it is live, or if anything needs correcting.') + '</p>' +
      ((uploaded.pictures.length || uploaded.documents.length) ? '<p class="ghj-pf-muted">' + [uploaded.pictures.length ? uploaded.pictures.length + ' picture' + (uploaded.pictures.length > 1 ? 's' : '') + ' uploaded' : '',
        uploaded.documents.length ? uploaded.documents.length + ' document' + (uploaded.documents.length > 1 ? 's' : '') + ' attached' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
      '<div class="ghj-pf-row" style="justify-content:center"><button class="btn btn-gold" data-act="go-dashboard">Open my dashboard</button></div>';
    $('add-company-form').style.display = 'none';
    box.classList.add('show');
    toTop();
    P().resetAccount();
    if (!order) say('Submitted. Your reference is ' + (saved.reference || '') + '.', 'success');
  }

  /* ════════════════ Post My Profile (Talent Board) ════════════════ */
  let tpPhoto = null, tpCv = null, tpCerts = null, tpWork = null, tpRunning = false;

  function setupTalentForm() {
    tpPhoto = picker($('tp-photo-picker'), { kind: 'picture', max: 1 });
    tpCv = picker($('tp-cv-picker'), { kind: 'file', max: 1, fileKind: 'cv' });
    tpCerts = picker($('tp-certs-picker'), { kind: 'file', max: 3, fileKind: 'certificate' });
    tpWork = picker($('tp-work-picker'), { kind: 'file', max: 3, fileKind: 'portfolio' });
    premiumOnly('tb-plan-cards', [tpPhoto, tpCv, tpCerts, tpWork]);
    payFirst('tb-plan-cards', 'submit-talent-direct-btn', 'talent');
  }
  const TALENT_FIELDS = [[/FULL_NAME|NAME/, 'tpp-name'], [/HEADLINE/, 'tpp-title'], [/EMAIL/, 'tpp-email'], [/BIO/, 'tpp-summary'], [/LOCATION/, 'tpp-location'], [/PHONE/, 'tpp-phone']];
  const chosen = (p) => (p ? p.files() : []);

  async function submitTalentDirect() {
    if (tpRunning) return;
    showError('tp-direct-error', '');
    if (!(await ready('profile', () => submitTalentDirect(), 'tp-direct-error'))) return;
    const payload = tbCollectProfileForm();   // the same checks as WhatsApp
    if (!payload) return;
    // A new profile needs the five shares, whichever way it is sent. Changing one that exists does not.
    const acct = await P().account().catch(() => null);
    if (typeof showUnlockModal === 'function') showUnlockModal(acct && acct.talent ? 'update-talent' : 'talent', () => sendTalent(payload)); else sendTalent(payload);
  }
  async function sendTalent(payload) {
    if (tpRunning) return;
    const btn = $('submit-talent-direct-btn');
    const bar = progress('tp-direct-progress');
    tpRunning = true; busy(btn, true);
    let uploaded = null;
    try {
      const steps = [];
      chosen(tpPhoto).forEach((f) => steps.push({ picture: true, file: f, label: 'Uploading the photo' }));
      chosen(tpCv).forEach((f) => steps.push({ file: f, kind: 'cv', label: 'Uploading your CV' }));
      chosen(tpCerts).forEach((f) => steps.push({ file: f, kind: 'certificate', label: 'Uploading ' + f.name }));
      chosen(tpWork).forEach((f) => steps.push({ file: f, kind: 'portfolio', label: 'Uploading ' + f.name }));
      uploaded = await uploadAll(steps, bar);
      bar.show('Saving your profile…', 1);
      const saved = await P().saveTalent(payload, { photo_url: uploaded.pictures[0] ? uploaded.pictures[0].url : null });
      if (!saved || !saved.id || !saved.reference) throw P().friendly({ hint: 'NO_REPLY', message: 'GamHub Jobs did not confirm the submission. Please try again.' });
      await talentDone(payload, saved, uploaded, saved.order);
    } catch (err) {
      if (uploaded && err.code !== 'TIMEOUT') await undoUploads(uploaded);   // no answer: it may have been saved with these files
      const code = err.code || '';
      if (/BAD_IMAGE|NO_FILE/.test(code) && tpPhoto) tpPhoto.setError(err.message);
      else { const field = fieldFor(code, TALENT_FIELDS); if (field && typeof ghjInvalid === 'function') ghjInvalid(field, err.message); }
      showError('tp-direct-error', err);
    } finally {
      bar.hide(); busy(btn, false); tpRunning = false;
    }
  }
  async function talentDone(payload, saved, uploaded, order) {
    try {
      if ((payload.plan || 'free') === 'free' && typeof freeListingRecordUsage === 'function') freeListingRecordUsage('talent');
      if (typeof tbClearDraft === 'function') tbClearDraft();
      [tpPhoto, tpCv, tpCerts, tpWork].forEach((p) => p && p.clear());
      P().resetAccount();
    } catch (e) { /* convenience only */ }
    const changes = saved.status === 'approved' && saved.pending_change;
    const files = uploaded.documents.length;
    const box = $('tp-direct-success');
    if (order) await paymentStep(box, 'talent profile', order, 'talent', !!changes, 'tp-page-form');
    else box.innerHTML = ghjArt('sent', 'art-mid art-large') +
      '<h3>' + (changes ? 'Your changes are saved' : 'Profile submitted on GamHub Jobs') + '</h3>' +
      '<p class="ghj-direct-ref">Reference <strong id="tp-direct-ref">' + esc(saved.reference) + '</strong></p>' +
      '<p>' + (changes ? 'Your live profile keeps its current details until our team approves the changes.'
        : 'Our team reviews your profile, usually within 24 hours. You will get a notice in your dashboard when it is approved, or if anything needs correcting.') + '</p>' +
      (uploaded.pictures.length || files ? '<p class="ghj-pf-muted">' + [uploaded.pictures.length ? 'Photo uploaded' : '', files ? files + ' file' + (files > 1 ? 's' : '') + ' saved to your documents' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
      '<div class="ghj-pf-row" style="justify-content:center"><button class="btn btn-gold" data-act="go-dashboard">Open my dashboard</button></div>';
    $('tp-page-form').style.display = 'none';
    box.classList.add('show');
    toTop();
    if (!order) say('Submitted. Your reference is ' + saved.reference + '.', 'success');
  }

  /* ════════════════ Update pages: company, job, talent profile ════════════════ */
  const UPD_NS = { company: 'co', job: 'job', talent: 'tal' };
  let updRunning = false;

  async function submitUpdateDirect(type) {
    const ns = UPD_NS[type];
    if (!ns || updRunning) return;
    showError('upd-' + ns + '-direct-error', '');
    if (!(await ready('request', () => submitUpdateDirect(type), 'upd-' + ns + '-direct-error'))) return;
    const collected = ghjUpdCollectAndValidate(type);   // the same checks as WhatsApp and Email
    if (!collected) return;
    sendUpdate(type, collected);
  }
  async function sendUpdate(type, { meta, identify, selected }) {
    if (updRunning) return;
    const ns = UPD_NS[type];
    const btn = $('upd-' + ns + '-direct-btn');
    updRunning = true; busy(btn, true);
    try {
      const text = meta.identify.filter((i) => identify[i.key]).map((i) => i.label + ': ' + identify[i.key])
        .concat('', selected.map((f) => f.label + ' (new version):\n' + f.value).join('\n\n')).join('\n');
      const saved = await P().requestUpdate(type, text);
      if (!saved || !saved.reference) throw P().friendly({ hint: 'NO_REPLY', message: 'GamHub Jobs did not confirm the request. Please try again.' });
      const box = $('upd-' + ns + '-direct-success');
      box.innerHTML = ghjArt('sent', 'art-mid art-large') +
        '<h3>' + (saved.duplicate ? 'We already have this request' : 'Update request received') + '</h3>' +
        '<p class="ghj-direct-ref">Reference <strong>' + esc(saved.reference) + '</strong></p>' +
        '<p>Our team checks it and makes the change. You will get a notice in your dashboard when it is done.</p>' +
        '<div class="ghj-pf-row" style="justify-content:center"><button class="btn btn-gold" data-act="go-dashboard">Open my dashboard</button>' +
        '<button class="btn btn-outline" type="button" data-direct="another-update" data-type="' + esc(type) + '">Submit another update</button></div>';
      $('upd-' + ns + '-form').style.display = 'none';
      box.classList.add('show');
      toTop();
      say('Received. Your reference is ' + saved.reference + '.', 'success');
    } catch (err) {
      showError('upd-' + ns + '-direct-error', err);
    } finally { busy(btn, false); updRunning = false; }
  }
  function anotherUpdate(type) {
    $('upd-' + UPD_NS[type] + '-direct-success').classList.remove('show');
    ghjUpdResetForm(type);
  }

  /* ════════════════ Start-up ════════════════ */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-direct]');
    if (!t) return;
    e.preventDefault();
    if (t.dataset.direct === 'choose-premium') {
      const card = document.querySelector('#' + t.dataset.cards + ' .plan-card[data-plan="premium60"]');
      if (!card || card.style.display === 'none') { say('The Premium plan is not on sale at the moment.'); return; }
      card.click(); card.focus({ preventScroll: true });
      say('Premium chosen: ' + (card.querySelector('.plan-price') || {}).textContent + '. You can change the plan further down before you submit.');
    }
    if (t.dataset.direct === 'back-to-form') { $(t.dataset.box).classList.remove('show'); $(t.dataset.form).style.display = ''; toTop(); }
    if (t.dataset.direct === 'another-job') anotherJob();
    if (t.dataset.direct === 'another-update') anotherUpdate(t.dataset.type);
  });
  function start() {
    setupJobForm();
    setupCompanyForm();
    setupTalentForm();
  }
  window.ghjSubmitJobDirect = submitJobDirect;
  window.ghjSubmitCompanyDirect = submitCompanyDirect;
  window.ghjSubmitTalentDirect = submitTalentDirect;
  window.ghjSubmitUpdateDirect = submitUpdateDirect;
  window.GHJDirect = { picker, submitJobDirect, submitCompanyDirect, uploadAll, undoUploads };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
