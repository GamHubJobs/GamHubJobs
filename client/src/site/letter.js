/* The website's cover letter wording, plus paragraphs written for one job. */
//#site script.js: CL_TONES, CL_THEMES, clLowerFirst, clFirstSentence, generateParagraph
//#site career-hub.js: chTermIn
import { jobPlan } from './interview.js';

export { CL_THEMES };
export const TONES = Object.keys(CL_TONES).map((id) => [id, id[0].toUpperCase() + id.slice(1)]);
export const THEME_NAMES = CL_THEMES.map((id) => [id, { 'clt-classic': 'Classic', 'clt-minimal': 'Minimal', 'clt-warm': 'Warm', 'clt-bold': 'Bold', 'clt-sage': 'Sage', 'clt-navy-gold': 'Navy and gold' }[id]]);
export const CLOSINGS = ['Yours sincerely,', 'Yours faithfully,', 'Kind regards,', 'Best regards,', 'With respect,', 'Respectfully yours,'];
export const PARTS = [['paraOpening', 'opening', 'Opening'], ['paraSkills', 'skills', 'Your match with the job'], ['paraAchieve', 'achievement', 'An achievement'], ['paraCompany', 'company', 'Why this employer'], ['paraClosing', 'closing', 'Closing']];
const TEXT = { fullname: 100, myTitle: 100, email: 254, phone: 30, location: 100, jobTitle: 120, company: 100, hiringMgr: 100, companyAddr: 200, jobSource: 100, tone: 30, closingPhrase: 60, date: 40, theme: 30, jobSlug: 120,
  paraOpening: 2000, paraSkills: 2000, paraAchieve: 2000, paraCompany: 2000, paraClosing: 2000 };
export { TEXT as LETTER_LIMITS };
export function cleanLetter(d = {}) {
  const l = Object.fromEntries(Object.entries(TEXT).map(([k, max]) => [k, typeof d[k] === 'string' ? d[k].slice(0, max) : '']));
  return { ...l, tone: CL_TONES[l.tone] ? l.tone : 'professional', theme: CL_THEMES.includes(l.theme) ? l.theme : 'clt-classic', closingPhrase: l.closingPhrase || CLOSINGS[0] };
}
export const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Parts in [square brackets] are for the person to fill in. A letter is not finished while any are left. */
export const gaps = (letter) => PARTS.flatMap(([k]) => letter[k].match(/\[[^\]\n]{2,160}\]/g) ?? []);
export const letterText = (l) => [l.hiringMgr ? `Dear ${l.hiringMgr},` : 'Dear Hiring Manager,', ...PARTS.map(([k]) => l[k].trim()).filter(Boolean), `${l.closingPhrase}\n${l.fullname}`].join('\n\n');

/* ── Matching the CV with the job ── */
const filled = (rows, k) => rows.filter((r) => r[k].trim());
const words = (cv) => ` ${[cv.title, cv.summary, ...['skills', 'competencies', 'experience', 'education', 'certifications', 'achievements', 'languages'].flatMap((k) => cv[k].flatMap((r) => Object.values(r)))].join(' \n ').toLowerCase().replace(/\s+/g, ' ')} `;
const hits = (text, terms) => terms.filter((t) => chTermIn(text, t)).length;

