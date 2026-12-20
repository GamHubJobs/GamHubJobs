import { Router } from 'express';
import { config } from '../config.js';
import { hashPassword, verifyPassword } from '../lib/crypto.js';
import { ApiError, conflict } from '../lib/errors.js';
import { deleteCv, listCvs } from '../lib/files.js';
import { audit, paginate, transaction, view } from '../lib/helpers.js';
import { sendMailSafely } from '../lib/mail.js';
import { parse, schemas } from '../lib/validate.js';
import { endSession, requireRecentCode, requireUser } from '../middleware.js';
import { emailLink, passwordChangedMail } from './auth.js';
import { Application, Company, EmailToken, FreeUsage, Job, JobCredit, Notification, Payment, PracticeSession, Report, SavedDocument, SavedJob, Session, TalentProfile, User } from '../models/index.js';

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

  // The address changes only when the link sent to the new one is used, so a typing mistake locks nobody out.
  r.post('/email', requireRecentCode, limits.password, limits.mail, async (req, res) => {
    const { email, password } = parse(schemas.changeEmail, req.body);
    await checkPassword(req.user, password);
    if (email === req.user.email) throw conflict('That is already your email.', 'SAME_EMAIL');
    // The answer is the same if someone else uses it, so nobody can find out who has an account.
    const taken = await User.exists({ email });
    const text = taken ? `Someone tried to use this email for another GamHub Jobs account, but it already has one.\n\nSign in here: ${config.appUrl}/sign-in\n\nIf this was not you, no action is needed.`
      : `Use this link to make this the email of your GamHub Jobs account:\n${await emailLink(req.user, 'email', email)}\n\nOpen it on a device where you are signed in. The link works for 24 hours.\n\nIf you did not ask for this, ignore this email and do not use the link.`;
    sendMailSafely({ to: email, subject: taken ? 'You already have a GamHub Jobs account' : 'Confirm your new email for GamHub Jobs', text });
    res.json({ message: `We sent a link to ${email}. Your email changes when you use it.` });
  });
  /* For people who have the wrong kind of account, or never chose one. Not once they have used it. */
  r.post('/role', async (req, res) => {
    const { role } = parse(schemas.switchRole, req.body);
    if (req.user.role === 'admin') throw conflict('An administrator account cannot be changed here.', 'ADMIN');
    const own = { owner: req.user._id }; const me = { user: req.user._id };
    const used = (await listCvs(req.user._id)).length || await Job.exists(own) || await Company.exists(own) || await TalentProfile.exists(own)
      || await Application.exists({ candidate: req.user._id }) || await Payment.exists(me) || await FreeUsage.exists(me);
    if (used) throw conflict('You have already used this account, so its type cannot change. Create another account with a different email.', 'ACCOUNT_USED');
    const user = await User.findOneAndUpdate({ _id: req.user._id, role: { $ne: 'admin' } }, { $set: { role }, $unset: { employerApprovedAt: 1 } }, { returnDocument: 'after' });
    await audit(user, 'account.role', user, { role });
    res.json({ user: view.me(user) });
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
      await SavedJob.deleteMany({ job: { $in: jobs } }, o);
      await Job.deleteMany({ owner: user }, o);
      await Company.deleteMany({ owner: user }, o);
      await TalentProfile.deleteMany({ owner: user }, o);
      for (const M of [SavedJob, FreeUsage, JobCredit, Notification, SavedDocument, PracticeSession, EmailToken, Session]) await M.deleteMany({ user }, o);
      await Payment.updateMany({ user, status: 'pending' }, { status: 'cancelled' }, o);
      await Payment.updateMany({ user }, { $set: { user: null } }, o);
      await Report.updateMany({ reporter: user }, { $set: { reporter: null } }, o); // the report stays, without the person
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
