/* ============================================================
   GAMHUB JOBS — SMART AI JOB SEARCH (100% frontend, no APIs)
   smart-search.js
   Reuses: JOB_LISTINGS, openJobPage(), escHtml(), toast(), showView()
   ============================================================ */

const SS_STORAGE = {
  history:   'ghj_ss_search_history',
  bookmarks: 'ghj_ss_bookmarks',
  prefs:     'ghj_ss_last_prefs',
  alerts:    'ghj_ss_alert_prefs',
};

/* ── Career path ladders by category — used for "Career Path Suggestions" ── */
const SS_CAREER_PATHS = {
  'Marketing':   ['Marketing Assistant', 'Marketing Specialist', 'Marketing Manager', 'Head of Marketing', 'Chief Marketing Officer'],
  'IT & Tech':   ['Junior Developer', 'Software Developer', 'Senior Developer', 'Tech Lead', 'Engineering Manager'],
  'Finance':     ['Accounts Assistant', 'Accountant', 'Senior Accountant', 'Finance Manager', 'Finance Director'],
  'Design':      ['Junior Designer', 'Graphic / UI Designer', 'Senior Designer', 'Design Lead', 'Creative Director'],
  'NGO':         ['Programme Assistant', 'Programme Officer', 'Senior Programme Officer', 'Programme Manager', 'Country Director'],
  'Healthcare':  ['Nursing Assistant', 'Staff Nurse', 'Senior Nurse', 'Ward Manager', 'Head of Nursing'],
  'Education':   ['Teaching Assistant', 'Teacher', 'Senior Teacher', 'Head of Department', 'Vice Principal'],
  'Hospitality': ['Front Desk Officer', 'Supervisor', 'Manager', 'Operations Manager', 'General Manager'],
  'HR':          ['HR Assistant', 'HR Officer', 'HR Business Partner', 'HR Manager', 'Head of HR'],
  'Government':  ['Officer', 'Senior Officer', 'Principal Officer', 'Director', 'Permanent Secretary'],
  'default':     ['Entry Role', 'Specialist', 'Senior Specialist', 'Manager', 'Director'],
};

/* ============================================================
   STORAGE HELPERS
   ============================================================ */
function ssGet(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v === null || v === undefined ? fallback : v;
  } catch (e) { return fallback; }
}
function ssSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}
function ssEsc(str) {
  if (typeof escHtml === 'function') return escHtml(str);
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ============================================================
   TEXT / SCORING UTILITIES
   ============================================================ */
function ssTokenize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9+ ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}
function ssJobText(job) {
  return [job.title, job.description, job.requirements, job.category, job.industry]
    .filter(Boolean).join(' ').toLowerCase();
}

/* Normalises any free-text experience string into a 0-4 band */
function ssNormalizeExperience(str) {
  const s = String(str || '').toLowerCase();
  if (!s) return 2;
  if (/student|graduate|intern/.test(s)) return 0;
  if (/lead|manager|head|director/.test(s)) return 4;
  if (/senior/.test(s)) return 3;
  if (/junior/.test(s)) return 1;
  if (/mid/.test(s)) return 2;
  const m = s.match(/(\d+)/);
  const num = m ? parseInt(m[1], 10) : null;
  if (num === null) return 2;
  if (num <= 1) return 0;
  if (num <= 3) return 1;
  if (num <= 5) return 2;
  if (num <= 8) return 3;
  return 4;
}

/* ============================================================
   CORE MATCHING ENGINE
   Match Score = Skills 40% + Title 25% + Location 15% + Experience 10% + Type 10%
   ============================================================ */
