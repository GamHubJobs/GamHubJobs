/* ============================================================
   CAREER GUIDE HUB — ENGINE
   career-hub.js

   The Career Guide page (#view-career-guide) is now a career-
   development hub with six tabs, rendered into #ch-root:
     Explore     — searchable/filterable career profiles
     Roadmaps    — 6-stage roadmaps with trackable readiness checklists
     Skills Gap  — compares the user's CV (CV Builder data, stored on
                   this device) with a career's requirements and builds
                   a personalised development plan
     Grow        — professional development resources
     Gambia & Africa — live GamHub Jobs listing counts (verified, from
                   the site's own listings) + clearly labelled general
                   guidance
     Match Quiz  — the original 20-question assessment (career-guide.js),
                   unchanged, shown in #ch-quiz-panel

   No network calls, no AI. Progress (career goal, roadmap checklist,
   skill self-assessment, completed guides) is stored via GHJProgress
   (device + the user's account when signed in).
   Depends on: career-paths-data.js (CP_*), ghj-progress.js,
   script.js (showView, toast, loadData, JOB_LISTINGS, filterJobs,
   showAuthModal, ghjOpenEntityFromRoute), career-guide.js (cgInit,
   cgComputeResults), interview-prep.js (ipOpenForJob — interview
   practice is always launched for a specific job).
   ============================================================ */

const CH_STATE = {
  tab: 'explore',
  profile: null,          // career id open in Explore
  search: '', group: '',
  roadmapId: '', gapId: '',
  grow: { search: '', tag: '' },
  routeHandled: false,
};

const CH_GROUPS = {
  tech:      { name: 'Technology & Engineering', ids: ['it', 'data', 'engineering'] },
  business:  { name: 'Business & Finance',       ids: ['finance', 'banking', 'business', 'marketing', 'hr', 'pm'] },
  service:   { name: 'Health, Education & Agriculture', ids: ['healthcare', 'education', 'agriculture'] },
  enterprise:{ name: 'Creative & Enterprise',    ids: ['creative', 'entrepreneurship'] },
};

