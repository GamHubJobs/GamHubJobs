import { Router } from 'express';
import { badRequest, conflict, forbidden, isDuplicate, notFound } from '../lib/errors.js';
import { audit, isLive, isOpen, liveFilter, openJobFilter, paginate, slugify, transaction, view } from '../lib/helpers.js';
import { startOfToday } from '../lib/plans.js';
import { contactAccess } from '../lib/policies.js';
import { objectId, parse, schemas, searchPattern } from '../lib/validate.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';
import { Application, Company, FreeUsage, Job, JobCredit, Report, SavedJob, TalentProfile } from '../models/index.js';

const employer = [requireRole('employer', 'admin'), requireVerified];
const candidate = [requireRole('candidate'), requireVerified];

/** Loads a listing the signed-in user owns. Someone else's gives the same answer as none. */
const own = (Model, what) => async (req, res, next) => {
  req.doc = await Model.findOne({ _id: parse(objectId, req.params.id), owner: req.user._id });
  if (!req.doc) throw notFound(what);
  next();
};

async function useFreeListing(user, listingType, session) {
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

/* ── Jobs ── */
export function jobRoutes() {
  const r = Router();
  r.get('/', async (req, res) => {
    const q = parse(schemas.jobQuery, req.query);
    const filter = openJobFilter();
    if (q.q) filter.$and.push({ $or: ['title', 'companyName', 'description'].map((f) => ({ [f]: searchPattern(q.q) })) });
    if (q.category) filter.category = q.category;
    if (q.type) filter.type = q.type;
    if (q.location) filter.location = searchPattern(q.location);
    const result = await paginate(Job.find(filter).sort({ featured: -1, approvedAt: -1, _id: 1 }), q);
    res.json({ ...result, items: result.items.map(view.job) });
  });
  r.get('/filters', async (req, res) => {
    const [categories, types] = await Promise.all([Job.distinct('category', openJobFilter()), Job.distinct('type', openJobFilter())]);
    res.json({ categories: categories.filter(Boolean).sort(), types: types.filter(Boolean).sort() });
  });

  /** Every open job in short form, for the career guide's counts and matches. */
  r.get('/index', async (req, res) => {
    const jobs = await Job.find(openJobFilter()).select('slug title companyName category type location').sort({ featured: -1, approvedAt: -1 }).limit(1000);
    res.json({ items: jobs.map((j) => ({ slug: j.slug, title: j.title, companyName: j.companyName, category: j.category, type: j.type, location: j.location })) });
  });

  r.get('/mine', ...employer, async (req, res) => {
    const jobs = await Job.find({ owner: req.user._id }).sort({ createdAt: -1 });
    const counts = await Application.aggregate([
      { $match: { job: { $in: jobs.map((j) => j._id) }, status: { $ne: 'withdrawn' } } },
      { $group: { _id: '$job', n: { $sum: 1 } } }]);
    const byJob = new Map(counts.map((c) => [String(c._id), c.n]));
    res.json({ items: jobs.map((j) => ({ ...view.myJob(j), applications: byJob.get(String(j._id)) ?? 0 })) });
  });

  r.post('/', ...employer, async (req, res) => {
    const data = await checkJob(parse(schemas.job, req.body), req.user);
    const job = await transaction(async (session) => {
      let credit = null;
      if (data.plan === 'free') await useFreeListing(req.user._id, 'job', session);
      else credit = await useCredit(req.user._id, data.plan, session);
      const [created] = await Job.create([{ ...data, credit, owner: req.user._id, slug: slugify(data.title, data.companyName) }], { session });
      return created;
    });
    res.status(201).json({ job: view.myJob(job) });
  });

  // A rejected job goes back into review. New text for a live job is reviewed while the old text stays up.
  r.put('/:id', ...employer, own(Job, 'Job'), async (req, res) => {
    const data = await checkJob(parse(schemas.job, req.body), req.user);
    if (data.plan !== req.doc.plan) throw badRequest('The plan cannot be changed after posting.');
    const job = await Job.findOneAndUpdate({ _id: req.doc._id, owner: req.user._id, status: { $in: ['pending', 'rejected'] } },
      { ...data, status: 'pending', reviewNote: '' }, { returnDocument: 'after' })
      // A live job keeps its text until an administrator has read the new one.
      ?? await Job.findOneAndUpdate({ _id: req.doc._id, owner: req.user._id, status: 'approved' }, { $set: { change: data, changeAt: new Date(), changeNote: '' } }, { returnDocument: 'after' });
    if (!job) throw conflict('A closed job cannot be edited.', 'NOT_EDITABLE');
    res.json({ job: view.myJob(job) });
  });
  r.delete('/:id/change', ...employer, own(Job, 'Job'), async (req, res) => {
    const job = await Job.findOneAndUpdate({ _id: req.doc._id, owner: req.user._id }, { $set: { change: null, changeNote: '' }, $unset: { changeAt: 1 } }, { returnDocument: 'after' });
    res.json({ job: view.myJob(job) });
  });
  r.post('/:id/close', ...employer, own(Job, 'Job'), async (req, res) => {
    // Only a job that was live keeps its public page. One that was rejected or never approved stays private.
    const close = (status, change) => Job.findOneAndUpdate({ _id: req.doc._id, owner: req.user._id, status }, change, { returnDocument: 'after' });
    const job = await close('approved', { $set: { status: 'closed', closedAt: new Date(), change: null } })
      ?? await close({ $in: ['pending', 'rejected'] }, { $set: { status: 'closed' }, $min: { closedAt: new Date() }, $unset: { approvedAt: 1 } }) ?? req.doc;
    await audit(req.user, 'job.close', job);
    res.json({ job: view.myJob(job) });
  });

  /* Deleting removes the job and its page. Closing is gentler: the page stays and says it is closed.
     Applicants keep the job in their own history, marked as ended. A post taken from a paid bundle is not given back. */
  r.delete('/:id', ...employer, own(Job, 'Job'), async (req, res) => {
    await transaction(async (session) => {
      await Application.updateMany({ job: req.doc._id, status: { $nin: ['hired', 'rejected', 'withdrawn'] } },
        { $set: { status: 'rejected' }, $push: { history: { status: 'rejected', at: new Date(), note: 'The employer deleted this job' } } }, { session });
      await SavedJob.deleteMany({ job: req.doc._id }, { session });
      await Report.updateMany({ targetType: 'job', target: req.doc._id, status: 'open' }, { $set: { status: 'resolved', note: 'The employer deleted the job', decidedAt: new Date() } }, { session });
      await Job.deleteOne({ _id: req.doc._id, owner: req.user._id }, { session });
      await audit(req.user, 'job.delete', req.doc, { title: req.doc.title }, session);
    });
    res.status(204).end();
  });

  // Closed jobs keep their page, so shared links never break.
  r.get('/:slug', async (req, res) => {
    const job = await Job.findOne({ slug: req.params.slug }).populate('company', 'slug status hidden expiresAt');
    const mine = job && req.user && (req.user.role === 'admin' || String(job.owner) === String(req.user._id));
    const published = job?.approvedAt && !job.hidden && ['approved', 'closed'].includes(job.status);
    if (!job || (!published && !mine)) throw notFound('Job');
    const applied = req.user?.role === 'candidate' &&
      !!await Application.exists({ job: job._id, candidate: req.user._id, status: { $ne: 'withdrawn' } });
    res.json({ job: { ...view.job(job), open: isOpen(job), companySlug: job.company && isLive(job.company) ? job.company.slug : null }, applied });
  });
  return r;
}

/* ── Companies ── */
export function companyRoutes() {
  const r = Router();
  r.get('/', async (req, res) => {
    const q = parse(schemas.listQuery, req.query);
    const filter = liveFilter();
    if (q.q) filter.$and = [{ $or: ['name', 'industry', 'location'].map((f) => ({ [f]: searchPattern(q.q) })) }];
    const result = await paginate(Company.find(filter).sort({ featured: -1, name: 1, _id: 1 }), q);
    res.json({ ...result, items: result.items.map(view.company) });
  });
  r.get('/mine', ...employer, async (req, res) => {
    res.json({ items: (await Company.find({ owner: req.user._id }).sort({ createdAt: -1 })).map(view.myCompany) });
  });
  r.post('/', ...employer, async (req, res) => {
    const data = parse(schemas.company, req.body);
    const company = await transaction(async (session) => {
      await useFreeListing(req.user._id, 'company', session);
      const [created] = await Company.create([{ ...data, owner: req.user._id, slug: slugify(data.name) }], { session });
      return created;
    });
    res.status(201).json({ company: view.myCompany(company) });
  });
  r.put('/:id', ...employer, own(Company, 'Company'), async (req, res) => {
    // Changes are reviewed again. Text and status are written together, so an approval at the same moment cannot publish them.
    const data = { ...parse(schemas.company, req.body), status: 'pending', reviewNote: '' };
    const company = await Company.findOneAndUpdate({ _id: req.doc._id, owner: req.user._id }, { $set: data }, { returnDocument: 'after' });
    if (!company) throw notFound('Company');
    res.json({ company: view.myCompany(company) });
  });
  /* Its jobs stay, under the company name they were posted with. What is left of a paid plan is not given back. */
  r.delete('/:id', ...employer, own(Company, 'Company'), async (req, res) => {
    await transaction(async (session) => {
      await Job.updateMany({ company: req.doc._id }, { $set: { company: null } }, { session });
      await Report.updateMany({ targetType: 'company', target: req.doc._id, status: 'open' }, { $set: { status: 'resolved', note: 'The employer deleted the company', decidedAt: new Date() } }, { session });
      await Company.deleteOne({ _id: req.doc._id, owner: req.user._id }, { session });
      await audit(req.user, 'company.delete', req.doc, { name: req.doc.name }, session);
    });
    res.status(204).end();
  });
  r.get('/:slug', async (req, res) => {
    const company = await Company.findOne({ slug: req.params.slug, ...liveFilter() });
    if (!company) throw notFound('Company');
    const jobs = await Job.find({ company: company._id, ...openJobFilter() }).sort({ approvedAt: -1 });
    res.json({ company: view.company(company), jobs: jobs.map(view.job) });
  });
  return r;
}

/* ── Talent profiles. lib/policies.js decides who sees contact details. ── */
export function talentRoutes(limits) {
  const r = Router();
  const visibleTo = (access) => ({ visibility: { $nin: access === 'shown' ? ['hidden'] : ['hidden', 'employers'] } });
  r.get('/', async (req, res) => {
    const q = parse(schemas.listQuery, req.query);
    const access = await contactAccess(req.user);
    const filter = { ...liveFilter(), ...visibleTo(access) };
    if (q.q) filter.$and = [{ $or: ['title', 'category', 'skills', 'location'].map((f) => ({ [f]: searchPattern(q.q) })) }];
    const result = await paginate(TalentProfile.find(filter).sort({ featured: -1, approvedAt: -1, _id: 1 }), q);
    res.json({ ...result, items: result.items.map((t) => view.talent(t)) });
  });
  r.get('/mine', requireUser, async (req, res) => {
    const profile = await TalentProfile.findOne({ owner: req.user._id });
    res.json({ profile: profile && view.myTalent(profile) });
  });
  r.put('/mine', ...candidate, async (req, res) => {
    const { consent, ...fields } = parse(schemas.talent, req.body);
    const data = { ...fields, consentAt: new Date(), name: req.user.name, status: 'pending', reviewNote: '' };
    const profile = await TalentProfile.findOneAndUpdate({ owner: req.user._id },
      { $set: data, $setOnInsert: { slug: slugify(data.title) } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
    res.json({ profile: view.myTalent(profile) });
  });
  // The candidate's own choices, so they work at once and need no review.
  r.patch('/mine/visibility', requireUser, async (req, res) => {
    const profile = await TalentProfile.findOneAndUpdate({ owner: req.user._id }, { $set: parse(schemas.visibility, req.body) }, { returnDocument: 'after' });
    if (!profile) throw notFound('Profile');
    res.json({ profile: view.myTalent(profile) });
  });
  r.delete('/mine', requireUser, async (req, res) => {
    await TalentProfile.deleteOne({ owner: req.user._id });
    res.status(204).end();
  });
  // Limited, so an employer account cannot be used to collect everyone's contact details.
  r.get('/:slug', (req, res, next) => (['employer', 'admin'].includes(req.user?.role) ? limits.contact(req, res, next) : next()), async (req, res) => {
    const access = await contactAccess(req.user);
    const profile = await TalentProfile.findOne({ slug: req.params.slug, ...liveFilter() });
    const mine = !!req.user && String(profile?.owner) === String(req.user._id);
    const wanted = { public: true, employers: access === 'shown', hidden: false }[profile?.visibility ?? 'public'];
    if (!profile || !(mine || wanted)) throw notFound('Profile');
    const contact = mine || access === 'shown';
    if (contact && !mine) await audit(req.user, 'talent.contact', profile);
    res.json({ profile: view.talent(profile, { contact }), contact: contact ? 'shown' : access });
  });
  return r;
}