function ssComputeScore(job, prefs) {
  const jobText = ssJobText(job);

  /* ---- Skills (40%) ---- */
  const userSkills = (prefs.skills || '')
    .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const matchedSkills = [];
  const missingSkills = [];
  let skillsScore = 55; // neutral baseline when no skills entered
  if (userSkills.length) {
    userSkills.forEach(skill => {
      if (jobText.includes(skill)) matchedSkills.push(skill);
      else missingSkills.push(skill);
    });
    skillsScore = (matchedSkills.length / userSkills.length) * 100;
  }

  /* ---- Job Title relevance (25%) ---- */
  const titleWords = ssTokenize(prefs.title);
  let titleScore = 55;
  if (titleWords.length) {
    const jobTitleWords = ssTokenize(job.title + ' ' + (job.category || '') + ' ' + (job.industry || ''));
    const overlap = titleWords.filter(w => jobTitleWords.includes(w)).length;
    titleScore = Math.min(100, (overlap / titleWords.length) * 100);
  }
  if (prefs.industry && (job.category === prefs.industry || job.industry === prefs.industry)) {
    titleScore = Math.min(100, titleScore + 20);
  }

  /* ---- Location / Remote-Onsite preference (15%) ---- */
  let locationScore = 55;
  const locParts = [];
  if (prefs.location) {
    if (prefs.location.toLowerCase() === 'remote') {
      locParts.push((job.type === 'Remote' || /remote/i.test(job.location)) ? 100 : 10);
    } else {
      locParts.push(job.location.toLowerCase().includes(prefs.location.toLowerCase()) ? 100 : 20);
    }
  }
  if (prefs.workmode === 'Remote') locParts.push(job.type === 'Remote' ? 100 : 0);
  if (prefs.workmode === 'Onsite') locParts.push(job.type !== 'Remote' ? 100 : 20);
  if (locParts.length) locationScore = locParts.reduce((a, b) => a + b, 0) / locParts.length;

  /* ---- Experience level (10%) ---- */
  let expScore = 65;
  if (prefs.experience !== '' && prefs.experience !== null && prefs.experience !== undefined) {
    const userLevel = parseInt(prefs.experience, 10);
    const jobLevel = ssNormalizeExperience(job.experience);
    const diff = Math.abs(userLevel - jobLevel);
    expScore = Math.max(0, 100 - diff * 30);
  }

  /* ---- Employment type (10%) ---- */
  let typeScore = 65;
  if (prefs.type) typeScore = job.type === prefs.type ? 100 : 0;

  const total =
    skillsScore   * 0.40 +
    titleScore    * 0.25 +
    locationScore * 0.15 +
    expScore      * 0.10 +
    typeScore     * 0.10;

  const keywords = (prefs.keywords || '').split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
  const matchedKeywords = keywords.filter(k => k && jobText.includes(k));

  return {
    score: Math.round(Math.max(0, Math.min(100, total))),
    matchedSkills, missingSkills, matchedKeywords,
    breakdown: { skillsScore, titleScore, locationScore, expScore, typeScore },
  };
}

/* ============================================================
   FORM <-> PREFS
   ============================================================ */
function ssCollectPrefs() {
  return {
    title:      document.getElementById('ss-title')?.value.trim()      || '',
    industry:   document.getElementById('ss-industry')?.value          || '',
    location:   document.getElementById('ss-location')?.value          || '',
    experience: document.getElementById('ss-experience')?.value        || '',
    type:       document.querySelector('input[name="ss-type"]:checked')?.value     || '',
    workmode:   document.querySelector('input[name="ss-workmode"]:checked')?.value || '',
    skills:     document.getElementById('ss-skills')?.value.trim()     || '',
    keywords:   document.getElementById('ss-keywords')?.value.trim()   || '',
    salary:     document.getElementById('ss-salary')?.value.trim()     || '',
  };
}

function ssApplyPrefsToForm(prefs) {
  if (!prefs) return;
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
  setVal('ss-title', prefs.title);
  setVal('ss-industry', prefs.industry);
  setVal('ss-location', prefs.location);
  setVal('ss-experience', prefs.experience);
  setVal('ss-skills', prefs.skills);
  setVal('ss-keywords', prefs.keywords);
  setVal('ss-salary', prefs.salary);

  const typeRadio = document.querySelector(`input[name="ss-type"][value="${prefs.type || ''}"]`);
  if (typeRadio) { typeRadio.checked = true; ssSelectPillIn('ss-type-pills', typeRadio); }

  const wmRadio = document.querySelector(`input[name="ss-workmode"][value="${prefs.workmode || ''}"]`);
  if (wmRadio) { wmRadio.checked = true; ssSelectPillIn('ss-workmode-pills', wmRadio); }
}

