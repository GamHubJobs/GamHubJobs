/* ============================================================
   INTERVIEW QUESTIONS BY PROFESSION
   interview-bank.js (loads before interview-bank-tech.js,
   interview-bank-business.js and interview-bank-field.js)

   Real recruitment questions for each profession, each with a
   strong sample answer, the reasons it works, a weak answer and
   four "best approach" choices. ipBuildPlan() (interview-prep.js)
   mixes them with the questions made from the job listing itself.

   One question:
     id  unique, never reused (saved practice sessions refer to it)
     t   T knowledge · P practical task · S work situation · J judgement
     l   the levels it suits: 1 entry, 2 mid, 3 senior ("12", "3" …)
     m   words in a listing that make it more fitting;
         need: 1 = only asked when the listing has one of them
     q   the question (may hold code on several lines)
     a   what the interviewer assesses
     k   four key points, "Label|word,word" — the words the scoring looks for
     o   outline, "Step: prompt" (also the guided builder and talking points)
     n   what to avoid        f  follow-up questions
     s   strong sample answer y  why it works
     w   weak answer          z  why it is weak
     b   best approach        x  three weaker approaches [text, why]

   A sample answer never invents experience for the candidate, and never
   claims to be the only right answer.
   ============================================================ */
var IP_BANK = {};

/* Job title → field and question sets, most specific first; the first match counts.
   "?set" = only questions whose own words (m) appear in the listing; "=id" = one question of another set. */
