// Saved CVs, cover letters, career progress and interview practice.
// Every query includes the person, so someone else's document is simply "not found".
// `rev` goes up with each save: a save based on an older copy is refused, so two open tabs
// or devices cannot silently overwrite each other.
import { conflict, isDuplicate, notFound } from '../lib/errors.js';
import { Job, PracticeSession, SavedDocument } from '../models/index.js';

const MAX_LETTERS = 30;
const MAX_SESSIONS = 100;
const view = (d) => ({ id: String(d._id), data: d.data, rev: d.rev, updatedAt: d.updatedAt });
const CHANGED = () => conflict('This was changed in another tab or device.', 'CHANGED_ELSEWHERE');
async function save(Model, find, body, extra = {}) {
  const doc = await Model.findOneAndUpdate({ ...find, rev: body.rev }, { $set: { data: body.data, ...extra }, $inc: { rev: 1 } }, { returnDocument: 'after' });
  if (doc) return doc;
  throw await Model.exists(find) ? CHANGED() : notFound('Document');
}

/* ── One CV draft and one career plan per person ── */
const draft = (user, kind) => ({ user: user._id, key: kind });
export async function getDraft(user, kind) {
  const doc = await SavedDocument.findOne(draft(user, kind));
  return doc && view(doc);
}
/** rev 0 means "the first save". */
export async function saveDraft(user, kind, body) {
  if (body.rev) return view(await save(SavedDocument, draft(user, kind), body));
  try {
    return view(await SavedDocument.create({ ...draft(user, kind), kind, data: body.data, rev: 1 }));
  } catch (err) { throw isDuplicate(err) ? CHANGED() : err; }
}
export const deleteDraft = (user, kind) => SavedDocument.deleteOne(draft(user, kind));

/* ── Cover letters ── */
const letter = (user, id) => ({ user: user._id, kind: 'letter', _id: id });
export const letters = async (user) => (await SavedDocument.find({ user: user._id, kind: 'letter' }).sort({ updatedAt: -1 })).map(view);
export async function createLetter(user, data) {
  if (await SavedDocument.countDocuments({ user: user._id, kind: 'letter' }) >= MAX_LETTERS) {
    throw conflict(`You can keep up to ${MAX_LETTERS} cover letters. Delete one first.`, 'LETTER_LIMIT');
  }
  const doc = new SavedDocument({ user: user._id, kind: 'letter', data, rev: 1 });
  doc.key = `letter:${doc._id}`;
  return view(await doc.save());
}
export async function getLetter(user, id) {
  const doc = await SavedDocument.findOne(letter(user, id));
  if (!doc) throw notFound('Cover letter');
  return view(doc);
}
export const saveLetter = async (user, id, body) => view(await save(SavedDocument, letter(user, id), body));
export async function deleteLetter(user, id) {
  const { deletedCount } = await SavedDocument.deleteOne(letter(user, id));
  if (!deletedCount) throw notFound('Cover letter');
}

/* ── Interview practice ── */
const session = (s) => ({ ...view(s), jobSlug: s.jobSlug, jobTitle: s.jobTitle, companyName: s.companyName, status: s.status, startedAt: s.createdAt, endedAt: s.endedAt });
const one = (user, id) => ({ user: user._id, _id: id });

/** One line per job, for the dashboard. No questions or answers. */
export async function practiceSummary(user) {
  const items = await PracticeSession.aggregate([
    { $match: { user: user._id } }, { $sort: { createdAt: 1 } },
    { $group: { _id: '$jobSlug', jobTitle: { $last: '$jobTitle' }, companyName: { $last: '$companyName' },
      sessions: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, active: { $max: { $eq: ['$status', 'active'] } },
      best: { $max: '$data.summary.avg' }, last: { $max: '$updatedAt' } } },
    { $sort: { last: -1 } }]);
  return items.map(({ _id, ...i }) => ({ jobSlug: _id, ...i }));
}
export const practiceForJob = async (user, slug) => (await PracticeSession.find({ user: user._id, jobSlug: slug }).sort({ createdAt: 1 })).map(session);

export async function startPractice(user, slug, data) {
  const job = await Job.findOne({ slug, approvedAt: { $ne: null }, hidden: { $ne: true }, status: { $in: ['approved', 'closed'] } });
  if (!job) throw notFound('Job');
  if (await PracticeSession.countDocuments({ user: user._id }) >= MAX_SESSIONS) {
    throw conflict(`You can keep up to ${MAX_SESSIONS} practice sessions. Clear the history of a job you no longer need.`, 'PRACTICE_LIMIT');
  }
  try {
    return session(await PracticeSession.create({ user: user._id, jobSlug: job.slug, jobTitle: job.title, companyName: job.companyName, data, rev: 1 }));
  } catch (err) {
    throw isDuplicate(err) ? conflict('You already have a practice interview in progress for this job.', 'PRACTICE_ACTIVE') : err;
  }
}
export const clearPractice = (user, slug) => PracticeSession.deleteMany({ user: user._id, jobSlug: slug });
export async function getPractice(user, id) {
  const item = await PracticeSession.findOne(one(user, id));
  if (!item) throw notFound('Practice session');
  return session(item);
}
/** A finished session is a record, so it can be read or deleted but not changed. */
export async function savePractice(user, id, { finished, ...body }) {
  const done = finished ? { status: 'completed', endedAt: new Date() } : {};
  return session(await save(PracticeSession, { ...one(user, id), status: 'active' }, body, done));
}
export async function deletePractice(user, id) {
  const { deletedCount } = await PracticeSession.deleteOne(one(user, id));
  if (!deletedCount) throw notFound('Practice session');
}