function ssSelectPillIn(containerId, radio) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.querySelectorAll('.type-pill').forEach(p => p.classList.remove('selected'));
  radio.closest('.type-pill')?.classList.add('selected');
}
function ssSelectPill(radio)         { ssSelectPillIn('ss-type-pills', radio); }
function ssSelectWorkmodePill(radio) { ssSelectPillIn('ss-workmode-pills', radio); }

function ssResetFilters() {
  ['ss-title', 'ss-industry', 'ss-location', 'ss-experience', 'ss-skills', 'ss-keywords', 'ss-salary'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.querySelectorAll('#ss-type-pills .type-pill').forEach((p, i) => p.classList.toggle('selected', i === 0));
  document.querySelectorAll('#ss-workmode-pills .type-pill').forEach((p, i) => p.classList.toggle('selected', i === 0));
  const typeRadio = document.querySelector('input[name="ss-type"][value=""]');
  if (typeRadio) typeRadio.checked = true;
  const wmRadio = document.querySelector('input[name="ss-workmode"][value=""]');
  if (wmRadio) wmRadio.checked = true;
  ssShowEmpty();
}

/* ============================================================
   VIEW STATE TOGGLES
   ============================================================ */
function ssShowEmpty() {
  ['ss-empty-state'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = ''; });
  ['ss-loading-state', 'ss-results-content', 'ss-no-results'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
}
function ssShowLoading() {
  document.getElementById('ss-failed')?.remove();
  ['ss-loading-state'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = ''; });
  ['ss-empty-state', 'ss-results-content', 'ss-no-results'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
}
function ssShowResults() {
  ['ss-results-content'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = ''; });
  ['ss-empty-state', 'ss-loading-state', 'ss-no-results'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
}
function ssShowNoResults() {
  ['ss-no-results'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = ''; });
  ['ss-empty-state', 'ss-loading-state', 'ss-results-content'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
}

/* ============================================================
   RUN SEARCH
   ============================================================ */
function ssRunSearchFromForm() {
  const prefs = ssCollectPrefs();
  const hasAnyCriteria = Object.values(prefs).some(v => v && String(v).trim() !== '');
  if (!hasAnyCriteria) {
    if (typeof toast === 'function') toast('Add at least one search criterion to find matches.', 'error');
    return;
  }
  ssSet(SS_STORAGE.prefs, prefs);
  ssSaveSearchHistory(prefs);
  ssShowLoading();
  // No artificial delay: just let the loading state paint for one
  // frame, then score the jobs (it's local and fast).
  requestAnimationFrame(() => setTimeout(() => ssRunSearch(prefs), 0));
}

/* The open jobs could not be loaded: that is not the same as "nothing fits you". */
function ssShowFailed(prefs) {
  ssShowEmpty();
  const box = document.getElementById('ss-empty-state');
  box.style.display = 'none';
  document.getElementById('ss-failed')?.remove();
  const panel = GHJFeedback.problem({ error: GHJPlatform.friendly({ message: 'Failed to fetch' }), title: 'The open jobs could not be loaded', retry: () => { ssShowLoading(); ssRunSearch(prefs); } });
  panel.id = 'ss-failed';
  box.before(panel);
}

async function ssRunSearch(prefs) {
  if (typeof JOB_LISTINGS === 'undefined') { ssShowNoResults(); return; }
  // Jobs that are not on this device yet: the ones that mention the skills, title, field or place that was typed.
  if (window.GHJPlatform) {
    const run = ssRunSearch.latest = {};
    const words = (prefs.skills || '').split(',').concat(ssTokenize(prefs.title).filter(w => w.length > 2), prefs.industry || '').map(w => w.trim()).filter(Boolean).slice(0, 30);
    const wanted = [words.length ? { any: words, sort: 'match' } : { sort: 'latest' }];
    if (prefs.industry) wanted.push({ cat: [prefs.industry], sort: 'latest' });
    let whole = false;
    const found = Promise.all(wanted.map(p => GHJPlatform.fetchJobs(p, 50))).then(() => { whole = GHJPlatform.listState('jobs') === 'here'; }, () => {});
    await Promise.race([found, new Promise(done => setTimeout(done, 15000))]);
    if (ssRunSearch.latest !== run) return; // a newer search has started
    if (!whole) {   // matches from half a list are not presented as all of them
      if (!ghjOpenJobs().length) { ssShowFailed(prefs); return; }
      toast('Some jobs could not be loaded, so matches may be missing.', 'warning', 9000, { action: { label: 'Search again', onClick: () => { ssShowLoading(); ssRunSearch(prefs); } } });
    }
  }

  const scored = ghjOpenJobs()
    .map(job => ({ job, result: ssComputeScore(job, prefs) }))
    .sort((a, b) => b.result.score - a.result.score);

  const best = scored.filter(s => s.result.score >= 55).slice(0, 9);
  const bestIds = new Set(best.map(s => s.job.id));

  const recommended = scored
    .filter(s => !bestIds.has(s.job.id) && s.result.score >= 35)
    .slice(0, 6);
  const recIds = new Set(recommended.map(s => s.job.id));

  const topCategory = best[0]?.job.category || recommended[0]?.job.category || prefs.industry || '';
  const related = scored
    .filter(s => !bestIds.has(s.job.id) && !recIds.has(s.job.id) && topCategory && s.job.category === topCategory)
    .slice(0, 6);

  if (typeof trackSmartSearchUsed === 'function') {
    trackSmartSearchUsed(!!prefs.skills, !!prefs.location, best.length + recommended.length);
  }

  ssRenderResults({ best, recommended, related, topCategory });
}

/* ============================================================
   RENDER RESULTS
   ============================================================ */
function ssRenderResults({ best, recommended, related, topCategory }) {
  if (!best.length && !recommended.length) { ssShowNoResults(); return; }
  ssShowResults();

  const bestCountEl = document.getElementById('ss-best-count');
  if (bestCountEl) bestCountEl.textContent = best.length + ' job' + (best.length === 1 ? '' : 's');

  const bestGrid = document.getElementById('ss-best-grid');
  if (bestGrid) {
    bestGrid.innerHTML = '';
    if (best.length) best.forEach(({ job, result }) => bestGrid.appendChild(ssCreateJobCard(job, result)));
    else bestGrid.innerHTML = '<p style="color:var(--muted);font-size:13px">Nothing fits closely. The jobs below come nearest.</p>';
  }

  const recSection = document.getElementById('ss-section-recommended');
  const recGrid    = document.getElementById('ss-recommended-grid');
  if (recGrid) recGrid.innerHTML = '';
  if (recommended.length) {
    if (recSection) recSection.style.display = '';
    recommended.forEach(({ job, result }) => recGrid.appendChild(ssCreateJobCard(job, result)));
  } else if (recSection) recSection.style.display = 'none';

  const relSection = document.getElementById('ss-section-related');
  const relGrid    = document.getElementById('ss-related-grid');
  if (relGrid) relGrid.innerHTML = '';
  if (related.length) {
    if (relSection) relSection.style.display = '';
    related.forEach(({ job, result }) => relGrid.appendChild(ssCreateJobCard(job, result)));
  } else if (relSection) relSection.style.display = 'none';

  ssRenderSkillsImprove(best.length ? best : recommended);
  ssRenderCareerPath(topCategory);
}

/* ── Job card with circular match score. missingSkills are skills the person typed that the job text does not mention. ── */
function ssCreateJobCard(job, result) {
  const card = document.createElement('div');
  card.className = 'ss-job-card';

  const scoreClass = result.score >= 80 ? 'ss-score-high' : result.score >= 50 ? 'ss-score-mid' : 'ss-score-low';
  const isBookmarked = ssGet(SS_STORAGE.bookmarks, []).includes(job.id);

  card.innerHTML = `
    <div class="ss-job-card-top">
      <div class="ss-score-badge ${scoreClass}">
        <svg viewBox="0 0 36 36" class="ss-score-ring">
          <path class="ss-score-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>
          <path class="ss-score-fg" stroke-dasharray="${result.score}, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>
        </svg>
        <span class="ss-score-num">${result.score}%</span>
      </div>
      <div class="ss-job-card-info">
        <h4>${ssEsc(job.title)}</h4>
        <p>${ssEsc(job.company)}</p>
      </div>
      <button class="ss-bookmark-btn ${isBookmarked ? 'active' : ''}"
        aria-label="Save job" aria-pressed="${!!isBookmarked}"
        onclick="event.stopPropagation();ssToggleBookmark('${job.id}', this)">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg>
      </button>
    </div>
    <div class="ss-job-card-meta">
      <span>${ssEsc(job.location)}</span>
      <span>${ssEsc(job.type)}</span>
      ${job.salary ? `<span>${ssEsc(job.salary)}</span>` : ''}
    </div>
    ${result.matchedSkills.length ? `
      <div class="ss-skill-row">
        <span class="ss-skill-row-label">Matched</span>
        ${result.matchedSkills.map(s => `<span class="ss-tag ss-tag-match">${ssEsc(s)}</span>`).join('')}
      </div>` : ''}
    ${result.missingSkills.length ? `
      <div class="ss-skill-row">
        <span class="ss-skill-row-label">Not mentioned in this job</span>
        ${result.missingSkills.map(s => `<span class="ss-tag ss-tag-unmentioned">${ssEsc(s)}</span>`).join('')}
      </div>` : ''}
    <div class="ss-job-card-actions">
      <button class="js-btn-view" onclick="event.stopPropagation();ssOpenJobDetails('${job.id}')">View details</button>
      <button class="js-btn-apply" onclick="event.stopPropagation();applyNowEmail('${job.id}')">Apply now</button>
    </div>
  `;

  card.addEventListener('click', () => ssOpenJobDetails(job.id));
  return card;
}

function ssOpenJobDetails(jobId) {
  if (typeof JOB_LISTINGS === 'undefined') return;
  const job = JOB_LISTINGS.find(j => j.id === jobId);
  if (!job) return;
  if (typeof openJobPage === 'function') openJobPage(job);
}

/* ============================================================
   SKILLS NOT MENTIONED — skills the person typed that the best jobs do not mention
   ============================================================ */
function ssRenderSkillsImprove(rows) {
  const section = document.getElementById('ss-section-skills');
  const wrap = document.getElementById('ss-skills-improve');
  if (!section || !wrap) return;

  const freq = {};
  (rows || []).forEach(({ result }) => {
    (result.missingSkills || []).forEach(s => { freq[s] = (freq[s] || 0) + 1; });
  });
  const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8);

  if (!sorted.length) { section.style.display = 'none'; return; }
  section.style.display = '';
  wrap.innerHTML = sorted.map(([skill, count]) => `
    <div class="ss-improve-pill">
      <span class="ss-improve-skill">${ssEsc(skill)}</span>
      <span class="ss-improve-count">not mentioned in ${count} of ${rows.length} job${rows.length > 1 ? 's' : ''}</span>
    </div>
  `).join('');
}