const IP_FIELDS = [
  [/data (entry|capture)/, 'Administration', 'admin general'],
  [/(?<!company )secretary|(executive|personal|administrative|office|programme|program) assistant|\bpa\b/, 'Administration', 'admin general'],
  [/vice.?chancellor|\b(rector|provost|dean)\b|university (director|president)/, 'Education leadership', 'edlead operations finmgmt'],
  [/head ?(teacher|master|mistress)|^(deputy |vice |school )*principal$|principal of|school (director|manager|administrator)|college principal/, 'Education leadership', 'edlead teaching operations'],
  [/teacher|teaching|lecturer|tutor|instructor|professor|\btrainer\b|facilitator|educator/, 'Education', 'teaching ?software ?accounting ?clinical'],
  [/front.?end|\bui (developer|engineer)|react developer/, 'Frontend development', 'frontend software'],
  [/back.?end|api developer/, 'Backend development', 'backend software'],
  [/full.?stack/, 'Full-stack development', 'backend frontend software'],
  [/mobile (app|application|software)?\s?(dev|eng)|android|\bios\b|flutter/, 'Mobile development', 'mobile software'],
  [/software (test|qual)|\bqa\b.*(engineer|tester|analyst|automation)|\btester\b|test (engineer|analyst)|automation test/, 'Software testing', 'qa software'],
  [/dev.?ops|site reliability|cloud (engineer|architect)|platform engineer/, 'DevOps', 'devops sysadmin security'],
  [/data scien|machine learning|\bai\b|\bml\b/, 'Data science', 'datascience data'],
  [/\bdata\b|business intelligence|statistic|power bi/, 'Data analysis', 'data ?datascience'],
  [/cyber|(information|it|network) security|security (analyst|engineer)/, 'IT security', 'security sysadmin'],
  [/\b(it|ict|technology|information)\b.*(manager|director|head|lead\b)|head of (it|ict|technology)|\bcto\b|chief (technology|information)/, 'IT management', 'itlead security sysadmin itsupport'],
  [/telecom|(system|network|database|server)s? (admin|engineer|manager)|network technician/, 'Systems and networks', 'sysadmin itsupport security'],
  [/\b(it|ict)\b|help ?desk|service desk|computer|technical support|tech support/, 'IT support', 'itsupport sysadmin'],
  [/software|(?<!business |property |land )developer|programmer|\bcoder\b|web (design|develop|master)/, 'Software development', 'software backend frontend'],
  [/monitoring|evaluation|\bm ?& ?e\b|\bmeal\b/, 'Monitoring and evaluation', 'mande project data'],
  [/audit/, 'Audit', 'audit accounting'],
  [/financ.*(manager|director|head|controller)|(head|director) of financ|\bcfo\b|chief financ|financial controller/, 'Financial management', 'finmgmt accounting ?operations'],
  [/accounts? (clerk|assistant|payable|receivable|officer)|cashier|book-?keep|payroll clerk/, 'Accounts', 'clerk accounting'],
  [/accountant|accounting|\btax\b|payroll|\bfinanc/, 'Accounting and finance', 'accounting clerk finmgmt'],
  [/account (manager|executive|supervisor)|key account|merchant/, 'Sales and customer accounts', 'sales customer ?banking'],
  [/teller/, 'Banking', 'banking clerk customer'],
  [/\bbank|credit|\bloans?\b|branch manager|microfinance|insurance|relationship (manager|officer)/, 'Banking and financial services', 'banking sales customer finmgmt'],
  [/recruit|talent acquisition|head.?hunt/, 'Recruitment', 'recruiter hr'],
  [/human (resource|capital)|\bhr\b|people (officer|operations|manager|partner)|personnel/, 'Human resources', 'hr recruiter'],
  [/lawyer|legal|attorney|solicitor|barrister|counsel\b|compliance|magistrate|company secretary|prosecutor/, 'Law and compliance', 'law ?audit general'],
  [/brand|digital|social media|\bseo\b|content (creator|manager|market)|marketing/, 'Marketing', 'marketing digital pr'],
  [/\bpress\b|public relation|\bpr\b|communications?\b/, 'Communications', 'pr marketing media'],
  [/graphic|(?<!interior |fashion )designer|\bui\b|\bux\b|illustrat/, 'Design', 'design ?frontend ?media general'],
  [/journalis|reporter|editor|photograph|videograph|producer|broadcast|presenter|\bmedia\b/, 'Media', 'media pr ?digital'],
  [/\bsales|business develop|merchandis/, 'Sales and business development', 'sales customer marketing'],
  [/\bshop|\bretail|supermarket/, 'Shop work and retail', 'customer sales =cl-petty ?logistics'],
  [/customer|client (service|relation)|call cent/, 'Customer service', 'customer sales admin'],
  [/\bhse\b|\bhealth (and|&) safety|safety (officer|manager|engineer)/, 'Health and safety', 'engineering operations'],
  [/nurs(e|ing)|midwi/, 'Nursing', 'nursing clinical ?publichealth'],
  [/doctor|medical officer|physician|surgeon|dentist|clinical officer|paediatric|gyn/, 'Medicine', 'doctor clinical ?publichealth'],
  [/pharmac|dispens/, 'Pharmacy', 'pharmacy =hc-colleague =hc-refuse =hc-infection'],
  [/laborator|\blab\b|biomedical|phlebotom/, 'Laboratory work', 'lab =hc-infection =hc-colleague'],
  [/public health|epidemi|vaccin|immunis|nutrition|health (officer|promot|educat|program)/, 'Public health', 'publichealth clinical project'],
  [/\bhealth|clinic|medical|radiograph|physiotherap|care (assistant|giver|worker)|caregiver/, 'Healthcare', 'clinical ?nursing publichealth'],
  [/scientific|committee|board member|advis[eo]r/, 'Expert advice and review', 'general ?publichealth'],
  [/food (safety|control|inspect|technolog|scien)|haccp|quality (control|assurance|officer|manager|inspector|supervisor)|\bqa\b|\bqc\b/, 'Food safety and quality', 'foodsafety operations'],
  [/driver|chauffeur|dispatch rider/, 'Driving', 'driving =gn-mistake'],
  [/traffic|road safety|transport (manager|officer|planner)/, 'Traffic and transport', 'traffic operations logistics'],
  [/asset/, 'Engineering and asset management', 'operations engineering ?chemical ?finmgmt'],
  [/mechanic\w*\W+(and|&)?\W*electr|electr\w+\W+(and|&)?\W*mechanic|electro-?mechanic/, 'Electrical and mechanical work', 'electrical mechanical engineering'],
  [/civil|structural|construction|quantity survey|site (engineer|supervisor|manager)|architect|\bmason|\broads?\b|building/, 'Civil engineering', 'civil engineering'],
  [/electric|solar|\bpv\b|\bpower\b|renewable/, 'Electrical engineering', 'electrical engineering'],
  [/mechanic|hvac|refriger|weld|plumb|generator|maintenance/, 'Mechanical engineering', 'mechanical engineering ?electrical'],
  [/chemical|process (engineer|operator|technician)|water (treat|qual)|wastewater|chemist/, 'Chemical and process engineering', 'chemical engineering'],
  [/engineer|technician|technical|field supervisor/, 'Engineering', 'engineering ?electrical ?mechanical ?civil ?chemical'],
  [/logistic|warehouse|store ?(keeper|man|s)|\bstock|inventory|procure|purchas|\bbuyer|supply|fleet|shipping|clearing agent/, 'Logistics and procurement', 'logistics ?operations'],
  [/chef|\bcook\b|kitchen|baker|caterer/, 'Kitchen and catering', 'kitchen =ho-allergy general'],
  [/hotel|hospitality|waiter|waitress|housekeep|touris|\btour\b|travel|bartender|barista|front (desk|office)|restaurant|guest|lodge/, 'Hospitality', 'hospitality customer general'],
  [/agric|\bfarm|agronom|livestock|horticult|fisher|veterin|forest|poultry/, 'Agriculture', 'agriculture ?project operations'],
  [/\btrade\b|export|value chain/, 'Trade and development', 'project agriculture ?sales'],
  [/corporate services|administrative manager|office manager|administration manager/, 'Corporate services', 'admin operations hr ?finmgmt'],
  [/receptionist|\boffice\b|administrat|\bclerk|corporate services/, 'Administration', 'admin customer general'],
  [/security (guard|officer|supervisor)|watchman|\bguard\b/, 'Security work', 'guard general'],
  [/clean(er|ing)|janitor|domestic|housekeeper|gardener|messenger|labourer/, 'Cleaning and support work', 'cleaning general'],
  [/project|programme|\bprogram\b|humanitarian|field officer|community|\bgrants?\b|\bngo\b/, 'Projects and programmes', 'project mande'],
  [/\bcoo\b|\bceo\b|chief|operation|managing director|general manager|production|factory|plant manager/, 'Operations management', 'operations ?chemical finmgmt hr'],
];
const IP_FIELD_BY_CATEGORY = {
  'Administration': ['Administration', 'admin general'], 'Agriculture': ['Agriculture', 'agriculture project'],
  'Business Development': ['Sales and business development', 'sales marketing project'], 'Education': ['Education', 'teaching'],
  'Engineering': ['Engineering', 'engineering ?electrical ?mechanical ?civil ?chemical'], 'Finance': ['Accounting and finance', 'accounting clerk finmgmt'],
  'Healthcare': ['Healthcare', 'clinical ?nursing publichealth'], 'Hospitality & Tourism': ['Hospitality', 'hospitality customer'],
  'HR': ['Human resources', 'hr recruiter'], 'IT & Tech': ['IT', 'itsupport ?software sysadmin'], 'Legal': ['Law and compliance', 'law general'],
  'Logistics & Transport': ['Logistics and procurement', 'logistics operations'], 'Marketing & Communications': ['Marketing', 'marketing digital pr'],
  'Media': ['Media', 'media pr'], 'NGO': ['Projects and programmes', 'project mande'], 'Operations': ['Operations management', 'operations logistics'],
  'Marketing': ['Marketing', 'marketing digital pr'], 'Design': ['Design', 'design ?frontend ?media general'], 'Hospitality': ['Hospitality', 'hospitality customer'],
  'Government': ['Public administration', 'admin project general'], 'Retail': ['Shop work and retail', 'customer sales =cl-petty ?logistics'],
  'Sales & Marketing': ['Sales and business development', 'sales customer marketing'],
};

