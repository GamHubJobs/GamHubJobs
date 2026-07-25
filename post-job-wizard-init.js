/* ============================================================
   Post a Job — wizard wiring
   ============================================================
   Turns the existing #post-job-form long-scroll form into a
   5-step guided flow using the generic FormWizard (wizard.js).

   Nothing about validation, Supabase writes, WhatsApp handoff,
   or the free-listing rate limit changes here — every rule below
   mirrors what submitJobPost() (unlock-share-feature.js) already
   enforces. The wizard's Finish button simply clicks the existing
   #submit-job-btn so that exact, unmodified workflow still runs.
   ============================================================ */
(function () {
  'use strict';

  function isValidEmail(v) {
    return !!v && v.includes('@');
  }

  function initPostJobWizard() {
    if (window.postJobWizard) return window.postJobWizard; // singleton — don't rebuild on repeat visits
    if (!document.getElementById('post-job-form')) return null;

    const wizard = new FormWizard({
      root: '#post-job-form',
      navMount: '#pj-wizard-nav',
      finishLabel: '✦ Review & Submit',
      continueLabel: 'Continue →',
      steps: [
        {
          id: 'company',
          title: 'Company Details',
          description: 'Tell candidates who\u2019s hiring.',
          selector: '[data-wizard-step="company"]',
          validate() {
            const company = document.getElementById('pj-company')?.value.trim() || '';
            const email   = document.getElementById('pj-email')?.value.trim()   || '';
            if (!company) return { valid: false, message: 'Please enter your company name.' };
            if (!isValidEmail(email)) return { valid: false, message: 'Please enter a valid contact email.' };
            return { valid: true };
          },
        },
        {
          id: 'job-details',
          title: 'Job Details',
          description: 'The basics candidates search and filter by.',
          selector: '[data-wizard-step="job-details"]',
          validate() {
            const title    = document.getElementById('pj-title')?.value.trim() || '';
            const location = document.getElementById('pj-location')?.value     || '';
            const deadline = document.getElementById('pj-deadline')?.value     || '';
            if (!title)    return { valid: false, message: 'Please enter a job title.' };
            if (!location) return { valid: false, message: 'Please select a location.' };
            if (!deadline) return { valid: false, message: 'Please set an application deadline.' };
            return { valid: true };
          },
        },
        {
          id: 'description',
          title: 'Description & Requirements',
          description: 'Describe the role — use the AI helper if you\u2019re stuck.',
          selector: '[data-wizard-step="description"]',
          validate() {
            const description = document.getElementById('pj-description')?.value.trim() || '';
            if (description.length < 100) {
              return { valid: false, message: 'Description must be at least 100 characters.' };
            }
            return { valid: true };
          },
        },
        {
          id: 'perks',
          title: 'Perks & Application',
          description: 'Optional, but listings with perks get more applicants.',
          selector: '[data-wizard-step="perks"]',
          // No required fields here today (matches submitJobPost()), so
          // this step never blocks Continue.
        },
        {
          id: 'review',
          title: 'Review & Publish',
          description: 'Check the live preview, then publish your listing.',
          selector: '[data-wizard-step="review"]',
        },
      ],
      onFinish(w) {
        // Reuse the existing, unmodified submission workflow exactly as
        // it runs today — same validation-on-submit, same free-listing
        // gate, same WhatsApp handoff.
        const submitBtn = document.getElementById('submit-job-btn');
        if (submitBtn) submitBtn.click();
      },
    });

    window.postJobWizard = wizard;
    return wizard;
  }

  // The employer view (and this form) starts hidden; the wizard only
  // needs the DOM to exist, not to be visible, so init on load.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPostJobWizard);
  } else {
    initPostJobWizard();
  }

  // Exposed so resetPostForm() (script.js) can return the wizard to
  // step 1 after "Post Another Job", alongside its existing field
  // clearing — without this codebase's reset logic having to know
  // anything about how the wizard is implemented.
  window.__resetPostJobWizard = function () {
    if (window.postJobWizard) window.postJobWizard.goTo(0, { skipValidation: true });
  };
})();
