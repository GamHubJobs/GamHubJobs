// Administration: review of listings, GamHub Jobs' own jobs, users, payments and the activity log.
// Only reached through routes that require the admin role (routes/admin.js).
import { config } from '../config.js';
import { scannerVersion } from '../lib/cv-check.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { audit, notify, openJobFilter, paginate, slugify, transaction, view } from '../lib/helpers.js';
import { modemPayOn } from '../lib/modempay.js';
import { mailReview } from '../lib/notices.js';
import { PLANS, addDays, startOfToday } from '../lib/plans.js';
import { policyPreview } from '../lib/policies.js';
import { searchPattern } from '../lib/validate.js';
import { Application, AuditLog, Company, Job, Payment, Session, TalentProfile, User } from '../models/index.js';
import { checkOnline } from './onlinePayments.service.js';
import { confirmPayment } from './payments.service.js';
import { countOpenReports } from './reports.service.js';

export const TYPES = {
  job: { Model: Job, view: (j) => ({ ...view.myJob(j), ours: !j.owner }), name: (d) => d.title },
  company: { Model: Company, view: view.myCompany, name: (d) => d.name },
  talent: { Model: TalentProfile, view: view.myTalent, name: (d) => `Your profile "${d.title}"` },
};
export function typeOf(type) {
  if (!Object.hasOwn(TYPES, type)) throw notFound();
  return TYPES[type];
}

/** The figures on the overview tab. Counts only. */
export async function overview() {
  const month = { createdAt: { $gte: addDays(new Date(), -30) } };
  const countBy = async (M, field) => Object.fromEntries((await M.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }])).map((x) => [x._id, x.n]));
  const [users, jobs, companies, talent, applications, openJobs, newUsers, newApplications, paid, pending, jobChanges, openReports] = await Promise.all([
    countBy(User, 'role'), countBy(Job, 'status'), countBy(Company, 'status'), countBy(TalentProfile, 'status'), countBy(Application, 'status'),
    Job.countDocuments(openJobFilter()), User.countDocuments(month), Application.countDocuments(month),
    Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
    Payment.countDocuments({ status: 'pending' }), Job.countDocuments({ status: 'approved', change: { $ne: null } }), countOpenReports()]);
  return { users, jobs, companies, talent, applications, openJobs, jobChanges, openReports,
    last30Days: { users: newUsers, applications: newApplications },
    payments: { paid: paid[0]?.n ?? 0, total: paid[0]?.total ?? 0, pending } };
}

/* ── Review ── */
export async function listings(type, q) {
  const t = typeOf(type);
  // What waits longest comes first. Otherwise the newest does.
  const result = await paginate(t.Model.find(q.status ? { status: q.status } : {}).sort({ createdAt: q.status === 'pending' ? 1 : -1, _id: 1 }), q);
  return { ...result, items: result.items.map(t.view) };
}

export async function review(admin, type, id, { decision, note = '', seen }) {
  const t = typeOf(type);
  const doc = await transaction(async (session) => {
    const d = await t.Model.findById(id).session(session);
    if (!d) throw notFound('Listing');
    if (d.status === 'closed') throw conflict('This listing was closed by its owner.', 'CLOSED');
    // Otherwise an owner could swap the text between the admin reading it and approving it.
    if (seen && new Date(seen).getTime() !== d.updatedAt.getTime()) throw conflict('The owner changed this listing while you were reading it. Reload and check it again.', 'CHANGED');
    if (decision === 'approve') {
      if (d.status === 'approved') throw conflict('This listing is already live.', 'ALREADY_REVIEWED');
      if (d.expiresAt && d.expiresAt <= new Date()) throw conflict('The plan for this listing has ended. It needs a new plan before it can go live.', 'PLAN_EXPIRED');
      Object.assign(d, { status: 'approved', reviewNote: '' });
      if (!d.approvedAt) { // approving an edit does not restart the paid period
        d.approvedAt = new Date();
        d.expiresAt = addDays(d.approvedAt, PLANS[type][d.plan].days);
      }
      if (type === 'job') d.featured = d.plan === 'premium60';
      if (type === 'job') d.closedAt = undefined;
    } else {
      if (type === 'job' && d.status === 'approved') d.closedAt = new Date(); // taken down: CV time limits start now
      Object.assign(d, { status: 'rejected', reviewNote: note });
    }
    await d.save({ session });
    await notify(d.owner, decision === 'approve' ? `${t.name(d)} is now live` : `${t.name(d)} was not approved: ${note}`, '/account', session);
    await audit(admin, `${type}.${decision}`, d, note ? { note } : undefined, session);
    return d;
  });
  mailReview(doc.owner, t.name(doc), decision === 'approve', note);
  return t.view(doc);
}

