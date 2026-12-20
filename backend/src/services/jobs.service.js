// Jobs: the public list, an employer's own jobs, posting with the free listing or a paid bundle, and review.
import { badRequest, conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { audit, isLive, isOpen, openJobFilter, paginate, slugify, transaction, view } from '../lib/helpers.js';
import { startOfToday } from '../lib/plans.js';
import { searchPattern } from '../lib/validate.js';
import { Application, Company, FreeUsage, Job, JobCredit, Report, SavedJob } from '../models/index.js';

/** A listing the person owns. Someone else's gives the same answer as none. */
export async function ownListing(Model, what, user, id) {
  const doc = await Model.findOne({ _id: id, owner: user._id });
  if (!doc) throw notFound(what);
  return doc;
}

export async function useFreeListing(user, listingType, session) {
  try {
    await FreeUsage.create([{ user, listingType }], { session });
  } catch (err) {
    if (isDuplicate(err)) throw conflict(`You have already used your free ${listingType} listing.`, 'FREE_LIMIT');
    throw err;
  }
}
/** Takes one post from a paid bundle in a single step, so it can never be overspent. */
async function useCredit(user, plan, session) {
  const credit = await JobCredit.findOneAndUpdate(
    { user, plan, $expr: { $lt: ['$used', '$total'] }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
    { $inc: { used: 1 } }, { session, sort: { expiresAt: -1, createdAt: 1 }, returnDocument: 'after' });
  if (!credit) throw conflict('You have no posts left on this plan. Please buy the plan first.', 'PAYMENT_REQUIRED');
  return credit._id;
}
async function checkJob(data, user) {
  if (data.deadline < startOfToday()) {
    const message = 'Choose today or a later date';
    throw badRequest(`deadline: ${message}`, 'INVALID_INPUT', [{ field: 'deadline', message }]);
  }
  const { companyId, ...job } = data;
  if (companyId && !await Company.exists({ _id: companyId, owner: user._id })) throw forbidden('You can only post jobs for your own company.');
  return { ...job, company: companyId ?? null };
}

/* ── For everyone ── */
export async function list(q) {
  const filter = openJobFilter();
  if (q.q) filter.$and.push({ $or: ['title', 'companyName', 'description'].map((f) => ({ [f]: searchPattern(q.q) })) });
  if (q.category) filter.category = q.category;
  if (q.type) filter.type = q.type;
  if (q.location) filter.location = searchPattern(q.location);
  const result = await paginate(Job.find(filter).sort({ featured: -1, approvedAt: -1, _id: 1 }), q);
  return { ...result, items: result.items.map(view.job) };
}
export async function filters() {
  const [categories, types] = await Promise.all([Job.distinct('category', openJobFilter()), Job.distinct('type', openJobFilter())]);
  return { categories: categories.filter(Boolean).sort(), types: types.filter(Boolean).sort() };
}
/** Every open job in short form, for the career guide's counts and matches. */
export async function shortIndex() {
  const jobs = await Job.find(openJobFilter()).select('slug title companyName category type location').sort({ featured: -1, approvedAt: -1 }).limit(1000);
  return jobs.map((j) => ({ slug: j.slug, title: j.title, companyName: j.companyName, category: j.category, type: j.type, location: j.location }));
}
// Closed jobs keep their page, so shared links never break. Owners and administrators also see jobs in review.
export async function bySlug(slug, user) {
  const job = await Job.findOne({ slug }).populate('company', 'slug status hidden expiresAt');
  const mine = job && user && (user.role === 'admin' || String(job.owner) === String(user._id));
  const published = job?.approvedAt && !job.hidden && ['approved', 'closed'].includes(job.status);
  if (!job || (!published && !mine)) throw notFound('Job');
  const applied = user?.role === 'candidate' && !!await Application.exists({ job: job._id, candidate: user._id, status: { $ne: 'withdrawn' } });
  return { job: { ...view.job(job), open: isOpen(job), companySlug: job.company && isLive(job.company) ? job.company.slug : null }, applied };
}

/* ── For the employer who owns them ── */
export async function mine(user) {
  const jobs = await Job.find({ owner: user._id }).sort({ createdAt: -1 });
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) }, status: { $ne: 'withdrawn' } } },
    { $group: { _id: '$job', n: { $sum: 1 } } }]);
  const byJob = new Map(counts.map((c) => [String(c._id), c.n]));
  return jobs.map((j) => ({ ...view.myJob(j), applications: byJob.get(String(j._id)) ?? 0 }));
}

