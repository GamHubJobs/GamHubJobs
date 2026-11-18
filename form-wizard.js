/* ============================================================
   GAMHUB JOBS — SHARED FORM WIZARD  (form-wizard.js)

   One small, reusable multi-step wizard used by exactly four
   forms, so they look and behave like the CV Builder:

     • Post a Job          #post-job-form    (view-employer)
     • Update a Job        #upd-job-form     (view-update-job)
     • Post a Profile      #tp-page-form     (view-talent-post)
     • Update a Profile    #upd-tal-form     (view-update-talent)

   It is a PRESENTATION layer only. Every original field, id,
   onclick handler, validator, draft-saver, AI helper, Supabase
   call, WhatsApp/email submit and share-gate stays exactly where
   it was — the markup was only regrouped into <section
   class="ghj-fw-step"> blocks. Final submission still goes through
   the untouched submitJobPost() / ghjSubmitJobViaGmail() /
   tbSubmitProfile() / ghjUpdSubmit() / ghjUpdSubmitViaEmail(),
   which re-run their own full validation.

   Design pattern is the CV Builder's (view-builder): step chips
   (.builder-progress look, .bp-step active/done states), the
   gold progress strip from the Design Wizard
   (.wizard-progress-strip/.wizard-progress-fill), .builder-step-
   title / .builder-step-desc headings, .builder-tip callouts, the
   fadeUp step transition and the fixed bottom .builder-nav with
   "← Back · Step X of N · Continue →".

   NOTE: own class names (.ghj-fw-step / .ghj-fw-chip) are used for
   the step containers and chips instead of literally reusing
   .builder-step / .bp-step, because goToBuilderStep() in script.js
   toggles those classes document-wide by index — sharing them
   would let the CV Builder flip these wizards' steps.
   ============================================================ */