const IP_PRO_RE = /^b-/;              // ids of these questions inside a practice session
const IP_PRO_KIND = { T: 'technical', P: 'technical', S: 'situational', J: 'situational' };
const IP_PRO_TYPE = { T: 'professional knowledge', P: 'practical task', S: 'work situation', J: 'judgement at work' };
const IP_PRO_OWN = ' [Your own example: say briefly where you did something similar, or remove this part.]';

function ipProField(job) {
  const title = String(job.title || '').toLowerCase().replace(/[’‘]/g, "'");
  const hit = IP_FIELDS.find((f) => f[0].test(title));
  if (hit) return { label: hit[1], sets: hit[2].split(' ') };
  const cat = IP_FIELD_BY_CATEGORY[job.category];
  return cat ? { label: cat[0], sets: cat[1].split(' ') } : { label: 'Working life', sets: ['general'] };
}

let _ipProById = null;
function ipProFind(id) {
  if (!IP_PRO_RE.test(String(id))) return null;
  if (!_ipProById) { _ipProById = {}; Object.keys(IP_BANK).forEach((s) => IP_BANK[s].forEach((q) => { _ipProById['b-' + q.id] = q; })); }
  return _ipProById[id] || null;
}

function ipProQuestion(b, label) {
  const after = (s) => { const t = String(s).replace(/^[^:]{2,40}:\s*/, '').replace(/\.$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  return {
    id: 'b-' + b.id, kind: IP_PRO_KIND[b.t], level: { T: 1, P: 2, S: 2, J: 3 }[b.t], star: false, words: [60, 230], pro: b.t,
    source: label + ' (' + IP_PRO_TYPE[b.t] + ')', q: b.q, assess: b.a,
    keys: b.k.map((k) => { const i = k.indexOf('|'); return { label: k.slice(0, i), terms: k.slice(i + 1).split(',').map((t) => t.trim()).filter(Boolean) }; }),
    include: b.o.map(after), avoid: b.n, outline: b.o, follow: b.f,
  };
}

/* The questions for one job: two on knowledge, two practical tasks, two work situations and one on judgement.
   The most specific set, the right level and the listing's own words decide; the same job always gets the same ones. */
function ipProQuestions(job, level) {
  const field = ipProField(job);
  const title = String(job.title || '');
  const text = [title, job.description, job.requirements].filter(Boolean).join('\n');
  const pool = [];
  field.sets.forEach((name, rank) => {
    const onlyIfNamed = name.charAt(0) === '?';
    const one = name.charAt(0) === '=' && ipProFind('b-' + name.slice(1));
    (one ? [one] : IP_BANK[name.replace('?', '')] || []).forEach((b, i) => {
      const named = b.m.test(text);
      if ((b.need || onlyIfNamed) && !named) return;
      // Never harder than the job's level; an easier one only when there are too few.
      const away = b.l.indexOf(String(level)) !== -1 ? 0 : level - Math.max(...b.l.split(''));
      if (away < 0 || away > 1) return;
      pool.push({ b, score: 40 - rank * 9 - away * 14 + (named ? 5 : 0) + (b.m.test(title) ? 4 : 0) + (b.need ? 6 : 0) - i * 0.1 });
    });
  });
  pool.sort((x, y) => y.score - x.score);
  const picked = [];
  const take = (types, n) => pool.filter((p) => picked.indexOf(p) === -1 && types.indexOf(p.b.t) !== -1).slice(0, n).forEach((p) => picked.push(p));
  take('T', 2); take('P', 2); take('S', 2); take('J', 1);
  if (picked.length < 7) take('TPSJ', 7 - picked.length);
  return { label: field.label, questions: picked.map((p) => ipProQuestion(p.b, field.label)) };
}

/* Sample answers and "best approach" choices of one of these questions (interview-answer-methods.js). */
function ipProSamples(b) {
  return [
    { label: 'A strong answer', style: 'One good way to answer', text: b.s + IP_PRO_OWN, why: b.y },
    { weak: true, label: 'A weaker answer', text: b.w, why: b.z },
  ];
}
function ipProOptions(b) {
  return [{ id: 'best', text: b.b, best: true, why: 'This is the strongest approach: ' + b.y[0].charAt(0).toLowerCase() + b.y[0].slice(1) + '.' }]
    .concat(b.x.map((x, i) => ({ id: 'alt' + i, best: false, text: x[0], why: x[1] })));
}
