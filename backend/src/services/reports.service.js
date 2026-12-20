// Reported content: people flag listings that look wrong, and administrators decide what happens.
import { conflict, isDuplicate, notFound } from '../lib/errors.js';
import { audit, isLive, notify, paginate, transaction } from '../lib/helpers.js';
import { Company, Job, Report, TalentProfile } from '../models/index.js';

const LISTINGS = {
  job: { Model: Job, name: (d) => `${d.title} at ${d.companyName}`, link: (d) => `/job/${d.slug}`, published: (d) => !!d.approvedAt && !d.hidden && ['approved', 'closed'].includes(d.status) },
  company: { Model: Company, name: (d) => d.name, link: (d) => `/company/${d.slug}`, published: isLive },
  talent: { Model: TalentProfile, name: (d) => d.title, link: (d) => `/talent/${d.slug}`, published: (d) => isLive(d) && d.visibility !== 'hidden' },
};

const view = (r, extra = {}) => ({
  id: String(r._id), targetType: r.targetType, targetId: String(r.target), targetName: r.targetName, reason: r.reason, details: r.details,
  status: r.status, note: r.note, decidedAt: r.decidedAt ?? null, createdAt: r.createdAt, ...extra,
});

/** Only a listing anyone can see may be reported, and nobody reports their own. */
export async function createReport(user, { targetType, targetId, reason, details }) {
  const { Model, name, published } = LISTINGS[targetType];
  const listing = await Model.findById(targetId);
  if (!listing || !published(listing)) throw notFound('Listing');
  if (String(listing.owner) === String(user._id)) throw conflict('You cannot report your own listing.', 'OWN_LISTING');
  try {
    const report = await Report.create({ reporter: user._id, targetType, target: listing._id, targetName: name(listing).slice(0, 200), reason, details });
    return view(report);
  } catch (err) {
    if (isDuplicate(err)) throw conflict('You have already reported this listing. You can change your report under Account.', 'ALREADY_REPORTED');
    throw err;
  }
}

export async function listMyReports(user, query) {
  const result = await paginate(Report.find({ reporter: user._id }).sort({ createdAt: -1 }), query);
  return { ...result, items: result.items.map((r) => view(r)) };
}

/** The reporter may change or take back a report until an administrator has decided. */
export async function updateMyReport(user, id, { reason, details }) {
  const report = await Report.findOneAndUpdate({ _id: id, reporter: user._id, status: 'open' }, { $set: { reason, details } }, { returnDocument: 'after', runValidators: true });
  if (!report) throw notFound('Open report');
  return view(report);
}
export async function deleteMyReport(user, id) {
  const { deletedCount } = await Report.deleteOne({ _id: id, reporter: user._id, status: 'open' });
  if (!deletedCount) throw notFound('Open report');
}

/** For administrators: the reports with a link to each listing, and how many reports that listing has. */
export async function listReports({ status, ...query }) {
  const result = await paginate(Report.find(status ? { status } : {}).sort({ status: 1, createdAt: -1 }), query);
  const items = await Promise.all(result.items.map(async (r) => {
    const listing = await LISTINGS[r.targetType].Model.findById(r.target).select('slug status title name companyName approvedAt hidden');
    const count = await Report.countDocuments({ targetType: r.targetType, target: r.target, status: 'open' });
    return view(r, { link: listing ? LISTINGS[r.targetType].link(listing) : null, listingStatus: listing?.status ?? 'deleted', openReports: count });
  }));
  return { ...result, items };
}
export const countOpenReports = () => Report.countDocuments({ status: 'open' });

/** Resolving can take the listing down at once. Its owner is told why and can correct it and send it for review again. */
export async function decideReport(admin, id, { status, note, takeDown }) {
  return transaction(async (session) => {
    const report = await Report.findOneAndUpdate({ _id: id, status: 'open' }, { $set: { status, note, decidedBy: admin._id, decidedAt: new Date() } }, { session, returnDocument: 'after' });
    if (!report) throw conflict('This report was already decided.', 'ALREADY_DECIDED');
    let removed = false;
    if (status === 'resolved' && takeDown) {
      const { Model, name } = LISTINGS[report.targetType];
      const listing = await Model.findOneAndUpdate({ _id: report.target, status: { $in: ['approved', 'closed', 'pending'] } },
        { $set: { status: 'rejected', reviewNote: `Taken down after a report: ${note}` }, $unset: { approvedAt: 1 } }, { session, returnDocument: 'after' });
      if (listing) {
        removed = true;
        // Other open reports about the same listing are settled by the same decision.
        await Report.updateMany({ targetType: report.targetType, target: report.target, status: 'open' },
          { $set: { status: 'resolved', note, decidedBy: admin._id, decidedAt: new Date() } }, { session });
        await notify(listing.owner, `"${name(listing)}" was taken down after a report: ${note}`, '/account', session);
      }
    }
    await audit(admin, 'report.decide', report, { status, takeDown: removed }, session);
    return view(report, { takenDown: removed });
  });
}