/* New text for jobs that are already live. Approving swaps the text only: not the plan, the dates it was bought for, or the address. */
export async function jobChanges(q) {
  const result = await paginate(Job.find({ status: 'approved', change: { $ne: null } }).sort({ changeAt: 1 }), q);
  return { ...result, items: result.items.map(TYPES.job.view) };
}
export async function decideJobChange(admin, id, { decision, note = '', seen }) {
  const job = await transaction(async (session) => {
    const found = await Job.findOne({ _id: id, status: 'approved', change: { $ne: null } }).session(session);
    if (!found) throw notFound('Change');
    if (seen && new Date(seen).getTime() !== found.changeAt.getTime()) throw conflict('The owner changed this again while you were reading it. Reload and check it again.', 'CHANGED');
    const { plan, ...text } = found.change;
    if (decision === 'approve') found.set(text);
    found.set({ change: null, changeAt: undefined, changeNote: decision === 'approve' ? '' : note });
    await found.save({ session });
    await notify(found.owner, decision === 'approve' ? `Your changes to ${found.title} are live` : `Your changes to ${found.title} were not approved: ${note}`, '/employer', session);
    await audit(admin, `job.change-${decision}`, found, note ? { note } : undefined, session);
    return found;
  });
  mailReview(job.owner, `The new text of "${job.title}"`, decision === 'approve', note);
  return TYPES.job.view(job);
}

/* ── GamHub Jobs' own jobs. They have no owner, go live at once and have no plan limit.
   An employer's own job is never found here: its text changes only through the employer, and then a review. ── */
const ours = (id) => ({ _id: id, owner: null });
async function checkOurJob({ seen, companyId, ...data }, before) {
  // An old job can still be corrected without giving it a new date.
  if (data.deadline && data.deadline < startOfToday() && data.deadline.getTime() !== before?.deadline?.getTime()) {
    const message = 'Choose today or a later date';
    throw badRequest(`deadline: ${message}`, 'INVALID_INPUT', [{ field: 'deadline', message }]);
  }
  if (companyId && !await Company.exists({ _id: companyId })) throw notFound('Company');
  return { seen, data: { ...data, company: companyId ?? null } };
}
export const companyNames = async () => (await Company.find({}, 'name').sort({ name: 1 }).limit(2000)).map((c) => ({ id: String(c._id), name: c.name }));
export async function ourJob(id) {
  const job = await Job.findOne(ours(id));
  if (!job) throw notFound('Job');
  return TYPES.job.view(job);
}
export async function createOurJob(admin, input) {
  const { data } = await checkOurJob(input);
  const job = await transaction(async (session) => {
    const [created] = await Job.create([{ ...data, owner: null, status: 'approved', approvedAt: new Date(), slug: slugify(data.title, data.companyName) }], { session });
    await audit(admin, 'job.add', created, undefined, session);
    return created;
  });
  return TYPES.job.view(job);
}
export async function updateOurJob(admin, id, input) {
  const before = await Job.findOne(ours(id));
  if (!before) throw notFound('Job');
  const { seen, data } = await checkOurJob(input, before);
  const job = await transaction(async (session) => {
    const saved = await Job.findOneAndUpdate({ ...ours(id), ...(seen && { updatedAt: new Date(seen) }) }, { $set: data }, { session, returnDocument: 'after' });
    if (!saved) throw conflict('Someone else changed this job while you were editing. Reload the page to see the new version.', 'CHANGED');
    await audit(admin, 'job.edit', saved, undefined, session);
    return saved;
  });
  return TYPES.job.view(job);
}
export async function setOurJobOpen(admin, id, open) {
  const job = await transaction(async (session) => {
    const saved = await Job.findOneAndUpdate({ ...ours(id), status: open ? 'closed' : 'approved' },
      open ? { $set: { status: 'approved' }, $unset: { closedAt: 1 } } : { $set: { status: 'closed', closedAt: new Date() } }, { session, returnDocument: 'after' });
    if (!saved) throw conflict(open ? 'Only a closed job can be opened again.' : 'Only a live job can be closed.', 'NOT_POSSIBLE');
    await audit(admin, open ? 'job.reopen' : 'job.close', saved, undefined, session);
    return saved;
  });
  return TYPES.job.view(job);
}

