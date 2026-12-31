/* ============================================================
   GAMHUB JOBS — WHATSAPP "UNLOCK BY SHARING" FEATURE
   v3 — All bugs fixed:
     1. Share gate works correctly for CV + Cover Letter downloads
     2. Free download counter properly decrements (localStorage fallback)
     3. PDF export waits long enough + uses a clean off-screen clone
     4. Share gate scope: the WhatsApp share requirement now applies
        ONLY to Profile (talent) listings. Job and Company listings —
        including editing/updating an existing one — are never gated
        (see GHJ_SHARE_GATE_EXEMPT_TYPES).
   ============================================================ */

/* ============================================================
   SHARE UNLOCK — CONSTANTS & STATE
   ============================================================ */
const SHARE_UNLOCK_KEY       = 'ghj_share_unlock_count';
const SHARE_UNLOCK_GOAL      = 5;

/* ------------------------------------------------------------
   SHARE-GATE SCOPE (single source of truth)
   Listing types that must NEVER be blocked by the WhatsApp share
   gate. Job and Company listings are free to submit AND to
   update/edit with no share requirement; only a new Profile
   ('talent') keeps the 5-share unlock; changing one does not need it. showUnlockModal() enforces this centrally, so even if a
   caller still passes one of these types the gate lets it straight
   through — without touching the shared progress count, so a
   user's profile-unlock progress is never consumed or reset by
   posting a job or company.
   ------------------------------------------------------------ */
const GHJ_SHARE_GATE_EXEMPT_TYPES = [
  'job', 'company',                 // new listings
  'update-job', 'update-company', 'update-talent',   // changes to something that is already there
];

function ghjIsShareGateRequired(type) {
  return !GHJ_SHARE_GATE_EXEMPT_TYPES.includes(type);
}

const GHJ_SHARE_MESSAGE_MAX_LEN = 700;
const GHJ_SHARE_FALLBACK_COMPANY = 'A reputable company';

/* Fallback used only if no job listings are available at all
   (e.g. JOB_LISTINGS failed to load). Keeps the share button working. */
