/* ============================================================
   GAMHUB JOBS — DASHBOARDS AND PLATFORM HOOKS  (js/ghj-dashboards.js)
   • /dashboard  — job seekers and employers (one page, tabs by need)
   • /admin      — administrators (the database refuses everyone else)
   • Hooks that ADD to existing flows without replacing them:
       - job, company and talent submissions are also saved to the
         database; the WhatsApp message still opens exactly as before
       - job pages get "Apply on GamHub Jobs", "Save job" and "Report"
         beside the existing application instructions
       - approved database jobs join the existing job board
   Needs js/ghj-platform.js. Loads before motion.js.
   ============================================================ */
(function () {
  'use strict';
  const P = () => window.GHJPlatform;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, cur) => (cur || 'GMD') + ' ' + Number(n || 0).toLocaleString('en-GB');
  const day = (iso) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const say = (msg, kind) => { if (typeof toast === 'function') toast(msg, kind || 'gold', 5000); };
  const LISTING = { job: 'Job posts', company: 'Company listing', talent: 'Talent profile' };
  const words = (s) => String(s || '').replace(/_/g, ' ');
  const $ = (sel, root) => (root || document).querySelector(sel);
  const STATUS_LABEL = { submitted: 'Submitted', reviewing: 'Reviewing', shortlisted: 'Shortlisted', interview: 'Interview', offered: 'Offered',
    hired: 'Hired', rejected: 'Not selected', withdrawn: 'Withdrawn', pending: 'Pending review', approved: 'Live', live: 'Live', closed: 'Closed',
    expired: 'Expired', change_pending: 'Changes waiting for review', paid: 'Paid', cancelled: 'Cancelled', failed: 'Failed',
    refunded: 'Refunded', partially_refunded: 'Partly refunded', hidden: 'Hidden', open: 'Open', resolved: 'Resolved', dismissed: 'Dismissed',
    new: 'New', contacted: 'Contacted', done: 'Done', awaiting_payment: 'Waiting for payment', changes_requested: 'Corrections requested',
    removed: 'Removed', unavailable: 'Not available', duplicate: 'Duplicate' };
  const REQUEST_LABEL = { social_media: 'Social media', update_company: 'Company update', update_job: 'Job update', update_talent: 'Talent profile update' };
  const KIND_LABEL = { cv: 'CV', certificate: 'Certificate', portfolio: 'Portfolio', job_attachment: 'Job document', company_document: 'Company document', other: 'Other' };
  /** A picture from public-media (checked by the database), or nothing. */
  const pic = (url, alt, cls) => (url && /^https?:\/\//.test(url) ? '<img src="' + esc(url) + '" alt="' + esc(alt || '') + '" class="' + (cls || 'ghj-pf-thumb') + '" loading="lazy">' : '');
  const fileButtons = (files) => (files || []).length ? '<div class="ghj-pf-files">' + files.map((f) => '<button class="btn btn-ghost btn-sm" data-act="open-doc" data-id="' + esc(f.id) + '">' +
    esc((KIND_LABEL[f.kind] ? KIND_LABEL[f.kind] + ': ' : '') + f.file_name) + '</button>').join('') + '</div>' : '';
  /** A small picker (js/ghj-direct.js) inside a dashboard form. */
  const pickerHtml = (id, label, accept, pickText, multiple) => '<label class="ghj-auth-label" for="' + id + '-input">' + esc(label) + '</label>' +
    '<div class="ghj-up" id="' + id + '" data-pick-text="' + esc(pickText) + '"><label class="btn btn-outline btn-sm ghj-up-pick"><span class="ghj-up-pick-text">' + esc(pickText) + '</span>' +
    '<input type="file" id="' + id + '-input" class="ghj-up-input" accept="' + accept + '"' + (multiple ? ' multiple' : '') + '></label><ul class="ghj-up-list" hidden></ul><p class="ghj-up-error" role="alert" hidden></p></div>';
  const IMAGES = 'image/png,image/jpeg,image/webp';
  const DOCS = '.pdf,.docx,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
  const progressBox = (id) => '<div class="ghj-up-progress" id="' + id + '" hidden><div class="ghj-up-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div><p aria-live="polite"></p></div>';
  const payStatus = (s) => s === 'pending' ? 'awaiting_payment' : s;   /* an unpaid order waits for money, not for review */
  const planName = (p) => ({ free: 'Free', premium30: 'Standard', premium60: 'Premium' })[p] || words(p);
  /** "6 months" for long plans, "30 days" for the others. */
  const duration = (d) => (d >= 180 ? Math.round(d / 30.4) + ' months' : d + (d === 1 ? ' day' : ' days'));
  /** An approved listing past its end date is no longer shown to visitors. */
  const statusOf = (x) => (x.status === 'pending' && x.awaiting_plan ? 'awaiting_payment' : x.status === 'approved' && x.expires_at && new Date(x.expires_at) <= new Date() ? 'expired' : x.status);
  const ended = (x, what) => (x.status !== 'hidden' && x.expires_at && new Date(x.expires_at) <= new Date() ? '<p class="ghj-pf-note">This ' + what + ' ended on ' + day(x.expires_at) + ' and is no longer shown. A free listing cannot be renewed for free: choose a paid plan to show it again. <button class="btn btn-gold btn-sm" data-act="dash-tab" data-tab="payments">See the plans</button></p>' : '');
  /** With a paid plan the payment comes first; until then nothing is submitted. */
  const unpaid = (x, type, what) => (x.awaiting_plan ? '<p class="ghj-pf-note"><b>Not submitted yet.</b> Your ' + what + ' ' + (x.pending_change ? 'changes are' : 'is') + ' saved, and waiting for the ' + esc(planName(x.awaiting_plan)) + ' payment. The confirmed payment sends it to our team for review. <button class="btn btn-gold btn-sm" data-act="pay-job" data-type="' + type + '" data-plan="' + esc(x.awaiting_plan) + '">Pay now</button></p>' : '');
  const premiumNote = (what) => '<p class="ghj-pf-note">' + what + ' <button class="btn btn-ghost btn-sm" data-act="dash-tab" data-tab="payments">See the Premium plan</button></p>';
  /** The page a notice is about. Links come from the database; only our own pages are followed. */
  function noticeLink(n) {
    if (!/^\/(dashboard|admin|discover)([/?]|$)/.test(n.link || '')) return '';
    if (n.link !== '/dashboard') return n.link;
    const about = /company/i.test(n.title) ? 'company' : /talent/i.test(n.title) ? 'talent' : 'jobs';
    return '/dashboard?tab=' + (n.kind === 'application' ? (/^New application/.test(n.title) ? 'jobs' : 'applications') : n.kind === 'service' ? 'company' : n.kind === 'review' ? about : 'notifications');
  }
  const noticeTitle = (n) => { const to = noticeLink(n); return to ? '<a href="' + esc(to) + '" data-act="notice"><b>' + esc(n.title) + '</b></a>' : '<b>' + esc(n.title) + '</b>'; };
  const badge = (s) => '<span class="ghj-pf-badge ghj-pf-' + esc(s) + '">' + esc(STATUS_LABEL[s] || words(s)) + '</span>';
  const signedOut = (text) => '<div class="ghj-profile-card ghj-pf-center">' + ghjArt('lock', 'art-mid') + '<h2 role="heading" aria-level="1">Please sign in</h2><p>' + text + '</p>' +
    '<button class="btn btn-gold" data-act="signin">Sign in</button></div>';

  /** Changes that wait for review are what the owner last wrote: the form starts from them, so a second save keeps the first.
      A waiting company change leaves out the fields its owner emptied; "emptied" names the fields where that counts. */
  const latest = (x, emptied) => (x.pending_change ? Object.assign({}, x, Object.fromEntries((emptied || []).map((k) => [k, ''])), x.pending_change) : x);
  const COMPANY_TEXTS = ['industry', 'location', 'website', 'email', 'phone', 'size', 'description'];
  /** The "update" buttons on the talent board, the companies page and the posting page: owners get their own form in the dashboard,
      everyone else the form that asks our team. */
  window.ghjUpdateMine = async function (btn, what) {
    const from = currentView;
    let mine = false;
    if (P() && P().signedIn()) {
      btn.disabled = true;
      try { mine = what === 'jobs' ? (await P().call('get_my_jobs')).some((j) => j.status !== 'closed') : !!(await P().account())[what]; } catch (err) { /* the request form still works */ }
      btn.disabled = false;
      if (currentView !== from) return; // the visitor went elsewhere meanwhile
    }
    if (!mine) { showView(what === 'jobs' ? 'update-job' : 'update-' + what); return; }
    history.pushState({ ghjView: 'dashboard' }, '', '/dashboard?tab=' + what);
    showView('dashboard');
  };
  const requestLine = (question, view) => '<p class="ghj-pf-muted">' + question + ' <a href="#" data-act="view" data-view="' + view + '">Send our team an update request</a>.</p>';

  /** What to tell the person. Errors made for people carry a code; anything else is a fault of the site and stays in the log. */
  function sentence(err) {
    if (err && err.code) return err.message;
    console.error('[GHJ]', err);
    return 'Something went wrong on our side. Please try again in a moment.';
  }
  /** Runs what a button does: the button turns and cannot be pressed again until there is an answer. A problem in a form that
      lies over the page is said inside that form, where the person is looking; what was typed stays. */
  async function guarded(btn, work) {
    const form = btn && btn.closest('#ghj-pf-modal form');
    if (form) form.querySelector('.ghj-form-error')?.remove();
    if (btn) { btn.disabled = true; btn.classList.add('btn-submitting'); GHJFeedback.busy(btn, true); }
    try { return await work(); }
    catch (err) {
      const text = sentence(err);
      if (form && form.isConnected) {
        const p = document.createElement('p');
        p.className = 'ghj-form-error'; p.setAttribute('role', 'alert'); p.textContent = text;
        form.querySelector('.ghj-pf-row:last-of-type').before(p);
        p.scrollIntoView({ block: 'nearest' });
      } else if (err && err.code === 'AUTH_REQUIRED') toast(text, 'error', 9000, { action: { label: 'Sign in', onClick: () => showAuthModal() } });
      else say(text, 'error');
      return undefined;
    }
    finally { if (btn) { btn.disabled = false; btn.classList.remove('btn-submitting'); GHJFeedback.busy(btn, false); } }
  }
  /** Puts "could not be loaded, try again" where a part of the page should have been. */
  function showProblem(host, err, retry) {
    sentence(err);
    host.replaceChildren(GHJFeedback.problem({ error: err, retry }));
  }
  function formValues(form) {
    const out = {};
    new FormData(form).forEach((v, k) => { out[k] = typeof v === 'string' ? v.trim() : v; });
    return out;
  }
  function csv(rows, name) {
    if (!rows || !rows.length) { say('Nothing to export.'); return; }
    const cols = Object.keys(rows[0]);
    // A leading ' stops spreadsheet programs from running typed text (=, +, -, @) as a formula.
    const cell = (v) => { let s = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v)); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' }));
    a.download = 'gamhub-' + name + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
  /** The receipt, shown on the page (pop-ups are often blocked); Print prints only the receipt. */
  function printReceipt(r) {
    const m = modal('<div class="ghj-pf-receipt"><h2>GamHub Jobs</h2><p class="ghj-pf-muted">Receipt ' + esc(r.number) + '</p><table class="ghj-pf-table">' +
      [['Date paid', day(r.paid_at)], ['Paid by', (r.payer ? r.payer + ', ' : '') + r.email], ['Item', r.item], ['Amount', money(r.amount, r.currency)],
        r.refunded_amount ? ['Refunded', money(r.refunded_amount, r.currency)] : null, ['Method', r.method], ['Reference', r.reference || '—']]
        .filter(Boolean).map(([k, v]) => '<tr><th scope="row">' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') +
      '</table><p class="ghj-pf-muted">gamhubjobs.com · Thank you.</p></div>' +
      '<div class="ghj-pf-row ghj-pf-noprint"><button class="btn btn-gold btn-sm" data-act="print-receipt">Print or save as PDF</button><button class="btn btn-ghost btn-sm" data-act="close-modal">Close</button></div>');
    document.body.classList.add('ghj-pf-print-receipt');
  }

  /* ════════════════ Hooks into existing submissions ════════════════ */
  function noteIn(containerId, html) {
    const box = document.getElementById(containerId);
    if (!box) return;
    let note = box.querySelector('.ghj-pf-sync');
    if (!note) { note = document.createElement('div'); note.className = 'ghj-pf-sync'; box.appendChild(note); }
    note.innerHTML = html;
  }
  const DASH_LINK = '<button class="btn btn-outline btn-sm" data-act="go-dashboard">Open my dashboard</button>';

  /** Saves a submission to the database after the existing flow has run. Never blocks or replaces the WhatsApp step. */
  async function recordSubmission(kind, payload, containerId) {
    const settings = await P().settings();
    if (!settings.platform_submissions) return;
    if (!P().signedIn()) {
      noteIn(containerId, '<p>This submission reaches us on WhatsApp. <a href="#" data-act="signin">Sign in</a> to also track it in your dashboard.</p>');
      return;
    }
    noteIn(containerId, '<p>Saving to your dashboard…</p>');
    try {
      let saved;
      if (kind === 'job') {
        saved = await P().submitJob(payload);
        if (!saved || !saved.id) throw P().friendly({ hint: 'NO_REPLY', message: 'GamHub Jobs did not confirm it.' });
        markLocalJob(payload, saved.id);
        const ref = saved.reference ? ' Reference <strong>' + esc(saved.reference) + '</strong>.' : '';
        if (saved.order) {
          await showOrder(containerId, saved.order, '<p><strong>Saved to your dashboard.</strong>' + ref + ' It goes to review once the payment is confirmed.</p>');
          P().resetAccount();
          return;
        }
        noteIn(containerId, '<p><strong>' + (saved.duplicate ? 'Already in your dashboard.' : 'Saved to your dashboard.') + '</strong>' + ref + ' It goes live after review; you will get a notice.</p>' + DASH_LINK);
      } else if (kind === 'company') {
        saved = await P().saveCompany(payload);
        if (!saved.order) noteIn(containerId, '<p><strong>Your company profile is saved.</strong> It goes live after review.</p>' + DASH_LINK);
      } else {
        saved = await P().saveTalent(payload);
        if (!saved.order) noteIn(containerId, '<p><strong>Your talent profile is saved.</strong> It goes live after review.</p>' + DASH_LINK);
      }
      P().resetAccount();
      if (kind !== 'job' && saved.order) await showOrder(containerId, saved.order, '<p><strong>Saved to your dashboard, not submitted yet.</strong> It goes to review once the payment is confirmed.</p>');
    } catch (err) {
      if (kind === 'job' && (err.code === 'PAYMENT_REQUIRED' || err.code === 'FREE_LIMIT')) {
        const plan = err.code === 'FREE_LIMIT' ? 'premium30' : payload.plan;
        await offerPayment('job', plan, containerId, true, sentence(err));
      } else {
        noteIn(containerId, '<p>Your WhatsApp submission still reaches us once you press Send there. ' + (err.code === 'TIMEOUT' ? '' : 'It could not also be saved to your dashboard: ') + esc(sentence(err)) + '</p>');
      }
    }
  }
  function markLocalJob(payload, dbId) {
    try {
      const jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
      const match = jobs.find((j) => !j._dbId && j.title === payload.title && j.submitted_at === payload.submitted_at);
      if (match) { match._dbId = dbId; saveData_raw(EMPLOYER_STORAGE.myJobs, jobs); }
    } catch (e) { /* the local copy is a convenience only */ }
  }
  async function offerPayment(type, plan, containerId, isDraft, why) {
    let order;
    try { order = await P().createOrder(type, plan); } catch (err) { noteIn(containerId, '<p>' + esc(sentence(err)) + '</p>'); return; }
    const draft = isDraft ? '<p>' + esc(why || '') + ' Your job is kept on this device as a draft: after paying, submit it from your dashboard.</p>' : '';
    await showOrder(containerId, order, draft);
  }
  async function showOrder(containerId, order, before) {
    const settings = await P().settings();
    noteIn(containerId, (before || '') + '<p><strong>' + esc(order.label) + ': ' + money(order.amount, order.currency) + '</strong> · order ' + esc(order.code) + '</p>' +
      '<div class="ghj-pf-row">' + (settings.online_payments ? '<button class="btn btn-gold btn-sm" data-act="pay-online" data-id="' + esc(order.id) + '">Pay online (ModemPay)</button>' : '') +
      (settings.manual_payments ? '<button class="btn btn-outline btn-sm" data-act="pay-whatsapp" data-order="' + esc(JSON.stringify(order)) + '">Arrange payment on WhatsApp</button>' : '') +
      DASH_LINK + '</div>');
  }

  function wrap(name, after) {
    const original = window[name];
    if (typeof original !== 'function') return;
    window[name] = async function () {
      const result = await original.apply(this, arguments);
      try { await after.apply(this, arguments); } catch (err) { console.warn('[GHJ platform]', name, err); }
      return result;
    };
  }

  /* ════════════════ Job pages: apply, save, report ════════════════ */
  const LOCAL_SAVED = 'folio_saved_jobs';
  const localSaved = () => { try { return JSON.parse(localStorage.getItem(LOCAL_SAVED)) || []; } catch (e) { return []; } };
  const setLocalSaved = (list) => { try { localStorage.setItem(LOCAL_SAVED, JSON.stringify(list)); } catch (e) { /* full */ } };
  let savedRefs = null;

  async function jobActions(job) {
    // The action bar under the job (Apply now, Save, Share) stays visible on every tab of the job page.
    const host = document.getElementById('jd-page-actions');
    if (!host || !job) return;
    let box = document.getElementById('ghj-pf-job-actions');
    if (!box) { box = document.createElement('div'); box.id = 'ghj-pf-job-actions'; host.appendChild(box); }
    const settings = await P().settings();
    const closed = typeof ghjJobIsClosed === 'function' && ghjJobIsClosed(job);
    const canApply = job._db && job._db.mode !== 'external' && !job._db.closed && !closed && settings.platform_applications;
    if (P().signedIn() && savedRefs === null) {
      try { savedRefs = (await P().call('get_saved_jobs')).map((s) => s.job_ref); } catch (e) { savedRefs = []; }
    }
    const isSaved = (savedRefs || []).includes(String(job.id)) || localSaved().some((s) => s.ref === String(job.id));
    // A job that takes applications only here: the existing Apply Now button opens the same form.
    const applyNow = host.querySelector('.jd-apply-btn-primary');
    if (canApply && job._db.mode === 'platform' && applyNow && !applyNow.disabled) {
      const fresh = applyNow.cloneNode(true);
      fresh.addEventListener('click', () => applyDialog(job._db.id, job.title));
      applyNow.replaceWith(fresh);
    }
    box.innerHTML = (canApply && job._db.mode !== 'platform' ? '<button class="jd-apply-btn jd-apply-btn-primary" data-act="apply" data-job="' + esc(job._db.id) + '" data-title="' + esc(job.title) + '">Apply on GamHub Jobs</button>' : '') +
      '<button class="jd-apply-btn jd-apply-btn-ghost" data-act="save-job" data-ref="' + esc(job.id) + '" data-title="' + esc(job.title) + '" aria-pressed="' + isSaved + '">' + (isSaved ? 'Saved' : 'Save job') + '</button>';
    const more = document.getElementById('jd-page-more');
    more.querySelector('[data-act="report"]')?.remove();
    more.insertAdjacentHTML('beforeend', '<button class="jd-apply-btn jd-apply-btn-ghost" data-act="report" data-type="job" data-target="' + esc(job._db ? job._db.id : job.id) + '">Report this job</button>');
  }

  async function toggleSave(btn) {
    const ref = btn.dataset.ref, title = btn.dataset.title, on = btn.getAttribute('aria-pressed') !== 'true';
    if (P().signedIn()) {   // said and shown as saved only when it is
      const done = await guarded(btn, async () => { await P().call(on ? 'save_job' : 'unsave_job', on ? { p_ref: ref, p_title: title } : { p_ref: ref }); return true; });
      if (!done) return;
      savedRefs = (savedRefs || []).filter((r) => r !== ref).concat(on ? [ref] : []);
    }
    const list = localSaved().filter((s) => s.ref !== ref);
    if (on) list.push({ ref, title, at: new Date().toISOString() });
    setLocalSaved(list);
    trackBookmarkToggled(ref, on ? 'add' : 'remove');
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'Saved' : 'Save job';
    say(on ? (P().signedIn() ? 'Saved to your account.' : 'Saved on this device. Sign in to keep it on every device.') : 'Removed from saved jobs.');
  }
  /** Saved on this device before signing in: carried over to the account, once. */
  async function syncLocalSaved() {
    const list = localSaved();
    for (const s of list) { try { await P().call('save_job', { p_ref: s.ref, p_title: s.title }); } catch (e) { break; } }
    savedRefs = null;
  }

  function modal(html) {
    closeModal();
    const wrapEl = document.createElement('div');
    wrapEl.className = 'ghj-pf-modal-backdrop'; wrapEl.id = 'ghj-pf-modal';
    wrapEl.innerHTML = '<div class="ghj-pf-modal" role="dialog" aria-modal="true">' + html + '</div>';
    wrapEl.addEventListener('click', (e) => { if (e.target === wrapEl || e.target.dataset.act === 'close-modal') closeModal(); });
    document.body.appendChild(wrapEl);
    const first = wrapEl.querySelector('input,select,textarea,button');
    if (first) first.focus();
    return wrapEl;
  }
  function closeModal() { const m = document.getElementById('ghj-pf-modal'); if (m) m.remove(); document.body.classList.remove('ghj-pf-print-receipt'); }

  async function applyDialog(jobId, title) {
    GHJAnalytics.track('application_started', Object.assign(GHJAnalytics.job(JOB_LISTINGS.find((j) => j._db && j._db.id === jobId)), { signed_in: P().signedIn() }));
    if (!P().signedIn()) { showAuthModal(() => applyDialog(jobId, title)); return; }
    // The window opens at once; the person's files follow.
    const opening = modal('<h2>Apply: ' + esc(title) + '</h2><div class="ghj-apply-wait">' + loading() + '</div><div class="ghj-pf-row"><button class="btn btn-ghost" type="button" data-act="close-modal">Cancel</button></div>');
    let docs = [];
    try { docs = await P().call('list_my_documents'); }
    catch (err) { if (opening.isConnected) showProblem(opening.querySelector('.ghj-apply-wait'), err, () => applyDialog(jobId, title)); return; }
    if (!opening.isConnected) return;   // closed while waiting
    const m = modal('<h2>Apply: ' + esc(title) + '</h2><form id="ghj-pf-apply">' +
      '<label class="ghj-auth-label">Your CV</label>' +
      (docs.length ? '<select name="doc" class="ghj-auth-input">' + docs.map((d) => '<option value="' + esc(d.id) + '">' + esc(d.file_name) + '</option>').join('') + '</select>'
        : '<p class="ghj-pf-muted">You have no uploaded CV yet. Choose one below (PDF or Word, up to 5 MB).</p>') +
      '<label class="ghj-auth-label">' + (docs.length ? 'Or upload a new CV' : 'Upload your CV') + '</label><input type="file" name="file" aria-label="Upload a CV" accept=".pdf,.docx" class="ghj-auth-input">' +
      '<label class="ghj-auth-label" for="ghj-in-cover">Cover letter (optional)</label><textarea id="ghj-in-cover" name="cover" rows="6" maxlength="6000" class="ghj-auth-input"></textarea>' + guideButton('cover-letter', 'ghj-in-cover', 6000, ' data-guide-job="' + esc(title) + '"') +
      pickerHtml('ghj-apply-extra', 'Certificates or portfolio (optional, up to 3: PDF, Word, JPG or PNG)', DOCS, 'Add files', true) +
      '<p class="ghj-pf-muted">The employer can open your CV and these files. Nobody else can.</p>' + progressBox('ghj-apply-progress') +
      '<div class="ghj-pf-row"><button class="btn btn-gold" type="submit">Send application</button><button class="btn btn-ghost" type="button" data-act="close-modal">Cancel</button></div></form>');
    const extra = window.GHJDirect ? window.GHJDirect.picker(m.querySelector('#ghj-apply-extra'), { kind: 'file', max: 3, fileKind: 'certificate' }) : null;
    let sentCv = null;
    m.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target; const file = form.file.files[0];
      const bar = progressBar('ghj-apply-progress');
      await guarded(form.querySelector('[type=submit]'), async () => {
        let docId = form.doc ? form.doc.value : null;
        if (file) {
          // A second try after a problem uses the CV that was already uploaded.
          if (!sentCv || sentCv.file !== file) sentCv = { file, id: (await P().uploadCv(file, (f) => bar.show('Uploading your CV… ' + Math.round(f * 100) + '%', f))).id };
          docId = sentCv.id;
        }
        if (!docId) throw P().friendly({ hint: 'CV_REQUIRED', message: 'Please choose or upload your CV.' });
        const uploaded = [];
        let app, filesLost = false;
        try {
          for (const f of (extra ? extra.files() : [])) {
            uploaded.push(await P().uploadFile(f, /portfolio/i.test(f.name) ? 'portfolio' : 'certificate', (x) => bar.show('Uploading ' + f.name + '… ' + Math.round(x * 100) + '%', x)));
          }
          bar.show('Sending your application…', 1);
          app = await P().call('apply_to_job', { p_job: jobId, p_document: docId, p_cover_letter: form.cover.value });
        } catch (err) {
          for (const d of uploaded) { try { await P().deleteDocument(d.id); } catch (x) { /* best effort */ } }
          bar.hide();
          throw err;
        }
        // From here on the application is in: a problem with the extra files must not read as "not sent".
        if (uploaded.length) await P().call('add_application_documents', { p_application: app.id, p_documents: uploaded.map((d) => d.id) }).catch(() => { filesLost = true; });
        closeModal();
        toast(filesLost ? 'Application sent with your CV. The extra files could not be added to it.' : 'Application sent.', filesLost ? 'warning' : 'success', 9000, { action: { label: 'See my applications', onClick: () => { history.pushState({ ghjView: 'dashboard' }, '', '/dashboard?tab=applications'); showView('dashboard'); } } });
      });
    });
  }

  function reportDialog(type, target, reason) {
    if (!P().signedIn()) { showAuthModal(() => reportDialog(type, target, reason)); return; }
    const m = modal('<h2>Report this ' + esc(type) + '</h2><form><label class="ghj-auth-label" for="ghj-in-reason">Reason</label><select id="ghj-in-reason" name="reason" class="ghj-auth-input">' +
      [['scam', 'Looks like a scam or asks for money'], ['wrong_information', 'Wrong information'], ['offensive', 'Offensive'], ['duplicate', 'Duplicate'],
        [type === 'post' ? 'unavailable' : 'expired', type === 'post' ? 'The video does not work any more' : 'No longer available'], ['other', 'Something else']].map(([v, l]) => '<option value="' + v + '"' + (v === reason ? ' selected' : '') + '>' + l + '</option>').join('') +
      '</select><label class="ghj-auth-label" for="ghj-in-detail">Details (optional)</label><textarea id="ghj-in-detail" name="detail" rows="4" maxlength="2000" class="ghj-auth-input"></textarea>' +
      '<div class="ghj-pf-row"><button class="btn btn-gold" type="submit">Send report</button><button class="btn btn-ghost" type="button" data-act="close-modal">Cancel</button></div></form>');
    m.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await guarded(e.target.querySelector('[type=submit]'), async () => {
        await P().call('report_content', { p_type: type, p_target: target, p_reason: e.target.reason.value, p_detail: e.target.detail.value });
        closeModal(); say('Thank you. Our team will look at it.', 'success');
      });
    });
  }

  function contactTalent(profile) {
    if (typeof trackTalentContactClick === 'function') trackTalentContactClick(profile.category);
    if (!P().signedIn()) { showAuthModal(() => contactTalent(profile)); return; }
    const m = modal('<h2>Write to ' + esc(profile.name) + '</h2><p class="ghj-pf-muted">They get your message in their dashboard, together with your email address so they can answer you.</p>' +
      '<form><label class="ghj-auth-label" for="ghj-talent-msg">Your message</label><textarea id="ghj-talent-msg" name="message" rows="6" minlength="20" maxlength="1500" required class="ghj-auth-input"></textarea>' + guideButton('talent-message', 'ghj-talent-msg', 1500, ' data-guide-person="' + esc(profile.name) + '"') +
      '<div class="ghj-pf-row"><button class="btn btn-gold" type="submit">Send message</button><button class="btn btn-ghost" type="button" data-act="close-modal">Cancel</button></div></form>');
    m.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await guarded(e.target.querySelector('[type=submit]'), async () => {
        await P().call('contact_talent', { p_slug: profile.id, p_message: e.target.message.value });
        closeModal(); say('Message sent.', 'success');
      });
    });
  }

  /* ════════════════ Dashboard ════════════════ */
  const DASH_TABS = [['overview', 'Overview'], ['applications', 'Applications'], ['documents', 'CVs and documents'], ['saved', 'Saved'],
    ['jobs', 'My jobs'], ['company', 'Company'], ['talent', 'Talent profile'], ['contributor', 'Videos and rewards'], ['payments', 'Payments and credits'], ['notifications', 'Notices'], ['settings', 'Settings']];
  let dashTab = 'overview';
  // Icons: Lucide (lucide.dev, ISC licence).
  const TAB_ICON = {
    'job-search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    overview: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    applications: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    documents: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    saved: '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    jobs: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    company: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
    companies: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
    talent: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    payments: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/><path d="M6 14h2"/>',
    credits: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    notifications: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    users: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    reports: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    service_requests: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>',
    audit: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    research: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    contributor: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m10 8 6 4-6 4Z"/>',
    discover: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m10 8 6 4-6 4Z"/>',
    arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  };
  const icon = (k) => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (TAB_ICON[k] || '') + '</svg>';
  const loading = () => (window.GHJFeedback ? '<div role="status" aria-label="Loading">' + GHJFeedback.skeleton.list(3) + '</div>' : '<p class="ghj-pf-muted">Loading…</p>');
  /** A figure that opens the tab it belongs to. */
  const statLink = (n, label, act, tab) => '<button type="button" class="ghj-pf-stat" data-act="' + act + '" data-tab="' + tab + '"><b>' + esc(n) + '</b><span>' + esc(label) + '</span></button>';
  const todoRow = (act, tab, text, n) => '<li><button type="button" data-act="' + act + '" data-tab="' + tab + '" data-view="' + tab + '">' + icon(tab) + '<span>' + esc(text) + '</span>' + (n === undefined ? '' : '<b>' + esc(n) + '</b>') + icon('arrow') + '</button></li>';
  /** Bars of one measure. Every bar carries its number, so the list also reads as a table. */
  const bars = (rows) => {
    const top = Math.max(1, ...rows.map((r) => r[1]));
    return '<ul class="bars">' + rows.map(([name, n]) => '<li><span>' + esc(name) + '</span><div><i style="--v:' + (n / top).toFixed(3) + '"></i><b>' + esc(n) + '</b></div></li>').join('') + '</ul>';
  };

  /** The sections of a dashboard: a list beside the page, and on a phone one choice field that shows where you are. */
  const sections = (act, label, tabs, on, count) => '<label class="ghj-pf-pick"><span>Section</span><select class="ghj-auth-input" data-pick>' +
      tabs.map(([k, l]) => '<option value="' + k + '"' + (k === on ? ' selected' : '') + '>' + l + (count[k] ? ' (' + count[k] + ')' : '') + '</option>').join('') + '</select></label>' +
    '<div class="ghj-pf-tabs" role="tablist" aria-label="' + label + '">' + tabs.map(([k, l]) => '<button role="tab" class="ghj-pf-tab' + (k === on ? ' active' : '') + '" aria-selected="' + (k === on) + '" data-act="' + act + '" data-tab="' + k + '">' + icon(k) + l +
      (count[k] ? ' <span class="ghj-pf-count">' + count[k] + '</span>' : '') + '</button>').join('') + '</div>';

  /** What a record holds, in words: used for changes waiting for review and for the activity log. */
  const inWords = (v) => (v === true ? 'yes' : v === false ? 'no' : v === null || v === '' ? 'empty' : Array.isArray(v) ? (v.length ? v.map(inWords).join(', ') : 'none') : typeof v === 'object' ? Object.entries(v).map(([k, x]) => words(k) + ' ' + inWords(x)).join(', ') : String(v));
  const facts = (o) => '<dl class="ghj-pf-facts">' + Object.entries(o).map(([k, v]) => '<div><dt>' + esc(words(k)) + '</dt><dd>' + esc(inWords(v)) + '</dd></div>').join('') + '</dl>';

  /** On a tablet the sections are one row that scrolls sideways: bring the chosen one into sight. */
  function showActiveTab(root) {
    const row = root.querySelector('.ghj-pf-tabs'), on = root.querySelector('.ghj-pf-tab.active');
    if (row && on && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }

  /** Another section was chosen: mark it and show that it is loading, before the answer is here. */
  function turnTo(root, tab) {
    const panel = root.querySelector('.ghj-pf-panel'), on = root.querySelector('.ghj-pf-tab.active');
    if (!panel || !on || on.dataset.tab === tab) return;
    root.querySelectorAll('.ghj-pf-tab').forEach((t) => { t.classList.toggle('active', t.dataset.tab === tab); t.setAttribute('aria-selected', String(t.dataset.tab === tab)); });
    const pick = root.querySelector('[data-pick]');
    if (pick) pick.value = tab;
    // A new box: an answer that is still on its way for the section before writes into the old one, which nobody sees.
    const fresh = panel.cloneNode(false);
    fresh.innerHTML = loading();
    panel.replaceWith(fresh);
  }
  /** The page itself before anything is known about the account. */
  const opening = (title) => '<div class="ghj-acct-heading"><h1>' + title + '</h1></div>' + loading();

  let dashRun = 0, adminRun = 0;   // a slow answer never draws over the section that was chosen after it
  async function renderDashboard(tab) {
    const root = document.getElementById('ghj-dash-root');
    if (!root) return;
    const run = ++dashRun;
    const params = new URLSearchParams(location.search);
    dashTab = [tab, params.get('tab'), params.has('renew') ? 'payments' : ''].find((k) => DASH_TABS.some((t) => t[0] === k)) || dashTab;
    if (!P().signedIn()) { root.innerHTML = signedOut('Your dashboard shows your applications, CVs, jobs and payments.'); return; }
    if (root.querySelector('.ghj-pf-shell')) turnTo(root, dashTab); else root.innerHTML = opening('My dashboard');
    let acct;
    try { acct = await P().account(true); } catch (err) { if (run === dashRun) showProblem(root, err, () => renderDashboard(tab)); return; }
    if (run !== dashRun) return;
    const employer = acct.profile && acct.profile.account_type === 'employer';
    const order = employer ? ['overview', 'jobs', 'company', 'payments', 'notifications', 'applications', 'documents', 'saved', 'talent', 'contributor', 'settings']
      : ['overview', 'applications', 'documents', 'saved', 'talent', 'contributor', 'payments', 'notifications', 'jobs', 'company', 'settings'];
    const tabs = order.map((k) => DASH_TABS.find((t) => t[0] === k));
    root.innerHTML = '<div class="ghj-acct-heading"><h1>My dashboard</h1><p>' + esc(acct.email) + (acct.profile.is_admin ? ' · <a href="/admin" data-act="go-admin">Admin dashboard</a>' : '') + ' · <a href="#" data-guides>Guides</a></p></div>' +
      '<div class="ghj-pf-shell">' + sections('dash-tab', 'Dashboard', tabs, dashTab, { notifications: acct.unread }) +
      '<div id="ghj-dash-panel" class="ghj-pf-panel" role="tabpanel">' + loading() + '</div></div>';
    showActiveTab(root);
    const panel = document.getElementById('ghj-dash-panel');
    try { await DASH[dashTab](panel, acct); }
    catch (err) { showProblem(panel, err, () => renderDashboard(dashTab)); }
  }

  const statTile = (n, label) => '<div class="ghj-pf-stat"><b>' + esc(n) + '</b><span>' + esc(label) + '</span></div>';

  /** Credits earned by sharing videos. A failure is not "none": someone could pay for what they have already earned. */
  const freeCredits = () => P().call('get_my_talent_credits').then((c) => c || { left: 0 });
  /** The switches, where a wrong guess would mislead (how to pay, the administrators' page). */
  const sureSettings = async () => { const s = await P().settings(true); if (s.unsure) throw P().friendly({ message: 'Failed to fetch' }); return s; };

  const DASH = {
    async overview(el, acct) {
      const employer = acct.profile.account_type === 'employer';
      const [apps, notices, docs, mine] = await Promise.all([P().call('get_my_applications'), P().call('get_my_notifications', { p_limit: 4 }),
        employer ? [] : P().call('list_my_documents'), employer ? P().call('get_my_jobs') : []]);
      const active = apps.filter((a) => !['withdrawn', 'rejected', 'hired'].includes(a.status)).length;
      const company = acct.company ? STATUS_LABEL[statusOf(acct.company)] || acct.company.status : 'Not added';
      const talent = acct.talent ? STATUS_LABEL[statusOf(acct.talent)] || acct.talent.status : 'Not added';
      // Only steps this person has not done yet.
      const todo = (employer
        ? [!acct.company && ['company', 'Add your company profile'], !mine.length && ['jobs', 'Post your first job']]
        : [!acct.talent && ['talent', 'Create a talent profile so employers can find you'], !docs.length && ['documents', 'Upload your CV, ready for applications'], !apps.length && ['job-search', 'Find a job and apply', 'view']])
        .concat([!acct.profile.full_name && ['settings', 'Add your name'], acct.unread > 0 && ['notifications', 'Read your new notices']]).filter(Boolean);
      el.innerHTML = '<div class="dash-top"><div>' + GHJTour.offer(employer ? 'hiring' : 'my-dashboard', '<b>New to your dashboard?</b> A short guide shows where everything is.') + '<div class="ghj-pf-stats">' + (employer
        ? statLink(mine.length, 'My jobs', 'dash-tab', 'jobs') + statLink(acct.credits_left, 'Job posting credits', 'dash-tab', 'payments') + statLink(company, 'Company profile', 'dash-tab', 'company')
        : statLink(active, 'Active applications', 'dash-tab', 'applications') + statLink(docs.length, 'Uploaded files', 'dash-tab', 'documents') + statLink(talent, 'Talent profile', 'dash-tab', 'talent')) +
        statLink(acct.unread, 'Unread notices', 'dash-tab', 'notifications') + '</div>' +
        '<div class="ghj-pf-row"><a class="btn btn-gold btn-sm" ' + (employer ? 'href="/post-a-job" data-act="view" data-view="employer">Post a job' : 'href="/job-search" data-act="view" data-view="job-search">Find jobs') + '</a>' +
        (employer ? '<a class="btn btn-ghost btn-sm" href="/talent-board" data-act="view" data-view="talent-board">Browse talent</a>'
          : '<a class="btn btn-ghost btn-sm" href="/cv-builder" data-act="view" data-view="wizard">CV builder</a><a class="btn btn-ghost btn-sm" href="/cover-letter" data-act="view" data-view="coverletter">Cover letter</a>') + '</div></div>' + ghjArt('dashboard', 'dash-scene').replace('480" height="300', '500" height="200') + '</div>' +
        '<div class="ghj-pf-cols"><div>' +
        (todo.length ? '<div class="ghj-profile-card"><h3>Next steps</h3><ul class="ghj-pf-todo">' + todo.map(([k, text, how]) => todoRow(how || 'dash-tab', k, text)).join('') + '</ul></div>' : '') +
        (apps.length ? '<div class="ghj-profile-card"><h3>Latest applications</h3><ul class="ghj-pf-list">' + apps.slice(0, 4).map((x) => '<li><span>' + esc(x.job.title) + '<br><small>' + esc(x.job.company) + ' · ' + day(x.created_at) + '</small></span>' + badge(x.status) + '</li>').join('') + '</ul></div>' : '') +
        (!todo.length && !apps.length ? '<div class="ghj-profile-card"><h3>Next steps</h3><p>You are all set. New activity shows up here.</p></div>' : '') +
        '</div><div class="ghj-profile-card"><h3>Latest notices</h3>' + (notices.length ? '<ul class="ghj-pf-list ghj-pf-notices">' + notices.map((n) => '<li class="' + (n.read ? '' : 'unread') + '"><span>' + noticeTitle(n) + '<br><small>' + day(n.created_at) + '</small></span></li>').join('') + '</ul>'
          : ghjArt('bell', 'art-mid') + '<p>No notices yet. We tell you here when an application, a review or a payment changes.</p>') + '</div></div>' +
        '<p class="ghj-pf-muted">This dashboard is arranged for ' + (employer ? 'an employer' : 'a job seeker') + '. <button class="btn btn-ghost btn-sm" data-act="account-type" data-type="' + (employer ? 'job_seeker' : 'employer') + '">' +
        (employer ? 'Switch to job seeker' : 'Switch to employer') + '</button></p>';
    },
    async applications(el) {
      const apps = await P().call('get_my_applications');
      el.innerHTML = apps.length ? apps.map((a) => '<div class="ghj-profile-card"><div class="ghj-pf-head"><div><h3>' + esc(a.job.title) + '</h3><p class="ghj-pf-muted">' + esc(a.job.company) +
        (a.job.location ? ' · ' + esc(a.job.location) : '') + ' · applied ' + day(a.created_at) + (a.document ? ' · CV: ' + esc(a.document.file_name) : '') + '</p></div>' + badge(a.status) + '</div>' +
        '<ol class="ghj-pf-timeline">' + a.history.map((h) => '<li><b>' + esc(STATUS_LABEL[h.status] || h.status) + '</b> · ' + day(h.at) + (h.note ? '<br><span>' + esc(h.note) + '</span>' : '') + '</li>').join('') + '</ol>' +
        (['withdrawn', 'rejected', 'hired'].includes(a.status) ? '' : '<button class="btn btn-ghost btn-sm" data-act="withdraw" data-id="' + esc(a.id) + '">Withdraw</button>') + '</div>').join('')
        : '<div class="ghj-profile-card ghj-pf-center">' + ghjArt('folder', 'art-mid') + '<p>No applications yet. Applications you send with "Apply on GamHub Jobs" are listed here. Applications sent by email or on an employer\'s own website are not.</p><a class="btn btn-gold btn-sm" href="/job-search" data-act="view" data-view="job-search">Find jobs</a></div>';
    },
    async documents(el) {
      const [docs, saved] = await Promise.all([P().call('list_my_documents'), P().call('list_my_saved_documents')]);
      el.innerHTML = '<div class="ghj-profile-card"><h3>Uploaded CVs and documents</h3><p class="ghj-pf-muted">Private: only you, employers you apply to, and GamHub Jobs staff can open them. CVs: PDF or Word. Certificates and portfolio: PDF, Word, JPG or PNG. Up to 5 MB each, 30 files in all. Files are not virus-scanned.</p>' +
        (docs.length ? '<ul class="ghj-pf-list">' + docs.map((d) => '<li><span>' + esc(d.file_name) + ' <small>' + esc(KIND_LABEL[d.kind] || d.kind) + ' · ' + Math.ceil(d.size_bytes / 1024) + ' KB · ' + day(d.created_at) + '</small></span><span>' +
          '<button class="btn btn-ghost btn-sm" data-act="open-doc" data-id="' + esc(d.id) + '">Open</button><button class="btn btn-ghost btn-sm" data-act="delete-doc" data-id="' + esc(d.id) + '">Delete</button></span></li>').join('') + '</ul>' : '<div class="art-row">' + ghjArt('cv') + '<p>No files uploaded yet.</p></div>') +
        '<div class="ghj-pf-row"><label class="btn btn-outline btn-sm ghj-pf-file">Upload a CV<input type="file" accept=".pdf,.docx" data-act="upload-cv" data-kind="cv" hidden></label>' +
        '<label class="btn btn-outline btn-sm ghj-pf-file">Upload a certificate<input type="file" accept="' + DOCS + '" data-act="upload-cv" data-kind="certificate" hidden></label>' +
        '<label class="btn btn-outline btn-sm ghj-pf-file">Upload portfolio work<input type="file" accept="' + DOCS + '" data-act="upload-cv" data-kind="portfolio" hidden></label></div></div>' +
        '<div class="ghj-profile-card"><h3>Saved CVs</h3><p class="ghj-pf-muted">Keep a copy of your CV builder work in your account, to open on any device.</p>' +
        (saved.length ? '<ul class="ghj-pf-list">' + saved.map((d) => '<li><span>' + esc(d.title) + ' <small>' + (d.kind === 'cv' ? 'CV' : 'Cover letter') + ' · ' + day(d.updated_at) + '</small></span><span>' +
          (d.kind === 'cv' ? '<button class="btn btn-ghost btn-sm" data-act="restore-cv" data-id="' + esc(d.id) + '">Open in CV builder</button>' : '') +
          '<button class="btn btn-ghost btn-sm" data-act="delete-saved-doc" data-id="' + esc(d.id) + '">Delete</button></span></li>').join('') + '</ul>' : '<p>Nothing saved yet.</p>') +
        '<button class="btn btn-outline btn-sm" data-act="save-cv">Save my current CV to my account</button></div>';
      el._saved = saved;
    },
    async saved(el) {
      const [list, posts] = await Promise.all([P().call('get_saved_jobs'), P().call('get_saved_posts').catch(() => [])]);
      el.innerHTML = '<div class="ghj-profile-card"><h3>Saved jobs</h3>' + (list.length ? '<ul class="ghj-pf-list">' + list.map((s) => '<li><a href="/job/' + encodeURIComponent(s.job_ref) + '" data-act="open-job" data-ref="' + esc(s.job_ref) + '">' + esc(s.title || s.job_ref) + '</a>' +
        '<span><small>' + day(s.saved_at) + '</small><button class="btn btn-ghost btn-sm" data-act="unsave" data-ref="' + esc(s.job_ref) + '">Remove</button></span></li>').join('') + '</ul>'
        : '<div class="art-row">' + ghjArt('saved') + '<p>Use "Save job" on any job page to keep it here.</p></div>') + '</div>' +
        '<div class="ghj-profile-card"><h3>Saved videos and posts</h3>' + (posts.length ? '<ul class="ghj-pf-list">' + posts.map((s) => '<li><a href="/discover?post=' + esc(s.id) + '" data-act="notice">' + esc((s.title || s.body || '').slice(0, 100)) + '</a>' +
          '<button class="btn btn-ghost btn-sm" data-act="unsave-post" data-id="' + esc(s.id) + '">Remove</button></li>').join('') + '</ul>'
        : '<div class="art-row">' + ghjArt('discover') + '<p>Use the save button on <a href="/discover" data-act="view" data-view="discover">Discover</a> to keep a video or post here.</p></div>') + '</div>';
    },
    async jobs(el, acct) {
      const jobs = await P().call('get_my_jobs');
      const drafts = (loadData_raw(EMPLOYER_STORAGE.myJobs) || []).filter((j) => j._local && !j._dbId);
      el.innerHTML = '<div class="ghj-pf-row"><a class="btn btn-gold btn-sm" href="/post-a-job" data-act="view" data-view="employer">Post a new job</a><span class="ghj-pf-muted">' +
        acct.credits_left + ' paid posting credits left · free listing ' + (acct.free_job_used ? 'used' : 'available') + '</span></div>' +
        (drafts.length ? '<div class="ghj-profile-card"><h3>Drafts on this device</h3><p class="ghj-pf-muted">Sent on WhatsApp but not yet in your dashboard.</p><ul class="ghj-pf-list">' +
          drafts.map((d) => '<li><span>' + esc(d.title) + ' <small>' + esc(d.plan_label || d.plan || '') + '</small></span><button class="btn btn-outline btn-sm" data-act="submit-draft" data-local="' + esc(d.id) + '">Submit for review' +
            ((d.plan || 'free') === 'free' && acct.free_job_used ? ' (uses 1 paid post)' : '') + '</button></li>').join('') + '</ul></div>' : '') +
        (jobs.length ? jobs.map((j) => '<div class="ghj-profile-card" id="job-' + esc(j.id) + '"><div class="ghj-pf-head"><div class="ghj-pf-row" style="margin:0;flex-wrap:nowrap">' + pic(j.logo_url, j.company + ' logo') + '<div><h3>' + esc(j.title) + '</h3><p class="ghj-pf-muted">' + esc(j.company) + ' · ' + esc(planName(j.plan)) + ' listing' +
          (j.reference ? ' · <b>' + esc(j.reference) + '</b>' : '') + ' · submitted ' + day(j.submitted_at) + (j.expires_at ? ' · ends ' + day(j.expires_at) : '') + '</p></div></div>' + badge(j.status) + '</div><div>' +
          (j.status === 'changes_requested' ? '<p class="ghj-pf-note"><b>Corrections requested:</b> ' + esc(j.review_note || '') + ' Use <b>Edit</b> to correct it; it then goes back for review.</p>' : (j.review_note ? '<p class="ghj-pf-note">Review note: ' + esc(j.review_note) + '</p>' : '')) +
          (j.status === 'awaiting_payment' ? '<p class="ghj-pf-note"><b>Not submitted yet.</b> Your job is saved, and waiting for payment. The confirmed payment sends it to our team for review. <button class="btn btn-gold btn-sm" data-act="pay-job" data-plan="' + esc(j.plan) + '">Pay now</button></p>' : '') +
          (j.status === 'expired' ? '<p class="ghj-pf-note">This job ended on ' + day(j.expires_at) + ' and is no longer shown. To show it again, post it again with the Standard or Premium plan. <a class="btn btn-gold btn-sm" href="/post-a-job" data-act="view" data-view="employer">See the plans</a></p>' : '') +
          fileButtons(j.attachments) +
          (j.change_pending ? '<p class="ghj-pf-note">Your changes are waiting for review. <button class="btn btn-ghost btn-sm" data-act="cancel-change" data-id="' + esc(j.id) + '">Cancel changes</button></p>' : '') +
          '</div><div class="ghj-pf-row">' +
          '<button class="btn btn-outline btn-sm" data-act="applicants" data-id="' + esc(j.id) + '">Applicants (' + j.applications.total + (j.applications.new ? ', ' + j.applications.new + ' new' : '') + ')</button>' +
          (j.status !== 'closed' ? '<button class="btn btn-ghost btn-sm" data-act="edit-job" data-id="' + esc(j.id) + '">Edit</button><button class="btn btn-ghost btn-sm" data-act="close-job" data-id="' + esc(j.id) + '">Close</button>' : '') +
          '<button class="btn btn-ghost btn-sm" data-act="delete-job" data-id="' + esc(j.id) + '">Delete</button></div><div class="ghj-pf-applicants"></div></div>').join('')
          : '<div class="ghj-profile-card ghj-pf-center">' + ghjArt('post', 'art-mid') + '<p>No jobs in your dashboard yet.</p></div>') + requestLine('Is a job you posted missing here?', 'update-job');
      el._jobs = jobs;
    },
    async company(el, acct) {
      const c = acct.company || {}, f = latest(c, COMPANY_TEXTS);
      const [stats, requests, docs] = await Promise.all([acct.company ? P().call('get_my_company_stats') : null, P().call('get_my_service_requests'), P().call('list_my_documents')]);
      const companyDocs = docs.filter((d) => d.kind === 'company_document');
      const premium = c.plan === 'premium60';
      const held = c.held_media ? [c.held_media.logo_url].concat(c.held_media.gallery || []).filter(Boolean) : [];
      el.innerHTML = (acct.company ? '<div class="ghj-pf-stats">' + statTile(stats.jobs.live, 'Live jobs') + statTile(stats.jobs.pending, 'Waiting for review') +
          statTile(stats.applications, 'Applications') + statTile((stats.by_status.hired || 0), 'Hired') + '</div>' : '') +
        '<div class="ghj-profile-card"><div class="ghj-pf-head"><h3>Company profile</h3>' + (acct.company ? badge(statusOf(c)) : '') + '</div>' + (acct.company ? unpaid(c, 'company', 'company profile') + ended(c, 'company listing') : '') +
        (c.review_note ? '<p class="ghj-pf-note">Review note: ' + esc(c.review_note) + '</p>' : '') + (c.pending_change && !c.awaiting_plan ? '<p class="ghj-pf-note">Your latest changes are waiting for review.</p>' : '') +
        '<form data-form="company" class="ghj-pf-form">' + field('name', 'Company name', f.name, true) + listChoice('industry', 'Industry', f.industry, 'ac-industry') + listChoice('location', 'Location', f.location, 'ac-location') +
        field('website', 'Website (https://…)', f.website) + field('email', 'Contact email', f.email) + field('phone', 'Phone', f.phone) + listChoice('size', 'Size', f.size, 'ac-size') +
        area('description', 'About the company', f.description, 'company-description', 1000) +
        (c.logo_url || (c.gallery || []).length ? '<p class="ghj-pf-muted">Current pictures:</p><div class="ghj-pf-thumbs">' + pic(c.logo_url, 'Logo') + (c.gallery || []).map((g) => pic(g, 'Company picture')).join('') + '</div>' : '') +
        (held.length ? '<p class="ghj-pf-muted">Kept for you, and shown when your Premium plan starts:</p><div class="ghj-pf-thumbs">' + held.map((g) => pic(g, 'Waiting for Premium')).join('') + '</div>' : '') +
        (premium ? pickerHtml('ghj-co-logo', c.logo_url ? 'Replace the logo (PNG, JPG or WebP, 2 MB)' : 'Logo (PNG, JPG or WebP, 2 MB)', IMAGES, 'Choose logo', false) +
          pickerHtml('ghj-co-gallery', (c.gallery || []).length ? 'Replace the company pictures (up to 6)' : 'Company pictures (up to 6)', IMAGES, 'Choose pictures', true) +
          progressBox('ghj-co-progress') : premiumNote('A logo, company pictures and supporting documents come with the Premium plan.')) +
        '<button class="btn btn-gold btn-sm" type="submit">' + (acct.company ? 'Save changes' : 'Create company profile') + '</button></form>' +
        (premium || companyDocs.length ? '<h4>Supporting documents</h4><p class="ghj-pf-muted">Only you and the GamHub Jobs team can open them.</p>' + fileButtons(companyDocs) : '') +
        (premium ? '<label class="btn btn-outline btn-sm ghj-pf-file">Upload a company document<input type="file" accept="' + DOCS + '" data-act="upload-cv" data-kind="company_document" hidden></label>' : '') +
        (acct.company ? '<p class="ghj-pf-muted">Plan: ' + esc(planName(c.plan)) + (c.expires_at ? ' · listed until ' + day(c.expires_at) : '') + '</p>' : requestLine('Is your company already listed, but not in your account?', 'update-company')) + '</div>' +
        (acct.company && stats.per_job.length ? '<div class="ghj-profile-card"><h3>Recruitment statistics</h3><table class="ghj-pf-table"><thead><tr><th>Job</th><th>Applications</th><th>Hired</th></tr></thead><tbody>' +
          stats.per_job.map((r) => '<tr><td>' + esc(r.title) + '</td><td>' + r.applications + '</td><td>' + r.hired + '</td></tr>').join('') + '</tbody></table>' +
          '<button class="btn btn-ghost btn-sm" data-act="stats-csv">Download CSV</button></div>' : '') +
        '<div class="ghj-profile-card"><h3>Social media management</h3><p class="ghj-pf-muted">Ask the GamHub Jobs team to manage your recruitment posts on social media. We will contact you with a quote.</p>' +
        (requests.length ? '<ul class="ghj-pf-list">' + requests.map((r) => '<li><span><strong>' + esc(REQUEST_LABEL[r.service] || words(r.service)) + '</strong> ' + esc(r.reference || '') + ': ' + esc(r.message.slice(0, 80)) + ' <small>' + day(r.created_at) + '</small>' + (r.admin_note ? '<br><small>Note from GamHub Jobs: ' + esc(r.admin_note) + '</small>' : '') + '</span>' + badge(r.status) + '</li>').join('') + '</ul>' : '') +
        '<form data-form="service" class="ghj-pf-form">' + area('message', 'What would you like?', '', 'service-request', 3000) + '<button class="btn btn-outline btn-sm" type="submit">Send request</button></form></div>';
      el._stats = stats;
      el._logo = el._gallery = null;
      if (window.GHJDirect && premium) {
        el._logo = window.GHJDirect.picker(el.querySelector('#ghj-co-logo'), { kind: 'picture', max: 1 });
        el._gallery = window.GHJDirect.picker(el.querySelector('#ghj-co-gallery'), { kind: 'picture', max: 6 });
      }
    },
    contributor: (el) => window.ghjPanel('contributor', el),
    async talent(el, acct) {
      const t = acct.talent || {}, f = latest(t);
      const free = await freeCredits();
      el.innerHTML = (free.left ? '<div class="ghj-profile-card" id="ghj-free-credit"><h3>You have ' + free.left + ' free talent listing credit' + (free.left > 1 ? 's' : '') + '</h3><p>One credit pays for ' + esc(free.label) + ' for ' + duration(free.days) + ', with nothing to pay. You earned it by sharing videos.</p>' +
        (acct.talent ? '<button class="btn btn-gold btn-sm" data-act="use-credit">Use one free credit</button>' : '<p class="ghj-pf-muted">Create your profile below first. Then you can use the credit here.</p>') + '</div>' : '') + '<div class="ghj-profile-card"><div class="ghj-pf-head"><h3>Talent profile</h3>' + (acct.talent ? badge(statusOf(t)) : '') + '</div>' + (acct.talent ? unpaid(t, 'talent', 'talent profile') + ended(t, 'profile') : '') +
        (acct.talent ? '<p class="ghj-pf-muted">Shown on the talent board: ' + (t.visibility === 'public' && statusOf(t) === 'approved' ? 'yes' : 'no') + ' · ' + esc(planName(t.plan)) + ' plan' + (t.expires_at ? ' until ' + day(t.expires_at) : '') +
          ' <button class="btn btn-ghost btn-sm" data-act="talent-visibility" data-on="' + (t.visibility !== 'public') + '">' + (t.visibility === 'public' ? 'Hide my profile' : 'Show my profile') + '</button></p>' : '') +
        (t.review_note ? '<p class="ghj-pf-note">Review note: ' + esc(t.review_note) + '</p>' : '') + (t.pending_change ? '<p class="ghj-pf-note">Your latest changes are waiting for review.</p>' : '') +
        '<form data-form="talent" class="ghj-pf-form">' + field('full_name', 'Full name', f.full_name, true) + field('headline', 'Headline, for example "Registered nurse"', f.headline) +
        listChoice('category', 'Profession category', f.category, 'tpp-category') + field('location', 'Location', f.location) + field('experience_years', 'Years of experience', f.experience_years, false, 'number') +
        field('skills', 'Skills, separated by commas', (f.skills || []).join(', ')) + field('email', 'Contact email (not shown publicly)', f.email) + field('phone', 'Phone (not shown publicly)', f.phone) +
        area('bio', 'About you', f.bio, 'summary', 600) +
        (t.photo_url ? '<p class="ghj-pf-muted">Current photo:</p><div class="ghj-pf-thumbs">' + pic(t.photo_url, 'Profile photo') + '</div>' : '') +
        (t.held_media && t.held_media.photo_url ? '<p class="ghj-pf-muted">Kept for you, and shown when your Premium plan starts:</p><div class="ghj-pf-thumbs">' + pic(t.held_media.photo_url, 'Waiting for Premium') + '</div>' : '') +
        (t.plan === 'premium60' ? pickerHtml('ghj-tp-photo', t.photo_url ? 'Replace the profile photo (PNG, JPG or WebP, 2 MB)' : 'Profile photo (optional; PNG, JPG or WebP, 2 MB)', IMAGES, 'Choose photo', false) +
          progressBox('ghj-tp-progress') : premiumNote('A profile photo comes with the Premium plan.')) +
        '<button class="btn btn-gold btn-sm" type="submit">' + (acct.talent ? 'Save changes' : 'Create talent profile') + '</button></form>' +
        '<p class="ghj-pf-muted">Certificates and portfolio files are under <a href="#" data-act="dash-tab" data-tab="documents">CVs and documents</a>; you can add them to an application.</p>' +
        (acct.talent ? '<h4 style="margin:24px 0 6px">Work history, education, portfolio and availability</h4><p class="ghj-pf-muted">These are in the full form. It opens with everything you saved, so you change only what is wrong.</p>' +
          '<button class="btn btn-outline btn-sm" type="button" data-act="full-profile">Open my full profile</button>' +
          '<p class="ghj-pf-muted">Rather have us do it? <a href="#" data-act="view" data-view="update-talent">Send our team an update request</a>.</p>'
          : '<p class="ghj-pf-muted">The full talent form with portfolio and history is on <a href="/post-my-profile" data-act="full-profile">Post your profile</a>; it saves here too.</p>') + '</div>' +
        (acct.talent ? '<div class="ghj-profile-card" id="ghj-talent-video"></div>' : '');
      if (acct.talent && window.ghjTalentVideo) window.ghjTalentVideo('manage', el.querySelector('#ghj-talent-video')).catch((e) => { const b = el.querySelector('#ghj-talent-video'); console.warn('[GHJ platform] profile video', e); if (b) b.remove(); });
      el._photo = null;
      if (window.GHJDirect && t.plan === 'premium60') el._photo = window.GHJDirect.picker(el.querySelector('#ghj-tp-photo'), { kind: 'picture', max: 1 });
    },
    async payments(el) {
      const [mine, settings, plans, free] = await Promise.all([P().call('get_my_payments'), sureSettings(), loadPlans(), freeCredits()]);
      const subs = mine.subscriptions || {};
      el.innerHTML = '<div class="ghj-pf-stats">' + statTile(mine.credits.reduce((n, c) => n + (c.left || 0), 0), 'Job posting credits left') + (free.left ? statLink(free.left, 'Free talent listing credits', 'dash-tab', 'talent') : '') +
        (subs.company ? statTile(planName(subs.company.plan) + (subs.company.expires_at ? ' to ' + day(subs.company.expires_at) : ''), 'Company plan') : '') +
        (subs.talent ? statTile(planName(subs.talent.plan) + (subs.talent.expires_at ? ' to ' + day(subs.talent.expires_at) : ''), 'Talent plan') : '') + '</div>' +
        '<div class="ghj-profile-card"><h3>Buy a plan</h3><p class="ghj-pf-muted">Prices are set by GamHub Jobs. ' + (settings.online_payments && settings.manual_payments ? 'Pay online with ModemPay, or arrange payment on WhatsApp.' : settings.online_payments ? 'Pay online with ModemPay.' : settings.manual_payments ? 'Payment is arranged on WhatsApp; your plan starts when our team confirms it.' : 'Payments are paused at the moment.') + ' Paying for the plan you already have adds its days to the days you have left.</p>' +
        '<div class="ghj-pf-plans">' + plans.filter((p) => p.price > 0).map((p) => '<div class="ghj-pf-plan"><b>' + esc(p.label) + '</b><span>' + LISTING[p.listing_type] +
          '</span><strong>' + money(p.price, p.currency) + '</strong><small>' + (p.job_posts ? p.job_posts + ' job posts · ' : '') + duration(p.days) + (p.featured ? ' · featured' : '') + '</small>' +
          '<button class="btn btn-outline btn-sm" data-act="buy" data-type="' + esc(p.listing_type) + '" data-plan="' + esc(p.plan) + '">Choose</button></div>').join('') + '</div></div>' +
        '<div class="ghj-profile-card"><h3>Payment history</h3>' + (mine.payments.length ? '<table class="ghj-pf-table ghj-pf-stack"><thead><tr><th>Order</th><th>Item</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>' +
          mine.payments.map((p) => '<tr><td>' + esc(p.code) + '<br><small>' + day(p.created_at) + '</small></td><td data-l="Item">' + esc(p.label || p.plan) + '</td><td data-l="Amount">' + money(p.amount, p.currency) + '</td><td data-l="Status">' + badge(payStatus(p.status)) + '</td><td>' +
            (p.status === 'pending' ? (settings.online_payments ? '<button class="btn btn-gold btn-sm" data-act="pay-online" data-id="' + esc(p.id) + '">Pay online</button>' : '') +
              (settings.manual_payments ? '<button class="btn btn-outline btn-sm" data-act="pay-whatsapp" data-order="' + esc(JSON.stringify({ id: p.id, code: p.code, label: p.label, listing_type: p.listing_type, amount: p.amount, currency: p.currency })) + '">WhatsApp</button>' : '') +
              (p.provider === 'modempay' ? '<button class="btn btn-ghost btn-sm" data-act="check-payment" data-id="' + esc(p.id) + '">I have paid</button>' : '') +
              '<button class="btn btn-ghost btn-sm" data-act="cancel-order" data-id="' + esc(p.id) + '">Cancel</button>' : '') +
            (['paid', 'refunded', 'partially_refunded'].includes(p.status) ? '<button class="btn btn-ghost btn-sm" data-act="receipt" data-id="' + esc(p.id) + '">Receipt</button>' : '') + '</td></tr>').join('') + '</tbody></table>'
          : '<p>No payments yet.</p>') + '</div>' +
        (mine.credits.length ? '<div class="ghj-profile-card"><h3>Credits</h3><ul class="ghj-pf-list">' + mine.credits.map((c) => '<li><span>' + c.left + ' of ' + c.total + ' left' + (c.note ? ' · ' + esc(c.note) : '') + '</span><small>' +
          (c.expires_at ? 'until ' + day(c.expires_at) : 'no end date') + '</small></li>').join('') + '</ul></div>' : '');
      const paid = new URLSearchParams(location.search).get('payment');
      if (paid) { history.replaceState(null, '', '/dashboard?tab=payments'); checkPayment(paid); }
    },
    async notifications(el) {
      const list = await P().call('get_my_notifications', { p_limit: 50 });
      el.innerHTML = '<div class="ghj-profile-card"><div class="ghj-pf-head"><h3>Notices</h3><button class="btn btn-ghost btn-sm" data-act="read-all">Mark all as read</button></div>' +
        (list.length ? '<ul class="ghj-pf-list ghj-pf-notices">' + list.map((n) => '<li class="' + (n.read ? '' : 'unread') + '"><span>' + noticeTitle(n) + (n.body ? '<br>' + esc(n.body) : '') + '</span><small>' + day(n.created_at) + '</small></li>').join('') + '</ul>'
          : '<div class="art-row">' + ghjArt('bell') + '<p>No notices yet. We tell you here when an application, a review or a payment changes.</p></div>') + '</div>';
    },
    async settings(el, acct) {
      const p = acct.profile;
      el.innerHTML = '<div class="ghj-profile-card"><h3>Account</h3><form data-form="account" class="ghj-pf-form">' + field('full_name', 'Your name', p.full_name) + field('phone', 'Phone, with country code', p.phone) +
        '<label class="ghj-auth-label" for="ghj-in-account_type">Account type</label><select id="ghj-in-account_type" name="account_type" class="ghj-auth-input"><option value="job_seeker"' + (p.account_type !== 'employer' ? ' selected' : '') + '>Job seeker</option><option value="employer"' + (p.account_type === 'employer' ? ' selected' : '') + '>Employer</option></select>' +
        '<label class="ghj-pf-check"><input type="checkbox" name="email_notices"' + (p.email_notices ? ' checked' : '') + '> Email me about applications, reviews and payments</label>' +
        '<button class="btn btn-gold btn-sm" type="submit">Save</button></form><p class="ghj-pf-muted">Password, sign-out and account deletion are under <a href="#" data-act="account">My account</a>.</p></div>';
    },
  };

  function progressBar(id) {
    return { show(text, f) { const box = document.getElementById(id); if (!box) return; box.hidden = false; box.querySelector('p').textContent = text; box.querySelector('span').style.width = Math.round((f || 0) * 100) + '%'; },
      hide() { const box = document.getElementById(id); if (box) box.hidden = true; } };
  }
  let fieldNo = 0; // every label is tied to its own field, for screen readers and for tapping the label
  const field = (name, label, value, required, type) => '<label class="ghj-auth-label" for="ghj-f' + (++fieldNo) + '">' + esc(label) + '</label><input id="ghj-f' + fieldNo + '" class="ghj-auth-input" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value) + '"' + (required ? ' required' : '') + '>';
  const area = (name, label, value, guide, max) => '<label class="ghj-auth-label" for="ghj-f' + (++fieldNo) + '">' + esc(label) + '</label><textarea id="ghj-f' + fieldNo + '" class="ghj-auth-input" name="' + name + '" rows="5">' + esc(value) + '</textarea>' + guideButton(guide, 'ghj-f' + fieldNo, max);
  /** "Answer a few questions to generate" (js/ghj-guided.js) for the text field with this id. */
  function guideButton(kind, id, max, more) {
    return '<button type="button" class="btn btn-outline btn-sm ghj-guide-btn" data-guide="' + kind + '" data-guide-for="' + id + '" data-guide-max="' + max + '"' + (more || '') + ' onclick="ghjGuide(this)">Answer a few questions to generate</button>';
  }
  let plansCache = null;
  async function loadPlans() {
    if (plansCache) return plansCache;
    const { data, error } = await supabaseClient.from('plans').select('listing_type,plan,label,price,currency,days,job_posts,featured,active').order('listing_type').order('price');
    if (error || !Array.isArray(data)) throw P().friendly({ message: 'Failed to fetch' });
    plansCache = data.filter((p) => p.active !== false);   // administrators are sent the ones off sale too
    return plansCache;
  }

  /** An order was made: pay online, arrange it on WhatsApp, or later. Only the ways that are switched on. */
  async function payDialog(order, next) {
    const s = await P().settings();
    const free = order.listing_type === 'talent' ? await freeCredits().catch(() => ({ left: 0 })) : { left: 0 };
    modal('<h2>' + esc(order.label) + '</h2><p><strong>' + money(order.amount, order.currency) + '</strong> · order ' + esc(order.code) + '</p><p>' + esc(next) + '</p>' +
      (s.unsure ? '<p>We could not check whether online payment is on. Open Payments in your dashboard to see every way to pay.</p>' : s.online_payments || s.manual_payments ? '' : '<p>Payments are paused at the moment. Your order is kept under Payments in your dashboard.</p>') +
      (free.left ? '<p>You have a free credit for ' + esc(free.label) + ' (' + duration(free.days) + ').</p><button class="btn btn-gold btn-sm" data-act="use-credit">Use a free credit instead</button>' : '') +
      '<div class="ghj-pf-row">' + (s.online_payments ? '<button class="btn btn-gold btn-sm" data-act="pay-online" data-id="' + esc(order.id) + '">Pay online (ModemPay)</button>' : '') +
      (s.manual_payments ? '<button class="btn btn-outline btn-sm" data-act="pay-whatsapp" data-order="' + esc(JSON.stringify(order)) + '">Arrange payment on WhatsApp</button>' : '') +
      '<button class="btn btn-ghost btn-sm" data-act="close-modal">Later</button></div>');
  }

  async function checkPayment(id) {
    say('Checking your payment with ModemPay…');
    try {
      const r = await P().checkOnline(id);
      say(r.result === 'paid' || r.result === 'already_paid' ? 'Payment confirmed. Thank you! If a listing was waiting for it, it is now submitted for review.' : r.waiting ? 'ModemPay is still processing it. Check again in a minute.' : 'No payment found yet for this order. If you have paid, it is added by itself within about 10 minutes: please do not pay twice.', r.result === 'paid' ? 'success' : 'gold');
      if (r.result === 'paid') renderDashboard('payments');
    } catch (err) { say(sentence(err), 'error'); }
  }

  async function showApplicants(jobId, card) {
    const box = card.querySelector('.ghj-pf-applicants');
    if (!box.children.length) box.innerHTML = loading();
    let list;
    try { list = await P().call('get_job_applicants', { p_job: jobId }); } catch (err) { showProblem(box, err, () => { box.textContent = ''; showApplicants(jobId, card); }); return; }
    const statuses = ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected'];
    box.innerHTML = list.length ? list.map((a) => '<div class="ghj-pf-applicant"><div class="ghj-pf-head"><div><b>' + esc(a.applicant.name || a.applicant.email) + '</b><br><small>' + esc(a.applicant.email) +
      (a.applicant.phone ? ' · ' + esc(a.applicant.phone) : '') + ' · applied ' + day(a.created_at) + '</small></div>' + badge(a.status) + '</div>' +
      (a.cover_letter ? '<p class="ghj-pf-letter">' + esc(a.cover_letter) + '</p>' : '') +
      '<div class="ghj-pf-row">' + (a.document ? '<button class="btn btn-outline btn-sm" data-act="open-doc" data-id="' + esc(a.document.id) + '">Open CV</button>' : '') +
      '<span class="ghj-pf-app-files" data-app="' + esc(a.id) + '"></span>' +
      (a.applicant.talent_slug ? '<a class="btn btn-ghost btn-sm" href="/talent/' + esc(a.applicant.talent_slug) + '">Talent profile</a>' : '') + '</div>' +
      '<form data-form="app-status" data-id="' + esc(a.id) + '" class="ghj-pf-inline"><select name="status" aria-label="Application status" class="ghj-auth-input">' + statuses.map((s) => '<option value="' + s + '"' + (s === a.status ? ' selected' : '') + '>' + STATUS_LABEL[s] + '</option>').join('') + '</select>' +
      '<input class="ghj-auth-input" name="message" placeholder="Message to the candidate (optional)" maxlength="2000"><button class="btn btn-gold btn-sm" type="submit">Update</button></form>' +
      '<form data-form="app-note" data-id="' + esc(a.id) + '" class="ghj-pf-inline"><input class="ghj-auth-input" name="note" value="' + esc(a.employer_note) + '" placeholder="Private note (the candidate never sees it)" maxlength="2000"><button class="btn btn-ghost btn-sm" type="submit">Save note</button></form>' +
      '<details><summary>History</summary><ol class="ghj-pf-timeline">' + a.history.map((h) => '<li>' + esc(STATUS_LABEL[h.status] || h.status) + ' · ' + day(h.at) + (h.note ? ': ' + esc(h.note) : '') + '</li>').join('') + '</ol></details></div>').join('')
      : '<p class="ghj-pf-muted">No applications yet.</p>';
    // Supporting files (certificates, portfolio) for each application, if any.
    for (const span of box.querySelectorAll('.ghj-pf-app-files')) {
      const files = () => P().call('get_application_documents', { p_application: span.dataset.app }).then((f) => { span.innerHTML = fileButtons(f); }, () => {
        span.innerHTML = '<button type="button" class="btn btn-ghost btn-sm">Other files could not be loaded. Try again</button>';
        span.firstChild.onclick = files;
      });
      files();
    }
  }

  /** The choices of a list on the posting forms (the same as the public filters); a value typed in earlier stays available. */
  function listChoice(name, label, now, from) {
    const all = Array.from(document.querySelectorAll('#' + from + ' option')).map((o) => o.value).filter(Boolean);
    if (now && !all.includes(now)) all.unshift(now);
    return '<label class="ghj-auth-label" for="ghj-in-' + from + '">' + label + '</label><select id="ghj-in-' + from + '" name="' + name + '" class="ghj-auth-input"><option value="">Choose</option>' +
      all.map((x) => '<option' + (x === now ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>';
  }
  /** The job fields offered on the posting form; an older job's own field stays available. */
  function fieldChoice(now) {
    const all = Array.from(document.querySelectorAll('#pj-category option')).map((o) => o.value).filter(Boolean);
    if (now && !all.includes(now)) all.unshift(now);
    return '<label class="ghj-auth-label" for="ghj-in-category">Job field</label><select id="ghj-in-category" name="category" class="ghj-auth-input" required><option value="">Choose the job field</option>' +
      all.map((f) => '<option' + (f === now ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select>';
  }
  function editJobDialog(job) {
    const j = latest(job);
    const m = modal('<h2>Edit job</h2><p class="ghj-pf-muted">' + (j.status === 'live' ? 'The live listing keeps its current text until our team approves your changes.' : 'Saving sends it for review again.') + '</p>' +
      (job.pending_change ? '<p class="ghj-pf-note"><b>You have changes waiting for review.</b> This form starts from them, so you can add to them.</p>'
        : j.change_pending ? '<p class="ghj-pf-note"><b>You already have changes waiting for review.</b> This form shows the listing as it is now, without them. If you save, what you write here replaces them.</p>' : '') + '<form class="ghj-pf-form">' +
      field('title', 'Job title', j.title, true) + fieldChoice(j.category) + field('location', 'Location', j.location) + field('type', 'Job type', j.type) + field('deadline', 'Closing date', j.deadline, false, 'date') +
      field('salary', 'Salary', j.salary) + field('email', 'Contact email', j.email, true) + field('apply_url', 'Application link (https://…, optional)', j.apply_url) +
      area('description', 'Description', j.description, 'job-description', 2000) + area('requirements', 'Requirements', j.requirements, 'job-requirements', 1000) +
      '<label class="ghj-auth-label" for="ghj-in-application_mode">How people apply</label><select id="ghj-in-application_mode" name="application_mode" class="ghj-auth-input">' + [['both', 'On GamHub Jobs, and by the link or email'], ['platform', 'Only on GamHub Jobs'], ['external', 'Only by the link or email']]
        .map(([v, l]) => '<option value="' + v + '"' + (v === j.application_mode ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
      '<div class="ghj-pf-row"><button class="btn btn-gold" type="submit">Save</button><button class="btn btn-ghost" type="button" data-act="close-modal">Cancel</button></div></form>');
    m.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const values = Object.assign({}, j, formValues(e.target));
      delete values.pending_change; delete values.attachments; // the files stay as they are; only the text is edited here
      await guarded(e.target.querySelector('[type=submit]'), async () => {
        const r = await P().call('update_my_job', { p_id: j.id, p: values });
        closeModal(); say(r.status === 'change_pending' ? 'Changes sent for review.' : 'Saved and sent for review.', 'success'); renderDashboard('jobs');
      });
    });
  }

  /* ════════════════ Admin dashboard ════════════════ */
  const ADMIN_TABS = [['overview', 'Overview'], ['jobs', 'Jobs'], ['companies', 'Companies'], ['talent', 'Talent'], ['users', 'Users'], ['payments', 'Payments'],
    ['credits', 'Credits'], ['applications', 'Applications'], ['discover', 'Discover'], ['reports', 'Reports'], ['service_requests', 'Service requests'], ['audit', 'Activity log'], ['research', 'Research'], ['settings', 'Switches and prices']];
  const ADMIN_FILTERS = { jobs: ['pending', 'awaiting_payment', 'changes_requested', 'changes', 'live', 'rejected'], companies: ['pending', 'awaiting_payment', 'changes', 'approved', 'rejected', 'hidden'], talent: ['pending', 'awaiting_payment', 'changes', 'approved', 'rejected', 'hidden'],
    users: ['job_seeker', 'employer', 'admin', 'suspended'], payments: ['pending', 'problem', 'paid', 'cancelled', 'refunded'], applications: ['submitted', 'reviewing', 'shortlisted', 'hired', 'rejected'],
    reports: ['open', 'resolved', 'dismissed'], service_requests: ['new', 'contacted', 'done', 'cancelled'] };
  let adminTab = 'overview', adminRows = [];

  async function renderAdmin(tab) {
    const root = document.getElementById('ghj-admin-root');
    if (!root) return;
    const run = ++adminRun;
    adminTab = [tab, new URLSearchParams(location.search).get('tab')].find((k) => ADMIN_TABS.some((t) => t[0] === k)) || adminTab;
    if (!P().signedIn()) { root.innerHTML = signedOut('This page is for the GamHub Jobs team.'); return; }
    if (root.querySelector('.ghj-pf-shell')) turnTo(root, adminTab); else if (!root.querySelector('#ghj-mfa-box')) root.innerHTML = opening('Admin dashboard');
    let acct;
    try { acct = await P().account(true); } catch (err) { if (run === adminRun) showProblem(root, err, () => renderAdmin(tab)); return; }
    if (run !== adminRun) return;
    if (!acct.profile.is_admin) { root.innerHTML = '<div class="ghj-profile-card ghj-pf-center"><h2 role="heading" aria-level="1">Administrators only</h2><p>This page is for the GamHub Jobs team.</p></div>'; return; }
    if (acct.settings.admin_mfa_required && acct.mfa !== 'aal2') {
      try { await mfaGate(root); } catch (err) { showProblem(root, err, () => renderAdmin(tab)); }
      return;
    }
    root.innerHTML = '<div class="ghj-acct-heading"><h1>Admin dashboard</h1><p>Every action here is recorded in the activity log. <a href="#" data-guides>Guides</a></p></div>' +
      '<div class="ghj-pf-shell">' + sections('admin-tab', 'Admin', ADMIN_TABS, adminTab, {}) +
      '<div id="ghj-admin-panel" class="ghj-pf-panel" role="tabpanel">' + loading() + '</div></div>';
    showActiveTab(root);
    const panel = document.getElementById('ghj-admin-panel');
    try {
      if (adminTab === 'overview') await adminOverview(panel);
      else if (adminTab === 'settings') await adminSettings(panel);
      else if (adminTab === 'discover') await window.ghjPanel('admin', panel);
      else if (adminTab === 'research') await ghjRenderResearch(panel, { esc, bars, csv, call: P().call });
      else await adminList(panel, adminTab);
    } catch (err) { showProblem(panel, err, () => renderAdmin(adminTab)); }
  }

  /** The authenticator apps on this account. A failed question is not "none": that would start a second set-up. */
  async function myFactors() {
    const { data, error } = await supabaseClient.auth.mfa.listFactors();
    if (error || !data) throw P().friendly({ hint: 'MFA_LIST', message: 'Your two-step sign-in could not be checked. Check your connection and try again.' });
    return data;
  }
  const mfaRefused = (error, text) => { console.warn('[GHJ] mfa', error.code || error.status); return P().friendly({ hint: 'MFA', message: text }); };
  const wrongCode = (error, text) => (error.code === 'mfa_verification_failed' || error.status === 422 ? P().friendly({ hint: 'MFA_CODE', message: text })
    : mfaRefused(error, 'The code could not be checked. Check your connection and try again.'));
  async function mfaGate(root) {
    const data = await myFactors();
    const factor = data && data.totp && data.totp.find((f) => f.status === 'verified');
    root.innerHTML = '<div class="ghj-profile-card ghj-pf-center"><h2 role="heading" aria-level="1">Confirm it is you</h2><p>Administrators need a code from an authenticator app (such as Google Authenticator).</p><div id="ghj-mfa-box"></div></div>';
    const box = document.getElementById('ghj-mfa-box');
    let factorId = factor && factor.id;
    if (!factorId) {
      // An earlier set-up that was never finished: remove it, so only one authenticator entry is ever made.
      for (const old of ((data && data.all) || []).filter((f) => f.factor_type === 'totp' && f.status !== 'verified')) {
        await supabaseClient.auth.mfa.unenroll({ factorId: old.id }).catch(() => {});
      }
      const { data: made, error } = await supabaseClient.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'GamHub Jobs admin ' + Date.now() });
      if (error) throw mfaRefused(error, 'The set-up could not be started. Please try again.');
      factorId = made.id;
      box.innerHTML = '<p>Scan this code with your authenticator app:</p><img alt="QR code for the authenticator app" src="' + esc(made.totp.qr_code) + '" width="180" height="180"><p><small>Or type: ' + esc(made.totp.secret) + '</small></p>';
    }
    box.insertAdjacentHTML('beforeend', '<form class="ghj-pf-inline"><input class="ghj-auth-input" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit code" maxlength="6" required><button class="btn btn-gold btn-sm" type="submit">Confirm</button></form>');
    box.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await guarded(e.target.querySelector('button'), async () => {
        const { error } = await supabaseClient.auth.mfa.challengeAndVerify({ factorId, code: e.target.code.value.trim() });
        if (error) throw wrongCode(error, 'That code did not work. Try the newest one.');
        await supabaseClient.auth.refreshSession();
        renderAdmin();
      });
    });
  }

  /** An entry of the activity log ("job.create") as a sentence. A new kind of entry still reads as words. */
  const LOG_WHAT = { job: 'Job', company: 'Company profile', talent: 'Talent profile', post: 'Discover post', payment: 'Payment', report: 'Report', service: 'Service request', setting: 'Switch', document: 'File', subscription: 'Plan', credits: 'Job posting credits', discover: 'Discover', contributor: 'Contributor', user: 'Account' };
  const LOG_DID = { create: 'sent in', close: 'closed', delete: 'deleted', remove: 'taken down', approve: 'approved', reject: 'rejected', cancel: 'cancelled', refund: 'refunded', problem: 'has a problem', confirm: 'confirmed', change: 'changed', set: 'changed', adjust: 'changed',
    open: 'opened', contact: 'contacted', edit: 'edited', withdraw: 'withdrawn', unavailable: 'marked as not available', changes_requested: 'sent back for corrections', rules: 'reward rules changed', credit: 'earned a free credit', credit_used: 'used a free credit',
    credit_given: 'given a free credit', credit_withdrawn: 'free credit withdrawn', uncount: 'video no longer counts', category: 'category changed' };
  const logged = (action) => { const [what, did] = String(action).split('.'); return (LOG_WHAT[what] || words(what)) + ' ' + (LOG_DID[did] || words(did)); };

  async function adminOverview(el) {
    const [o, videos] = await Promise.all([P().call('admin_overview'), P().call('admin_discover_waiting').catch(() => 0)]);
    const n = (k) => Number(o.applications[k] || 0);
    const queue = [['jobs', 'Jobs to review', o.jobs.pending + o.jobs.changes], ['companies', 'Companies to review', o.companies.pending], ['talent', 'Talent profiles to review', o.talent.pending], ['discover', 'Videos and posts to review', Number(videos) || 0],
      ['payments', 'Payments with a problem', o.payments.problems], ['payments', 'Unpaid orders', o.payments.pending], ['reports', 'Open reports', o.reports_open],
      ['service_requests', 'New service requests', o.service_requests_new]].filter((q) => q[2] > 0);
    const flow = ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'].filter(n).map((k) => [STATUS_LABEL[k], n(k)]);
    const monthName = (m) => new Date(m + '-15').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    const siteJobs = typeof JOB_LISTINGS !== 'undefined' ? JOB_LISTINGS.filter((j) => !j._db).length : 0;
    el.innerHTML = GHJTour.offer('review', '<b>New to this page?</b> A short guide shows how to review a listing.') + '<div class="ghj-pf-stats">' + statLink(o.users, 'Accounts', 'admin-tab', 'users') + statLink(o.employers, 'Employers', 'admin-tab', 'users') +
      statLink(o.jobs.live, 'Live database jobs', 'admin-tab', 'jobs') + statLink(money(o.payments.paid_this_month), 'Paid this month', 'admin-tab', 'payments') +
      (o.suspended ? statLink(o.suspended, 'Suspended accounts', 'admin-tab', 'users') : '') + '</div>' +
      '<div class="ghj-profile-card"><h3>Waiting for you</h3>' + (queue.length ? '<ul class="ghj-pf-todo">' + queue.map(([k, text, count]) => todoRow('admin-tab', k, text, count)).join('') + '</ul>' : '<p>Nothing is waiting. New submissions appear here.</p>') + '</div>' +
      '<div class="ghj-pf-cols"><div class="ghj-profile-card"><h3>Applications by status</h3>' + (flow.length ? bars(flow) : '<p class="ghj-pf-muted">No applications yet.</p>') + '</div>' +
      '<div class="ghj-profile-card"><h3>Jobs submitted each month</h3>' + (o.jobs_by_month.length ? bars(o.jobs_by_month.map((m) => [monthName(m.month), m.jobs])) : '<p>No jobs submitted yet.</p>') + '</div></div>' +
      '<p class="ghj-pf-muted">' + siteJobs + ' more listings are published from the site files (job-listings-data.js).</p>';
  }

  async function adminList(el, kind) {
    const status = el.dataset.status || '', search = el.dataset.search || '';
    const rows = await P().call('admin_list', { p_kind: kind, p_status: status || null, p_search: search || null, p_limit: 200, p_offset: 0 });
    if (!el.isConnected) return;   // another section was opened meanwhile: its rows must stay the ones the buttons act on
    adminRows = rows;
    const filters = ADMIN_FILTERS[kind] || [];
    el.innerHTML = '<form class="ghj-pf-filter" data-form="admin-filter">' + (filters.length ? '<select name="status" aria-label="Show" class="ghj-auth-input"><option value="">All</option>' + filters.map((f) => '<option value="' + f + '"' + (f === status ? ' selected' : '') + '>' + esc(STATUS_LABEL[kind === 'payments' ? payStatus(f) : f] || words(f)) + '</option>').join('') + '</select>' : '') +
      '<input class="ghj-auth-input" name="search" aria-label="Search" value="' + esc(search) + '" placeholder="Search"><div class="ghj-pf-acts"><button class="btn btn-outline btn-sm" type="submit">Show</button><button class="btn btn-ghost btn-sm" type="button" data-act="admin-csv">Download CSV</button></div></form>' +
      (adminRows.length ? adminRows.map((r, i) => adminCard(kind, r, i)).join('') : '<div class="ghj-profile-card ghj-pf-center"><p>Nothing to show here.</p></div>');
  }

  function act(label, action, i, style) { return '<button class="btn ' + (style || 'btn-ghost') + ' btn-sm" data-act="admin-action" data-action="' + action + '" data-i="' + i + '">' + label + '</button>'; }
  function adminCard(kind, r, i) {
    const head = (title, sub, status) => '<div class="ghj-pf-head"><div><b>' + esc(title) + '</b><br><small>' + sub + '</small></div>' + (status ? badge(status) : '') + '</div>';
    const change = r.pending_change ? '<details open><summary>Changes waiting for review</summary>' + facts(r.pending_change) + '</details>' : '';
    let body = '', actions = '';
    if (kind === 'jobs') {
      body = head(r.title, (r.reference ? '<b>' + esc(r.reference) + '</b> · ' : '') + esc(r.company) + ' · ' + esc(planName(r.plan)) + ' · ' + esc(r.owner_email || 'no account') + ' · ' + day(r.submitted_at) + ' · ' + r.applications + ' applications', r.pending_change ? 'change_pending' : r.status) +
        (r.logo_url ? '<div class="ghj-pf-thumbs">' + pic(r.logo_url, 'Logo') + '<a href="' + esc(r.logo_url) + '" target="_blank" rel="noopener noreferrer">Open logo full size</a></div>' : '') + fileButtons(r.attachments) +
        (r.status === 'awaiting_payment' ? '<p class="ghj-pf-note">Waiting for payment. Confirm the payment under Payments; the job then comes back here for review.</p>' : '') +
        (r.review_note ? '<p class="ghj-pf-note">' + esc(r.review_note) + '</p>' : '') + '<details><summary>Details</summary><p>' + esc([r.location, r.type, r.salary, r.experience, r.category, r.industry !== r.category && r.industry, r.deadline ? 'Closes ' + r.deadline : '', r.email, r.website].filter(Boolean).join(' · ')) + '</p>' +
        '<p class="ghj-pf-letter">' + esc(r.description || '') + '</p><p class="ghj-pf-letter">' + esc(r.requirements || '') + '</p>' + (r.perks ? '<p>Perks: ' + esc(r.perks) + '</p>' : '') +
        (r.apply_url ? '<p>Link: ' + esc(r.apply_url) + '</p>' : '') + '</details>' + change;
      if (r.pending_change) actions = act('Approve changes', 'approve', i, 'btn-gold') + act('Reject changes', 'reject', i);
      else if (r.status === 'pending' || r.status === 'changes_requested') actions = act('Approve', 'approve', i, 'btn-gold') + act('Request corrections', 'request-changes', i) + act('Reject', 'reject', i);
      else if (r.status === 'awaiting_payment') actions = act('Request corrections', 'request-changes', i) + act('Reject', 'reject', i);
      else if (r.status === 'live') actions = act('Take down', 'reject', i);
      else if (r.status === 'rejected') actions = act('Approve', 'approve', i, 'btn-gold');
      actions += act('Applicants', 'job-applicants', i);
    } else if (kind === 'companies' || kind === 'talent') {
      const name = kind === 'companies' ? r.name : r.full_name;
      body = head(name, (r.reference ? '<b>' + esc(r.reference) + '</b> · ' : '') + esc(r.owner_email) + ' · ' + esc(planName(r.plan)) + ' plan' + (r.expires_at ? ' until ' + day(r.expires_at) : '') + ' · ' + day(r.created_at), r.awaiting_plan ? 'awaiting_payment' : r.pending_change ? 'change_pending' : statusOf(r)) +
        (r.awaiting_plan ? '<p class="ghj-pf-note">Not submitted yet: waiting for the ' + esc(planName(r.awaiting_plan)) + ' payment. Confirm it under Payments; it then comes here for review.</p>' : '') +
        (r.held_media ? '<p class="ghj-pf-note">Pictures were sent and are kept until the Premium plan starts.</p><div class="ghj-pf-thumbs">' + [r.held_media.logo_url, r.held_media.photo_url].concat(r.held_media.gallery || []).filter(Boolean).map((g) => pic(g, 'Waiting for Premium')).join('') + '</div>' : '') +
        ((r.logo_url || r.photo_url || (r.gallery || []).length) ? '<div class="ghj-pf-thumbs">' + pic(r.logo_url || r.photo_url, kind === 'companies' ? 'Logo' : 'Photo') + (r.gallery || []).map((g) => pic(g, 'Company picture')).join('') + '</div>' : '') +
        fileButtons(r.documents) +
        '<details><summary>Details</summary><p class="ghj-pf-letter">' + esc(kind === 'companies' ? [r.industry, r.location, r.website, r.email, r.phone, r.description].filter(Boolean).join('\n') :
          [r.headline, r.category, r.location, (r.skills || []).join(', '), r.email, r.phone, r.bio].filter(Boolean).join('\n')) + '</p></details>' + change;
      actions = (!r.awaiting_plan && (r.status !== 'approved' || r.pending_change) ? act('Approve', 'approve', i, 'btn-gold') : '') + (r.status !== 'rejected' ? act('Reject', 'reject', i) : '') + act('Set plan', 'subscription', i);
    } else if (kind === 'users') {
      body = head(r.full_name || r.email, (r.full_name ? esc(r.email) + ' · ' : '') + esc(words(r.account_type)) + ' · ' + r.credits_left + (r.credits_left === 1 ? ' credit' : ' credits') + ' · joined ' + day(r.created_at), r.disabled_at ? 'hidden' : (r.role === 'admin' ? 'admin' : null));
      actions = act(r.disabled_at ? 'Restore' : 'Suspend', r.disabled_at ? 'restore' : 'suspend', i) + act(r.role === 'admin' ? 'Remove admin' : 'Make admin', r.role === 'admin' ? 'demote' : 'promote', i) +
        act('Give or take credits', 'credits', i) + act(r.account_type === 'employer' ? 'Set as job seeker' : 'Set as employer', 'toggle-type', i);
    } else if (kind === 'payments') {
      body = head(r.code + ' · ' + money(r.amount, r.currency), esc(r.email || '') + ' · ' + esc(r.listing_type || 'old record') + ' ' + esc(planName(r.plan || '')) + ' · ' + esc(r.provider) + (r.reference ? ' · ref ' + esc(r.reference) : '') + ' · ' + day(r.created_at), payStatus(r.status)) +
        (r.jobs_waiting ? '<p class="ghj-pf-note">' + r.jobs_waiting + ' job(s) wait for this payment; confirming it sends them to review.</p>' : '') +
        (r.problem ? '<p class="ghj-pf-note">' + esc(r.problem) + '</p>' : '') + (r.refunded_amount ? '<p>Refunded ' + money(r.refunded_amount, r.currency) + '</p>' : '');
      if (r.status === 'pending') actions = act('Confirm payment', 'confirm', i, 'btn-gold') + act('Cancel order', 'cancel', i);
      if (['paid', 'partially_refunded'].includes(r.status)) actions = act('Record refund', 'refund', i) + act('Receipt', 'receipt', i);
    } else if (kind === 'credits') {
      body = head(r.email, (r.total - r.used) + ' of ' + r.total + ' left · ' + esc(planName(r.plan || '')) + (r.note ? ' · ' + esc(r.note) : '') + (r.expires_at ? ' · until ' + day(r.expires_at) : ''), null);
    } else if (kind === 'applications') {
      body = head(r.job_title, (r.job_reference ? esc(r.job_reference) + ' · ' : '') + esc(r.company) + ' · ' + esc(r.applicant_email) + ' · ' + day(r.created_at) + (r.supporting_files ? ' · ' + r.supporting_files + ' supporting file(s)' : ''), r.status);
    } else if (kind === 'reports') {
      body = head(words(r.reason) + ': ' + (r.target_name || r.target_type + ' ' + r.target_id), esc(r.reporter_email || '') + ' · ' + day(r.created_at), r.status) + (r.detail ? '<p class="ghj-pf-letter">' + esc(r.detail) + '</p>' : '');
      if (r.status === 'open') actions = act('Resolve and hide it', 'report-hide', i, 'btn-gold') + act('Resolve', 'report-resolve', i) + act('Dismiss', 'report-dismiss', i);
    } else if (kind === 'service_requests') {
      body = head((r.company || r.email) + ' · ' + (REQUEST_LABEL[r.service] || words(r.service)), esc(r.reference || '') + ' · ' + esc(r.email) + ' · ' + day(r.created_at), r.status) + '<p class="ghj-pf-letter">' + esc(r.message) + '</p>' + (r.admin_note ? '<p class="ghj-pf-note">' + esc(r.admin_note) + '</p>' : '');
      actions = ['contacted', 'done', 'cancelled'].filter((s) => s !== r.status).map((s) => act('Mark ' + STATUS_LABEL[s].toLowerCase(), 'service-' + s, i)).join('');
    } else if (kind === 'audit') {
      const { note, ...more } = r.detail || {};
      body = head(logged(r.action), esc(r.actor_email || 'Automatic') + ' · ' + new Date(r.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), null) +
        (note ? '<p class="ghj-pf-note">' + esc(note) + '</p>' : '') +
        '<details><summary>Details</summary>' + facts({ action: r.action, ...(r.target_id ? { [r.target_type || 'record']: r.target_id } : {}), ...more }) + '</details>';
    }
    return '<div class="ghj-profile-card ghj-pf-admin-card">' + body + (actions ? '<div class="ghj-pf-row">' + actions + '</div>' : '') + '<div class="ghj-pf-applicants"></div></div>';
  }

  async function adminAction(action, r, btn) {
    const ask = (q, d) => { const v = window.prompt(q, d || ''); return v === null ? null : v.trim(); };
    const run = (fn, args, done) => guarded(btn, async () => {
      try { await P().call(fn, args); }
      catch (err) { if (err.code === 'CHANGED') renderAdmin(adminTab); throw err; } // show the newer version
      say(done || 'Done.', 'success'); renderAdmin(adminTab);
    });
    const kindOf = { jobs: 'job', companies: 'company', talent: 'talent' }[adminTab];
    switch (action) {
      // p_seen: approve only the version on screen; if the owner saved since, the database refuses (CHANGED).
      case 'approve': return run('admin_review', { p_kind: kindOf, p_id: r.id, p_approve: true, p_note: null, p_seen: r.updated_at || null }, 'Approved. The owner has been told.');
      case 'reject': { const note = ask('Why is it rejected? The owner will see this note.'); if (note === null) return; return run('admin_review', { p_kind: kindOf, p_id: r.id, p_approve: false, p_note: note }, 'Rejected. The owner has been told.'); }
      case 'request-changes': { const note = ask('What should the owner correct? They will see this note and can edit the job.'); if (note === null) return; return run('admin_request_changes', { p_id: r.id, p_note: note }, 'Corrections requested. The owner has been told.'); }
      case 'subscription': {
        const m = modal('<h2>Set the plan of ' + esc(r.name || r.full_name) + '</h2><p class="ghj-pf-muted">Use this for a plan agreed outside the website. A paid order is confirmed under Payments instead.</p><form>' +
          '<label class="ghj-auth-label" for="ghj-in-plan">Plan</label><select id="ghj-in-plan" name="plan" class="ghj-auth-input">' + ['free', 'premium30', 'premium60'].map((p) => '<option value="' + p + '"' + (p === r.plan ? ' selected' : '') + '>' + planName(p) + '</option>').join('') + '</select>' +
          '<label class="ghj-auth-label" for="ghj-in-until">Listed until (empty: no end date)</label><input id="ghj-in-until" name="until" type="date" class="ghj-auth-input" value="' + esc((r.expires_at || '').slice(0, 10)) + '">' +
          '<div class="ghj-pf-row"><button class="btn btn-gold" type="submit">Save</button><button class="btn btn-ghost" type="button" data-act="close-modal">Cancel</button></div></form>');
        m.querySelector('form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const plan = e.target.plan.value, until = e.target.until.value;
          closeModal();
          await run('admin_set_subscription', { p_kind: kindOf, p_id: r.id, p_plan: plan, p_expires_at: until ? until + 'T23:59:59Z' : null }, 'Plan saved.');
        });
        return;
      }
      case 'job-applicants': { const card = btn.closest('.ghj-pf-admin-card'); return guarded(btn, () => showApplicants(r.id, card)); }
      case 'suspend': if (!window.confirm('Suspend ' + r.email + '? They will not be able to change anything.')) return; return run('admin_set_user', { p_user: r.id, p_role: null, p_account_type: null, p_disabled: true });
      case 'restore': return run('admin_set_user', { p_user: r.id, p_role: null, p_account_type: null, p_disabled: false });
      case 'promote': if (!window.confirm('Make ' + r.email + ' an administrator? They will see all accounts and payments.')) return; return run('admin_set_user', { p_user: r.id, p_role: 'admin', p_account_type: null, p_disabled: null });
      case 'demote': return run('admin_set_user', { p_user: r.id, p_role: 'user', p_account_type: null, p_disabled: null });
      case 'toggle-type': return run('admin_set_user', { p_user: r.id, p_role: null, p_account_type: r.account_type === 'employer' ? 'job_seeker' : 'employer', p_disabled: null });
      case 'credits': {
        const delta = parseInt(ask('Credits to give (for example 5) or take (for example -2)'), 10); if (!delta) return;
        const note = ask('Why? (kept in the activity log)'); if (!note) return;
        return run('admin_adjust_credits', { p_user: r.id, p_delta: delta, p_note: note }, 'Credits updated.');
      }
      case 'confirm': { const ref = ask('Payment reference (Wave, Afrimoney, bank or receipt number) for ' + r.code); if (!ref) return; return run('admin_confirm_payment', { p_id: r.id, p_reference: ref }, 'Payment confirmed and plan started.'); }
      case 'cancel': { const note = ask('Reason (the customer sees it)', ''); if (note === null) return; return run('admin_cancel_payment', { p_id: r.id, p_note: note }); }
      case 'refund': {
        const amount = parseInt(ask('Amount refunded (' + r.currency + ')', String(r.amount - r.refunded_amount)), 10); if (!amount) return;
        const revoke = window.confirm('Also withdraw what this payment unlocked (unused credits, the paid plan)?');
        return run('admin_record_refund', { p_id: r.id, p_amount: amount, p_note: ask('Note for the customer', '') || '', p_revoke: revoke }, 'Refund recorded.');
      }
      case 'receipt': return guarded(btn, async () => printReceipt(await P().call('get_receipt', { p_id: r.id })));
      case 'report-hide': return run('admin_decide_report', { p_id: r.id, p_status: 'resolved', p_hide: true, p_note: ask('Note', '') || '' });
      case 'report-resolve': return run('admin_decide_report', { p_id: r.id, p_status: 'resolved', p_hide: false, p_note: ask('Note', '') || '' });
      case 'report-dismiss': return run('admin_decide_report', { p_id: r.id, p_status: 'dismissed', p_hide: false, p_note: '' });
      default:
        if (action.startsWith('service-')) return run('admin_update_service_request', { p_id: r.id, p_status: action.slice(8), p_note: ask('Note (the person who asked sees it)', '') || null });
    }
    return undefined;
  }

  const SWITCHES = { platform_submissions: 'Save job, company and talent submissions to the database', whatsapp_submissions: 'Offer WhatsApp as another way to send a submission',
    platform_applications: 'Allow "Apply on GamHub Jobs" on jobs that accept it', online_payments: 'Online payment with ModemPay',
    manual_payments: 'Payment by arrangement on WhatsApp, confirmed by an administrator', email_notices: 'Send notices by email as well',
    discover: 'Show videos and posts on Discover', discover_submissions: 'Accept new TikTok links and posts for Discover', discover_comments: 'Allow comments on Discover posts',
    contributor_rewards: 'Count approved videos towards free talent listing credits',
    admin_mfa_required: 'Administrators must confirm sign-in with an authenticator app' };
  /* Two-step sign-in for administrators. Setting it up and testing it never turns the requirement on; the switch below
     stays locked until this sign-in has been confirmed with a code (the database checks the same). */
  async function mfaState() {
    const [data, acct] = await Promise.all([myFactors(), P().account(true)]);
    const verified = ((data && data.all) || []).filter((f) => f.factor_type === 'totp' && f.status === 'verified');
    return { verified, confirmed: acct.mfa === 'aal2', required: !!acct.settings.admin_mfa_required };
  }
  function mfaCard(m) {
    const list = m.verified.map((f) => '<li>' + esc(f.friendly_name || 'Authenticator app') + ' <small class="ghj-pf-muted">added ' + esc(day(f.created_at)) + '</small>' +
      (m.confirmed ? ' <button class="btn btn-ghost btn-sm" data-act="mfa-remove" data-id="' + esc(f.id) + '">Remove</button>' : '') + '</li>').join('');
    let next;
    if (!m.verified.length) next = '<p>Step 1: set up an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar). This does not turn anything on.</p><button class="btn btn-gold btn-sm" data-act="mfa-add">Set up an authenticator app</button>';
    else if (!m.confirmed) next = '<p>Step 2: test it. Confirm this sign-in with the 6-digit code from the app.</p><button class="btn btn-gold btn-sm" data-act="mfa-confirm">Confirm with a code</button>';
    else next = '<p>This sign-in is confirmed with a code.' + (m.verified.length < 2 ? ' Recommended: add a second phone or a second app as a spare, in case you lose this one.' : '') + '</p>' +
      '<button class="btn btn-ghost btn-sm" data-act="mfa-add">Add a spare authenticator</button>';
    return '<div class="ghj-profile-card" id="ghj-mfa-card"><h3>Two-step sign-in</h3>' +
      '<p class="ghj-pf-muted">Required for administrators: <strong>' + (m.required ? 'on' : 'off') + '</strong>. ' +
      (m.required ? 'Every administrator sign-in asks for a code.' : 'Turn on "' + esc(SWITCHES.admin_mfa_required) + '" below only after steps 1 and 2.') + '</p>' +
      (list ? '<p>Authenticator apps on this account:</p><ul>' + list + '</ul>' : '<p>No authenticator app is set up yet.</p>') + next +
      '<div id="ghj-mfa-box"></div>' +
      '<p class="ghj-pf-muted"><small>If you lose your phone: use the spare authenticator. If you have none, open your Supabase project, SQL Editor, and switch the requirement off with the line in database/supabase/PLATFORM.md ("Two-step sign-in"). Your Supabase account is separate, so this can never lock you out of it.</small></p></div>';
  }
  async function mfaAdd() {
    const box = document.getElementById('ghj-mfa-box');
    const data = await myFactors();
    // An earlier set-up that was never finished is removed, so no half-made entries pile up.
    for (const old of ((data && data.all) || []).filter((f) => f.factor_type === 'totp' && f.status !== 'verified')) {
      await supabaseClient.auth.mfa.unenroll({ factorId: old.id }).catch(() => {});
    }
    const count = ((data && data.all) || []).filter((f) => f.status === 'verified').length;
    const { data: made, error } = await supabaseClient.auth.mfa.enroll({ factorType: 'totp', friendlyName: (count ? 'Spare authenticator ' : 'Authenticator ') + new Date().toISOString().slice(0, 16).replace('T', ' ') });
    if (error) throw mfaRefused(error, 'The set-up could not be started. Please try again.');
    box.innerHTML = '<p>Scan this code with the authenticator app:</p><img alt="QR code for the authenticator app" src="' + esc(made.totp.qr_code) + '" width="180" height="180">' +
      '<p><small>Or type this key into the app: <code>' + esc(made.totp.secret) + '</code></small></p>';
    mfaCodeForm(box, made.id, 'Authenticator app added and this sign-in confirmed. Nothing else was switched on.');
  }
  async function mfaConfirm() {
    const data = await myFactors();
    const f = ((data && data.all) || []).find((x) => x.factor_type === 'totp' && x.status === 'verified');
    if (!f) throw P().friendly({ message: 'No authenticator app is set up yet.' });
    mfaCodeForm(document.getElementById('ghj-mfa-box'), f.id, 'Code accepted: this sign-in is confirmed.');
  }
  function mfaCodeForm(box, factorId, done) {
    box.insertAdjacentHTML('beforeend', '<form class="ghj-pf-inline"><input class="ghj-auth-input" id="ghj-mfa-code" aria-label="6-digit code from the authenticator app" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit code" maxlength="6" pattern="[0-9]{6}" required><button class="btn btn-gold btn-sm" type="submit">Confirm</button></form>');
    const form = box.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await guarded(form.querySelector('button'), async () => {
        const { error } = await supabaseClient.auth.mfa.challengeAndVerify({ factorId, code: form.code.value.trim() });
        if (error) throw wrongCode(error, 'That code did not work. Check the phone\'s time is set automatically, and try the newest code.');
        await supabaseClient.auth.refreshSession();
        say(done, 'success');
        renderAdmin('settings');
      });
    });
    form.code.focus();
  }
  async function mfaRemove(id) {
    const m = await mfaState();
    if (m.required && m.verified.length <= 1) throw P().friendly({ message: 'This is the only authenticator and two-step sign-in is required. Add a spare one first, or switch the requirement off.' });
    if (!window.confirm('Remove this authenticator app from your account?')) return;
    const { error } = await supabaseClient.auth.mfa.unenroll({ factorId: id });
    if (error) throw mfaRefused(error, 'The authenticator could not be removed. Please try again.');
    say('Authenticator removed.', 'success');
    renderAdmin('settings');
  }

  async function adminSettings(el) {
    const [settings, plans, m] = await Promise.all([sureSettings(), supabaseClient.from('plans').select('*').order('listing_type').order('price'), mfaState()]);
    if (plans.error || !Array.isArray(plans.data)) throw P().friendly({ message: 'Failed to fetch' });
    const locked = (k) => k === 'admin_mfa_required' && !settings[k] && !(m.confirmed && m.verified.length);
    el.innerHTML = mfaCard(m) + '<div class="ghj-profile-card"><h3>Switches</h3><p class="ghj-pf-muted">Turning a new feature off brings back the earlier way; nothing is deleted.</p>' +
      Object.entries(SWITCHES).map(([k, l]) => '<label class="ghj-pf-check"><input type="checkbox" data-act="admin-switch" data-key="' + k + '"' + (settings[k] ? ' checked' : '') + (locked(k) ? ' disabled' : '') + '><span>' + esc(l) +
        (locked(k) ? '<small class="ghj-pf-muted">First set up and confirm two-step sign-in above.</small>' : '') + '</span></label>').join('') + '</div>' +
      '<div class="ghj-profile-card"><h3>Prices and plans</h3><table class="ghj-pf-table ghj-pf-stack ghj-pf-prices"><thead><tr><th>Plan</th><th>Price (GMD)</th><th>Days</th><th>Job posts</th><th>Featured</th><th>On sale</th><th></th></tr></thead><tbody>' +
      plans.data.map((p, i) => '<tr data-i="' + i + '"><td><b>' + esc(p.label) + '</b><br><small>' + LISTING[p.listing_type] + '</small></td><td data-l="Price (GMD)"><input class="ghj-auth-input" type="number" min="0" name="price" aria-label="' + esc(p.listing_type + ' ' + p.label) + ', price" value="' + p.price + '"' + (p.plan === 'free' ? ' disabled' : '') + '></td>' +
        '<td data-l="Days"><input class="ghj-auth-input" type="number" min="1" name="days" aria-label="' + esc(p.listing_type + ' ' + p.label) + ', days" value="' + p.days + '"></td><td data-l="Job posts"><input class="ghj-auth-input" type="number" min="0" name="job_posts" aria-label="' + esc(p.listing_type + ' ' + p.label) + ', job posts" value="' + p.job_posts + '"></td>' +
        '<td data-l="Featured"><input type="checkbox" name="featured" aria-label="' + esc(p.listing_type + ' ' + p.label) + ', featured"' + (p.featured ? ' checked' : '') + '></td><td data-l="On sale"><input type="checkbox" name="active" aria-label="' + esc(p.listing_type + ' ' + p.label) + ', on sale"' + (p.active ? ' checked' : '') + '></td>' +
        '<td><button class="btn btn-ghost btn-sm" data-act="admin-plan" data-type="' + esc(p.listing_type) + '" data-plan="' + esc(p.plan) + '">Save</button></td></tr>').join('') + '</tbody></table>' +
      '<p class="ghj-pf-muted">The plan cards on the posting pages follow these prices.</p></div>';
  }

  /* ════════════════ One click handler for everything above ════════════════ */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || t.tagName === 'INPUT' && t.type === 'file') return;
    const a = t.dataset.act;
    const simple = { signin: () => showAuthModal(() => { if (currentView === 'dashboard') renderDashboard(); if (currentView === 'admin') renderAdmin(); }),
      'go-dashboard': () => showView('dashboard'), 'go-admin': () => showView('admin'), account: () => ghjShowAccount(), view: () => showView(t.dataset.view), 'full-profile': () => tbShowPostForm() };
    if (simple[a]) { e.preventDefault(); simple[a](); return; }
    if (a === 'admin-switch') return; // handled on change
    e.preventDefault();
    const id = t.dataset.id;
    const reload = () => renderDashboard(dashTab);
    switch (a) {
      case 'dash-tab': GHJAnalytics.track('dashboard_tab_opened', { tab: t.dataset.tab }); history.replaceState(null, '', '/dashboard?tab=' + t.dataset.tab); return renderDashboard(t.dataset.tab);
      case 'notice': { const to = new URL(t.getAttribute('href'), location.origin); const admin = to.pathname.startsWith('/admin');
        if (to.pathname === '/discover') { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); history.pushState({ ghjView: 'discover' }, '', to.pathname + to.search); return showView('discover'); }
        history.replaceState(null, '', to.pathname + to.search);
        if (currentView !== (admin ? 'admin' : 'dashboard')) return showView(admin ? 'admin' : 'dashboard');
        return admin ? renderAdmin() : renderDashboard(); }
      case 'admin-tab': history.replaceState(null, '', '/admin?tab=' + t.dataset.tab); return renderAdmin(t.dataset.tab);
      case 'apply': return applyDialog(t.dataset.job, t.dataset.title);
      case 'save-job': return toggleSave(t);
      case 'report': return reportDialog(t.dataset.type, t.dataset.target, t.dataset.reason);
      case 'use-credit': return guarded(t, async () => {
        const r = await P().call('use_talent_credit');
        P().resetAccount();
        closeModal(); say('Free credit used. ' + (r.approved_at ? 'Your profile is shown until ' + day(r.expires_at) + '.' : 'Our team reviews your profile next. Nothing to pay.'), 'success');
        if (currentView !== 'dashboard') { history.replaceState(null, '', '/dashboard?tab=talent'); showView('dashboard'); } else renderDashboard('talent');
      });
      case 'withdraw': if (!window.confirm('Withdraw this application?')) return; return guarded(t, async () => { await P().call('withdraw_my_application', { p_id: id }); reload(); });
      case 'open-doc': return guarded(t, () => P().openDocument(id));
      case 'delete-doc': if (!window.confirm('Delete this file?')) return; return guarded(t, async () => { await P().deleteDocument(id); reload(); });
      case 'save-cv': return guarded(t, async () => {
        const data = (typeof loadData === 'function' && loadData('cvData')) || null;
        if (!data || !Object.keys(data).length) throw P().friendly({ message: 'Your CV builder is empty on this device. Start your CV first.' });
        await P().call('save_my_document', { p_kind: 'cv', p_title: (data.name || data.fullName || 'My CV') + ' (' + new Date().toLocaleDateString('en-GB') + ')', p_data: data, p_id: null });
        say('Saved to your account.', 'success'); reload();
      });
      case 'restore-cv': {
        const doc = ($('#ghj-dash-panel')._saved || []).find((d) => d.id === id);
        if (!doc || !window.confirm('Replace the CV on this device with this saved copy?')) return;
        if (typeof saveData === 'function') saveData('cvData', doc.data);
        say('Opening the CV builder…'); showView('builder'); return;
      }
      case 'delete-saved-doc': if (!window.confirm('Delete this saved document?')) return; return guarded(t, async () => { await P().call('delete_my_saved_document', { p_id: id }); reload(); });
      case 'unsave': return guarded(t, async () => { await P().call('unsave_job', { p_ref: t.dataset.ref }); setLocalSaved(localSaved().filter((s) => s.ref !== t.dataset.ref)); savedRefs = null; reload(); });
      case 'unsave-post': return guarded(t, async () => { await P().call('mark_post', { p_id: id, p_mark: 'save', p_on: false }); reload(); });
      case 'open-job': return guarded(t, async () => { const [job] = await P().find('jobs', [t.dataset.ref]); if (job) openJobPage(job); else say('This job is no longer listed.'); });
      case 'applicants': return guarded(t, () => showApplicants(id, t.closest('.ghj-profile-card')));
      case 'edit-job': { const j = ($('#ghj-dash-panel')._jobs || []).find((x) => x.id === id); if (j) editJobDialog(j); return; }
      case 'close-job': if (!window.confirm('Close this job? It stops taking applications.')) return; return guarded(t, async () => { await P().call('close_my_job', { p_id: id }); reload(); });
      case 'delete-job': if (!window.confirm('Delete this job? If people applied, it is taken down and they are told.')) return; return guarded(t, async () => { await P().call('delete_my_job', { p_id: id }); reload(); });
      case 'cancel-change': return guarded(t, async () => { await P().call('cancel_my_job_change', { p_id: id }); reload(); });
      case 'submit-draft': return guarded(t, async () => {
        const jobs = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
        const draft = jobs.find((j) => j.id === t.dataset.local);
        if (!draft) return;
        // The free listing already used: the post takes one paid credit, from whichever plan has one left.
        let saved = null, lastError = null;
        for (const plan of [draft.plan || 'free', 'premium30', 'premium60'].filter((p, i, a) => a.indexOf(p) === i)) {
          try { saved = await P().submitJob(Object.assign({}, draft, { plan })); break; }
          catch (err) { lastError = err; if (!['FREE_LIMIT', 'PAYMENT_REQUIRED'].includes(err.code)) throw err; }
        }
        if (!saved) throw lastError;
        draft._dbId = saved.id; saveData_raw(EMPLOYER_STORAGE.myJobs, jobs);
        say(saved.plan === (draft.plan || 'free') ? 'Submitted for review.' : 'Submitted for review, using one of your paid job posts.', 'success'); reload();
      });
      case 'talent-visibility': return guarded(t, async () => { await P().call('set_my_talent_visibility', { p_visible: t.dataset.on === 'true' }); reload(); });
      case 'account-type': return guarded(t, async () => { await P().call('update_my_account', { p: { account_type: t.dataset.type } }); renderDashboard(); });
      case 'buy': return guarded(t, async () => {
        const order = await P().createOrder(t.dataset.type, t.dataset.plan);
        await payDialog(order, 'Your plan starts when the payment is confirmed. The order is kept under Payments, so you can also pay later.'); reload();
      });
      case 'pay-job': return guarded(t, async () => {
        const order = await P().createOrder(t.dataset.type || 'job', t.dataset.plan);
        await payDialog(order, 'It is submitted for review when the payment is confirmed. The order is kept under Payments, so you can also pay later.');
      });
      case 'pay-online': return guarded(t, () => P().payOnline(id));
      case 'pay-whatsapp': P().payOnWhatsApp(JSON.parse(t.dataset.order)); say('WhatsApp is open: press Send there. Your plan starts when our team confirms the payment.'); return undefined;
      case 'check-payment': return guarded(t, () => checkPayment(id));
      case 'cancel-order': return guarded(t, async () => { await P().call('cancel_my_payment', { p_id: id }); reload(); });
      case 'receipt': return guarded(t, async () => printReceipt(await P().call('get_receipt', { p_id: id })));
      case 'print-receipt': window.print(); return undefined;
      case 'read-all': return guarded(t, async () => { await P().call('mark_notifications_read', { p_ids: null }); renderDashboard('notifications'); });
      case 'stats-csv': return csv(($('#ghj-dash-panel')._stats || { per_job: [] }).per_job, 'statistics');
      case 'admin-csv': return csv(adminRows, adminTab);
      case 'mfa-add': return guarded(t, mfaAdd);
      case 'mfa-confirm': return guarded(t, mfaConfirm);
      case 'mfa-remove': return guarded(t, () => mfaRemove(id));
      case 'admin-action': return adminAction(t.dataset.action, adminRows[Number(t.dataset.i)], t);
      case 'admin-plan': {
        const row = t.closest('tr'); const v = (n) => row.querySelector('[name=' + n + ']');
        return guarded(t, async () => {
          await P().call('admin_set_plan', { p_type: t.dataset.type, p_plan: t.dataset.plan, p_price: Number(v('price').value), p_days: Number(v('days').value),
            p_job_posts: Number(v('job_posts').value), p_featured: v('featured').checked, p_active: v('active').checked });
          plansCache = null; applyPlanPrices().catch(() => {}); say('Plan saved.', 'success');
        });
      }
      default: return undefined;
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-pick]')) { t.closest('.ghj-pf-shell').querySelector('.ghj-pf-tab[data-tab="' + t.value + '"]').click(); return; }
    if (t.dataset && t.dataset.act === 'upload-cv' && t.files[0]) {
      const kind = t.dataset.kind || 'cv';
      await guarded(t.closest('label'), async () => { await P().uploadFile(t.files[0], kind); say((KIND_LABEL[kind] || 'File') + ' uploaded.', 'success'); renderDashboard(dashTab === 'company' ? 'company' : 'documents'); });
    }
    if (t.dataset && t.dataset.act === 'admin-switch') {
      if (t.dataset.key === 'admin_mfa_required' && t.checked &&
        !window.confirm('From now on every administrator sign-in will ask for a code from the authenticator app. Have you set up a spare authenticator, or noted how to switch this off in Supabase?')) { t.checked = false; return; }
      const saved = await guarded(null, async () => { await P().call('admin_set_setting', { p_key: t.dataset.key, p_value: t.checked }); await P().settings(true); applyWhatsAppSwitch(); say('Switch saved.', 'success'); return true; });
      if (!saved) t.checked = !t.checked;
      if (t.dataset.key === 'admin_mfa_required') renderAdmin('settings');
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target; const kind = form.dataset && form.dataset.form;
    if (!kind) return;
    e.preventDefault();
    const v = formValues(form); const btn = form.querySelector('[type=submit]');
    if (kind === 'company') await guarded(btn, async () => {
      const panel = form.closest('.ghj-pf-panel') || {};
      const steps = [];
      const logo = panel._logo && panel._logo.files()[0];
      if (logo) steps.push({ picture: true, file: logo, label: 'Uploading the logo', role: 'logo' });
      (panel._gallery ? panel._gallery.files() : []).forEach((f) => steps.push({ picture: true, file: f, label: 'Uploading ' + f.name, role: 'gallery' }));
      const bar = progressBar('ghj-co-progress');
      const done = steps.length ? await window.GHJDirect.uploadAll(steps, bar) : null;
      const p = Object.assign({}, v);
      delete p['ghj-co-logo-input']; delete p['ghj-co-gallery-input'];
      if (logo) p.logo_url = steps.find((x) => x.role === 'logo').result.url;
      if (steps.some((x) => x.role === 'gallery')) p.gallery = steps.filter((x) => x.role === 'gallery').map((x) => x.result.url);
      const waiting = ((await P().account()).company || {}).pending_change || {}; // pictures still waiting for review stay part of the change
      if (!p.logo_url && waiting.logo_url) p.logo_url = waiting.logo_url;
      if (!p.gallery && waiting.gallery) p.gallery = waiting.gallery;
      let saved;
      try { saved = await P().call('save_my_company', { p }); }
      catch (err) { if (done) await window.GHJDirect.undoUploads(done); bar.hide(); throw err; }
      say(saved && saved.awaiting_plan ? 'Saved. Pay to submit it for review.' : 'Saved. Our team reviews it before it goes live.', 'success'); renderDashboard('company');
    });
    if (kind === 'service') await guarded(btn, async () => { await P().call('request_service', { p_service: 'social_media', p_message: v.message }); say('Request sent. We will contact you.', 'success'); renderDashboard('company'); });
    if (kind === 'talent') await guarded(btn, async () => {
      const prior = (P().account && (await P().account()).talent) || {};
      const panel = form.closest('.ghj-pf-panel') || {};
      const photo = panel._photo && panel._photo.files()[0];
      const bar = progressBar('ghj-tp-progress');
      const steps = photo ? [{ picture: true, file: photo, label: 'Uploading the photo' }] : [];
      const done = steps.length ? await window.GHJDirect.uploadAll(steps, bar) : null;
      const p = Object.assign({}, v, { skills: v.skills.split(',').map((x) => x.trim()).filter(Boolean), details: latest(prior).details || {} });
      delete p['ghj-tp-photo-input'];
      if (photo) p.photo_url = steps[0].result.url;
      else if (prior.pending_change && prior.pending_change.photo_url) p.photo_url = prior.pending_change.photo_url; // still waiting for review
      let saved;
      try { saved = await P().call('save_my_talent_profile', { p }); }
      catch (err) { if (done) await window.GHJDirect.undoUploads(done); bar.hide(); throw err; }
      say(saved && saved.awaiting_plan ? 'Saved. Pay to submit it for review.' : 'Saved. Our team reviews it before it goes live.', 'success'); renderDashboard('talent');
    });
    if (kind === 'account') await guarded(btn, async () => { await P().call('update_my_account', { p: { full_name: v.full_name, phone: v.phone || null, account_type: v.account_type, email_notices: !!form.email_notices.checked } }); say('Saved.', 'success'); renderDashboard('settings'); });
    if (kind === 'app-status') await guarded(btn, async () => { await P().call('set_application_status', { p_id: form.dataset.id, p_status: v.status, p_message: v.message }); say('Updated. The candidate has been told.', 'success'); const card = form.closest('.ghj-profile-card'); const jobCard = card && card.id ? card.id.slice(4) : null; if (jobCard) showApplicants(jobCard, card); });
    if (kind === 'app-note') await guarded(btn, async () => { await P().call('set_application_note', { p_id: form.dataset.id, p_note: v.note }); say('Note saved.', 'success'); });
    if (kind === 'admin-filter') { const panel = document.getElementById('ghj-admin-panel'); panel.dataset.status = v.status || ''; panel.dataset.search = v.search || ''; await guarded(btn, () => adminList(panel, adminTab)); }
  });

  /* ════════════════ Start-up ════════════════ */
  function accountCard() {
    const view = document.getElementById('view-account');
    if (!view || document.getElementById('ghj-pf-account-links')) return;
    const card = document.createElement('div');
    card.id = 'ghj-pf-account-links'; card.className = 'ghj-profile-card ghj-pf-row';
    card.innerHTML = '<div><b>Your dashboard</b><br><span class="ghj-pf-muted">Applications, CVs, jobs, company and talent profiles, payments and notices.</span></div>' +
      '<button class="btn btn-gold btn-sm" data-act="go-dashboard">Open dashboard</button><button class="btn btn-outline btn-sm" data-act="go-admin" id="ghj-pf-admin-link" hidden>Admin dashboard</button>';
    const heading = view.querySelector('.ghj-acct-heading');
    if (heading) heading.after(card); else view.prepend(card);
  }

  /** The plan cards on Post a Job, Add Company and the talent form show the prices in the plans table, the ones the
      database charges. A plan an admin takes off sale is hidden. If the table cannot be read, the page's own text stays. */
  async function applyPlanPrices() {
    const db = typeof supabaseClient !== 'undefined' && supabaseClient;
    if (!db || !db.from) return;
    const { data, error } = await db.from('plans').select('listing_type,plan,price,currency,days,job_posts,active');
    if (error || !Array.isArray(data) || !data.length) return;
    document.querySelectorAll('.plan-card[data-plan]').forEach((card) => {
      const type = (/selectPlanCard\(this,\s*'(\w+)'\)/.exec(card.getAttribute('onclick') || '') || [])[1];
      if (!type || !data.some((p) => p.listing_type === type)) return;
      // Visitors are sent only the plans on sale: a card with no plan here is off sale.
      const plan = data.find((p) => p.listing_type === type && p.plan === card.dataset.plan) || { plan: card.dataset.plan, active: false };
      if (plan.price !== undefined) card.dataset.price = String(plan.price);
      const label = card.querySelector('.plan-price');
      if (label && plan.price !== undefined) { label.textContent = money(plan.price, plan.currency); label.classList.toggle('free', plan.price === 0); }
      const put = (sel, text) => { const el = card.querySelector(sel); if (el) el.textContent = text; };
      const posts = plan.job_posts + (plan.job_posts === 1 ? ' job post' : ' job posts');
      if (plan.days) { put('[data-plan-days]', 'Listed for ' + duration(plan.days)); put('[data-plan-badge="days"]', duration(plan.days)); }
      // The free job plan is a rule of its own (one free post for each account), not a number in the table.
      if (plan.job_posts > 0) { put('[data-plan-posts]', posts); put('[data-plan-badge="posts"]', posts); }
      const offSale = !plan.active && plan.plan !== 'free';
      card.style.display = offSale ? 'none' : '';
      if (offSale && card.classList.contains('selected')) {
        const free = card.parentElement && card.parentElement.querySelector('.plan-card[data-plan="free"]');
        if (free) free.click();
      }
    });
  }

  /** The "Offer WhatsApp" switch: with it off, the WhatsApp buttons on the posting and update forms are not shown. */
  async function applyWhatsAppSwitch() {
    const on = (await P().settings()).whatsapp_submissions !== false;
    document.querySelectorAll('#submit-job-btn, #submit-company-btn, #tp-submit-btn, [onclick^="ghjUpdSubmit("]').forEach((b) => {
      const box = b.closest('.pj-submit-option'), group = box && box.closest('.pj-submit-options');
      if (!box) return;
      box.style.display = on ? '' : 'none';
      const or = group && group.querySelector('.pj-submit-or');
      if (or) or.style.display = [...group.querySelectorAll('.pj-submit-or ~ .pj-submit-option')].some((x) => x.style.display !== 'none') ? '' : 'none';
    });
  }

  let lastUser = null;
  async function onAuthChange() {
    const uid = P().signedIn() ? currentUser.id : null;
    if (uid === lastUser) return;
    lastUser = uid; P().resetAccount(); savedRefs = null;
    if (uid) {
      GHJAnalytics.claim();
      await syncLocalSaved();
      try { const acct = await P().account(); const link = document.getElementById('ghj-pf-admin-link'); if (link) link.hidden = !acct.profile.is_admin; GHJAnalytics.user(acct); } catch (e) { /* shown on the page */ }
    }
    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'admin') renderAdmin();
    if (typeof tbPrepareForm === 'function' && (currentView === 'talent-post' || !uid)) tbPrepareForm();
  }

  function start() {
    if (!window.GHJPlatform) return;
    wrap('_saveJobAndNotify', (payload) => recordSubmission('job', payload, 'submission-success'));
    wrap('_saveCompanyAndNotify', (payload) => recordSubmission('company', payload, 'ac-submission-success'));
    const originalTalent = window.tbFinaliseProfileSubmit;
    if (typeof originalTalent === 'function') {
      window.tbFinaliseProfileSubmit = function (payload) {
        const r = originalTalent.apply(this, arguments);
        recordSubmission('talent', payload, 'tp-page-success').catch((err) => console.warn('[GHJ platform] talent', err));
        return r;
      };
    }
    const originalOpen = window.openJobPage;
    if (typeof originalOpen === 'function') {
      window.openJobPage = function (job) { const r = originalOpen.apply(this, arguments); jobActions(job).catch(() => {}); return r; };
    }
    const originalShow = window.showView;
    window.showView = function (id) {
      const r = originalShow.apply(this, arguments);
      if (id === 'dashboard') renderDashboard();
      if (id === 'admin') renderAdmin();
      return r;
    };
    accountCard();
    if (typeof supabaseClient !== 'undefined' && supabaseClient && supabaseClient.auth) {
      supabaseClient.auth.onAuthStateChange(() => setTimeout(onAuthChange, 0));
    }
    setTimeout(onAuthChange, 0);
    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'admin') renderAdmin();

    applyPlanPrices().catch(() => {});
    applyWhatsAppSwitch().catch(() => {});
    // These two pages load their own list when they are opened; one that was drawn before this script was ready is drawn again.
    if (currentView === 'companies' && typeof filterCompanies === 'function') filterCompanies();
    if (currentView === 'talent-board' && typeof tbFilterProfiles === 'function') tbFilterProfiles();
    P().loadDatabaseJobs().then((added) => {
      if (!added) return;
      document.dispatchEvent(new CustomEvent('ghj:jobs'));
      const m = location.pathname.match(/^\/job\/([^/]+)/);
      if (m && currentView === 'not-found') {
        const job = JOB_LISTINGS.find((j) => String(j.id) === decodeURIComponent(m[1]));
        if (job) window.openJobPage(job);
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  const isSaved = (ref) => (savedRefs || []).includes(String(ref)) || localSaved().some((s) => s.ref === String(ref));

  /** Apply from a job card: the same form as on the job page. */
  async function apply(job) {
    if (!(await P().settings()).platform_applications) { say('Applications on GamHub Jobs are paused at the moment. Please try again later.'); return; }
    applyDialog(job._db.id, job.title);
  }
  window.GHJDashboards = { isSaved, apply, renderDashboard, renderAdmin, recordSubmission, contactTalent };
})();
