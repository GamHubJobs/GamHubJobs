/* ============================================================
   JOB-INTEGRATED INTERVIEW PRACTICE — ENGINE
   interview-prep.js

   Interview practice is a built-in capability of every job listing.
   There is no standalone interview page: the only way in is the "Practice Interview" button on a
   job's details page (or job modal), which calls ipOpenForJob(jobId).

   For the selected job this file:
     1. builds an interview plan from the job's OWN data — title,
        description/responsibilities, requirements, experience level,
        job type — and its company profile (companies-data.js), plus
        professional questions for its field (interview-bank*.js), via
        ipBuildPlan(). Nothing is invented: when a field is missing
        the related questions are simply not generated, and the user
        is told the listing has limited detail.
     2. runs a one-question-at-a-time simulation (optional timer).
     2b. lets candidates build each answer in several ways — free text,
        a guided builder, suggested sample answers to personalise, or a
        best-approach multiple-choice exercise (interview-answer-methods.js);
        every method fills the same answer box, which is what gets scored.
     3. scores each answer with the transparent rule-based evaluator
        below, using key terms taken from the requirement the
        question was generated from, and tracks which of the job's
        requirements the candidate has demonstrated.
     4. saves sessions per job (jobId + companyId) via GHJProgress,
        so preparation for different vacancies never mixes.

   URL: /job/<id>?practice=interview (refresh / Back / share safe;
   see ghjOpenEntityFromRoute in script.js). No AI, no network.
   Depends on: interview-prep-data.js (IP_LEVELS, IP_TRAITS,
   IP_GUIDES), ghj-progress.js, script.js (JOB_LISTINGS, showView,
   toast, ghjOpenEntityFromRoute), companies-data.js
   (getCompanyListingById).
   ============================================================ */

const IP_STATE = {
  jobId: null,
  screen: 'workspace',      // workspace | session | summary | review
  setup: { length: 'quick', timed: true, minutes: 3 },   // timed by default so the countdown bar is part of the simulation; 'No time pressure' stays one tap away
  feedbackFor: null,
  reviewId: null,
  clearArmed: false,
};

let ipTimerHandle = null;
let ipDraftTimer = null;
const ipPlanCache = {};