export async function create(user, input) {
  const data = await checkJob(input, user);
  const job = await transaction(async (session) => {
    let credit = null;
    if (data.plan === 'free') await useFreeListing(user._id, 'job', session);
    else credit = await useCredit(user._id, data.plan, session);
    const [created] = await Job.create([{ ...data, credit, owner: user._id, slug: slugify(data.title, data.companyName) }], { session });
    return created;
  });
  return view.myJob(job);
}

// A rejected job goes back into review. New text for a live job is reviewed while the old text stays up.
export async function update(user, id, input) {
  const doc = await ownListing(Job, 'Job', user, id);
  const data = await checkJob(input, user);
  if (data.plan !== doc.plan) throw badRequest('The plan cannot be changed after posting.');
  const job = await Job.findOneAndUpdate({ _id: doc._id, owner: user._id, status: { $in: ['pending', 'rejected'] } },
    { ...data, status: 'pending', reviewNote: '' }, { returnDocument: 'after' })
    ?? await Job.findOneAndUpdate({ _id: doc._id, owner: user._id, status: 'approved' }, { $set: { change: data, changeAt: new Date(), changeNote: '' } }, { returnDocument: 'after' });
  if (!job) throw conflict('A closed job cannot be edited.', 'NOT_EDITABLE');
  return view.myJob(job);
}
export async function cancelChange(user, id) {
  const doc = await ownListing(Job, 'Job', user, id);
  return view.myJob(await Job.findOneAndUpdate({ _id: doc._id, owner: user._id }, { $set: { change: null, changeNote: '' }, $unset: { changeAt: 1 } }, { returnDocument: 'after' }));
}
/** Only a job that was live keeps its public page. One that was rejected or never approved stays private. */
export async function close(user, id) {
  const doc = await ownListing(Job, 'Job', user, id);
  const set = (status, change) => Job.findOneAndUpdate({ _id: doc._id, owner: user._id, status }, change, { returnDocument: 'after' });
  const job = await set('approved', { $set: { status: 'closed', closedAt: new Date(), change: null } })
    ?? await set({ $in: ['pending', 'rejected'] }, { $set: { status: 'closed' }, $min: { closedAt: new Date() }, $unset: { approvedAt: 1 } }) ?? doc;
  await audit(user, 'job.close', job);
  return view.myJob(job);
}
/* Deleting removes the job and its page. Closing is gentler: the page stays and says it is closed.
   Applicants keep the job in their own history, marked as ended. A post taken from a paid bundle is not given back. */
export async function remove(user, id) {
  const doc = await ownListing(Job, 'Job', user, id);
  await transaction(async (session) => {
    await Application.updateMany({ job: doc._id, status: { $nin: ['hired', 'rejected', 'withdrawn'] } },
      { $set: { status: 'rejected' }, $push: { history: { status: 'rejected', at: new Date(), note: 'The employer deleted this job' } } }, { session });
    await SavedJob.deleteMany({ job: doc._id }, { session });
    await Report.updateMany({ targetType: 'job', target: doc._id, status: 'open' }, { $set: { status: 'resolved', note: 'The employer deleted the job', decidedAt: new Date() } }, { session });
    await Job.deleteOne({ _id: doc._id, owner: user._id }, { session });
    await audit(user, 'job.delete', doc, { title: doc.title }, session);
  });
}
