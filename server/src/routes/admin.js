import { Router } from 'express';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { audit, notify, openJobFilter, paginate, transaction, view } from '../lib/helpers.js';
import { PLANS, addDays } from '../lib/plans.js';
import { objectId, parse, schemas, searchPattern } from '../lib/validate.js';
import { requireRole } from '../middleware.js';
import { Application, AuditLog, Company, Job, Payment, Session, TalentProfile, User } from '../models/index.js';
import { confirmPayment } from './payments.js';

const TYPES = {
  job: { Model: Job, view: view.myJob, name: (d) => d.title },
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
    const [users, jobs, companies, talent, applications, openJobs, newUsers, newApplications, paid, pending] = await Promise.all([
      countBy(User, 'role'), countBy(Job, 'status'), countBy(Company, 'status'), countBy(TalentProfile, 'status'), countBy(Application, 'status'),
      Job.countDocuments(openJobFilter()), User.countDocuments(month), Application.countDocuments(month),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
      Payment.countDocuments({ status: 'pending' })]);
    res.json({ users, jobs, companies, talent, applications, openJobs,
      last30Days: { users: newUsers, applications: newApplications },
      payments: { paid: paid[0]?.n ?? 0, total: paid[0]?.total ?? 0, pending } });
  });

  r.get('/listings/:type', async (req, res) => {
    const t = typeOf(req);
    const q = parse(schemas.listQuery, req.query);
    const result = await paginate(t.Model.find(q.status ? { status: q.status } : {}).sort({ createdAt: 1 }), q);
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
      } else Object.assign(d, { status: 'rejected', reviewNote: note });
      await d.save({ session });
      await notify(d.owner, decision === 'approve' ? `${t.name(d)} is now live` : `${t.name(d)} was not approved: ${note}`, '/account', session);
      await audit(req.user, `${type}.${decision}`, d, note ? { note } : undefined, session);
      return d;
    });
    res.json({ item: t.view(doc) });
  });

  r.get('/users', async (req, res) => {
    const q = parse(schemas.listQuery, req.query);
    const filter = q.q ? { $or: [{ email: searchPattern(q.q) }, { name: searchPattern(q.q) }] } : {};
    const result = await paginate(User.find(filter).sort({ createdAt: -1 }), q);
    res.json({ ...result, items: result.items.map((u) => ({ ...view.me(u), disabled: !!u.disabledAt })) });
  });
  r.post('/users/:id/status', async (req, res) => {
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
    const result = await paginate(Payment.find(q.status ? { status: q.status } : {}).sort({ createdAt: -1 }).populate('user', 'name email phone'), q);
    res.json({ ...result, items: result.items.map((p) => ({ ...view.payment(p), user: p.user && { name: p.user.name, email: p.user.email, phone: p.user.phone } })) });
  });
  r.post('/payments/:id/confirm', limits.adminPayment, async (req, res) => {
    const { reference } = parse(schemas.confirmPayment, req.body);
    res.json({ payment: view.payment(await confirmPayment(parse(objectId, req.params.id), { reference, admin: req.user })) });
  });
  r.post('/payments/:id/cancel', limits.adminPayment, async (req, res) => {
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
