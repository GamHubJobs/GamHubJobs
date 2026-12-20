import { Router } from 'express';
import { config } from '../config.js';
import { scannerVersion } from '../lib/cv-check.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { audit, notify, openJobFilter, paginate, slugify, transaction, view } from '../lib/helpers.js';
import { mailReview } from '../lib/notices.js';
import { PLANS, addDays, startOfToday } from '../lib/plans.js';
import { policyPreview } from '../lib/policies.js';
import { objectId, parse, schemas, searchPattern } from '../lib/validate.js';
import { requireRecentCode, requireRole } from '../middleware.js';
import { Application, AuditLog, Company, Job, Payment, Session, TalentProfile, User } from '../models/index.js';
import { modemPayOn } from '../lib/modempay.js';
import { checkOnline } from '../lib/online-payments.js';
import { confirmPayment } from './payments.js';
import * as reports from '../controllers/reports.controller.js';
import { recruitmentStatistics } from '../services/statistics.service.js';
import { countOpenReports } from '../services/reports.service.js';

const TYPES = {
  job: { Model: Job, view: (j) => ({ ...view.myJob(j), ours: !j.owner }), name: (d) => d.title },
  company: { Model: Company, view: view.myCompany, name: (d) => d.name },
  talent: { Model: TalentProfile, view: view.myTalent, name: (d) => `Your profile "${d.title}"` },
};
function typeOf(req) {
  if (!Object.hasOwn(TYPES, req.params.type)) throw notFound();
  return TYPES[req.params.type];
}

