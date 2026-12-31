/* ============================================================
   JOB-INTEGRATED INTERVIEW PRACTICE — ANSWER METHODS
   interview-answer-methods.js

   Gives every practice question several ways to build an answer,
   all feeding the SAME answer box (#ip-answer) that interview-prep.js
   saves, times and scores — so switching method never loses work,
   and progression, scoring, autosave and history are unchanged.

     ✍️  Write my own      — the existing free-text answer.
     🧩  Guided builder    — the question broken into short prompts
                             (from the question's own outline); the
                             parts are assembled into the answer box.
     💡  Suggested answers — several professionally written samples
                             for THIS question and job, plus a weaker
                             example with an explanation. "Use &
                             personalise" copies one into the answer
                             box to edit (combination mode).
     ☑️  Best approach     — multiple choice: pick the strongest of
                             four answer approaches, then see why each
                             works or doesn't. The choice can be used
                             as a starting point.

   Everything is generated from the question snapshot and the job's
   plan (title, requirement/responsibility text and key terms, level,
   company profile) — no AI, no network. Samples NEVER invent the
   candidate's experience: personal facts are [bracketed placeholders]
   the candidate must replace, and ipEvaluate() caps the score while
   any placeholder is left in a submitted answer.

   Per-question state lives on the active session (GHJProgress):
     a.method              last method used in this session
     a.builder[qid]        guided-builder parts (array of strings)
     a.mcq[qid]            { picked, correct } best-approach choice
     a.origin[qid]         { method, base } what last filled the box
     a.hints[qid]          true once hints were revealed
   Depends on interview-prep.js (loaded before this file).
   ============================================================ */

const IAM_METHODS = [
  { id: 'write',     icon: '<svg class="icon" viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>', label: 'Write my own',      sub: 'Type your answer freely' },
  { id: 'guided',    icon: '<svg class="icon" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>', label: 'Guided builder',    sub: 'Answer step by step' },
  { id: 'suggested', icon: '<svg class="icon" viewBox="0 0 24 24"><path d="M9 18h6M10 22h4M15.1 14c.2-1 .6-1.700 1.400-2.500A4.600 4.600 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .2 2.200 1.500 3.500.7.700 1.200 1.500 1.400 2.500"/></svg>', label: 'Suggested answers', sub: 'Pick a sample, then personalise' },
  { id: 'mcq',       icon: '<svg class="icon" viewBox="0 0 24 24"><path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>', label: 'Best approach',     sub: 'Multiple choice practice' },
];
const IAM_METHOD_NAME = { write: 'Written from scratch', guided: 'Guided builder', suggested: 'Suggested answer', mcq: 'Best-approach choice' };
const IAM_PLACEHOLDER_RE = /\[[^\]\n]{2,160}\]/g;
/* Professional questions can hold code with brackets of its own: there only our own placeholder counts. */
function iamPhRe() { const cur = iamCurrent(); return cur && /^b-/.test(cur.q.id) ? /\[Your own [^\]\n]{2,150}\]/g : IAM_PLACEHOLDER_RE; }

/* ── Context for one question ─────────────────────────────── */
function iamJoin(list) {
  const a = (list || []).filter(Boolean);
  if (a.length <= 1) return a[0] || '';
  return a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
}
function iamCtx(q, act) {
  let plan = null;
  try { plan = ipBuildPlan(ipFindJob(act.jobId)); } catch (e) { plan = null; }
  const title = act.jobTitle || (plan && plan.title) || 'this';
  const co = plan ? (plan.companyNamed ? plan.company : '') : (act.company || '');
  const level = act.level || (plan && plan.level) || 2;
  const req = plan && q.reqIndex != null ? plan.reqs[q.reqIndex] : null;
  const quoted = (String(q.source || '').match(/“(.+?)”/) || [])[1] || '';
  const reqText = req ? req.text : (/^Requirement/.test(q.source || '') ? quoted : '');
  let resp = '';
  const rm = String(q.q).match(/responsibilities is (.+?)\. How would/);
  if (rm) resp = rm[1];
  /* Drop generic qualifiers so phrases read naturally ("used accounting,
     finance and budgeting", not "used professional, relevant…"). */
  const GENERIC = /^(professional|relevant|minimum|proven|strong|good|excellent|demonstrated|experience|experienced|years?|knowledge|skills?|ability|working|work|related|similar|including|preferably|least|plus|advantage|currently|graduate|studied|interested|because|enjoy|ensuring|preparing|public|international|additional|annual|practical|outside|qualified|typical|day-to-day|recognised|recognized|capacity|minimal|honest|reliable|proactive|resourceful|solutions|concepts|principles|tools|office|eight|advanced|leading|directing|supervising|coordinating|building|critical|thinking|delivery|sector|power|institutions|statutory|regulations|donors)$/i;
  const titleStems = String(title).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 3).map(w => w.slice(0, 5));
  const clean = (arr) => {
    const seen = new Set(titleStems); const out = [];
    (arr || []).forEach(t => {
      if (!t || t.length <= 2 || GENERIC.test(t)) return;
      if (/^[a-z]+$/.test(t) && /^(gambia|senegal|banjul|africa|english|french)$/.test(t)) return;
      const stem = String(t).toLowerCase().slice(0, 5);
      if (seen.has(stem)) return; seen.add(stem); out.push(t);
    });
    return out;
  };
  const firstKey = clean((q.keys && q.keys[0] && q.keys[0].terms) || []);
  const reqTerms = req ? clean(req.terms).slice(0, 3) : [];
  const jobTerms = plan ? clean(Array.from(new Set(plan.reqs.filter(r => r.type !== 'eligibility').flatMap(r => r.terms)))).slice(0, 3) : firstKey.slice(0, 3);
  const trait = (String(q.assess || '').match(/^Evidence of (.+?), which/) || [])[1] ||
    (q.kind === 'competency' && q.keys && q.keys[0] ? String(q.keys[0].label).toLowerCase() : '');
  const terms = iamJoin(reqTerms) || iamJoin(jobTerms) || '';
  const jt = iamJoin(jobTerms) || '';
  return {
    plan, title, co, forCo: co ? ' at ' + co : '', level,
    /* Skill wording for samples is a placeholder the candidate fills in
       (with the listing's own terms as a hint), so the sentence always
       reads naturally and only claims skills they actually have. */
    skillPH: terms ? `[your skills in this area — e.g. ${terms}]` : '[the skills this requirement asks for]',
    jobSkillPH: jt ? `[skills this job asks for — e.g. ${jt}]` : '[the skills this job asks for]',
    reqShort: reqText ? ipShort(reqText, 90) : '',
    terms: terms || 'the core skills in the listing',
    jobTerms: jt || 'the skills this listing asks for',
    coFacts: q.kind === 'company' ? iamJoin(firstKey.filter(t => !/^[A-Z]/.test(t)).slice(0, 2)) : '',
    resp: resp || 'this responsibility',
    trait,
    senior: level >= 3,
  };
}