/* ============================================================
   CAREER PATH SUGGESTIONS
   ============================================================ */
function ssRenderCareerPath(category) {
  const section = document.getElementById('ss-section-career');
  const wrap = document.getElementById('ss-career-path');
  if (!section || !wrap) return;
  if (!category) { section.style.display = 'none'; return; }

  const path = SS_CAREER_PATHS[category] || SS_CAREER_PATHS['default'];
  section.style.display = '';
  wrap.innerHTML = path.map((step, i) => `
    <div class="ss-career-step">
      <span class="ss-career-num">${i + 1}</span>
      <span class="ss-career-label">${ssEsc(step)}</span>
    </div>${i < path.length - 1 ? '<span class="ss-career-arrow">→</span>' : ''}
  `).join('');
}

/* ============================================================
   BOOKMARKS
   ============================================================ */
function ssToggleBookmark(jobId, btnEl) {
  let list = ssGet(SS_STORAGE.bookmarks, []);
  const idx = list.indexOf(jobId);
  const action = idx === -1 ? 'add' : 'remove';
  if (idx === -1) list.push(jobId); else list.splice(idx, 1);
  ssSet(SS_STORAGE.bookmarks, list);
  if (typeof trackBookmarkToggled === 'function') trackBookmarkToggled(jobId, action);

  if (btnEl) {
    btnEl.classList.toggle('active');
    btnEl.setAttribute('aria-pressed', btnEl.classList.contains('active'));
  }
  ssUpdateBookmarkCount();
  ssRenderBookmarksList();
  if (typeof toast === 'function') {
    toast(action === 'add' ? 'Job saved. Find it under Saved jobs.' : 'Removed from saved jobs.', action === 'add' ? 'success' : 'default', 2500);
  }
}
function ssUpdateBookmarkCount() {
  const el = document.getElementById('ss-bookmark-count');
  if (el) el.textContent = ssGet(SS_STORAGE.bookmarks, []).length;
}
function ssToggleBookmarksPanel() {
  document.getElementById('ss-bookmarks-panel')?.classList.toggle('open');
  document.getElementById('ss-bookmarks-overlay')?.classList.toggle('open');
  ssRenderBookmarksList();
}
function ssRenderBookmarksList() {
  const wanted = ssGet(SS_STORAGE.bookmarks, []);
  if (window.GHJPlatform && !ssRenderBookmarksList.asked && wanted.some(id => !JOB_LISTINGS.some(j => j.id === id))) {
    ssRenderBookmarksList.asked = true; // once: a job that is gone stays gone
    GHJPlatform.find('jobs', wanted).then(ssRenderBookmarksList, () => { ssRenderBookmarksList.asked = false; });
  }
  const ids = ssGet(SS_STORAGE.bookmarks, []);
  const wrap = document.getElementById('ss-bookmarks-list');
  if (!wrap) return;
  if (!ids.length) {
    wrap.innerHTML = '<p class="ss-bookmarks-empty">No saved jobs yet. Use the bookmark on any job card to save it.</p>';
    return;
  }
  const jobs = (typeof JOB_LISTINGS !== 'undefined' ? ids.map(id => JOB_LISTINGS.find(j => j.id === id)).filter(Boolean) : []);
  wrap.innerHTML = jobs.map(job => `
    <div class="ss-bookmark-item">
      <div>
        <div class="ss-bookmark-title">${ssEsc(job.title)}</div>
        <div class="ss-bookmark-company">${ssEsc(job.company)}</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button class="js-btn-view" onclick="ssOpenJobDetails('${job.id}')">View</button>
        <button class="btn-remove" onclick="ssToggleBookmark('${job.id}')">✕</button>
      </div>
    </div>
  `).join('');
}