export function adminRoutes(limits) {
  const r = Router();
  r.use(requireRole('admin'));

  r.get('/report', async (req, res) => {
    const month = { createdAt: { $gte: addDays(new Date(), -30) } };
    const countBy = async (M, field) => Object.fromEntries((await M.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }])).map((x) => [x._id, x.n]));
    const [users, jobs, companies, talent, applications, openJobs, newUsers, newApplications, paid, pending, jobChanges, openReports] = await Promise.all([
      countBy(User, 'role'), countBy(Job, 'status'), countBy(Company, 'status'), countBy(TalentProfile, 'status'), countBy(Application, 'status'),
      Job.countDocuments(openJobFilter()), User.countDocuments(month), Application.countDocuments(month),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
      Payment.countDocuments({ status: 'pending' }), Job.countDocuments({ status: 'approved', change: { $ne: null } }), countOpenReports()]);
    res.json({ users, jobs, companies, talent, applications, openJobs, jobChanges, openReports,
      last30Days: { users: newUsers, applications: newApplications },
      payments: { paid: paid[0]?.n ?? 0, total: paid[0]?.total ?? 0, pending } });
  });

  r.get('/statistics', async (req, res) => res.json(await recruitmentStatistics(parse(schemas.statistics, req.query))));
  r.get('/reports', reports.list);
  r.post('/reports/:id', reports.decide);

  r.get('/listings/:type', async (req, res) => {
    const t = typeOf(req);
    const q = parse(schemas.listQuery, req.query);
    // What waits longest comes first. Otherwise the newest does.
    const result = await paginate(t.Model.find(q.status ? { status: q.status } : {}).sort({ createdAt: q.status === 'pending' ? 1 : -1, _id: 1 }), q);
    res.json({ ...result, items: result.items.map(t.view) });
  });

  r.post('/listings/:type/:id/review', async (req, res) => {
    const t = typeOf(req);
    const { type } = req.params;
    const { decision, note = '', seen } = parse(schemas.review, req.body);
    const doc = await transaction(async (session) => {
      const d = await t.Model.findById(parse(objectId, req.params.id)).session(session);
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
      await audit(req.user, `${type}.${decision}`, d, note ? { note } : undefined, session);
      return d;
    });
    mailReview(doc.owner, t.name(doc), decision === 'approve', note);
    res.json({ item: t.view(doc) });
  });

  /* New text for jobs that are already live. Approving swaps the text only: not the plan, the dates it was bought for, or the address. */
  r.get('/job-changes', async (req, res) => {
    const result = await paginate(Job.find({ status: 'approved', change: { $ne: null } }).sort({ changeAt: 1 }), parse(schemas.listQuery, req.query));
    res.json({ ...result, items: result.items.map(TYPES.job.view) });
  });
  r.post('/job-changes/:id', async (req, res) => {
    const { decision, note = '', seen } = parse(schemas.review, req.body);
    const job = await transaction(async (session) => {
      const found = await Job.findOne({ _id: parse(objectId, req.params.id), status: 'approved', change: { $ne: null } }).session(session);
      if (!found) throw notFound('Change');
      if (seen && new Date(seen).getTime() !== found.changeAt.getTime()) throw conflict('The owner changed this again while you were reading it. Reload and check it again.', 'CHANGED');
      const { plan, ...text } = found.change;
      if (decision === 'approve') found.set(text);
      found.set({ change: null, changeAt: undefined, changeNote: decision === 'approve' ? '' : note });
      await found.save({ session });
      await notify(found.owner, decision === 'approve' ? `Your changes to ${found.title} are live` : `Your changes to ${found.title} were not approved: ${note}`, '/employer', session);
      await audit(req.user, `job.change-${decision}`, found, note ? { note } : undefined, session);
      return found;
    });
    mailReview(job.owner, `The new text of "${job.title}"`, decision === 'approve', note);
    res.json({ item: TYPES.job.view(job) });
  });

  /* Jobs that GamHub Jobs adds itself. They have no owner, go live at once and have no plan limit.
     An employer's own job is never found here: its text changes only through the employer, and then a review. */
  const ours = (req) => ({ _id: parse(objectId, req.params.id), owner: null });
  async function readJob(req, before) {
    const { seen, companyId, ...data } = parse(schemas.ourJob, req.body);
    // An old job can still be corrected without giving it a new date.
    if (data.deadline && data.deadline < startOfToday() && data.deadline.getTime() !== before?.deadline?.getTime()) {
      const message = 'Choose today or a later date';
      throw badRequest(`deadline: ${message}`, 'INVALID_INPUT', [{ field: 'deadline', message }]);
    }
    if (companyId && !await Company.exists({ _id: companyId })) throw notFound('Company');
    return { seen, data: { ...data, company: companyId ?? null } };
  }
  r.get('/company-names', async (req, res) => {
    res.json({ items: (await Company.find({}, 'name').sort({ name: 1 }).limit(2000)).map((c) => ({ id: String(c._id), name: c.name })) });
  });
  r.get('/jobs/:id', async (req, res) => {
    const job = await Job.findOne(ours(req));
    if (!job) throw notFound('Job');
    res.json({ job: TYPES.job.view(job) });
  });
  r.post('/jobs', async (req, res) => {
    const { data } = await readJob(req);
    const job = await transaction(async (session) => {
      const [created] = await Job.create([{ ...data, owner: null, status: 'approved', approvedAt: new Date(), slug: slugify(data.title, data.companyName) }], { session });
      await audit(req.user, 'job.add', created, undefined, session);
      return created;
    });
    res.status(201).json({ job: TYPES.job.view(job) });
  });
  r.put('/jobs/:id', async (req, res) => {
    const before = await Job.findOne(ours(req));
    if (!before) throw notFound('Job');
    const { seen, data } = await readJob(req, before);
    const job = await transaction(async (session) => {
      const saved = await Job.findOneAndUpdate({ ...ours(req), ...(seen && { updatedAt: new Date(seen) }) }, { $set: data }, { session, returnDocument: 'after' });
      if (!saved) throw conflict('Someone else changed this job while you were editing. Reload the page to see the new version.', 'CHANGED');
      await audit(req.user, 'job.edit', saved, undefined, session);
      return saved;
    });
    res.json({ job: TYPES.job.view(job) });
  });
  r.post('/jobs/:id/open', async (req, res) => {
    const { open } = parse(schemas.jobOpen, req.body);
    const job = await transaction(async (session) => {
      const saved = await Job.findOneAndUpdate({ ...ours(req), status: open ? 'closed' : 'approved' },
        open ? { $set: { status: 'approved' }, $unset: { closedAt: 1 } } : { $set: { status: 'closed', closedAt: new Date() } }, { session, returnDocument: 'after' });
      if (!saved) throw conflict(open ? 'Only a closed job can be opened again.' : 'Only a live job can be closed.', 'NOT_POSSIBLE');
      await audit(req.user, open ? 'job.reopen' : 'job.close', saved, undefined, session);
      return saved;
    });
    res.json({ job: TYPES.job.view(job) });
  });

  r.get('/users', async (req, res) => {
    const q = parse(schemas.listQuery, req.query);
    const filter = q.status === 'employers-waiting' ? { role: 'employer', employerApprovedAt: null, emailVerifiedAt: { $ne: null }, disabledAt: null } : {};
    if (q.q) Object.assign(filter, { $or: [{ email: searchPattern(q.q) }, { name: searchPattern(q.q) }] });
    const result = await paginate(User.find(filter).sort({ createdAt: -1 }), q);
    res.json({ ...result, items: result.items.map((u) => ({ ...view.me(u), disabled: !!u.disabledAt, employerApproved: !!u.employerApprovedAt })) });
  });
  r.post('/users/:id/employer-approval', requireRecentCode, async (req, res) => {
    const { approved } = parse(schemas.employerApproval, req.body);
    const user = await User.findOneAndUpdate({ _id: parse(objectId, req.params.id), role: 'employer' }, approved ? { $set: { employerApprovedAt: new Date() } } : { $unset: { employerApprovedAt: 1 } }, { returnDocument: 'after' });
    if (!user) throw notFound('Employer');
    await audit(req.user, approved ? 'employer.approve' : 'employer.unapprove', user);
    res.json({ user: { ...view.me(user), employerApproved: !!user.employerApprovedAt } });
  });

  /** Read only. The policies are changed in the server's settings, by its owner. */
  r.get('/policies', async (req, res) => {
    const scanner = !config.scanner ? { state: 'not-set-up' } : await scannerVersion().then((version) => ({ state: 'working', version }), () => ({ state: 'not-answering' }));
    res.json({ cvAccessMonths: config.cvAccessMonths, contactPolicy: config.contactPolicy, scanner, preview: await policyPreview(config.cvAccessMonths || 6) });
  });
  r.post('/users/:id/status', requireRecentCode, async (req, res) => {
    const { disabled } = parse(schemas.setUserStatus, req.body);
    const user = await User.findById(parse(objectId, req.params.id));
    if (!user) throw notFound('User');
    if (user.role === 'admin') throw badRequest('Administrators cannot be suspended here.');
    await transaction(async (session) => {
      const o = { session };
      await User.updateOne({ _id: user._id }, { disabledAt: disabled ? new Date() : null }, o);
      // Their listings leave the site with them, so nobody sends a CV to a suspended employer.
      for (const { Model } of Object.values(TYPES)) await Model.updateMany({ owner: user._id }, { hidden: disabled }, o);
      if (disabled) await Session.deleteMany({ user: user._id }, o);
      await audit(req.user, disabled ? 'user.disable' : 'user.enable', user, undefined, session);
    });
    res.json({ user: { ...view.me(user), disabled } });
  });

  r.get('/payments', async (req, res) => {
    const q = parse(schemas.listQuery, req.query);
    const result = await paginate(Payment.find(q.status === 'attention' ? { problem: { $nin: ['', null] } } : q.status ? { status: q.status } : {}).sort({ createdAt: -1 }).populate('user', 'name email phone'), q);
    res.json({ ...result, items: result.items.map((p) => ({ ...view.payment(p), problem: p.problem, user: p.user && { name: p.user.name, email: p.user.email, phone: p.user.phone } })) });
  });
  r.post('/payments/:id/confirm', requireRecentCode, limits.adminPayment, async (req, res) => {
    const { reference } = parse(schemas.confirmPayment, req.body);
    res.json({ payment: view.payment(await confirmPayment(parse(objectId, req.params.id), { reference, admin: req.user })) });
  });
  r.post('/payments/:id/solved', limits.adminPayment, async (req, res) => {
    const p = await Payment.findOneAndUpdate({ _id: parse(objectId, req.params.id), problem: { $nin: ['', null] } }, { $set: { problem: '' } });
    if (!p) throw notFound('Payment');
    await audit(req.user, 'payment.solved', p, { problem: p.problem });
    res.json({ payment: view.payment(p) });
  });
  r.post('/payments/:id/check', limits.adminPayment, async (req, res) => {
    if (!modemPayOn()) throw notFound();
    const { payment, waiting } = await checkOnline(parse(objectId, req.params.id));
    if (!payment) throw notFound('Payment');
    res.json({ payment: view.payment(payment), waiting });
  });
  r.post('/payments/:id/cancel', limits.adminPayment, async (req, res) => {
    // Money that just arrived must not be lost behind a cancelled order.
    if (modemPayOn()) await checkOnline(parse(objectId, req.params.id));
    const p = await Payment.findOneAndUpdate({ _id: parse(objectId, req.params.id), status: 'pending' }, { status: 'cancelled' }, { returnDocument: 'after' });
    if (!p) throw conflict('Only a pending payment can be cancelled.', 'ALREADY_PROCESSED');
    await audit(req.user, 'payment.cancel', p);
    res.json({ payment: view.payment(p) });
  });

  r.get('/audit', async (req, res) => {
    const result = await paginate(AuditLog.find().sort({ createdAt: -1 }).populate('actor', 'email'), parse(schemas.listQuery, req.query));
    res.json({ ...result, items: result.items.map((a) => ({ id: String(a._id), action: a.action, actor: a.actor?.email ?? null, targetType: a.targetType, targetId: a.targetId, details: a.details, at: a.createdAt })) });
  });
  return r;
}
