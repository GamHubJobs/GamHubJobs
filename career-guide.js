/* ============================================================
   CAREER GUIDANCE SYSTEM
   Deterministic, rule-based, entirely client-side. No AI APIs,
   no server calls — every recommendation is produced by summing
   pre-authored weighted scores from a fixed questionnaire.
   ============================================================ */

/* ---------- 1. CAREER CATEGORIES ---------- */
const CG_CATEGORIES = [
  { id: 'tech',          name: 'Technology & Software',                 icon: '💻', blurb: 'Building, coding, and maintaining digital systems and tools.',            values: 'logical problem-solving, building things that work, and continuous learning', roles: ['Software Developer', 'IT Support Specialist', 'Web Developer', 'Data Analyst', 'Systems Administrator'] },
  { id: 'business',      name: 'Business, Management & Entrepreneurship', icon: '📈', blurb: 'Leading teams, running operations, and growing organizations.',            values: 'leadership, organization, and driving results',                              roles: ['Business Manager', 'Operations Coordinator', 'Entrepreneur', 'Project Manager', 'Administrative Officer'] },
  { id: 'creative',      name: 'Creative, Design & Media',              icon: '🎨', blurb: 'Expressing ideas visually, in writing, or through media.',               values: 'originality, aesthetics, and storytelling',                                   roles: ['Graphic Designer', 'Content Creator', 'Photographer', 'Videographer', 'Copywriter'] },
  { id: 'healthcare',    name: 'Healthcare & Life Sciences',            icon: '🩺', blurb: 'Caring for people\'s health and wellbeing.',                             values: 'compassion, precision, and service to others',                                roles: ['Nurse', 'Pharmacy Assistant', 'Lab Technician', 'Community Health Worker', 'Nutritionist'] },
  { id: 'education',     name: 'Education & Training',                 icon: '📚', blurb: 'Teaching, mentoring, and helping others grow their knowledge.',          values: 'patience, clear communication, and mentorship',                               roles: ['Teacher', 'Corporate Trainer', 'Private Tutor', 'Curriculum Developer', 'School Administrator'] },
  { id: 'sales',         name: 'Sales, Marketing & Customer Relations', icon: '📣', blurb: 'Connecting people with products, services, and ideas.',                values: 'persuasion, relationship-building, and confidence',                           roles: ['Sales Executive', 'Marketing Officer', 'Customer Relations Officer', 'Brand Ambassador', 'Business Development Officer'] },
  { id: 'finance',       name: 'Finance, Accounting & Banking',         icon: '💰', blurb: 'Managing money, budgets, and financial systems.',                       values: 'accuracy, discipline, and analytical thinking',                               roles: ['Accountant', 'Bank Teller', 'Auditor', 'Financial Analyst', 'Bookkeeper'] },
  { id: 'engineering',   name: 'Engineering, Trades & Technical Ops',   icon: '🔧', blurb: 'Building, fixing, and operating physical systems and infrastructure.',   values: 'hands-on problem-solving, precision, and practical skill',                    roles: ['Electrician', 'Mechanic', 'Civil Engineer', 'Maintenance Technician', 'Construction Supervisor'] },
  { id: 'publicservice', name: 'Public Service, NGO & Governance',     icon: '🏛️', blurb: 'Serving communities through government, policy, or non-profit work.',    values: 'integrity, community impact, and public responsibility',                      roles: ['Civil Servant', 'NGO Program Officer', 'Policy Analyst', 'Community Organizer', 'Social Worker'] },
  { id: 'hospitality',   name: 'Hospitality, Tourism & Service',       icon: '🌴', blurb: 'Creating great experiences for guests, travelers, and customers.',       values: 'warmth, adaptability, and attention to detail',                               roles: ['Hotel Front Desk Officer', 'Tour Guide', 'Chef', 'Event Planner', 'Restaurant Manager'] },
];