/* ── Deterministic shuffle so options keep their order across renders ── */
function iamHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function iamShuffle(arr, seed) {
  const a = arr.slice(); let h = iamHash(seed);
  for (let i = a.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ============================================================
   SAMPLE ANSWERS — strong variants + one weaker example
   ============================================================ */
function iamSamples(q, act) {
  const pro = typeof ipProFind === 'function' && ipProFind(q.id);
  if (pro) return ipProSamples(pro);
  const c = iamCtx(q, act);
  const T = c.title, role = `this ${T} role`;
  const S = [];
  const weak = (text, why) => ({ weak: true, label: 'A weaker answer', text, why });

  if (q.kind === 'opening') {
    S.push({ label: 'Structured: present → past → future', style: 'Clear and complete',
      text: `I am currently [your current role or studies] at [organisation], where I am responsible for [your main responsibility]. Over the past [e.g. 2] years I have built practical experience in ${c.jobSkillPH}. For example, when I [a specific task you handled], I [what you did], and as a result [the outcome, e.g. turnaround time fell by 20%]. I am applying for ${role}${c.forCo} because it is the natural next step for me: it uses the skills I enjoy most, and I am confident I can contribute from my first weeks while continuing to grow.`,
      why: ['Opens with who you are professionally today', `Links your experience to what this ${T} listing asks for`, 'Backs it up with one achievement', 'Ends with a clear reason for wanting this specific role'] });
    S.push({ label: 'Concise and confident', style: 'Short, about one minute',
      text: `I am a [your profession] with [e.g. 3] years of experience in ${c.jobSkillPH}. In my current role at [organisation], I [one responsibility that matches this job], and last year I [one achievement with a result]. I am applying for ${role} because I want to [what the role lets you do], and I believe my experience means I can add value quickly.`,
      why: ['Gets to the point in four sentences', 'Still includes evidence and a result', 'Shows clear motivation for this role'] });
    S.push({ label: 'Early career / career changer', style: 'Uses studies, internships or volunteering',
      text: `I recently completed [your qualification] at [institution], where my final project on [topic] gave me hands-on practice in ${c.jobSkillPH}. During my [internship, attachment or volunteering] at [organisation], I [what you did], and as a result [outcome]. That experience showed me I enjoy this kind of work, which is why I am applying for ${role}${c.forCo}. I am reliable, I learn quickly, and I am keen to contribute while I develop in the role.`,
      why: ['Turns studies and placements into relevant evidence', 'Shows enthusiasm without exaggerating experience'] });
    S.push(weak(`Well, I was born in [town] and went to school there, then I did lots of different jobs. I am hardworking and a fast learner, and I really need a job, so I applied for this one.`,
      ['Tells a life story instead of a professional summary', 'Nothing links your experience to this job’s requirements', 'Motivation is about your need, not the role', 'No example or achievement']));
  } else if (q.kind === 'company') {
    const facts = c.coFacts ? `, including its work in ${c.coFacts}` : '';
    S.push({ label: 'Researched and specific', style: 'Shows genuine motivation',
      text: `From [where you researched — their website, news or someone who works there], I know that ${c.co} [a specific fact about the organisation${facts}]. What stands out to me is [one value, service or project], because [why it matters to you personally]. In my role at [organisation] I have worked with ${c.jobSkillPH}, so I could contribute to [an area of their work] from early on. That is why I want to build my career at ${c.co} specifically, rather than at any employer.`,
      why: [`Uses real, checkable facts about ${c.co}`, 'Explains why those facts matter to you', 'Connects your skills to what they do'] });
    S.push({ label: 'Concise', style: 'Short and focused',
      text: `I have followed ${c.co} for some time, and I know it [a specific fact from your research]. I admire [a value or achievement], because it matches how I like to work. With my experience in ${c.jobSkillPH}, I believe I could help [a specific goal or team], which is why this vacancy really interests me.`,
      why: ['Specific rather than generic praise', 'Links motivation to contribution'] });
    S.push(weak(`${c.co} is a big, well-known company and I have heard it pays well. I will work very hard for you.`,
      ['Generic praise that fits any employer', 'Focuses on pay rather than the work', 'Shows no research']));
  } else if (q.kind === 'motivation') {
    S.push({ label: 'Motivation + matching strengths', style: 'Balanced and specific',
      text: `I enjoy work that involves ${c.jobSkillPH}, because [what you find rewarding about it]. In my [current or previous role, or studies] at [organisation], I [a specific example], and as a result [outcome]. Two strengths I would bring to ${role} are [strength 1 from the listing] and [strength 2], which match what this position asks for. I am motivated by the chance to [something this role offers], and I see it as the right next step in my career.`,
      why: ['Gives a genuine reason for liking the work', 'Proves strengths with an example', 'Ties everything to this role'] });
    S.push({ label: 'Learning-focused (entry level)', style: 'Good for first jobs',
      text: `I am interested in ${role} because I want to build a career in [field], and this position would let me develop ${c.jobSkillPH} in a real workplace. During [studies, volunteering or a part-time job] I [what you did], so I already have a foundation to build on. From my first week I can contribute [one thing you can already do well], and I will show I am reliable by [how you will prove it].`,
      why: ['Honest about your level while showing what you can already do', 'Balances what you will learn with what you will give'] });
    S.push(weak(`I am applying because I need a stable salary and this job looks easy enough for me.`,
      ['Motivation is only about money', 'Calling the job “easy” sounds disrespectful', 'No strengths or examples']));
  } else if (q.kind === 'education') {
    S.push({ label: 'Qualification → practice', style: 'Connects study to the job',
      text: `I hold [your qualification] from [institution], which prepared me directly for ${role}. Modules such as [relevant module] gave me a solid grounding in ${c.skillPH}. For example, in my [final-year project or coursework] I [what you did], and as a result [the outcome or grade]. I then applied that knowledge during [internship, attachment or job] at [organisation], where I [a practical task]. I keep learning through [a course, reading or certification], because the field keeps changing.`,
      why: ['Names the qualification without stopping there', 'Shows how you applied what you learned', 'Ends with ongoing learning'] });
    S.push({ label: 'Still studying', style: 'For candidates completing a qualification',
      text: `I am in the final stage of [your qualification] at [institution], due to finish in [month/year]. The course has covered ${c.skillPH}, and I have already used it in practice: during [placement or project] I [what you did], which [result]. I am confident I can apply this in ${role}, and I would complete my studies alongside it as planned.`,
      why: ['Honest about your progress', 'Still gives practical evidence'] });
    S.push(weak(`I have a degree, so I meet the requirement. I learned a lot of things at university.`,
      ['Only names the qualification', 'Gives no example of applying it', 'Too short to persuade']));
  } else if (q.kind === 'situational') {
    if (q.id === 'first90') {
      S.push({ label: '30 / 60 / 90-day plan', style: 'Structured and realistic',
        text: `In my first 30 days I would listen and learn: I would meet the team and key stakeholders, review [current reports, processes and targets] and understand what is working well. Between days 31 and 60, I would agree clear priorities and goals with [my manager or the board], focusing on ${c.jobSkillPH}, because those are central to ${role}. By day 90 I would deliver the first improvements, such as [one realistic quick win], and report progress against agreed measures. For example, when I joined [previous organisation] as [role], I [similar approach and result].`,
        why: ['Learns before changing things', 'Priorities come from this listing', 'Measurable progress and reporting'] });
    } else if (q.id === 'expert') {
      S.push({ label: 'Challenging case (STAR)', style: 'Shows depth and judgement',
        text: `The most challenging situation I handled was at [organisation], when [the situation and why it was difficult]. As [your role], my task was to [what was at stake]. First, I assessed [the information you gathered]; then I decided to [your key decision] because [your reasoning]. I also [how you involved others or managed risk]. As a result, [the outcome, with a number if honest], and I learned [the lesson], which I would bring to ${role}.`,
        why: ['A realistic, high-stakes example', 'Explains decisions and reasoning', 'Clear outcome and lesson'] });
    } else {
      S.push({ label: 'Understand → act → check', style: 'Practical first-weeks plan',
        text: `First, I would make sure I understand how ${c.resp} is handled today: I would review [existing documents, reports or systems] and ask my manager and colleagues what is working and what is not. Then I would agree priorities and a simple plan for my first weeks, starting with [one concrete first step], because early, visible progress builds trust. I would track progress through [a measure such as accuracy, turnaround time or feedback] and report back regularly, so that any problems are spotted early. In my previous role at [organisation] I [a similar situation and its result].`,
        why: ['Learns the current situation before changing it', 'Concrete first steps', 'Says how success would be measured', 'Backed by past experience'] });
    }
    if (q.id === 'expert') S.push({ label: 'Concise', style: 'Shorter STAR',
      text: `For example, at [organisation] I handled [a difficult case typical of this work]. My task was to [what was at stake]. I decided to [your key decision] because [your reasoning], and I [one more action]. As a result, [the outcome], and I learned [the lesson] — which is the judgement I would bring to ${role}.`,
      why: ['Still a real example with a clear decision', 'Short enough to say in about a minute'] });
    else S.push({ label: 'Concise', style: 'Three clear steps',
      text: `I would approach this in three steps. First, I would learn how things currently work by [what you would review and who you would ask]. Second, I would agree priorities with my manager and start with [a concrete first action]. Finally, I would check progress using [a clear measure] so that I could adjust quickly. I have used this approach before at [organisation], where it [result].`,
      why: ['Easy to follow when spoken', 'Shows a plan, not just good intentions'] });
    S.push(weak(`On my first day I would change the whole system, because the old way is probably wrong. I will figure out the details as I go.`,
      ['Promises big changes without understanding the situation', 'No concrete steps or measures', 'Sounds disrespectful to the current team']));
  } else if (q.kind === 'closing') {
    S.push({ label: 'Three prepared questions', style: 'Interested and well prepared',
      text: `Yes, thank you. First, what would success look like for the ${T} in the first three months? Second, how does the team I would join work together day to day, and who would I work with most closely?${c.co ? ` I would also like to know what you enjoy most about working at ${c.co}.` : ''} Finally, what are the next steps in the selection process, and is there anything else I can provide to help your decision?`,
      why: ['Shows you are thinking about doing well in the role', 'Asks about the team', 'Closes by confirming next steps'] });
    S.push({ label: 'Growth-focused', style: 'For long-term motivation',
      text: `I have two questions. What training or development do you offer people in this ${T} position? And what are the biggest priorities for the team over the next year, so that I could prepare to contribute to them? Thank you — I have really enjoyed learning more about the role.`,
      why: ['Shows commitment and forward thinking', 'Ends politely'] });
    S.push(weak(`No, I think you have covered everything. When will I hear about the salary?`,
      ['Having no questions suggests low interest', 'Leading with salary can seem one-sided']));
  } else {
    /* experience / technical / competency — STAR */
    const comp = q.kind === 'competency';
    const focus = comp && c.trait ? c.trait : c.skillPH;
    S.push({ label: 'Full STAR example', style: 'Situation, Task, Action, Result',
      text: comp
        ? `When I was working as [your role] at [organisation], [a situation that needed ${focus}]. My task was to [what you needed to achieve]. First, I [action 1 that shows ${focus}], then I [action 2], and I [how you checked or followed up] because [why it mattered]. As a result, [the outcome — e.g. we met the deadline two days early]. I learned [the lesson], and I would bring the same approach to ${role}.`
        : `In my role as [job title] at [organisation], I was responsible for [the work where you used these skills${c.terms !== 'the core skills in the listing' ? ' — e.g. ' + c.terms : ''}]. My task was to [the specific goal you were given, e.g. by a set date]. First, I [step 1], then I [step 2], and I checked [how you verified the quality] because accuracy mattered to [who relied on your work]. As a result, [the outcome — e.g. we finished three days early and errors fell by 15%]. That experience is directly relevant to ${role}${c.reqShort ? `, where the listing asks for “${c.reqShort}”` : ''}.`,
      why: ['Covers every STAR step', 'Uses “I” so your contribution is clear', 'Includes a measurable result', `Links back to what this ${T} listing asks for`] });
    S.push({ label: 'Concise example', style: 'Shorter, still evidence-based',
      text: `For example, when I was [your role] at [organisation], I needed to use ${focus} to [a specific task or situation]. My task was to [the goal]. I decided to [the key action you took] because [your reasoning], and as a result [a clear outcome, e.g. we finished two days early]. That is the kind of contribution I would make in ${role}.`,
      why: ['One clear example in three sentences', 'Still shows action, reasoning and result'] });
    if (c.level <= 2) S.push({ label: 'Transferable experience', style: 'If you have not done this exact job yet',
      text: `Although I have not yet worked as a ${T}, I have used ${focus} during [studies, volunteering or a previous job]. For example, when I [a specific task], my responsibility was to [what you had to do]. I [what you did, step by step], and as a result [the outcome]. That taught me [a lesson], and I am confident I can build on it in ${role}.`,
      why: ['Honest about your experience', 'Still gives a real, specific example', 'Shows you can transfer the skill'] });
    S.push(weak(`I have a lot of experience with ${comp && c.trait ? c.trait : c.terms}. Our team did many projects and we were always successful. I am a fast learner, so I can handle anything.`,
      ['No specific example, so nothing can be checked', '“We” hides what you personally did', 'No result or numbers', 'Big claims without evidence']));
  }
  if (c.senior) {
    S.filter(s => !s.weak).forEach(s => { s.why = s.why.concat(['At this senior level, add strategy, stakeholders and risk where you can']); });
  }
  return S;
}

/* ============================================================
   BEST APPROACH — multiple choice
   ============================================================ */
function iamOptions(q, act) {
  const pro = typeof ipProFind === 'function' && ipProFind(q.id);
  if (pro) return iamShuffle(ipProOptions(pro), q.id + '|' + act.jobId);
  const c = iamCtx(q, act);
  const T = c.title;
  const pool = {
    generic:   { text: `I’m hardworking, honest and a fast learner, and I get on well with everyone, so I’m sure I can do this ${T} job well.`, why: 'Lists qualities with no evidence and nothing specific to this job — every candidate says this.' },
    lifeStory: { text: `Start from childhood and walk through every school and job in order, so the panel gets the full picture.`, why: 'Too long and unfocused; interviewers want a short professional summary linked to the role.' },
    salary:    { text: `Explain that the salary and job security are the main reasons you applied.`, why: 'Pay matters, but leading with it suggests you are not interested in the work itself.' },
    blame:     { text: `Explain that problems in your last job were mostly caused by a disorganised manager, and that you coped anyway.`, why: 'Negative remarks and blame make interviewers worry about how you would talk about them.' },
    weTeam:    { text: `Describe how your team handled this kind of work and always met its targets.`, why: 'Talks only about “we”, so the interviewer cannot tell what YOU did — and there is no specific example.' },
    overclaim: { text: `Say you are already an expert in everything the listing asks for and will not need any training.`, why: 'Overclaiming without evidence is risky — employers often test skills, and value willingness to learn.' },
    hypo:      { text: `Say what you would probably do if it happened, and that you would ask for help if needed.`, why: 'The question asks for a real example. A vague hypothetical gives no evidence of the skill.' },
    rush:      { text: `Say you would immediately change how ${ipShort(c.resp, 60)} is done, because new ideas are always better.`, why: 'Changing things before understanding them is a red flag; good answers learn the context first.' },
    noQs:      { text: `Say you have no questions because everything has been explained.`, why: 'Having no questions suggests low interest or preparation.' },
    vague:     { text: `Praise ${c.co || 'the employer'} as a big, well-known organisation that everyone wants to work for.`, why: 'Generic praise shows no research and could be said about any employer.' },
    cert:      { text: `Say you have the certificate, so you meet the requirement — nothing more is needed.`, why: 'Only naming the qualification misses the chance to show how you have applied it.' },
  };
  let strong, flaws;
  switch (q.kind) {
    case 'opening':
      strong = `Give a 1–2 minute professional summary: your current role or studies, two experiences that match what this job asks for, one achievement, and why you want this ${T} role.`;
      flaws = ['lifeStory', 'generic', 'salary']; break;
    case 'company':
      strong = `Mention specific facts you researched about ${c.co || 'the employer'}${c.coFacts ? ' (for example its work in ' + c.coFacts + ')' : ''}, why they matter to you, and how your skills would help them.`;
      flaws = ['vague', 'salary', 'generic']; break;
    case 'motivation':
      strong = `Explain what genuinely interests you about this kind of work, prove two matching strengths with an example, and say what you would contribute in this ${T} role.`;
      flaws = ['salary', 'generic', 'overclaim']; break;
    case 'education':
      strong = `Name your qualification, then show how specific modules or projects prepared you for this job and how you have applied that knowledge in practice.`;
      flaws = ['cert', 'overclaim', 'generic']; break;
    case 'situational':
      strong = q.id === 'first90'
        ? `Outline a realistic 30/60/90-day plan: learn the organisation and people first, agree priorities linked to this role, then deliver early improvements and report progress.`
        : q.id === 'expert'
          ? `Describe one genuinely difficult case from this kind of work: what was at stake, the decisions you made and why, and the outcome and lesson.`
          : `Explain how you would first understand how ${ipShort(c.resp, 60)} is done today, then your concrete first steps, who you would work with, and how you would measure progress.`;
      flaws = [q.id === 'expert' ? 'hypo' : 'rush', 'generic', q.id === 'expert' ? 'blame' : 'overclaim']; break;
    case 'closing':
      strong = `Ask two or three prepared questions: what success looks like in the first three months, how the team works, and what the next steps are.`;
      flaws = ['noQs', 'salary', 'generic']; break;
    case 'competency':
      strong = `Use one real example (STAR) that shows ${c.trait || 'this skill'}: the situation, your task, what you personally did and why, and the result.`;
      flaws = ['hypo', 'blame', 'weTeam']; break;
    default:
      strong = `Use one real example (STAR) showing you meet ${c.reqShort ? 'this requirement' : 'what the listing asks for'}: the situation, your responsibility, the steps you took, and a measurable result — then link it to this ${T} role.`;
      flaws = ['weTeam', 'overclaim', 'hypo'];
  }
  const opts = [{ id: 'best', text: strong, best: true, why: 'This is the strongest approach: it is specific to this job, backed by evidence, and structured so the interviewer can follow it.' }]
    .concat(flaws.map(f => Object.assign({ id: f, best: false }, pool[f])));
  return iamShuffle(opts, q.id + '|' + act.jobId);
}

/* ============================================================
   GUIDED BUILDER — prompts from the question's outline
   ============================================================ */
function iamBuilderSteps(q, act) {
  const c = iamCtx(q, act);
  const outline = (q.outline && q.outline.length) ? q.outline : ['Your main point.', 'An example.', 'Why it matters for this role.'];
  const ph = {
    situation: 'e.g. In my role as … at …, we needed to …',
    task: 'e.g. My responsibility was to …',
    action: 'e.g. First I …, then I …, because …',
    result: 'e.g. As a result, … (add a number if you honestly can)',
  };
  return outline.map((line, i) => {
    const m = String(line).match(/^([^:]{2,40}):\s*(.+)$/);
    const label = m ? m[1] : 'Part ' + (i + 1);
    const prompt = m ? m[2] : line;
    const key = label.toLowerCase().split(/[\s(]/)[0];
    const keyHint = (q.keys || [])[i] ? 'Key point: ' + q.keys[i].label : '';
    return { label, prompt, placeholder: ph[key] || (i === 0 && q.kind === 'opening' ? `e.g. I am a … with experience in ${c.jobTerms}` : 'Write one or two sentences…'), keyHint };
  });
}

/* ============================================================
   RENDERING (called from ipRenderSession)
   ============================================================ */
function iamState(act, qid) {
  return {
    method: (act && act.method) || 'write',
    builder: (act && act.builder && act.builder[qid]) || [],
    mcq: (act && act.mcq && act.mcq[qid]) || null,
    origin: (act && act.origin && act.origin[qid]) || null,
    hints: !!(act && act.hints && act.hints[qid]),
  };
}

function iamHintsHTML(q, act) {
  const c = iamCtx(q, act);
  const st = iamState(act, q.id);
  return `<details class="ip-hint iam-hints" id="iam-hints" ${st.hints ? 'open' : ''} ontoggle="iamHintsToggled(this)">
    <summary>Reveal hints &amp; talking points</summary>
    <div class="iam-hints-grid">
      <div><h5>Talking points</h5><ul>${(q.include || []).map(x => `<li>${ipEsc(x)}</li>`).join('')}</ul></div>
      <div><h5>The interviewer listens for</h5><ul>${(q.keys || []).map(k => `<li>${ipEsc(k.label)}</li>`).join('')}</ul>
        ${q.kind !== 'closing' ? `<p class="ip-muted">Useful words for this job: ${ipEsc(c.jobTerms)}</p>` : ''}</div>
      <div><h5>Avoid</h5><ul>${(q.avoid || []).map(x => `<li>${ipEsc(x)}</li>`).join('')}</ul></div>
    </div>
    ${c.senior ? '<p class="ip-muted"><strong>Senior role:</strong> interviewers expect strategy, stakeholder management and risk awareness, not only tasks.</p>' : ''}
  </details>`;
}

function iamMethodsHTML(q, act) {
  const st = iamState(act, q.id);
  return `<div class="iam-wrap" id="iam-wrap">
    <div class="iam-tabs" role="tablist" aria-label="How do you want to build your answer?">
      <span class="iam-tabs-label">Build your answer:</span>
      ${IAM_METHODS.map(m => `<button type="button" role="tab" class="iam-tab${st.method === m.id ? ' active' : ''}" id="iam-tab-${m.id}"
        aria-selected="${st.method === m.id}" aria-controls="iam-panel" onclick="iamSetMethod('${m.id}')">
        <span class="iam-tab-icon" aria-hidden="true">${m.icon}</span><span class="iam-tab-text"><strong>${m.label}</strong><small>${m.sub}</small></span></button>`).join('')}
    </div>
    <div class="iam-panel" id="iam-panel" role="tabpanel" aria-labelledby="iam-tab-${st.method}">${iamPanelHTML(q, act)}</div>
  </div>`;
}

function iamPanelHTML(q, act) {
  const st = iamState(act, q.id);
  if (st.method === 'guided') {
    const steps = iamBuilderSteps(q, act);
    return `<p class="iam-intro">Answer each short prompt, then insert the parts into your answer below. Your notes are saved as you type.</p>
      <ol class="iam-builder">${steps.map((s, i) => `
        <li class="iam-step">
          <label for="iam-b-${i}"><span class="iam-step-label">${ipEsc(s.label)}</span> <span class="iam-step-prompt">${ipEsc(s.prompt)}</span></label>
          ${s.keyHint ? `<span class="ip-muted iam-step-key">${ipEsc(s.keyHint)}</span>` : ''}
          <textarea class="form-control iam-b-input" id="iam-b-${i}" rows="2" placeholder="${ipEsc(s.placeholder)}" oninput="iamBuilderInput()">${ipEsc(st.builder[i] || '')}</textarea>
        </li>`).join('')}</ol>
      <div class="iam-row">
        <button type="button" class="btn btn-gold btn-sm" onclick="iamBuilderInsert('replace')">Insert into my answer ↓</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="iamBuilderInsert('append')">Add to the end of my answer</button>
      </div>`;
  }
  if (st.method === 'suggested') {
    const samples = iamSamples(q, act);
    return `<p class="iam-intro">${samples[0].text.includes('[Your own ') ? 'This is one good way to answer, not the only one. Say it in your own words, and put your own example in place of the part in brackets.' : `Sample answers written for <em>this</em> question and job. Bracketed parts like <span class="iam-ph">[organisation]</span> are for your own real details — interviewers will ask about them, so never leave them generic.`}</p>
      <div class="iam-samples">${samples.map((s, i) => {
        const ev = s.weak ? null : ipEvaluate(q, s.text, { ignorePlaceholders: true });
        return `<article class="iam-sample${s.weak ? ' iam-sample-weak' : ''}">
          <header><span class="iam-sample-label">${ipEsc(s.label)}</span>${s.style ? `<span class="ip-tag">${ipEsc(s.style)}</span>` : ''}${ev ? `<span class="ip-score-pill ip-band-${ev.band.cls}" title="Practice score once the placeholders are filled in with real details">${ev.band.name}</span>` : ''}</header>
          <p class="iam-sample-text">${iamMarkPlaceholders(s.text)}</p>
          <details class="iam-why"><summary>${s.weak ? 'Why this answer is weaker' : 'Why this works'}</summary><ul>${s.why.map(w => `<li>${ipEsc(w)}</li>`).join('')}</ul></details>
          ${s.weak ? '' : `<button type="button" class="btn btn-ghost btn-sm" onclick="iamUseSample(${i})">Use &amp; personalise ↓</button>`}
        </article>`;
      }).join('')}</div>`;
  }
  if (st.method === 'mcq') {
    const opts = iamOptions(q, act);
    const picked = st.mcq && st.mcq.picked;
    return `<p class="iam-intro">Which approach would make the strongest answer to this question? Choose one to see feedback on every option.</p>
      <div class="iam-options" role="radiogroup" aria-label="Answer approaches">${opts.map((o, i) => {
        const isPicked = picked === o.id;
        const cls = picked ? (o.best ? ' iam-opt-best' : isPicked ? ' iam-opt-wrong' : ' iam-opt-dim') : '';
        return `<div class="iam-opt${cls}">
          <button type="button" role="radio" aria-checked="${isPicked}" class="iam-opt-btn" onclick="iamPick('${o.id}')" ${picked ? 'aria-disabled="true"' : ''}>
            <span class="iam-opt-letter" aria-hidden="true">${'ABCD'[i]}</span><span>${ipEsc(o.text)}</span></button>
          ${picked ? `<p class="iam-opt-why">${o.best ? '✓ ' : '✗ '}${ipEsc(o.why)}</p>` : ''}
        </div>`;
      }).join('')}</div>
      ${picked ? `<div class="iam-mcq-result ${st.mcq.correct ? 'ok' : 'no'}" role="status">${st.mcq.correct ? '✓ Well spotted — that is the strongest approach.' : 'Not quite — the strongest approach is highlighted above.'}</div>
      <div class="iam-row">
        <button type="button" class="btn btn-gold btn-sm" onclick="iamUseBest()">Start my answer from the best approach ↓</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="iamSetMethod('guided')">Build it step by step</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="iamResetMcq()">Try again</button>
      </div>` : ''}`;
  }
  return `<p class="iam-intro">Type your answer below as you would say it in the interview. Stuck? Switch to the <button type="button" class="ip-link-btn" onclick="iamSetMethod('guided')">guided builder</button> or <button type="button" class="ip-link-btn" onclick="iamSetMethod('suggested')">suggested answers</button> at any time — your text is kept.</p>`;
}

function iamMarkPlaceholders(text) {
  return ipEsc(text).replace(iamPhRe(), m => `<span class="iam-ph">${m}</span>`);
}

/* Placeholder status line under the answer box. */
function iamPlaceholderNote(text) {
  const left = (String(text || '').match(iamPhRe()) || []);
  if (!left.length) return '';
  return `Replace ${left.length} bracketed placeholder${left.length === 1 ? '' : 's'} with your own details — e.g. ${ipEsc(left[0])}`;
}
function iamRefreshPlaceholderNote() {
  const ta = document.getElementById('ip-answer'); const el = document.getElementById('iam-ph-note');
  if (!ta || !el) return;
  const note = iamPlaceholderNote(ta.value);
  el.textContent = note; el.hidden = !note;
}

/* ============================================================
   ACTIONS
   ============================================================ */
function iamCurrent() {
  const act = ipActive(); if (!act) return null;
  const q = act.questions[act.idx]; if (!q) return null;
  return { act, q };
}

function iamSetMethod(m) {
  if (!IAM_METHODS.some(x => x.id === m)) return;
  const cur = iamCurrent(); if (!cur) return;
  iamSaveBuilderNow();
  ipSaveDraftNow();
  ipUpdateActive(a => { a.method = m; });
  const act = ipActive();
  document.querySelectorAll('.iam-tab').forEach(b => {
    const on = b.id === 'iam-tab-' + m;
    b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const panel = document.getElementById('iam-panel');
  if (panel) { panel.innerHTML = iamPanelHTML(cur.q, act); panel.setAttribute('aria-labelledby', 'iam-tab-' + m); }
  ipTrack('ip_answer_method', { method: m, kind: cur.q.kind });
}

function iamHintsToggled(el) {
  if (!el.open) return;
  const cur = iamCurrent(); if (!cur) return;
  ipUpdateActive(a => { a.hints = a.hints || {}; a.hints[cur.q.id] = true; });
}

let iamBuilderTimer = null;
function iamBuilderInput() { clearTimeout(iamBuilderTimer); iamBuilderTimer = setTimeout(iamSaveBuilderNow, 500); }
function iamSaveBuilderNow() {
  const inputs = document.querySelectorAll('.iam-b-input');
  const cur = iamCurrent();
  if (!inputs.length || !cur) return;
  const parts = Array.from(inputs).map(i => i.value.slice(0, 1500));
  ipUpdateActive(a => { a.builder = a.builder || {}; a.builder[cur.q.id] = parts; });
}

/* Put text into the shared answer box and record where it came from.
   If the box already holds different text, ask inline (no blocking
   dialog) whether to replace it or add to it. */
let iamPendingFill = null;
function iamFillAnswer(text, method, mode, confirmed) {
  const ta = document.getElementById('ip-answer'); const cur = iamCurrent();
  if (!ta || !cur) return;
  const existing = ta.value.trim();
  if (!confirmed && mode !== 'append' && existing && existing !== text.trim()) {
    iamPendingFill = { text, method };
    const bar = document.getElementById('iam-confirm');
    if (bar) {
      bar.hidden = false;
      bar.innerHTML = `<span>You already have an answer in the box.</span>
        <button type="button" class="btn btn-gold btn-sm" onclick="iamConfirmFill('replace')">Replace it</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="iamConfirmFill('append')">Add to the end</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="iamConfirmFill('cancel')">Keep mine</button>`;
      bar.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return;
  }
  let next = text;
  if (mode === 'append' && existing) next = existing + (/[.!?]$/.test(existing) ? ' ' : '. ') + text;
  ta.value = next;
  ipUpdateActive(a => { a.origin = a.origin || {}; a.origin[cur.q.id] = { method, base: next.slice(0, 5000) }; });
  ipOnAnswerInput();
  ipSaveDraftNow();
  iamRefreshPlaceholderNote();
  const bar = document.getElementById('iam-confirm'); if (bar) { bar.hidden = true; bar.innerHTML = ''; }
  ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const first = next.search(iamPhRe());
  setTimeout(() => { try { ta.focus({ preventScroll: true }); if (first >= 0) ta.setSelectionRange(first, next.indexOf(']', first) + 1); } catch (e) {} }, 350);
}
function iamConfirmFill(choice) {
  const p = iamPendingFill; iamPendingFill = null;
  const bar = document.getElementById('iam-confirm'); if (bar) { bar.hidden = true; bar.innerHTML = ''; }
  if (!p || choice === 'cancel') return;
  iamFillAnswer(p.text, p.method, choice, true);
}

function iamBuilderInsert(mode) {
  iamSaveBuilderNow();
  const parts = Array.from(document.querySelectorAll('.iam-b-input')).map(i => i.value.trim()).filter(Boolean)
    .map(p => /[.!?]$/.test(p) ? p : p + '.');
  if (!parts.length) { ipToast('Answer at least one prompt first.', 'error'); return; }
  iamFillAnswer(parts.join(' '), 'guided', mode);
}

function iamUseSample(i) {
  const cur = iamCurrent(); if (!cur) return;
  const s = iamSamples(cur.q, cur.act).filter(Boolean)[i];
  if (!s || s.weak) return;
  iamFillAnswer(s.text, 'suggested', 'replace');
  ipToast('Sample copied — now replace the highlighted [placeholders] with your real experience.', 'default');
}

function iamPick(id) {
  const cur = iamCurrent(); if (!cur) return;
  if (cur.act.mcq && cur.act.mcq[cur.q.id]) return;
  const opt = iamOptions(cur.q, cur.act).find(o => o.id === id); if (!opt) return;
  ipUpdateActive(a => { a.mcq = a.mcq || {}; a.mcq[cur.q.id] = { picked: id, correct: !!opt.best }; });
  ipTrack('ip_mcq_pick', { correct: !!opt.best, kind: cur.q.kind });
  const panel = document.getElementById('iam-panel');
  if (panel) panel.innerHTML = iamPanelHTML(cur.q, ipActive());
}
function iamResetMcq() {
  const cur = iamCurrent(); if (!cur) return;
  ipUpdateActive(a => { if (a.mcq) delete a.mcq[cur.q.id]; });
  const panel = document.getElementById('iam-panel');
  if (panel) panel.innerHTML = iamPanelHTML(cur.q, ipActive());
}
function iamUseBest() {
  const cur = iamCurrent(); if (!cur) return;
  /* The approach itself is advice, not an answer — start from the
     strongest full sample so the candidate edits a real answer. */
  const s = iamSamples(cur.q, cur.act).find(x => !x.weak);
  if (s) iamFillAnswer(s.text, 'mcq', 'replace');
}

/* How the submitted answer was produced (stored with the answer). */
function iamAnswerMeta(qid, text) {
  const act = ipActive(); if (!act) return {};
  const o = act.origin && act.origin[qid];
  const meta = { method: o ? o.method : 'write' };
  if (o) meta.edited = String(text).trim() !== String(o.base || '').trim();
  if (act.mcq && act.mcq[qid]) meta.mcq = act.mcq[qid];
  if (act.hints && act.hints[qid]) meta.hints = true;
  return meta;
}

function iamMethodSummaryHTML(ans) {
  if (!ans || !ans.method) return '';
  let label = IAM_METHOD_NAME[ans.method] || '';
  if ((ans.method === 'suggested' || ans.method === 'mcq') && ans.edited) label += ', personalised';
  if (ans.method === 'suggested' && ans.edited === false) label += ' (not yet personalised)';
  const bits = [label];
  if (ans.mcq) bits.push(ans.mcq.correct ? 'picked the strongest approach ✓' : 'best-approach choice: not the strongest');
  if (ans.hints) bits.push('hints used');
  return `<span class="ip-muted"> · ${ipEsc(bits.join(' · '))}</span>`;
}

/* Strong sample to compare against in feedback. */
function iamCompareHTML(q, act) {
  const s = iamSamples(q, act).find(x => !x.weak);
  if (!s) return '';
  return `<details class="ip-model iam-compare">
    <summary>Compare with a strong sample answer</summary>
    <p class="iam-sample-text">${iamMarkPlaceholders(s.text)}</p>
    <ul>${s.why.map(w => `<li>${ipEsc(w)}</li>`).join('')}</ul>
  </details>`;
}
