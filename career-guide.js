/* ============================================================
   CAREER GUIDANCE SYSTEM — ENGINE
   career-guide.js

   Fully client-side, deterministic rule-based recommendation
   engine. No AI/LLM calls, no network requests. Reads its
   configuration from CG_CAREERS / CG_QUESTIONS (career-guide-data.js)
   and reuses GamHub Jobs' existing globals: toast(), legacyCopy(),
   escHtml(), JOB_LISTINGS, createJobCard(), showView(), filterJobs(),
   _gtag(). Load order in index.html: career-guide-data.js then
   career-guide.js, both after script.js.

   Modules within this file:
     - State management   (cgLoadState / cgSaveState / cgResetState)
     - Navigation control  (cgStartAssessment / cgNext / cgPrev / cgGoTo)
     - Scoring engine       (cgComputeResults)
     - Results renderer     (cgRenderResults)
     - Local storage utils  (top, wraps localStorage with try/catch)
   ============================================================ */

const CG_STORAGE_KEY = 'gamhubjobs_career_guide_v1';

let CG_STATE = {
  index: 0,            // current question index
  answers: {},          // { [questionId]: optionId }
  completed: false,
};

/* ── Local storage utilities ─────────────────────────────── */
function cgLoadState() {
  try {
    const raw = localStorage.getItem(CG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      index: Number.isInteger(parsed.index) ? parsed.index : 0,
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      completed: !!parsed.completed,
    };
  } catch (e) {
    return null;
  }
}

function cgSaveState() {
  try {
    localStorage.setItem(CG_STORAGE_KEY, JSON.stringify(CG_STATE));
  } catch (e) { /* storage unavailable — assessment still works, just won't resume */ }
}

function cgClearState() {
  try { localStorage.removeItem(CG_STORAGE_KEY); } catch (e) {}
  CG_STATE = { index: 0, answers: {}, completed: false };
}

/* ── Entry point — called from showView('career-guide') ───── */
function cgInit() {
  const saved = cgLoadState();

  if (saved && saved.completed) {
    CG_STATE = saved;
    cgShowScreen('results');
    cgRenderResults();
    return;
  }

  if (saved && Object.keys(saved.answers).length > 0) {
    CG_STATE = saved;
    cgShowResumeBanner(true);
    cgShowScreen('intro');
    return;
  }

  CG_STATE = { index: 0, answers: {}, completed: false };
  cgShowResumeBanner(false);
  cgShowScreen('intro');
}

function cgShowResumeBanner(show) {
  const banner = document.getElementById('cg-resume-banner');
  if (!banner) return;
  banner.style.display = show ? '' : 'none';
  if (show) {
    const answered = Object.keys(CG_STATE.answers).length;
    const label = banner.querySelector('#cg-resume-text');
    if (label) label.textContent = `You have a saved assessment — ${answered} of ${CG_QUESTIONS.length} questions answered.`;
  }
}

/* ── Screen switching (intro / quiz / results) within the view ─ */
function cgShowScreen(name) {
  ['intro', 'quiz', 'results'].forEach(s => {
    const el = document.getElementById('cg-screen-' + s);
    if (el) el.style.display = (s === name) ? '' : 'none';
  });
}

/* ── Starting / resuming the assessment ────────────────────── */
function cgStartAssessment() {
  CG_STATE = { index: 0, answers: {}, completed: false };
  cgSaveState();
  cgShowScreen('quiz');
  cgRenderQuestion();
  _gtagSafe('career_guide_start', { event_category: 'engagement' });
}

function cgResumeAssessment() {
  if (CG_STATE.index >= CG_QUESTIONS.length) CG_STATE.index = CG_QUESTIONS.length - 1;
  cgShowScreen('quiz');
  cgRenderQuestion();
}

/* ── Question rendering ──────────────────────────────────────
   Questions are rendered dynamically from CG_QUESTIONS rather
   than as static markup, so the questionnaire stays data-driven:
   adding/editing a question in career-guide-data.js needs no
   HTML changes. */