/* ── Small helpers ─────────────────────────────────────────── */
function ipEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function ipFmtDate(ts) {
  if (!ts) return '';
  try { return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
}
function ipFmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function ipToast(msg, type) { if (typeof toast === 'function') toast(msg, type || 'default'); }
function ipTrack(name, params) {
  try { if (typeof _gtag === 'function') _gtag(name, params); } catch (e) {}
}
function ipProgress() { return GHJProgress.get('interview'); }
function ipRoot() { return document.getElementById('ip-root'); }
function ipShort(text, max) {
  let t = String(text || '').replace(/\s+/g, ' ').trim().replace(/[.;:,]+$/, '');
  if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
  return t;
}
function ipLowerFirst(t) { return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }

/* ── Job + company lookup (no fabrication: null when missing) ── */
function ipFindJob(id) {
  if (typeof JOB_LISTINGS === 'undefined' || !Array.isArray(JOB_LISTINGS)) return null;
  return JOB_LISTINGS.find(j => String(j.id) === String(id)) || null;
}
function ipFindCompany(job) {
  if (!job || !job.companyId || typeof getCompanyListingById !== 'function') return null;
  try { return getCompanyListingById(job.companyId) || null; } catch (e) { return null; }
}
function ipJobIsClosed(job) { return ghjJobIsClosed(job); }

/* ============================================================
   INTERVIEW PLAN — derived from the job's own data
   ============================================================ */
const IP_STOP = new Set(('with and the for from that this have able ability strong good excellent basic sound solid relevant related field fields similar role roles ' +
  'experience experienced years year minimum least including such other previous advantage added plus preferred required essential desirable ' +
  'knowledge understanding proficiency proficient familiarity familiar skills skill degree diploma bachelor bachelors master masters ' +
  'qualification qualifications candidate candidates must should will well work working within across also both into their them they more ' +
  'than very high level using use ensure support supporting assist assisting key responsibilities responsible successful post position job ' +
  'company gambia etc demonstrated proven ideally least one two three four five plus discipline area areas general various any per make ' +
  'help helping including include includes based new day daily range part full time staff person people where when what which while ' +
  'being been were was are has had its it\'s our your who whom how all can may need needs needed would could').split(/\s+/));

const IP_PHRASES = ['microsoft office', 'microsoft excel', 'bank reconciliation', 'pivottables', 'pivot tables', 'internal audit', 'internal controls',
  'accounting principles', 'accounting software', 'customer service', 'data analysis', 'financial statements', 'financial reporting', 'quality assurance',
  'food safety', 'medical devices', 'sales records', 'client database', 'crm software', 'record-keeping', 'record keeping', 'invoice verification',
  'project management', 'social media', 'health and safety', 'risk management', 'public health', 'supply chain', 'human resources', 'business development'];

function ipTerms(text, max) {
  const lower = String(text || '').toLowerCase();
  const out = [];
  IP_PHRASES.forEach(p => { if (lower.indexOf(p) !== -1) out.push(p); });
  (lower.replace(/[^a-z0-9/+&'-]+/g, ' ').split(/\s+/)).forEach(w => {
    w = w.replace(/^[-'/]+|[-'/]+$/g, '');
    if (!w || IP_STOP.has(w)) return;
    if (w.length < 4 && !/^(crm|sql|erp|ict|hr|it|gis|cad|pos|vat|kyc|aml|m&e|ifrs|acca)$/.test(w)) return;
    if (/^\d+$/.test(w)) return;
    if (out.some(x => x === w || x.indexOf(w + ' ') === 0 || x.indexOf(' ' + w) !== -1)) return;
    out.push(w);
  });
  return out.slice(0, max || 8);
}

function ipSplitTopLevel(text) {
  const parts = []; let depth = 0, cur = '';
  for (const ch of String(text)) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ';' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

// "N years" / "N–M years" / "N+ years" of experience — but never ages
// ("at least 25 years of age", "aged 21–35 years").
const IP_YEARS_RE = /(?<!\d)(?<!\d\s?[-–]\s?)(?<!aged?\s)(?<!between\s)(\d+)\)?\s*(?:\+|–|-|to)?\s*(\d+)?\s*\+?\s*(?:years?|yrs)\b(?!\s*(?:of\s+age|old)\b)/i;
const IP_ELIGIBILITY = /\b(years of age|years old|\baged?\s+(between\s+|from\s+)?\d+|age (limit|between|range)|holder of a valid|valid (gambian |national )?(driver'?s?|driving) licen[cs]e|licen[cs]e holder|nationality|must be (a )?(gambian|citizen|resident)|citizens? of|resident (in|of)|willing to relocate|police clearance|medical fitness certificate|valid passport|national id(entity)? card)\b/i;

function ipParseRequirements(job) {
  return String(job.requirements || '').split(/\n+/)
    .map(l => l.replace(/^\s*[•\-*–·]+\s*/, '').trim())
    .filter(l => l.length > 3)
    .map(text => {
      // Eligibility conditions (age, licences, nationality, documents) are
      // checked by the employer, not demonstrated in an interview.
      if (IP_ELIGIBILITY.test(text)) return { text, type: 'eligibility', optional: false, terms: [] };
      // Statements that remove a requirement are not requirements.
      if (/\bno (prior |previous )?(work )?experience (is )?(required|needed|necessary)\b/i.test(text)) return { text, type: 'info', optional: false, terms: [] };
      const optional = /^(advantage|added advantage|desirable|nice to have|preferred|an advantage)\b/i.test(text) || /is an (added )?advantage\b/i.test(text);
      let type = 'general';
      const years = text.match(IP_YEARS_RE);
      if (years || /\bexperience (in|with|of)\b|\bbackground in\b|\bprevious\b.*\bexperience\b/i.test(text)) type = 'experience';
      else if (/\b(degree|diploma|bachelor|master'?s?|hnd|certificate|qualification|wassce|msc|bsc|phd|mba)\b/i.test(text)) type = 'education';
      else if (/\bexcel\b|software|microsoft|\bcrm\b|quickbooks|\bsage\b|\bsql\b|computer|\bsystems?\b|accounting principles|\bdata\b|\banalysis\b|technical|autocad|\btools?\b|programming|reconcil|bookkeeping|knowledge of|understanding of|familiarity|proficien|licen[cs]e|certif/i.test(text)) type = 'technical';
      else if (IP_TRAITS.some(t => t.match.test(text))) type = 'soft';
      if (optional && type === 'education') type = 'technical';
      return { text, type, optional, terms: ipTerms(text, 8) };
    });
}

function ipParseResponsibilities(job) {
  const desc = String(job.description || '');
  if (!desc) return [];
  const m = desc.match(/(?:key\s+)?(?:duties and\s+)?responsibilities(?:\s+include| will include)?\s*:/i);
  let items = [];
  if (m) {
    const rest = desc.slice(m.index + m[0].length);
    items = ipSplitTopLevel(rest).map(p => {
      let t = p.replace(/^\s*(and|including)\s+/i, '').trim();
      const head = t.split('(')[0].trim();
      const inner = (t.match(/\(([^)]*)\)/) || [])[1] || '';
      return { text: head.replace(/[.,;]+$/, ''), detail: inner };
    });
  } else {
    const rf = desc.match(/responsible for ([^.]+)\./i);
    if (rf) items = rf[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map(t => ({ text: t.trim(), detail: '' }));
  }
  return items.filter(i => i.text.length >= 8 && i.text.length <= 160).slice(0, 4)
    .map(i => Object.assign(i, { terms: ipTerms(i.text + ' ' + i.detail, 8) }));
}

function ipYears(job, reqs) {
  const src = [job.experience || ''].concat(reqs.filter(r => r.type === 'experience').map(r => r.text)).join(' ');
  const nums = [];
  src.replace(new RegExp(IP_YEARS_RE.source, 'gi'), (_, a, b) => { nums.push(Number(a)); if (b) nums.push(Number(b)); return _; });
  return nums.length ? { min: Math.min(...nums), max: Math.max(...nums) } : null;
}

function ipLevel(job, years, reqs) {
  const t = String(job.title || '').toLowerCase();
  const leadTitle = /director|head of|\bhead\b|manager|chief|\blead\b|supervisor|principal|controller/.test(t) && !/assistant|secretary|\bpa\b/.test(t);
  // Leadership questions only when the role actually manages people or
  // work — never just because many years of experience are requested.
  const leads = leadTitle || (reqs || []).some(r => /\b(lead(ing)? (a |the )?(team|staff|unit|department)|supervise|supervising|supervisory|manage (a |the )?(team|staff|department)|managerial|people management|line management)\b/i.test(r.text));
  let level = 2; const why = [];
  if (/\bintern(ship)?\b|trainee|attachment|graduate|junior|apprentice|entry[- ]level/.test(t) || job.type === 'Internship') { level = 1; why.push('the job title/type indicates an entry-level role'); }
  else if (leadTitle || /\bsenior\b/.test(t)) { level = 3; why.push('the job title indicates a senior or leadership role'); }
  else if (/\b(clerk|attendant|receptionist|cashier)\b/.test(t) || (/assistant/.test(t) && !/executive assistant|personal assistant/.test(t))) { level = 1; why.push('the job title indicates a support-level role'); }
  if (years) {
    const yrs = years.min === years.max ? `${years.min}+` : `${years.min}–${years.max}`;
    if (years.min >= 5 && level < 3) { level = 3; why.push(`it asks for ${yrs} years of experience`); }
    else if (years.min >= 2 && level < 2) { level = 2; why.push(`it asks for ${yrs} years of experience`); }
    else why.push(`it asks for ${yrs} years of experience`);
  }
  if (!why.length) why.push('of the responsibilities described in the listing');
  return { level, leads, why: why.join(' and ') };
}

const IP_WORDS = { 1: [60, 180], 2: [80, 220], 3: [100, 260] };
const IP_EXAMPLE_TERMS = ['for example', 'for instance', 'when i', 'at my', 'in my previous', 'in my last', 'during my', 'once', 'last year', 'in my current', 'while working'];
const IP_RESULT_TERMS = ['result', 'as a result', 'improved', 'reduced', 'increased', 'saved', 'achieved', 'delivered', 'completed', 'resolved', 'which meant', 'on time', 'feedback'];

function ipGenericCompanyName(name) {
  return !name || /reputable|confidential|undisclosed|leading (company|organisation|organization)|^a company|^an organi[sz]ation|^company$/i.test(name);
}

function ipBuildPlan(job) {
  if (!job) return null;
  if (ipPlanCache[job.id]) return ipPlanCache[job.id];
  const company = ipFindCompany(job);
  const title = String(job.title || 'this').trim();
  const coRaw = (company && company.name) || job.company || '';
  const coNamed = !ipGenericCompanyName(coRaw);
  const co = coNamed ? coRaw : '';
  const coText = company ? [company.description, company.mission, company.vision, company.culture, company.industry].filter(Boolean).join(' ') : '';
  const reqs = ipParseRequirements(job);
  const resps = ipParseResponsibilities(job);
  const years = ipYears(job, reqs);
  const lvl = ipLevel(job, reqs.length ? years : ipYears(job, []), reqs);
  const L = lvl.level;
  const words = IP_WORDS[L];
  const titleTerms = ipTerms(title, 4);
  const allReqTerms = Array.from(new Set(reqs.flatMap(r => r.terms))).slice(0, 10);
  const respTerms = Array.from(new Set(resps.flatMap(r => r.terms))).slice(0, 8);
  const roleLink = { label: 'Link to this role', terms: titleTerms.concat(['this role', 'this position', 'this job', 'your team', 'here']).concat(co ? ipTerms(co, 2) : []) };
  const questions = [];
  const notes = [];
  const usedTraits = new Set();
  const forCo = co ? ' at ' + co : '';

  /* Opening */
  questions.push({
    id: 'open', kind: 'opening', level: 1, star: false, words: [60, 170],
    source: 'Job title' + (co ? ' and company' : ''),
    q: `Tell me about yourself and why you are applying for the ${title} position${forCo}.`,
    assess: 'A focused professional summary that connects your background to this specific vacancy.',
    keys: [
      { label: 'Your current background', terms: ['currently', 'graduate', 'studied', 'degree', 'diploma', 'work as', 'working as', 'role', 'experience'] },
      { label: 'Experience relevant to this job', terms: allReqTerms.concat(respTerms).slice(0, 12).concat(titleTerms) },
      { label: 'Why this role', terms: ['apply', 'applying', 'interested', 'this role', 'this position', 'excited', 'looking for', 'next step'] },
      { label: co ? 'Link to ' + co : 'What you would bring', terms: (co ? ipTerms(co, 3) : []).concat(['contribute', 'bring', 'add value', 'help']) },
    ],
    include: ['Your current role or studies in one or two sentences', 'Two or three experiences that match this job’s requirements', 'One achievement', `Why you want this ${title} role`],
    avoid: ['Your full life story', 'Repeating your CV line by line', 'Talking for more than two minutes'],
    outline: ['Present: who you are professionally today.', `Past: the experience most relevant to this ${title} role${allReqTerms.length ? ' (e.g. ' + allReqTerms.slice(0, 3).join(', ') + ')' : ''}, plus one achievement.`, `Future: why this vacancy${forCo} is the right next step.`],
    follow: [`What do you consider your strongest qualification for this ${title} role?`],
  });

  /* Motivation / company */
  if (co && coText.length > 40) {
    const coTerms = ipTerms(coText, 10);
    questions.push({
      id: 'company', kind: 'company', level: 1, star: false, words: [60, 170], source: 'Company profile',
      q: `What do you know about ${co}, and why do you want to work there?`,
      assess: `Whether you researched ${co} and have genuine motivation for working there.`,
      keys: [
        { label: `Knowledge of ${co}`, terms: coTerms.concat(ipTerms(co, 3)) },
        { label: 'Personal motivation', terms: ['because', 'interested', 'motivated', 'passionate', 'values', 'mission', 'admire', 'excited'] },
        { label: 'How your skills fit', terms: allReqTerms.concat(['my skills', 'my experience', 'contribute', 'bring']) },
      ],
      include: [`Specific facts from ${co}’s profile or website`, 'Why those facts matter to you personally', 'How your skills will help them'],
      avoid: ['Generic praise (“you are a big company”)', 'Facts you cannot back up'],
      outline: [`One or two specific things you know about ${co}${company.industry ? ' (' + company.industry + ')' : ''}.`, 'Why that matters to you.', 'How your experience fits what they do.'],
      follow: [`What do you think is the biggest challenge facing ${co} right now?`],
    });
  } else {
    questions.push({
      id: 'motivation', kind: 'motivation', level: 1, star: false, words: [60, 170], source: 'Job title',
      q: `Why are you interested in this ${title} role, and what makes you a strong fit for it?`,
      assess: 'Genuine motivation for the role and a clear match between your strengths and the vacancy.',
      keys: [
        { label: 'Motivation for the role', terms: ['interested', 'because', 'enjoy', 'motivated', 'passion', 'career'] },
        { label: 'Your matching strengths', terms: allReqTerms.concat(['skills', 'experience', 'strength']) },
        roleLink,
      ],
      include: ['Why this type of work interests you', 'Two strengths that match the requirements', 'What you would contribute'],
      avoid: ['Mentioning only salary', 'Generic answers that could fit any job'],
      outline: ['What attracts you to this kind of work.', 'Two strengths that match the listing.', 'What you would contribute in the role.'],
      follow: ['What would make you stay in this role long-term?'],
    });
    notes.push(!company
      ? 'This job is not linked to a company profile on GamHub Jobs, so there are no company-specific questions — they focus on the role itself.'
      : !coNamed
        ? 'The employer is not named in this listing, so there are no company-specific questions.'
        : 'The employer’s company profile has little detail, so there is no company-specific question.');
  }

  /* Requirements */
  let eduDone = false;
  reqs.forEach((r, i) => {
    const short = ipShort(r.text, 110);
    const reqKey = { label: 'The requirement: ' + ipShort(r.text, 60), terms: r.terms.length ? r.terms : titleTerms };
    const base = { reqIndex: i, source: 'Requirement: “' + ipShort(r.text, 90) + '”', words };
    if (r.type === 'experience') {
      questions.push(Object.assign({}, base, {
        id: 'req' + i, kind: 'experience', level: 2, star: true,
        q: r.optional
          ? `The listing mentions as an advantage: “${short}”. What relevant experience do you have, and how would it help you in this role?`
          : `The listing asks for: “${short}”. Walk me through your most relevant experience and one result you achieved.`,
        assess: `Whether your experience genuinely matches “${short}”.`,
        keys: [reqKey, { label: 'A specific example', terms: IP_EXAMPLE_TERMS.concat(['responsible', 'worked', 'role']) }, { label: 'A result', terms: IP_RESULT_TERMS }, roleLink],
        include: ['Where you gained this experience and for how long', 'Your responsibilities, in your own words', 'One achievement with a result', `How it prepares you for the ${title} role`],
        avoid: ['Overstating your years of experience', 'Describing team results without your own role'],
        outline: [`Situation: the job or project where you gained experience in ${ipShort(r.terms.slice(0, 3).join(', ') || 'this area', 60)}.`, 'Task: what you were responsible for.', 'Action: the key things you did.', 'Result: what changed because of you — and how that helps here.'],
        follow: ['What would a previous supervisor say about your work in this area?', `Which part of that experience is most relevant to this ${title} role, and why?`],
      }));
    } else if (r.type === 'education') {
      if (eduDone) return; eduDone = true;
      questions.push(Object.assign({}, base, {
        id: 'req' + i, kind: 'education', level: 1, star: false, words: [60, 180],
        q: `The listing asks for: “${short}”. How has your education or training prepared you for this ${title} role?`,
        assess: 'Whether you can connect your qualification to the practical demands of this job.',
        keys: [{ label: 'Your qualification', terms: r.terms.concat(['degree', 'diploma', 'studied', 'course', 'certificate', 'training']) }, { label: 'Knowledge you applied', terms: ['project', 'applied', 'learned', 'learnt', 'module', 'practical', 'attachment', 'internship'] }, roleLink],
        include: ['Your qualification (or progress towards it)', 'Specific knowledge or projects relevant to this job', 'How you have applied it in practice'],
        avoid: ['Only naming the qualification', 'Claiming a qualification you have not completed'],
        outline: ['Your qualification and where you studied.', 'One or two modules/projects relevant to this role.', 'A time you applied that knowledge.'],
        follow: ['Which part of your studies has been most useful in practice?'],
      }));
    } else if (r.type === 'technical' || r.type === 'general') {
      const adv = r.optional;
      questions.push(Object.assign({}, base, {
        id: 'req' + i, kind: 'technical', level: adv ? 3 : 2, star: true,
        q: adv
          ? `The listing mentions as an advantage: “${short}”. What experience do you have here, and how would it help you in this role?`
          : `“${short}” is listed as a requirement. Describe a specific task where you used these skills — what did you do, and what was the outcome?`,
        assess: `Whether you can genuinely apply “${short}” at the level this vacancy needs.`,
        keys: [reqKey, { label: 'A specific task', terms: IP_EXAMPLE_TERMS.concat(['task', 'project', 'used', 'prepared', 'built']) }, { label: 'The outcome', terms: IP_RESULT_TERMS }],
        include: [`A real task where you used ${ipShort(r.terms.slice(0, 3).join(', ') || 'these skills', 60)}`, 'The steps, methods or tools you used', 'A measurable or observable result', `How you would apply it as ${title}`],
        avoid: ['Listing skills without an example', 'Claiming skills you cannot demonstrate — employers often test them'],
        outline: ['Situation: where you used this skill.', 'Task: what needed to be done.', 'Action: the specific steps and tools.', 'Result: the outcome and what you learned.'],
        follow: ['What was the most difficult part of that task, and how did you handle it?', `How would you use this skill in your first month as ${title}?`],
      }));
    }
    // Competency traits mentioned in this requirement (each trait once per job).
    IP_TRAITS.filter(t => t.match.test(r.text) && !usedTraits.has(t.key)).slice(0, r.type === 'soft' ? 2 : 1).forEach(t => {
      if (r.type !== 'soft' && usedTraits.size >= 4) return;
      usedTraits.add(t.key);
      questions.push(Object.assign({}, base, {
        id: 'req' + i + '-' + t.key, kind: 'competency', level: 2, star: true,
        q: t.q.replace(/\$\{title\}/g, title),
        assess: `Evidence of ${t.label}, which this listing asks for (“${short}”).`,
        keys: [{ label: t.label.charAt(0).toUpperCase() + t.label.slice(1), terms: t.terms.concat(r.terms.slice(0, 4)) }, { label: 'A real example', terms: IP_EXAMPLE_TERMS }, { label: 'What you did', terms: ['i decided', 'i created', 'i spoke', 'i organised', 'i organized', 'i checked', 'i led', 'i asked', 'i explained', 'i made'] }, { label: 'The outcome', terms: IP_RESULT_TERMS }],
        include: [`A real example that shows ${t.label}`, 'What you specifically did (use “I”)', 'The outcome', 'What you learned'],
        avoid: ['Hypothetical answers when a real example is asked for', 'Claiming the trait without evidence'],
        outline: ['Situation: when and where.', 'Task: what was needed.', `Action: what you did that shows ${t.label}.`, 'Result: the outcome and lesson.'],
        follow: t.follow.slice(),
      }));
    });
  });

  /* Responsibilities → situational questions */
  resps.slice(0, L === 3 ? 3 : 2).forEach((r, j) => {
    const resp = ipLowerFirst(ipShort(r.text, 120));
    questions.push({
      id: 'resp' + j, kind: 'situational', level: 3, star: false, words, respIndex: j,
      source: 'Job description: “' + ipShort(r.text, 90) + '”',
      q: `One of this role’s responsibilities is ${resp}. How would you approach this in your first weeks${forCo}?`,
      assess: 'A practical, structured approach to the actual work of this vacancy.',
      keys: [
        { label: 'The responsibility itself', terms: r.terms.length ? r.terms : titleTerms },
        { label: 'Understanding the context first', terms: ['understand', 'learn', 'review', 'ask', 'existing', 'current', 'meet', 'context'] },
        { label: 'Concrete steps', terms: ['first', 'then', 'plan', 'prioritise', 'prioritize', 'check', 'prepare', 'set up', 'step'] },
        { label: 'Measuring success', terms: ['measure', 'success', 'target', 'track', 'report', 'feedback', 'results', 'accurate'] },
      ],
      include: ['How you would learn the current situation first', 'Concrete first steps', 'Who you would work with', 'How you would know it is going well'],
      avoid: ['Promising to change everything immediately', 'Vague answers without steps'],
      outline: ['Understand: what you would review and who you would ask.', 'Act: your first concrete steps.', 'Check: how you would measure progress and report it.'],
      follow: [`What information would you need from your manager before starting on ${ipShort(resp, 60)}?`].concat(L === 3 ? ['What risks would you watch for, and how would you manage them?'] : ['How would you know you were doing it well?']),
    });
  });

  /* Seniority-specific */
  if (lvl.leads) {
    if (!usedTraits.has('leadership')) {
      const t = IP_TRAITS.find(x => x.key === 'leadership');
      usedTraits.add('leadership');
      questions.push({
        id: 'lead', kind: 'competency', level: 3, star: true, words, source: 'Seniority of the role',
        q: `As ${title}, you would be expected to lead and make decisions. Describe a time you led people or a piece of work to a successful result.`,
        assess: 'Leadership, decision-making and accountability at the level this vacancy requires.',
        keys: [{ label: 'Leadership', terms: t.terms }, { label: 'A real example', terms: IP_EXAMPLE_TERMS }, { label: 'Decisions and reasoning', terms: ['decided', 'because', 'prioritised', 'prioritized', 'delegated', 'strategy', 'plan'] }, { label: 'The outcome', terms: IP_RESULT_TERMS }],
        include: ['The team or work you led', 'Key decisions and why', 'How you supported people', 'Measurable results'],
        avoid: ['“I am a natural leader” without evidence', 'Taking credit for the whole team'],
        outline: ['Situation and team size.', 'Your goal as leader.', 'Decisions and actions you took.', 'Results for the team and organisation.'],
        follow: t.follow.slice(),
      });
    }
    questions.push({
      id: 'first90', kind: 'situational', level: 3, star: false, words, source: 'Seniority of the role',
      q: `If you were appointed ${title}${forCo}, what would your priorities be for the first 90 days?`,
      assess: 'Strategic thinking, realism and how quickly you would add value in a senior role.',
      keys: [
        { label: 'Learning the organisation', terms: ['understand', 'learn', 'listen', 'meet', 'review', 'assess', 'stakeholders', 'team'] },
        { label: 'Priorities from this job', terms: allReqTerms.concat(respTerms).slice(0, 12) },
        { label: 'Quick wins and plan', terms: ['priority', 'priorities', 'plan', 'quick win', 'goals', 'targets', 'improve'] },
        { label: 'Measuring success', terms: ['measure', 'report', 'results', 'kpi', 'success', 'progress'] },
      ],
      include: ['Listening and learning first', 'Priorities linked to this role’s responsibilities', 'Early, realistic improvements', 'How you would report progress'],
      avoid: ['Restructuring everything immediately', 'Priorities unrelated to the listing'],
      outline: ['Days 1–30: learn — people, processes, priorities.', 'Days 31–60: plan — agree goals with your manager/board.', 'Days 61–90: deliver — first improvements and measures.'],
      follow: ['How would you win the trust of a team that did not choose you?'],
    });
  } else if (L === 3) {
    questions.push({
      id: 'expert', kind: 'situational', level: 3, star: true, words, source: 'Experience level required',
      q: `This ${title} role asks for substantial experience. Tell me about the most challenging situation you have handled in this kind of work, and what you did.`,
      assess: 'Depth of experience and sound judgement in difficult, real situations.',
      keys: [
        { label: 'Relevant to this role', terms: allReqTerms.concat(respTerms).slice(0, 12).concat(titleTerms) },
        { label: 'A real, difficult situation', terms: IP_EXAMPLE_TERMS.concat(['challenge', 'difficult', 'problem', 'emergency', 'complex']) },
        { label: 'Your judgement and actions', terms: ['decided', 'because', 'assessed', 'prioritised', 'prioritized', 'checked', 'i made', 'i took'] },
        { label: 'The outcome', terms: IP_RESULT_TERMS },
      ],
      include: ['A situation typical of this job', 'Why it was difficult', 'The judgement calls you made', 'The outcome and lesson'],
      avoid: ['A trivial example', 'Blaming others'],
      outline: ['Situation: the hardest relevant case you handled.', 'Task: what was at stake.', 'Action: your decisions and why.', 'Result: what happened and what you learned.'],
      follow: ['What would you do differently now?'],
    });
  } else if (L === 1) {
    questions.push({
      id: 'learn', kind: 'motivation', level: 1, star: false, words: [60, 170], source: 'Level of the role',
      q: `What do you hope to learn in this ${title} role, and how would you contribute from your first week?`,
      assess: 'Learning mindset, reliability and realistic early contribution.',
      keys: [{ label: 'Learning goals', terms: ['learn', 'develop', 'grow', 'experience', 'skills', 'understand'] }, { label: 'Early contribution', terms: ['contribute', 'support', 'help', 'reliable', 'take on', 'routine'].concat(allReqTerms.slice(0, 4)) }, roleLink],
      include: ['Specific things you want to learn', 'Skills you can contribute immediately', 'Reliability and attitude'],
      avoid: ['Focusing only on what you will gain'],
      outline: ['What you want to learn here.', 'What you can already do well.', 'How you will show reliability early.'],
      follow: ['How do you prefer to receive feedback?'],
    });
  }

  /* Closing */
  questions.push({
    id: 'close', kind: 'closing', level: 1, star: false, words: [30, 140], source: 'Every interview ends this way',
    q: `What questions would you like to ask us about the ${title} role${co ? ' or about ' + co : ''}?`,
    assess: 'Genuine interest, preparation and what matters to you.',
    keys: [
      { label: 'About the role', terms: ['day-to-day', 'typical day', 'responsibilities', 'priorities', 'first three months', 'success', 'expectations'].concat(titleTerms) },
      { label: 'About the team or employer', terms: ['team', 'culture', 'manager', 'colleagues', 'work together'].concat(co ? ipTerms(co, 2) : []) },
      { label: 'Next steps or growth', terms: ['training', 'development', 'next steps', 'timeline', 'progression', 'grow'] },
    ],
    include: ['Two or three prepared questions', 'At least one about success in this role', 'A question about next steps'],
    avoid: ['“No, I don’t have any”', 'Questions already answered in the listing'],
    outline: ['What would success look like in the first three months?', 'How does the team work together?', 'What are the next steps in the process?'],
    follow: [],
  });

  /* Professional questions for this kind of work (interview-bank.js), with the most useful questions from the listing. */
  const pro = typeof ipProQuestions === 'function' ? ipProQuestions(job, L) : null;
  if (pro && pro.questions.length) {
    const own = questions.slice(2, -1);
    const pick = [];
    const add = (test, max) => { const q = pick.length < max && own.find(x => pick.indexOf(x) === -1 && test(x)); if (q) pick.push(q); };
    add(x => x.kind === 'experience', 3);
    add(x => x.respIndex != null, 3);
    add(x => x.kind === 'competency' && x.reqIndex != null, 3);
    add(x => x.kind === 'technical', 3);
    add(x => x.kind === 'education', 3);
    add(x => x.id === (pick.some(p => p.kind === 'competency') ? 'first90' : 'lead'), 4);
    add(x => x.id === 'expert' || x.id === 'learn' || x.id === 'first90', 4);
    questions.splice(0, questions.length, questions[0], questions[1], ...pick, ...pro.questions, questions[questions.length - 1]);
  }

  if (!job.description && !reqs.length) notes.unshift(pro ? 'This listing has no description or requirements, so the questions come from its title, level and field of work. Check the full advert for details.' : 'This listing has no description or requirements, so practice is limited to questions about the role title, level and employer. Check the full advert for details.');
  else if (!reqs.length) notes.unshift('This listing does not list specific requirements, so questions are based on its description.');
  else if (!job.description) notes.unshift('This listing has no description, so questions are based on its requirements.');

  const assessmentNote = /assessment|test|exam|practical|interview/i.test(job.applyInfo || '') ? ipShort(job.applyInfo, 260) : '';

  const plan = {
    jobId: job.id, companyId: job.companyId || '', title, company: coRaw, companyNamed: coNamed, companyProfile: !!(company && coText.length > 40),
    level: L, levelWhy: lvl.why, years, reqs, resps, questions: questions.slice(0, 14), notes, assessmentNote,
    closed: ipJobIsClosed(job), field: pro ? pro.label : '',
  };
  ipPlanCache[job.id] = plan;
  return plan;
}

/* Pick the questions for a session. Quick = the 5 most job-specific;
   Full = every generated question. Always ordered easy → hard. */
function ipSelectQuestions(plan, length) {
  const qs = plan.questions;
  if (length === 'full' || qs.length <= 5) return qs.slice().sort((a, b) => ipOrder(a) - ipOrder(b));
  const pick = [qs.find(q => q.id === 'open')];
  // With professional questions: the introduction, knowledge, a practical task, a work situation and one from the listing.
  if (qs.some(q => q.pro)) {
    [q => q.pro === 'T', q => q.pro === 'P', q => q.pro === 'S', q => !q.pro && q.reqIndex != null, q => q.pro, q => q.id !== 'close'].forEach(test => {
      const q = pick.length < 5 && qs.find(x => pick.indexOf(x) === -1 && test(x)); if (q) pick.push(q);
    });
  }
  const prio = ['experience', 'technical', 'competency', 'situational', 'education', 'company', 'motivation'];
  const rest = qs.filter(q => q.id !== 'open' && q.id !== 'close').sort((a, b) => prio.indexOf(a.kind) - prio.indexOf(b.kind) || (a.reqIndex || 0) - (b.reqIndex || 0));
  // Prefer variety: one per kind first, then fill.
  const seen = new Set();
  rest.forEach(q => { if (pick.length < 5 && !seen.has(q.kind)) { pick.push(q); seen.add(q.kind); } });
  rest.forEach(q => { if (pick.length < 5 && pick.indexOf(q) === -1) pick.push(q); });
  return pick.filter(Boolean).sort((a, b) => ipOrder(a) - ipOrder(b));
}
function ipOrder(q) {
  const k = { opening: 0, company: 1, motivation: 1, education: 2, experience: 3, technical: 4, competency: 5, situational: 6, closing: 9 }[q.kind];
  return (k == null ? 5 : k) * 10 + (q.level || 2);
}

/* Which of the job's requirements an answer set demonstrates. */
function ipCoverage(plan, texts) {
  const all = ' ' + texts.join(' \n ').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ') + ' ';
  return plan.reqs.filter(r => r.type !== 'eligibility').map(r => {
    const hits = r.terms.filter(t => ipHasTerm(all, t));
    const need = r.terms.length >= 4 ? 2 : 1;
    return { text: r.text, type: r.type, optional: r.optional, covered: r.terms.length ? hits.length >= need : false, hits, terms: r.terms };
  });
}

/* ============================================================
   ANSWER EVALUATION — transparent, rule-based
   ============================================================ */
const IP_CRITERIA = [
  { key: 'relevance',     name: 'Relevance to the question',  max: 20, how: 'How many of the key points an interviewer listens for are covered (shown under “Key points”).' },
  { key: 'structure',     name: 'Structure & clarity',         max: 15, how: 'For story questions: Situation, Task, Action and Result are present. Otherwise: clear sequencing and linking words (first, then, because, as a result).' },
  { key: 'communication', name: 'Communication quality',       max: 15, how: 'Readable sentence length, few filler words (um, like, basically), little repetition, no run-on text.' },
  { key: 'professionalism', name: 'Professionalism',           max: 10, how: 'No slang, blame or negative remarks about employers or colleagues, and no inappropriate language.' },
  { key: 'evidence',      name: 'Examples & evidence',         max: 15, how: 'Concrete examples, specific details, numbers where honest, and stated outcomes.' },
  { key: 'problem',       name: 'Problem-solving',             max: 10, how: 'Clear actions and decisions (analysed, prioritised, resolved…) and the reasoning behind them (because, so that).' },
  { key: 'confidence',    name: 'Confidence & completeness',   max: 15, how: 'A comfortable length for a spoken answer, few hedges (I guess, maybe, not sure), and ownership (“I did…”).' },
];

const IP_BANDS = [
  { min: 80, name: 'Strong',      cls: 'strong' },
  { min: 60, name: 'Solid',       cls: 'solid' },
  { min: 40, name: 'Developing',  cls: 'developing' },
  { min: 0,  name: 'Needs work',  cls: 'needs' },
];
function ipBand(score) { return IP_BANDS.find(b => score >= b.min) || IP_BANDS[IP_BANDS.length - 1]; }

const IP_WORDLISTS = {
  fillers: ['um', 'umm', 'uh', 'erm', 'basically', 'actually', 'literally', 'you know', 'kind of', 'sort of', 'stuff', 'things like that', 'and so on', 'like i said'],
  slang: ['gonna', 'wanna', 'gotta', 'lol', 'u', 'ur', 'bro', 'dude', 'kinda', 'sorta', "ain't", 'aint', 'yeah', 'nah', 'omg', 'btw', 'idk', 'cuz', 'coz', 'pls', 'thx'],
  negative: ['my boss was', 'my manager was', 'hated', 'hate my', 'stupid', 'useless', 'lazy', 'idiot', 'incompetent', 'terrible manager', 'terrible boss', 'toxic', 'they were bad', 'worst company'],
  profanity: ['damn', 'hell', 'crap', 'shit', 'fuck', 'bloody'],
  blame: ['not my fault', "wasn't my fault", 'was not my fault', 'their fault', 'blame them', 'blamed them'],
  hedges: ['i guess', 'not sure', 'maybe', 'probably', 'i hope', 'hopefully', 'i would try', 'i think i might', 'i suppose', 'perhaps'],
  outcomes: ['result', 'as a result', 'outcome', 'improved', 'increased', 'reduced', 'saved', 'achieved', 'delivered', 'completed', 'resolved', 'met the', 'on time', 'which meant', 'led to', 'success', 'feedback', 'promoted', 'adopted', 'still use', 'faster', 'fewer', 'grew', 'won', 'passed', 'returned', 'thanked', 'within', 'ahead of', 'on schedule', 'within budget', 'went on to'],
  example: ['for example', 'for instance', 'such as', 'e.g', 'specifically', 'when i', 'when our', 'when we', 'once', 'last year', 'in my previous', 'in my last', 'at my last', 'at my previous', 'at our', 'during my', 'in my current', 'in my role', 'in my first', 'in my final', 'recently', 'while working', 'as a volunteer', 'as treasurer', 'as a student'],
  actions: ['analysed', 'analyzed', 'identified', 'investigated', 'prioritised', 'prioritized', 'planned', 'decided', 'resolved', 'solved', 'implemented', 'tested', 'checked', 'organised', 'organized', 'proposed', 'created', 'adjusted', 'reviewed', 'assessed', 'verified', 'clarified', 'designed', 'coordinated', 'negotiated', 'escalated', 'monitored', 'trained', 'introduced', 'developed', 'broke', 'compared', 'tracked',
    'explained', 'invited', 'suggested', 'agreed', 'offered', 'contacted', 'informed', 'arranged', 'prepared', 'set up', 'started', 'built', 'led', 'spoke', 'divided', 'followed up', 'shared', 'listened', 'asked', 'researched', 'calculated', 'reorganised', 'reorganized', 'documented', 'measured', 'consulted', 'recommend', 'apply', 'test', 'verify', 'check', 'assess', 'clarify', 'prioritise', 'prioritize', 'inform', 'explain', 'document', 'escalate', 'review', 'investigate', 'identify', 'analyse', 'analyze', 'plan', 'decide', 'resolve', 'agree', 'arrange', 'suggest', 'offer'],
  reasoning: ['because', 'so that', 'which meant', 'in order to', 'therefore', 'as a result', 'to ensure', 'this meant', 'that is why', "that's why", 'since', 'to make sure', 'the reason', 'reasons', 'that way', 'which helped', 'because of', 'so nobody', 'so they', 'so we', 'so i', 'rather than', 'instead of'],
  sequence: ['first', 'firstly', 'second', 'secondly', 'third', 'then', 'next', 'after that', 'afterwards', 'finally', 'lastly', 'because', 'for example', 'as a result', 'overall', 'in summary', 'meanwhile', 'once', 'also', 'most importantly', 'above all', 'in addition', 'which is why', 'based on', 'in return', 'for me', 'if ', 'while'],
  starS: ['when i', 'at my', 'in my', 'during', 'situation', 'last year', 'previous role', 'while working', 'while i', 'as a ', 'at the', 'in 20'],
  starT: ['my task', 'responsible', 'my role', 'goal', 'needed to', 'asked to', 'had to', 'my job was', 'i was asked', 'the aim', 'objective', 'target', 'challenge', 'problem was', 'my responsibility', 'i wanted to', 'i was part of', 'i was given', 'worried', 'struggling'],
  starR: ['result', 'as a result', 'outcome', 'which meant', 'led to', 'afterwards', 'in the end', 'improved', 'reduced', 'increased', 'finished', 'delivered', 'submitted', 'achieved', 'learned', 'learnt', 'since then', 'now i', 'within', 'by the end', 'faster', 'thanked', 'went on to', 'later'],
  numbers: ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'fifteen', 'twenty', 'thirty', 'forty', 'fifty', 'hundred', 'thousand', 'dozen', 'twice', 'double', 'doubled', 'half', 'percent'],
  // Common function words: natural sentences are full of these, a pasted
  // list of keywords is not (used to detect keyword stuffing).
  glue: ['the', 'a', 'an', 'and', 'to', 'of', 'in', 'i', 'my', 'was', 'we', 'it', 'that', 'for', 'on', 'with', 'as', 'is', 'at', 'this', 'so', 'be', 'had', 'by', 'but', 'they', 'them', 'he', 'she', 'me', 'our', 'from', 'which', 'when', 'would', 'their', 'her', 'his', 'were', 'have', 'has', 'or', 'if', 'then', 'about', 'what', 'who', 'not', 'are', 'will', 'can', 'could', 'into', 'after', 'before', 'there'],
  stop: ['the', 'and', 'that', 'this', 'with', 'have', 'from', 'they', 'were', 'what', 'when', 'your', 'about', 'would', 'there', 'their', 'which', 'will', 'been', 'into', 'also', 'more', 'some', 'than', 'then', 'them', 'very', 'just', 'because', 'could', 'should'],
};

function ipHasTerm(lower, term) {
  term = String(term).toLowerCase();
  if (/[^a-z0-9]/.test(term.trim()) || term.indexOf(' ') !== -1) return lower.indexOf(term) !== -1;
  // Short terms (u, ten, hell…) must match exactly; longer ones may take
  // a common inflection (team → teams, plan → planned, listen → listening).
  const suffix = term.length >= 4 ? '(?:s|es|ed|d|ing|er|ers|ly)?' : '';
  return new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + suffix + '\\b').test(lower);
}
function ipFound(lower, list) { return list.filter(t => ipHasTerm(lower, t)); }

function ipEvaluate(q, text, opts) {
  opts = opts || {};
  /* Unfilled [placeholders] from a suggested answer are not the
     candidate's experience: score the answer without them, then cap. */
  // Answers about code hold brackets of their own, such as list[index]: there only our own placeholder counts.
  const phRe = /^b-/.test(q.id) ? /\[Your own [^\]\n]{2,150}\]/g : /\[[^\]\n]{2,160}\]/g;
  const placeholders = String(text || '').match(phRe) || [];
  if (placeholders.length && !opts.ignorePlaceholders) text = String(text).replace(phRe, ' ');
  const raw = String(text || '').trim();
  const lower = ' ' + raw.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ') + ' ';
  const words = (raw.toLowerCase().match(/[a-z0-9']+/g) || []);
  const wc = words.length;
  const sentences = raw.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 2);
  const sc = Math.max(1, sentences.length);
  const avgLen = wc / sc;
  const [minW, maxW] = q.words || [70, 200];
  const notes = {}; IP_CRITERIA.forEach(c => { notes[c.key] = { good: [], bad: [] }; });
  const scores = {};

  /* 1. Relevance */
  const covered = [], missing = [];
  (q.keys || []).forEach(k => { (k.terms.some(t => ipHasTerm(lower, t)) ? covered : missing).push(k.label); });
  const keyCount = (q.keys || []).length || 1;
  let rel = 20 * Math.min(1, (covered.length / keyCount) / 0.85);
  if (wc < 15) rel = Math.min(rel, 6);
  scores.relevance = rel;
  if (covered.length) notes.relevance.good.push('Covers: ' + covered.join(', ') + '.');
  if (missing.length) notes.relevance.bad.push('Not yet covered: ' + missing.join(', ') + '.');

  /* 2. Structure */
  if (q.star) {
    const s = ipFound(lower, IP_WORDLISTS.starS).length > 0;
    const t = ipFound(lower, IP_WORDLISTS.starT).length > 0;
    const actions = (lower.match(/\bi (?:\w+ed|decided|made|took|spoke|built|led|set|wrote|met|ran|gave|went|chose|began|kept|sent|put|told|asked|found|got|did|brought|taught|thought|became|held|showed)\b/g) || []).length;
    const a = actions >= 2 || (actions === 1 && ipFound(lower, IP_WORDLISTS.actions).length >= 3);
    const r = ipFound(lower, IP_WORDLISTS.starR).length > 0;
    scores.structure = (s ? 3 : 0) + (t ? 3 : 0) + (a ? 5 : actions === 1 ? 2.5 : 0) + (r ? 4 : 0);
    const have = [s && 'Situation', t && 'Task', a && 'Action', r && 'Result'].filter(Boolean);
    const lack = [!s && 'Situation (where/when)', !t && 'Task (your responsibility)', !a && 'Action (what YOU did, step by step)', !r && 'Result (what changed because of you)'].filter(Boolean);
    if (have.length) notes.structure.good.push('STAR elements present: ' + have.join(', ') + '.');
    if (lack.length) notes.structure.bad.push('Add the missing STAR part' + (lack.length > 1 ? 's' : '') + ': ' + lack.join('; ') + '.');
  } else {
    const markers = ipFound(lower, IP_WORDLISTS.sequence);
    let st = 10 * Math.min(3, markers.length) / 3;
    const longest = sentences.reduce((m, s) => Math.max(m, s.split(/\s+/).length), 0);
    st += (sentences.length >= 3 ? 3 : sentences.length >= 2 ? 1.5 : 0) + (longest <= 45 ? 2 : 0);
    scores.structure = st;
    if (markers.length >= 2) notes.structure.good.push('Clear sequencing and linking words help the listener follow you.');
    else notes.structure.bad.push('Organise your answer with signposts such as “First…”, “Then…”, “Because…”, “As a result…”.');
    if (sentences.length < 3 && wc >= 15) notes.structure.bad.push('Break the answer into a few clear sentences or steps.');
  }

  /* 3. Communication */
  let comm = 15;
  const fillers = ipFound(lower, IP_WORDLISTS.fillers);
  const likeFiller = (lower.match(/,\s*like,|\blike,|\blike um\b/g) || []).length;
  const fillerHits = fillers.length + likeFiller;
  comm -= Math.min(6, fillerHits * 1.5);
  if (fillerHits) notes.communication.bad.push('Filler words detected' + (fillers.length ? ' (' + fillers.slice(0, 4).join(', ') + ')' : '') + ' — pause silently instead.');
  if (avgLen > 40) { comm -= 6; notes.communication.bad.push('Sentences are very long (about ' + Math.round(avgLen) + ' words on average). Aim for 12–25.'); }
  else if (avgLen > 30) { comm -= 3; notes.communication.bad.push('Some sentences are long — shorter sentences are easier to follow when spoken.'); }
  if (wc >= 20 && avgLen < 6) { comm -= 3; notes.communication.bad.push('Very short, fragmented sentences — join related points into full sentences.'); }
  if (wc > 40 && !/[.!?]/.test(raw)) { comm -= 3; notes.communication.bad.push('No sentence breaks — add full stops so ideas are separated.'); }
  const freq = {};
  words.forEach(w => { if (w.length > 3 && IP_WORDLISTS.stop.indexOf(w) === -1) freq[w] = (freq[w] || 0) + 1; });
  const top = Object.entries(freq).sort((x, y) => y[1] - x[1])[0];
  if (top && top[1] >= 5 && top[1] / Math.max(1, wc) > 0.06) { comm -= 2; notes.communication.bad.push('The word “' + top[0] + '” is repeated ' + top[1] + ' times — vary your wording.'); }
  const letters = raw.replace(/[^A-Za-z]/g, '');
  if (letters.length > 20 && (raw.replace(/[^A-Z]/g, '').length / letters.length) > 0.3) { comm -= 3; notes.communication.bad.push('Avoid writing in capitals — it reads as shouting.'); }
  scores.communication = Math.max(0, comm);
  if (scores.communication >= 13 && wc >= 25) notes.communication.good.push('Clear, readable sentences with little filler.');

  /* 4. Professionalism */
  let prof = 10;
  const slang = ipFound(lower, IP_WORDLISTS.slang);
  const negative = ipFound(lower, IP_WORDLISTS.negative);
  const profanity = ipFound(lower, IP_WORDLISTS.profanity);
  const blame = ipFound(lower, IP_WORDLISTS.blame);
  prof -= slang.length * 2 + negative.length * 3 + profanity.length * 5 + blame.length * 2;
  if (/[\u{1F300}-\u{1FAFF}]/u.test(raw)) { prof -= 1; notes.professionalism.bad.push('Leave out emojis.'); }
  if (slang.length) notes.professionalism.bad.push('Informal words: ' + slang.slice(0, 4).join(', ') + '.');
  if (negative.length) notes.professionalism.bad.push('Negative remarks about others (' + negative.slice(0, 3).join(', ') + ') can make interviewers worry — describe facts neutrally.');
  if (profanity.length) notes.professionalism.bad.push('Remove inappropriate language.');
  if (blame.length) notes.professionalism.bad.push('Avoid blaming others; focus on what you did and learned.');
  scores.professionalism = Math.max(0, prof);
  if (scores.professionalism >= 10 && wc >= 25) notes.professionalism.good.push('Professional, respectful tone.');

  /* 5. Evidence */
  const nums = (raw.match(/\b\d+(?:[.,]\d+)?\s?(?:%|percent|per cent)?/g) || []).length +
    ipFound(lower, IP_WORDLISTS.numbers).length;
  const exampleMarkers = ipFound(lower, IP_WORDLISTS.example);
  const outcomes = ipFound(lower, IP_WORDLISTS.outcomes);
  scores.evidence = (nums >= 2 ? 5 : nums === 1 ? 3 : 0) + (exampleMarkers.length >= 2 ? 5 : exampleMarkers.length === 1 ? 3.5 : 0) + Math.min(5, outcomes.length * 2);
  if (exampleMarkers.length) notes.evidence.good.push('Uses a concrete example.');
  else notes.evidence.bad.push(q.star ? 'Ground your answer in one real example from your experience.' : 'Add a specific example or detail (“For example…”).');
  if (nums) notes.evidence.good.push('Includes specific numbers or quantities.');
  else notes.evidence.bad.push('Where honest, quantify: time saved, people helped, targets met, size of team or budget.');
  if (!outcomes.length) notes.evidence.bad.push('State the outcome or impact.');

  /* 6. Problem-solving */
  // Hypothetical / method answers ("I would check…", "I start by…") count too.
  const hypothetical = (lower.match(/\bi(?: would|'d| will| always| usually| then)? (?:start|check|make|keep|ask|use|plan|set|break|test|review|look|focus|explain|follow|speak|inform|apologise|apologize|offer|contact|listen|document|verify|clarify|record|escalate|confirm|prepare|research|tell|suggest|agree|assess|stop|pause|involve|share|update|give|match|recommend)\b/g) || []).length;
  const acts = ipFound(lower, IP_WORDLISTS.actions).concat(Array(Math.min(4, hypothetical)).fill('i would…'));
  const why = ipFound(lower, IP_WORDLISTS.reasoning);
  scores.problem = 7 * Math.min(4, acts.length) / 4 + 3 * Math.min(2, why.length) / 2;
  if (acts.length >= 2) notes.problem.good.push('Shows clear actions and decisions (' + acts.slice(0, 3).join(', ') + ').');
  else notes.problem.bad.push('Describe the concrete steps you took or would take (identified, prioritised, resolved…).');
  if (!why.length) notes.problem.bad.push('Explain your reasoning — say why you chose that approach (“because…”, “so that…”).');

  /* 7. Confidence & completeness */
  let len;
  if (wc < minW) len = 8 * wc / minW;
  else if (wc <= maxW) len = 8;
  else if (wc <= maxW * 1.6) len = 6;
  else len = 4;
  const hedges = ipFound(lower, IP_WORDLISTS.hedges);
  const hedgePts = Math.max(0, 4 - hedges.length * 1.5);
  const iCount = (lower.match(/\bi\b|\bmy\b|\bme\b/g) || []).length;
  const weCount = (lower.match(/\bwe\b|\bour\b/g) || []).length;
  let own = 3;
  if (q.star && iCount === 0) own = 0;
  else if (q.star && weCount > iCount * 2) own = 1.5;
  scores.confidence = len + hedgePts + own;
  if (wc < minW) notes.confidence.bad.push('Your answer is short (' + wc + ' words). Aim for about ' + minW + '–' + maxW + ' words — roughly 1–2 minutes when spoken.');
  else if (wc > maxW * 1.6) notes.confidence.bad.push('Your answer is long (' + wc + ' words). Interviewers may lose focus — aim for about ' + minW + '–' + maxW + '.');
  else if (wc > maxW) notes.confidence.bad.push('Slightly long — tighten to about ' + maxW + ' words.');
  else notes.confidence.good.push('A comfortable length for a spoken answer.');
  if (hedges.length) notes.confidence.bad.push('Hedging words (' + hedges.slice(0, 3).join(', ') + ') can sound unsure — state what you did or would do.');
  if (own < 3) notes.confidence.bad.push('Use “I” to make your personal contribution clear, not only “we”.');

  /* Communication and professionalism can only be shown in an answer of
     reasonable length — scale them so a one-line answer cannot collect
     full marks simply by being short and inoffensive. */
  const lenFactor = Math.min(1, wc / Math.max(1, minW * 0.8));
  scores.communication *= lenFactor;
  scores.professionalism *= lenFactor;

  /* Totals */
  const criteria = IP_CRITERIA.map(c => {
    const s = Math.max(0, Math.min(c.max, scores[c.key]));
    return { key: c.key, name: c.name, max: c.max, score: Math.round(s * 10) / 10, pct: s / c.max, good: notes[c.key].good, bad: notes[c.key].bad };
  });
  let total = Math.round(criteria.reduce((a, c) => a + c.score, 0));
  if (wc < 8) total = Math.min(total, 15);
  // A well-written answer to a different question should not score highly:
  // cap the total by how many of this question's key points are covered.
  const coverage = covered.length / keyCount;
  const relevanceCap = coverage >= 0.75 ? 100 : Math.round(25 + 75 * coverage);
  if (total > relevanceCap) {
    total = relevanceCap;
    notes.relevance.bad.unshift('Your answer may not fully address this question — score capped at ' + relevanceCap + ' until more of the key points are covered.');
  }
  // Keyword stuffing: a list of terms with almost no connecting words is
  // not an answer. Natural English is roughly 35–55% function words.
  const glue = words.filter(w => IP_WORDLISTS.glue.indexOf(w) !== -1).length;
  const keyWords = new Set();
  (q.keys || []).forEach(k => k.terms.forEach(t => String(t).toLowerCase().split(/[^a-z0-9']+/).forEach(w => { if (w.length > 2 && IP_WORDLISTS.glue.indexOf(w) === -1) keyWords.add(w); })));
  const keyShare = words.filter(w => keyWords.has(w)).length / Math.max(1, wc);
  if (wc >= 20 && (glue / wc < 0.18 || keyShare > 0.4)) {
    total = Math.min(total, 35);
    notes.communication.bad.unshift('This reads like a list of keywords rather than an answer — write it in full sentences, as you would say it.');
    const comm = criteria.find(c => c.key === 'communication');
    comm.score = Math.min(comm.score, 5); comm.pct = comm.score / comm.max;
  }
  if (placeholders.length && !opts.ignorePlaceholders) {
    const cap = placeholders.length >= 3 ? 40 : 55;
    if (total > cap) total = cap;
    notes.evidence.bad.unshift('Replace the ' + placeholders.length + ' bracketed placeholder' + (placeholders.length === 1 ? '' : 's') + ' (e.g. ' + placeholders[0] + ') with your own real details — score capped at ' + cap + ' until you do.');
    const evc = criteria.find(c => c.key === 'evidence');
    if (evc && evc.bad[0] !== notes.evidence.bad[0]) evc.bad.unshift(notes.evidence.bad[0]);
  }
  const band = ipBand(total);

  const strengths = criteria.filter(c => c.pct >= 0.75 && c.good.length).map(c => c.good[0]);
  const improvements = criteria.filter(c => c.pct < 0.7).sort((a, b) => a.pct - b.pct).flatMap(c => c.bad.slice(0, 2)).slice(0, 6);
  const weakest = criteria.slice().sort((a, b) => a.pct - b.pct)[0];
  if (placeholders.length && !opts.ignorePlaceholders && improvements[0] !== notes.evidence.bad[0]) improvements.unshift(notes.evidence.bad[0]);

  return { total, band, criteria, strengths, improvements, covered, missing, wordCount: wc, weakest: weakest.key };
}

/* Map a criterion to the most helpful learning guide. */
const IP_CRITERION_GUIDE = { relevance: 'common', structure: 'star', communication: 'mistakes', professionalism: 'etiquette', evidence: 'star', problem: 'difficult', confidence: 'introduce' };

/* ============================================================
   ENTRY POINT — from a job listing only
   ============================================================ */
function ipOpenForJob(jobId, opts) {
  const job = ipFindJob(jobId);
  if (!job) {
    ipToast('This job is no longer available, so interview practice cannot start.', 'error');
    return;
  }
  const isRestore = !!(opts && opts.isRestore);
  if (typeof closeJobModal === 'function') { try { closeJobModal(); } catch (e) {} }
  if (IP_STATE.jobId !== job.id) { IP_STATE.screen = 'workspace'; IP_STATE.feedbackFor = null; IP_STATE.reviewId = null; }
  IP_STATE.jobId = job.id;
  // Keep the job's canonical URL rather than letting showView() reset
  // the address bar to '/', then add ?practice=interview so a refresh,
  // Back/Forward or shared link returns to this job's practice.
  try { if (typeof _ghjOpeningEntityRoute !== 'undefined') _ghjOpeningEntityRoute = true; } catch (e) {}
  if (typeof showView === 'function') showView('interview-prep');
  try { if (typeof _ghjOpeningEntityRoute !== 'undefined') _ghjOpeningEntityRoute = false; } catch (e) {}
  const url = '/job/' + encodeURIComponent(job.id) + '?practice=interview';
  const state = { ghjEntity: 'job', ghjId: String(job.id), ghjPractice: true };
  try {
    if (isRestore || (location.pathname + location.search) === url) history.replaceState(state, '', url);
    else history.pushState(state, '', url);
  } catch (e) {}
  ipApplyMeta(job);
  ipTrack('ip_open', { job_id: job.id, company_id: job.companyId || '' });
}

function ipApplyMeta(job) {
  try {
    document.title = `Practice interview: ${job.title}${job.company ? ' at ' + job.company : ''} | GamHub Jobs`;
    let m = document.querySelector('meta[name="robots"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'robots'); document.head.appendChild(m); }
    m.setAttribute('content', 'noindex, nofollow');
  } catch (e) {}
}

function ipBackToJob() {
  const id = IP_STATE.jobId;
  ipTeardown();
  if (id && typeof ghjOpenEntityFromRoute === 'function' && ipFindJob(id)) ghjOpenEntityFromRoute({ type: 'job', id }, {});
  else if (typeof showView === 'function') showView('job-search');
}

/* Called by showView('interview-prep'). Without a job there is nothing
   to practise for — interview practice always starts from a listing. */
function ipInit() {
  if (!ipRoot()) return;
  const job = ipFindJob(IP_STATE.jobId);
  if (!job) {
    ipRoot().innerHTML = `<div class="next-band ip-choose">
      <div class="scene"><img src="/assets/mascot/interview.svg" width="480" height="300" alt="" loading="lazy" decoding="async"></div>
      <div class="next-band-text"><h3>Choose a job to practise for</h3>
      <p>Interview practice is built into every job listing. Open a vacancy and select <strong>Practice interview</strong> to prepare for that specific position.</p>
      <button type="button" class="btn btn-gold" onclick="showView('job-search')">Browse jobs</button></div></div>`;
    return;
  }
  if (IP_STATE.screen === 'session' && !ipActive()) IP_STATE.screen = 'workspace';
  ipRender();
}

function ipTeardown() {
  if (IP_STATE.screen === 'session') { try { ipSaveDraftNow(); } catch (e) {} }
  ipStopTimer();
  clearTimeout(ipDraftTimer);
}

GHJProgress.onChange((reason) => {
  if (typeof currentView === 'undefined' || currentView !== 'interview-prep') return;
  const st = document.getElementById('ip-sync-status');
  if (reason === 'sync') { if (st) st.outerHTML = ipSyncHTML(); }
  else if (reason === 'remote' && IP_STATE.screen === 'workspace') ipRender();
});

/* ── Per-job progress accessors ── */
function ipActive(jobId) { const m = ipProgress().activeByJob || {}; return m[jobId || IP_STATE.jobId] || null; }
function ipJobSessions(jobId) {
  return ipProgress().sessions.filter(s => s.jobId === (jobId || IP_STATE.jobId) && s.status === 'completed')
    .sort((a, b) => (a.endedAt || 0) - (b.endedAt || 0));
}
/* Used by the job page/modal button label. */
function ipJobStats(jobId) {
  const s = ipJobSessions(jobId);
  return { sessions: s.length, best: s.length ? Math.max(...s.map(x => x.avg || 0)) : null, active: !!ipActive(jobId) };
}
function ipPracticeButtonLabel(jobId) {
  const st = ipJobStats(jobId);
  if (st.active) return 'Continue interview practice';
  if (st.sessions) return `Practice interview · best ${st.best}%`;
  return 'Practice interview';
}

/* ============================================================
   RENDERING
   ============================================================ */
function ipRender() {
  ipStopTimer();
  if (IP_STATE.screen === 'session') return ipRenderSession();
  if (IP_STATE.screen === 'summary') return ipRenderSummary();
  if (IP_STATE.screen === 'review') return ipRenderReview();
  ipRenderWorkspace();
}

function ipSyncHTML() {
  const st = GHJProgress.status();
  return `<div class="ip-sync ip-sync-${st.mode}" id="ip-sync-status">
    <span class="ip-sync-dot" aria-hidden="true"></span><span>${ipEsc(st.label)}</span>
    ${st.mode === 'guest' && typeof showAuthModal === 'function' ? `<button type="button" class="ip-link-btn" onclick="showAuthModal()">Sign in</button>` : ''}
  </div>`;
}

function ipJobHeaderHTML(plan, compact) {
  return `<div class="ip-job-head${compact ? ' compact' : ''}">
    <div class="ip-job-head-text">
      <div class="ip-interviewer">Practice interview for</div>
      <h3 class="ip-job-title">${ipEsc(plan.title)}</h3>
      <div class="ip-muted">${plan.company ? ipEsc(plan.company) : 'Employer not named in the listing'}</div>
    </div>
    <button type="button" class="btn btn-ghost btn-sm" onclick="ipBackToJob()">← Back to job</button>${compact ? '' : `
    <div class="scene head-scene"><img src="/assets/mascot/interview.svg" width="480" height="300" alt="" loading="lazy" decoding="async"></div>`}
  </div>`;
}

function ipChip(group, value, label, current) {
  const on = String(current) === String(value);
  return `<button type="button" class="ip-chip${on ? ' on' : ''}" aria-pressed="${on}" onclick="ipSetSetup('${group}','${value}')">${ipEsc(label)}</button>`;
}
function ipSetSetup(group, value) {
  if (group === 'minutes') value = Number(value);
  if (group === 'timed') value = value === 'true';
  IP_STATE.setup[group] = value;
  ipRenderWorkspace();
}

const IP_TYPE_LABEL = { experience: 'Experience', education: 'Qualification', technical: 'Technical', soft: 'Competency', general: 'Requirement' };

function ipRenderWorkspace() {
  const root = ipRoot(); if (!root) return;
  const job = ipFindJob(IP_STATE.jobId);
  const plan = ipBuildPlan(job);
  const act = ipActive();
  const sessions = ipJobSessions();
  const s = IP_STATE.setup;
  const quickN = ipSelectQuestions(plan, 'quick').length;
  const fullN = plan.questions.length;
  const texts = ipJobAnswerTexts();
  const cov = ipCoverage(plan, texts);
  const covDone = cov.filter(c => c.covered).length;

  const history = sessions.slice().reverse().map(x => `
    <div class="ip-history-row">
      <div class="ip-history-main">
        <div class="ip-history-title">${ipFmtDate(x.endedAt)} <span class="ip-muted">· ${x.count} question${x.count === 1 ? '' : 's'}${x.timed ? ' · timed' : ''}</span></div>
        ${x.reqCovered != null ? `<div class="ip-muted">Requirements demonstrated: ${x.reqCovered} of ${x.reqTotal}</div>` : ''}
      </div>
      <span class="ip-score-pill ip-band-${ipBand(x.avg || 0).cls}">${x.avg}%</span>
      <div class="ip-history-actions">
        <button type="button" class="btn btn-ghost btn-sm" onclick="ipOpenReview('${x.id}')">Review</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="ipRetrySession('${x.id}')">Retry</button>
      </div>
    </div>`).join('');

  const techGuides = ['star', 'introduce', 'ask', 'etiquette', 'prepost', 'difficult', 'salary', 'mistakes'].map(id => IP_GUIDES.find(g => g.id === id)).filter(Boolean);

  root.innerHTML = `
    ${ipJobHeaderHTML(plan)}
    ${plan.closed ? '<div class="ip-banner ip-banner-muted" role="status">This vacancy’s deadline has passed. You can still practise, but the employer may no longer be accepting applications.</div>' : ''}
    ${plan.notes.map(n => `<div class="ip-banner ip-banner-muted" role="status">${ipEsc(n)}</div>`).join('')}
    ${act ? `<div class="ip-banner" role="status">
      <div><strong>Practice in progress</strong> — question ${Math.min(act.idx + 1, act.questions.length)} of ${act.questions.length}</div>
      <div class="ip-banner-actions"><button type="button" class="btn btn-gold btn-sm" onclick="ipResumeSession()">Resume</button>
      <button type="button" class="btn btn-ghost btn-sm" onclick="ipDiscardSession()">End session</button></div></div>` : ''}

    <div class="ip-panel-grid">
      <section class="ip-panel">
        <h4>Start a practice interview</h4>
        <p class="ip-muted">${plan.field ? `Professional questions for this field (${ipEsc(plan.field)}) are combined with questions from this listing` : 'Questions are generated from this listing'}${plan.companyProfile ? ' and the employer’s company profile' : ''}, and tailored to a <strong>${ipEsc(IP_LEVELS[plan.level].name.toLowerCase())}</strong> position because ${ipEsc(plan.levelWhy)}.</p>
        <div class="ip-setup-row"><span class="ip-setup-label">Length</span>
          <div class="ip-chips">${ipChip('length', 'quick', `Quick · ${quickN} questions`, s.length)}${fullN > quickN ? ipChip('length', 'full', `Full · ${fullN} questions`, s.length) : ''}</div></div>
        <div class="ip-setup-row"><span class="ip-setup-label">Timing</span>
          <div class="ip-chips">${ipChip('timed', 'false', 'No time pressure', s.timed)}${ipChip('timed', 'true', 'Timed', s.timed)}</div></div>
        ${s.timed ? `<div class="ip-setup-row"><span class="ip-setup-label">Per answer</span>
          <div class="ip-chips">${ipChip('minutes', 2, '2 min', s.minutes)}${ipChip('minutes', 3, '3 min', s.minutes)}${ipChip('minutes', 5, '5 min', s.minutes)}</div></div>` : ''}
        <button type="button" class="btn btn-gold" id="ip-start-btn" onclick="ipStartSession()">${act ? 'Start a new session' : 'Start practice interview →'}</button>
        ${act ? '<p class="ip-muted" style="margin-top:8px">Starting a new session ends the one in progress (submitted answers are kept).</p>' : ''}
      </section>

      <section class="ip-panel">
        <h4>What this interview will assess</h4>
        ${plan.reqs.length ? `<ul class="ip-req-list">${cov.map(c => `<li class="${c.covered ? 'done' : ''}">
            <span class="ip-req-mark" aria-hidden="true">${c.covered ? '✓' : '○'}</span>
            <span><span class="ip-tag">${IP_TYPE_LABEL[c.type] || 'Requirement'}${c.optional ? ' · advantage' : ''}</span> ${ipEsc(ipShort(c.text, 140))}</span></li>`).join('')}</ul>
          <p class="ip-muted">${texts.length ? `You have demonstrated ${covDone} of ${cov.length} requirements in your practice answers so far.` : 'Requirements are ticked as your practice answers demonstrate them.'}</p>`
          : '<p class="ip-muted">The listing does not specify requirements.</p>'}
        ${plan.resps.length ? `<h5>Responsibilities covered</h5><ul class="ch-list">${plan.resps.map(r => `<li>${ipEsc(ipShort(r.text, 120))}</li>`).join('')}</ul>` : ''}
        ${plan.assessmentNote ? `<div class="ip-guide-example"><strong>From the listing — selection process</strong><p>${ipEsc(plan.assessmentNote)}</p></div>` : ''}
      </section>
    </div>

    <section class="ip-panel">
      <h4>Your practice for this job</h4>
      ${ipSyncHTML()}
      ${sessions.length ? `<div class="ip-stats ip-stats-3">
          <div class="ip-stat"><div class="ip-stat-num">${sessions.length}</div><div class="ip-stat-label">Sessions</div></div>
          <div class="ip-stat"><div class="ip-stat-num">${Math.max(...sessions.map(x => x.avg || 0))}%</div><div class="ip-stat-label">Best score</div></div>
          <div class="ip-stat"><div class="ip-stat-num">${sessions[sessions.length - 1].avg}%</div><div class="ip-stat-label">Latest score</div></div>
        </div>
        <div class="ip-history">${history}</div>
        <div class="ip-history-foot"><button type="button" class="btn btn-ghost btn-sm ip-danger" onclick="ipClearHistory()">${IP_STATE.clearArmed ? 'Tap again to clear this job’s practice history' : 'Clear practice history for this job'}</button></div>`
        : '<p class="ip-muted">No practice sessions for this job yet. Your sessions, answers and feedback for this vacancy will be saved here — separately from any other job.</p>'}
    </section>

    <details class="ip-panel ip-tech">
      <summary><h4>Interview technique for this role</h4></summary>
      ${techGuides.map(g => `<details class="ip-guide" id="ip-guide-${g.id}">
        <summary><span class="ip-guide-icon" aria-hidden="true">${g.icon}</span><span class="ip-guide-head"><span class="ip-guide-title">${ipEsc(g.title)}</span><span class="ip-guide-sum">${ipEsc(g.summary)}</span></span></summary>
        <div class="ip-guide-body"><ol class="ip-guide-points">${g.points.map(p => `<li>${ipEsc(p)}</li>`).join('')}</ol>
        ${g.example ? `<div class="ip-guide-example"><strong>Example</strong><p>${ipEsc(g.example)}</p></div>` : ''}</div></details>`).join('')}
    </details>
    <p class="ip-disclaimer">Questions are chosen automatically and may differ from the employer’s real interview. Sample answers show one good way to answer, not the only one. In health, safety and legal work, the rules of your workplace and country come first. Scores are practice feedback based on transparent rules — not a judgement of your employability.</p>`;
}

function ipJobAnswerTexts(jobId) {
  const out = [];
  ipJobSessions(jobId).forEach(s => Object.values(s.answers || {}).forEach(a => { if (a && a.text) out.push(a.text); }));
  const act = ipActive(jobId);
  if (act) Object.values(act.answers || {}).forEach(a => { if (a && a.text) out.push(a.text); });
  return out;
}

function ipClearHistory() {
  if (!IP_STATE.clearArmed) {
    IP_STATE.clearArmed = true; ipRenderWorkspace();
    setTimeout(() => { if (IP_STATE.clearArmed) { IP_STATE.clearArmed = false; if (IP_STATE.screen === 'workspace' && currentView === 'interview-prep') ipRenderWorkspace(); } }, 5000);
    return;
  }
  IP_STATE.clearArmed = false;
  const id = IP_STATE.jobId;
  GHJProgress.update('interview', d => { d.sessions = d.sessions.filter(s => s.jobId !== id); delete d.activeByJob[id]; });
  ipRenderWorkspace();
  ipToast('Practice history for this job cleared', 'success');
}

function ipOpenGuide(id) {
  IP_STATE.screen = 'workspace';
  ipRenderWorkspace();
  const tech = document.querySelector('.ip-tech'); if (tech) tech.open = true;
  const el = document.getElementById('ip-guide-' + id);
  if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}

/* ============================================================
   SESSIONS (always bound to one job)
   ============================================================ */
function ipSnapshot(q) {
  // Stored with the session so answers/feedback stay correct even if the
  // listing is later edited or removed.
  return { id: q.id, kind: q.kind, level: q.level, q: q.q, assess: q.assess, star: q.star, words: q.words, keys: q.keys,
    source: q.source, include: q.include, avoid: q.avoid, outline: q.outline, follow: q.follow, reqIndex: q.reqIndex, respIndex: q.respIndex };
}

function ipNewSession(plan, questions, timed, minutes) {
  return {
    id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    jobId: plan.jobId, companyId: plan.companyId, jobTitle: plan.title, company: plan.company,
    level: plan.level, timed: !!timed, timeLimit: timed ? minutes * 60 : 0,
    questions: questions.map(ipSnapshot), idx: 0, answers: {}, drafts: {}, startedAt: Date.now(), status: 'active',
  };
}

function ipArchiveActive() {
  const act = ipActive(); if (!act) return;
  const plan = ipBuildPlan(ipFindJob(act.jobId));
  GHJProgress.update('interview', d => {
    if (Object.keys(act.answers).length) d.sessions.push(ipFinaliseSession(act, plan));
    delete d.activeByJob[act.jobId];
  });
}

function ipStartSession() {
  const plan = ipBuildPlan(ipFindJob(IP_STATE.jobId));
  if (!plan) return;
  const qs = ipSelectQuestions(plan, IP_STATE.setup.length);
  ipArchiveActive();
  const sess = ipNewSession(plan, qs, IP_STATE.setup.timed, IP_STATE.setup.minutes);
  GHJProgress.update('interview', d => { d.activeByJob[plan.jobId] = sess; });
  IP_STATE.screen = 'session'; IP_STATE.feedbackFor = null;
  ipTrack('ip_session_start', { job_id: plan.jobId, length: IP_STATE.setup.length, timed: IP_STATE.setup.timed });
  ipRender();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function ipRetrySession(id) {
  const old = ipProgress().sessions.find(s => s.id === id && s.jobId === IP_STATE.jobId);
  const plan = ipBuildPlan(ipFindJob(IP_STATE.jobId));
  if (!old || !plan) { ipToast('That session cannot be retried.', 'error'); return; }
  // Prefer the stored questions (identical retry); fall back to today's plan.
  let qs = Array.isArray(old.questions) && old.questions.length ? old.questions : plan.questions.filter(q => (old.questionIds || []).indexOf(q.id) !== -1);
  if (!qs.length) qs = ipSelectQuestions(plan, 'quick');
  ipArchiveActive();
  const sess = ipNewSession(plan, qs, old.timed, Math.round((old.timeLimit || 180) / 60) || 3);
  GHJProgress.update('interview', d => { d.activeByJob[plan.jobId] = sess; });
  IP_STATE.screen = 'session'; IP_STATE.feedbackFor = null;
  ipRender();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function ipResumeSession() { if (ipActive()) { IP_STATE.screen = 'session'; IP_STATE.feedbackFor = null; ipRender(); } }

function ipDiscardSession() {
  ipArchiveActive();
  IP_STATE.screen = 'workspace';
  ipRenderWorkspace();
  ipToast('Session ended. Any answers you submitted were saved to this job’s history.', 'default');
}

function ipExitSession() {
  ipSaveDraftNow();
  ipStopTimer();
  IP_STATE.screen = 'workspace'; IP_STATE.feedbackFor = null;
  ipRenderWorkspace();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  ipToast('Progress saved — resume any time from this job.', 'default');
}

function ipUpdateActive(fn) {
  const id = IP_STATE.jobId;
  GHJProgress.update('interview', d => { const a = d.activeByJob[id]; if (a) fn(a); });
}

/* ── Session screen ── */
function ipRenderSession() {
  const root = ipRoot(); if (!root) return;
  const act = ipActive();
  if (!act) { IP_STATE.screen = 'workspace'; return ipRenderWorkspace(); }
  if (act.idx >= act.questions.length) return ipCompleteSession();
  const q = act.questions[act.idx];
  const total = act.questions.length;
  const ans = act.answers[q.id];
  const showFeedback = ans && IP_STATE.feedbackFor === q.id;
  const draft = (act.drafts && act.drafts[q.id]) || (ans ? ans.text : '');
  const pct = Math.round((act.idx / total) * 100);

  root.innerHTML = `
    <div class="ip-session">
      <div class="ip-session-top">
        <button type="button" class="btn btn-ghost btn-sm" onclick="ipExitSession()">← Save &amp; exit</button>
        <div class="ip-session-meta">
          <span class="ip-tag">${ipEsc(ipShort(act.jobTitle, 40))}${act.company ? ' · ' + ipEsc(ipShort(act.company, 30)) : ''}</span>
        </div>
      </div>
      ${act.timed && !showFeedback ? ipTimerBarHTML(act, q.id) : ''}
      <div class="ip-progress" aria-label="Question ${act.idx + 1} of ${total}">
        <div class="ip-progress-track"><div class="ip-progress-fill" style="width:${pct}%"></div></div>
        <div class="ip-progress-label">Question ${act.idx + 1} of ${total}</div>
      </div>

      <div class="ip-question-card">
        <div class="ip-interviewer" aria-hidden="true">Interviewer</div>
        <h3 class="ip-question" id="ip-question-text">${ipEsc(q.q)}</h3>
        <p class="ip-source">Based on: ${ipEsc(q.source)}</p>
        <details class="ip-hint">
          <summary>What is the interviewer assessing?</summary>
          <p>${ipEsc(q.assess)}</p>
          ${q.star ? '<p><strong>Tip:</strong> use a real example and the STAR structure (Situation, Task, Action, Result).</p>' : ''}
        </details>
        ${!showFeedback && typeof iamMethodsHTML === 'function' ? iamHintsHTML(q, act) : ''}
      </div>

      ${showFeedback ? ipFeedbackHTML(q, ans, act) : `
      ${typeof iamMethodsHTML === 'function' ? iamMethodsHTML(q, act) : ''}
      <div class="ip-answer-card">
        <label for="ip-answer" class="ip-answer-label">Your answer <span class="ip-muted">— this is what gets scored, however you build it</span></label>
        <div class="iam-confirm" id="iam-confirm" role="status" hidden></div>
        <textarea id="ip-answer" class="form-control ip-answer" rows="9" placeholder="Type your answer as you would say it in the interview — or build it with one of the methods above…" oninput="ipOnAnswerInput()">${ipEsc(draft)}</textarea>
        <p class="iam-ph-note" id="iam-ph-note" role="status" ${typeof iamMethodsHTML === 'function' && iamPlaceholderNote(draft) ? '' : 'hidden'}>${typeof iamMethodsHTML === 'function' ? iamPlaceholderNote(draft) : ''}</p>
        <div class="ip-answer-foot">
          <span id="ip-wordcount" class="ip-muted">${ipWordCount(draft)} words · aim for about ${q.words[0]}–${q.words[1]}</span>
          <div class="ip-answer-actions">
            <button type="button" class="btn btn-ghost btn-sm" onclick="ipSkipQuestion()">Skip</button>
            <button type="button" class="btn btn-gold" id="ip-submit" onclick="ipSubmitAnswer()" ${draft.trim() ? '' : 'disabled'}>Submit answer</button>
          </div>
        </div>
      </div>`}
    </div>`;

  if (!showFeedback) {
    if (act.timed) ipStartTimer(act, q.id);
    const ta = document.getElementById('ip-answer');
    if (ta && window.innerWidth > 768 && (!act.method || act.method === 'write')) setTimeout(() => ta.focus(), 50);
  }
}

function ipWordCount(t) { return (String(t || '').trim().match(/\S+/g) || []).length; }

function ipOnAnswerInput() {
  const ta = document.getElementById('ip-answer'); const act = ipActive();
  if (!ta || !act) return;
  const q = act.questions[act.idx];
  const wc = document.getElementById('ip-wordcount');
  if (wc && q) wc.textContent = ipWordCount(ta.value) + ' words · aim for about ' + q.words[0] + '–' + q.words[1];
  const btn = document.getElementById('ip-submit'); if (btn) btn.disabled = !ta.value.trim();
  if (typeof iamRefreshPlaceholderNote === 'function') iamRefreshPlaceholderNote();
  clearTimeout(ipDraftTimer);
  ipDraftTimer = setTimeout(ipSaveDraftNow, 600);
}

function ipSaveDraftNow() {
  if (typeof iamSaveBuilderNow === 'function') { try { iamSaveBuilderNow(); } catch (e) {} }
  const ta = document.getElementById('ip-answer'); const act = ipActive();
  if (!ta || !act) return;
  const qid = act.questions[act.idx] && act.questions[act.idx].id; if (!qid) return;
  ipUpdateActive(a => {
    a.drafts = a.drafts || {};
    a.drafts[qid] = ta.value.slice(0, 5000);
    if (a.timed && ipTimerState.qid === qid) a.timeUsed = Object.assign({}, a.timeUsed, { [qid]: ipTimerElapsed() });
  });
}

/* ── Timer ──
   One timer per question (ipTimerState / ipTimerHandle). The 1-second
   tick updates the number, colour stage and time-out behaviour; the bar
   itself shrinks with a single linear CSS transition (GPU transform, no
   per-frame JS, no flicker) that is re-synced to the real clock when the
   timer starts, the tab becomes visible again, or the window resizes. */
const ipTimerState = { qid: null, started: 0, base: 0, warned: false, limit: 0 };
function ipTimerElapsed() { return ipTimerState.base + (Date.now() - ipTimerState.started) / 1000; }

/* Colour stages by share of time left: green → orange → red. */
function ipTimerStage(left, limit) {
  if (left <= 0) return 'over';
  const frac = limit > 0 ? left / limit : 0;
  if (frac <= 0.2 || left <= 15) return 'low';
  if (frac <= 0.5) return 'warn';
  return 'ok';
}

function ipTimerBarHTML(act, qid) {
  const used = (act.timeUsed && act.timeUsed[qid]) || 0;
  const left = Math.max(0, act.timeLimit - used);
  const frac = act.timeLimit > 0 ? left / act.timeLimit : 0;
  const stage = ipTimerStage(left, act.timeLimit);
  return `<div class="ip-timerbar ip-tb-${stage}" id="ip-timerbar">
      <span class="ip-timerbar-label" aria-hidden="true">Time for this question</span>
      <div class="ip-timerbar-track" role="progressbar" id="ip-timerbar-track" aria-label="Time remaining for this question"
        aria-valuemin="0" aria-valuemax="${act.timeLimit}" aria-valuenow="${Math.round(left)}" aria-valuetext="${ipFmtTime(left)} remaining">
        <div class="ip-timerbar-fill" id="ip-timerbar-fill" style="transform:scaleX(${frac.toFixed(4)})"></div>
      </div>
      <span class="ip-timer${stage === 'over' ? ' over' : stage === 'low' ? ' low' : ''}" id="ip-timer" aria-live="off">${left > 0 ? ipFmtTime(left) : 'Time’s up'}</span>
    </div>`;
}

/* Put the bar at the clock's true position, then let CSS run it to
   empty over the remaining seconds. */
function ipTimerBarSync() {
  const fill = document.getElementById('ip-timerbar-fill');
  if (!fill || !ipTimerState.limit) return;
  const left = Math.max(0, ipTimerState.limit - ipTimerElapsed());
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  fill.style.transition = 'none';
  fill.style.transform = 'scaleX(' + (left / ipTimerState.limit).toFixed(4) + ')';
  if (left <= 0 || reduce) return;           // reduced motion: tick steps it once a second
  void fill.offsetWidth;                     // commit the start position before animating
  fill.style.transition = 'transform ' + left.toFixed(2) + 's linear, background-color .6s ease';
  fill.style.transform = 'scaleX(0)';
}
function ipTimerOnVisible() { if (document.visibilityState === 'visible') ipTimerBarSync(); }

function ipStartTimer(act, qid) {
  ipStopTimer();
  ipTimerState.qid = qid;
  ipTimerState.limit = act.timeLimit;
  ipTimerState.base = (act.timeUsed && act.timeUsed[qid]) || 0;
  ipTimerState.started = Date.now();
  ipTimerState.warned = ipTimerState.base >= act.timeLimit;
  let lastStage = null;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = () => {
    const el = document.getElementById('ip-timer');
    if (!el) { ipStopTimer(); return; }
    const left = act.timeLimit - ipTimerElapsed();
    const stage = ipTimerStage(left, act.timeLimit);
    if (stage !== lastStage) {
      lastStage = stage;
      const bar = document.getElementById('ip-timerbar');
      if (bar) bar.className = 'ip-timerbar ip-tb-' + stage;
    }
    const track = document.getElementById('ip-timerbar-track');
    if (track) {
      track.setAttribute('aria-valuenow', String(Math.max(0, Math.round(left))));
      track.setAttribute('aria-valuetext', left > 0 ? ipFmtTime(left) + ' remaining' : 'Time is up');
    }
    if (reduce) { const fill = document.getElementById('ip-timerbar-fill'); if (fill) fill.style.transform = 'scaleX(' + Math.max(0, left / act.timeLimit).toFixed(4) + ')'; }
    if (left <= 0) {
      el.textContent = 'Time’s up'; el.classList.add('over'); el.classList.remove('low');
      if (!ipTimerState.warned) { ipTimerState.warned = true; ipToast('Time is up — finish your sentence and submit when ready.', 'warning'); }
    } else { el.textContent = ipFmtTime(left); el.classList.toggle('low', stage === 'low'); }
  };
  tick();
  ipTimerBarSync();
  ipTimerHandle = setInterval(tick, 1000);
  document.addEventListener('visibilitychange', ipTimerOnVisible);
  window.addEventListener('resize', ipTimerBarSync);
}
function ipStopTimer() {
  if (ipTimerHandle) { clearInterval(ipTimerHandle); ipTimerHandle = null; }
  document.removeEventListener('visibilitychange', ipTimerOnVisible);
  window.removeEventListener('resize', ipTimerBarSync);
  /* Freeze the bar where it is (e.g. on submit) instead of letting the
     CSS transition keep running. */
  const fill = document.getElementById('ip-timerbar-fill');
  if (fill && ipTimerState.limit) {
    const left = Math.max(0, ipTimerState.limit - ipTimerElapsed());
    fill.style.transition = 'none';
    fill.style.transform = 'scaleX(' + (left / ipTimerState.limit).toFixed(4) + ')';
  }
}

/* ── Submit / feedback ── */
function ipSubmitAnswer() {
  const ta = document.getElementById('ip-answer'); const act = ipActive();
  if (!ta || !act) return;
  const text = ta.value.trim();
  if (!text) { ipToast('Write an answer before submitting.', 'error'); return; }
  const q = act.questions[act.idx];
  const ev = ipEvaluate(q, text);
  const timeUsed = act.timed && ipTimerState.qid === q.id ? Math.round(ipTimerElapsed()) : 0;
  ipStopTimer();
  const meta = typeof iamAnswerMeta === 'function' ? iamAnswerMeta(q.id, text) : {};
  ipUpdateActive(a => {
    a.answers[q.id] = Object.assign({ text: text.slice(0, 5000), score: ev.total, criteria: ev.criteria.map(c => Math.round(c.pct * 100)), timeUsed, at: Date.now(),
      attempts: ((a.answers[q.id] && a.answers[q.id].attempts) || 0) + 1 }, meta);
    if (a.drafts) delete a.drafts[q.id];
  });
  IP_STATE.feedbackFor = q.id;
  ipTrack('ip_answer_submit', { job_id: act.jobId, score: ev.total, kind: q.kind, method: meta.method || 'write' });
  ipRenderSession();
  const fb = document.getElementById('ip-feedback');
  if (fb && fb.scrollIntoView) fb.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function ipEditAnswer() {
  const act = ipActive(); if (!act) return;
  const qid = act.questions[act.idx].id;
  ipUpdateActive(a => { a.drafts = a.drafts || {}; a.drafts[qid] = a.answers[qid] ? a.answers[qid].text : ''; });
  IP_STATE.feedbackFor = null;
  ipRenderSession();
}
function ipSkipQuestion() {
  ipSaveDraftNow();
  ipUpdateActive(a => { a.idx++; });
  IP_STATE.feedbackFor = null;
  ipRenderSession();
}
function ipNextQuestion() {
  ipUpdateActive(a => { a.idx++; });
  IP_STATE.feedbackFor = null;
  ipRenderSession();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function ipScoreRing(score, band) {
  const r = 34, c = 2 * Math.PI * r, off = c * (1 - score / 100);
  return `<svg class="ip-ring ip-band-${band.cls}" viewBox="0 0 80 80" role="img" aria-label="Score ${score} out of 100, ${band.name}">
    <circle cx="40" cy="40" r="${r}" class="ip-ring-bg"/><circle cx="40" cy="40" r="${r}" class="ip-ring-fg" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    <text x="40" y="46" text-anchor="middle" class="ip-ring-num">${score}</text></svg>`;
}

function ipFeedbackHTML(q, ans, act) {
  const ev = ipEvaluate(q, ans.text);
  const last = act.idx >= act.questions.length - 1;
  const guide = IP_GUIDES.find(g => g.id === IP_CRITERION_GUIDE[ev.weakest]);
  const fuId = 'ip-fu-' + q.id;
  return `
    <div class="ip-answer-card ip-your-answer">
      <div class="ip-answer-label">Your answer <span class="ip-muted">· ${ev.wordCount} words${ans.timeUsed ? ' · ' + ipFmtTime(ans.timeUsed) : ''}</span>${typeof iamMethodSummaryHTML === 'function' ? iamMethodSummaryHTML(ans) : ''}</div>
      <p class="ip-answer-text">${ipEsc(ans.text)}</p>
      <button type="button" class="ip-link-btn" onclick="ipEditAnswer()">Edit and resubmit</button>
    </div>

    <section class="ip-feedback" id="ip-feedback" aria-live="polite">
      <div class="ip-feedback-head">
        ${ipScoreRing(ev.total, ev.band)}
        <div>
          <div class="ip-feedback-band ip-band-${ev.band.cls}">${ev.band.name}</div>
          <div class="ip-feedback-title">Practice score: ${ev.total}/100</div>
          <p class="ip-muted">Measured against this question and the job’s requirements using the rules below — a guide for improvement, not a judgement of your employability.</p>
        </div>
      </div>

      <div class="ip-crit-list">
        ${ev.criteria.map(c => `
          <details class="ip-crit">
            <summary><span class="ip-crit-name">${ipEsc(c.name)}</span><span class="ip-bar"><span style="width:${Math.round(c.pct * 100)}%"></span></span><span class="ip-crit-val">${c.score}/${c.max}</span></summary>
            <div class="ip-crit-body">
              <p class="ip-muted"><strong>How it is scored:</strong> ${ipEsc(IP_CRITERIA.find(x => x.key === c.key).how)}${c.key === 'relevance' ? ' Key points for this question come from: ' + ipEsc(q.source) + '.' : ''}</p>
              ${c.good.map(x => `<p class="ip-good">✓ ${ipEsc(x)}</p>`).join('')}
              ${c.bad.map(x => `<p class="ip-bad">→ ${ipEsc(x)}</p>`).join('')}
            </div>
          </details>`).join('')}
      </div>

      <div class="ip-two-col">
        <div class="ip-do"><h5>Strengths</h5><ul>${ev.strengths.length ? ev.strengths.map(x => `<li>${ipEsc(x)}</li>`).join('') : '<li>Keep going — your strengths will show as your answers develop.</li>'}</ul></div>
        <div class="ip-dont"><h5>To improve</h5><ul>${ev.improvements.length ? ev.improvements.map(x => `<li>${ipEsc(x)}</li>`).join('') : '<li>No major gaps detected. Practise saying it out loud.</li>'}</ul></div>
      </div>

      <div class="ip-two-col">
        <div class="ip-panel ip-include"><h5>For this job, a strong answer includes</h5><ul>${q.include.map(x => `<li>${ipEsc(x)}</li>`).join('')}${ev.missing.length ? `<li><strong>Not yet covered:</strong> ${ipEsc(ev.missing.join('; '))}</li>` : ''}</ul></div>
        <div class="ip-panel ip-avoid"><h5>Avoid</h5><ul>${q.avoid.map(x => `<li>${ipEsc(x)}</li>`).join('')}</ul></div>
      </div>

      <details class="ip-model">
        <summary>Show an answer outline for this question</summary>
        <ol class="ip-outline">${(q.outline || []).map(x => `<li>${ipEsc(x)}</li>`).join('')}</ol>
        <p class="ip-muted">An outline, not a script — fill it with your own real experience. Sample answers keep personal details as [placeholders], because interviewers will ask about the details.</p>
      </details>
      ${typeof iamCompareHTML === 'function' ? iamCompareHTML(q, act) : ''}

      ${q.follow && q.follow.length ? `
      <div class="ip-followup">
        <div class="ip-interviewer" aria-hidden="true">Follow-up</div>
        <p class="ip-followup-q">${ipEsc(q.follow[0])}</p>
        ${q.follow[1] ? `<p class="ip-muted">Also be ready for: “${ipEsc(q.follow[1])}”</p>` : ''}
        <details id="${fuId}">
          <summary>Practise the follow-up</summary>
          <textarea class="form-control" id="${fuId}-text" rows="4" placeholder="Short answer to the follow-up…"></textarea>
          <button type="button" class="btn btn-ghost btn-sm" style="margin-top:8px" onclick="ipCheckFollowUp('${q.id}')">Get quick feedback</button>
          <div id="${fuId}-out" class="ip-followup-out" aria-live="polite"></div>
        </details>
      </div>` : ''}

      <div class="ip-feedback-actions">
        ${guide ? `<button type="button" class="btn btn-ghost btn-sm" onclick="ipExitSession();ipOpenGuide('${guide.id}')">Technique: ${ipEsc(guide.title)}</button>` : ''}
        <button type="button" class="btn btn-gold" onclick="ipNextQuestion()">${last ? 'Finish session →' : 'Next question →'}</button>
      </div>
    </section>`;
}

function ipCheckFollowUp(qid) {
  const act = ipActive(); if (!act) return;
  const q = act.questions.find(x => x.id === qid);
  const ta = document.getElementById('ip-fu-' + qid + '-text');
  const out = document.getElementById('ip-fu-' + qid + '-out');
  if (!q || !ta || !out) return;
  const text = ta.value.trim();
  if (!text) { out.innerHTML = '<p class="ip-bad">Write a short answer first.</p>'; return; }
  const ev = ipEvaluate(Object.assign({}, q, { words: [35, 140], star: false }), text);
  out.innerHTML = `<p><strong>${ev.total}/100 · ${ev.band.name}</strong></p>` +
    (ev.strengths[0] ? `<p class="ip-good">✓ ${ipEsc(ev.strengths[0])}</p>` : '') +
    ev.improvements.slice(0, 2).map(x => `<p class="ip-bad">→ ${ipEsc(x)}</p>`).join('');
}

/* ── Completing a session ── */
function ipFinaliseSession(act, plan) {
  const answered = act.questions.filter(q => act.answers[q.id]);
  const scores = answered.map(q => act.answers[q.id].score);
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const criteria = IP_CRITERIA.map((_, i) => {
    const vals = answered.map(q => (act.answers[q.id].criteria || [])[i]).filter(v => typeof v === 'number');
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  });
  const cov = plan ? ipCoverage(plan, answered.map(q => act.answers[q.id].text)) : [];
  return {
    id: act.id, jobId: act.jobId, companyId: act.companyId, jobTitle: act.jobTitle, company: act.company, level: act.level,
    timed: act.timed, timeLimit: act.timeLimit, questions: act.questions, questionIds: act.questions.map(q => q.id),
    answers: act.answers, startedAt: act.startedAt, endedAt: Date.now(),
    status: answered.length ? 'completed' : 'abandoned', avg, criteria, count: answered.length,
    reqTotal: cov.length, reqCovered: cov.filter(c => c.covered).length,
  };
}

function ipCompleteSession() {
  const act = ipActive();
  if (!act) { IP_STATE.screen = 'workspace'; return ipRenderWorkspace(); }
  const plan = ipBuildPlan(ipFindJob(act.jobId));
  const fin = ipFinaliseSession(act, plan);
  GHJProgress.update('interview', d => { if (fin.count) d.sessions.push(fin); delete d.activeByJob[act.jobId]; });
  if (!fin.count) {
    IP_STATE.screen = 'workspace'; ipRenderWorkspace();
    ipToast('Session ended — no answers were submitted, so nothing was scored.', 'default');
    return;
  }
  IP_STATE.screen = 'summary'; IP_STATE.reviewId = fin.id;
  ipTrack('ip_session_complete', { job_id: fin.jobId, avg: fin.avg, count: fin.count });
  ipRenderSummary();
}

function ipRenderSummary() {
  const root = ipRoot(); if (!root) return;
  const s = ipProgress().sessions.find(x => x.id === IP_STATE.reviewId && x.jobId === IP_STATE.jobId);
  if (!s) { IP_STATE.screen = 'workspace'; return ipRenderWorkspace(); }
  const plan = ipBuildPlan(ipFindJob(s.jobId));
  const band = ipBand(s.avg);
  const strongestI = s.criteria.indexOf(Math.max.apply(null, s.criteria));
  const weakestI = s.criteria.indexOf(Math.min.apply(null, s.criteria));
  const guide = IP_GUIDES.find(g => g.id === IP_CRITERION_GUIDE[IP_CRITERIA[weakestI].key]);
  const prev = ipJobSessions(s.jobId).filter(x => x.id !== s.id && (x.endedAt || 0) < (s.endedAt || 0)).pop();
  const cov = plan ? ipCoverage(plan, Object.values(s.answers || {}).map(a => a.text)) : [];
  const missing = cov.filter(c => !c.covered && !c.optional);
  root.innerHTML = `
    <div class="ip-summary">
      ${plan ? ipJobHeaderHTML(plan, true) : ''}
      <div class="ip-summary-head">
        ${ipScoreRing(s.avg, band)}
        <div>
          <div class="ip-feedback-band ip-band-${band.cls}">${band.name}</div>
          <h3>Session complete</h3>
          <p class="ip-muted">${s.count} question${s.count === 1 ? '' : 's'} answered${s.timed ? ' · timed' : ''}${prev ? ` · ${s.avg >= prev.avg ? '+' : ''}${s.avg - prev.avg} vs your previous session for this job` : ''}</p>
        </div>
      </div>

      <div class="ip-panel-grid">
        <section class="ip-panel">
          <h4>Match with this job’s requirements</h4>
          ${cov.length ? `<p>${cov.filter(c => c.covered).length} of ${cov.length} requirements demonstrated in this session.</p>
            <ul class="ip-req-list">${cov.map(c => `<li class="${c.covered ? 'done' : ''}"><span class="ip-req-mark" aria-hidden="true">${c.covered ? '✓' : '○'}</span><span>${ipEsc(ipShort(c.text, 120))}</span></li>`).join('')}</ul>
            ${missing.length ? `<p class="ip-bad">→ Next time, give evidence for: ${ipEsc(missing.slice(0, 3).map(c => ipShort(c.text, 60)).join('; '))}.</p>` : '<p class="ip-good">✓ You gave evidence for every essential requirement.</p>'}`
            : '<p class="ip-muted">The listing does not specify requirements to check against.</p>'}
        </section>
        <section class="ip-panel">
          <h4>Performance by criterion</h4>
          ${IP_CRITERIA.map((c, i) => `<div class="ip-crit-row${i === weakestI ? ' weakest' : ''}"><span class="ip-crit-name">${ipEsc(c.name)}</span><span class="ip-bar"><span style="width:${s.criteria[i]}%"></span></span><span class="ip-crit-val">${s.criteria[i]}%</span></div>`).join('')}
          <p class="ip-good" style="margin-top:10px">✓ Strongest: ${ipEsc(IP_CRITERIA[strongestI].name)}</p>
          <p class="ip-bad">→ Focus: ${ipEsc(IP_CRITERIA[weakestI].name)}</p>
        </section>
      </div>

      <section class="ip-panel">
        <h4>Your answers</h4>
        ${s.questions.map((q, i) => { const a = s.answers && s.answers[q.id]; return `
          <div class="ip-history-row"><div class="ip-history-main"><div class="ip-history-title">${i + 1}. ${ipEsc(q.q)}</div></div>
          ${a ? `<span class="ip-score-pill ip-band-${ipBand(a.score).cls}">${a.score}%</span>` : '<span class="ip-muted">Skipped</span>'}</div>`; }).join('')}
      </section>

      <div class="ip-summary-actions">
        <button type="button" class="btn btn-ghost" onclick="ipOpenReview('${s.id}')">Review answers &amp; feedback</button>
        <button type="button" class="btn btn-ghost" onclick="ipRetrySession('${s.id}')">Retry these questions</button>
        ${guide ? `<button type="button" class="btn btn-ghost" onclick="ipOpenGuide('${guide.id}')">Technique: ${ipEsc(guide.title)}</button>` : ''}
        <button type="button" class="btn btn-gold" onclick="IP_STATE.screen='workspace';ipRenderWorkspace()">Back to practice overview</button>
      </div>
      <p class="ip-disclaimer">Practice scores are automated guidance, not a prediction of the employer’s decision.</p>
    </div>`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Review a past session for this job ── */
function ipOpenReview(id) {
  IP_STATE.reviewId = id; IP_STATE.screen = 'review';
  ipRenderReview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function ipRenderReview() {
  const root = ipRoot(); if (!root) return;
  const s = ipProgress().sessions.find(x => x.id === IP_STATE.reviewId && x.jobId === IP_STATE.jobId);
  if (!s) { IP_STATE.screen = 'workspace'; return ipRenderWorkspace(); }
  const hasAnswers = s.answers && Object.keys(s.answers).length;
  const qs = Array.isArray(s.questions) ? s.questions : [];
  root.innerHTML = `
    <div class="ip-review">
      <div class="ip-session-top">
        <button type="button" class="btn btn-ghost btn-sm" onclick="IP_STATE.screen='workspace';ipRenderWorkspace()">← Back to practice overview</button>
        <span class="ip-score-pill ip-band-${ipBand(s.avg).cls}">${s.avg}%</span>
      </div>
      <h3>${ipEsc(s.jobTitle || 'Practice session')} <span class="ip-muted">· ${ipFmtDate(s.endedAt)}</span></h3>
      ${!hasAnswers || !qs.length ? `<div class="ip-empty">Written answers are only stored on the device where you practised. Scores for this session were synced to your account.</div>` : ''}
      ${qs.map((q, i) => {
        const a = hasAnswers ? s.answers[q.id] : null;
        if (!a) return `<section class="ip-panel"><h4>${i + 1}. ${ipEsc(q.q)}</h4><p class="ip-muted">${hasAnswers ? 'Skipped.' : ''}</p></section>`;
        const ev = ipEvaluate(q, a.text);
        return `<section class="ip-panel ip-review-item">
          <div class="ip-review-q"><h4>${i + 1}. ${ipEsc(q.q)}</h4><span class="ip-score-pill ip-band-${ev.band.cls}">${ev.total}%</span></div>
          <p class="ip-source">Based on: ${ipEsc(q.source)}</p>
          <p class="ip-answer-text">${ipEsc(a.text)}</p>
          ${a.method && typeof iamMethodSummaryHTML === 'function' ? `<p class="ip-muted" style="margin-top:-4px">Built with:${iamMethodSummaryHTML(a).replace(' · ', ' ')}</p>` : ''}
          ${ev.improvements.length ? `<div class="ip-dont"><h5>To improve</h5><ul>${ev.improvements.slice(0, 4).map(x => `<li>${ipEsc(x)}</li>`).join('')}</ul></div>` : ''}
          ${q.outline ? `<details class="ip-model"><summary>Answer outline</summary><ol class="ip-outline">${q.outline.map(x => `<li>${ipEsc(x)}</li>`).join('')}</ol></details>` : ''}
        </section>`;
      }).join('')}
      <div class="ip-summary-actions"><button type="button" class="btn btn-gold" onclick="ipRetrySession('${s.id}')">Retry these questions</button></div>
    </div>`;
}
