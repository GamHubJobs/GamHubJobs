import { Router } from 'express';
import { z } from 'zod';
import { careerProgress, cvDraft, letterDraft, practiceSession } from '../lib/documents.js';
import { conflict, isDuplicate, notFound } from '../lib/errors.js';
import { objectId, parse } from '../lib/validate.js';
import { requireUser } from '../middleware.js';
import { Job, PracticeSession, SavedDocument } from '../models/index.js';

const MAX_LETTERS = 30;
const MAX_SESSIONS = 100;
const rev = z.number().int().min(0);
const saved = (data) => z.strictObject({ data, rev });
const slug = z.string().min(1).max(120).regex(/^[\w.-]+$/);
const view = (d) => ({ id: String(d._id), data: d.data, rev: d.rev, updatedAt: d.updatedAt });

/* Every query below includes the signed-in user, so another person's document is
   simply "not found". `rev` goes up with each save: a save based on an older copy
   is refused, so two open tabs or devices cannot silently overwrite each other. */
const CHANGED = () => conflict('This was changed in another tab or device.', 'CHANGED_ELSEWHERE');
async function save(Model, find, body, extra = {}) {
  const doc = await Model.findOneAndUpdate({ ...find, rev: body.rev }, { $set: { data: body.data, ...extra }, $inc: { rev: 1 } }, { returnDocument: 'after' });
  if (doc) return doc;
  throw await Model.exists(find) ? CHANGED() : notFound('Document');
}

export function documentRoutes() {
  const r = Router();
  r.use(requireUser);

  /* One of each per person. */
  for (const [kind, shape] of [['cv', cvDraft], ['career', careerProgress]]) {
    const mine = (req) => ({ user: req.user._id, key: kind });
    r.get(`/${kind}`, async (req, res) => {
      const doc = await SavedDocument.findOne(mine(req));
      res.json({ item: doc && view(doc) });
    });
    r.put(`/${kind}`, async (req, res) => {
      const body = parse(saved(shape), req.body);
      if (body.rev) return res.json({ item: view(await save(SavedDocument, mine(req), body)) });
      try {
        res.json({ item: view(await SavedDocument.create({ ...mine(req), kind, data: body.data, rev: 1 })) });
      } catch (err) { throw isDuplicate(err) ? CHANGED() : err; }
    });
    r.delete(`/${kind}`, async (req, res) => { await SavedDocument.deleteOne(mine(req)); res.status(204).end(); });
  }

  const letter = (req) => ({ user: req.user._id, kind: 'letter', _id: parse(objectId, req.params.id) });
  r.get('/letters', async (req, res) => {
    const items = await SavedDocument.find({ user: req.user._id, kind: 'letter' }).sort({ updatedAt: -1 });
    res.json({ items: items.map(view) });
  });
  r.post('/letters', async (req, res) => {
    const { data } = parse(z.strictObject({ data: letterDraft }), req.body);
    if (await SavedDocument.countDocuments({ user: req.user._id, kind: 'letter' }) >= MAX_LETTERS) {
      throw conflict(`You can keep up to ${MAX_LETTERS} cover letters. Delete one first.`, 'LETTER_LIMIT');
    }
    const doc = new SavedDocument({ user: req.user._id, kind: 'letter', data, rev: 1 });
    doc.key = `letter:${doc._id}`;
    res.status(201).json({ item: view(await doc.save()) });
  });
  r.get('/letters/:id', async (req, res) => {
    const doc = await SavedDocument.findOne(letter(req));
    if (!doc) throw notFound('Cover letter');
    res.json({ item: view(doc) });
  });
  r.put('/letters/:id', async (req, res) => {
    res.json({ item: view(await save(SavedDocument, letter(req), parse(saved(letterDraft), req.body))) });
  });
  r.delete('/letters/:id', async (req, res) => {
    const { deletedCount } = await SavedDocument.deleteOne(letter(req));
    if (!deletedCount) throw notFound('Cover letter');
    res.status(204).end();
  });
  return r;
}

/* ── Interview practice ── */
const session = (s) => ({ ...view(s), jobSlug: s.jobSlug, jobTitle: s.jobTitle, companyName: s.companyName, status: s.status, startedAt: s.createdAt, endedAt: s.endedAt });

export function practiceRoutes() {
  const r = Router();
  r.use(requireUser);
  const one = (req) => ({ user: req.user._id, _id: parse(objectId, req.params.id) });

  /** Without a job: one line per job, for the dashboard. No questions or answers. */
  r.get('/', async (req, res) => {
    const items = await PracticeSession.aggregate([
      { $match: { user: req.user._id } }, { $sort: { createdAt: 1 } },
      { $group: { _id: '$jobSlug', jobTitle: { $last: '$jobTitle' }, companyName: { $last: '$companyName' },
        sessions: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } }, active: { $max: { $eq: ['$status', 'active'] } },
        best: { $max: '$data.summary.avg' }, last: { $max: '$updatedAt' } } },
      { $sort: { last: -1 } }]);
    res.json({ items: items.map(({ _id, ...i }) => ({ jobSlug: _id, ...i })) });
  });
  r.get('/job/:slug', async (req, res) => {
    const items = await PracticeSession.find({ user: req.user._id, jobSlug: parse(slug, req.params.slug) }).sort({ createdAt: 1 });
    res.json({ items: items.map(session) });
  });
  r.post('/job/:slug', async (req, res) => {
    const { data } = parse(z.strictObject({ data: practiceSession }), req.body);
    const job = await Job.findOne({ slug: parse(slug, req.params.slug), approvedAt: { $ne: null }, hidden: { $ne: true }, status: { $in: ['approved', 'closed'] } });
    if (!job) throw notFound('Job');
    if (await PracticeSession.countDocuments({ user: req.user._id }) >= MAX_SESSIONS) {
      throw conflict(`You can keep up to ${MAX_SESSIONS} practice sessions. Clear the history of a job you no longer need.`, 'PRACTICE_LIMIT');
    }
    try {
      const doc = await PracticeSession.create({ user: req.user._id, jobSlug: job.slug, jobTitle: job.title, companyName: job.companyName, data, rev: 1 });
      res.status(201).json({ item: session(doc) });
    } catch (err) {
      throw isDuplicate(err) ? conflict('You already have a practice interview in progress for this job.', 'PRACTICE_ACTIVE') : err;
    }
  });
  r.delete('/job/:slug', async (req, res) => {
    await PracticeSession.deleteMany({ user: req.user._id, jobSlug: parse(slug, req.params.slug) });
    res.status(204).end();
  });

  r.get('/:id', async (req, res) => {
    const item = await PracticeSession.findOne(one(req));
    if (!item) throw notFound('Practice session');
    res.json({ item: session(item) });
  });
  /** A finished session is a record, so it can be read or deleted but not changed. */
  r.put('/:id', async (req, res) => {
    const { finished, ...body } = parse(saved(practiceSession).extend({ finished: z.boolean().default(false) }), req.body);
    const done = finished ? { status: 'completed', endedAt: new Date() } : {};
    res.json({ item: session(await save(PracticeSession, { ...one(req), status: 'active' }, body, done)) });
  });
  r.delete('/:id', async (req, res) => {
    const { deletedCount } = await PracticeSession.deleteOne(one(req));
    if (!deletedCount) throw notFound('Practice session');
    res.status(204).end();
  });
  return r;
}