/** Which of the job's requirements the CV gives evidence for. */
export function matchJob(job, cv) {
  const plan = jobPlan(job);
  const text = words(cv);
  const requirements = plan.reqs.filter((r) => !['eligibility', 'info'].includes(r.type) && r.terms.length)
    .map((r) => ({ text: r.text, optional: r.optional, terms: r.terms, found: hits(text, r.terms) >= (r.terms.length >= 4 ? 2 : 1) }));
  return { plan, requirements, met: requirements.filter((r) => r.found), missing: requirements.filter((r) => !r.found) };
}
const best = (rows, terms) => rows.map((r) => [hits(` ${Object.values(r).join(' ').toLowerCase()} `, terms), r]).sort((a, b) => b[0] - a[0])[0]?.[1];
const join = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] ?? '');
// "Built monthly reports" reads as "I built…". Anything else as "my work included…".
const PAST = /^(\w+ed|built|led|made|wrote|ran|taught|set|kept|gave|took|sold|grew|won|did|oversaw|held|brought)\b/;
const short = (t, max = 110) => { const s = t.replace(/\s+/g, ' ').replace(/[.;:,]+$/, '').trim(); return s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, '')}…` : s; };

/**
 * Writes one paragraph. With a job, it uses that job's own requirements and duties and only
 * what the CV says. Anything the CV does not show becomes a [bracketed note] to fill in,
 * so the letter never claims experience the person has not given us.
 */
export function writePart(part, letter, cv, job) {
  const base = { ...letter, skills: filled(cv.skills, 'name'), experience: cv.experience, achievements: cv.achievements, summary: cv.summary };
  if (part === 'closing') return generateParagraph('closing', base);
  const tone = CL_TONES[letter.tone];
  const company = letter.company.trim();
  const role = letter.jobTitle.trim();
  const { requirements, met, plan } = job ? matchJob(job, cv) : { requirements: [], met: [], plan: { resps: [] } };
  const terms = [...new Set((met.length ? met : requirements).flatMap((r) => r.terms))];

  if (part === 'opening') {
    const source = letter.jobSource.trim() ? `which I found through ${letter.jobSource.trim()}` : 'advertised on GamHub Jobs';
    const who = letter.myTitle.trim() ? `I work as ${/^[aeiou]/i.test(letter.myTitle.trim()) ? 'an' : 'a'} ${letter.myTitle.trim()}.` : '';
    return `${tone.opener} ${role ? `the role of ${role}` : 'this position'}${company ? ` at ${company}` : ''}, ${source}. ${cv.summary.trim() ? `${clFirstSentence(cv.summary)}.` : who || '[Say in one sentence who you are and what you do.]'}`;
  }
  if (part === 'skills') {
    const skills = base.skills.map((s) => s.name.trim());
    const relevant = skills.filter((s) => hits(` ${s.toLowerCase()} `, terms));
    const list = (relevant.length ? relevant : skills).slice(0, 4);
    const post = best(filled(cv.experience, 'title').filter((e) => e.org.trim()), terms);
    const duty = post && clLowerFirst(clFirstSentence(post.desc.split('\n')[0].replace(/^\s*[•*–-]\s*/, '')).replace(/^(i\s+)?(was\s+)?responsible\s+for\s+/i, ''), true);
    const asks = met.slice(0, 2).map((r) => `“${short(r.text)}”`);
    return [
      asks.length ? `Your listing asks for ${join(asks)}.` : '',
      list.length ? `${tone.fit} ${join(list)}.` : `${tone.fit} [your two or three strongest skills for this job].`,
      post ? `As ${post.title.trim()} at ${post.org.trim()}, ${duty ? (PAST.test(duty) ? `I ${duty}` : `my work included ${duty}`) : '[say what you did there]'}.` : '[Give one example of where you used these skills, such as a job, a placement or your studies.]',
    ].filter(Boolean).join(' ');
  }
  if (part === 'achievement') {
    const a = best(filled(cv.achievements, 'title'), terms);
    if (!a) return '[Describe one result you are proud of: what you did, and what changed because of it.]';
    return `One result I am proud of is ${clLowerFirst(a.title)}. ${a.desc.trim() ? `${clFirstSentence(a.desc.split('\n')[0].replace(/^\s*[•*–-]\s*/, ''))}.` : '[Say what you did and what changed.]'} I would bring the same approach to ${company || 'your team'}.`;
  }
  const duty = plan.resps[0] && `The part of this role that interests me most is ${clLowerFirst(short(plan.resps[0].text), true)}, because [say why this work matters to you].`;
  return `${duty || ''} ${company ? `I would like to do this work at ${company} because [name one specific thing you know about them].` : '[Say what attracts you to this employer.]'}`.trim();
}
