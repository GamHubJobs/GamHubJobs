/* ============================================================
   FormWizard — reusable multi-step wizard engine
   ============================================================
   Wraps EXISTING form sections into steps without touching any
   of their IDs, classes, name attributes, or event listeners.
   Every field keeps working exactly as it did in the long-scroll
   form; this only changes how much of the form is visible and
   how you move through it.

   USAGE
   -----
   new FormWizard({
     root: '#post-job-form',       // element that contains the step wrappers
     navMount: '#pj-wizard-nav',   // where to render progress bar + buttons
     steps: [
       {
         id: 'company',
         title: 'Company Details',
         description: 'Tell us about your company.',
         selector: '[data-wizard-step="company"]',   // existing wrapper in the DOM
         validate() { return { valid: true }; },       // optional
         optional: false,                              // optional -> skip button, no block
         when() { return true; }                        // optional -> conditional step
       },
       ...
     ],
     onFinish(wizard) { ... },      // called instead of default when Finish is pressed & valid
     onStepChange(step, index, wizard) {},
   });

   No framework, no build step — safe to include as a plain
   <script> alongside the rest of this codebase's vanilla JS.
   ============================================================ */
(function (global) {
  'use strict';

  function qs(root, sel) {
    return (root || document).querySelector(sel);
  }

  class FormWizard {
    constructor(opts) {
      this.root = typeof opts.root === 'string' ? qs(document, opts.root) : opts.root;
      this.navMount = typeof opts.navMount === 'string' ? qs(document, opts.navMount) : opts.navMount;
      this.allSteps = (opts.steps || []).map((s, i) => Object.assign({ index: i }, s));
      this.onFinish = typeof opts.onFinish === 'function' ? opts.onFinish : function () {};
      this.onStepChange = typeof opts.onStepChange === 'function' ? opts.onStepChange : function () {};
      this.finishLabel = opts.finishLabel || 'Finish';
      this.continueLabel = opts.continueLabel || 'Continue';
      this.current = 0;
      this._loading = false;

      if (!this.root) {
        console.error('[FormWizard] root element not found:', opts.root);
        return;
      }

      this._resolveStepEls();
      this._buildShell();
      this._bindKeyboard();
      this.goTo(0, { skipValidation: true });
    }

    /* ---- setup -------------------------------------------------- */

    _resolveStepEls() {
      this.allSteps.forEach(step => {
        step.el = typeof step.selector === 'string' ? qs(this.root, step.selector) : step.selector;
        if (!step.el) {
          console.warn('[FormWizard] step "' + step.id + '" selector not found:', step.selector);
        }
      });
    }

    /** Steps whose when() (if provided) currently evaluates true. */
    get visibleSteps() {
      return this.allSteps.filter(s => (typeof s.when === 'function' ? !!s.when(this) : true));
    }

    _buildShell() {
      if (!this.navMount) return;

      this.navMount.innerHTML =
        '<div class="fw-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100">' +
          '<div class="fw-progress-fill" data-fw-fill></div>' +
        '</div>' +
        '<div class="fw-step-meta">' +
          '<div class="fw-step-titles">' +
            '<span class="fw-step-count" data-fw-count></span>' +
            '<h4 class="fw-step-title" data-fw-title></h4>' +
            '<p class="fw-step-desc" data-fw-desc></p>' +
          '</div>' +
        '</div>' +
        '<div class="fw-dots" data-fw-dots></div>' +
        '<div class="fw-nav-buttons">' +
          '<button type="button" class="btn btn-ghost fw-btn-prev" data-fw-prev>← Back</button>' +
          '<button type="button" class="btn btn-gold fw-btn-next" data-fw-next></button>' +
        '</div>' +
        '<p class="fw-error" data-fw-error hidden></p>';

      this.$fill   = qs(this.navMount, '[data-fw-fill]');
      this.$count  = qs(this.navMount, '[data-fw-count]');
      this.$title  = qs(this.navMount, '[data-fw-title]');
      this.$desc   = qs(this.navMount, '[data-fw-desc]');
      this.$dots   = qs(this.navMount, '[data-fw-dots]');
      this.$prev   = qs(this.navMount, '[data-fw-prev]');
      this.$next   = qs(this.navMount, '[data-fw-next]');
      this.$error  = qs(this.navMount, '[data-fw-error]');

      this.$prev.addEventListener('click', () => this.prev());
      this.$next.addEventListener('click', () => this._handleNext());

      this._renderDots();
    }

    _renderDots() {
      if (!this.$dots) return;
      this.$dots.innerHTML = this.visibleSteps
        .map((s, i) => '<span class="fw-dot" data-fw-dot="' + s.index + '" title="' + (s.title || '') + '"></span>')
        .join('');
      Array.from(this.$dots.children).forEach((dot, i) => {
        dot.addEventListener('click', () => {
          // Only allow jumping backward, or forward if every step up to
          // it already validates — keeps "review later" safe without
          // letting people skip required steps.
          const targetIndex = this.visibleSteps[i].index;
          if (targetIndex <= this.current || this._stepsValidUpTo(targetIndex)) {
            this.goTo(targetIndex);
          }
        });
      });
    }

    _stepsValidUpTo(targetIndex) {
      return this.visibleSteps.every(s => {
        if (s.index >= targetIndex) return true;
        return typeof s.validate !== 'function' || (s.validate(this) || {}).valid !== false;
      });
    }

    _bindKeyboard() {
      this.root.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
          // Don't submit the page — advance the wizard instead.
          const step = this._currentStepObj();
          if (step && step.el && step.el.contains(e.target)) {
            e.preventDefault();
            this._handleNext();
          }
        }
      });
    }

    /* ---- navigation ---------------------------------------------- */

    _currentStepObj() {
      return this.allSteps.find(s => s.index === this.current);
    }

    _handleNext() {
      const step = this._currentStepObj();
      const result = this._validateStep(step);
      if (!result.valid) {
        this._showError(result.message || 'Please complete this step before continuing.');
        return;
      }
      this._clearError();

      const visible = this.visibleSteps;
      const posInVisible = visible.findIndex(s => s.index === this.current);
      const isLast = posInVisible === visible.length - 1;

      if (isLast) {
        this._finish();
      } else {
        this.goTo(visible[posInVisible + 1].index);
      }
    }

    _validateStep(step) {
      if (!step || typeof step.validate !== 'function') return { valid: true };
      const result = step.validate(this);
      if (result === true || result === undefined) return { valid: true };
      if (result === false) return { valid: false };
      return result; // { valid, message }
    }

    _finish() {
      if (this._loading) return;
      this.onFinish(this);
    }

    /** Call this from onFinish() while an async submit is in flight so
     *  the Finish button reflects it (reuses existing spinner markup
     *  where present, doesn't invent new loading UI). */
    setLoading(isLoading) {
      this._loading = isLoading;
      if (this.$next) this.$next.disabled = isLoading;
      if (this.$prev) this.$prev.disabled = isLoading;
    }

    next() { this._handleNext(); }

    prev() {
      const visible = this.visibleSteps;
      const posInVisible = visible.findIndex(s => s.index === this.current);
      if (posInVisible > 0) {
        this._clearError();
        this.goTo(visible[posInVisible - 1].index);
      }
    }

    goTo(index, options) {
      options = options || {};
      const step = this.allSteps.find(s => s.index === index);
      if (!step) return;

      // If skipping forward past unvalidated steps, block it (unless
      // explicitly told not to validate, e.g. initial mount).
      if (!options.skipValidation && index > this.current) {
        if (!this._stepsValidUpTo(index)) return;
      }

      this.allSteps.forEach(s => {
        if (!s.el) return;
        s.el.classList.remove('fw-step-active', 'fw-step-prev');
        s.el.hidden = true;
      });

      if (step.el) {
        step.el.hidden = false;
        // Force reflow so the enter transition actually plays.
        void step.el.offsetWidth;
        step.el.classList.add('fw-step-active');
      }

      this.current = index;
      this._clearError();
      this._updateShell();
      this.onStepChange(step, index, this);

      if (this.root && typeof this.root.scrollIntoView === 'function') {
        this.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      if (typeof step.onEnter === 'function') step.onEnter(this);
    }

    _updateShell() {
      if (!this.navMount) return;
      const visible = this.visibleSteps;
      const posInVisible = visible.findIndex(s => s.index === this.current);
      const step = visible[posInVisible];
      const total = visible.length;
      const pct = total > 1 ? Math.round((posInVisible / (total - 1)) * 100) : 100;

      if (this.$fill) this.$fill.style.width = pct + '%';
      if (this.navMount) this.navMount.querySelector('.fw-progress-track').setAttribute('aria-valuenow', String(pct));
      if (this.$count) this.$count.textContent = 'Step ' + (posInVisible + 1) + ' of ' + total;
      if (this.$title) this.$title.textContent = step.title || '';
      if (this.$desc) this.$desc.textContent = step.description || '';

      if (this.$prev) this.$prev.style.visibility = posInVisible === 0 ? 'hidden' : 'visible';
      if (this.$next) this.$next.textContent = posInVisible === total - 1 ? this.finishLabel : this.continueLabel;

      Array.from(this.$dots ? this.$dots.children : []).forEach((dot, i) => {
        const dotStepIndex = visible[i].index;
        dot.classList.toggle('fw-dot-active', dotStepIndex === this.current);
        dot.classList.toggle('fw-dot-done', dotStepIndex < this.current);
      });
    }

    _showError(msg) {
      if (!this.$error) return;
      this.$error.textContent = msg;
      this.$error.hidden = false;
    }

    _clearError() {
      if (!this.$error) return;
      this.$error.hidden = true;
      this.$error.textContent = '';
    }
  }

  global.FormWizard = FormWizard;
})(window);