function cgRenderQuestion() {
  const q = CG_QUESTIONS[CG_STATE.index];
  if (!q) { cgFinishAssessment(); return; }

  const total = CG_QUESTIONS.length;
  const num = CG_STATE.index + 1;

  const fill = document.getElementById('cg-progress-fill');
  if (fill) fill.style.width = Math.round((CG_STATE.index / total) * 100) + '%';

  const label = document.getElementById('cg-progress-label');
  if (label) label.textContent = `Question ${num} of ${total} — ${q.section}`;

  const titleEl = document.getElementById('cg-question-text');
  if (titleEl) titleEl.textContent = q.text;

  const selectedOptId = CG_STATE.answers[q.id] || null;

  const optionsWrap = document.getElementById('cg-options');
  if (optionsWrap) {
    optionsWrap.innerHTML = q.options.map(opt => {
      const isSelected = opt.id === selectedOptId;
      return `
        <button type="button"
                class="cg-option-card${isSelected ? ' selected' : ''}"
                role="radio"
                aria-checked="${isSelected}"
                data-qid="${q.id}"
                data-optid="${opt.id}"
                onclick="cgSelectOption('${q.id}','${opt.id}')">
          <span class="cg-option-marker">${isSelected ? '✓' : ''}</span>
          <span class="cg-option-label">${escHtml(opt.label)}</span>
        </button>`;
    }).join('');
  }

  const prevBtn = document.getElementById('cg-prev-btn');
  if (prevBtn) prevBtn.disabled = CG_STATE.index === 0;

  const nextBtn = document.getElementById('cg-next-btn');
  if (nextBtn) {
    nextBtn.disabled = !selectedOptId;
    nextBtn.textContent = (num === total) ? 'See my results →' : 'Next →';
  }

  // Focus the question heading for screen-reader / keyboard users
  // moving between steps.
  if (titleEl) titleEl.setAttribute('tabindex', '-1');
  requestAnimationFrame(() => { if (titleEl) titleEl.focus({ preventScroll: true }); });
}

function cgSelectOption(qId, optId) {
  CG_STATE.answers[qId] = optId;
  cgSaveState();
  cgRenderQuestion();
}

function cgNext() {
  const q = CG_QUESTIONS[CG_STATE.index];
  if (!q || !CG_STATE.answers[q.id]) {
    toast('Please select an answer to continue', 'default', 2500);
    return;
  }
  if (CG_STATE.index >= CG_QUESTIONS.length - 1) {
    cgFinishAssessment();
    return;
  }
  CG_STATE.index += 1;
  cgSaveState();
  cgRenderQuestion();
}

function cgPrev() {
  if (CG_STATE.index === 0) return;
  CG_STATE.index -= 1;
  cgSaveState();
  cgRenderQuestion();
}

function cgExitQuiz() {
  cgShowScreen('intro');
  cgShowResumeBanner(Object.keys(CG_STATE.answers).length > 0);
}

/* ── Scoring engine ───────────────────────────────────────────
   Deterministic: the same answers always produce the same scores.
   For each career, the score is the sum of the weights of every
   option the user picked. matchPct is that score relative to the
   maximum score theoretically achievable for that career (the sum,
   across every question, of the best weight any option offers that
   career) — so a 100% match means the user picked the single most
   aligned option for that career on every relevant question. */
function cgComputeResults() {
  const scores = {};
  const maxPossible = {};
  Object.keys(CG_CAREERS).forEach(id => { scores[id] = 0; maxPossible[id] = 0; });

  CG_QUESTIONS.forEach(q => {
    // Track the best weight each career could have earned from this question.
    const bestForQuestion = {};
    q.options.forEach(opt => {
      Object.entries(opt.weights || {}).forEach(([careerId, w]) => {
        if (!(careerId in bestForQuestion) || w > bestForQuestion[careerId]) {
          bestForQuestion[careerId] = w;
        }
      });
    });
    Object.entries(bestForQuestion).forEach(([careerId, w]) => {
      maxPossible[careerId] = (maxPossible[careerId] || 0) + w;
    });

    const chosenOptId = CG_STATE.answers[q.id];
    const chosenOpt = q.options.find(o => o.id === chosenOptId);
    if (!chosenOpt) return;
    Object.entries(chosenOpt.weights || {}).forEach(([careerId, w]) => {
      scores[careerId] = (scores[careerId] || 0) + w;
    });
  });

  const ranked = Object.keys(CG_CAREERS).map(careerId => {
    const max = maxPossible[careerId] || 0;
    const score = scores[careerId] || 0;
    const matchPct = max > 0 ? Math.round((score / max) * 100) : 0;
    return { careerId, score, maxScore: max, matchPct };
  });

  ranked.sort((a, b) => b.matchPct - a.matchPct || b.score - a.score);
  return ranked;
}