/* ---------- 2. QUESTIONNAIRE ----------
   Every question is either single-select (exactly 1 required) or
   multi-select (1..maxSelect required). Each option carries a
   `weights` map (categoryId -> score) and a `tag` (a short, plain-
   language reason used later to explain the result). Nothing here
   is generated at runtime — it's all fixed, authored data. */
const CG_QUESTIONS = [
  {
    id: 'interest', type: 'multi', maxSelect: 2,
    title: 'Which activities sound most enjoyable to you?',
    subtitle: 'Pick up to 2.',
    options: [
      { label: 'Building or troubleshooting software, apps, or gadgets', tag: 'enjoy building and troubleshooting technology', weights: { tech: 3, engineering: 1 } },
      { label: 'Leading a team or organizing a project from start to finish', tag: 'enjoy leading and organizing projects', weights: { business: 3 } },
      { label: 'Designing something visual — a poster, logo, video, or post', tag: 'enjoy creative and visual work', weights: { creative: 3 } },
      { label: 'Helping someone who is sick, injured, or in distress', tag: 'enjoy caring for people\'s wellbeing', weights: { healthcare: 3 } },
      { label: 'Explaining a topic clearly so someone else understands it', tag: 'enjoy teaching and explaining ideas', weights: { education: 3 } },
      { label: 'Convincing someone to try a product, service, or idea', tag: 'enjoy persuading and connecting with people', weights: { sales: 3 } },
    ],
  },
  {
    id: 'strength', type: 'single',
    title: 'Which of these best describes a strength people say you have?',
    options: [
      { label: 'I\'m good with numbers and spotting errors in data', tag: 'have a sharp eye for numbers and detail', weights: { finance: 3, tech: 1 } },
      { label: 'I\'m practical — I can fix or build physical things', tag: 'are practical and hands-on', weights: { engineering: 3 } },
      { label: 'I\'m a natural communicator and public speaker', tag: 'communicate confidently and clearly', weights: { sales: 2, education: 2 } },
      { label: 'I\'m organized and reliable under pressure', tag: 'stay organized and reliable under pressure', weights: { business: 2, publicservice: 1 } },
      { label: 'I\'m empathetic — people come to me with their problems', tag: 'are empathetic and trusted by others', weights: { healthcare: 2, publicservice: 2 } },
      { label: 'I have a strong creative or artistic eye', tag: 'have a strong creative eye', weights: { creative: 3 } },
    ],
  },
  {
    id: 'environment', type: 'single',
    title: 'What kind of work environment energizes you most?',
    options: [
      { label: 'A quiet space where I can focus deeply on one task', tag: 'prefer focused, independent work', weights: { tech: 2, finance: 2 } },
      { label: 'A busy office full of meetings and moving parts', tag: 'thrive in a fast-moving office environment', weights: { business: 2, sales: 1 } },
      { label: 'Outdoors or on-site, working with my hands', tag: 'prefer hands-on, on-site work', weights: { engineering: 3 } },
      { label: 'A classroom, clinic, or community setting with people', tag: 'prefer people-facing community settings', weights: { education: 2, healthcare: 2 } },
      { label: 'A creative studio or flexible remote setup', tag: 'prefer flexible, creative environments', weights: { creative: 3 } },
      { label: 'A hotel, restaurant, or event — constantly welcoming people', tag: 'enjoy dynamic, guest-facing settings', weights: { hospitality: 3 } },
    ],
  },
  {
    id: 'workstyle', type: 'single',
    title: 'How do you prefer to work with others?',
    options: [
      { label: 'Mostly independently, with occasional check-ins', tag: 'prefer working independently', weights: { tech: 2, finance: 1, creative: 1 } },
      { label: 'As part of a close, collaborative team', tag: 'thrive in close-knit teams', weights: { business: 2, healthcare: 1, engineering: 1 } },
      { label: 'Leading and directing others', tag: 'enjoy leading and directing others', weights: { business: 3, publicservice: 1 } },
      { label: 'One-on-one, helping individuals directly', tag: 'prefer one-on-one, direct helping roles', weights: { healthcare: 2, education: 2 } },
      { label: 'Meeting new people constantly', tag: 'enjoy constantly meeting new people', weights: { sales: 3, hospitality: 2 } },
    ],
  },
  {
    id: 'problemsolving', type: 'single',
    title: 'When faced with a problem, what\'s your instinct?',
    options: [
      { label: 'Break it into logical steps and debug it', tag: 'break problems into logical steps', weights: { tech: 3 } },
      { label: 'Get hands-on and fix it physically', tag: 'get hands-on to fix problems physically', weights: { engineering: 3 } },
      { label: 'Gather people and agree on a plan together', tag: 'bring people together to solve problems as a team', weights: { business: 2, publicservice: 2 } },
      { label: 'Look for a creative, unconventional solution', tag: 'look for creative, unconventional solutions', weights: { creative: 3 } },
      { label: 'Calculate the numbers and weigh the costs', tag: 'calculate costs and weigh the numbers', weights: { finance: 3 } },
      { label: 'Consider how it affects the people involved first', tag: 'consider the people affected first', weights: { healthcare: 2, publicservice: 2 } },
    ],
  },
  {
    id: 'motivation', type: 'multi', maxSelect: 2,
    title: 'What matters most to you in a career?',
    subtitle: 'Pick up to 2.',
    options: [
      { label: 'Making a visible difference in my community', tag: 'value making a visible difference in your community', weights: { publicservice: 3, healthcare: 1, education: 1 } },
      { label: 'Financial growth and stability', tag: 'value financial growth and stability', weights: { finance: 2, business: 2, sales: 1 } },
      { label: 'Creative freedom and self-expression', tag: 'value creative freedom and self-expression', weights: { creative: 3 } },
      { label: 'Mastering a technical skill', tag: 'value mastering a technical or specialized skill', weights: { tech: 2, engineering: 2 } },
      { label: 'Helping people directly, one at a time', tag: 'value helping people directly, one at a time', weights: { healthcare: 3, education: 1 } },
      { label: 'Building relationships and networks', tag: 'value building relationships and networks', weights: { sales: 2, hospitality: 2 } },
    ],
  },
  {
    id: 'pace', type: 'single',
    title: 'What pace of work suits you best?',
    options: [
      { label: 'Steady and predictable, with clear procedures', tag: 'prefer steady, procedure-driven work', weights: { finance: 2, publicservice: 1 } },
      { label: 'Fast-paced with constant new challenges', tag: 'thrive on fast-paced, ever-changing challenges', weights: { tech: 1, sales: 2, hospitality: 1 } },
      { label: 'Varied — different tasks and people every day', tag: 'enjoy variety in tasks and people every day', weights: { business: 1, hospitality: 2, education: 1 } },
      { label: 'Deep, uninterrupted focus for long stretches', tag: 'need deep, uninterrupted focus', weights: { tech: 2, creative: 1 } },
      { label: 'Physically active, rarely sitting still', tag: 'prefer staying physically active rather than sitting still', weights: { engineering: 2, healthcare: 1 } },
    ],
  },
  {
    id: 'goal', type: 'single',
    title: 'Which long-term goal excites you most?',
    options: [
      { label: 'Starting and growing my own business', tag: 'dream of starting and growing your own business', weights: { business: 3, sales: 1 } },
      { label: 'Becoming a recognized expert in a technical field', tag: 'want to become a recognized expert in a technical field', weights: { tech: 2, engineering: 2 } },
      { label: 'Leading positive change through policy or NGO work', tag: 'want to lead positive change through policy or NGO work', weights: { publicservice: 3 } },
      { label: 'Building a portfolio of creative work I\'m proud of', tag: 'want to build a creative portfolio you\'re proud of', weights: { creative: 3 } },
      { label: 'Rising to a senior role in finance or corporate management', tag: 'aim to rise to a senior finance or management role', weights: { finance: 2, business: 1 } },
      { label: 'Making healthcare or education more accessible to others', tag: 'want to make healthcare or education more accessible', weights: { healthcare: 2, education: 2 } },
    ],
  },
];

