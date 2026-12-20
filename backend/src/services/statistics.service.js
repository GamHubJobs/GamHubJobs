// Figures for the administrators' recruitment report. Counts only: no names, emails or CV contents.
import { Application, Job, Report, User } from '../models/index.js';
import { APPLICATION_STATUSES, REPORT_REASONS } from '../models/index.js';

const DAY = 86_400_000;
/** The first day of each of the last `months` months, oldest first. The Gambia is on UTC, so UTC months are local months. */
function monthStarts(months, now = new Date()) {
  return Array.from({ length: months }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1)));
}
const monthKey = (d) => d.toISOString().slice(0, 7);
const byMonth = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
const perMonth = (field) => [{ $group: { _id: { $dateToString: { format: '%Y-%m', date: `$${field}` } }, n: { $sum: 1 } } }];

export async function recruitmentStatistics({ months }) {
  const starts = monthStarts(months);
  const from = starts[0];
  const since = { createdAt: { $gte: from } };
  const notWithdrawn = { status: { $ne: 'withdrawn' } };

  const [jobsPosted, jobsApproved, applications, hires, users, outcomes, categories, employers, timing, liveJobs, reportsByReason] = await Promise.all([
    Job.aggregate([{ $match: since }, ...perMonth('createdAt')]),
    Job.aggregate([{ $match: { approvedAt: { $gte: from } } }, ...perMonth('approvedAt')]),
    Application.aggregate([{ $match: since }, ...perMonth('createdAt')]),
    // A hire counts in the month the employer marked it.
    Application.aggregate([{ $match: { status: 'hired' } }, { $unwind: '$history' }, { $match: { 'history.status': 'hired', 'history.at': { $gte: from } } }, ...perMonth('history.at')]),
    User.aggregate([{ $match: since }, { $group: { _id: { month: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, role: '$role' }, n: { $sum: 1 } } }]),
    Application.aggregate([{ $match: since }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    // Jobs and the applications they received, by job category.
    Job.aggregate([{ $match: { approvedAt: { $gte: from } } },
      { $lookup: { from: 'applications', localField: '_id', foreignField: 'job', as: 'apps', pipeline: [{ $match: notWithdrawn }, { $project: { status: 1 } }] } },
      { $group: { _id: { $cond: [{ $in: [{ $ifNull: ['$category', ''] }, ['']] }, 'Other', '$category'] }, jobs: { $sum: 1 }, applications: { $sum: { $size: '$apps' } },
        hired: { $sum: { $size: { $filter: { input: '$apps', cond: { $eq: ['$$this.status', 'hired'] } } } } } } },
      { $sort: { applications: -1, jobs: -1 } }, { $limit: 10 }]),
    Application.aggregate([{ $match: { ...since, ...notWithdrawn } }, { $group: { _id: '$companyName', applications: { $sum: 1 }, hired: { $sum: { $cond: [{ $eq: ['$status', 'hired'] }, 1, 0] } } } },
      { $sort: { applications: -1 } }, { $limit: 5 }]),
    // Days from applying to being hired.
    Application.aggregate([{ $match: { ...since, status: 'hired' } }, { $unwind: '$history' }, { $match: { 'history.status': 'hired' } },
      { $group: { _id: null, avg: { $avg: { $subtract: ['$history.at', '$createdAt'] } }, n: { $sum: 1 } } }]),
    Job.countDocuments({ approvedAt: { $gte: from } }),
    Report.aggregate([{ $match: since }, { $group: { _id: '$reason', n: { $sum: 1 } } }]),
  ]);

  const posted = byMonth(jobsPosted), approved = byMonth(jobsApproved), applied = byMonth(applications), hired = byMonth(hires);
  const joined = {};
  for (const { _id, n } of users) (joined[_id.month] ??= {})[_id.role] = n;
  const status = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, outcomes.find((o) => o._id === s)?.n ?? 0]));
  const total = Object.values(status).reduce((a, b) => a + b, 0);
  const decided = status.hired + status.rejected;
  return {
    months, from,
    trend: starts.map((d) => { const k = monthKey(d); return { month: k, jobsPosted: posted[k] ?? 0, jobsApproved: approved[k] ?? 0, applications: applied[k] ?? 0, hires: hired[k] ?? 0,
      newCandidates: joined[k]?.candidate ?? 0, newEmployers: joined[k]?.employer ?? 0 }; }),
    outcomes: status,
    totals: {
      applications: total, jobsApproved: liveJobs,
      applicationsPerJob: liveJobs ? Math.round((total - status.withdrawn) / liveJobs * 10) / 10 : 0,
      // Of the applications that reached a final answer, the share that ended in a hire.
      hireRate: decided ? Math.round(status.hired / decided * 1000) / 10 : null,
      daysToHire: timing[0] ? Math.round(timing[0].avg / DAY * 10) / 10 : null,
    },
    categories: categories.map((c) => ({ category: c._id, jobs: c.jobs, applications: c.applications, hired: c.hired })),
    employers: employers.map((e) => ({ company: e._id || 'Unknown', applications: e.applications, hired: e.hired })),
    reports: Object.fromEntries(REPORT_REASONS.map((r) => [r, reportsByReason.find((x) => x._id === r)?.n ?? 0])),
  };
}
