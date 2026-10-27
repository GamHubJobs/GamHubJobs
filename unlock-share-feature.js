/* ============================================================
   GAMHUB JOBS — WHATSAPP "UNLOCK BY SHARING" FEATURE
   v3 — All bugs fixed:
     1. Share gate works correctly for CV + Cover Letter downloads
     2. Free download counter properly decrements (localStorage fallback)
     3. PDF export waits long enough + uses a clean off-screen clone
     4. Employer free listing respects the same share gate
   ============================================================ */

/* ============================================================
   SHARE UNLOCK — CONSTANTS & STATE
   ============================================================ */
const SHARE_UNLOCK_KEY       = 'ghj_share_unlock_count';
const SHARE_UNLOCK_GOAL      = 5;

const GHJ_SHARE_MESSAGE_MAX_LEN = 700;
const GHJ_SHARE_FALLBACK_COMPANY = 'A reputable company';

/* Fallback used only if no job listings are available at all
   (e.g. JOB_LISTINGS failed to load). Keeps the share button working. */
const GHJ_SHARE_FALLBACK_MESSAGE =
  '🇬🇲 *GamHub Jobs* — Gambia\'s #1 Career Platform!\n\n' +
  '📄 Build a professional CV in 3 minutes\n' +
  '✍️ Generate tailored cover letters with AI\n' +
  '🔍 Search verified jobs across The Gambia\n' +
  '🏢 Employers can post jobs FREE\n\n' +
  'It\'s 100% free to start 👇\n' +
  'https://gamhubjobs.com';

/* ─── random active-job share message ─── */

/**
 * A job is "active" if it has no deadline (open-ended) or its
 * deadline hasn't passed yet. Falls back to treating all jobs as
 * active if none qualify, so the share feature never breaks on
 * stale demo data.
 */
function ghjGetActiveJobs() {
  if (typeof JOB_LISTINGS === 'undefined' || !Array.isArray(JOB_LISTINGS) || !JOB_LISTINGS.length) {
    return [];
  }
  const today = new Date();
  const stillOpen = JOB_LISTINGS.filter(job => {
    if (!job.deadline) return true;
    const parsed = new Date(job.deadline);
    if (isNaN(parsed)) return true;
    return parsed >= today;
  });
  return stillOpen.length ? stillOpen : JOB_LISTINGS;
}