/* ── Helpers ── */
function chEsc(s) { return (typeof ipEsc === 'function') ? ipEsc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function chRoot() { return document.getElementById('ch-root'); }
function chProg() { return GHJProgress.get('career'); }
function chCareer(id) { return CP_CAREERS[id] || null; }
function chToast(m, t) { if (typeof toast === 'function') toast(m, t || 'default'); }
function chTrack(name, params) { try { if (typeof _gtag === 'function') _gtag(name, params); } catch (e) {} }

/* ── Live GamHub Jobs listings (verified, from the site's own data) ── */
function chOpenJobs() {
  return (typeof ghjOpenJobs === 'function') ? ghjOpenJobs() : [];
}
function chJobsFor(id) {
  const c = chCareer(id); if (!c) return [];
  // Match from the start of a word, so "it " does not match "Audit Officer".
  const words = t => ' ' + t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trimStart();
  const kws = (c.jobKeywords || []).map(words);
  return chOpenJobs().filter(j => {
    const hay = words([j.title, j.category, j.industry].join(' ') + ' ');
    return kws.some(k => hay.indexOf(k) !== -1);
  });
}
/* Numbers for all open jobs, also those that are not on this device (count_jobs in the database). */
let chCounts = null;
async function chLoadCounts() {
  const P = window.GHJPlatform;
  if (!P || chCounts) return;
  chCounts = {};
  try {
    await P.load('jobs');
    if (P.isWhole('jobs')) return;
    chCounts = await P.countJobs(Object.fromEntries(Object.keys(CP_CAREERS).map(id => [id, CP_CAREERS[id].jobKeywords || []])));
    if (currentView === 'career-guide' && CH_STATE.tab !== 'quiz' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) chRender();
  } catch (e) { chCounts = null; }
}
const chOwn = (list) => list.filter(j => !j._db);
const chJobCount = (id) => (chCounts && chCounts[id] !== undefined ? chOwn(chJobsFor(id)).length + chCounts[id] : chJobsFor(id).length);
function chBrowseJobs(id) {
  const c = chCareer(id);
  if (typeof showView !== 'function') return;
  showView('job-search');
  setTimeout(() => {
    const kw = document.getElementById('js-keyword');
    const cat = document.getElementById('js-cat');
    const jobs = chJobsFor(id);
    // Use the keyword that actually matches live listings, if any.
    let best = (c && c.jobKeywords && c.jobKeywords[0]) || '';
    if (jobs.length && c) {
      const counts = c.jobKeywords.map(k => [k, jobs.filter(j => (j.title + ' ' + j.category).toLowerCase().indexOf(k.toLowerCase()) !== -1).length]);
      counts.sort((a, b) => b[1] - a[1]); best = counts[0][0];
    }
    if (kw) kw.value = best.trim();
    if (cat) cat.value = '';
    if (typeof filterJobs === 'function') filterJobs();
  }, 60);
  chTrack('ch_browse_jobs', { career: id });
}
function chBrowseType(type) {
  if (typeof showView !== 'function') return;
  showView('job-search');
  setTimeout(() => {
    const kw = document.getElementById('js-keyword'); const cat = document.getElementById('js-cat'); const typ = document.getElementById('js-type');
    if (kw) kw.value = ''; if (cat) cat.value = ''; if (typ) typ.value = type;
    if (typeof filterJobs === 'function') filterJobs();
  }, 60);
}

/* ============================================================
   ENTRY
   ============================================================ */
function chInit() {
  if (!chRoot()) { if (typeof cgInit === 'function') cgInit(); return; }
  // A shared /career-guidance link is a quiz-results link: open the quiz.
  if (!CH_STATE.routeHandled) {
    CH_STATE.routeHandled = true;
    if (window.location.pathname.replace(/\/$/, '') === '/career-guidance') CH_STATE.tab = 'quiz';
  }
  const target = chProg().target;
  if (!CH_STATE.roadmapId) CH_STATE.roadmapId = target || 'it';
  if (!CH_STATE.gapId) CH_STATE.gapId = target || 'it';
  chRender();
  chLoadCounts();
}

GHJProgress.onChange((reason) => {
  if (reason === 'remote' && typeof currentView !== 'undefined' && currentView === 'career-guide' && CH_STATE.tab !== 'quiz') chRender();
});

function chSetTab(tab) {
  CH_STATE.tab = tab;
  if (tab !== 'explore') CH_STATE.profile = null;
  chRender();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  chTrack('ch_tab', { tab });
}

function chRender() {
  const root = chRoot(); if (!root) return;
  const quiz = document.getElementById('ch-quiz-panel');
  const tabs = [['explore', 'Explore'], ['roadmap', 'Roadmaps'], ['gap', 'Skills Gap'], ['grow', 'Grow'], ['local', 'Gambia & Africa'], ['quiz', 'Match Quiz']];
  const tabsHTML = `<div class="ip-tabs" role="tablist" aria-label="Career Guide sections">${tabs.map(([k, l]) =>
    `<button type="button" role="tab" class="ip-tab${CH_STATE.tab === k ? ' active' : ''}" aria-selected="${CH_STATE.tab === k}" id="ch-tab-${k}" onclick="chSetTab('${k}')">${l}</button>`).join('')}</div>`;

  if (CH_STATE.tab === 'quiz') {
    root.innerHTML = tabsHTML;
    if (quiz) quiz.hidden = false;
    if (typeof cgInit === 'function') cgInit();
    return;
  }
  if (quiz) quiz.hidden = true;

  let body = '';
  if (CH_STATE.tab === 'explore') body = CH_STATE.profile ? chProfileHTML(CH_STATE.profile) : chExploreHTML();
  else if (CH_STATE.tab === 'roadmap') body = chRoadmapHTML();
  else if (CH_STATE.tab === 'gap') body = chGapHTML();
  else if (CH_STATE.tab === 'grow') body = chGrowHTML();
  else body = chLocalHTML();
  root.innerHTML = `${tabsHTML}${chGoalBannerHTML()}<div class="ip-tabpanel" role="tabpanel" aria-labelledby="ch-tab-${CH_STATE.tab}">${body}</div>`;
}

/* ── Career goal banner ── */
function chRoadmapPct(id) {
  const c = chCareer(id); if (!c) return 0;
  const checks = chProg().checks[id] || [];
  let total = 0;
  c.roadmap.forEach((st, i) => { total += (CP_STAGES[i].readiness.length + 1) + st.projects.length; });
  return total ? Math.round(checks.filter(x => /^s\d+[rp]\d+$/.test(x)).length / total * 100) : 0;
}
function chGoalBannerHTML() {
  const id = chProg().target; const c = chCareer(id);
  if (!c) return '';
  return `<div class="ch-goal" role="status">
    <span class="ch-goal-icon" aria-hidden="true">${c.icon}</span>
    <div class="ch-goal-text"><span class="ip-muted">My career goal</span><strong>${chEsc(c.name)}</strong></div>
    <div class="ch-goal-prog"><span class="ip-bar"><span style="width:${chRoadmapPct(id)}%"></span></span><span class="ip-muted">${chRoadmapPct(id)}% of roadmap</span></div>
    <div class="ch-goal-actions">
      <button type="button" class="btn btn-ghost btn-sm" onclick="CH_STATE.roadmapId='${id}';chSetTab('roadmap')">Roadmap</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="CH_STATE.gapId='${id}';chSetTab('gap')">Skills gap</button>
    </div>
  </div>`;
}

function chSetGoal(id) {
  const cur = chProg().target;
  GHJProgress.update('career', d => { d.target = cur === id ? '' : id; });
  CH_STATE.roadmapId = id; CH_STATE.gapId = id;
  chRender();
  chToast(cur === id ? 'Career goal removed' : 'Saved as your career goal', 'success');
  chTrack('ch_set_goal', { career: id });
}

/* ============================================================
   EXPLORE
   ============================================================ */
function chExploreHTML() {
  return `
    <div class="ip-section-head">
      <h3>Explore careers</h3>
      <p>Browse ${Object.keys(CP_CAREERS).length} career paths: what the work involves, the skills and qualifications needed, and how to get started. Not sure where to begin? <button type="button" class="ip-link-btn" id="ch-quiz-cta" onclick="chSetTab('quiz')">Take the Career Match Quiz</button>.</p>
    </div>
    <div class="ip-filters">
      <input type="search" class="form-control ip-search" placeholder="Search careers, skills or tools — e.g. Excel, nursing, design" value="${chEsc(CH_STATE.search)}" oninput="chExploreFilter('search', this.value)" aria-label="Search careers">
      <div class="ip-chips" role="group" aria-label="Filter by area">
        <button type="button" class="ip-chip${!CH_STATE.group ? ' on' : ''}" aria-pressed="${!CH_STATE.group}" onclick="chExploreFilter('group','')">All</button>
        ${Object.entries(CH_GROUPS).map(([k, g]) => `<button type="button" class="ip-chip${CH_STATE.group === k ? ' on' : ''}" aria-pressed="${CH_STATE.group === k}" onclick="chExploreFilter('group','${k}')">${chEsc(g.name)}</button>`).join('')}
      </div>
    </div>
    <div id="ch-career-grid" class="ch-grid">${chCareerCardsHTML()}</div>`;
}

function chExploreFilter(field, value) {
  CH_STATE[field] = value;
  if (field === 'group') { chRender(); return; }
  const grid = document.getElementById('ch-career-grid');
  if (grid) grid.innerHTML = chCareerCardsHTML();
}

function chCareerCardsHTML() {
  const s = CH_STATE.search.trim().toLowerCase();
  const ids = Object.keys(CP_CAREERS).filter(id => {
    if (CH_STATE.group && CH_GROUPS[CH_STATE.group].ids.indexOf(id) === -1) return false;
    if (!s) return true;
    const c = CP_CAREERS[id];
    const hay = [c.name, c.role, c.overview, c.industry].concat(c.entryRoles, c.tools, c.technical.map(t => t.name), c.certifications, c.progression).join(' ').toLowerCase();
    return hay.indexOf(s) !== -1;
  });
  if (!ids.length) return `<div class="ip-empty" style="grid-column:1/-1">No careers match “${chEsc(CH_STATE.search)}”. Try a broader word, or clear the filter.</div>`;
  const goal = chProg().target;
  return ids.map(id => {
    const c = CP_CAREERS[id]; const n = chJobCount(id);
    return `<button type="button" class="ch-card" onclick="chOpenProfile('${id}')">
      <span class="ch-card-top"><span class="ch-card-icon" aria-hidden="true">${c.icon}</span>${goal === id ? '<span class="ip-tag ip-tag-level">My goal</span>' : ''}</span>
      <span class="ch-card-name">${chEsc(c.name)}</span>
      <span class="ch-card-role">${chEsc(c.role)}</span>
      <span class="ch-card-meta">${chEsc(c.entryRoles.slice(0, 2).join(' · '))}</span>
      <span class="ch-card-jobs">${n ? `${n} open role${n > 1 ? 's' : ''} on GamHub Jobs` : 'No matching listings right now'}</span>
    </button>`;
  }).join('');
}

function chOpenProfile(id) {
  if (!chCareer(id)) return;
  CH_STATE.tab = 'explore'; CH_STATE.profile = id;
  GHJProgress.update('career', d => { d.viewed = d.viewed.filter(x => x !== id).concat(id).slice(-30); });
  chRender();
  if (window.GHJPlatform && !GHJPlatform.isWhole('jobs')) {
    GHJPlatform.fetchJobs({ starts: chCareer(id).jobKeywords || [], sort: 'latest' }).then(got => { if (got.length && CH_STATE.profile === id && CH_STATE.tab === 'explore') chRender(); }, () => {});
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  chTrack('ch_view_profile', { career: id });
}

function chList(items) { return `<ul class="ch-list">${items.map(x => `<li>${chEsc(x)}</li>`).join('')}</ul>`; }

function chProfileHTML(id) {
  const c = chCareer(id); if (!c) return chExploreHTML();
  const jobs = chJobsFor(id);
  const open = chJobCount(id);
  const isGoal = chProg().target === id;
  const section = (title, inner, open) => `<details class="ch-sec"${open ? ' open' : ''}><summary>${chEsc(title)}</summary><div class="ch-sec-body">${inner}</div></details>`;
  return `
    <button type="button" class="btn btn-ghost btn-sm ch-back" onclick="CH_STATE.profile=null;chRender()">← All careers</button>
    <div class="ch-profile-head">
      <span class="ch-profile-icon" aria-hidden="true">${c.icon}</span>
      <div><h3>${chEsc(c.name)}</h3><p class="ip-muted">${chEsc(c.role)}</p></div>
    </div>
    <p class="ch-overview">${chEsc(c.overview)}</p>
    <div class="ch-actions">
      <button type="button" class="btn ${isGoal ? 'btn-ghost' : 'btn-gold'} btn-sm" onclick="chSetGoal('${id}')">${isGoal ? '✓ My career goal' : 'Set as my career goal'}</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="CH_STATE.roadmapId='${id}';chSetTab('roadmap')">View roadmap</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="CH_STATE.gapId='${id}';chSetTab('gap')">Check my skills gap</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="chBrowseJobs('${id}')">${open ? `Find jobs (${open} open)` : 'Search jobs'}</button>
    </div>

    <div class="ch-progression" aria-label="Typical career progression">
      ${c.progression.map((p, i) => `<div class="ch-step"><span class="ch-step-n">${i + 1}</span><span class="ch-step-name">${chEsc(p)}</span><span class="ch-step-stage">${chEsc(CP_STAGES[i].name)}</span></div>`).join('')}
    </div>

    <section class="ip-panel ch-practice">
      <h4>Prepare for a real vacancy</h4>
      ${jobs.length ? `<p class="ip-muted">Interview practice is built into each job listing, with questions taken from that job’s own requirements.</p>
        ${jobs.slice(0, 5).map(j => `<div class="ip-cat-row">
          <span><strong>${chEsc(j.title)}</strong>${j.company ? ` <span class="ip-muted">· ${chEsc(j.company)}</span>` : ''}</span>
          <button type="button" class="btn btn-ghost btn-sm" onclick="ghjOpenEntityFromRoute({type:'job',id:'${chEsc(String(j.id)).replace(/'/g, '&#39;')}'},{})">View job</button>
          <button type="button" class="btn btn-gold btn-sm" onclick="ipOpenForJob('${chEsc(String(j.id)).replace(/'/g, '&#39;')}')">Practice Interview</button>
        </div>`).join('')}
        ${open > 5 ? `<button type="button" class="ip-link-btn" onclick="chBrowseJobs('${id}')">See all ${open} related jobs</button>` : ''}`
        : '<p class="ip-muted">There are no open roles for this path on GamHub Jobs right now. When one is listed, you can practise an interview for it from its job page.</p>'}
    </section>

    ${section('Main responsibilities', chList(c.responsibilities), true)}
    ${section('Education & qualifications', chList(c.qualifications), true)}
    <div class="ip-two-col ch-skill-cols">
      <div class="ip-panel"><h5>Essential technical skills</h5>${chList(c.technical.map(t => t.name))}</div>
      <div class="ip-panel"><h5>Relevant soft skills</h5>${chList(c.soft.map(t => t.name))}</div>
    </div>
    ${section('Recommended certifications', chList(c.certifications) + '<p class="ip-muted">Options, not requirements — check what employers in your target role ask for.</p>')}
    ${section('Typical entry-level positions', chList(c.entryRoles))}
    ${section('Tools & software', `<div class="ch-tags">${c.tools.map(t => `<span class="ip-tag">${chEsc(t)}</span>`).join('')}</div>`)}
    ${section('Practical ways to gain experience', chList(c.gainExperience))}
    ${section('In The Gambia & Africa', chList(c.local) + `<p class="ch-note">General guidance — not official statistics. ${jobs.length ? `GamHub Jobs currently lists <strong>${jobs.length}</strong> open role${jobs.length > 1 ? 's' : ''} related to this path.` : 'There are no matching open listings on GamHub Jobs right now.'}</p>`)}
    ${section('Learning resources', `<ul class="ch-list">${c.resources.map(r => `<li><a href="${chEsc(r.url)}" target="_blank" rel="noopener noreferrer">${chEsc(r.name)}</a></li>`).join('')}</ul><p class="ip-muted">External sites open in a new tab. Many offer free courses or financial aid.</p>`)}
  `;
}

/* ============================================================
   ROADMAPS
   ============================================================ */
function chCareerSelect(current, handler, label) {
  return `<label class="ch-select-label">${chEsc(label)}
    <select class="form-control" onchange="${handler}(this.value)">
      ${Object.entries(CP_CAREERS).map(([id, c]) => `<option value="${id}"${id === current ? ' selected' : ''}>${chEsc(c.name)}</option>`).join('')}
    </select></label>`;
}

function chStagePct(id, i) {
  const c = chCareer(id); const checks = chProg().checks[id] || [];
  const total = (CP_STAGES[i].readiness.length + 1) + c.roadmap[i].projects.length;
  const done = checks.filter(x => x.indexOf('s' + i + 'r') === 0 || x.indexOf('s' + i + 'p') === 0).length;
  return Math.round(done / total * 100);
}

function chRoadmapHTML() {
  const id = CH_STATE.roadmapId || 'it';
  const c = chCareer(id);
  const checks = chProg().checks[id] || [];
  const pcts = c.roadmap.map((_, i) => chStagePct(id, i));
  let current = pcts.findIndex(p => p < 100); if (current === -1) current = 5;
  const box = (key, text) => {
    const on = checks.indexOf(key) !== -1;
    return `<label class="ip-check"><input type="checkbox" ${on ? 'checked' : ''} onchange="chToggleCheck('${id}','${key}',this.checked)"> <span>${chEsc(text)}</span></label>`;
  };
  return `
    <div class="ip-section-head">
      <h3>Career roadmap</h3>
      <p>Six stages from beginner to leadership. Tick projects and readiness indicators as you achieve them — your progress is saved.</p>
    </div>
    <div class="ch-toolbar">
      ${chCareerSelect(id, 'chSetRoadmap', 'Career path')}
      <button type="button" class="btn ${chProg().target === id ? 'btn-ghost' : 'btn-gold'} btn-sm" onclick="chSetGoal('${id}')">${chProg().target === id ? '✓ My career goal' : 'Set as my goal'}</button>
    </div>
    <ol class="ch-stepper" aria-label="Roadmap stages">
      ${CP_STAGES.map((st, i) => `<li class="ch-stepper-item${i === current ? ' current' : ''}${pcts[i] === 100 ? ' done' : ''}">
        <a href="#ch-stage-${i}" onclick="event.preventDefault();chOpenStage(${i})"><span class="ch-stepper-dot">${pcts[i] === 100 ? '✓' : i + 1}</span><span class="ch-stepper-name">${chEsc(st.name)}</span><span class="ch-stepper-pct">${pcts[i]}%</span></a>
      </li>`).join('')}
    </ol>
    ${c.roadmap.map((r, i) => {
      const st = CP_STAGES[i];
      return `<details class="ch-stage${i === current ? ' current' : ''}" id="ch-stage-${i}"${i === current ? ' open' : ''}>
        <summary>
          <span class="ch-stage-n">${i + 1}</span>
          <span class="ch-stage-head"><span class="ch-stage-name">${chEsc(st.name)} <span class="ip-muted">— ${chEsc(c.progression[i])}</span></span><span class="ip-muted">${chEsc(st.short)}</span></span>
          <span class="ch-stage-pct"><span class="ip-bar"><span style="width:${pcts[i]}%"></span></span>${pcts[i]}%</span>
        </summary>
        <div class="ch-stage-body">
          <div class="ch-stage-grid">
            <div><h5>Skills to develop</h5>${chList(r.skills)}</div>
            <div><h5>Knowledge to acquire</h5>${chList(st.knowledge)}</div>
            <div><h5>Practical experience</h5>${chList(st.experience)}</div>
            <div><h5>Certifications &amp; training</h5>${chList(r.certs)}</div>
          </div>
          <h5>Suggested projects</h5>
          ${r.projects.map((p, j) => box('s' + i + 'p' + j, p)).join('')}
          <h5>Readiness indicators — you are ready to progress when…</h5>
          ${st.readiness.map((p, j) => box('s' + i + 'r' + j, p)).join('')}
          ${box('s' + i + 'r' + st.readiness.length, r.ready)}
          ${i <= 2 ? `<h5>Recommended learning resources</h5><ul class="ch-list">${c.resources.map(x => `<li><a href="${chEsc(x.url)}" target="_blank" rel="noopener noreferrer">${chEsc(x.name)}</a></li>`).join('')}</ul>` : ''}
        </div>
      </details>`;
    }).join('')}
    <p class="ip-disclaimer">Roadmaps are general guidance. Real career paths vary by employer, sector and country — use them as a planning tool, not a rule.</p>`;
}

function chSetRoadmap(id) { CH_STATE.roadmapId = id; chRender(); }
function chOpenStage(i) {
  const el = document.getElementById('ch-stage-' + i);
  if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
function chToggleCheck(id, key, on) {
  GHJProgress.update('career', d => {
    const arr = (d.checks[id] || []).filter(x => x !== key);
    if (on) arr.push(key);
    d.checks[id] = arr;
  });
  // Update stage % and stepper in place (keeps the open <details> state).
  if (CH_STATE.tab === 'roadmap') {
    const openIds = Array.from(document.querySelectorAll('.ch-stage[open]')).map(e => e.id);
    const y = window.scrollY;
    chRender();
    openIds.forEach(x => { const el = document.getElementById(x); if (el) el.open = true; });
    window.scrollTo(0, y);
  }
}

/* ============================================================
   SKILLS GAP ANALYSIS
   ============================================================ */
function chCvText() {
  let cv = null;
  try { cv = (typeof loadData === 'function') ? loadData('cvData') : null; } catch (e) { cv = null; }
  if (!cv || typeof cv !== 'object') return { cv: null, text: '', expCount: 0 };
  const parts = [cv.title, cv.summary];
  const list = (a) => Array.isArray(a) ? a : [];
  list(cv.skills).forEach(s => parts.push(s && s.name));
  list(cv.competencies).forEach(s => parts.push(s && s.name));
  list(cv.experience).forEach(e => e && parts.push(e.title, e.org, e.desc));
  list(cv.education).forEach(e => e && parts.push(e.qualification, e.institution));
  list(cv.certifications).forEach(e => e && parts.push(e.name, e.org));
  list(cv.achievements).forEach(e => e && parts.push(e.title, e.tools, e.desc));
  list(cv.languages).forEach(e => e && parts.push(e.lang));
  const text = ' ' + parts.filter(Boolean).join(' \n ').toLowerCase().replace(/\s+/g, ' ') + ' ';
  const expCount = list(cv.experience).filter(e => e && (String(e.title || '').trim() || String(e.org || '').trim())).length;
  const hasContent = text.trim().length > 0;
  return { cv: hasContent ? cv : null, text: hasContent ? text : '', expCount };
}

function chTermIn(text, term) {
  const t = String(term).toLowerCase();
  if (!text) return false;
  if (/^[a-z0-9]+$/.test(t)) return new RegExp('\\b' + t + '(?:s|es|ed|ing)?\\b').test(text);
  return text.indexOf(t) !== -1;
}

function chAnalyse(id) {
  const c = chCareer(id); const cv = chCvText();
  const self = (chProg().selfSkills[id]) || {};
  const rate = (arr, prefix) => arr.map((s, i) => {
    const key = prefix + i;
    const hit = (s.terms || []).find(t => chTermIn(cv.text, t));
    const st = self[key] || '';
    return { key, name: s.name, stage: s.stage || 0, fromCv: !!hit, matched: hit || '', self: st, have: !!hit || st === 'have', learning: st === 'learning' };
  });
  const tech = rate(c.technical, 't'), soft = rate(c.soft, 'o');
  const techPct = Math.round(tech.filter(s => s.have).length / tech.length * 100);
  const softPct = Math.round(soft.filter(s => s.have).length / soft.length * 100);
  // Certifications already on the CV: match distinctive tokens (acronyms / names).
  const certs = c.certifications.map(name => {
    // Match only the certification's leading identifier (its first acronym,
    // e.g. "AAT" in "AAT or ACCA Foundations…", else its first two words) so
    // a name that merely mentions another body is not counted as held.
    const acr = name.match(/\b[A-Z][A-Z0-9+-]{2,}\b/);
    const lead = acr ? acr[0] : (name.match(/^[A-Za-z]+ [A-Za-z]+/) || [''])[0];
    const has = !!lead && chTermIn(cv.text, lead.toLowerCase());
    return { name, has };
  });
  // Transparent stage estimate.
  let stage = 0;
  if (techPct >= 25) stage = 1;
  if (techPct >= 25 && cv.expCount >= 1) stage = 2;
  if (techPct >= 55 && cv.expCount >= 2) stage = 3;
  if (techPct >= 80 && cv.expCount >= 4) stage = 4;
  return { c, hasCv: !!cv.cv, expCount: cv.expCount, tech, soft, techPct, softPct, certs, stage };
}

function chGapHTML() {
  const id = CH_STATE.gapId || 'it';
  const a = chAnalyse(id); const c = a.c;
  const missing = a.tech.filter(s => !s.have).sort((x, y) => x.stage - y.stage);
  const learning = missing.filter(s => s.learning);
  const priority = (s) => s.stage <= a.stage + 1 ? ['High', 'high'] : s.stage <= a.stage + 2 ? ['Medium', 'med'] : ['Later', 'later'];

  const cvNotice = a.hasCv
    ? `<p class="ip-muted">Compared with the CV saved in the CV Builder on this device (skills, experience, education, certifications and projects). You can correct anything below.</p>`
    : `<div class="ch-callout"><strong>No CV found on this device.</strong> Build your CV to analyse it automatically, or mark the skills you have below.
        <div style="margin-top:10px"><button type="button" class="btn btn-gold btn-sm" onclick="showView('wizard')">Build my CV</button></div></div>`;

  const skillRow = (s) => `
    <div class="ch-skill-row">
      <div class="ch-skill-main">
        <span class="ch-skill-status ${s.have ? 'have' : s.learning ? 'learning' : 'gap'}" aria-hidden="true">${s.have ? '✓' : s.learning ? '…' : '○'}</span>
        <span><span class="ch-skill-name">${chEsc(s.name)}</span>
        <span class="ip-muted ch-skill-src">${s.fromCv ? `Found in your CV (“${chEsc(s.matched)}”)` : s.self === 'have' ? 'You marked this as a skill you have' : s.learning ? 'Currently learning' : 'Not found in your CV'}${s.stage !== undefined && 'stage' in s ? ` · expected at ${chEsc(CP_STAGES[s.stage].name)}` : ''}</span></span>
      </div>
      ${s.fromCv ? '' : `<div class="ip-chips ch-skill-ctrl" role="group" aria-label="Your level for ${chEsc(s.name)}">
        <button type="button" class="ip-chip${s.self === 'have' ? ' on' : ''}" aria-pressed="${s.self === 'have'}" onclick="chSetSelf('${id}','${s.key}','have')">Have it</button>
        <button type="button" class="ip-chip${s.self === 'learning' ? ' on' : ''}" aria-pressed="${s.self === 'learning'}" onclick="chSetSelf('${id}','${s.key}','learning')">Learning</button>
        <button type="button" class="ip-chip${!s.self ? ' on' : ''}" aria-pressed="${!s.self}" onclick="chSetSelf('${id}','${s.key}','')">Not yet</button>
      </div>`}
    </div>`;

  const plan = missing.slice(0, 6).map((s, i) => {
    const [label, cls] = priority(s);
    const r = c.roadmap[s.stage];
    return `<li class="ch-plan-item">
      <div class="ch-plan-head"><strong>${i + 1}. ${chEsc(s.name)}</strong><span class="ch-prio ch-prio-${cls}">${label} priority</span></div>
      <div class="ip-muted">Practise with: ${chEsc(r.projects[0])}. ${r.certs[0] ? 'Training: ' + chEsc(r.certs[0]) + '.' : ''}</div>
    </li>`;
  }).join('');

  return `
    <div class="ip-section-head">
      <h3>Skills gap analysis</h3>
      <p>See which skills you already have for a career, what is missing, and get a personalised development plan.</p>
    </div>
    <div class="ch-toolbar">
      ${chCareerSelect(id, 'chSetGap', 'Compare me with')}
      <button type="button" class="btn ${chProg().target === id ? 'btn-ghost' : 'btn-gold'} btn-sm" onclick="chSetGoal('${id}')">${chProg().target === id ? '✓ My career goal' : 'Save as my goal'}</button>
    </div>
    ${cvNotice}

    <div class="ip-stats ch-gap-stats">
      <div class="ip-stat"><div class="ip-stat-num">${a.techPct}%</div><div class="ip-stat-label">Technical skills matched</div></div>
      <div class="ip-stat"><div class="ip-stat-num">${a.softPct}%</div><div class="ip-stat-label">Soft skills matched</div></div>
      <div class="ip-stat"><div class="ip-stat-num">${missing.length}</div><div class="ip-stat-label">Skills to develop</div></div>
      <div class="ip-stat"><div class="ip-stat-num ch-stage-est">${chEsc(CP_STAGES[a.stage].name)}</div><div class="ip-stat-label">Estimated stage</div></div>
    </div>
    <p class="ip-muted">Estimated stage uses a simple rule: the share of technical skills matched (${a.techPct}%) and the number of roles listed in your CV (${a.expCount}). Reaching Intermediate needs 2+ roles and 55%+ of skills; Senior needs 4+ roles and 80%+. It is a rough guide, not an assessment.</p>

    <div class="ip-panel-grid">
      <section class="ip-panel"><h4>Technical skills</h4>${a.tech.map(skillRow).join('')}</section>
      <section class="ip-panel"><h4>Soft skills</h4>${a.soft.map(s => skillRow(Object.assign({}, s, { stage: undefined }))).join('')}</section>
    </div>

    <section class="ip-panel">
      <h4>Your personalised development plan</h4>
      ${missing.length ? `<ol class="ch-plan">${plan}</ol>
        ${learning.length ? `<p class="ip-muted">In progress: ${chEsc(learning.map(s => s.name).join(', '))}.</p>` : ''}` :
        '<p class="ip-good">✓ You have every technical skill listed for this path. Focus on experience, certifications and the readiness indicators in your roadmap.</p>'}
      <h5 class="ch-h5">Certifications &amp; training</h5>
      <ul class="ch-list">${a.certs.map(x => `<li>${x.has ? '<span class="ip-good">✓ On your CV:</span> ' : ''}${chEsc(x.name)}</li>`).join('')}</ul>
      <h5 class="ch-h5">Relevant practical projects for your stage</h5>
      ${chList(c.roadmap[Math.min(5, a.stage)].projects.concat(c.roadmap[Math.min(5, a.stage + 1)].projects.slice(0, 1)))}
      <div class="ch-actions" style="margin-top:14px">
        <button type="button" class="btn btn-gold btn-sm" onclick="CH_STATE.roadmapId='${id}';chSetTab('roadmap');setTimeout(function(){chOpenStage(${a.stage})},120)">Open my roadmap stage</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="showView('builder')">Update my CV</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="chBrowseJobs('${id}')">Find related jobs</button>
      </div>
    </section>
    <p class="ip-disclaimer">This comparison is based on keywords in your CV and your own self-assessment. It cannot judge your actual ability — treat it as a planning aid.</p>`;
}

function chSetGap(id) { CH_STATE.gapId = id; chRender(); }
function chSetSelf(id, key, val) {
  GHJProgress.update('career', d => {
    const m = Object.assign({}, d.selfSkills[id] || {});
    if (val) m[key] = val; else delete m[key];
    d.selfSkills[id] = m;
  });
  const y = window.scrollY; chRender(); window.scrollTo(0, y);
}

/* ============================================================
   GROW — professional development resources
   ============================================================ */
function chGrowHTML() {
  const done = chProg().guidesDone;
  const tags = Array.from(new Set(CP_GROW.map(g => g.tag)));
  return `
    <div class="ip-section-head">
      <h3>Professional development</h3>
      <p>${done.length} of ${CP_GROW.length} guides completed. Practical guidance for building your career.</p>
    </div>
    <div class="ip-filters">
      <input type="search" class="form-control ip-search" placeholder="Search — e.g. networking, remote, portfolio" value="${chEsc(CH_STATE.grow.search)}" oninput="chGrowFilter('search', this.value)" aria-label="Search guides">
      <div class="ip-chips" role="group" aria-label="Filter guides">
        <button type="button" class="ip-chip${!CH_STATE.grow.tag ? ' on' : ''}" aria-pressed="${!CH_STATE.grow.tag}" onclick="chGrowFilter('tag','')">All</button>
        ${tags.map(t => `<button type="button" class="ip-chip${CH_STATE.grow.tag === t ? ' on' : ''}" aria-pressed="${CH_STATE.grow.tag === t}" onclick="chGrowFilter('tag','${chEsc(t)}')">${chEsc(t)}</button>`).join('')}
      </div>
    </div>
    <div id="ch-grow-list" class="ip-guide-list">${chGrowListHTML()}</div>`;
}

function chGrowFilter(field, value) {
  CH_STATE.grow[field] = value;
  if (field === 'tag') { chRender(); return; }
  const list = document.getElementById('ch-grow-list');
  if (list) list.innerHTML = chGrowListHTML();
}

function chGrowListHTML() {
  const s = CH_STATE.grow.search.trim().toLowerCase();
  const done = chProg().guidesDone;
  const checks = chProg().checks.grow || [];
  const list = CP_GROW.filter(g => (!CH_STATE.grow.tag || g.tag === CH_STATE.grow.tag) &&
    (!s || [g.title, g.summary, g.tag].concat(g.points).join(' ').toLowerCase().indexOf(s) !== -1));
  if (!list.length) return `<div class="ip-empty">No guides match “${chEsc(CH_STATE.grow.search)}”.</div>`;
  return list.map(g => {
    const isDone = done.indexOf(g.id) !== -1;
    return `<details class="ip-guide" id="ch-grow-${g.id}">
      <summary>
        <span class="ip-guide-icon" aria-hidden="true">${g.icon}</span>
        <span class="ip-guide-head"><span class="ip-guide-title">${chEsc(g.title)}</span><span class="ip-guide-sum">${chEsc(g.summary)}</span></span>
        ${isDone ? '<span class="ip-tag ip-tag-done">Completed</span>' : `<span class="ip-tag">${chEsc(g.tag)}</span>`}
      </summary>
      <div class="ip-guide-body">
        <ol class="ip-guide-points">${g.points.map(p => `<li>${chEsc(p)}</li>`).join('')}</ol>
        ${g.checklist ? `<div class="ip-checklist"><h5>Checklist</h5>${g.checklist.map((c, i) => {
          const key = g.id + ':' + i; const on = checks.indexOf(key) !== -1;
          return `<label class="ip-check"><input type="checkbox" ${on ? 'checked' : ''} onchange="chToggleGrowCheck('${key}', this.checked)"> <span>${chEsc(c)}</span></label>`;
        }).join('')}</div>` : ''}
        <div class="ip-guide-actions">
          ${g.tool ? `<button type="button" class="btn btn-gold btn-sm" onclick="showView('${g.tool.view}')">${chEsc(g.tool.label)}</button>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" onclick="chMarkGrow('${g.id}', ${!isDone})">${isDone ? 'Mark as not completed' : '✓ Mark as completed'}</button>
        </div>
      </div>
    </details>`;
  }).join('');
}

function chMarkGrow(id, on) {
  GHJProgress.update('career', d => { d.guidesDone = d.guidesDone.filter(x => x !== id); if (on) d.guidesDone.push(id); });
  const list = document.getElementById('ch-grow-list');
  if (list) { list.innerHTML = chGrowListHTML(); const el = document.getElementById('ch-grow-' + id); if (el) el.open = true; }
  if (on) chToast('Guide marked as completed', 'success');
}
function chToggleGrowCheck(key, on) {
  GHJProgress.update('career', d => {
    const arr = (d.checks.grow || []).filter(x => x !== key);
    if (on) arr.push(key);
    d.checks.grow = arr;
  });
}

/* ============================================================
   GAMBIA & AFRICA — local relevance
   ============================================================ */
function chLocalHTML() {
  const n = window.GHJPlatform ? GHJPlatform.jobNumbers() : null, far = (n && chCounts) || {};
  const open = n ? chOwn(chOpenJobs()) : chOpenJobs();
  const total = open.length + (n ? n.total : 0);
  const interns = open.filter(j => /intern/i.test(j.type || '') || /intern|attachment|graduate trainee/i.test(j.title || '')).length + (far._intern || 0);
  const remote = open.filter(j => /remote/i.test((j.type || '') + ' ' + (j.location || ''))).length + (far._remote || 0);
  const byCat = n ? Object.assign({}, n.facets.cat) : {};
  open.forEach(j => { const k = j.category || 'Other'; byCat[k] = (byCat[k] || 0) + 1; });
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const pathCounts = Object.keys(CP_CAREERS).map(id => [id, chJobCount(id)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const live = total ? `
    <div class="ip-stats">
      <div class="ip-stat"><div class="ip-stat-num">${total}</div><div class="ip-stat-label">Open roles listed</div></div>
      <div class="ip-stat"><div class="ip-stat-num">${cats.length}</div><div class="ip-stat-label">Job categories</div></div>
      <div class="ip-stat"><div class="ip-stat-num">${interns}</div><div class="ip-stat-label">Internship / graduate roles</div></div>
      <div class="ip-stat"><div class="ip-stat-num">${remote}</div><div class="ip-stat-label">Remote roles</div></div>
    </div>
    <div class="ip-panel-grid">
      <section class="ip-panel"><h4>Open roles by category</h4>
        ${cats.map(([k, n]) => `<div class="ip-cat-row"><span>${chEsc(k)}</span><span class="ip-score-pill ch-count">${n}</span></div>`).join('')}
      </section>
      <section class="ip-panel"><h4>Career paths with open roles</h4>
        ${pathCounts.length ? pathCounts.map(([id, n]) => `<div class="ip-cat-row"><span>${CP_CAREERS[id].icon} ${chEsc(CP_CAREERS[id].name)}</span><button type="button" class="btn btn-ghost btn-sm" onclick="chBrowseJobs('${id}')">${n} role${n > 1 ? 's' : ''} →</button></div>`).join('') : '<p class="ip-muted">No matches right now.</p>'}
      </section>
    </div>
    <div class="ch-actions">
      <button type="button" class="btn btn-gold btn-sm" onclick="showView('job-search')">Browse all jobs</button>
      ${interns ? `<button type="button" class="btn btn-ghost btn-sm" onclick="chBrowseType('Internship')">Internships</button>` : ''}
      <button type="button" class="btn btn-ghost btn-sm" onclick="showView('companies')">Explore companies</button>
    </div>` : `<div class="ip-empty">There are no open listings on GamHub Jobs right now. Check back soon or <button type="button" class="ip-link-btn" onclick="showView('job-search')">open Job Search</button>.</div>`;

  return `
    <div class="ip-section-head">
      <h3>Careers in The Gambia &amp; Africa</h3>
      <p>Two kinds of information are shown here and kept separate on purpose.</p>
    </div>
    <section class="ch-block ch-block-verified">
      <div class="ch-block-label"><span class="ch-badge ch-badge-verified">Live data</span> From GamHub Jobs listings right now</div>
      ${live}
      <p class="ip-muted">Counts are calculated from the roles currently listed on GamHub Jobs (closed deadlines excluded). They describe this site only, not the whole job market.</p>
    </section>

    <section class="ch-block">
      <div class="ch-block-label"><span class="ch-badge">General guidance</span> Practical career advice — not official statistics</div>
      <div class="ch-local-grid">
        ${CP_LOCAL.map(s => `<div class="ip-panel"><h4>${s.icon} ${chEsc(s.title)}</h4>${chList(s.points)}</div>`).join('')}
      </div>
      <p class="ip-disclaimer">This guidance is general and may not reflect current conditions. For official labour-market information, salaries or programme requirements, consult government sources, professional bodies, employers and your institution’s careers office. Never pay a fee to be offered a job.</p>
    </section>`;
}

/* ── From quiz results → career path ── */
function chOpenFromQuiz() {
  let id = null;
  try {
    const ranked = (typeof cgComputeResults === 'function') ? cgComputeResults() : [];
    if (ranked && ranked[0]) id = CP_QUIZ_MAP[ranked[0].careerId] || null;
  } catch (e) { id = null; }
  if (!id) { chSetTab('explore'); return; }
  chOpenProfile(id);
}
