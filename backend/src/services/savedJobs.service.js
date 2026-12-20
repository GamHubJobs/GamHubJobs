// Jobs a person wants to come back to. Only they can see the list.
import { conflict } from '../lib/errors.js';
import { publicJob, view } from '../lib/helpers.js';
import { Job, SavedJob } from '../models/index.js';

const MAX = 200;

export const list = async (user) => (await SavedJob.find({ user }).sort({ createdAt: -1 }).populate({ path: 'job', match: publicJob }))
  .filter((s) => s.job).map((s) => view.job(s.job));

// Several at once, so jobs saved on the device before signing in can be added.
export async function add(user, slugs) {
  const jobs = await Job.find({ slug: { $in: slugs }, ...publicJob }, '_id');
  if (await SavedJob.countDocuments({ user }) + jobs.length > MAX) throw conflict(`You can save up to ${MAX} jobs. Remove some first.`, 'TOO_MANY');
  if (jobs.length) {
    await SavedJob.bulkWrite(jobs.map(({ _id }) => ({ updateOne: { filter: { user, job: _id }, update: { $setOnInsert: { user, job: _id } }, upsert: true } })), { ordered: false });
  }
  return list(user);
}

export async function remove(user, slug) {
  const job = await Job.findOne({ slug }, '_id');
  if (job) await SavedJob.deleteOne({ user, job: job._id });
}