/* ── Users ── */
export async function users(q) {
  const filter = q.status === 'employers-waiting' ? { role: 'employer', employerApprovedAt: null, emailVerifiedAt: { $ne: null }, disabledAt: null } : {};
  if (q.q) Object.assign(filter, { $or: [{ email: searchPattern(q.q) }, { name: searchPattern(q.q) }] });
  const result = await paginate(User.find(filter).sort({ createdAt: -1 }), q);
  return { ...result, items: result.items.map((u) => ({ ...view.me(u), disabled: !!u.disabledAt, employerApproved: !!u.employerApprovedAt })) };
}
export async function setEmployerApproval(admin, id, approved) {
  const user = await User.findOneAndUpdate({ _id: id, role: 'employer' }, approved ? { $set: { employerApprovedAt: new Date() } } : { $unset: { employerApprovedAt: 1 } }, { returnDocument: 'after' });
  if (!user) throw notFound('Employer');
  await audit(admin, approved ? 'employer.approve' : 'employer.unapprove', user);
  return { ...view.me(user), employerApproved: !!user.employerApprovedAt };
}
/** Suspending signs the person out and hides their listings, so nobody sends a CV to a suspended employer. */
export async function setUserStatus(admin, id, disabled) {
  const user = await User.findById(id);
  if (!user) throw notFound('User');
  if (user.role === 'admin') throw badRequest('Administrators cannot be suspended here.');
  await transaction(async (session) => {
    const o = { session };
    await User.updateOne({ _id: user._id }, { disabledAt: disabled ? new Date() : null }, o);
    for (const { Model } of Object.values(TYPES)) await Model.updateMany({ owner: user._id }, { hidden: disabled }, o);
    if (disabled) await Session.deleteMany({ user: user._id }, o);
    await audit(admin, disabled ? 'user.disable' : 'user.enable', user, undefined, session);
  });
  return { ...view.me(user), disabled };
}
/** Read only. The policies are changed in the server's settings, by its owner. */
export async function policies() {
  const scanner = !config.scanner ? { state: 'not-set-up' } : await scannerVersion().then((version) => ({ state: 'working', version }), () => ({ state: 'not-answering' }));
  return { cvAccessMonths: config.cvAccessMonths, contactPolicy: config.contactPolicy, scanner, preview: await policyPreview(config.cvAccessMonths || 6) };
}

/* ── Payments ── */
export async function payments(q) {
  const filter = q.status === 'attention' ? { problem: { $nin: ['', null] } } : q.status ? { status: q.status } : {};
  const result = await paginate(Payment.find(filter).sort({ createdAt: -1 }).populate('user', 'name email phone'), q);
  return { ...result, items: result.items.map((p) => ({ ...view.payment(p), problem: p.problem, user: p.user && { name: p.user.name, email: p.user.email, phone: p.user.phone } })) };
}
export const confirm = async (admin, id, reference) => view.payment(await confirmPayment(id, { reference, admin }));
export async function markSolved(admin, id) {
  const p = await Payment.findOneAndUpdate({ _id: id, problem: { $nin: ['', null] } }, { $set: { problem: '' } });
  if (!p) throw notFound('Payment');
  await audit(admin, 'payment.solved', p, { problem: p.problem });
  return view.payment(p);
}
export async function checkWithModemPay(id) {
  if (!modemPayOn()) throw notFound();
  const { payment, waiting } = await checkOnline(id);
  if (!payment) throw notFound('Payment');
  return { payment: view.payment(payment), waiting };
}
export async function cancelPayment(admin, id) {
  // Money that just arrived must not be lost behind a cancelled order.
  if (modemPayOn()) await checkOnline(id);
  const p = await Payment.findOneAndUpdate({ _id: id, status: 'pending' }, { status: 'cancelled' }, { returnDocument: 'after' });
  if (!p) throw conflict('Only a pending payment can be cancelled.', 'ALREADY_PROCESSED');
  await audit(admin, 'payment.cancel', p);
  return view.payment(p);
}

export async function auditLog(q) {
  const result = await paginate(AuditLog.find().sort({ createdAt: -1 }).populate('actor', 'email'), q);
  return { ...result, items: result.items.map((a) => ({ id: String(a._id), action: a.action, actor: a.actor?.email ?? null, targetType: a.targetType, targetId: a.targetId, details: a.details, at: a.createdAt })) };
}
