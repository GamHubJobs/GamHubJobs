import { Router } from 'express';
import { hashPassword, verifyPassword } from '../lib/crypto.js';
import { ApiError, conflict } from '../lib/errors.js';
import { deleteCv, listCvs } from '../lib/files.js';
import { audit, paginate, transaction, view } from '../lib/helpers.js';
import { sendMailSafely } from '../lib/mail.js';
import { parse, schemas } from '../lib/validate.js';
import { endSession, requireRecentCode, requireUser } from '../middleware.js';
import { passwordChangedMail } from './auth.js';
import { Application, Company, EmailToken, FreeUsage, Job, JobCredit, Notification, Payment, PracticeSession, SavedDocument, Session, TalentProfile, User } from '../models/index.js';

async function checkPassword(user, password) {
  const { passwordHash } = await User.findById(user._id).select('+passwordHash');
  if (!await verifyPassword(password, passwordHash)) throw new ApiError(403, 'BAD_CREDENTIALS', 'That password is not correct.');
}

export function accountRoutes(limits) {
  const r = Router();
  r.use(requireUser);

  r.patch('/', async (req, res) => {
    Object.assign(req.user, parse(schemas.updateAccount, req.body));
    await req.user.save();
    res.json({ user: view.me(req.user) });
  });

  r.post('/password', requireRecentCode, limits.password, async (req, res) => {
    const { currentPassword, newPassword } = parse(schemas.changePassword, req.body);
    await checkPassword(req.user, currentPassword);
    await User.updateOne({ _id: req.user._id }, { passwordHash: await hashPassword(newPassword) });
    await Session.deleteMany({ user: req.user._id, _id: { $ne: req.session._id } });
    await EmailToken.deleteMany({ user: req.user._id, kind: 'reset' }); // an old reset link must not undo this
    sendMailSafely(passwordChangedMail(req.user));
    await audit(req.user, 'password.change', req.user);
    res.json({ message: 'Your password is changed. Other devices are signed out.' });
  });

  /* Deletes the signed-in person's own account. The id never comes from the request.
     Payment records stay for accounting, without a link to the person. */
  r.post('/delete', requireRecentCode, limits.password, async (req, res) => {
    await checkPassword(req.user, parse(schemas.deleteAccount, req.body).password);
    const user = req.user._id;
    await transaction(async (session) => {
      const o = { session };
      if (req.user.role === 'admin') {
        // Writing to every admin makes two admins leaving at once conflict, so one is refused.
        await User.updateMany({ role: 'admin' }, { updatedAt: new Date() }, o);
        const others = await User.countDocuments({ role: 'admin', disabledAt: null, _id: { $ne: user } }).session(session);
        if (!others) throw conflict('You are the only administrator. Add another before deleting this account.', 'LAST_ADMIN');
      }
      const jobs = await Job.find({ owner: user }).session(session).distinct('_id');
      await Application.deleteMany({ candidate: user }, o);
      // Other people's applications stay in their own history, marked as ended.
      await Application.updateMany({ job: { $in: jobs }, status: { $nin: ['hired', 'rejected', 'withdrawn'] } },
        { $set: { status: 'rejected' }, $push: { history: { status: 'rejected', at: new Date(), note: 'Employer account deleted' } } }, o);
      await Job.deleteMany({ owner: user }, o);
      await Company.deleteMany({ owner: user }, o);
      await TalentProfile.deleteMany({ owner: user }, o);
      for (const M of [FreeUsage, JobCredit, Notification, SavedDocument, PracticeSession, EmailToken, Session]) await M.deleteMany({ user }, o);
      await Payment.updateMany({ user, status: 'pending' }, { status: 'cancelled' }, o);
      await Payment.updateMany({ user }, { $set: { user: null } }, o);
      await User.deleteOne({ _id: user }, o);
      await audit(null, 'account.delete', req.user, { role: req.user.role }, session);
    });
    // Files are not part of the transaction. Nobody can open them once the account is gone.
    for (const f of await listCvs(user)) await deleteCv(f._id).catch((err) => console.error('[delete] CV left behind:', String(f._id), err.message));
    await endSession(req, res);
    res.json({ message: 'Your account and personal data have been deleted.' });
  });

  r.get('/notifications', async (req, res) => {
    const mine = { user: req.user._id };
    const result = await paginate(Notification.find(mine).sort({ createdAt: -1 }), parse(schemas.listQuery, req.query));
    const unread = await Notification.countDocuments({ ...mine, readAt: null });
    res.json({ ...result, unread, items: result.items.map((n) => ({ id: String(n._id), message: n.message, link: n.link, read: !!n.readAt, createdAt: n.createdAt })) });
  });
  r.post('/notifications/read', async (req, res) => {
    await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
    res.status(204).end();
  });
  return r;
}
