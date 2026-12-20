/* The website's job matching: the same points for skills, title, place, experience and type. */
//#site smart-search.js: SS_CAREER_PATHS, ssTokenize, ssJobText, ssNormalizeExperience, ssComputeScore

const NONE = { title: '', industry: '', location: '', experience: '', type: '', workmode: '', skills: '', keywords: '' };
/** Best first. "fits" and "maybe" use the website's limits of 55 and 35 points. */
export function matchJobs(jobs, wishes) {
  const prefs = { ...NONE, ...wishes };
  const scored = jobs.map((job) => ({ job, ...ssComputeScore(job, prefs) })).sort((a, b) => b.score - a.score);
  const fits = scored.filter((s) => s.score >= 55).slice(0, 12);
  return { fits, maybe: scored.filter((s) => s.score >= 35 && !fits.includes(s)).slice(0, 6) };
}
export const careerPath = (category) => SS_CAREER_PATHS[category] ?? null;
