import { z } from 'zod';

/* Shapes of the private documents people save: CV, cover letters, career guide
   progress and interview practice. Drafts may be half finished, so most text is
   optional, but every field is known and has a limit. The limits match the website. */
const text = (max) => z.string().max(max).default('');
const list = (shape, max) => z.array(z.strictObject(shape)).max(max).default([]);
const count = (max) => z.number().int().min(0).max(max);
/** Keys are short ids from our own question and career lists, never free text. */
const key = z.string().regex(/^[a-z][a-z0-9-]{0,40}$/i);
const map = (value, max) => z.record(key, value).refine((o) => Object.keys(o).length <= max, 'Too many entries').default({});

// Only small JPEG or PNG images made by the photo tool. Anything else is refused.
const photo = z.union([z.literal(''), z.string().max(700_000).regex(/^data:image\/(jpe?g|png);base64,[a-z0-9+/=]+$/i, 'That photo cannot be used')]).default('');

export const cvDraft = z.strictObject({
  fullname: text(100), title: text(100), email: text(254), phone: text(30), location: text(100), linkedin: text(500),
  summary: text(1000), photo, refsOnRequest: z.boolean().default(false),
  skills: list({ name: text(60) }, 60),
  competencies: list({ name: text(60) }, 60),
  experience: list({ title: text(100), org: text(100), duration: text(60), desc: text(1000) }, 30),
  education: list({ institution: text(100), qualification: text(100), year: text(20) }, 30),
  achievements: list({ title: text(100), tools: text(200), desc: text(1000), link: text(500), link2: text(500) }, 30),
  languages: list({ lang: text(80), level: text(40) }, 20),
  certifications: list({ name: text(120), org: text(100), year: text(20) }, 30),
  references: list({ name: text(100), pos: text(100), company: text(100), contact: text(100) }, 10),
  design: z.strictObject({ profession: text(30), theme: text(30), palette: text(30), font: text(30) }).prefault({}),
});

export const letterDraft = z.strictObject({
  fullname: text(100), myTitle: text(100), email: text(254), phone: text(30), location: text(100),
  jobTitle: text(120), company: text(100), hiringMgr: text(100), companyAddr: text(200), jobSource: text(100),
  tone: text(30), closingPhrase: text(60), date: text(40), theme: text(30), jobSlug: text(120),
  paraOpening: text(2000), paraSkills: text(2000), paraAchieve: text(2000), paraCompany: text(2000), paraClosing: text(2000),
});

const ids = (max) => z.array(z.string().max(40)).max(max);
export const careerProgress = z.strictObject({
  target: text(40),
  checks: map(ids(200), 40),
  selfSkills: map(map(z.enum(['have', 'learning']), 60), 40),
  guidesDone: ids(100).default([]), viewed: ids(30).default([]),
  quiz: z.strictObject({ index: count(100).default(0), answers: map(z.string().max(10), 100), completed: z.boolean().default(false) }).prefault({}),
});

const points = z.array(z.string().max(600)).max(12).default([]);
const question = z.strictObject({
  id: key, kind: z.string().max(20), level: z.number().int().min(1).max(3), q: z.string().min(1).max(800), assess: text(800),
  star: z.boolean(), words: z.tuple([count(1000), count(1000)]), source: text(600),
  keys: z.array(z.strictObject({ label: z.string().max(200), terms: z.array(z.string().max(100)).max(80) })).max(8),
  include: points, avoid: points, outline: points, follow: points,
  reqIndex: count(200).optional(), respIndex: count(200).optional(),
});
const answerText = z.string().max(5000);
const choice = z.strictObject({ picked: z.string().max(20), correct: z.boolean() });
const method = z.enum(['write', 'guided', 'suggested', 'mcq']);
const answer = z.strictObject({
  text: answerText.min(1), score: count(100), criteria: z.array(count(100)).max(10), timeUsed: count(86_400), at: count(Number.MAX_SAFE_INTEGER),
  attempts: count(1000), method: method.optional(), edited: z.boolean().optional(), mcq: choice.optional(), hints: z.boolean().optional(),
});
export const practiceSession = z.strictObject({
  level: z.number().int().min(1).max(3), timed: z.boolean(), timeLimit: count(3600),
  questions: z.array(question).min(1).max(14), idx: count(14),
  answers: map(answer, 14), drafts: map(answerText, 14), builder: map(z.array(z.string().max(1500)).max(12), 14),
  mcq: map(choice, 14), hints: map(z.boolean(), 14), origin: map(z.strictObject({ method, base: answerText }), 14),
  timeUsed: map(z.number().min(0).max(86_400), 14), method: method.default('write'),
  summary: z.strictObject({ avg: count(100), criteria: z.array(count(100)).max(10), count: count(14), reqTotal: count(200), reqCovered: count(200) }).optional(),
});