/* ── Finishing the assessment ─────────────────────────────── */
function cgFinishAssessment() {
  CG_STATE.completed = true;
  cgSaveState();
  cgShowScreen('results');
  cgRenderResults();
  _gtagSafe('career_guide_complete', { event_category: 'engagement' });
}

/* ── Results rendering ───────────────────────────────────────
   Top match gets the full dashboard treatment (description,
   strengths, skills to develop, education, matching jobs).
   The next few appear as compact "related career" alternatives. */
function cgRenderResults() {
  const ranked = cgComputeResults();
  const top = ranked[0];
  const alternatives = ranked.slice(1, 4);

  if (!top || top.maxScore === 0) {
    const wrap = document.getElementById('cg-results-content');
    if (wrap) wrap.innerHTML = '<p class="cg-empty-note">We could not calculate a result — please retake the assessment.</p>';
    return;
  }

  const topCareer = CG_CAREERS[top.careerId];

  const overallEl = document.getElementById('cg-overall-score');
  if (overallEl) overallEl.textContent = top.matchPct + '%';

  const topHeader = document.getElementById('cg-top-career-header');
  if (topHeader) {
    topHeader.innerHTML = `
      <span class="cg-top-icon">${topCareer.icon}</span>
      <div>
        <div class="cg-top-label">Your top match</div>
        <h3 class="cg-top-name">${escHtml(topCareer.name)}</h3>
      </div>
      <div class="cg-top-match">${top.matchPct}<span>% match</span></div>`;
  }

  const descEl = document.getElementById('cg-top-description');
  if (descEl) descEl.textContent = topCareer.description;

  const fillStrengths = (elId, items) => {
    const el = document.getElementById(elId);
    if (el) el.innerHTML = items.map(s => `<span class="cg-tag">${escHtml(s)}</span>`).join('');
  };
  fillStrengths('cg-strengths-list', topCareer.strengths);
  fillStrengths('cg-skills-list', topCareer.skillsToLearn);
  fillStrengths('cg-industries-list', topCareer.industries);
  fillStrengths('cg-certs-list', topCareer.certifications);

  const whyEl = document.getElementById('cg-why-match');
  if (whyEl) {
    whyEl.textContent = `Your answers leaned strongly toward ${topCareer.name.toLowerCase()}-aligned traits — especially around ${topCareer.strengths.slice(0, 2).join(' and ').toLowerCase()}. That combination is what drove this recommendation.`;
  }

  // Alternatives
  const altWrap = document.getElementById('cg-alternatives');
  if (altWrap) {
    altWrap.innerHTML = alternatives.map(alt => {
      const c = CG_CAREERS[alt.careerId];
      return `
        <div class="cg-alt-card">
          <div class="cg-alt-head">
            <span class="cg-alt-icon">${c.icon}</span>
            <span class="cg-alt-name">${escHtml(c.name)}</span>
            <span class="cg-alt-pct">${alt.matchPct}%</span>
          </div>
          <button class="btn btn-ghost btn-sm btn-full" onclick="cgBrowseJobs('${alt.careerId}')">Browse jobs →</button>
        </div>`;
    }).join('');
  }

  cgRenderMatchingJobs(topCareer);

  const browseBtn = document.getElementById('cg-browse-jobs-btn');
  if (browseBtn) browseBtn.onclick = () => cgBrowseJobs(top.careerId);
}

