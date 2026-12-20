// Company pages. Each change is reviewed before it is public again.
import { notFound } from '../lib/errors.js';
import { audit, liveFilter, openJobFilter, paginate, slugify, transaction, view } from '../lib/helpers.js';
import { searchPattern } from '../lib/validate.js';
import { Company, Job, Report } from '../models/index.js';
import { ownListing, useFreeListing } from './jobs.service.js';

export async function list(q) {
  const filter = liveFilter();
  if (q.q) filter.$and = [{ $or: ['name', 'industry', 'location'].map((f) => ({ [f]: searchPattern(q.q) })) }];
  const result = await paginate(Company.find(filter).sort({ featured: -1, name: 1, _id: 1 }), q);
  return { ...result, items: result.items.map(view.company) };
}
export async function bySlug(slug) {
  const company = await Company.findOne({ slug, ...liveFilter() });
  if (!company) throw notFound('Company');
  const jobs = await Job.find({ company: company._id, ...openJobFilter() }).sort({ approvedAt: -1 });
  return { company: view.company(company), jobs: jobs.map(view.job) };
}
export const mine = async (user) => (await Company.find({ owner: user._id }).sort({ createdAt: -1 })).map(view.myCompany);

export async function create(user, data) {
  const company = await transaction(async (session) => {
    await useFreeListing(user._id, 'company', session);
    const [created] = await Company.create([{ ...data, owner: user._id, slug: slugify(data.name) }], { session });
    return created;
  });
  return view.myCompany(company);
}
// Text and status are written together, so an approval at the same moment cannot publish unreviewed text.
export async function update(user, id, data) {
  const doc = await ownListing(Company, 'Company', user, id);
  const company = await Company.findOneAndUpdate({ _id: doc._id, owner: user._id }, { $set: { ...data, status: 'pending', reviewNote: '' } }, { returnDocument: 'after' });
  if (!company) throw notFound('Company');
  return view.myCompany(company);
}
/** Its jobs stay, under the company name they were posted with. What is left of a paid plan is not given back. */
export async function remove(user, id) {
  const doc = await ownListing(Company, 'Company', user, id);
  await transaction(async (session) => {
    await Job.updateMany({ company: doc._id }, { $set: { company: null } }, { session });
    await Report.updateMany({ targetType: 'company', target: doc._id, status: 'open' }, { $set: { status: 'resolved', note: 'The employer deleted the company', decidedAt: new Date() } }, { session });
    await Company.deleteOne({ _id: doc._id, owner: user._id }, { session });
    await audit(user, 'company.delete', doc, { name: doc.name }, session);
  });
}
