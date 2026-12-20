/* The website's career guide: its content, quiz scoring and skills comparison. */
//#site career-paths-data.js: CP_STAGES, CP_CAREERS, CP_QUIZ_MAP, CP_GROW, CP_LOCAL
//#site career-guide-data.js: CG_CAREERS, CG_QUESTIONS
//#site career-guide.js: cgComputeResults
//#site career-hub.js: CH_GROUPS, chCareer, chOpenJobs, chJobsFor, chRoadmapPct, chStagePct, chCvText, chTermIn, chAnalyse

// What the copied functions read from the page. Each export below sets it first.
let progress; let cvData; let openJobs = []; let CG_STATE;
const chProg = () => progress;
const loadData = () => cvData;
const ghjOpenJobs = () => openJobs;

export { CG_CAREERS as QUIZ_CAREERS, CG_QUESTIONS as QUESTIONS, CH_GROUPS as GROUPS, CP_CAREERS as CAREERS, CP_GROW as GUIDES, CP_LOCAL as LOCAL, CP_QUIZ_MAP as QUIZ_MAP, CP_STAGES as STAGES };
export const jobsFor = (id, jobs) => { openJobs = jobs; return chJobsFor(id); };
export const analyse = (id, saved, cv) => { progress = saved; cvData = cv; return chAnalyse(id); };
export const roadmapPercent = (id, saved) => { progress = saved; return chRoadmapPct(id); };
export const stagePercent = (id, i, saved) => { progress = saved; return chStagePct(id, i); };
export const quizResults = (answers) => { CG_STATE = { answers }; return cgComputeResults(); };

/* ── Saved progress ── */
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const strings = (v, max) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x.length <= 40))].slice(-max) : []);
export const NEW_QUIZ = { index: 0, answers: {}, completed: false };
export function cleanProgress(d) {
  const quiz = object(d.quiz);
  const given = object(quiz.answers);
  const answers = Object.fromEntries(CG_QUESTIONS.filter((q) => q.options.some((o) => o.id === given[q.id])).map((q) => [q.id, given[q.id]]));
  return {
    target: CP_CAREERS[d.target] ? d.target : '',
    checks: Object.fromEntries(Object.entries(object(d.checks)).filter(([id]) => CP_CAREERS[id] || id === 'grow').map(([id, v]) => [id, strings(v, 200)])),
    selfSkills: Object.fromEntries(Object.entries(object(d.selfSkills)).filter(([id]) => CP_CAREERS[id])
      .map(([id, v]) => [id, Object.fromEntries(Object.entries(object(v)).filter(([k, x]) => /^[to]\d+$/.test(k) && ['have', 'learning'].includes(x)))])),
    guidesDone: strings(d.guidesDone, 100), viewed: strings(d.viewed, 30),
    quiz: { index: Math.min(CG_QUESTIONS.length - 1, Math.max(0, Number.isInteger(quiz.index) ? quiz.index : 0)), answers,
      completed: !!quiz.completed && Object.keys(answers).length === CG_QUESTIONS.length },
  };
}
export const hasProgress = (p) => !!(p.target || p.guidesDone.length || Object.keys(p.quiz.answers).length
  || Object.values(p.checks).some((x) => x.length) || Object.values(p.selfSkills).some((x) => Object.keys(x).length));
