/* ============================================================
   GAMHUB JOBS — REUSABLE TOUR / HINT SYSTEM  v6
   Sequential, one-at-a-time helper texts per page.

   v6: role-based tours (job seeker / employer, chosen on the
   first landing helper text or from My Account), `optional`
   layout-dependent steps (never highlighted while hidden),
   Finish on the final step, Esc to close, and restart/replay via
   GHJTour.restart() (this page) / GHJTour.restartAll().

   Per page: helper texts show strictly in the order defined
   below, one at a time. Next closes the current one and opens
   the next; there is no Next on a page's final helper text.
   Completing (or skipping) a page's helper texts ends tour mode
   for that page and returns the user to the top of the page.
   Progress is stored per helper-text id, so completed ones never
   reappear — including across page navigation, where the tour
   auto-resumes at the first not-yet-completed helper text for
   whatever page the user lands on, waiting for its target to
   exist/be visible/be interactable before showing it.
   ============================================================ */

const GHJTour = (() => {

  /* ── Storage ───────────────────────────────────────────── */
  const STORAGE_KEY = 'ghj_tour_v5';   // completed step ids (kept from v5 so finished steps stay finished)
  const ROLE_KEY    = 'ghj_tour_role';  // 'seeker' | 'employer' | 'all' (absent = not chosen yet)
  const ROLES       = ['seeker', 'employer', 'all'];
  const SETTLE_MS   = 350;              // let a view's own renderer finish before measuring targets

  /* ── Tour definitions ──────────────────────────────────── */
  /*
    Each page's helper texts show strictly in the order they're
    listed below (one page = every entry with a matching `view`).

    Fields the engine reads:
      id        unique, used for persisting completion
      targetId  element id (or one resolved by _ensureTargetIds)
      text      popover body (HTML allowed, e.g. <em>)
      side      'top' | 'bottom' | 'left' | 'right' | 'auto'
      view      page id this belongs to ('*' = every page)
      noOverlay true = skip the dim background for this step
      device    OPTIONAL 'desktop' | 'mobile' — step only exists on
                that layout (breakpoint matches styles.css: <=768px
                is mobile). Steps for the other layout are left out
                of the page's sequence entirely, so counts, dots and
                Back/Next stay correct and nothing waits 15s on a
                hidden target.
      available OPTIONAL function returning false when the step's
                target is not shown on the current layout/state (e.g.
                a sidebar that is display:none on narrow screens). The
                step is then left out of the page's sequence entirely,
                exactly like a `device` mismatch, so it never stalls
                the tour waiting ~15s for a target that cannot appear.
      resolve   OPTIONAL function returning the target element.
                Used instead of a stamped id when the target has no
                stable id (or its id can't be changed here).
      text      may also be a function returning the HTML string, for
                copy that depends on state (e.g. logged in or out).
      optional  OPTIONAL true = the step is only part of the page's
                sequence while its target is visible right now (nav
                links hidden by the collapsed navbar, a sidebar hidden
                on phones, a tab that only exists for some listings).
                Hidden optional targets are skipped instantly — never
                highlighted, never waited on.
      role      OPTIONAL 'seeker' | 'employer' — only shown to that
                audience once the visitor has picked a tour (steps
                without a role are shown to everyone). Choosing
                "Show me everything", or not choosing, shows all.

    Order and the step-count pill ("X of Y") are derived from each
    step's position within its page.
  */
  const TOURS = [

    /* ══════════════════════════════════════════════════════
       LANDING PAGE
       ══════════════════════════════════════════════════════ */

    /* Role picker — first helper text for anyone who hasn't chosen
       yet. Choosing tailors every page's tour (see `role` below);
       Next without choosing simply keeps the full tour. */
    {
      id: 'landing-welcome-role',
      targetId: 'landing-hero-title',
      resolve: () => document.querySelector('#view-landing .hero-title'),
      available: () => !_role,
      text: () => 'Welcome to GamHub Jobs! What brings you here? We\'ll tailor this quick tour to you.' +
        '<div class="ghj-tour-roles" role="group" aria-label="Choose your tour">' +
          '<button type="button" class="ghj-tour-role-btn" onclick="GHJTour.chooseRole(\'seeker\')">🔎 I\'m looking for work</button>' +
          '<button type="button" class="ghj-tour-role-btn" onclick="GHJTour.chooseRole(\'employer\')">🏢 I\'m hiring</button>' +
          '<button type="button" class="ghj-tour-role-link" onclick="GHJTour.chooseRole(\'all\')">Show me everything</button>' +
        '</div>',
      side: 'bottom',
      view: 'landing',
    },

    /* Hamburger — shown whenever the menu button is visible: phones,
       and desktops where the nav links don't fit (#navbar.nav-collapsed). */
    {
      id: 'landing-hamburger',
      targetId: 'hamburger',
      optional: true,
      text: 'Tap <em>Menu</em> for every section — Job Search, Career Guide, Companies, Talent Board, Post a Job, Job matching and Cover Letter — plus <em>Log in</em> and <em>Build My CV</em>',
      side: 'left',
      view: 'landing',
    },

    /* Desktop nav links — only while the full link row is showing. */
    {
      id: 'landing-nav-career-guide',
      targetId: 'nav-career-guide-link',
      resolve: () => document.querySelector('.nav-links a[data-view="career-guide"]'),
      optional: true,
      role: 'seeker',
      text: 'New: the <em>Career Guide</em> — explore career paths, follow a roadmap, check your skills gap, or take the Career Match Quiz',
      side: 'bottom',
      view: 'landing',
    },
    {
      id: 'landing-nav-post-job',
      targetId: 'nav-post-job-link',
      resolve: () => document.querySelector('.nav-links a[data-view="employer"]'),
      optional: true,
      role: 'employer',
      text: 'Hiring? Tap <em>Post a Job</em> in the menu bar to list your vacancy on GamHub Jobs — a free listing is available',
      side: 'bottom',
      view: 'landing',
    },

    /* Log in (signed out) / 👤 Account (signed in) */
    {
      id: 'landing-nav-auth',
      targetId: 'nav-auth-target',
      resolve: () => _authNavTarget().el,
      optional: true,
      text: () => _authNavTarget().signedIn
        ? 'Tap <em>👤 Account</em> to see your account details, change your password, replay this tour, or sign out'
        : 'Tap <em>Log in</em> to sign in or create a free account — you\'ll need one to download your CV and to save your progress across devices',
      side: 'bottom',
      view: 'landing',
    },

    {
      id: 'landing-nav-build-cv',
      targetId: 'nav-build-cv-btn',
      optional: true,
      role: 'seeker',
      text: '<em>Build a CV</em> is always up here, on every page — tap it to start designing your CV',
      side: 'bottom',
      view: 'landing',
    },

    /* Hero call-to-action buttons */
    {
      id: 'landing-hero-build',
      targetId: 'landing-hero-build-btn',
      resolve: () => document.querySelector('#view-landing .hero-ctas .btn-gold'),
      role: 'seeker',
      text: 'Start here — tap <em>Build a CV</em> and your CV can be ready in about 3 minutes',
      side: 'top',
      view: 'landing',
    },
    {
      id: 'landing-hero-browse',
      targetId: 'landing-hero-browse-btn',
      resolve: () => document.querySelector('#view-landing .hero-ctas .btn-outline'),
      role: 'seeker',
      text: 'Looking for work? Tap <em>See every open job</em> to see current openings across The Gambia — open any job to apply or practise the interview',
      side: 'top',
      view: 'landing',
    },

    /* Career Guide feature card */
    {
      id: 'landing-career-card',
      targetId: 'landing-career-card',
      /* The card itself fades in on scroll (motion.js), so target its
         always-opaque action row instead. */
      resolve: () => document.getElementById('landing-career-card'),
      role: 'seeker',
      text: 'Not sure what to do next? The <em>Career Guide</em> card takes you to career paths, roadmaps, a skills-gap check against your CV, and the Career Match Quiz',
      side: 'top',
      view: 'landing',
    },

    /* Employer Job Portal card — Post a Job button */
    {
      id: 'landing-post-job-card',
      targetId: 'landing-post-job-btn',
      resolve: () => document.getElementById('landing-post-job-btn'),
      role: 'employer',
      text: 'Employers — tap <em>Post a job</em> to advertise a vacancy on GamHub Jobs. Free basic listing, reviewed within 24 hours',
      side: 'top',
      view: 'landing',
    },

    /* ══════════════════════════════════════════════════════
       DESIGN WIZARD
       ══════════════════════════════════════════════════════ */
    {
      id: 'wizard-profession',
      targetId: 'profession-grid',
      text: 'Pick your profession first — we <em>tailor every tip and suggestion</em> to your field',
      side: 'top',
      view: 'wizard',
    },

    /* ══════════════════════════════════════════════════════
       CV BUILDER
       ══════════════════════════════════════════════════════ */
    {
      id: 'builder-progress-bar',
      targetId: 'builder-progress',
      text: 'Use these tabs to <em>jump between sections</em> — your work is auto-saved as you go',
      side: 'bottom',
      view: 'builder',
    },
    {
      id: 'builder-summary-helper',
      targetId: 'b-summary',
      text: 'Stuck on your summary? Answer a few questions below and we write it for you',
      side: 'bottom',
      view: 'builder',
    },

    /* ══════════════════════════════════════════════════════
       CV PREVIEW
       ══════════════════════════════════════════════════════ */
    {
      id: 'preview-download',
      targetId: 'preview-download-btn',
      text: () => (typeof currentUser !== 'undefined' && currentUser)
        ? 'Tap here to download your CV as a PDF — <em>free</em> once you share GamHub Jobs with 5 contacts on WhatsApp'
        : 'Tap here to download your CV as a PDF. You\'ll be asked to <em>log in or create a free account</em> first, then share GamHub Jobs with 5 contacts on WhatsApp to unlock it free',
      side: 'bottom',
      view: 'preview',
    },
    {
      id: 'preview-customise',
      targetId: 'cust-gear-btn-target',
      text: 'Tap <em>Customise</em> to share your CV to social media, switch themes, or grab your Cover Letter + Bundle download',
      side: 'bottom',
      view: 'preview',
    },

    /* ══════════════════════════════════════════════════════
       JOB SEARCH
       ══════════════════════════════════════════════════════ */
    {
      id: 'jobsearch-filters',
      targetId: 'js-keyword',
      text: 'Search by <em>title, keyword, or category</em> — results update in real time',
      side: 'bottom',
      view: 'job-search',
    },
    {
      id: 'jobsearch-open-job',
      targetId: 'ghj-first-job-card',
      resolve: () => document.querySelector('#js-job-grid .js-card'),
      role: 'seeker',
      text: 'Tap any job card to open the <em>full details</em> — description, requirements, how to apply, and <em>Practice interview</em> for that exact role',
      side: 'top',
      view: 'job-search',
    },
    {
      id: 'jobsearch-apply-btn',
      targetId: 'ghj-first-apply-btn',
      role: 'seeker',
      text: 'Tap <em>Apply now</em> to apply the way this employer asks: here on GamHub Jobs, by email, or on their website',
      side: 'top',
      view: 'job-search',
    },
    {
      id: 'jobsearch-post-job',
      targetId: 'js-post-job-btn',
      resolve: () => document.querySelector('#view-job-search .js-topbar-right .btn-gold'),
      optional: true,
      role: 'employer',
      text: 'Hiring? Tap <em>Post a Job</em> to open the Employer Portal and list your vacancy',
      side: 'bottom',
      view: 'job-search',
    },

    /* ══════════════════════════════════════════════════════
       JOB DETAILS (full page — /job/<id>)
       ══════════════════════════════════════════════════════ */
    {
      id: 'jobdetails-tabs',
      targetId: 'jd-tabs',
      optional: true,
      text: 'Switch between <em>Overview</em>, <em>Description</em>, <em>Requirements</em> and the other sections of this listing here',
      side: 'bottom',
      view: 'job-details',
    },
    {
      id: 'jobdetails-apply',
      targetId: 'jd-page-apply-target',
      optional: true, // the button is disabled once applications close
      resolve: () => document.querySelector('#jd-page-actions .jd-apply-btn-primary'),
      text: 'Ready? Apply the way this employer asks: <em>on GamHub Jobs</em> with your uploaded CV, by email, or on their website',
      side: 'top',
      view: 'job-details',
    },
    {
      id: 'jobdetails-practice',
      targetId: 'jd-page-practice-btn',
      optional: true,
      text: 'Tap <em>Practice interview</em> for a mock interview built from <em>this job\'s</em> requirements and responsibilities, with feedback on every answer',
      side: 'top',
      view: 'job-details',
    },

    /* ══════════════════════════════════════════════════════
       INTERVIEW PRACTICE (opened from a job's Practice Interview)
       Targets only exist on the setup screen, so all are optional:
       an in-progress question screen simply shows no tour.
       ══════════════════════════════════════════════════════ */
    {
      id: 'interview-start',
      targetId: 'ip-start-btn',
      optional: true,
      text: 'Choose <em>Quick</em> or <em>Full</em>, with or without a timer, then start. Every question comes from this job listing',
      side: 'top',
      view: 'interview-prep',
    },
    {
      id: 'interview-assess',
      targetId: 'ip-assess-panel',
      resolve: () => { const l = document.querySelector('#ip-root .ip-req-list'); return l ? l.closest('.ip-panel') : null; },
      optional: true,
      text: 'These are the job\'s requirements. Each one is <em>ticked</em> once your practice answers demonstrate it',
      side: 'top',
      view: 'interview-prep',
    },
    {
      id: 'interview-technique',
      targetId: 'ip-technique',
      resolve: () => document.querySelector('#ip-root .ip-tech'),
      optional: true,
      text: 'Open <em>Interview technique</em> for tips like the STAR method, introducing yourself and questions to ask the employer',
      side: 'top',
      view: 'interview-prep',
    },

    /* Shown once a practice session is open (session screen) */
    {
      id: 'interview-methods',
      targetId: 'iam-tabs',
      resolve: () => document.querySelector('#iam-wrap .iam-tabs'),
      optional: true,
      text: 'You don\'t have to type everything: <em>build your answer step by step</em>, start from a <em>suggested answer</em> and personalise it, or practise with <em>multiple choice</em>. Switch any time — your answer is kept',
      side: 'bottom',
      view: 'interview-prep',
    },

    /* ══════════════════════════════════════════════════════
       SMART AI JOB SEARCH
       ══════════════════════════════════════════════════════ */
    {
      id: 'smartsearch-filters',
      targetId: 'ss-filters',
      text: 'Fill in your <em>job title, skills, and preferences</em> — every open job gets a score, with the reasons',
      side: 'right',
      view: 'smart-search',
    },
    {
      id: 'smartsearch-skills',
      targetId: 'ss-skills',
      text: 'Add your skills separated by commas — <em>better skills = better matches</em>',
      side: 'top',
      view: 'smart-search',
    },
    {
      id: 'smartsearch-bookmarks',
      targetId: 'ss-bookmark-count',
      text: 'Tap <em>Saved</em> to view jobs you\'ve bookmarked — sign in to keep them on every device',
      side: 'bottom',
      view: 'smart-search',
    },

    /* ══════════════════════════════════════════════════════
       COVER LETTER
       ══════════════════════════════════════════════════════ */
    {
      id: 'coverletter-import',
      targetId: 'cl-import-bar',
      text: 'Built a CV already? Hit <em>Import CV ↓</em> to auto-fill your name, title, and contact details',
      side: 'bottom',
      view: 'coverletter',
    },
    {
      id: 'coverletter-aiwrite',
      targetId: 'ai-write-all-btn',
      text: 'Tap <em>Write the whole letter for me</em> to fill in all 5 paragraphs, then edit them in your own words',
      side: 'top',
      view: 'coverletter',
    },
    {
      id: 'coverletter-download',
      targetId: 'cl-download-btn',
      resolve: () => document.querySelector('#view-coverletter .cl-topbar button[onclick^="downloadCoverLetter"]'),
      optional: true,
      text: 'When it\'s ready, tap <em>Download</em> to save your cover letter as a PDF (the same free account + WhatsApp unlock as your CV)',
      side: 'bottom',
      view: 'coverletter',
    },

    /* ══════════════════════════════════════════════════════
       EMPLOYER PORTAL
       ══════════════════════════════════════════════════════ */
    {
      id: 'employer-update-job',
      targetId: 'ep-update-job-btn',
      text: 'Already posted a job? Tap <em>Update a Job</em> to request changes — send your request <em>here on the website</em>, or by WhatsApp or email. Our team makes the change; the live listing isn\'t edited directly',
      side: 'bottom',
      view: 'employer',
    },
    {
      id: 'employer-livepreview',
      targetId: 'post-job-sidebar',
      /* display:none on narrow screens (styles.css) */
      optional: true,
      text: 'Watch the <em>Live Preview</em> update as you type — see exactly how your listing will look to job seekers',
      side: 'left',
      view: 'employer',
    },
    {
      id: 'employer-ai-description',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'employer-ai-desc-btn',
      resolve: () => document.querySelector('#view-employer #pj-description-guide'),
      text: 'No time to write? Answer a few questions and we write the <em>job description</em> for you',
      side: 'top',
      view: 'employer',
    },
    {
      id: 'employer-ai-requirements',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'employer-ai-req-btn',
      resolve: () => document.querySelector('#view-employer #pj-requirements-guide'),
      text: 'Same here — answer a few questions and we\'ll generate the <em>requirements</em> for the role. Clear requirements also power the job\'s <em>Practice Interview</em> for candidates',
      side: 'top',
      view: 'employer',
    },
    {
      id: 'employer-plan-cards',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'job-plan-cards',
      text: 'Choose your listing: <em>Free</em> (1 job post, 7 days), <em>Standard</em> (GMD 2,500 — 5 job posts) or <em>Premium</em> (GMD 5,000 — 10 job posts). A <em>company logo</em> and documents come with Premium',
      side: 'top',
      view: 'employer',
    },
    {
      id: 'employer-plan',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'submit-job-direct-btn',
      text: 'Tap <em>Submit directly on GamHub Jobs</em> to send your listing, logo and files and get a reference number — a free listing needs <em>no payment</em>; with a paid plan you <em>pay first</em>, then it is submitted. We review it within 24 hours. WhatsApp and Email are still there below',
      side: 'top',
      view: 'employer',
    },
    {
      id: 'employer-submit-email',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'submit-job-gmail-btn',
      text: 'Prefer email? Tap <em>Submit via Email</em> to open a prepared email in your device\'s default email app — review it, then press <em>Send</em> to complete your submission',
      side: 'top',
      view: 'employer',
    },

    /* ══════════════════════════════════════════════════════
       UPDATE REQUEST PAGES (job / company / talent)
       ══════════════════════════════════════════════════════ */
    {
      id: 'updatejob-fields',
      targetId: 'upd-job-chip-grid',
      text: 'Pick only the <em>fields you want to change</em> — nothing is pre-filled, and only what you choose is sent to our team',
      side: 'bottom',
      view: 'update-job',
    },
    {
      id: 'updatejob-submit',
      targetId: 'upd-job-submit-options',
      text: 'Send your request <em>directly on GamHub Jobs</em> and get a reference number, or use WhatsApp or email. With email, review the prepared message and press <em>Send</em> — your request isn\'t sent until you do',
      side: 'top',
      view: 'update-job',
    },
    {
      id: 'updatecompany-fields',
      targetId: 'upd-co-chip-grid',
      text: 'Tick only the <em>company details you want changed</em> — your request goes to our team; your listing isn\'t edited directly',
      side: 'bottom',
      view: 'update-company',
    },
    {
      id: 'updatetalent-fields',
      targetId: 'upd-tal-chip-grid',
      text: 'Tick only the <em>profile details you want changed</em> — your request goes to our team; your profile isn\'t edited directly',
      side: 'bottom',
      view: 'update-talent',
    },

    /* ══════════════════════════════════════════════════════
       COMPANIES DIRECTORY
       ══════════════════════════════════════════════════════ */
    {
      id: 'companies-search',
      targetId: 'co-keyword',
      text: 'Search by <em>company name, industry, or location</em> — results update in real time',
      side: 'bottom',
      view: 'companies',
    },
    {
      id: 'companies-view-profile',
      /* Stamped onto the first "View Company →" button by _ensureTargetIds() */
      targetId: 'co-first-view-btn',
      text: 'Tap <em>View company</em> on any card to see their profile, open positions, and contact info',
      side: 'top',
      view: 'companies',
    },
    {
      id: 'companies-list-yours',
      targetId: 'co-list-company-btn',
      role: 'employer',
      text: 'Running a business? Tap <em>List your company</em> to get a free mini careers page on GamHub Jobs',
      side: 'left',
      view: 'companies',
    },
    {
      id: 'companies-update-yours',
      targetId: 'co-update-company-btn',
      role: 'employer',
      text: 'Already listed? Tap <em>Update Your Company</em> to request changes — send your request here on the website, or by WhatsApp or email',
      side: 'left',
      view: 'companies',
    },

    /* ══════════════════════════════════════════════════════
       COMPANY PROFILE (full-page view, tabbed)
       ══════════════════════════════════════════════════════ */
    {
      id: 'companyprofile-actions',
      targetId: 'cop-actions',
      text: 'Visit their <em>website</em>, or <em>share</em>/<em>copy the link</em> to this company\'s profile',
      side: 'bottom',
      view: 'company-profile',
    },
    {
      /* Open positions live in the "Jobs" tab panel, which is hidden
         until selected — so point at the tab itself, never the grid. */
      id: 'companyprofile-jobs-tab',
      targetId: 'cop-jobs-tab',
      resolve: () => document.querySelector('#cop-tabs [data-ghj-tab="jobs"]'),
      optional: true,
      text: 'Open the <em>Jobs</em> tab to browse this company\'s open positions and apply directly',
      side: 'bottom',
      view: 'company-profile',
    },

    /* ══════════════════════════════════════════════════════
       ADD COMPANY (full-page form)
       ══════════════════════════════════════════════════════ */
    {
      id: 'addcompany-name',
      targetId: 'ac-name',
      text: 'Start with your <em>company name and industry</em> — job seekers browse the directory by both',
      side: 'bottom',
      view: 'add-company',
    },
    {
      id: 'addcompany-desc-helper',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'ac-desc-qa-btn',
      text: 'Stuck on your description? Answer a few questions and we write it for you',
      side: 'top',
      view: 'add-company',
    },
    {
      id: 'addcompany-plans',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'company-plan-cards',
      text: 'Pick a listing: <em>Free</em> (basic profile, 1 month), <em>Standard</em> (GMD 2,500 — 6 months, 5 job posts) or <em>Premium</em> (GMD 5,000 — 12 months, 10 job posts)',
      side: 'top',
      view: 'add-company',
    },
    {
      id: 'addcompany-submit',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'submit-company-direct-btn',
      text: 'Free listing, no payment and no sharing required — it\'s reviewed within 24 hours',
      side: 'top',
      view: 'add-company',
    },

    /* ══════════════════════════════════════════════════════
       CAREER GUIDE (tabbed — tab buttons always exist; tab
       contents depend on which tab is open, so only tabs are
       targeted)
       ══════════════════════════════════════════════════════ */
    {
      id: 'careerguide-tabs',
      targetId: 'ch-tabs',
      resolve: () => document.querySelector('#ch-root .ip-tabs'),
      text: 'The Career Guide has six sections: <em>Explore</em> careers, <em>Roadmaps</em>, <em>Skills Gap</em>, <em>Grow</em>, <em>Gambia &amp; Africa</em> and the <em>Match Quiz</em>',
      side: 'bottom',
      view: 'career-guide',
    },
    {
      id: 'careerguide-roadmap',
      targetId: 'ch-tab-roadmap',
      optional: true,
      text: '<em>Roadmaps</em> break a career into six stages — tick off projects and readiness checks as you go; your progress is saved',
      side: 'bottom',
      view: 'career-guide',
    },
    {
      id: 'careerguide-gap',
      targetId: 'ch-tab-gap',
      optional: true,
      text: '<em>Skills Gap</em> compares the CV you built here with what a career needs, so you can see what to learn next',
      side: 'bottom',
      view: 'career-guide',
    },
    {
      id: 'careerguide-quiz',
      targetId: 'ch-tab-quiz',
      optional: true,
      text: 'Not sure which career fits you? Take the 20-question <em>Career Match Quiz</em>',
      side: 'bottom',
      view: 'career-guide',
    },

    /* ══════════════════════════════════════════════════════
       TALENT BOARD
       ══════════════════════════════════════════════════════ */
    {
      id: 'talentboard-post-btn',
      targetId: 'tb-post-btn',
      role: 'seeker',
      text: 'Job seekers — tap <em>Post my profile</em> to get discovered by Gambian employers for free',
      side: 'bottom',
      view: 'talent-board',
    },
    {
      id: 'talentboard-update-profile',
      targetId: 'tb-update-profile-btn',
      role: 'seeker',
      text: 'Already posted? Tap <em>Update My Profile</em> to request changes — send your request here on the website, or by WhatsApp or email',
      side: 'bottom',
      view: 'talent-board',
    },
    {
      id: 'talentboard-search',
      targetId: 'tb-keyword',
      role: 'employer',
      text: 'Employers — search by <em>name, profession, or skill</em> to find the right candidate',
      side: 'bottom',
      view: 'talent-board',
    },
    {
      id: 'talentboard-contact-btn',
      /* Stamped onto the first Contact button by _ensureTargetIds() */
      targetId: 'tb-first-contact-btn',
      role: 'employer',
      text: 'Tap <em>Contact</em> on any profile to write to the candidate, or tap the card to see their full profile',
      side: 'top',
      view: 'talent-board',
    },

    /* ══════════════════════════════════════════════════════
       TALENT POST (profile creation & publishing)
       ══════════════════════════════════════════════════════ */
    {
      id: 'talentpost-name',
      targetId: 'tpp-name',
      text: 'Start with your <em>full name and professional title</em> — this is what employers see first',
      side: 'bottom',
      view: 'talent-post',
    },
    {
      id: 'talentpost-summary-helper',
      targetId: 'tpp-summary-helper-btn',
      resolve: () => document.querySelector('#view-talent-post #tpp-summary-helper-btn'),
      optional: true,
      text: 'Stuck on your summary? Tap here to answer a few questions and <em>generate it</em>',
      side: 'top',
      view: 'talent-post',
    },
    {
      id: 'talentpost-plans',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'tb-plan-cards',
      text: 'Choose how long your profile shows: <em>Free</em> (7 days), <em>Standard</em> (GMD 500 — 30 days) or <em>Premium</em> (GMD 900 — 60 days, with your photo, CV, certificates and work samples)',
      side: 'top',
      view: 'talent-post',
    },
    {
      id: 'talentpost-submit',
      optional: true, // on a later step of the form: shown when that step opens
      targetId: 'submit-talent-direct-btn',
      text: 'Posting a free profile is <em>free</em> — share GamHub Jobs with 5 contacts on WhatsApp to unlock it instantly',
      side: 'top',
      view: 'talent-post',
    },

    /* ══════════════════════════════════════════════════════
       TALENT PROFILE (full-page view)
       ══════════════════════════════════════════════════════ */
    {
      id: 'talentprofile-contact',
      targetId: 'tp-profile-contact-btn',
      resolve: () => document.querySelector('#tp-profile-actions .jd-apply-btn-primary'),
      optional: true,
      role: 'employer',
      text: 'Interested? Tap <em>Contact</em> to write to this candidate',
      side: 'top',
      view: 'talent-profile',
    },
    {
      id: 'talentprofile-back',
      targetId: 'tp-profile-back-btn',
      text: 'Tap <em>← Back</em> to return to the Talent Board and browse more candidates',
      side: 'right',
      view: 'talent-profile',
    },

    /* ══════════════════════════════════════════════════════
       MY ACCOUNT (signed-in users only — opened via 👤 Account)
       ══════════════════════════════════════════════════════ */
    {
      id: 'account-profile',
      targetId: 'ghj-acct-email',
      text: 'Your <em>account details</em>. While you\'re signed in, your Interview Practice and Career Guide progress is saved to this account, so it follows you across devices',
      side: 'bottom',
      view: 'account',
    },
    {
      id: 'account-password',
      targetId: 'ghj-acct-pw',
      text: 'Want a new password? Enter it here, confirm it, then tap <em>Update Password</em>',
      side: 'bottom',
      view: 'account',
    },
    {
      id: 'account-tour',
      targetId: 'ghj-acct-tour-card',
      text: 'Want the guided tour again? Choose <em>job seeker</em> or <em>employer</em> here, or restart all tours',
      side: 'top',
      view: 'account',
    },
    {
      id: 'account-signout',
      targetId: 'account-signout-btn',
      resolve: () => document.querySelector('#view-account button[onclick="authSignOut()"]'),
      text: 'Tap <em>Sign Out</em> to log out of GamHub Jobs on this device',
      side: 'top',
      view: 'account',
    },
    {
      id: 'account-delete',
      targetId: 'account-delete-btn',
      resolve: () => document.querySelector('#view-account .ghj-btn-danger'),
      text: '<em>Request Account Deletion</em> prepares an email that asks our team to remove your account and its data',
      side: 'top',
      view: 'account',
    },

  ];

  /* ── State ─────────────────────────────────────────────── */
  let _role            = null;   // chosen audience, see ROLE_KEY
  let _settleTimer     = null;
  let _dismissed       = {};
  let _currentView     = null;   // view id the tour is currently tracking
  let _activeStep      = null;   // the step object currently rendered on screen
  let _active          = null;   // { step, pop, ring } for the visible popover, else null
  let _pendingStepId   = null;   // id of the step we're waiting to become ready (not yet rendered)
  let _waitToken       = 0;      // bumped to invalidate in-flight waits from a stale view/step
  let _pollTimer       = null;
  let _transitionTimer = null;
  let _scrollLocked    = false; // true only while a popover is actually visible

  /* ── Persistence ───────────────────────────────────────── */
  function _loadState() {
    try { _dismissed = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { _dismissed = {}; }
    try { const r = localStorage.getItem(ROLE_KEY); _role = ROLES.includes(r) ? r : null; }
    catch { _role = null; }
  }
  function _saveRole() {
    try { _role ? localStorage.setItem(ROLE_KEY, _role) : localStorage.removeItem(ROLE_KEY); }
    catch {}
  }
  function _saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(_dismissed)); }
    catch {}
  }
  function _isDismissed(id)  { return !!_dismissed[id]; }
  function _dismiss(id)      { _dismissed[id] = true; _saveState(); }
  function _undismiss(id)    { delete _dismissed[id]; _saveState(); }

  /* Load persisted state immediately (module-eval time), not only
     from the DOMContentLoaded listener at the bottom of this file.
     This file is a deferred <script>, so this still runs before
     DOMContentLoaded fires — but critically, it now also runs
     before script.js's own DOMContentLoaded listener, which restores
     the last-saved view on refresh and calls GHJTour.triggerView()
     as part of that. Without this, triggerView() could run against
     the default empty _dismissed state and re-show helper text the
     user already dismissed, skipped, or completed. */
  _loadState();

  /* ── Steps for a page, in the order they're defined above ── */
  function _isMobileLayout() {
    return window.matchMedia('(max-width: 768px)').matches;
  }
  function _appliesToDevice(step) {
    if (!step.device) return true;
    return step.device === 'mobile' ? _isMobileLayout() : !_isMobileLayout();
  }
  function _isAvailable(step) {
    if (typeof step.available !== 'function') return true;
    try { return !!step.available(); } catch { return true; }
  }
  function _appliesToRole(step) {
    if (!step.role || !_role || _role === 'all') return true;
    return step.role === _role;
  }
  /* Optional steps only count while their target is actually on
     screen — so counts/dots match what can really be shown. */
  function _optionalReady(step) {
    if (!step.optional) return true;
    _ensureTargetIds();
    return _isReady(_getTarget(step));
  }
  function _stepsForView(viewId) {
    return TOURS.filter(s => (s.view === viewId || s.view === '*') &&
      _appliesToDevice(s) && _appliesToRole(s) && _isAvailable(s) && _optionalReady(s));
  }

  /* Desktop nav: whichever of Log in / 👤 Account is showing now.
     (script.js updateAuthUI() toggles their display on auth state.) */
  function _authNavTarget() {
    const acct  = document.getElementById('nav-account-btn');
    const login = document.getElementById('nav-login-btn');
    if (acct && _isReady(acct))   return { el: acct,  signedIn: true  };
    if (login && _isReady(login)) return { el: login, signedIn: false };
    return { el: null, signedIn: false };
  }

  /* Resolve a step's target: custom resolver first, else its id. */
  function _getTarget(step) {
    if (typeof step.resolve === 'function') {
      try { return step.resolve() || null; } catch { return null; }
    }
    return document.getElementById(step.targetId);
  }
  function _firstPendingStep(viewId) {
    return _stepsForView(viewId).find(s => !_isDismissed(s.id)) || null;
  }
  /* First not-yet-completed step defined after `step` on its page
     (used when an optional step turns out to be hidden). */
  function _nextPendingAfter(step) {
    const all = TOURS.filter(s => s.view === step.view);
    const from = all.findIndex(s => s.id === step.id);
    const later = new Set(all.slice(from + 1).map(s => s.id));
    return _stepsForView(_currentView).find(s => later.has(s.id) && !_isDismissed(s.id)) || null;
  }

  /* ── DOM helpers ───────────────────────────────────────── */
  function _getOverlay() { return document.getElementById('tour-overlay'); }

  function _ensureTargetIds() {
    const map = {
      /* Navbar */
      'nav-build-cv-btn':      () => document.querySelector('#nav-build-cv-btn'),

      /* Preview topbar */
      'preview-download-btn':  () => document.querySelector('.preview-topbar-group .btn-gold'),
      'cust-gear-btn-target':  () => document.querySelector('.cust-gear-btn'),

      /* Cover letter */
      'cl-import-bar':         () => document.querySelector('.import-cv-bar'),

      /* Job search — first Apply button rendered dynamically */
      'ghj-first-apply-btn':   () => document.querySelector('#js-job-grid .js-btn-apply'),

      /* Talent board — first Contact button rendered dynamically */
      'tb-first-contact-btn':  () => document.querySelector('#tb-profile-grid .tb-btn-contact'),

      /* Companies directory — first "View Company →" button rendered dynamically */
      'co-first-view-btn':     () => document.querySelector('#co-grid .co-card-btn'),

      /* Smart search bookmark counter */
      'ss-bookmark-count':     () => document.getElementById('ss-bookmark-count'),

      /* Talent profile back button */
      'tp-profile-back-btn':   () => document.getElementById('tp-profile-back-btn'),
    };

    Object.entries(map).forEach(([id, finder]) => {
      if (!document.getElementById(id)) {
        const el = finder();
        if (el && !el.id) el.id = id;
      }
    });
  }

  /* ── Position helpers ──────────────────────────────────── */
  function _bestSide(tr, pw, ph) {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (tr.top > ph + 60)         return 'top';
    if (vh - tr.bottom > ph + 60) return 'bottom';
    if (tr.left > pw + 60)        return 'left';
    return 'right';
  }

  function _positionPopover(el, targetEl, side) {
    const tr  = targetEl.getBoundingClientRect();
    const pw  = el.offsetWidth  || 230;
    const ph  = el.offsetHeight || 100;
    const GAP = 16;
    const M   = 14;
    const vw  = window.innerWidth;
    const vh  = window.innerHeight;

    /* Place the popover on side `s`, clamped inside the viewport. */
    const place = (s) => {
      let top, left, arrowDir;
      switch (s) {
        case 'top':
          top      = tr.top  - ph - GAP;
          left     = tr.left + tr.width  / 2 - pw / 2;
          arrowDir = 'bottom'; break;
        case 'bottom':
          top      = tr.bottom + GAP;
          left     = tr.left + tr.width  / 2 - pw / 2;
          arrowDir = 'top';    break;
        case 'left':
          top      = tr.top  + tr.height / 2 - ph / 2;
          left     = tr.left - pw - GAP;
          arrowDir = 'right';  break;
        default: /* right */
          top      = tr.top  + tr.height / 2 - ph / 2;
          left     = tr.right + GAP;
          arrowDir = 'left';
      }
      top  = Math.max(M, Math.min(top,  vh - ph - M));
      left = Math.max(M, Math.min(left, vw - pw - M));
      return { top, left, arrowDir };
    };

    /* Area of the target the popover would cover once clamped. */
    const overlap = (p) => {
      const ix = Math.max(0, Math.min(p.left + pw, tr.right)  - Math.max(p.left, tr.left));
      const iy = Math.max(0, Math.min(p.top  + ph, tr.bottom) - Math.max(p.top,  tr.top));
      return ix * iy;
    };

    /* Use the step's preferred side unless clamping would push the popover
       on top of the very element it describes (typical on narrow phones,
       where a full-width button leaves no room at its left/right). In that
       case take whichever side covers the least of the target, preferring
       the original order. */
    const preferred = (side === 'auto') ? _bestSide(tr, pw, ph) : side;
    let best = place(preferred);
    if (overlap(best) > 0) {
      let bestOverlap = overlap(best);
      for (const s of ['bottom', 'top', 'right', 'left']) {
        if (s === preferred) continue;
        const cand = place(s);
        const o = overlap(cand);
        if (o < bestOverlap) { best = cand; bestOverlap = o; if (o === 0) break; }
      }
    }

    el.style.top  = best.top  + 'px';
    el.style.left = best.left + 'px';
    el.setAttribute('data-arrow', best.arrowDir);
  }

  function _positionRing(ringEl, targetEl) {
    const tr  = targetEl.getBoundingClientRect();
    const PAD = 5;
    ringEl.style.top    = (tr.top    - PAD) + 'px';
    ringEl.style.left   = (tr.left   - PAD) + 'px';
    ringEl.style.width  = (tr.width  + PAD * 2) + 'px';
    ringEl.style.height = (tr.height + PAD * 2) + 'px';
  }

  /* ── Is a target actually usable right now? ──────────────
     "exists, is visible, and is interactable" per spec — not
     display:none/visibility:hidden, not zero-sized, not disabled,
     and not sitting inside a hidden ancestor (offsetParent check;
     fixed/sticky elements are exempt since offsetParent is null
     for those even when visible). */
  function _isReady(el) {
    if (!el) return false;
    if (el.disabled) return false;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    if (el.offsetParent === null && cs.position !== 'fixed' && cs.position !== 'sticky') return false;
    return true;
  }

  /* ── Cancel any in-flight wait/transition (view switch, or a
     Next/Prev/Skip fired before a previous one settled) ───── */
  function _cancelPending() {
    _waitToken++;
    _pendingStepId = null;
    if (_pollTimer)       { clearInterval(_pollTimer);   _pollTimer = null; }
    if (_transitionTimer) { clearTimeout(_transitionTimer); _transitionTimer = null; }
  }

  /* ── Wait for a step's target to exist + be ready, then hand
     it to the caller. Polls (with a DOM-mutation-friendly interval)
     rather than relying on a fixed timer, so dynamically-rendered
     targets (e.g. the first job/talent card after a fetch) are
     picked up as soon as they appear — and gives up gracefully,
     skipping to the next step, if a target never shows up. ───── */
  function _waitForStep(step, cb) {
    const token = _waitToken;
    _ensureTargetIds();
    const el = _getTarget(step);
    if (el && _isReady(el)) { cb(el); return; }

    /* Optional + not visible: skip straight to whatever's next.
       Not marked done — it may appear on another layout/visit. */
    if (step.optional) {
      const nxt = _nextPendingAfter(step);
      if (nxt) _showStepWhenReady(nxt);
      return;
    }

    _pendingStepId = step.id;
    let tries = 0;
    const MAX_TRIES = 50; /* ~15s @ 300ms before giving up on this step */
    _pollTimer = setInterval(() => {
      if (token !== _waitToken) { clearInterval(_pollTimer); _pollTimer = null; return; }
      tries++;
      _ensureTargetIds();
      const found = _getTarget(step);
      if (found && _isReady(found)) {
        clearInterval(_pollTimer); _pollTimer = null;
        cb(found);
      } else if (tries >= MAX_TRIES) {
        clearInterval(_pollTimer); _pollTimer = null;
        /* Target never became available on this page visit — don't
           block the tour forever on it. Mark it done and try the
           next pending step instead. */
        _dismiss(step.id);
        const nextPending = _firstPendingStep(_currentView);
        if (nextPending) _showStepWhenReady(nextPending);
      }
    }, 300);
  }

  /* ── Scroll the target into view (if needed), then render ── */
  function _showStepWhenReady(step) {
    const token = _waitToken;
    _waitForStep(step, (targetEl) => {
      if (token !== _waitToken) return; /* superseded */
      _pendingStepId = null;

      /* Always let any in-flight scrolling finish first — the page
         itself may be smooth-scrolling (tabs, route restore) — then
         bring the target fully into view if needed, and only render
         once scrolling has stopped. Locking scroll mid-animation would
         freeze the page with the target still off-screen. Content that
         animates/lazy-renders while scrolling can also move the target
         after a scroll ends, so re-check and correct a few times. */
      let attempts = 0;
      const settleThenRender = () => _afterScrollSettles(token, () => {
        const t = _getTarget(step) || targetEl;
        const r = t.getBoundingClientRect();
        const fullyVisible = r.top >= 0 && r.left >= 0 &&
          r.bottom <= window.innerHeight && r.right <= window.innerWidth;
        if (!fullyVisible && attempts < 4) {
          if (attempts === 0) t.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
          else _scrollToCenterNow(t);
          attempts++;
          settleThenRender();
          return;
        }
        _renderStep(step);
      });
      settleThenRender();
    });
  }

  /* Jump (no animation, even with CSS scroll-behavior:smooth) so the
     target sits mid-viewport. Computed from its rect, which also
     works for targets inside sticky bars, where scrollIntoView can
     be a no-op. */
  function _scrollToCenterNow(t) {
    const r = t.getBoundingClientRect();
    const top = Math.max(0, window.scrollY + r.top - (window.innerHeight - r.height) / 2);
    try { window.scrollTo({ top, behavior: 'instant' }); }
    catch { window.scrollTo(0, top); }
  }

  /* Wait until window scrolling has stopped (two quiet frames, after
     a short minimum), capped so a stuck scroll can't block the tour. */
  function _afterScrollSettles(token, cb) {
    const start = performance.now();
    let lastY = window.scrollY, lastX = window.scrollX, still = 0;
    const tick = () => {
      if (token !== _waitToken) return;
      const y = window.scrollY, x = window.scrollX;
      still = (y === lastY && x === lastX) ? still + 1 : 0;
      lastY = y; lastX = x;
      const t = performance.now() - start;
      if ((t > 180 && still >= 3) || t > 1600) { cb(); return; }
      _transitionTimer = setTimeout(() => requestAnimationFrame(tick), 16);
    };
    _transitionTimer = setTimeout(() => requestAnimationFrame(tick), 60);
  }

  /* Keep ring + popover glued to the target for a moment after
     showing, so entrance animations / late layout shifts (cards
     sliding in, fonts loading) don't leave the ring misplaced. */
  let _followRaf = null;
  function _followTarget(step, ms) {
    if (_followRaf) cancelAnimationFrame(_followRaf);
    const until = performance.now() + ms;
    let fixes = 0;
    const loop = () => {
      _followRaf = null;
      if (!_active || _active.step !== step) return;
      const t = _getTarget(step);
      if (t) {
        /* Locking scroll can reflow the page (scrollbar/viewport
           change) and push the target off-screen — pull it back. */
        const r = t.getBoundingClientRect();
        if ((r.bottom > window.innerHeight || r.top < 0) && fixes < 3) {
          fixes++;
          _scrollToCenterNow(t);
        }
        _positionPopover(_active.pop, t, step.side || 'auto');
        _positionRing(_active.ring, t);
      }
      if (performance.now() < until) _followRaf = requestAnimationFrame(loop);
    };
    _followRaf = requestAnimationFrame(loop);
  }

  /* ── Scroll lock — wheel / touch / keyboard, desktop + mobile ──
     Only engaged while a helper text is actually on screen (see
     call sites in _renderStep / _teardownActive), so it never
     fights the tour's own auto-scroll-into-view step. Typing in a
     form field and operating the tour popover's own buttons are
     both deliberately exempted from the keydown guard. */
  const _SCROLL_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar',
  ]);

  function _isExemptFromScrollLock(el) {
    if (!el) return false;
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.isContentEditable) return true;
    if (el.closest && el.closest('.ghj-tour-popover')) return true;
    return false;
  }

  function _blockWheelOrTouch(e) {
    if (_isExemptFromScrollLock(e.target)) return;
    e.preventDefault();
  }

  function _blockScrollKeydown(e) {
    if (_isExemptFromScrollLock(document.activeElement)) return;
    if (_SCROLL_KEYS.has(e.key)) e.preventDefault();
  }

  function _lockScroll() {
    if (_scrollLocked) return;
    _scrollLocked = true;

    /* Compensate for the scrollbar disappearing so desktop layouts
       don't shift width while locked. */
    const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarW > 0) document.body.style.paddingRight = scrollbarW + 'px';

    document.documentElement.classList.add('ghj-tour-scroll-lock');
    document.body.classList.add('ghj-tour-scroll-lock');
    window.addEventListener('wheel', _blockWheelOrTouch, { passive: false });
    window.addEventListener('touchmove', _blockWheelOrTouch, { passive: false });
    window.addEventListener('keydown', _blockScrollKeydown, { passive: false });
    window.addEventListener('keydown', _escToClose);
  }
  function _escToClose(e) {
    if (e.key === 'Escape' && _active) { e.preventDefault(); close(); }
  }

  function _unlockScroll() {
    if (!_scrollLocked) return;
    _scrollLocked = false;

    document.documentElement.classList.remove('ghj-tour-scroll-lock');
    document.body.classList.remove('ghj-tour-scroll-lock');
    document.body.style.paddingRight = '';
    window.removeEventListener('wheel', _blockWheelOrTouch);
    window.removeEventListener('touchmove', _blockWheelOrTouch);
    window.removeEventListener('keydown', _blockScrollKeydown);
    window.removeEventListener('keydown', _escToClose);
  }

  /* ── Build & show exactly one popover for `step` ─────────── */
  function _renderStep(step) {
    _ensureTargetIds();
    const targetEl = _getTarget(step);
    if (!targetEl || !_isReady(targetEl)) return;

    const steps   = _stepsForView(_currentView);
    const idx     = steps.findIndex(s => s.id === step.id);
    const total   = steps.length;
    const isFirst = idx <= 0;
    const isLast  = idx === total - 1;

    /* Ring */
    const ring = document.createElement('div');
    ring.className = 'ghj-tour-ring';
    ring.id = 'ghj-ring-' + step.id;
    document.body.appendChild(ring);

    /* Popover */
    const pop = document.createElement('div');
    pop.className = 'ghj-tour-popover';
    pop.id = 'ghj-pop-' + step.id;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-live', 'polite');
    pop.setAttribute('aria-label', 'Guided tour, step ' + (idx + 1) + ' of ' + total);
    pop.dataset.stepId = step.id;

    const pillHTML = total > 1
      ? `<div class="ghj-tour-step-pill">
           ${Array.from({ length: total }, (_, i) =>
             `<div class="ghj-tour-dot ${i === idx ? 'active' : ''}"></div>`
           ).join('')}
           <span>${idx + 1} of ${total}</span>
         </div>`
      : '';

    /* Only the controls that are still applicable for this
       position in the sequence are rendered at all — there is
       never a disabled-but-visible Next, for example. */
    const navBtnsHTML = `
      ${!isFirst ? `<button class="ghj-tour-btn ghj-tour-btn-prev" onclick="GHJTour.prev()">← Back</button>` : ''}
      ${!isLast  ? `<button class="ghj-tour-btn ghj-tour-btn-next" onclick="GHJTour.next()">Next →</button>`
                 : `<button class="ghj-tour-btn ghj-tour-btn-next ghj-tour-btn-finish" onclick="GHJTour.finish()">Finish ✓</button>`}
    `;
    /* Nothing left to skip once this is the final helper text. */
    const skipHTML = !isLast
      ? `<button class="ghj-tour-skip" onclick="GHJTour.skip()">Skip tour</button>`
      : '<span></span>';

    pop.innerHTML = `
      <button class="ghj-tour-dismiss" aria-label="Close tour"
        onclick="GHJTour.close()">✕</button>
      <div class="ghj-tour-text">${typeof step.text === 'function' ? step.text() : step.text}</div>
      ${pillHTML}
      <div class="ghj-tour-footer">
        ${skipHTML}
        <div class="ghj-tour-nav-btns">${navBtnsHTML}</div>
      </div>
      <div class="ghj-tour-close-row">
        <button class="ghj-tour-close-btn" onclick="GHJTour.close()">Close</button>
      </div>
      <svg class="ghj-tour-arrow" viewBox="0 0 28 28" fill="none"
        xmlns="http://www.w3.org/2000/svg">
        <path d="M4 14 L22 14 M22 14 L14 6 M22 14 L14 22"
          stroke="white" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
    document.body.appendChild(pop);

    requestAnimationFrame(() => {
      _positionPopover(pop, targetEl, step.side || 'auto');
      _positionRing(ring, targetEl);
      requestAnimationFrame(() => {
        pop.classList.add('visible');
        ring.classList.add('visible');
      });
    });

    _active     = { step, pop, ring };
    _activeStep = step;
    _followTarget(step, 1400);

    /* Always dim the background for every helper text/step — no
       exceptions — so the onboarding experience is visually
       consistent across the whole app. (Per-step noOverlay flags
       still exist on some step definitions above for historical
       reasons but are intentionally no longer honored here.) */
    _getOverlay()?.classList.add('active');
    _lockScroll();
  }

  /* ── Fade out + remove whatever is currently showing, then
     run `after` once it's fully gone. Guarantees there is never
     more than one popover on screen at a time, even mid-transition. */
  function _teardownActive(after) {
    _unlockScroll();
    if (!_active) { if (after) after(); return; }
    const { pop, ring } = _active;
    pop.classList.remove('visible');
    ring.classList.remove('visible');
    _getOverlay()?.classList.remove('active');
    _active     = null;
    _activeStep = null;

    _transitionTimer = setTimeout(() => {
      pop.remove();
      ring.remove();
      if (after) after();
    }, 300);
  }

  /* ── Advance to the next helper text for the current page ── */
  function next() {
    if (!_activeStep) return;
    const steps = _stepsForView(_currentView);
    const idx   = steps.findIndex(s => s.id === _activeStep.id);
    if (idx === -1) {
      /* The showing step dropped out of the sequence (layout or
         role changed while it was open) — move on to what's next. */
      const cur = _activeStep;
      _dismiss(cur.id);
      const nxt = _nextPendingAfter(cur);
      _cancelPending();
      _teardownActive(() => { if (nxt) _showStepWhenReady(nxt); });
      return;
    }
    if (idx >= steps.length - 1) return; /* no Next on the last step */

    if (typeof _gtag === 'function') {
      _gtag('tour_step_dismissed', { step_id: _activeStep.id, view: _currentView, event_category: 'onboarding' });
    }

    _dismiss(_activeStep.id);
    _cancelPending();
    _teardownActive(() => _showStepWhenReady(steps[idx + 1]));
  }

  /* ── Go back to the previous helper text for the current page ── */
  function prev() {
    if (!_activeStep) return;
    const steps = _stepsForView(_currentView);
    const idx   = steps.findIndex(s => s.id === _activeStep.id);
    if (idx <= 0) return;

    const prevStep = steps[idx - 1];
    _undismiss(prevStep.id);
    _cancelPending();
    _teardownActive(() => _showStepWhenReady(prevStep));
  }

  /* ── End the tour for the current page: mark every remaining
     helper text as complete, close whatever is showing, and drop
     the user back at the top of the page with no overlays. Used
     for Skip, the ✕ close button, and dismissing a final step. ── */
  function _endPageTour(all) {
    if (typeof _gtag === 'function' && _activeStep) {
      const steps = _stepsForView(_currentView);
      const idx   = steps.findIndex(s => s.id === _activeStep.id);
      const isNaturalCompletion = idx !== -1 && idx === steps.length - 1;
      _gtag(isNaturalCompletion ? 'tour_completed' : 'tour_skipped', {
        view: _currentView,
        event_category: 'onboarding',
      });
    }

    /* Skip and close also cover hints on later steps of a form; Finish leaves those for when the step opens. */
    (all ? TOURS.filter(s => s.view === _currentView) : _stepsForView(_currentView)).forEach(s => _dismiss(s.id));
    if (_activeStep) _dismiss(_activeStep.id);
    _cancelPending();
    _teardownActive(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function skip()   { _endPageTour(true); }
  function close()  { _endPageTour(true); }
  function finish() { _endPageTour(); }

  /* Kept as the public dismiss/dismissAll API — index.html's
     #tour-overlay has a bare onclick="GHJTour.dismissAll()" and
     older call sites may still reference dismiss(id). Both simply
     end the current page's tour under the new one-at-a-time model. */
  function dismiss(_id) { _endPageTour(true); }
  function dismissAll()  { _endPageTour(true); }

  /* ── Resume/start the tour for a page ────────────────────
     Called every time showView() runs. Shows the first helper
     text that hasn't been completed yet for this page, waiting
     for its target if necessary; does nothing if every helper
     text for this page is already done. */
  function triggerView(viewId) {
    const first = _firstPendingStep(viewId);

    /* Already correctly on this page and either showing, or
       waiting to show, that exact step — nothing to do. Avoids
       tearing down and re-animating the same popover if showView()
       fires again for the page the user is already on. */
    const currentId = _activeStep ? _activeStep.id : _pendingStepId;
    if (viewId === _currentView && first && currentId === first.id) return;

    _cancelPending();
    if (_settleTimer) { clearTimeout(_settleTimer); _settleTimer = null; }
    _currentView = viewId;
    _teardownActive(() => {
      /* Give the view's renderer (tabs, cards, nav fit) a moment so
         optional targets are measured in their final layout. */
      const token = _waitToken;
      _settleTimer = setTimeout(() => {
        _settleTimer = null;
        if (token !== _waitToken || _currentView !== viewId) return;
        const step = _firstPendingStep(viewId);
        if (step) _showStepWhenReady(step);
      }, SETTLE_MS);
    });
  }

  /* ── Role selection ─────────────────────────────────────── */
  function chooseRole(role) {
    if (!ROLES.includes(role)) return;
    _role = role; _saveRole();
    if (typeof _gtag === 'function') _gtag('tour_role_chosen', { role, event_category: 'onboarding' });
    if (_activeStep && _activeStep.id === 'landing-welcome-role') _dismiss(_activeStep.id);
    _cancelPending();
    _teardownActive(() => {
      const step = _firstPendingStep(_currentView);
      if (step) _showStepWhenReady(step);
    });
  }
  function setRole(role) {
    if (role !== null && !ROLES.includes(role)) return;
    _role = role; _saveRole();
  }
  function getRole() { return _role; }

  /* ── Replay ─────────────────────────────────────────────── */
  /* Replay the tour for one page (default: the page being shown).
     Only that page's completion is cleared. */
  function restart(viewId) {
    const v = viewId || _currentView || (typeof currentView !== 'undefined' ? currentView : null);
    if (!v) return;
    TOURS.filter(s => s.view === v).forEach(s => { delete _dismissed[s.id]; });
    _saveState();
    _currentView = null;            /* force triggerView to rebuild */
    _cancelPending();
    _teardownActive(() => {
      window.scrollTo({ top: 0, behavior: 'auto' });
      triggerView(v);
    });
  }
  /* Clear every page's progress (and, unless a role is passed, the
     role choice) then replay the current page. */
  function restartAll(role) {
    _dismissed = {}; _saveState();
    _role = ROLES.includes(role) ? role : null; _saveRole();
    restart();
  }

  /* ── Reposition the active popover on resize ─────────────── */
  window.addEventListener('resize', () => {
    if (!_active) return;
    _ensureTargetIds();
    const targetEl = _getTarget(_active.step);
    if (!targetEl) return;
    _positionPopover(_active.pop, targetEl, _active.step.side || 'auto');
    _positionRing(_active.ring, targetEl);
  }, { passive: true });

  /* ── Reposition the active popover on scroll ─────────────── */
  let _scrollRaf = null;
  window.addEventListener('scroll', () => {
    if (!_active) return;
    if (_scrollRaf) return;
    _scrollRaf = requestAnimationFrame(() => {
      _scrollRaf = null;
      if (!_active) return;
      const targetEl = _getTarget(_active.step);
      if (!targetEl) return;
      _positionPopover(_active.pop, targetEl, _active.step.side || 'auto');
      _positionRing(_active.ring, targetEl);
    });
  }, { passive: true });

  /* ── Reset all hints ────────────────────────────────────── */
  function reset() {
    _dismissed = {};
    _saveState();
    _role = null; _saveRole();
    console.log('[GHJTour] All hints reset — reload the page to see them again.');
  }

  /* ── Init ───────────────────────────────────────────────── */
  function init() {
    _loadState();
  }

  return {
    init, triggerView, next, prev, skip, close, finish, dismiss, dismissAll, reset,
    restart, restartAll, chooseRole, setRole, getRole,
    isActive: () => !!_active,
    activeStepId: () => (_activeStep ? _activeStep.id : null),
  };
})();

document.addEventListener('DOMContentLoaded', () => GHJTour.init());