function cgRenderMatchingJobs(career, asked) {
  const grid = document.getElementById('cg-jobs-preview');
  const section = document.getElementById('cg-jobs-preview-section');
  if (!grid || typeof JOB_LISTINGS === 'undefined') return;

  const kw = (career.searchKeyword || '').toLowerCase();
  if (!asked && window.GHJPlatform) {
    const more = [career.categoryMatch && { cat: [career.categoryMatch] }, kw && { any: [kw], sort: 'match' }].filter(Boolean).map(p => GHJPlatform.fetchJobs(p, 3));
    Promise.all(more).then(() => cgRenderMatchingJobs(career, true), () => {});
  }
  const matches = ghjOpenJobs().filter(job => {
    const inCat = career.categoryMatch && job.category === career.categoryMatch;
    const inText = kw && (
      job.title.toLowerCase().includes(kw) ||
      job.description.toLowerCase().includes(kw)
    );
    return inCat || inText;
  }).slice(0, 3);

  grid.innerHTML = '';
  if (!matches.length) {
    if (section) section.style.display = 'none';
    return;
  }
  if (section) section.style.display = '';
  matches.forEach((job, idx) => grid.appendChild(createJobCard(job, idx)));
}

/* ── Actions from the results screen ─────────────────────── */
function cgBrowseJobs(careerId) {
  const career = CG_CAREERS[careerId];
  if (!career) return;

  showView('job-search');

  requestAnimationFrame(() => {
    const kwInput = document.getElementById('js-keyword');
    const catSelect = document.getElementById('js-cat');
    if (kwInput) kwInput.value = career.searchKeyword || '';
    if (catSelect) catSelect.value = career.categoryMatch || '';
    if (typeof filterJobs === 'function') filterJobs();
  });

  _gtagSafe('career_guide_job_click', { event_category: 'engagement', career: career.name });
}

function cgRetake() {
  _gtagSafe('career_guide_retake', { event_category: 'engagement' });
  cgClearState();
  cgShowResumeBanner(false);
  cgShowScreen('intro');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cgShareResults() {
  const ranked = cgComputeResults();
  const top = ranked[0];
  if (!top) return;
  const career = CG_CAREERS[top.careerId];

  /* Deep link straight to the Career Guidance page. window.location.origin
     already reflects the current environment (localhost while developing,
     the Vercel preview URL on a branch deploy, or the real production
     domain) so this never needs a hardcoded host per environment. */
  const shareUrl = window.location.origin + '/career-guidance';

  /* The URL lives INSIDE the text (not passed as a separate `url` to
     navigator.share) so it's always present — including on the
     clipboard-copy fallback below, which only ever copies `text`. Plain
     https:// links like this are auto-linkified by WhatsApp, Facebook,
     X, LinkedIn, Telegram, and email clients alike. */
  const text = `🎯 I just found out my top career match on GamHub Jobs is ${career.name} (${top.matchPct}% Match)!\n` +
    `Discover your ideal career by taking the free Career Guidance assessment:\n` +
    shareUrl;

  if (navigator.share) {
    navigator.share({ text }).catch(() => {});
    return;
  }

  const doFeedback = () => toast('Results copied — paste it anywhere to share ✓', 'success', 3000);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(doFeedback).catch(() => legacyCopy(text, doFeedback));
  } else {
    legacyCopy(text, doFeedback);
  }
}

/* ── Keyboard support (number keys 1-4 to answer, Enter to advance) ── */
document.addEventListener('keydown', (e) => {
  const quizVisible = document.getElementById('cg-screen-quiz');
  if (!quizVisible || quizVisible.style.display === 'none') return;
  if (currentView !== 'career-guide') return;

  if (['1', '2', '3', '4'].includes(e.key)) {
    const idx = Number(e.key) - 1;
    const q = CG_QUESTIONS[CG_STATE.index];
    if (q && q.options[idx]) cgSelectOption(q.id, q.options[idx].id);
  } else if (e.key === 'Enter') {
    cgNext();
  }
});

/* Small wrapper so analytics never breaks the feature if GA
   isn't loaded/blocked. */
function _gtagSafe(name, params) {
  try {
    if (typeof _gtag === 'function') _gtag(name, params);
  } catch (e) {}
}