(function () {
  'use strict';

  const REGISTRY = {};

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const val = (id) => (document.getElementById(id)?.value || '').trim();

  /* ------------------------------------------------------------
     Core wizard
     ------------------------------------------------------------ */
  class GHJFormWizard {
    /**
     * @param {object} cfg
     *   id        registry key
     *   root      element id of the form container (.ghj-fw)
     *   steps     [{ validate?: () => Error[] , onEnter?: () => void }]
     *             (one entry per <section class="ghj-fw-step">, in order)
     *   Error  =  { id?: fieldElementId, el?: Element, msg: string }
     */
    constructor(cfg) {
      this.cfg = cfg;
      this.root = document.getElementById(cfg.root);
      if (!this.root) return;
      this.stepsEl = Array.from(this.root.querySelectorAll('.ghj-fw-step'));
      this.total = this.stepsEl.length;
      this.current = 1;
      this.progress = this.root.querySelector('[data-fw-progress]');
      this.fill = this.root.querySelector('[data-fw-fill]');
      this.prevBtn = this.root.querySelector('[data-fw-prev]');
      this.nextBtn = this.root.querySelector('[data-fw-next]');

      this.renderChips();
      this.bind();
      this.goTo(1, { skipValidation: true, noScroll: true });
      REGISTRY[cfg.id] = this;
    }

    renderChips() {
      if (!this.progress) return;
      this.progress.innerHTML = this.stepsEl.map((s, i) => `
        <button type="button" class="ghj-fw-chip" data-fw-goto="${i + 1}"
          aria-label="Step ${i + 1}: ${esc(s.dataset.fwLabel || '')}">
          <span class="ghj-fw-chip-num">${i + 1}</span>${esc(s.dataset.fwLabel || 'Step ' + (i + 1))}
        </button>`).join('');
    }

    bind() {
      this.prevBtn?.addEventListener('click', () => this.prev());
      this.nextBtn?.addEventListener('click', () => this.next());
      this.progress?.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-fw-goto]');
        if (chip) this.goTo(Number(chip.dataset.fwGoto));
      });
      // Review "Edit" links: <button data-fw-edit="3">
      this.root.addEventListener('click', (e) => {
        const edit = e.target.closest('[data-fw-edit]');
        if (edit) { e.preventDefault(); this.goTo(Number(edit.dataset.fwEdit), { skipValidation: true }); }
      });
      // Inline errors clear as soon as the user fixes the field.
      const clear = (e) => {
        const group = e.target.closest?.('.ghj-fw-invalid');
        if (group) this.clearError(group);
      };
      this.root.addEventListener('input', clear);
      this.root.addEventListener('change', clear);
      this.root.addEventListener('click', (e) => {
        // dynamic-list / chip interactions (no input event)
        const step = e.target.closest?.('.ghj-fw-step');
        if (step && e.target.closest('button, .perk-chip, .plan-card, .type-pill')) {
          const alert = step.querySelector('.ghj-fw-step-alert');
          if (alert && !e.target.closest('[data-fw-edit]')) alert.hidden = true;
        }
      });
    }

    /* ---- validation helpers ---- */
    groupFor(el) { return el.closest('.form-group') || el.parentElement; }

    clearError(group) {
      group.classList.remove('ghj-fw-invalid');
      group.querySelectorAll(':scope > .ghj-fw-error').forEach(n => n.remove());
    }

    clearStepErrors(stepEl) {
      stepEl.querySelectorAll('.ghj-fw-invalid').forEach(g => this.clearError(g));
      const alert = stepEl.querySelector('.ghj-fw-step-alert');
      if (alert) alert.hidden = true;
    }

    showErrors(stepEl, errors) {
      let firstFocus = null;
      const stepLevel = [];
      errors.forEach(err => {
        const el = err.el || (err.id && document.getElementById(err.id));
        if (!el) { stepLevel.push(err.msg); return; }
        const group = this.groupFor(el);
        if (!group.classList.contains('ghj-fw-invalid')) {
          group.classList.add('ghj-fw-invalid');
          const msg = document.createElement('div');
          msg.className = 'ghj-fw-error';
          msg.setAttribute('role', 'alert');
          msg.textContent = err.msg;
          group.appendChild(msg);
        }
        if (!firstFocus) firstFocus = el;
      });
      if (stepLevel.length) {
        let alert = stepEl.querySelector('.ghj-fw-step-alert');
        if (!alert) {
          alert = document.createElement('div');
          alert.className = 'ghj-fw-step-alert';
          alert.setAttribute('role', 'alert');
          const anchor = stepEl.querySelector('.builder-step-desc');
          anchor ? anchor.after(alert) : stepEl.prepend(alert);
        }
        alert.textContent = stepLevel.join(' ');
        alert.hidden = false;
        if (!firstFocus) firstFocus = alert;
      }
      if (typeof toast === 'function' && errors[0]) toast(errors[0].msg, 'error');
      if (firstFocus) {
        firstFocus.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (typeof firstFocus.focus === 'function' && firstFocus.matches?.('input,select,textarea')) {
          setTimeout(() => firstFocus.focus({ preventScroll: true }), 250);
        }
      }
    }

    validateStep(n) {
      const def = this.cfg.steps[n - 1] || {};
      const stepEl = this.stepsEl[n - 1];
      if (!stepEl) return true;
      this.clearStepErrors(stepEl);
      const errors = (def.validate ? def.validate() : []) || [];
      if (errors.length) {
        if (n !== this.current) this.show(n);   // jump to the step that needs fixing
        this.showErrors(stepEl, errors);
        return false;
      }
      return true;
    }

    /* ---- navigation ---- */
    goTo(n, opts = {}) {
      n = Math.max(1, Math.min(this.total, n));
      // Going forward requires every step in between to be valid
      // (same rules the original submit functions enforce).
      if (!opts.skipValidation && n > this.current) {
        for (let s = this.current; s < n; s++) {
          if (!this.validateStep(s)) return false;
        }
      }
      this.show(n, opts);
      return true;
    }

    show(n, opts = {}) {
      this.current = n;
      this.stepsEl.forEach((el, i) => el.classList.toggle('active', i + 1 === n));
      this.progress?.querySelectorAll('.ghj-fw-chip').forEach((c, i) => {
        c.classList.toggle('active', i + 1 === n);
        c.classList.toggle('done', i + 1 < n);
        if (i + 1 === n) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current');
      });
      this.root.querySelectorAll('[data-fw-current]').forEach(e => { e.textContent = n; });
      this.root.querySelectorAll('[data-fw-total]').forEach(e => { e.textContent = this.total; });
      const title = this.stepsEl[n - 1]?.dataset.fwLabel || '';
      this.root.querySelectorAll('[data-fw-title]').forEach(e => { e.textContent = title; });
      if (this.fill) this.fill.style.width = Math.round((n / this.total) * 100) + '%';
      if (this.prevBtn) this.prevBtn.style.visibility = n === 1 ? 'hidden' : '';
      // Hidden (not removed) on the last step so the counter stays centred;
      // the submit buttons live inside the final step itself, as in the CV Builder.
      if (this.nextBtn) this.nextBtn.style.visibility = n === this.total ? 'hidden' : '';
      this.root.classList.toggle('ghj-fw-on-last', n === this.total);

      const def = this.cfg.steps[n - 1] || {};
      if (def.onEnter) { try { def.onEnter(); } catch (err) { console.warn('[FormWizard] onEnter failed:', err); } }

      // keep the active chip visible on narrow screens
      const chip = this.progress?.querySelector('.ghj-fw-chip.active');
      chip?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });

      if (!opts.noScroll) {
        const top = this.root.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }

    next() { if (this.current < this.total) this.goTo(this.current + 1); }
    prev() { if (this.current > 1) this.goTo(this.current - 1, { skipValidation: true }); }
    reset() {
      this.stepsEl.forEach(s => this.clearStepErrors(s));
      this.show(1, { noScroll: true });
    }
  }

  window.GHJFormWizard = GHJFormWizard;
  window.ghjFormWizard = (id) => REGISTRY[id];

  /* ------------------------------------------------------------
     Review-panel helpers
     ------------------------------------------------------------ */
  function reviewSection(title, step, rows) {
    const body = rows
      .filter(r => r && r[1] !== undefined)
      .map(([k, v, opts]) => {
        const empty = v === '' || v == null;
        const cls = opts && opts.long ? ' ghj-fw-review-long' : '';
        return `<div class="ghj-fw-review-row${cls}"><dt>${esc(k)}</dt>` +
          `<dd${empty ? ' class="ghj-fw-review-empty"' : ''}>${empty ? '—' : esc(v)}</dd></div>`;
      }).join('');
    return `
      <div class="ghj-fw-review-card">
        <div class="ghj-fw-review-head">
          <span>${esc(title)}</span>
          ${step ? `<button type="button" class="btn btn-ghost btn-sm" data-fw-edit="${step}">Edit</button>` : ''}
        </div>
        <dl>${body}</dl>
      </div>`;
  }
  const radioVal = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value || '';
  const selectedPlanLabel = (containerId) => {
    const el = document.querySelector(`#${containerId} .plan-card.selected`);
    if (!el) return '';
    const price = Number(el.dataset.price || 0);
    return (el.dataset.label || '') + (price ? ` — GMD ${price.toLocaleString()}` : ' — GMD 0');
  };
  const truncate = (s, n) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);

  /* ------------------------------------------------------------
     1) POST A JOB  — rules mirror ghjCollectJobFormData()
     ------------------------------------------------------------ */
  function initPostJob() {
    new GHJFormWizard({
      id: 'post-job',
      root: 'post-job-form',
      steps: [
        { // 1 Company
          validate() {
            const e = [];
            if (!val('pj-company')) e.push({ id: 'pj-company', msg: 'Please enter your company name' });
            const email = val('pj-email');
            if (!email || !email.includes('@')) e.push({ id: 'pj-email', msg: 'Please enter a valid contact email' });
            return e;
          },
        },
        { // 2 Job details
          validate() {
            const e = [];
            if (!val('pj-title'))    e.push({ id: 'pj-title', msg: 'Please enter a job title' });
            if (!val('pj-location')) e.push({ id: 'pj-location', msg: 'Please select a location' });
            if (!val('pj-deadline')) e.push({ id: 'pj-deadline', msg: 'Please set an application deadline' });
            return e;
          },
        },
        { // 3 Description & requirements
          validate() {
            return val('pj-description').length < 100
              ? [{ id: 'pj-description', msg: 'Description must be at least 100 characters' }] : [];
          },
        },
        {}, // 4 Perks & how to apply (optional)
        {}, // 5 Listing package
        { // 6 Review & submit
          onEnter() {
            if (typeof updateJobPreview === 'function') updateJobPreview();
            const box = document.getElementById('pj-fw-review');
            if (!box) return;
            const perks = Array.from(document.querySelectorAll('#perks-grid .perk-chip.selected'))
              .map(c => c.textContent.trim()).join(', ');
            box.innerHTML =
              reviewSection('Company', 1, [
                ['Company', val('pj-company')], ['Industry', val('pj-industry')],
                ['Email', val('pj-email')], ['Website', val('pj-website')],
              ]) +
              reviewSection('Job details', 2, [
                ['Job title', val('pj-title')], ['Location', val('pj-location')],
                ['Job type', radioVal('jobtype')], ['Deadline', val('pj-deadline')],
                ['Salary', val('pj-salary')], ['Experience', val('pj-experience') || 'Any level'],
              ]) +
              reviewSection('Description & requirements', 3, [
                ['Description', truncate(val('pj-description'), 420), { long: true }],
                ['Requirements', truncate(val('pj-requirements'), 320), { long: true }],
              ]) +
              reviewSection('Benefits & applying', 4, [
                ['Perks', perks], ['How to apply', val('pj-apply-url')],
              ]) +
              reviewSection('Listing package', 5, [['Package', selectedPlanLabel('job-plan-cards')]]);
          },
        },
      ],
    });
  }

  /* ------------------------------------------------------------
     2) POST A PROFILE — rules mirror tbSubmitProfile()
     ------------------------------------------------------------ */
  function initPostProfile() {
    const collectErr = (fnName) => {
      const fn = window[fnName];
      if (typeof fn !== 'function') return null;
      const r = fn();
      return r && r.error ? r.error : null;
    };
    new GHJFormWizard({
      id: 'post-profile',
      root: 'tp-page-form',
      steps: [
        { // 1 Personal
          validate() {
            const e = [];
            if (!val('tpp-name'))     e.push({ id: 'tpp-name', msg: 'Please enter your full name' });
            if (!val('tpp-title'))    e.push({ id: 'tpp-title', msg: 'Please enter your professional title' });
            if (!val('tpp-category')) e.push({ id: 'tpp-category', msg: 'Please select a profession category' });
            return e;
          },
        },
        { // 2 Summary & skills
          validate() {
            return val('tpp-summary').length < 80
              ? [{ id: 'tpp-summary', msg: 'Summary must be at least 80 characters' }] : [];
          },
        },
        { // 3 Work experience
          validate() {
            const err = collectErr('tbCollectWorkHistory');
            return err ? [{ msg: err }] : [];
          },
        },
        { // 4 Education
          validate() {
            const err = collectErr('tbCollectEducationHistory');
            return err ? [{ msg: err }] : [];
          },
        },
        { // 5 Portfolio
          validate() {
            const err = collectErr('tbCollectPortfolio');
            return err ? [{ msg: err }] : [];
          },
        },
        { // 6 Contact & preferences
          validate() {
            const email = val('tpp-email');
            return (!email || !email.includes('@'))
              ? [{ id: 'tpp-email', msg: 'Please enter a valid email' }] : [];
          },
        },
        { // 7 Plan & submit
          onEnter() {
            const box = document.getElementById('tpp-fw-review');
            if (!box) return;
            const count = (sel) => document.querySelectorAll(sel).length;
            const skills = typeof tbCollectSkills === 'function' ? tbCollectSkills() : '';
            const wh = typeof tbCollectWorkHistory === 'function' ? (tbCollectWorkHistory().workHistory || []) : [];
            const ed = typeof tbCollectEducationHistory === 'function' ? (tbCollectEducationHistory().educationHistory || []) : [];
            const pf = typeof tbCollectPortfolio === 'function' ? tbCollectPortfolio() : {};
            const pfCount = (pf.featured ? 1 : 0) + ((pf.projects || []).length);
            box.innerHTML =
              reviewSection('Personal details', 1, [
                ['Full name', val('tpp-name')], ['Professional title', val('tpp-title')],
                ['Category', val('tpp-category')], ['Experience', val('tpp-experience')],
                ['Location', val('tpp-location')], ['Availability', radioVal('tpp-avail')],
              ]) +
              reviewSection('Summary & skills', 2, [
                ['Summary', truncate(val('tpp-summary'), 420), { long: true }],
                ['Skills', skills],
              ]) +
              reviewSection('Experience, education & portfolio', 3, [
                ['Work experience', wh.length ? wh.map(w => w.role + (w.company ? ' — ' + w.company : '')).join('; ') : ''],
                ['Education', ed.length ? ed.map(x => x.degree + (x.institution ? ' — ' + x.institution : '')).join('; ') : ''],
                ['Portfolio projects', pfCount ? String(pfCount) : (count('#tpp-portfolio-list .pf-entry') ? '0 complete' : '')],
              ]) +
              reviewSection('Contact & preferences', 6, [
                ['Email', val('tpp-email')], ['Phone', val('tpp-phone')],
                ['LinkedIn / Portfolio', val('tpp-link')],
                ['Job type', radioVal('tpp-jobtype')], ['Salary expectation', val('tpp-salary')],
              ]);
          },
        },
      ],
    });
  }

  /* ------------------------------------------------------------
     3 & 4) UPDATE A JOB / UPDATE A PROFILE
     Update *request* forms (update-request.js): identify the
     listing → pick fields → enter only the new values → review &
     send. Rules mirror ghjUpdCollectAndValidate().
     ------------------------------------------------------------ */
  function initUpdate(type, wizardId) {
    const ns = (window.GHJ_UPD_NS || { job: 'job', talent: 'tal' })[type];
    const meta = () => (typeof GHJ_UPD_META !== 'undefined' ? GHJ_UPD_META[type] : null);
    const isSelected = (key) => typeof ghjUpdIsSelected === 'function' && ghjUpdIsSelected(type, key);

    new GHJFormWizard({
      id: wizardId,
      root: `upd-${ns}-form`,
      steps: [
        { // 1 Identify the listing
          validate() {
            const m = meta(); if (!m) return [];
            return m.identify
              .filter(idf => idf.required && !val(`upd-${ns}-idf-${idf.key}`))
              .map(idf => ({ id: `upd-${ns}-idf-${idf.key}`, msg: 'Please tell us which ' + m.listingWord + ' this is' }));
          },
        },
        { // 2 Choose fields
          validate() {
            const m = meta(); if (!m) return [];
            return m.fields.some(f => isSelected(f.key))
              ? [] : [{ el: document.getElementById(`upd-${ns}-chip-grid`), msg: 'Please choose at least one field to update' }];
          },
        },
        { // 3 Enter the new values
          onEnter() {
            const m = meta(); if (!m) return;
            const none = document.getElementById(`upd-${ns}-fw-none`);
            if (none) none.hidden = m.fields.some(f => isSelected(f.key));
          },
          validate() {
            if (typeof ghjUpdCollectSelectedFields !== 'function') return [];
            const r = ghjUpdCollectSelectedFields(type);
            if (r.error) return [{ msg: r.error }];
            const errs = [];
            r.selected.filter(f => !f.value).forEach(f => {
              const def = meta().fields.find(x => x.key === f.key) || {};
              const el = def.kind
                ? document.getElementById(`upd-${ns}-block-${f.key}`)?.querySelector('.form-group')
                : document.getElementById(`upd-${ns}-field-${f.key}`);
              errs.push({ el: el || undefined, msg: 'Please fill in: ' + f.label });
            });
            return errs;
          },
        },
        { // 4 Review & send
          onEnter() {
            const box = document.getElementById(`upd-${ns}-fw-review`);
            const m = meta();
            if (!box || !m || typeof ghjUpdCollectSelectedFields !== 'function') return;
            const r = ghjUpdCollectSelectedFields(type);
            const selected = r.selected || [];
            box.innerHTML =
              reviewSection(type === 'talent' ? 'Profile' : 'Listing', 1, m.identify.map(idf => [idf.label, val(`upd-${ns}-idf-${idf.key}`)])) +
              reviewSection(selected.length === 1 ? 'Field to update' : 'Fields to update', 3,
                selected.map(f => [f.label, truncate(String(f.value || ''), 420), { long: true }]));
          },
        },
      ],
    });
  }

  /* ------------------------------------------------------------
     Reset hooks — the original reset/entry functions keep running
     unchanged; the wizard just returns to step 1 afterwards.
     ------------------------------------------------------------ */
  function wrapAfter(name, after) {
    const orig = window[name];
    if (typeof orig !== 'function' || orig._ghjFw) return;
    const wrapped = function () {
      const before = after.before ? after.before.apply(this, arguments) : undefined;
      const out = orig.apply(this, arguments);
      try { after.run.call(this, before, arguments); } catch (err) { console.warn('[FormWizard] hook failed:', err); }
      return out;
    };
    wrapped._ghjFw = true;
    window[name] = wrapped;
  }

  function installHooks() {
    wrapAfter('resetPostForm', { run() { REGISTRY['post-job']?.reset(); } });
    wrapAfter('ghjUpdResetForm', {
      run(_b, args) {
        const id = args[0] === 'job' ? 'update-job' : args[0] === 'talent' ? 'update-profile' : null;
        if (id) REGISTRY[id]?.reset();
      },
    });
    // Entering "Post My Profile" again after a successful submission
    // starts from step 1; otherwise the user's current step is kept.
    wrapAfter('tbShowPostForm', {
      before() {
        const s = document.getElementById('tp-page-success');
        return !!s && s.style.display !== 'none';
      },
      run(wasSuccess) { if (wasSuccess) REGISTRY['post-profile']?.reset(); },
    });
  }

  function init() {
    initPostJob();
    initPostProfile();
    initUpdate('job', 'update-job');
    initUpdate('talent', 'update-profile');
    installHooks();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
