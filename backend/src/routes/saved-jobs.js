import { Router } from 'express';
import { conflict } from '../lib/errors.js';
import { publicJob, view } from '../lib/helpers.js';
import { parse, schemas } from '../lib/validate.js';
import { requireUser } from '../middleware.js';
import { Job, SavedJob } from '../models/index.js';

const MAX = 200;

/** Jobs a person wants to come back to. Only they can see the list. */
export function savedJobRoutes() {
  const r = Router();
  r.use(requireUser);
  const list = async (user) => (await SavedJob.find({ user }).sort({ createdAt: -1 }).populate({ path: 'job', match: publicJob })).filter((s) => s.job).map((s) => view.job(s.job));
  r.get('/', async (req, res) => res.json({ items: await list(req.user._id) }));
  // Several at once, so jobs saved on the device before signing in can be added.
  r.post('/', async (req, res) => {
    const { slugs } = parse(schemas.saveJobs, req.body);
    const jobs = await Job.find({ slug: { $in: slugs }, ...publicJob }, '_id');
    if (await SavedJob.countDocuments({ user: req.user._id }) + jobs.length > MAX) throw conflict(`You can save up to ${MAX} jobs. Remove some first.`, 'TOO_MANY');
    if (jobs.length) await SavedJob.bulkWrite(jobs.map(({ _id }) => ({ updateOne: { filter: { user: req.user._id, job: _id }, update: { $setOnInsert: { user: req.user._id, job: _id } }, upsert: true } })), { ordered: false });
    res.json({ items: await list(req.user._id) });
  });
  r.delete('/:slug', async (req, res) => {
    const job = await Job.findOne({ slug: req.params.slug }, '_id');
    if (job) await SavedJob.deleteOne({ user: req.user._id, job: job._id });
    res.status(204).end();
  });
  return r;
}
