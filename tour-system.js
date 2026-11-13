/* ============================================================
   GAMHUB JOBS — REUSABLE TOUR / HINT SYSTEM  v5
   Sequential, one-at-a-time helper texts per page.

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
  const STORAGE_KEY = 'ghj_tour_v5';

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

    `trigger`, `delay`, `threshold`, `scrollDelay`, `group`,
    `groupIndex`, `groupTotal` are leftover from the old
    independent-popover engine and are no longer read — order
    and step-count-pill ("X of Y") are now derived automatically
    from each step's position within its page. Left in place on
    existing entries to avoid a churn-only diff; safe to omit on
    new entries.
  */
  const TOURS = [

    /* ══════════════════════════════════════════════════════
       LANDING PAGE
       ══════════════════════════════════════════════════════ */

    /* Hamburger / nav — mobile layout only (hidden above 768px) */
    {
      id: 'landing-hamburger',
      targetId: 'hamburger',
      text: 'Tap here to open the <em>main menu</em> — jump to Job Search, Talent Board, or Career Guide, post a job, log in, or download your CV',
      side: 'left',
      view: 'landing',
      device: 'mobile',
      trigger: 'timer',
      delay: 1600,
    },

    /* Desktop nav bar: Post a Job link */
    {
      id: 'landing-nav-post-job',
      targetId: 'nav-post-job-link',
      resolve: () => document.querySelector('.nav-links a[data-view="employer"]'),
      text: 'Hiring? Tap <em>Post a Job</em> in the menu bar to list your vacancy on GamHub Jobs — a free listing is available',
      side: 'bottom',
      view: 'landing',
      device: 'desktop',
      trigger: 'timer',
      delay: 1600,
    },

    /* Desktop nav bar: Log in (signed out) / Account (signed in) */
    {
      id: 'landing-nav-auth',
      targetId: 'nav-auth-target',
      resolve: () => _authNavTarget().el,
      text: () => _authNavTarget().signedIn
        ? 'Tap <em>👤 Account</em> to see your account details, change your password, or sign out'
        : 'Tap <em>Log in</em> to sign in or create a free account — you\'ll need one to generate your CV',
      side: 'bottom',
      view: 'landing',
      device: 'desktop',
      trigger: 'timer',
      delay: 1600,
    },

    /* Desktop nav bar: Build CV */
    {
      id: 'landing-nav-build-cv',
      targetId: 'nav-build-cv-btn',
      text: '<em>Build CV</em> is always up here, on every page — tap it to start designing your CV',
      side: 'bottom',
      view: 'landing',
      device: 'desktop',
      trigger: 'timer',
      delay: 1600,
    },

    /* Hero call-to-action buttons (both layouts) */
    {
      id: 'landing-hero-build',
      targetId: 'landing-hero-build-btn',
      resolve: () => document.querySelector('#view-landing .hero-ctas .btn-gold'),
      text: 'Start here — tap <em>Build My CV Free →</em> and your CV can be ready in about 3 minutes',
      side: 'top',
      view: 'landing',
      trigger: 'timer',
      delay: 1600,
    },
    {
      id: 'landing-hero-browse',
      targetId: 'landing-hero-browse-btn',
      resolve: () => document.querySelector('#view-landing .hero-ctas .btn-outline'),
      text: 'Just looking for work? Tap <em>Browse Jobs →</em> to see current openings across The Gambia',
      side: 'top',
      view: 'landing',
      trigger: 'timer',
      delay: 1600,
    },

    /* Employer Job Portal card — Post a Job button (both layouts) */
    {
      id: 'landing-post-job-card',
      targetId: 'landing-post-job-btn',
      resolve: () => document.querySelector('#features .bento-card .btn-gold'),
      text: 'Employers — tap <em>Post a Job →</em> to advertise a vacancy on GamHub Jobs. Free basic listing, reviewed within 24 hours',
      side: 'top',
      view: 'landing',
      trigger: 'scroll',
      threshold: 0.5,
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
      trigger: 'scroll',
      threshold: 0.3,
      noOverlay: true,
      group: 'wizard',
      groupIndex: 1,
      groupTotal: 1,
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
      trigger: 'scroll',
      threshold: 0.8,
      noOverlay: true,
      group: 'builder',
      groupIndex: 1,
      groupTotal: 2,
    },
    {
      id: 'builder-summary-helper',
      targetId: 'b-summary',
      text: 'Stuck on your summary? Hit <em>✦ Tap Here</em> below to answer questions and auto-generate it',
      side: 'bottom',
      view: 'builder',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
      group: 'builder',
      groupIndex: 2,
      groupTotal: 2,
    },

    /* ══════════════════════════════════════════════════════
       CV PREVIEW
       ══════════════════════════════════════════════════════ */
    {
      id: 'preview-download',
      targetId: 'preview-download-btn',
      text: 'Tap here to download your CV as a PDF — <em>free</em> once you share GamHub Jobs with 5 contacts on WhatsApp',
      side: 'bottom',
      view: 'preview',
      trigger: 'timer',
      delay: 900,
      group: 'preview',
      groupIndex: 1,
      groupTotal: 2,
    },
    {
      id: 'preview-customise',
      targetId: 'cust-gear-btn-target',
      text: 'Tap <em>⚙ Customise</em> to share your CV to social media, switch themes, or grab your Cover Letter + Bundle download',
      side: 'bottom',
      view: 'preview',
      trigger: 'timer',
      delay: 2800,
      group: 'preview',
      groupIndex: 2,
      groupTotal: 2,
    },

    /* ══════════════════════════════════════════════════════
       JOB SEARCH
       ══════════════════════════════════════════════════════ */
    {
      id: 'jobsearch-post-job',
      targetId: 'js-post-job-btn',
      resolve: () => document.querySelector('#view-job-search .js-topbar-right .btn-gold'),
      text: 'Hiring? Tap <em>Post a Job</em> to open the Employer Portal and list your vacancy',
      side: 'bottom',
      view: 'job-search',
      trigger: 'timer',
      delay: 900,
      noOverlay: true,
      group: 'jobsearch',
      groupIndex: 1,
      groupTotal: 3,
    },
    {
      id: 'jobsearch-filters',
      targetId: 'js-keyword',
      text: 'Search by <em>title, keyword, or category</em> — results update in real time',
      side: 'bottom',
      view: 'job-search',
      trigger: 'scroll',
      threshold: 0.8,
      noOverlay: true,
      group: 'jobsearch',
      groupIndex: 1,
      groupTotal: 2,
    },
    {
      id: 'jobsearch-apply-btn',
      targetId: 'ghj-first-apply-btn',
      text: 'Tap <em>Apply Now →</em> to email the employer directly — remember to attach your downloaded CV first',
      side: 'top',
      view: 'job-search',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
      group: 'jobsearch',
      groupIndex: 2,
      groupTotal: 2,
    },

    /* ══════════════════════════════════════════════════════
       SMART AI JOB SEARCH
       ══════════════════════════════════════════════════════ */
    {
      id: 'smartsearch-filters',
      targetId: 'ss-filters',
      text: 'Fill in your <em>job title, skills, and preferences</em> — our AI engine scores every listing for you',
      side: 'right',
      view: 'smart-search',
      trigger: 'timer',
      delay: 900,
      group: 'smartsearch',
      groupIndex: 1,
      groupTotal: 3,
    },
    {
      id: 'smartsearch-skills',
      targetId: 'ss-skills',
      text: 'Add your skills separated by commas — <em>better skills = better matches</em>',
      side: 'top',
      view: 'smart-search',
      trigger: 'scroll',
      threshold: 0.6,
      noOverlay: true,
      group: 'smartsearch',
      groupIndex: 2,
      groupTotal: 3,
    },
    {
      id: 'smartsearch-bookmarks',
      targetId: 'ss-bookmark-count',
      text: 'Tap <em>⭐ Saved</em> to view jobs you\'ve bookmarked — they\'re stored in your browser',
      side: 'bottom',
      view: 'smart-search',
      trigger: 'timer',
      delay: 2200,
      noOverlay: true,
      group: 'smartsearch',
      groupIndex: 3,
      groupTotal: 3,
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
      trigger: 'scroll',
      threshold: 0.8,
      noOverlay: true,
      group: 'coverletter',
      groupIndex: 1,
      groupTotal: 2,
    },
    {
      id: 'coverletter-aiwrite',
      targetId: 'ai-write-all-btn',
      text: 'Hit <em>✦ AI Write Entire Letter</em> to generate all 5 paragraphs in one go',
      side: 'top',
      view: 'coverletter',
      trigger: 'scroll',
      threshold: 0.4,
      noOverlay: true,
      group: 'coverletter',
      groupIndex: 2,
      groupTotal: 2,
    },

    /* ══════════════════════════════════════════════════════
       EMPLOYER PORTAL
       ══════════════════════════════════════════════════════ */
    {
      id: 'employer-update-job',
      targetId: 'ep-update-job-btn',
      text: 'Already posted a job? Tap <em>Update a Job</em> to request changes — your request is sent to our team by <em>WhatsApp</em> or <em>email</em>, the live listing isn\'t edited directly',
      side: 'bottom',
      view: 'employer',
      trigger: 'timer',
      delay: 900,
      noOverlay: true,
      group: 'employer',
      groupIndex: 1,
      groupTotal: 7,
    },
    {
      id: 'employer-livepreview',
      targetId: 'post-job-sidebar',
      /* The sidebar is display:none on narrow screens (styles.css), so
         this step only exists while it is actually showing. */
      available: () => {
        const el = document.getElementById('post-job-sidebar');
        return !!el && window.getComputedStyle(el).display !== 'none';
      },
      text: 'Watch the <em>Live Preview</em> update as you type — see exactly how your listing will look to job seekers',
      side: 'left',
      view: 'employer',
      trigger: 'timer',
      delay: 900,
      noOverlay: true,
      group: 'employer',
      groupIndex: 2,
      groupTotal: 7,
    },
    {
      id: 'employer-ai-description',
      targetId: 'employer-ai-desc-btn',
      resolve: () => document.querySelector('#view-employer #panel-post button[onclick="jdOpenQA()"]'),
      text: 'No time to write? Tap <em>✨ Tap here to answer questions</em> to generate your <em>job description</em> automatically',
      side: 'top',
      view: 'employer',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
      group: 'employer',
      groupIndex: 3,
      groupTotal: 7,
    },
    {
      id: 'employer-ai-requirements',
      targetId: 'employer-ai-req-btn',
      resolve: () => document.querySelector('#view-employer #panel-post button[onclick="jrOpenQA()"]'),
      text: 'Same here — answer a few questions and we\'ll generate the <em>requirements</em> for the role',
      side: 'top',
      view: 'employer',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
      group: 'employer',
      groupIndex: 4,
      groupTotal: 7,
    },
    {
      id: 'employer-plan-cards',
      targetId: 'job-plan-cards',
      text: 'Choose your listing: <em>Free</em> (1 job post, 7 days), <em>Standard</em> (GMD 2,500 — 5 job posts) or <em>Premium</em> (GMD 5,000 — 10 job posts, plus document uploads). A <em>company logo</em> is for premium listings only — you\'ll attach it to your WhatsApp message or email before sending',
      side: 'top',
      view: 'employer',
      trigger: 'scroll',
      threshold: 0.4,
      noOverlay: true,
      group: 'employer',
      groupIndex: 5,
      groupTotal: 7,
    },
    {
      id: 'employer-plan',
      targetId: 'submit-job-btn',
      text: 'Tap <em>Submit via WhatsApp</em> to send your listing — a free listing needs <em>no payment</em>, just share GamHub Jobs with 5 WhatsApp contacts, then it\'s reviewed within 24 hours',
      side: 'top',
      view: 'employer',
      trigger: 'scroll',
      threshold: 0.6,
      noOverlay: true,
      group: 'employer',
      groupIndex: 6,
      groupTotal: 7,
    },
    {
      id: 'employer-submit-email',
      targetId: 'submit-job-gmail-btn',
      text: 'Prefer email? Tap <em>Submit via Email</em> to open a prepared email in your device\'s default email app — review it, then press <em>Send</em> to complete your submission',
      side: 'top',
      view: 'employer',
      trigger: 'scroll',
      threshold: 0.6,
      noOverlay: true,
      group: 'employer',
      groupIndex: 7,
      groupTotal: 7,
    },

    /* ══════════════════════════════════════════════════════
       UPDATE A JOB (request page reached from the Employer Portal)
       ══════════════════════════════════════════════════════ */
    {
      id: 'updatejob-fields',
      targetId: 'upd-job-chip-grid',
      text: 'Pick only the <em>fields you want to change</em> — nothing is pre-filled, and only what you choose is sent to our team',
      side: 'bottom',
      view: 'update-job',
      trigger: 'timer',
      delay: 900,
    },
    {
      id: 'updatejob-submit',
      targetId: 'upd-job-submit-options',
      text: 'Send your request by <em>WhatsApp</em> or by <em>email</em>. With email, review the prepared message and press <em>Send</em> — your request isn\'t sent until you do',
      side: 'top',
      view: 'update-job',
      trigger: 'scroll',
      threshold: 0.6,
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
      trigger: 'scroll',
      threshold: 0.8,
      noOverlay: true,
    },
    {
      id: 'companies-list-yours',
      targetId: 'co-list-company-btn',
      text: 'Running a business? Tap <em>+ List Your Company</em> to get a free mini careers page on GamHub Jobs',
      side: 'left',
      view: 'companies',
      trigger: 'timer',
      delay: 1200,
    },
    {
      id: 'companies-update-yours',
      targetId: 'co-update-company-btn',
      text: 'Already listed? Tap <em>Update Your Company</em> to request changes — your request is sent to our team on <em>WhatsApp</em>',
      side: 'left',
      view: 'companies',
      trigger: 'timer',
      delay: 1200,
    },
    {
      id: 'companies-view-profile',
      /* Stamped onto the first "View Company →" button by _ensureTargetIds() */
      targetId: 'co-first-view-btn',
      text: 'Tap <em>View Company →</em> on any card to see their profile, open positions, and contact info',
      side: 'top',
      view: 'companies',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
    },

    /* ══════════════════════════════════════════════════════
       COMPANY PROFILE (full-page view)
       ══════════════════════════════════════════════════════ */
    {
      id: 'companyprofile-actions',
      targetId: 'cop-actions',
      text: 'Visit their <em>website</em>, or <em>share</em>/<em>copy the link</em> to this company\'s profile',
      side: 'bottom',
      view: 'company-profile',
      trigger: 'timer',
      delay: 900,
      noOverlay: true,
    },
    {
      id: 'companyprofile-open-positions',
      targetId: 'cop-jobs-grid',
      text: 'Browse and <em>apply directly</em> to this company\'s open positions from right here',
      side: 'top',
      view: 'company-profile',
      trigger: 'scroll',
      threshold: 0.4,
      noOverlay: true,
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
      trigger: 'timer',
      delay: 800,
      noOverlay: true,
    },
    {
      id: 'addcompany-desc-helper',
      targetId: 'ac-desc-qa-btn',
      text: 'Stuck on your description? Hit <em>✨ Tap Here</em> to answer questions and auto-generate it',
      side: 'top',
      view: 'add-company',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
    },
    {
      id: 'addcompany-submit',
      targetId: 'submit-company-btn',
      text: 'Free listing, no payment required — share GamHub Jobs with 5 WhatsApp contacts to submit, then it\'s reviewed within 24 hours',
      side: 'top',
      view: 'add-company',
      trigger: 'scroll',
      threshold: 0.6,
      noOverlay: true,
    },

    /* ══════════════════════════════════════════════════════
       CAREER GUIDANCE
       ══════════════════════════════════════════════════════ */
    {
      id: 'careerguide-start',
      targetId: 'cg-start-btn',
      text: 'Answer 20 quick questions about your interests and skills — get <em>matched to careers</em> in about 5 minutes',
      side: 'top',
      view: 'career-guide',
      trigger: 'timer',
      delay: 900,
      noOverlay: true,
    },

    /* ══════════════════════════════════════════════════════
       TALENT BOARD
       ══════════════════════════════════════════════════════ */
    {
      id: 'talentboard-post-btn',
      targetId: 'tb-post-btn',
      text: 'Job seekers — tap <em>+ Post My Profile</em> to get discovered by Gambian employers for free',
      side: 'bottom',
      view: 'talent-board',
      trigger: 'timer',
      delay: 1000,
      group: 'talentboard',
      groupIndex: 1,
      groupTotal: 3,
    },
    {
      id: 'talentboard-update-profile',
      targetId: 'tb-update-profile-btn',
      text: 'Already posted? Tap <em>Update My Profile</em> to request changes — your request is sent to our team on <em>WhatsApp</em>',
      side: 'bottom',
      view: 'talent-board',
      trigger: 'timer',
      delay: 1000,
      group: 'talentboard',
      groupIndex: 2,
      groupTotal: 4,
    },
    {
      id: 'talentboard-search',
      targetId: 'tb-keyword',
      text: 'Employers — search by <em>name, profession, or skill</em> to find the right candidate',
      side: 'bottom',
      view: 'talent-board',
      trigger: 'scroll',
      threshold: 0.8,
      noOverlay: true,
      group: 'talentboard',
      groupIndex: 2,
      groupTotal: 3,
    },
    {
      id: 'talentboard-contact-btn',
      /* Stamped onto the first Contact button by tbRenderProfiles() */
      targetId: 'tb-first-contact-btn',
      text: 'Tap <em>Contact →</em> on any profile to send a direct email to the candidate instantly',
      side: 'top',
      view: 'talent-board',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
      group: 'talentboard',
      groupIndex: 3,
      groupTotal: 3,
    },

    /* ══════════════════════════════════════════════════════
       TALENT POST (standalone page)
       ══════════════════════════════════════════════════════ */
    {
      id: 'talentpost-name',
      targetId: 'tpp-name',
      text: 'Start with your <em>full name and professional title</em> — this is what employers see first',
      side: 'bottom',
      view: 'talent-post',
      trigger: 'timer',
      delay: 800,
      noOverlay: true,
      group: 'talentpost',
      groupIndex: 1,
      groupTotal: 2,
    },
    {
      id: 'talentpost-submit',
      targetId: 'tp-submit-btn',
      text: 'Posting is <em>free</em> — share GamHub Jobs with 5 contacts on WhatsApp to unlock instantly',
      side: 'top',
      view: 'talent-post',
      trigger: 'scroll',
      threshold: 0.5,
      noOverlay: true,
      group: 'talentpost',
      groupIndex: 2,
      groupTotal: 2,
    },

    /* ══════════════════════════════════════════════════════
       TALENT PROFILE (full-page view)
       ══════════════════════════════════════════════════════ */
    /* ══════════════════════════════════════════════════════
       MY ACCOUNT (logged-in users only — opened via 👤 Account)
       ══════════════════════════════════════════════════════ */
    {
      id: 'account-password',
      targetId: 'ghj-acct-pw',
      text: 'Want a new password? Enter it here, confirm it, then tap <em>✦ Update Password</em>',
      side: 'bottom',
      view: 'account',
      trigger: 'timer',
      delay: 900,
    },
    {
      id: 'account-signout',
      targetId: 'account-signout-btn',
      resolve: () => document.querySelector('#view-account .ghj-profile-card .btn-outline'),
      text: 'Tap <em>Sign Out</em> to log out of GamHub Jobs on this device',
      side: 'top',
      view: 'account',
      trigger: 'scroll',
      threshold: 0.5,
    },
    {
      id: 'account-delete',
      targetId: 'account-delete-btn',
      resolve: () => document.querySelector('#view-account .ghj-btn-danger'),
      text: '<em>Delete My Account</em> permanently removes your account and all associated data — this cannot be undone',
      side: 'top',
      view: 'account',
      trigger: 'scroll',
      threshold: 0.5,
    },

    {
      id: 'talentprofile-back',
      targetId: 'tp-profile-back-btn',
      text: 'Tap <em>← Back</em> to return to the Talent Board and browse more candidates',
      side: 'right',
      view: 'talent-profile',
      trigger: 'timer',
      delay: 800,
      noOverlay: true,
      group: 'talentprofile',
      groupIndex: 1,
      groupTotal: 1,
    },

  ];

  /* ── State ─────────────────────────────────────────────── */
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
  function _stepsForView(viewId) {
    return TOURS.filter(s => (s.view === viewId || s.view === '*') && _appliesToDevice(s) && _isAvailable(s));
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

      const rect = targetEl.getBoundingClientRect();
      const fullyVisible =
        rect.top >= 0 && rect.left >= 0 &&
        rect.bottom <= window.innerHeight && rect.right <= window.innerWidth;

      if (fullyVisible) {
        _renderStep(step);
      } else {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        _transitionTimer = setTimeout(() => {
          if (token !== _waitToken) return;
          _renderStep(step);
        }, 420);
      }
    });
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
    pop.setAttribute('role', 'tooltip');
    pop.setAttribute('aria-live', 'polite');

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
      ${!isLast  ? `<button class="ghj-tour-btn ghj-tour-btn-next" onclick="GHJTour.next()">Next →</button>` : ''}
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
    if (idx === -1 || idx >= steps.length - 1) return; /* no Next on the last step */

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
  function _endPageTour() {
    if (typeof _gtag === 'function' && _activeStep) {
      const steps = _stepsForView(_currentView);
      const idx   = steps.findIndex(s => s.id === _activeStep.id);
      const isNaturalCompletion = idx !== -1 && idx === steps.length - 1;
      _gtag(isNaturalCompletion ? 'tour_completed' : 'tour_skipped', {
        view: _currentView,
        event_category: 'onboarding',
      });
    }

    _stepsForView(_currentView).forEach(s => _dismiss(s.id));
    _cancelPending();
    _teardownActive(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function skip() { _endPageTour(); }
  function close() { _endPageTour(); }

  /* Kept as the public dismiss/dismissAll API — index.html's
     #tour-overlay has a bare onclick="GHJTour.dismissAll()" and
     older call sites may still reference dismiss(id). Both simply
     end the current page's tour under the new one-at-a-time model. */
  function dismiss(_id) { _endPageTour(); }
  function dismissAll()  { _endPageTour(); }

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
    _teardownActive(() => {
      _currentView = viewId;
      const step = _firstPendingStep(viewId);
      if (step) _showStepWhenReady(step);
    });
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
    console.log('[GHJTour] All hints reset — reload the page to see them again.');
  }

  /* ── Init ───────────────────────────────────────────────── */
  function init() {
    _loadState();
  }

  return { init, triggerView, next, prev, skip, close, dismiss, dismissAll, reset };
})();

document.addEventListener('DOMContentLoaded', () => GHJTour.init());