/* ---------- 3. STATE + PERSISTENCE ---------- */
const CG_STORAGE_KEY = 'ghj_career_guide_progress';

let cgState = {
  stepIndex: 0,         // 0..CG_QUESTIONS.length-1 while answering, = length on results screen
  answers: {},           // { [questionId]: number[] of selected option indices }
  completed: false,
};

function cgSaveProgress() {
  try {
    localStorage.setItem(CG_STORAGE_KEY, JSON.stringify({
      stepIndex: cgState.stepIndex,
      answers:   cgState.answers,
      completed: cgState.completed,
      savedAt:   new Date().toISOString(),
    }));
  } catch (e) { /* storage unavailable — progress simply won't persist */ }
}

function cgLoadProgress() {
  try {
    const raw = localStorage.getItem(CG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch (e) { return null; }
}

function cgClearProgress() {
  try { localStorage.removeItem(CG_STORAGE_KEY); } catch (e) { /* ignore */ }
}

/* ---------- 4. ENTRY POINT (called from showView) ---------- */
function initCareerGuide() {
  const saved = cgLoadProgress();
  if (saved && !saved.completed && saved.answers && Object.keys(saved.answers).length > 0) {
    cgState = { stepIndex: saved.stepIndex || 0, answers: saved.answers, completed: false };
    // Clamp in case the questionnaire definition ever changes length
    if (cgState.stepIndex >= CG_QUESTIONS.length) cgState.stepIndex = CG_QUESTIONS.length - 1;
    if (typeof toast === 'function') toast('Resumed your career quiz — pick up where you left off ✦', 'gold', 3500);
  } else if (!saved || !saved.answers || Object.keys(saved.answers).length === 0) {
    cgState = { stepIndex: 0, answers: {}, completed: false };
  }
  cgRender();
}

/* ---------- 5. SELECTION HANDLING ---------- */
function cgToggleOption(qIndex, optIndex) {
  const q = CG_QUESTIONS[qIndex];
  const current = cgState.answers[q.id] || [];

  if (q.type === 'single') {
    cgState.answers[q.id] = [optIndex];
  } else {
    const pos = current.indexOf(optIndex);
    if (pos > -1) {
      current.splice(pos, 1);
    } else {
      if (current.length >= (q.maxSelect || 1)) {
        if (typeof toast === 'function') toast(`You can select up to ${q.maxSelect} options here`, 'gold', 2500);
        return;
      }
      current.push(optIndex);
    }
    cgState.answers[q.id] = current;
  }

  cgSaveProgress();
  cgRenderStep(); // re-render just the current step to reflect selection state
}

function cgIsStepValid(qIndex) {
  const q = CG_QUESTIONS[qIndex];
  const selected = cgState.answers[q.id] || [];
  return selected.length >= 1;
}

/* ---------- 6. NAVIGATION ---------- */
function cgNext() {
  const qIndex = cgState.stepIndex;
  if (!cgIsStepValid(qIndex)) {
    if (typeof toast === 'function') toast('Please choose at least one option to continue', 'error', 3000);
    return;
  }

  if (qIndex < CG_QUESTIONS.length - 1) {
    cgState.stepIndex = qIndex + 1;
    cgSaveProgress();
    cgRender();
  } else {
    // Last question answered — validate the ENTIRE questionnaire is
    // complete before generating results (defensive: also required
    // when someone resumes a saved session out of order).
    const allValid = CG_QUESTIONS.every((q) => (cgState.answers[q.id] || []).length >= 1);
    if (!allValid) {
      if (typeof toast === 'function') toast('Please complete every question before seeing your results', 'error', 3500);
      return;
    }
    cgState.completed = true;
    cgSaveProgress();
    cgRender();
  }
}

function cgBack() {
  if (cgState.completed) {
    cgState.completed = false;
    cgState.stepIndex = CG_QUESTIONS.length - 1;
    cgSaveProgress();
    cgRender();
    return;
  }
  if (cgState.stepIndex > 0) {
    cgState.stepIndex -= 1;
    cgSaveProgress();
    cgRender();
  }
}

function cgRestart() {
  cgState = { stepIndex: 0, answers: {}, completed: false };
  cgClearProgress();
  cgRender();
}

/* ---------- 7. SCORING ENGINE (deterministic, pure) ---------- */
function cgComputeMaxPossible() {
  const max = {};
  CG_CATEGORIES.forEach((c) => { max[c.id] = 0; });

  CG_QUESTIONS.forEach((q) => {
    if (q.type === 'single') {
      // Best case: the single highest-weighted option per category wins
      CG_CATEGORIES.forEach((c) => {
        const best = Math.max(0, ...q.options.map((o) => o.weights[c.id] || 0));
        max[c.id] += best;
      });
    } else {
      // Best case: the top `maxSelect` weights for that category are all picked
      CG_CATEGORIES.forEach((c) => {
        const weights = q.options.map((o) => o.weights[c.id] || 0).sort((a, b) => b - a);
        const top = weights.slice(0, q.maxSelect || 1).reduce((sum, w) => sum + w, 0);
        max[c.id] += top;
      });
    }
  });

  return max;
}

function cgComputeResults() {
  const scores = {};
  CG_CATEGORIES.forEach((c) => { scores[c.id] = 0; });

  // Track which selected options contributed to which category, so we
  // can explain "why" a career was recommended using the user's own
  // answers rather than any generated text.
  const contributions = {}; // categoryId -> [{ tag, weight }]
  CG_CATEGORIES.forEach((c) => { contributions[c.id] = []; });

  CG_QUESTIONS.forEach((q) => {
    const selectedIdx = cgState.answers[q.id] || [];
    selectedIdx.forEach((i) => {
      const opt = q.options[i];
      if (!opt) return;
      Object.entries(opt.weights).forEach(([catId, weight]) => {
        scores[catId] = (scores[catId] || 0) + weight;
        contributions[catId].push({ tag: opt.tag, weight });
      });
    });
  });

  const maxPossible = cgComputeMaxPossible();

  const ranked = CG_CATEGORIES.map((c) => {
    const score = scores[c.id] || 0;
    const max   = maxPossible[c.id] || 1;
    const matchPercent = Math.max(0, Math.min(100, Math.round((score / max) * 100)));
    const reasons = contributions[c.id]
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3)
      .map((r) => r.tag);
    return { ...c, score, matchPercent, reasons };
  }).sort((a, b) => b.matchPercent - a.matchPercent || b.score - a.score);

  return ranked;
}

/* ---------- 8. RENDERING ---------- */
function cgRender() {
  const root = document.getElementById('career-guide-app');
  if (!root) return;

  if (cgState.completed) {
    cgRenderResults(root);
  } else {
    cgRenderStep(root);
  }
}

function cgRenderStep(rootArg) {
  const root = rootArg || document.getElementById('career-guide-app');
  if (!root) return;

  const qIndex = cgState.stepIndex;
  const q = CG_QUESTIONS[qIndex];
  const selected = cgState.answers[q.id] || [];
  const stepNum = qIndex + 1;
  const total = CG_QUESTIONS.length;
  const pct = Math.round((stepNum / total) * 100);

  root.innerHTML = `
    <div class="cg-card">
      <div class="cg-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="cg-progress-fill" style="width:${pct}%"></div>
      </div>
      <div class="cg-step-label">Question ${stepNum} of ${total}</div>

      <h2 class="cg-title">${cgEscape(q.title)}</h2>
      ${q.subtitle ? `<div class="cg-subtitle">${cgEscape(q.subtitle)}</div>` : ''}

      <div class="cg-options">
        ${q.options.map((opt, i) => `
          <button type="button"
            class="cg-option ${selected.includes(i) ? 'selected' : ''}"
            onclick="cgToggleOption(${qIndex}, ${i})">
            <span class="cg-option-check">${selected.includes(i) ? '✓' : ''}</span>
            <span class="cg-option-label">${cgEscape(opt.label)}</span>
          </button>
        `).join('')}
      </div>

      <div class="cg-nav-row">
        <button type="button" class="btn btn-ghost" onclick="cgBack()" ${qIndex === 0 ? 'disabled' : ''}>← Back</button>
        <button type="button" class="btn btn-gold" onclick="cgNext()">
          ${qIndex === total - 1 ? 'See My Results →' : 'Next →'}
        </button>
      </div>
    </div>
  `;
}

function cgRenderResults(rootArg) {
  const root = rootArg || document.getElementById('career-guide-app');
  if (!root) return;

  const ranked = cgComputeResults();
  const top = ranked.filter((c) => c.score > 0).slice(0, 3);
  const topResults = top.length > 0 ? top : ranked.slice(0, 3); // fallback, should not normally happen

  root.innerHTML = `
    <div class="cg-card cg-results">
      <div class="cg-results-header">
        <div class="cg-results-emoji">🧭</div>
        <h2 class="cg-title">Your Career Match Results</h2>
        <p class="cg-subtitle">Based on your answers, here's where your interests, strengths, and goals point most strongly.</p>
      </div>

      <div class="cg-results-list">
        ${topResults.map((c, rank) => `
          <div class="cg-result-card">
            <div class="cg-result-top">
              <div class="cg-result-icon">${c.icon}</div>
              <div class="cg-result-heading">
                <div class="cg-result-rank">#${rank + 1} Match</div>
                <div class="cg-result-name">${cgEscape(c.name)}</div>
              </div>
              <div class="cg-result-percent">${c.matchPercent}%</div>
            </div>
            <div class="cg-match-bar-track">
              <div class="cg-match-bar-fill" style="width:${c.matchPercent}%"></div>
            </div>
            <p class="cg-result-blurb">${cgEscape(c.blurb)}</p>
            ${c.reasons.length > 0 ? `
              <div class="cg-why">
                <div class="cg-why-title">Why this matches you</div>
                <ul class="cg-why-list">
                  ${c.reasons.map((r) => `<li>You ${cgEscape(r)}.</li>`).join('')}
                </ul>
                <div class="cg-why-close">${cgEscape(c.name)} careers value ${cgEscape(c.values)} — which lines up closely with your answers.</div>
              </div>
            ` : ''}
            <div class="cg-roles">
              ${c.roles.map((r) => `<span class="cg-role-chip">${cgEscape(r)}</span>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>

      <details class="cg-full-breakdown">
        <summary>See full breakdown of all ${ranked.length} categories</summary>
        <div class="cg-breakdown-list">
          ${ranked.map((c) => `
            <div class="cg-breakdown-row">
              <span class="cg-breakdown-icon">${c.icon}</span>
              <span class="cg-breakdown-name">${cgEscape(c.name)}</span>
              <div class="cg-breakdown-bar-track">
                <div class="cg-breakdown-bar-fill" style="width:${c.matchPercent}%"></div>
              </div>
              <span class="cg-breakdown-percent">${c.matchPercent}%</span>
            </div>
          `).join('')}
        </div>
      </details>

      <div class="cg-nav-row">
        <button type="button" class="btn btn-ghost" onclick="cgBack()">← Review Answers</button>
        <button type="button" class="btn btn-gold" onclick="cgRestart()">↻ Retake Quiz</button>
      </div>
    </div>
  `;
}

/* ---------- 9. UTIL ---------- */
function cgEscape(str) {
  if (typeof h === 'function') return h(str); // reuse the app-wide HTML escaper if present
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}