function ghjPickRandomJob() {
  const pool = ghjGetActiveJobs();
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Deep link straight to the specific job post (never the homepage). */
function ghjBuildJobDeepLink(job) {
  return (typeof GHJRouter !== 'undefined')
    ? GHJRouter.getEntityUrl('job', job.id)
    : window.location.origin + '/job/' + encodeURIComponent(job.id);
}

/** Short 1–3 sentence highlight pulled from the job's own description. */
function ghjBuildJobSummary(job) {
  const raw = (job.description || '').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const sentences = raw.match(/[^.!?]+[.!?]+/g) || [raw];
  let summary = sentences.slice(0, 2).join(' ').trim();
  if (summary.length > 220) {
    summary = summary.slice(0, 217).trim() + '…';
  }
  return summary;
}

/** Builds the "{Company} is hiring a {Title}..." advertisement for one job. */
function ghjBuildJobShareMessage(job) {
  const company  = (job.company && job.company.trim() && !/^confidential$/i.test(job.company.trim()))
    ? job.company.trim()
    : GHJ_SHARE_FALLBACK_COMPANY;
  const title    = job.title || 'a new role';
  const location = job.location || 'The Gambia';
  const salary   = job.salary && job.salary.trim() ? job.salary.trim() : 'Not disclosed';
  const summary  = ghjBuildJobSummary(job);
  const link     = ghjBuildJobDeepLink(job);

  let msg =
    `${company} is hiring a ${title} in ${location}.\n` +
    `Salary: ${salary}\n`;

  if (summary) msg += `${summary}\n`;

  if (job.deadline && job.deadline.trim()) {
    msg += `Apply before ${job.deadline.trim()}.\n`;
  }

  msg += `\nFor more information, visit:\n${link}`;

  if (msg.length > GHJ_SHARE_MESSAGE_MAX_LEN) {
    const overflow = msg.length - GHJ_SHARE_MESSAGE_MAX_LEN;
    const trimmedSummary = summary.slice(0, Math.max(0, summary.length - overflow - 1)).trim() + '…';
    msg =
      `${company} is hiring a ${title} in ${location}.\n` +
      `Salary: ${salary}\n` +
      (trimmedSummary && trimmedSummary !== '…' ? `${trimmedSummary}\n` : '') +
      (job.deadline && job.deadline.trim() ? `Apply before ${job.deadline.trim()}.\n` : '') +
      `\nFor more information, visit:\n${link}`;
  }

  // Reuses the CV/Cover Letter CTA appender already defined in script.js
  // (loaded before this file) so every job shared here — including via
  // the "Unlock Your Free CV/Cover Letter" WhatsApp-share modal — gets
  // the same two application-prep CTAs as the "Share this job" button.
  return (typeof ghjAppendJobShareCTAs === 'function') ? ghjAppendJobShareCTAs(msg) : msg;
}

/** Generates a new random job advertisement each time it's called. */
function ghjGenerateShareMessage() {
  const job = ghjPickRandomJob();
  if (!job) return GHJ_SHARE_FALLBACK_MESSAGE;
  return ghjBuildJobShareMessage(job);
}

/* ─── share-count helpers ─── */
function getShareCount() {
  return parseInt(localStorage.getItem(SHARE_UNLOCK_KEY) || '0', 10);
}
function incrementShareCount() {
  const next = getShareCount() + 1;
  localStorage.setItem(SHARE_UNLOCK_KEY, String(next));
  return next;
}

/* ============================================================
   BUG FIX — isShareUnlocked
   Previous version reset count to 0 inside the check itself,
   meaning a second call (e.g. from the proceed callback) always
   returned false. Now the reset only happens once, gated by a
   one-shot flag stored in sessionStorage so it survives the
   callback chain within the same page session.
   ============================================================ */
const UNLOCK_USED_KEY = 'ghj_share_unlock_used';

function consumeShareUnlock() {
  const count = getShareCount();
  if (count > 0 && count % SHARE_UNLOCK_GOAL === 0) {
    localStorage.setItem(SHARE_UNLOCK_KEY, '0');
    sessionStorage.setItem(UNLOCK_USED_KEY, '1');
    return true;
  }
  return false;
}

function isShareUnlockPending() {
  // returns true if the user already triggered the unlock in this session
  // (i.e. they clicked "proceed" after completing 5 shares)
  return sessionStorage.getItem(UNLOCK_USED_KEY) === '1';
}

function clearSessionUnlock() {
  sessionStorage.removeItem(UNLOCK_USED_KEY);
}

/* ============================================================
   SHOW UNLOCK MODAL
   ============================================================ */
function showUnlockModal(type, onUnlock) {
  // If already unlocked in this session → run callback immediately
  if (isShareUnlockPending()) {
    clearSessionUnlock();
    if (typeof onUnlock === 'function') onUnlock();
    return;
  }
  // If share count just reached the goal (before any reset) → unlock
  if (consumeShareUnlock()) {
    if (typeof onUnlock === 'function') onUnlock();
    return;
  }

  document.getElementById('ghj-unlock-overlay')?.remove();

  trackShareUnlockStarted(type);

  const typeConfig = {
    cv: {
      icon: '📄',
      title: 'Unlock Your Free CV Download',
      subtitle: 'Share GamHub Jobs with friends on WhatsApp to unlock your free CV PDF.',
      benefit: 'Your CV PDF — Free',
      benefitSub: 'Unlocks after 5 WhatsApp shares',
      proceedLabel: 'Download My CV PDF →',
    },
    coverletter: {
      icon: '✉️',
      title: 'Unlock Your Free Cover Letter',
      subtitle: 'Share GamHub Jobs with your network to unlock your free Cover Letter PDF.',
      benefit: 'Your Cover Letter PDF — Free',
      benefitSub: 'Unlocks after 5 WhatsApp shares',
      proceedLabel: 'Download My Cover Letter →',
    },
    job: {
      icon: '🚀',
      title: 'Submit Your Job Listing',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to publish your job listing.',
      benefit: 'Job Listing — Live within 24hrs',
      benefitSub: 'Submits after 5 WhatsApp shares',
      proceedLabel: 'Submit My Job Listing →',
    },
    company: {
      icon: '🏢',
      title: 'Submit Your Company Listing',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to publish your company listing.',
      benefit: 'Company Listing — Live within 24hrs',
      benefitSub: 'Submits after 5 WhatsApp shares',
      proceedLabel: 'Submit My Company Listing →',
    },
    talent: {
      icon: '🌟',
      title: 'Post Your Profile',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to publish your talent profile.',
      benefit: 'Talent Profile — Visible to employers',
      benefitSub: 'Posts after 5 WhatsApp shares',
      proceedLabel: 'Post My Profile →',
    },
    'update-company': {
      icon: '✏️',
      title: 'Unlock Your Company Update Request',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to send your company update request.',
      benefit: 'Company Update — Reviewed by our team',
      benefitSub: 'Sends after 5 WhatsApp shares',
      proceedLabel: 'Send My Update Request →',
    },
    'update-job': {
      icon: '✏️',
      title: 'Unlock Your Job Update Request',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to send your job listing update request.',
      benefit: 'Job Update — Reviewed by our team',
      benefitSub: 'Sends after 5 WhatsApp shares',
      proceedLabel: 'Send My Update Request →',
    },
    'update-talent': {
      icon: '✏️',
      title: 'Unlock Your Profile Update Request',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to send your profile update request.',
      benefit: 'Profile Update — Reviewed by our team',
      benefitSub: 'Sends after 5 WhatsApp shares',
      proceedLabel: 'Send My Update Request →',
    },
  };

  const cfg          = typeConfig[type] || typeConfig.cv;
  const currentCount = getShareCount();

  const overlay = document.createElement('div');
  overlay.id    = 'ghj-unlock-overlay';
  overlay.innerHTML = `
    <div class="ghj-unlock-backdrop" id="ghj-unlock-backdrop"></div>
    <div class="ghj-unlock-modal" id="ghj-unlock-modal" role="dialog"
         aria-modal="true" aria-labelledby="ghj-unlock-title">

      <button class="ghj-unlock-close" id="ghj-unlock-close" aria-label="Close">✕</button>

      <div class="ghj-unlock-icon-wrap">
        <div class="ghj-unlock-icon">${cfg.icon}</div>
        <div class="ghj-unlock-icon-ring"></div>
      </div>

      <h2 class="ghj-unlock-title" id="ghj-unlock-title">${cfg.title}</h2>
      <p  class="ghj-unlock-sub">${cfg.subtitle}</p>

      <div class="ghj-unlock-benefit">
        <span class="ghj-unlock-benefit-label">🎁 ${cfg.benefit}</span>
        <span class="ghj-unlock-benefit-sub">${cfg.benefitSub}</span>
      </div>

      <div class="ghj-unlock-progress-wrap">
        <div class="ghj-unlock-progress-header">
          <span class="ghj-unlock-progress-label">Share Progress</span>
          <span class="ghj-unlock-progress-count" id="ghj-unlock-count">
            ${currentCount}/${SHARE_UNLOCK_GOAL} shares
          </span>
        </div>
        <div class="ghj-unlock-track"
             role="progressbar"
             aria-valuemin="0"
             aria-valuemax="${SHARE_UNLOCK_GOAL}"
             aria-valuenow="${currentCount}"
             id="ghj-unlock-track">
          <div class="ghj-unlock-fill" id="ghj-unlock-fill"
               style="width:${(currentCount / SHARE_UNLOCK_GOAL) * 100}%"></div>
          ${Array.from({length: SHARE_UNLOCK_GOAL}, (_, i) => `
            <div class="ghj-unlock-pip ${i < currentCount ? 'done' : ''}"
                 style="left:${((i + 1) / SHARE_UNLOCK_GOAL) * 100}%"></div>
          `).join('')}
        </div>
        <div class="ghj-unlock-steps">
          ${Array.from({length: SHARE_UNLOCK_GOAL}, (_, i) => `
            <div class="ghj-unlock-step ${i < currentCount ? 'done' : ''}">
              ${i < currentCount ? '✓' : i + 1}
            </div>
          `).join('')}
        </div>
      </div>

      <button class="ghj-unlock-share-btn" id="ghj-unlock-share-btn">
        <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M16 2C8.28 2 2 8.28 2 16c0 2.46.66 4.77 1.8 6.77L2 30l7.43-1.75A13.93
            13.93 0 0 0 16 30c7.72 0 14-6.28 14-14S23.72 2 16 2zm0 25.5a11.44 11.44 0
            1 1-5.83-1.6l-.42-.25-4.3 1.01 1.04-4.2-.28-.44A11.5 11.5 0 1 1 16
            27.5zm6.35-8.6c-.35-.17-2.06-1.02-2.38-1.13-.32-.12-.55-.17-.78.17-.23.35-.9
            1.13-1.1 1.36-.2.23-.4.26-.75.09-.35-.17-1.48-.55-2.82-1.74-1.04-.93-1.75-2.08
            -1.95-2.43-.2-.35-.02-.54.15-.71.16-.16.35-.4.52-.6.17-.2.23-.35.35-.58.12-.23
            .06-.43-.03-.6-.09-.17-.78-1.88-1.07-2.57-.28-.67-.67-.58-.78-.59h-.67c-.23
            0-.6.09-.91.43-.32.35-1.2 1.17-1.2 2.85s1.23 3.3 1.4 3.53c.17.23 2.42 3.7
            5.86 5.19.82.35 1.46.56 1.96.72.82.26 1.57.22 2.16.13.66-.1 2.06-.84
            2.35-1.66.29-.81.29-1.51.2-1.66-.08-.14-.31-.23-.66-.4z"/>
        </svg>
        Share on WhatsApp
        <span class="ghj-unlock-share-hint" id="ghj-unlock-share-hint">
          ${SHARE_UNLOCK_GOAL - currentCount} more share${(SHARE_UNLOCK_GOAL - currentCount) === 1 ? '' : 's'} to unlock
        </span>
      </button>

      <div class="ghj-unlock-complete" id="ghj-unlock-complete" style="display:none">
        <div class="ghj-unlock-complete-icon">🎉</div>
        <h3>Unlocked! You're amazing.</h3>
        <p>Thank you for sharing GamHub Jobs with The Gambia!</p>
        <button class="ghj-unlock-proceed-btn" id="ghj-unlock-proceed-btn">
          ✦ ${cfg.proceedLabel}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add('visible')));
  document.body.style.overflow = 'hidden';

  document.getElementById('ghj-unlock-close')
    .addEventListener('click', () => closeUnlockModal());
  document.getElementById('ghj-unlock-backdrop')
    .addEventListener('click', () => closeUnlockModal());
  document.getElementById('ghj-unlock-share-btn')
    .addEventListener('click', () => handleUnlockShare(type, onUnlock));

  // The proceed button is rendered hidden; it gets wired up in triggerUnlockSuccess
}

/* ============================================================
   HANDLE SHARE CLICK
   ============================================================ */
function handleUnlockShare(type, onUnlock) {
  const encoded = encodeURIComponent(ghjGenerateShareMessage());
  window.open('https://wa.me/?text=' + encoded, '_blank', 'noopener,noreferrer');

  const newCount = incrementShareCount();
  updateUnlockUI(newCount);
  trackShareProgress(type, newCount);

  if (newCount >= SHARE_UNLOCK_GOAL) {
    setTimeout(() => triggerUnlockSuccess(type, onUnlock), 600);
  } else {
    const remaining = SHARE_UNLOCK_GOAL - newCount;
    toast(
      `${newCount}/${SHARE_UNLOCK_GOAL} shares done — ${remaining} more to unlock ✦`,
      'gold', 3000
    );
  }
}

/* ============================================================
   UPDATE PROGRESS BAR UI
   ============================================================ */
function updateUnlockUI(count) {
  const fill    = document.getElementById('ghj-unlock-fill');
  const countEl = document.getElementById('ghj-unlock-count');
  const hintEl  = document.getElementById('ghj-unlock-share-hint');
  const track   = document.getElementById('ghj-unlock-track');
  const stepsEl = document.querySelector('.ghj-unlock-steps');

  if (!fill) return;

  fill.style.width = Math.min((count / SHARE_UNLOCK_GOAL) * 100, 100) + '%';
  if (countEl) countEl.textContent = `${count}/${SHARE_UNLOCK_GOAL} shares`;
  if (track)   track.setAttribute('aria-valuenow', String(count));

  if (hintEl) {
    const remaining = SHARE_UNLOCK_GOAL - count;
    hintEl.textContent = remaining > 0
      ? `${remaining} more share${remaining === 1 ? '' : 's'} to unlock`
      : '🔓 Unlocked!';
  }

  document.querySelectorAll('.ghj-unlock-pip').forEach((pip, i) => {
    pip.classList.toggle('done', i < count);
  });

  if (stepsEl) {
    stepsEl.querySelectorAll('.ghj-unlock-step').forEach((step, i) => {
      if (i < count) { step.classList.add('done'); step.textContent = '✓'; }
    });
  }

  if (count >= SHARE_UNLOCK_GOAL) fill.classList.add('complete');
}

/* ============================================================
   TRIGGER UNLOCK COMPLETE STATE
   ============================================================ */
function triggerUnlockSuccess(type, onUnlock) {
  trackShareUnlockCompleted(type); // ← ADD THIS LINE
  // Mark the unlock in session so the callback can re-enter showUnlockModal
  // without hitting the gate again (needed for the proceed → download chain)
  consumeShareUnlock();   // resets localStorage count → 0, sets session flag

  const shareBtn   = document.getElementById('ghj-unlock-share-btn');
  const completeEl = document.getElementById('ghj-unlock-complete');
  const modal      = document.getElementById('ghj-unlock-modal');
  const proceedBtn = document.getElementById('ghj-unlock-proceed-btn');

  if (shareBtn)   shareBtn.style.display = 'none';
  if (completeEl) completeEl.style.display = '';
  if (modal)      modal.classList.add('unlocked');

  toast('🎉 Unlocked! Thank you for sharing GamHub Jobs!', 'success', 5000);

  if (proceedBtn) {
    // Remove any stale listeners
    const freshBtn = proceedBtn.cloneNode(true);
    proceedBtn.replaceWith(freshBtn);
    freshBtn.addEventListener('click', () => {
      closeUnlockModal();
      clearSessionUnlock();          // consume the session token
      if (typeof onUnlock === 'function') onUnlock();
    });
  }
}

/* ============================================================
   CLOSE MODAL
   ============================================================ */
function closeUnlockModal() {
  const overlay = document.getElementById('ghj-unlock-overlay');
  if (!overlay) return;
  overlay.classList.remove('visible');
  document.body.style.overflow = '';
  setTimeout(() => overlay.remove(), 400);
}

/* ============================================================
   BUG FIX — safePDFDownload
   Root cause of the "corrupted / plain-text" PDF:
     • body overflow was still 'hidden' during html2canvas capture
     • the CV paper hadn't repainted after the modal was removed
     • fonts hadn't finished loading
   Fix:
     • Wait 1 400 ms (modal fade 400 ms + repaint + font settle)
     • Force body overflow to '' before waiting
     • Re-render the view and wait for document.fonts.ready
     • Add an extra rAF pair so the browser has definitely painted
   ============================================================ */
function safePDFDownload(type) {
  // Make absolutely sure the body scroll lock is lifted first
  document.body.style.overflow = '';

  setTimeout(() => {
    if (type === 'cv') {
      showView('preview');
      renderCV();
    } else if (type === 'coverletter') {
      showView('coverletter');
      renderCoverLetter();
    } else if (type === 'bundle') {
      showView('preview');
      renderCV();
    }

    const fontReady = document.fonts ? document.fonts.ready : Promise.resolve();
    fontReady.then(() => {
      // Two rAF passes guarantee the browser has painted the new layout
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTimeout(() => executePDFDownload(type), 400);
        });
      });
    });
  }, 1400);   // 1 400 ms: modal fade (400) + layout recalc + repaint
}

/* ============================================================
   PATCHED downloadPDF
   Replaces the version in script.js (last definition wins).
   Flow:
     1. Auth check
     2. Share gate (5 WhatsApp shares)
     3. Download — always free
   ============================================================ */
async function downloadPDF() {
  if (!currentUser) {
    showAuthModal(() => downloadPDF());
    return;
  }
  if (currentView !== 'preview') {
    showView('preview');
    setTimeout(() => downloadPDF(), 600);
    return;
  }

  showUnlockModal('cv', async () => {
    if (typeof trackCVDownload === 'function') trackCVDownload();
    safePDFDownload('cv');
  });
}

/* ============================================================
   PATCHED downloadCoverLetter
   Same flow as downloadPDF.
   ============================================================ */
async function downloadCoverLetter() {
  if (!currentUser) {
    showAuthModal(() => downloadCoverLetter());
    return;
  }
  if (currentView !== 'coverletter') {
    showView('coverletter');
    setTimeout(() => downloadCoverLetter(), 600);
    return;
  }

  showUnlockModal('coverletter', async () => {
    if (typeof trackCoverLetterDownload === 'function') trackCoverLetterDownload();
    safePDFDownload('coverletter');
  });
}

/* ============================================================
   PATCHED submitJobPost
   Share gate fires BEFORE saving.
   ============================================================ */
async function submitJobPost() {
  if (typeof currentUser !== 'undefined' && !currentUser) {
    if (typeof showAuthModal === 'function') {
      showAuthModal(() => submitJobPost());
      return;
    }
  }

  const title       = document.getElementById('pj-title')?.value.trim()        || '';
  const company     = document.getElementById('pj-company')?.value.trim()      || '';
  const email       = document.getElementById('pj-email')?.value.trim()        || '';
  const location    = document.getElementById('pj-location')?.value            || '';
  const deadline    = document.getElementById('pj-deadline')?.value            || '';
  const description = document.getElementById('pj-description')?.value.trim()  || '';

  if (!title)                         { toast('Please enter a job title', 'error');              return; }
  if (!company)                       { toast('Please enter your company name', 'error');        return; }
  if (!email || !email.includes('@')) { toast('Please enter a valid contact email', 'error');    return; }
  if (!location)                      { toast('Please select a location', 'error');              return; }
  if (!deadline)                      { toast('Please set an application deadline', 'error');    return; }
  if (description.length < 100)       { toast('Description must be at least 100 characters', 'error'); return; }

  const jobType      = document.querySelector('input[name="jobtype"]:checked')?.value || 'Full Time';
  const salary       = document.getElementById('pj-salary')?.value.trim()       || '';
  const experience   = document.getElementById('pj-experience')?.value          || '';
  const industry     = document.getElementById('pj-industry')?.value            || '';
  const website      = document.getElementById('pj-website')?.value.trim()      || '';
  const applyUrl     = document.getElementById('pj-apply-url')?.value.trim()    || '';
  const requirements = document.getElementById('pj-requirements')?.value.trim() || '';
  const perks        = getSelectedPerks();
  const planMeta      = typeof getSelectedJobPlanMeta === 'function'
    ? getSelectedJobPlanMeta()
    : { plan: getSelectedPlan(), label: 'Free Listing', price: 0 };
  const plan          = planMeta.plan;
  const rawPayload = {
    title, company, email, location, deadline,
    description, requirements,
    type:     jobType,
    salary, experience, industry,
    website,  apply_url: applyUrl,
    logo_url: '',
    perks:    JSON.stringify(perks),
    plan,
    plan_label: planMeta.label,
    plan_price: planMeta.price,
    approved:     false,
    submitted_at: new Date().toISOString(),
  };
  const jobPayload = sanitizeJobPayload(rawPayload);

  // Rate limit check FIRST, then share gate, then save
  // Free-tier weekly/session cap only applies to the Free plan —
  // Premium listings are paid and are never subject to it.
  if (plan === 'free') {
    const jobSlotsLeft = freeListingCountRemaining('job');
    if (jobSlotsLeft <= 0) {
      freeListingShowLimitMessage('job');
      return;
    }

    // Warn when on the last free slot
    if (jobSlotsLeft === 1) {
      toast(
        'Heads up — this is your last free job listing.',
        'gold',
        5000
      );
    }
  }

  showUnlockModal('job', async () => {
    const btn = document.getElementById('submit-job-btn');
    if (btn) { btn.classList.add('btn-submitting'); btn.disabled = true; }
    try {
      await _saveJobAndNotify(jobPayload);
    } catch (err) {
      console.error('[Post a Job] Submission failed:', err);
      toast('Something went wrong submitting your job. Please try again.', 'error', 5000);
    } finally {
      if (btn) { btn.classList.remove('btn-submitting'); btn.disabled = false; }
    }
  });
}

/* ============================================================
   INTERNAL: save job + send admin WhatsApp notification
   Only called after the share gate passes.
   ============================================================ */
async function _saveJobAndNotify(jobPayload) {
  let savedRemotely = false;
  try {
    if (typeof SB_CONNECTED !== 'undefined' && SB_CONNECTED) {
      await sbInsertJob(jobPayload);
      savedRemotely = true;
    }
  } catch (err) {
    console.warn('[Employer] Supabase insert failed:', err.message);
  }

  const localId  = `local-${Date.now()}`;
  const localJob = { ...jobPayload, id: localId, _local: !savedRemotely };
  const myJobs   = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
  myJobs.unshift(localJob);
  saveData_raw(EMPLOYER_STORAGE.myJobs, myJobs);

  // Record usage in the rate limiter ONLY for free plan
  if ((jobPayload.plan || 'free') === 'free') {
    freeListingRecordUsage('job');
  }

  document.getElementById('post-job-form').style.display = 'none';
  document.getElementById('submission-success').classList.add('show');
  if (typeof pjClearDraft === 'function') pjClearDraft();

  // Core required behavior: redirect to WhatsApp with the pre-filled
  // message. This must not be blockable by any non-critical side effect
  // below (analytics, portal stats), so it runs first and is isolated.
  sendJobNotificationWhatsApp(jobPayload, jobPayload.plan || 'free');

  try { trackFreeJobPost(jobPayload.company, jobPayload.title); }
  catch (err) { console.warn('[Employer] Analytics failed:', err); }

  try { if (typeof updatePortalStats === 'function') updatePortalStats(); }
  catch (err) { console.warn('[Employer] updatePortalStats failed:', err); }

  toast('Job posted! We\'ll review it shortly ✦', 'success', 5000);
}

/* ============================================================
   Stub out saveJobDirectly — the free-listing flow now lives
   entirely in _saveJobAndNotify() via the share gate.
   ============================================================ */
async function saveJobDirectly(jobPayload) {
  console.log('[GHJ] saveJobDirectly() suppressed — share gate is active');
}
async function downloadBundle() {
  if (!currentUser) {
    showAuthModal(() => downloadBundle());
    return;
  }
  if (currentView !== 'preview') {
    showView('preview');
    setTimeout(() => downloadBundle(), 600);
    return;
  }

  showUnlockModal('cv', async () => {
    toast('Preparing both documents…', 'gold', 4000);
    if (typeof trackBundleDownload === 'function') trackBundleDownload();
    safePDFDownload('bundle');
  });
}
