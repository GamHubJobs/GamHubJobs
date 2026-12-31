/* ============================================================
   GAMHUB JOBS — GUIDES  (tour-system.js)
   Short guides that walk a person through real work: find a job,
   post a job, review a listing. Downloaded when one is opened
   (js/ghj-tour-start.js, build.mjs).

   How it behaves
   • It points at the real button or field and never blocks the page:
     people can click, type and scroll while a guide is open.
   • It follows the person. If they press the button themselves, or go
     to the next part of a form, the guide moves on with them. If they
     go elsewhere it shrinks to a small "Continue" button.
   • Something that is not on the page (no jobs yet, a switched-off
     button, a smaller screen) is passed over.
   • Next never fills in, sends, buys or deletes anything.

   To add or change a guide, edit GUIDES. One step:
     view   page it is on (one, or a list)
     at     what to point at: CSS selectors; the first visible one is used
     title, text   what to say; text may be a function of the person (who)
     when   optional: function of who; false leaves the step out
     open   optional: how Next gets there, when showing the page is not enough
     wait   optional: only the person can get there (a form to fill in);
            says what to do, and the guide carries on when it appears
   Do not write prices or numbers of days here: administrators change
   them, and the plan cards on the page always show the current ones.
   ============================================================ */
window.GHJGuides = (function () {
  'use strict';

  const $ = (s, root) => (root || document).querySelector(s);
  const press = (s) => { const el = $(s); if (el) el.click(); };
  const page = () => (typeof currentView === 'undefined' ? 'landing' : currentView);
  const tab = (kind, name) => () => {
    const view = kind === 'dash' ? 'dashboard' : 'admin';
    if (page() !== view) showView(view);
    // The tabs are drawn once the account is known.
    until(() => $('#view-' + view + ' [data-act="' + kind + '-tab"][data-tab="' + name + '"]'), (el) => { if (!el.classList.contains('active')) el.click(); });
  };
  const dash = (name, sel, title, text, more) => Object.assign({ view: 'dashboard', part: name, at: sel, title, text, open: tab('dash', name) }, more);
  const admin = (name, sel, title, text, more) => Object.assign({ view: 'admin', part: name, at: sel, title, text, open: tab('admin', name), wait: 'Confirm it is you with the code from your authenticator app. The guide then carries on.' }, more);
  const signIn = (title, text) => ({ view: 'dashboard', at: '#ghj-dash-root [data-act="signin"]', title, text, when: (w) => !w.signedIn });

  /* ════════════════ The guides ════════════════ */
  const GUIDES = {
    /* ── Everyone ── */
    welcome: { for: 'all', name: 'Find your way around', about: 'The home page and the menu.', pages: ['landing'], steps: [
      { view: 'landing', at: '#home-search', title: 'Search for a job', text: 'Type a job title, skill or company, choose a place, and press Search jobs.' },
      { view: 'landing', at: '#tabbar, .nav-links', title: 'The main pages', text: 'These links are on almost every page. They take you to the jobs, your CV and the other main parts of the site.' },
      { view: 'landing', at: '#hamburger, .nav-menu > summary', title: 'More tools and help', text: 'Open this menu for the CV and letter tools, and for Guides, where you find help like this at any time.' },
      { view: 'landing', at: '#nav-login-btn, #nav-account-btn', title: (w) => (w.signedIn ? 'Your account' : 'Your free account'), text: (w) => (w.signedIn ? 'Your dashboard, password and sign-out are here.' : 'You can look around without an account. You need one to apply on GamHub Jobs, post a listing or download your CV.') },
      { view: 'landing', at: '#landing-post-job-btn', title: 'Hiring?', text: 'Employers start here. Each account can post one job for free.', when: (w) => w.role !== 'seeker' },
    ] },
    account: { for: 'all', name: 'Your account and password', about: 'Change your password, sign out or ask us to delete your account.', pages: ['account'], when: (w) => w.signedIn, steps: [
      { view: 'account', open: () => ghjShowAccount(), at: '#ghj-pf-account-links', title: 'Your dashboard', text: 'Your applications, jobs, profiles and payments are on your dashboard, not on this page.' },
      { view: 'account', at: '#view-account .ghj-pw-change', title: 'Change your password', text: 'Type the new password twice, then press Update password.' },
      { view: 'account', at: '#view-account button[onclick="authSignOut()"]', title: 'Sign out', text: 'Always sign out on a shared phone or computer.' },
      { view: 'account', at: '#view-account .ghj-btn-danger', title: 'Delete your account', text: 'This prepares an email to our team. Nothing is deleted until you send it and we reply.' },
    ] },

    discover: { for: 'all', name: 'Discover', about: 'Jobs, companies, talent and useful videos in one list.', pages: ['discover'], steps: [
      { view: 'discover', at: '.disc-tabs [role="tablist"]', title: 'Choose what you see', text: 'For You mixes everything. The other tabs show one kind only.' },
      { view: 'discover', at: '#disc-interests', title: 'Make it yours', text: 'Choose job fields and topics, and For You follows them. Here you can also bring back what you hid.' },
      { view: 'discover', at: '#disc-feed .disc-menu summary', title: 'Not for you?', text: 'Open this menu to hide something, hide a whole kind, or report it to us.' },
    ] },
    'share-video': { for: 'all', name: 'Share videos and earn a listing', about: 'Send useful TikTok links and follow your reward.', pages: [], parts: ['contributor'], steps: [
      { view: 'discover', at: '#disc-share', title: 'Share a TikTok video', text: 'Copy the link in TikTok, press this and paste it. You see the video before you send it.' },
      signIn('Sign in to follow your videos', 'Your videos and rewards are on your dashboard.'),
      dash('contributor', '#contrib-progress', 'Your progress', 'Only videos our team has approved count. The bar shows how many more you need for the next free talent listing.', { when: (w) => w.signedIn }),
      dash('talent', '#ghj-free-credit, #ghj-dash-panel .ghj-pf-head', 'Use a free credit', 'When you have one, a button here puts it on your talent profile. There is nothing to pay.', { when: (w) => w.signedIn }),
    ] },

    /* ── Job seekers ── */
    'find-job': { for: 'seeker', name: 'Find a job and apply', about: 'Search, read a job, apply and follow what happens.', pages: ['job-search', 'job-details'], steps: [
      { view: 'job-search', at: '.js-search-input-wrap', title: 'Search the jobs', text: 'Type a job title, skill or company. The list changes as you type.' },
      { view: 'job-search', at: '.explorer-side fieldset, .explorer-open', title: 'Narrow the list', text: 'Choose a field, job type, place or deadline. The numbers show how many jobs are left.' },
      { view: 'job-search', at: '#js-job-grid .js-card', title: 'Open a job', text: 'The date is the last day to apply. Open a job to read all of it, or press Next and we open this one.' },
      { view: 'job-details', open: () => (page() === 'job-search' ? press('#js-job-grid .js-card-title a') : showView('job-details')), wait: 'Open any job in the list. The guide carries on there.', at: '#jd-tabs', title: 'Read the whole job', text: 'Check the requirements and how to apply before you start.' },
      { view: 'job-details', at: '#jd-page-actions .jd-apply-btn-primary:not(:disabled)', title: 'Apply', text: 'You apply the way this employer asks: here on GamHub Jobs, by email, or on their website. Have your CV ready.' },
      { view: 'job-details', at: '#ghj-pf-job-actions [data-act="save-job"]', title: 'Not ready yet?', text: (w) => (w.signedIn ? 'Save the job. You find it again under Saved on your dashboard.' : 'Save the job on this device. Sign in to keep it on all your devices.') },
      { view: 'job-details', at: '#jd-page-practice-btn', title: 'Practise the interview', text: 'Answer questions made from this job, with feedback on each answer.' },
      signIn('Follow your applications', 'Sign in to see your applications and saved jobs in one place.'),
      dash('applications', '#ghj-dash-panel .ghj-profile-card', 'Follow your applications', 'Applications sent on GamHub Jobs appear here, with each change the employer makes. Ones sent by email or on another website do not.', { when: (w) => w.signedIn }),
    ] },
    cv: { for: 'seeker', name: 'Make your CV', about: 'From your profession to a PDF.', pages: ['wizard', 'builder', 'preview'], steps: [
      { view: 'wizard', open: () => { showView('wizard'); goToWizardStep(1); }, at: '#profession-grid', title: 'Choose your profession', text: 'The tips in your CV follow your choice. You can change it later.' },
      { view: 'builder', wait: 'Choose your profession, colours and font, and press Continue each time. The guide carries on in the CV builder.', at: '#builder-progress', title: 'Six short parts', text: 'Go through them in order, or jump to one. Your draft is saved on this device as you type.' },
      { view: 'builder', open: () => { showView('builder'); goToBuilderStep(1); }, at: '[data-guide-for="b-summary"]', title: 'Not sure what to write?', text: 'Answer a few questions and we write the text for you to correct. You see this button beside other long fields too.' },
      { view: 'builder', open: () => { showView('builder'); goToBuilderStep(6); }, at: '#generate-cv-btn', title: 'Make the CV', text: 'When all parts are filled in, press this. If something is missing, we show you where.' },
      { view: 'preview', wait: 'Fill in your details and press Generate My CV. The guide carries on when your CV is ready.', at: '#tbtn-classic, #cust-gear-btn-target', title: 'Try another style', text: 'Change how your CV looks. Your text stays the same.' },
      { view: 'preview', at: '#preview-download-btn', title: 'Download it', text: (w) => (w.signedIn ? '' : 'Sign in or create a free account first. ') + 'The PDF costs nothing: you share GamHub Jobs with 5 WhatsApp contacts to unlock it.' },
      dash('documents', '#ghj-dash-panel [data-act="save-cv"]', 'Keep a copy', 'Save your CV to your account to open it on another device.', { when: (w) => w.signedIn }),
    ] },
    letter: { for: 'seeker', name: 'Write a cover letter', about: 'A letter for one job, from your CV.', pages: ['coverletter'], steps: [
      { view: 'coverletter', at: '#cl-import-bar', title: 'Start from your CV', text: 'If you made a CV here, this fills in your name and contact details.' },
      { view: 'coverletter', at: '#cl-job-title', title: 'Which job is it for?', text: 'Add the job title and company, so the letter is about this job.' },
      { view: 'coverletter', at: '#ai-write-all-btn', title: 'Get a first version', text: 'This writes all the paragraphs. Read them and change them into your own words.' },
      { view: 'coverletter', at: '#view-coverletter .cl-topbar [onclick^="downloadCoverLetter"]', title: 'Download it', text: 'Save the letter as a PDF. It is free and unlocked the same way as your CV.' },
    ] },
    matching: { for: 'seeker', name: 'See which jobs fit you', about: 'Compare your skills with every open job.', pages: ['smart-search'], steps: [
      { view: 'smart-search', at: '#ss-title', title: 'What are you looking for?', text: 'Write the job you want. The other fields are optional.' },
      { view: 'smart-search', at: '#ss-skills', title: 'Your skills', text: 'Separate them with commas. The more you add, the better the comparison.' },
      { view: 'smart-search', at: '#ss-filters [onclick="ssRunSearchFromForm()"]', title: 'See your matches', text: 'Press this to give every open job a score.' },
      { view: 'smart-search', wait: 'Fill in the form and press Find My Matches. The guide carries on with your results.', at: '#ss-section-best, #ss-section-recommended', title: 'Your results', text: 'Each job has a score and the reasons for it. Open one to read it and apply.' },
    ] },
    'be-found': { for: 'seeker', name: 'Let employers find you', about: 'Post your profile on the talent board.', pages: ['talent-post'], steps: [
      { view: 'talent-post', at: '#tpp-name', title: 'Who you are', text: 'Your name and job title are what employers see first. Your draft is saved as you type.' },
      { view: 'talent-post', wait: 'Fill in this part and press Continue. The guide carries on in the next one.', at: '#tpp-summary-helper-btn', title: 'About you', text: 'Write a few sentences, or answer some questions and we write them for you to correct.' },
      { view: 'talent-post', wait: 'Continue through the form. The guide carries on when you reach the plans.', at: '#tb-plan-cards', title: 'Choose a plan', text: 'The cards show the price and how long your profile is shown. A photo, one TikTok video and files come with Premium.' },
      { view: 'talent-post', at: '#submit-talent-direct-btn, #tp-submit-btn', title: 'Send it', text: 'We check every profile before it is shown. A paid plan is paid first. For a free profile you share GamHub Jobs with 5 WhatsApp contacts first.' },
      dash('talent', '#ghj-dash-panel .ghj-pf-head', 'Your profile', 'See whether it is live, change it, or hide it for a while.', { when: (w) => w.signedIn }),
    ] },
    career: { for: 'seeker', name: 'Plan your career', about: 'Career paths, missing skills and a quiz.', pages: ['career-guide'], steps: [
      { view: 'career-guide', open: () => { showView('career-guide'); until(() => $('#ch-tab-explore'), () => chSetTab('explore')); }, at: '#ch-tab-explore', title: 'Explore careers', text: 'See what a job involves and what you need for it.' },
      { view: 'career-guide', at: '#ch-tab-roadmap', title: 'Follow a roadmap', text: 'A career in six stages. Tick off what you have done and we remember it.' },
      { view: 'career-guide', at: '#ch-tab-gap', title: 'Find your missing skills', text: 'Compares the CV you made here with what a career needs.' },
      { view: 'career-guide', at: '#ch-tab-quiz', title: 'Not sure what suits you?', text: 'Answer 20 questions to get ideas.' },
    ] },
    practice: { for: 'seeker', name: 'Practise an interview', about: 'Questions made from this job.', pages: ['interview-prep'], here: true, steps: [
      { view: 'interview-prep', at: '#ip-start-btn', title: 'Choose and start', text: 'Pick a short or full practice, with or without a timer. Every question comes from this job.' },
      { view: 'interview-prep', wait: 'Start the practice. The guide carries on with the first question.', at: '#iam-wrap .iam-tabs', title: 'Ways to answer', text: 'Build the answer step by step, start from a suggestion, or choose from a list. Your text is kept when you switch.' },
    ] },
    'my-dashboard': { for: 'seeker', name: 'Your dashboard', about: 'Applications, files, saved jobs and notices.', pages: ['dashboard'], steps: [
      signIn('Sign in first', 'Your dashboard is private, so it opens after you sign in.'),
      dash('overview', '#ghj-dash-panel .ghj-pf-stats', 'At a glance', 'Press a number to open that part.', { wait: 'Sign in to open your dashboard. The guide then carries on.' }),
      dash('overview', '#ghj-dash-panel .ghj-pf-todo', 'What to do next', 'Only things you have not done yet are listed here.'),
      dash('documents', '#ghj-dash-panel .ghj-pf-file', 'Upload your CV once', 'Then choose it each time you apply. Only you, the employers you apply to and our team can open it.'),
      dash('applications', '#ghj-dash-panel .ghj-profile-card', 'Your applications', 'Every change by the employer is shown here with its date.'),
      dash('notifications', '#ghj-dash-panel .ghj-profile-card', 'Notices', 'We tell you here about applications, reviews and payments. Press one to open it.'),
      dash('settings', '#ghj-dash-panel [data-form="account"]', 'Your details', 'Add your name, choose whether we email you, or switch to an employer dashboard.'),
    ] },

    /* ── Employers ── */
    'post-job': { for: 'employer', name: 'Post a job', about: 'Fill in the form, choose a plan and send it to us.', pages: ['employer'], steps: [
      { view: 'employer', at: '#pj-company', title: 'Your company', text: 'Start here. The form has four short parts and is saved as you type.' },
      { view: 'employer', wait: 'Fill in this part and press Continue. The guide carries on in the next one.', at: '#pj-title', title: 'The job', text: 'Use a job title people search for. The job closes by itself after the last day to apply.' },
      { view: 'employer', wait: 'Fill in the job details and press Continue. The guide carries on with the description.', at: '#pj-description-guide', title: 'Describe the work', text: 'Write it yourself, or answer a few questions and we write it for you to correct. The requirements below work the same way.' },
      { view: 'employer', wait: 'Add the description and press Continue. The guide carries on with the plans.', at: '#job-plan-cards', title: 'Choose a plan', text: 'The cards show the price, the days and the number of job posts. Each account can post one job for free.' },
      { view: 'employer', at: '#submit-job-direct-btn, #submit-job-btn, #submit-job-gmail-btn', title: 'Send it', text: 'We check every job before it goes live. A free post goes straight to our team. A paid plan is paid first, then it is submitted.' },
      dash('jobs', '#ghj-dash-panel', 'Follow your job', 'See whether it is live, make changes, and open the list of people who applied.', { when: (w) => w.signedIn }),
    ] },
    hiring: { for: 'employer', name: 'Your dashboard', about: 'Jobs, applicants, company page and payments.', pages: ['dashboard'], steps: [
      signIn('Sign in first', 'Your dashboard is private, so it opens after you sign in.'),
      dash('overview', '#ghj-dash-panel .ghj-pf-stats', 'At a glance', 'Press a number to open that part.', { wait: 'Sign in to open your dashboard. The guide then carries on.' }),
      dash('jobs', '#ghj-dash-panel [data-view="employer"]', 'Your jobs', 'Each job you post is listed here with its status. This line shows how many posts you have left.'),
      dash('jobs', '#ghj-dash-panel [data-act="applicants"]', 'People who applied', 'Open their CVs, move each person to the next stage and add private notes. The candidate is told when the stage changes.'),
      dash('company', '#ghj-dash-panel [data-form="company"]', 'Your company page', 'Job seekers see this in the company directory. We check changes before they are shown.'),
      dash('payments', '#ghj-dash-panel .ghj-pf-plans', 'Plans and credits', 'Buy a plan here. Orders, receipts and the job posts you have left are on this page too.'),
      dash('notifications', '#ghj-dash-panel .ghj-profile-card', 'Notices', 'We tell you here about new applicants, reviews and payments. Press one to open it.'),
      dash('settings', '#ghj-dash-panel [data-form="account"]', 'Your details', 'Add your name, choose whether we email you, or switch to a job seeker dashboard.'),
    ] },
    'list-company': { for: 'employer', name: 'List your company', about: 'A page for your company in the directory.', pages: ['add-company'], steps: [
      { view: 'add-company', at: '#ac-name', title: 'Your company', text: 'Add the name, industry and place. Job seekers search by these.' },
      { view: 'add-company', wait: 'Fill in this part and press Continue. The guide carries on in the next one.', at: '#ac-desc-qa-btn', title: 'What you do', text: 'Write a short description, or answer a few questions and we write it for you to correct.' },
      { view: 'add-company', wait: 'Continue through the form. The guide carries on when you reach the plans.', at: '#company-plan-cards', title: 'Choose a plan', text: 'The cards show the price and how long you are listed. A logo, pictures and documents come with Premium.' },
      { view: 'add-company', at: '#submit-company-direct-btn, #submit-company-btn, #submit-company-email-btn', title: 'Send it', text: 'We check it before it is shown. A paid plan is paid first, then it is submitted.' },
      dash('company', '#ghj-dash-panel .ghj-pf-head', 'Your company page', 'Follow the review and change your details here.', { when: (w) => w.signedIn }),
    ] },
    'find-talent': { for: 'employer', name: 'Find people to hire', about: 'Search the talent board and write to someone.', pages: ['talent-board', 'talent-profile'], steps: [
      { view: 'talent-board', at: '#tb-keyword', title: 'Search for people', text: 'Search by name, profession or skill, or choose a field and availability.' },
      { view: 'talent-board', at: '#tb-profile-grid .tb-card', title: 'Open a profile', text: 'See the person’s experience, skills and work.' },
      { view: ['talent-board', 'talent-profile'], at: '#tp-profile-actions .jd-apply-btn-primary, #tb-profile-grid .tb-btn-contact', title: 'Write to them', text: 'Sign in and send a message. They receive it with your email address, so they can answer you.' },
    ] },
    changes: { for: 'employer', name: 'Change a listing', about: 'Ask us to correct something that is already posted.', pages: ['update-job', 'update-company', 'update-talent'], here: true, steps: [
      { view: ['update-job', 'update-company', 'update-talent'], at: '#upd-job-chip-grid, #upd-co-chip-grid, #upd-tal-chip-grid', title: 'What should change?', text: 'Choose only the parts you want to change. If you posted it from your account, it is quicker to edit it on your dashboard.' },
      { view: ['update-job', 'update-company', 'update-talent'], at: '#upd-job-submit-options, #upd-co-submit-options, #upd-tal-submit-options', title: 'Send the request', text: 'Our team makes the change after checking it. Nothing changes until then.' },
    ] },

    /* ── Administrators ── */
    review: { for: 'admin', name: 'Review new listings', about: 'Approve, ask for corrections or reject.', pages: ['admin'], steps: [
      admin('overview', '#ghj-admin-panel .ghj-pf-stats + .ghj-profile-card', 'Start here each day', 'Everything that needs a decision is in this list. Press a line to open it.'),
      admin('jobs', '#ghj-admin-panel [data-form="admin-filter"]', 'Find what is waiting', 'Choose Pending review and press Filter. Listings waiting for payment are not ready for you yet.'),
      admin('jobs', '#ghj-admin-panel [data-action="approve"]', 'Approve', 'Open Details and read everything first. Approving shows the listing on the website and tells the owner.'),
      admin('jobs', '#ghj-admin-panel [data-action="request-changes"]', 'Ask for corrections', 'Use this when something small is wrong. The owner sees your note, corrects it and sends it again. Reject is for listings we will not show.'),
      admin('companies', '#ghj-admin-panel', 'Companies', 'These are reviewed the same way. Set plan is only for a plan agreed outside the website.'),
      admin('talent', '#ghj-admin-panel', 'Talent profiles', 'Check that the person and their text look real before you approve.'),
    ] },
    'review-videos': { for: 'admin', name: 'Review Discover videos', about: 'Watch, approve and look after contributors.', pages: [], parts: ['discover'], steps: [
      admin('discover', '#ghj-admin-panel .disc-parts', 'Four parts', 'Review what people send, look after contributors, see the numbers, and change the topics.'),
      admin('discover', '#ghj-admin-panel [data-post]', 'Watch before you approve', 'Press Preview the video. Approve works after it has loaded, and the reward is counted by itself.'),
    ] },
    money: { for: 'admin', name: 'Payments and prices', about: 'Orders, credits, refunds and plan prices.', pages: [], parts: ['payments', 'credits'], steps: [
      admin('payments', '#ghj-admin-panel [data-form="admin-filter"]', 'Find an order', 'Online payments confirm themselves. Look here for orders with a problem and payments arranged on WhatsApp.'),
      admin('payments', '#ghj-admin-panel [data-action="confirm"]', 'Confirm a payment', 'Only after the money has arrived. It starts the plan and sends the waiting listing to review.'),
      admin('payments', '#ghj-admin-panel [data-action="refund"]', 'Record a refund', 'This only writes it down. Send the money back in ModemPay or your wallet yourself.'),
      admin('credits', '#ghj-admin-panel', 'Job posting credits', 'Shows who has posts left. To give or take credits, open the person under Users.'),
      admin('settings', '#ghj-admin-panel .ghj-pf-table', 'Prices and plans', 'A saved price is charged from then on, and the plan cards on the website follow it.'),
    ] },
    safety: { for: 'admin', name: 'People, reports and safety', about: 'Accounts, reports, sign-in and switches.', pages: [], parts: ['users', 'reports', 'service_requests', 'audit', 'settings'], steps: [
      admin('users', '#ghj-admin-panel [data-form="admin-filter"]', 'Find a person', 'Search by name or email. Make someone an administrator only if you trust them: they can see every account and payment.'),
      admin('reports', '#ghj-admin-panel', 'Reports', 'Visitors report scams and wrong information here. You can hide the listing while you decide.'),
      admin('service_requests', '#ghj-admin-panel', 'Requests', 'Changes to listings and social media requests arrive here. Mark each one when it is done.'),
      admin('audit', '#ghj-admin-panel', 'Activity log', 'Every administrator action is recorded, with who did it and when.'),
      admin('settings', '#ghj-mfa-card', 'Two-step sign-in', 'Protects this page if someone learns your password. Add a spare authenticator too.'),
      admin('settings', '#ghj-mfa-card + .ghj-profile-card', 'Switches', 'Each one changes the live website at once. Read the line before you change it.'),
    ] },
  };
  const NAMES = Object.keys(GUIDES);

  /* ════════════════ Who is asking ════════════════ */
  let who = { signedIn: false, admin: false, role: null };
  let knownUser;
  async function learn() {
    const P = window.GHJPlatform, uid = P && P.signedIn() ? currentUser.id : null;
    knownUser = uid;
    const next = { signedIn: !!uid, admin: false, role: GHJTour.state().role };
    if (uid) {
      try {
        const a = await P.account();
        next.admin = !!a.profile.is_admin;
        next.role = a.profile.account_type === 'employer' ? 'employer' : 'seeker';
      } catch (e) { /* offline: the general guides still work */ }
    }
    if (knownUser === uid) who = next;
  }
  const allowed = (g) => (g.for !== 'admin' || who.admin) && (!g.when || g.when(who));
  const say = (v) => (typeof v === 'function' ? v(who) : v);

  /* ════════════════ Looking at the page ════════════════ */
  function shown(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  }
  const onPage = (s) => [].concat(s.view).includes(page()) && (!s.part || !!$('#view-' + s.view + ' .ghj-pf-tab.active[data-tab="' + s.part + '"]'));
  /** The long forms are divided into short parts by code that may still be downloading. Waits up to five seconds for it. */
  let early = 0;
  const undivided = () => early < 25 && ['#post-job-form', '#add-company-form', '#tp-page-form'].some((f) => shown($(f)) && !$(f).matches('[data-steps]') && !$('[data-steps]', $(f)));
  function target(s) {
    if (!onPage(s) || undivided()) return null;
    for (const sel of s.at.split(', ')) {
      const el = [...document.querySelectorAll(sel)].find(shown);
      if (el && !el.querySelector('[role="status"][aria-label="Loading"]')) return el;
    }
    return null;
  }
  /** A window, menu or panel of the site is open over the page: the guide steps aside until it closes. */
  function covered() {
    return [...document.querySelectorAll('[aria-modal="true"], dialog[open], #mobile-drawer.open, #customizer-panel.open, #ss-bookmarks-panel.open, .tb-modal-backdrop.tb-open')]
      .some((el) => shown(el) && getComputedStyle(el).opacity !== '0');
  }
  /** Calls back when `find` returns something; gives up quietly after twenty seconds. */
  function until(find, then, left = 200) {
    const el = find();
    if (el) then(el); else if (left) setTimeout(() => until(find, then, left - 1), 100);
  }

  /* ════════════════ The guide that is open ════════════════ */
  let now = null;      // { id, i, mode: 'step' | 'wait' | 'away' | 'moving' }
  let ui = null, clock = null, opener = null;
  const steps = () => GUIDES[now.id].steps;
  const applies = (s) => !s.when || s.when(who);
  const list = () => steps().map((s, i) => i).filter((i) => applies(steps()[i]));
  const track = (name, more) => GHJAnalytics.track(name, Object.assign({ guide: now.id }, more));

  async function start(id, from) {
    const g = GUIDES[id];
    if (!g) return;
    const before = document.activeElement;
    await learn();
    if (!allowed(g)) { open(); return; }
    if (now) stop();
    early = 0;
    opener = before;
    now = { id, i: 0, mode: 'moving', focus: true };
    draw();
    // Asked for on one of its own pages: begin with what is on screen, so a half-filled form is not left. Otherwise at the beginning.
    const top = from === 'again' || (from !== 'page' && ['dashboard', 'admin'].includes(page()));
    const first = top ? -1 : list().find((i) => target(steps()[i]));
    GHJTour.remember(id);
    track('tour_started', { from: from || 'list' });
    if (first >= 0) show(first); else go(list()[0]);
    clock = setInterval(tick, 200);
  }
  async function resume(id, quiet) {
    const at = GHJTour.state().at;
    await learn();
    if (!GUIDES[id] || !allowed(GUIDES[id])) { GHJTour.remember(null); return; }
    if (now) stop();
    const i = at && at.guide === id && at.step < GUIDES[id].steps.length ? at.step : 0;
    now = { id, i, mode: quiet ? 'away' : 'moving', focus: !quiet, quiet };   // quiet: after a reload, only its Continue button opens it
    draw();
    GHJTour.remember(id);
    if (quiet) paint(); else carry(applies(steps()[i]) ? i : list().find((n) => n > i) || list()[0]);
    clock = setInterval(tick, 200);
  }

  /** Goes to step i: at once if it is on screen, otherwise by opening its page. */
  function go(i) {
    const s = steps()[i];
    Object.assign(now, { i, tries: 0, idle: 0 });
    if (target(s)) { show(i); return; }
    if (reveal(s)) { now.mode = 'moving'; return; }
    if (s.wait && !s.open) { now.mode = 'wait'; now.focus = false; paint(); return; }
    now.mode = 'moving';
    if (s.open) s.open();
    else if (!onPage(s)) showView([].concat(s.view)[0]);
    paint();
  }
  /** Pages that show nothing until something was chosen or made: opening them empty helps nobody. */
  const FILLED = {
    'job-details': () => !!$('#jd-page-title')?.textContent.trim(),
    preview: () => !!(loadData('cvData') || {}).name,
    'interview-prep': () => !!$('#ip-start-btn, #iam-wrap'),
    'talent-profile': () => false,
  };
  /** Continue: opens the page of step i first, or goes back to the last step whose page has something to show. */
  function carry(i) {
    const w = steps()[i];
    if (w.wait && !w.open && now.view && !onPage(w) && page() !== now.view && ![].concat(w.view).includes(now.view)) {   // what it waits for is done on the page before
      showView(now.view); Object.assign(now, { i, mode: 'wait', focus: false }); paint(); return;
    }
    const viewOf = (n) => { const all = [].concat(steps()[n].view); return all.includes(now.view) ? now.view : all[0]; };
    const j = [i, ...list().filter((n) => n < i).reverse()].find((n) => onPage(steps()[n]) || !FILLED[viewOf(n)] || FILLED[viewOf(n)]());
    if (j === undefined) { stop(true); open(); return; }
    const s = steps()[j];
    if (!onPage(s) && !s.open) { Object.assign(now, { i: j, tries: 0, idle: 0, mode: 'moving' }); now.view = viewOf(j); showView(now.view); paint(); } else go(j);
  }
  /** An earlier part of a long form: its own numbered button opens it. */
  function reveal(s) {
    if (!onPage(s)) return false;
    const box = s.at.split(', ').map((q) => $(q)).filter(Boolean).map((el) => el.closest('[data-steps] .step')).find((b) => b && b.hidden);
    if (!box) return false;
    const form = box.closest('[data-steps]'), parts = [...form.querySelectorAll('.step')];
    if (parts.indexOf(box) > parts.findIndex((b) => !b.hidden)) return false;    // forwards is the person's own work
    form.querySelectorAll('.steps-bar button')[parts.indexOf(box)].click();
    return true;
  }
  function show(i) {
    Object.assign(now, { i, mode: 'step', gone: 0, settle: 10, view: page() });
    GHJTour.update((d) => { d.at = { guide: now.id, step: i }; });
    paint();
    bringIntoView(target(steps()[i]));
  }
  const nextOf = () => list().find((i) => i > now.i);
  const prevOf = () => list().filter((i) => i < now.i).pop();
  function next() {
    now.focus = true;
    const i = nextOf();
    if (i === undefined) finish(); else go(i);
  }
  function back() { now.focus = true; const i = prevOf(); if (i !== undefined) go(i); }

  function finish() {
    const id = now.id;
    track('tour_completed');
    GHJTour.update((d) => { d.done = [...new Set([...d.done, id])]; d.at = null; });
    stop(true);
    toast('That is the end of this guide. You find all of them under Guides in the menu.', 'success', 5000);
  }
  function skip() {
    const id = now.id;
    track('tour_skipped', { step: now.i + 1 });
    GHJTour.update((d) => { d.away = [...new Set([...d.away, id])]; d.at = null; });
    stop(true);
  }
  /** Closed for now: the place is kept, and Guides offers to continue. */
  function close() {
    track('tour_closed', { step: now.i + 1 });
    GHJTour.update((d) => { d.at = { guide: now.id, step: now.i }; });
    stop(true);
  }
  function stop(byPerson) {
    clearInterval(clock);
    const focusHere = byPerson && ui && ui.card.contains(document.activeElement);
    if (ui) { ui.card.remove(); ui.ring.remove(); ui.live.remove(); ui = null; }
    now = null;
    if (byPerson) GHJTour.remember(null);
    document.querySelectorAll('.ghj-guide-offer').forEach((o) => { const b = $('[data-guide-start]', o), d = GHJTour.state(); if (b && (d.done.includes(b.dataset.guideStart) || d.away.includes(b.dataset.guideStart))) o.remove(); });
    if (focusHere && opener && shown(opener)) opener.focus({ preventScroll: true });
  }

  /** Five times a second: keep pointing at the right thing, and follow what the person does. */
  function tick() {
    if (!now) return;
    const P = window.GHJPlatform;
    if ((P && P.signedIn() ? currentUser.id : null) !== knownUser) learn().then(() => now && paint());
    const hide = covered();
    ui.card.hidden = hide;
    ui.ring.hidden = hide || now.mode !== 'step';
    if (hide) return;
    if (undivided()) early++;
    const s = steps()[now.i], el = applies(s) ? target(s) : null;
    if (now.mode === 'step') {
      if (el) {
        now.gone = 0;
        // Pages often still move just after opening. Until the person scrolls, make sure it ends up on the screen.
        if (now.settle && now.settle--) { if (now.y === scrollY) bringIntoView(el); now.y = scrollY; }
        place(el);
        return;
      }
      if (++now.gone < 4) return;          // a page or list being redrawn
      const i = found();
      if (i !== undefined) { show(i); return; }
      const n = nextOf();
      if (onPage(s) && n !== undefined && steps()[n].wait) { now.i = n; now.mode = 'wait'; } else { now.mode = 'away'; now.left = true; }
      paint();
      return;
    }
    if (el && (now.mode !== 'away' || now.left)) { show(now.i); return; }
    // Waiting, but the person went somewhere else: only "Continue" is left.
    if (now.mode === 'wait' && now.view && page() !== now.view && ![].concat(s.view).includes(page())) { now.mode = 'away'; now.left = true; paint(); return; }
    if (now.mode === 'away' && !now.quiet && !onPage(s)) now.left = true;     // coming back to the page brings the guide back
    if (now.mode !== 'moving') {
      const i = found();
      if (i !== undefined && i > now.i && (now.mode === 'wait' || now.left)) { show(i); return; }
      place();
      return;
    }
    // Next was pressed. Pages and lists take a moment; what never comes is passed over.
    const view = $('#view-' + page());
    const busy = ![].concat(s.view).includes(page()) || !view.innerText.trim() || undivided() || (s.part && !s.wait && !onPage(s)) || $('[role="status"][aria-label="Loading"]', view);
    now.tries = (now.tries || 0) + 1;
    now.idle = busy ? 0 : (now.idle || 0) + 1;   // only the time after everything has loaded counts against a step
    if (now.tries < 100 && now.idle < 7) { place(); return; }
    if (s.wait && (!onPage(s) || !s.open)) { now.mode = 'wait'; now.focus = false; paint(); return; }
    const i = nextOf();
    if (i === undefined) finish(); else go(i);
  }
  /** Another step of this guide that is on the screen now: the nearest one ahead, or the nearest one behind. */
  function found() {
    const on = list().filter((i) => i !== now.i && target(steps()[i]));
    return on.find((i) => i > now.i) ?? on.pop();
  }

  /* ════════════════ Drawing ════════════════ */
  function draw() {
    const card = document.createElement('section'), ring = document.createElement('div');
    card.className = 'ghj-guide-card'; card.tabIndex = -1; card.setAttribute('role', 'region');
    card.setAttribute('aria-labelledby', 'ghj-guide-step'); card.setAttribute('aria-describedby', 'ghj-guide-text');
    ring.className = 'ghj-guide-ring'; ring.setAttribute('aria-hidden', 'true'); ring.hidden = true;
    card.addEventListener('click', (e) => {
      const b = e.target.closest('[data-g]');
      if (b) ({ next, back, skip, close, look, continue: carryOn })[b.dataset.g]();
    });
    const live = document.createElement('div');
    live.className = 'ghj-guide-live'; live.setAttribute('aria-live', 'polite');
    document.body.append(ring, card, live);
    ui = { card, ring, live };
  }
  /** From "Continue": back to the step, opening its page if needed. */
  function carryOn() { now.focus = true; now.left = false; now.quiet = false; carry(now.i); }
  function look() {
    const el = target(steps()[now.i]);
    if (!el) return;
    const f = el.matches('a,button,input,select,textarea') ? el : el.querySelector('a,button,input,select,textarea,[tabindex]');
    if (f) f.focus();
  }

  const CROSS = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  const closeButton = '<button type="button" class="icon-btn" data-g="close" aria-label="Close and continue later" title="Close and continue later">' + CROSS + '</button>';
  function paint() {
    if (!ui) return;
    const s = steps()[now.i], all = list(), n = Math.max(0, all.indexOf(now.i)), g = GUIDES[now.id];
    const count = (n + 1) + ' of ' + all.length;
    ui.card.dataset.mode = now.mode;
    ui.ring.classList.remove('quiet');
    if (now.mode === 'step') {
      const last = nextOf() === undefined;
      ui.card.innerHTML = '<div class="ghj-guide-bar" style="--v:' + ((n + 1) / all.length).toFixed(3) + '"></div>' +
        '<div class="ghj-guide-head"><span>' + g.name + ' · ' + count + '</span>' + closeButton + '</div>' +
        '<h2 id="ghj-guide-step">' + say(s.title) + '</h2><p id="ghj-guide-text">' + say(s.text) + '</p>' +
        '<button type="button" class="ghj-guide-look" data-g="look">Go to the highlighted part</button>' +
        '<div class="ghj-guide-foot">' + (last ? '' : '<button type="button" class="ghj-guide-skip" data-g="skip">Skip guide</button>') +
        (n > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-g="back">Back</button>' : '') +
        '<button type="button" class="btn btn-gold btn-sm" data-g="next">' + (last ? 'Done' : 'Next') + '</button></div>';
    } else {
      const text = now.mode === 'wait' ? s.wait : now.mode === 'moving' ? 'Opening…' : g.name + ' · ' + count;
      ui.card.innerHTML = '<p id="ghj-guide-step">' + text + '</p>' +
        (now.mode === 'away' ? '<button type="button" class="btn btn-gold btn-sm" data-g="continue">Continue</button>' : '') + closeButton;
    }
    if (now.focus && now.mode === 'step') { now.focus = false; ui.card.hidden = false; ui.card.focus({ preventScroll: true }); }
    else ui.live.textContent = now.mode === 'step' ? say(s.title) + '. ' + say(s.text) : now.mode === 'wait' ? s.wait : '';   // read aloud, without taking the person out of a field
    ui.ring.hidden = now.mode !== 'step';
    place(now.mode === 'step' ? target(s) : null);
  }

  const phone = () => innerWidth <= 768;
  /** The space the guide may use: under the site's bar, above whatever is fixed to the bottom. */
  function room() {
    const nav = $('#navbar').getBoundingClientRect();
    let floor = innerHeight;
    document.querySelectorAll('#tabbar, .steps-nav, .jd-page-actions, .wizard-nav, .builder-nav, .cl-builder-footer, #cookie-banner').forEach((b) => {
      if (!shown(b)) return;
      const r = b.getBoundingClientRect(), pos = getComputedStyle(b).position;
      if ((pos === 'fixed' || pos === 'sticky') && r.bottom > floor - 90 && r.top < floor && r.top > innerHeight / 2) floor = r.top;
    });
    return { top: Math.max(0, nav.bottom) + 12, bottom: floor - 12 };
  }
  function bringIntoView(el) {
    if (!el) return;
    // Rows and panels that scroll by themselves (tabs on a phone, the letter form) first, then the page.
    for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
      const css = getComputedStyle(box), e = el.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (/auto|scroll/.test(css.overflowX) && box.scrollWidth > box.clientWidth && (e.left < b.left || e.right > b.right)) box.scrollLeft += e.left - b.left - Math.max(8, (b.width - e.width) / 2);
      if (/auto|scroll/.test(css.overflowY) && box.scrollHeight > box.clientHeight && (e.top < b.top || e.bottom > b.bottom)) box.scrollTop += e.top - b.top - Math.max(8, (b.height - e.height) / 3);
    }
    const r = el.getBoundingClientRect(), space = room(), h = ui.card.offsetHeight;
    const bottom = phone() ? space.bottom - h - 16 : space.bottom;
    if (r.top >= space.top && r.bottom <= bottom) return;
    const free = bottom - space.top;
    const y = r.top - space.top - Math.max(8, (free - r.height) / (phone() ? 2 : 3));
    window.scrollBy({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function place(el) {
    if (!ui) return;
    const { card, ring } = ui, space = room(), w = card.offsetWidth, h = card.offsetHeight;
    let x = phone() ? (innerWidth - w) / 2 : 24, y = space.bottom - h;
    if (el) {
      const r = el.getBoundingClientRect(), top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight);
      Object.assign(ring.style, { top: r.top - 6 + 'px', left: r.left - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
      if (phone()) {
        // Along the bottom, unless that hides what it is about.
        if (r.bottom > y && r.top > space.top + h + 16) y = Math.min(y, r.top - h - 16);
      } else {
        const clampX = (v) => Math.min(Math.max(16, v), innerWidth - w - 16), clampY = (v) => Math.min(Math.max(space.top, v), space.bottom - h);
        const spots = [[r.left, r.bottom + 18], [r.left, r.top - h - 18], [r.right + 18, top], [r.left - w - 18, top], [r.right - w - 16, bottom - h - 16]]
          .map(([a, b]) => { const p = [clampX(a), clampY(b)];
            const over = Math.max(0, Math.min(p[0] + w, r.right) - Math.max(p[0], r.left)) * Math.max(0, Math.min(p[1] + h, r.bottom) - Math.max(p[1], r.top));
            return [over, p]; });
        [x, y] = (spots.find((q) => q[0] === 0) || spots.reduce((a, b) => (b[0] < a[0] ? b : a)))[1];
      }
    }
    card.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(Math.max(8, y)) + 'px)';
  }
  addEventListener('scroll', () => { if (now && ui) place(now.mode === 'step' ? target(steps()[now.i]) : null); }, { passive: true, capture: true });
  addEventListener('resize', () => { if (now && ui) place(now.mode === 'step' ? target(steps()[now.i]) : null); }, { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && now && !covered() && !e.defaultPrevented) close(); });
  ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach((t) => addEventListener(t, () => { if (now) now.settle = 0; }, { passive: true }));
  // Once the person starts working, the page is no longer dimmed.
  ['pointerdown', 'focusin', 'input'].forEach((t) => addEventListener(t, (e) => {
    if (now && ui && !(e.target.closest && e.target.closest('.ghj-guide-card'))) ui.ring.classList.add('quiet');
  }, { passive: true }));

  /* ════════════════ The list of guides ════════════════ */
  const GROUPS = { admin: 'For administrators', seeker: 'Looking for work', employer: 'Hiring', all: 'The website' };
  function forPage() {
    const part = page() === 'admin' && who.admin && $('#view-admin .ghj-pf-tab.active');
    const byPart = part && NAMES.find((id) => (GUIDES[id].parts || []).includes(part.dataset.tab));
    if (byPart) return byPart;
    const mine = NAMES.filter((id) => allowed(GUIDES[id]) && GUIDES[id].pages.includes(page()));
    return mine.find((id) => GUIDES[id].for === who.role) || mine[0];
  }
  async function here() {
    await learn();
    const id = forPage();
    if (id) start(id, 'page'); else open();
  }
  async function open() {
    await learn();
    let box = $('#ghj-guides');
    if (!box) {
      box = document.createElement('dialog');
      box.id = 'ghj-guides'; box.className = 'ghj-guides'; box.setAttribute('aria-labelledby', 'ghj-guides-title');
      box.addEventListener('click', (e) => {
        if (e.target === box) { box.close(); return; }
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.role) { GHJTour.update((d) => { d.role = b.dataset.role; }); fill(box, b.dataset.role); $('[data-role="' + b.dataset.role + '"]', box).focus(); return; }
        box.close();
        if (b.dataset.run) start(b.dataset.run, b.dataset.how);
        if (b.dataset.resume) resume(b.dataset.resume);
      });
      document.body.append(box);
    }
    fill(box, who.role || 'seeker');
    if (!box.open) box.showModal();
  }
  function fill(box, role) {
    const d = GHJTour.state(), at = now ? { guide: now.id, step: now.i } : d.at, pageId = forPage();
    const row = (id) => {
      const g = GUIDES[id], going = at && at.guide === id;
      return '<li><div><h4>' + g.name + '</h4><p>' + g.about + '</p></div><div class="ghj-guides-go">' +
        (going ? '<button type="button" class="btn btn-gold btn-sm" data-resume="' + id + '" aria-label="Continue: ' + g.name + '">Continue</button>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm" data-run="' + id + '" data-how="' + (going || d.done.includes(id) ? 'again' : 'list') + '" aria-label="' + (going || d.done.includes(id) ? 'Start again: ' : 'Start: ') + g.name + '">' + (going || d.done.includes(id) ? 'Start again' : 'Start') + '</button>' +
        (d.done.includes(id) ? '<span class="ghj-guides-done">Finished</span>' : '') + '</div></li>';
    };
    const group = (key) => {
      const own = NAMES.filter((id) => GUIDES[id].for === key && allowed(GUIDES[id]) && (!GUIDES[id].here || GUIDES[id].pages.includes(page())));
      return own.length ? '<h3>' + GROUPS[key] + '</h3><ul>' + own.map(row).join('') + '</ul>' : '';
    };
    box.innerHTML = '<div class="ghj-guides-in"><header><div><h2 id="ghj-guides-title">Guides</h2><p>Short, step-by-step help on the page itself. Stop at any time and continue later.</p></div>' +
      '<button type="button" class="icon-btn" aria-label="Close">' + CROSS + '</button></header>' +
      (pageId ? '<button type="button" class="btn btn-gold btn-full" data-run="' + pageId + '" data-how="page">Show me how this page works</button>' : '') +
      (who.admin ? group('admin') : '') +
      '<div class="ghj-guides-role" role="group" aria-label="Which guides">' + ['seeker', 'employer'].map((r) => '<button type="button" data-role="' + r + '" aria-pressed="' + (r === role) + '">' + GROUPS[r] + '</button>').join('') + '</div>' +
      group(role).replace(/<h3>.*?<\/h3>/, '') + group('all') + '</div>';
  }

  return { start, here, open, comeBack: (id) => { if (!now) resume(id, true); }, isActive: () => !!now,
    stepId: () => (now ? now.id + ':' + now.i + ':' + now.mode : null), GUIDES };
})();