const GHJ_SHARE_FALLBACK_MESSAGE =
  '🇬🇲 *GamHub Jobs* — Gambia\'s #1 Career Platform!\n\n' +
  '📄 Build a professional CV\n' +
  '✍️ Write a tailored cover letter\n' +
  '🔍 Search jobs across The Gambia\n' +
  '🏢 Employers can post jobs FREE\n\n' +
  'Free to start 👇\n' +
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
  return ghjOpenJobs();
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
  // Job & Company listings (new or update requests) have no share
  // requirement: run immediately.
  // Return BEFORE any gate state (session flag / share count) is read
  // or modified, so profile-unlock progress is left fully intact.
  if (!ghjIsShareGateRequired(type)) {
    if (typeof onUnlock === 'function') onUnlock();
    return;
  }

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

  const WHATSAPP_SIGN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 14.4c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.8h-.01a9.9 9.9 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zM20.52 3.45A11.8 11.8 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.46z"/></svg>';
  const typeConfig = {
    cv: {
      title: 'Download your CV for free',
      subtitle: 'Share GamHub Jobs with friends on WhatsApp to unlock your free CV PDF.',
      benefit: 'Your CV as a PDF',
      benefitSub: 'Unlocks after 5 WhatsApp shares',
      proceedLabel: 'Download my CV',
    },
    coverletter: {
      title: 'Download your cover letter for free',
      subtitle: 'Share GamHub Jobs with your network to unlock your free cover letter PDF.',
      benefit: 'Your cover letter as a PDF',
      benefitSub: 'Unlocks after 5 WhatsApp shares',
      proceedLabel: 'Download my cover letter',
    },
    talent: {
      title: 'Post your profile',
      subtitle: 'Share GamHub Jobs with 5 contacts on WhatsApp to publish your talent profile.',
      benefit: 'Your talent profile, shown to employers',
      benefitSub: 'Posts after 5 WhatsApp shares',
      proceedLabel: 'Post my profile',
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
        <div class="ghj-unlock-icon">${WHATSAPP_SIGN}</div>
        <div class="ghj-unlock-icon-ring"></div>
      </div>

      <h2 class="ghj-unlock-title" id="ghj-unlock-title">${cfg.title}</h2>
      <p  class="ghj-unlock-sub">${cfg.subtitle}</p>

      <div class="ghj-unlock-benefit">
        <span class="ghj-unlock-benefit-label">${cfg.benefit}</span>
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
        ${WHATSAPP_SIGN}
        Share on WhatsApp
      </button>

      <div class="ghj-unlock-complete" id="ghj-unlock-complete" style="display:none">
        <div class="ghj-unlock-complete-icon"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></div>
        <h3>Unlocked! You're amazing.</h3>
        <p>Thank you for sharing GamHub Jobs with The Gambia!</p>
        <button class="ghj-unlock-proceed-btn" id="ghj-unlock-proceed-btn">
          ${cfg.proceedLabel}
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
      `${newCount}/${SHARE_UNLOCK_GOAL} shares done — ${remaining} more to unlock`,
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
  const track   = document.getElementById('ghj-unlock-track');
  const stepsEl = document.querySelector('.ghj-unlock-steps');

  if (!fill) return;

  fill.style.width = Math.min((count / SHARE_UNLOCK_GOAL) * 100, 100) + '%';
  if (countEl) countEl.textContent = `${count}/${SHARE_UNLOCK_GOAL} shares`;
  if (track)   track.setAttribute('aria-valuenow', String(count));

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

  toast('Unlocked. Thank you for sharing GamHub Jobs!', 'success', 5000);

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
   NO share gate — job listings are free to post without any
   WhatsApp sharing. (Only Profile listings are share-gated.)
   Flow: auth → validation → free-plan rate limit → save.
   ============================================================ */
async function submitJobPost() {
  if (typeof currentUser !== 'undefined' && !currentUser) {
    if (typeof showAuthModal === 'function') {
      showAuthModal(() => submitJobPost());
      return;
    }
  }

  // Validation + payload construction live in ghjCollectJobFormData()
  // (script.js) so the WhatsApp and Gmail channels share one source of truth.
  const collected = ghjCollectJobFormData();
  if (!collected) return;
  const { jobPayload, plan } = collected;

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
}

/* ============================================================
   INTERNAL: keep a local copy + hand the job over to WhatsApp.
   Nothing is stored on a server here: GamHub Jobs receives the job
   only when the employer presses Send in WhatsApp.
   ============================================================ */
async function _saveJobAndNotify(jobPayload) {
  const localJob = { ...jobPayload, id: `local-${Date.now()}`, _local: true };
  const myJobs   = loadData_raw(EMPLOYER_STORAGE.myJobs) || [];
  myJobs.unshift(localJob);
  saveData_raw(EMPLOYER_STORAGE.myJobs, myJobs);

  // Record usage in the rate limiter ONLY for free plan
  if ((jobPayload.plan || 'free') === 'free') {
    freeListingRecordUsage('job');
  }

  document.getElementById('post-job-form').style.display = 'none';
  document.getElementById('submission-success').classList.add('show');
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (typeof pjClearDraft === 'function') pjClearDraft();

  // Core required behavior: open WhatsApp with the pre-filled message.
  // This must not be blockable by any non-critical side effect below
  // (analytics, portal stats), so it runs first and is isolated.
  sendJobNotificationWhatsApp(jobPayload, jobPayload.plan || 'free');

  try { trackHandoff('post_job', 'whatsapp', jobPayload.plan); }
  catch (err) { console.warn('[Employer] Analytics failed:', err); }

  toast('Press Send in WhatsApp to finish submitting your job.', 'gold', 7000);
}

/* ============================================================
   Stub out saveJobDirectly — the free-listing flow lives
   entirely in _saveJobAndNotify() (no share gate for jobs).
   ============================================================ */
async function saveJobDirectly(jobPayload) {
  console.log('[GHJ] saveJobDirectly() suppressed — jobs save via _saveJobAndNotify()');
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
