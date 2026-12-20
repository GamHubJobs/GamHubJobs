import * as documents from './services/documents.service.js';
import { device } from './saved.jsx';

/* Where practice interviews are kept: on the account when signed in, otherwise on this
   device in the same place and shape the website uses. Both give the same records:
   { id, jobSlug, status, startedAt, endedAt, rev, data }. */
const KEY = 'ghj_progress_v1:guest';
const KEPT_ON_DEVICE = 30;

const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function cleanSession(d) {
  const s = object(d);
  const maps = Object.fromEntries(['answers', 'drafts', 'builder', 'mcq', 'hints', 'origin', 'timeUsed'].map((k) => [k, object(s[k])]));
  return { level: s.level ?? 2, timed: !!s.timed, timeLimit: s.timeLimit ?? 0, questions: s.questions ?? [], idx: s.idx ?? 0, ...maps, method: s.method ?? 'write', ...(s.summary && { summary: s.summary }) };
}

const interview = () => {
  const i = object(device.read(KEY)?.interview);
  return { ...i, sessions: Array.isArray(i.sessions) ? i.sessions : [], activeByJob: object(i.activeByJob) };
};
const keep = (change) => device.write(KEY, { ...device.read(KEY), v: 1, updatedAt: Date.now(), interview: { ...interview(), ...change } });
const mustKeep = (change) => { if (!keep(change)) throw new Error('This device has no room to save your practice. Sign in to save it on your account.'); };

const usable = (s) => Array.isArray(s?.questions) && s.questions.length > 0;
const record = (s) => ({ id: s.id, jobSlug: s.jobId, status: s.status, startedAt: s.startedAt, endedAt: s.endedAt,
  data: { ...cleanSession(s), ...(s.status === 'completed' && { summary: { avg: s.avg ?? 0, criteria: s.criteria ?? [], count: s.count ?? 0, reqTotal: s.reqTotal ?? 0, reqCovered: s.reqCovered ?? 0 } }) } });

export const onDevice = (job) => ({
  source: () => null,
  store: (item) => ({
    read: () => interview().activeByJob[job.slug] ?? null,
    write: (data) => { const { activeByJob } = interview(); return activeByJob[job.slug]?.id === item.id && keep({ activeByJob: { ...activeByJob, [job.slug]: { ...activeByJob[job.slug], ...data } } }); },
    remove() {},
  }),
  async list() {
    const { sessions, activeByJob } = interview();
    const active = activeByJob[job.slug];
    return [...sessions.filter((s) => s.jobId === job.slug && s.status === 'completed' && usable(s)), ...(usable(active) ? [active] : [])].map(record);
  },
  async create(data) {
    const { activeByJob } = interview();
    const s = { ...data, id: `s${Date.now().toString(36)}`, jobId: job.slug, jobTitle: job.title, company: job.companyName, startedAt: Date.now(), status: 'active' };
    mustKeep({ activeByJob: { ...activeByJob, [job.slug]: s } });
    return record(s);
  },
  async finish(item, data) {
    const { sessions, activeByJob } = interview();
    const { [job.slug]: active, ...others } = activeByJob;
    const { summary, ...rest } = data;
    const s = { ...active, ...rest, ...summary, questionIds: data.questions.map((q) => q.id), status: 'completed', endedAt: Date.now() };
    mustKeep({ sessions: [...sessions, s].slice(-KEPT_ON_DEVICE), activeByJob: others });
    return record(s);
  },
  async remove(item) {
    const { sessions, activeByJob } = interview();
    const { [job.slug]: active, ...others } = activeByJob;
    mustKeep(active?.id === item.id ? { activeByJob: others } : { sessions: sessions.filter((s) => s.id !== item.id) });
  },
  async clear() {
    const { sessions, activeByJob } = interview();
    const { [job.slug]: _, ...others } = activeByJob;
    mustKeep({ sessions: sessions.filter((s) => s.jobId !== job.slug), activeByJob: others });
  },
});

export const onAccount = (job) => {
  return {
    source: (item) => documents.practiceSession(item.id),
    store: () => null,
    list: async () => (await documents.practiceForJob(job.slug)).items,
    create: async (data) => (await documents.startPractice(job.slug, data)).item,
    finish: async (item, data) => (await documents.finishPractice(item.id, { data, rev: item.rev, finished: true })).item,
    remove: (item) => documents.removePractice(item.id),
    clear: () => documents.clearPractice(job.slug),
  };
};

/** Moves practice done before signing in to the account, one at a time so nothing is lost halfway. */
export async function moveToAccount(job) {
  const [from, to] = [onDevice(job), onAccount(job)];
  for (const s of await from.list()) {
    const item = await to.create(s.data);
    if (s.status === 'completed') await to.finish(item, s.data);
    await from.remove(s);
  }
}

/** For the button on a job page. */
export function deviceStats(slug) {
  const { sessions, activeByJob } = interview();
  const done = sessions.filter((s) => s.jobId === slug && s.status === 'completed');
  return { active: usable(activeByJob[slug]), sessions: done.length, best: done.length ? Math.max(...done.map((s) => s.avg ?? 0)) : null };
}
