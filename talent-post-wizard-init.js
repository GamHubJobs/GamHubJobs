/* ============================================================
   Talent Board — Post My Profile — wizard wiring
   ============================================================
   Turns the existing #tp-page-form long-scroll form into a
   4-step guided flow using the generic FormWizard (wizard.js).

   Every validation rule below mirrors what tbSubmitProfile()
   (talent-board.js) already enforces. Finish simply clicks the
   existing #tp-submit-btn, so the real save, rate-limit gate,
   and WhatsApp admin notification run completely unchanged.
   ============================================================ */
(function () {
  'use strict';

  function isValidEmail(v) {
    return !!v && v.includes('@');
  }

  function initTalentPostWizard() {
    if (window.talentPostWizard) return window.talentPostWizard; // singleton
    if (!document.getElementById('tp-page-form')) return null;

    const wizard = new FormWizard({
      root: '#tp-page-form',
      navMount: '#tpp-wizard-nav',
      finishLabel: '✦ Review & Post',
      continueLabel: 'Continue →',
      steps: [
        {
          id: 'details',
          title: 'Your Details',
          description: 'The basics employers see first.',
          selector: '[data-wizard-step="details"]',
          validate() {
            const name     = document.getElementById('tpp-name')?.value.trim()  || '';
            const title    = document.getElementById('tpp-title')?.value.trim() || '';
            const category = document.getElementById('tpp-category')?.value     || '';
            if (!name)     return { valid: false, message: 'Please enter your full name.' };
            if (!title)    return { valid: false, message: 'Please enter your professional title.' };
            if (!category) return { valid: false, message: 'Please select a profession category.' };
            return { valid: true };
          },
        },
        {
          id: 'profile',
          title: 'Professional Profile',
          description: 'Your summary — use the AI helper if you\u2019re stuck.',
          selector: '[data-wizard-step="profile"]',
          validate() {
            const summary = document.getElementById('tpp-summary')?.value.trim() || '';
            if (summary.length < 80) {
              return { valid: false, message: 'Summary must be at least 80 characters.' };
            }
            return { valid: true };
          },
        },
        {
          id: 'contact',
          title: 'Contact & Links',
          description: 'How employers reach you.',
          selector: '[data-wizard-step="contact"]',
          validate() {
            const email = document.getElementById('tpp-email')?.value.trim() || '';
            if (!isValidEmail(email)) return { valid: false, message: 'Please enter a valid email.' };
            return { valid: true };
          },
        },
        {
          id: 'preferences',
          title: 'Preferences & Publish',
          description: 'Job type, salary expectations, then you\u2019re done.',
          selector: '[data-wizard-step="preferences"]',
        },
      ],
      onFinish(w) {
        // Reuse the existing, unmodified submission workflow exactly as
        // it runs today — same validation-on-submit, same free-listing
        // gate, same WhatsApp admin notification.
        const submitBtn = document.getElementById('tp-submit-btn');
        if (submitBtn) submitBtn.click();
      },
    });

    window.talentPostWizard = wizard;
    return wizard;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTalentPostWizard);
  } else {
    initTalentPostWizard();
  }
})();
