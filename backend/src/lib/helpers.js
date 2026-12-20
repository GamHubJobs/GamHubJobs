import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { AuditLog, Notification } from '../models/index.js';
import { startOfToday } from './plans.js';
import { cvAccessEnded, cvAccessUntil } from './policies.js';

/** Runs all the given writes, or none of them. */
export const transaction = (fn) => mongoose.connection.transaction(fn);

export const slugify = (...parts) =>
  `${parts.join(' ').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70)}-${randomBytes(4).toString('hex')}`;

export const audit = (actor, action, target, details, session) =>
  AuditLog.create([{ actor: actor?._id ?? null, action, targetType: target?.constructor?.modelName, targetId: target?._id, details }], { session });

export const notify = async (user, message, link, session) => {
  if (user) await Notification.create([{ user, message, link }], { session });
};

/** Approved and inside its plan period. */
export const liveFilter = (now = new Date()) => ({ status: 'approved', hidden: { $ne: true }, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] });
export const isLive = (d, now = new Date()) => d.status === 'approved' && !d.hidden && (!d.expiresAt || d.expiresAt > now);
/** A job is also limited by its deadline, and stays open until the end of that day. */
export const openJobFilter = (now = new Date()) => ({
  status: 'approved', hidden: { $ne: true },
  $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }, { $or: [{ deadline: null }, { deadline: { $gte: startOfToday(now) } }] }],
});
export const isOpen = (job, now = new Date()) => job.status === 'approved' && !job.hidden &&
  (!job.expiresAt || job.expiresAt > now) && (!job.deadline || job.deadline >= startOfToday(now));

/** Has a page anyone can open. Closed jobs keep theirs. */
export const publicJob = { approvedAt: { $ne: null }, hidden: { $ne: true }, status: { $in: ['approved', 'closed'] } };

export async function paginate(query, { page, limit }) {
  const total = await query.model.countDocuments(query.getFilter());
  const items = await query.skip((page - 1) * limit).limit(limit);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** "Awa Made-up Ceesay" becomes "Awa C." */
export const shortName = (name) => { const parts = name.trim().split(/\s+/); return parts.length > 1 ? `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.` : parts[0]; };

/* Each view lists exactly what leaves the server, so a new private field stays private. */
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const LISTING = ['slug', 'plan', 'featured', 'approvedAt'];
const MANAGE = ['status', 'reviewNote', 'expiresAt', 'createdAt', 'updatedAt'];
const JOB = ['title', 'companyName', 'location', 'category', 'type', 'salary', 'experience', 'description', 'requirements', 'perks', 'logoUrl', 'applyInfo', 'applyUrl', 'deadline'];
const COMPANY = ['name', 'description', 'industry', 'location', 'website', 'email', 'phone', 'logoUrl', 'size', 'founded'];
const TALENT = ['name', 'title', 'category', 'summary', 'skills', 'experience', 'location', 'availability', 'jobType', 'salary', 'link', 'workHistory', 'education'];
const id = (d) => ({ id: String(d._id) });

export const view = {
  me: (u) => ({ ...id(u), ...pick(u, ['email', 'name', 'phone', 'role', 'createdAt', 'emailNotices']), emailVerified: !!u.emailVerifiedAt }),
  job: (j) => ({ ...id(j), ...pick(j, [...LISTING, ...JOB]), open: isOpen(j), canApplyHere: !!j.owner && isOpen(j) }),
  myJob: (j) => ({ ...view.job(j), ...pick(j, [...MANAGE, 'contactEmail', 'changeAt', 'changeNote']),
    change: j.change ? { ...pick(j.change, [...JOB, 'contactEmail']), companyId: j.change.company ? String(j.change.company) : null } : null,
    companyId: j.company ? String(j.company._id ?? j.company) : null }),
  company: (c) => ({ ...id(c), ...pick(c, [...LISTING, ...COMPANY]) }),
  myCompany: (c) => ({ ...view.company(c), ...pick(c, MANAGE) }),
  talent: (t, { contact = false } = {}) => ({ ...id(t), ...pick(t, [...LISTING, ...TALENT, ...(contact ? ['contactEmail', 'contactPhone'] : [])]),
    ...(!contact && t.showName === 'short' && { name: shortName(t.name) }) }),
  myTalent: (t) => ({ ...view.talent(t, { contact: true }), ...pick(t, [...MANAGE, 'visibility', 'showName', 'consentAt']) }),
  // Employer notes are private, so the candidate's history leaves them out.
  myApplication: (a) => ({ ...id(a), ...pick(a, ['jobTitle', 'companyName', 'status', 'coverLetter', 'createdAt']), cvId: String(a.cvId),
    jobSlug: a.job?.slug ?? null, cvUntil: a.job ? cvAccessUntil(a.job) : null, history: a.history.map((h) => ({ status: h.status, at: h.at })) }),
  receivedApplication: (a, job, scan) => ({ ...id(a), ...pick(a, ['jobTitle', 'status', 'coverLetter', 'createdAt', 'history']), cvId: cvAccessEnded(job) ? null : String(a.cvId), cvScan: scan?.state ?? null, cvScannedAt: scan?.at ?? null, cvUntil: cvAccessUntil(job),
    candidate: a.candidate ? pick(a.candidate, ['name', 'email', 'phone']) : null }),
  payment: (p) => ({ ...id(p), ...pick(p, ['listingType', 'plan', 'amount', 'currency', 'status', 'provider', 'reference', 'paidAt', 'createdAt', 'onlineAt']) }),
};