/* ============================================================
   SEARCH HISTORY / RECENT SEARCHES
   ============================================================ */
function ssSaveSearchHistory(prefs) {
  let hist = ssGet(SS_STORAGE.history, []);
  const label = prefs.title || prefs.skills || prefs.industry || 'General Search';
  hist = hist.filter(h => h.label !== label); // avoid duplicate chips
  hist.unshift({ ...prefs, label, ts: Date.now() });
  hist = hist.slice(0, 8);
  ssSet(SS_STORAGE.history, hist);
  ssRenderHistory();
}
function ssRenderHistory() {
  const hist = ssGet(SS_STORAGE.history, []);
  const wrap = document.getElementById('ss-recent-list');
  const outer = document.getElementById('ss-recent-wrap');
  if (!wrap || !outer) return;
  if (!hist.length) { outer.style.display = 'none'; return; }
  outer.style.display = '';
  wrap.innerHTML = hist.map((h, i) => `
    <button class="ss-recent-chip" onclick="ssRerunHistory(${i})">${ssEsc(h.label)}</button>
  `).join('');
}
function ssRerunHistory(i) {
  const hist = ssGet(SS_STORAGE.history, []);
  const prefs = hist[i];
  if (!prefs) return;
  ssApplyPrefsToForm(prefs);
  ssSet(SS_STORAGE.prefs, prefs);
  ssShowLoading();
  requestAnimationFrame(() => setTimeout(() => ssRunSearch(prefs), 0));
}

/* ============================================================
   INIT — called every time the Smart Search view is shown
   ============================================================ */
function ssInit() {
  ssUpdateBookmarkCount();
  ssRenderHistory();
  ssRenderBookmarksList();
  const last = ssGet(SS_STORAGE.prefs, null);
  if (last) ssApplyPrefsToForm(last);
}

/* ============================================================
   HOOK INTO showView() — same pattern used by talent-board.js
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const _prevShowView = window.showView;
  window.showView = function (id) {
    if (typeof _prevShowView === 'function') _prevShowView(id);
    if (id === 'smart-search') {
      requestAnimationFrame(() => ssInit());
    }
  };
});
