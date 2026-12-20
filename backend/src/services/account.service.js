// The signed-in person's own account. The person always comes from the session, never from the request.
import { config } from '../config.js';
import { hashPassword, verifyPassword } from '../lib/crypto.js';
import { ApiError, conflict } from '../lib/errors.js';
import { deleteCv, listCvs } from '../lib/files.js';
import { audit, paginate, transaction, view } from '../lib/helpers.js';
import { sendMailSafely } from '../lib/mail.js';
import { Application, Company, EmailToken, FreeUsage, Job, JobCredit, Notification, Payment, PracticeSession, Report, SavedDocument, SavedJob, Session, TalentProfile, User } from '../models/index.js';
import { emailLink, passwordChangedMail } from './auth.service.js';

export async function checkPassword(user, password) {
  const { passwordHash } = await User.findById(user._id).select('+passwordHash');
  if (!await verifyPassword(password, passwordHash)) throw new ApiError(403, 'BAD_CREDENTIALS', 'That password is not correct.');
}

export async function updateDetails(user, data) {
  Object.assign(user, data);
  await user.save();
  return view.me(user);
}

/** Other devices are signed out, and old reset links stop working. */
export async function changePassword(user, session, { currentPassword, newPassword }) {
  await checkPassword(user, currentPassword);
  await User.updateOne({ _id: user._id }, { passwordHash: await hashPassword(newPassword) });
  await Session.deleteMany({ user: user._id, _id: { $ne: session._id } });
  await EmailToken.deleteMany({ user: user._id, kind: 'reset' }); // an old reset link must not undo this
  sendMailSafely(passwordChangedMail(user));
  await audit(user, 'password.change', user);
  return 'Your password is changed. Other devices are signed out.';
}

// The address changes only when the link sent to the new one is used, so a typing mistake locks nobody out.
export async function requestEmailChange(user, { email, password }) {
  await checkPassword(user, password);
  if (email === user.email) throw conflict('That is already your email.', 'SAME_EMAIL');
  // The answer is the same if someone else uses it, so nobody can find out who has an account.
  const taken = await User.exists({ email });
  const text = taken ? `Someone tried to use this email for another GamHub Jobs account, but it already has one.\n\nSign in here: ${config.appUrl}/sign-in\n\nIf this was not you, no action is needed.`
    : `Use this link to make this the email of your GamHub Jobs account:\n${await emailLink(user, 'email', email)}\n\nOpen it on a device where you are signed in. The link works for 24 hours.\n\nIf you did not ask for this, ignore this email and do not use the link.`;
  sendMailSafely({ to: email, subject: taken ? 'You already have a GamHub Jobs account' : 'Confirm your new email for GamHub Jobs', text });
  return `We sent a link to ${email}. Your email changes when you use it.`;
}

/* For people who have the wrong kind of account, or never chose one. Not once they have used it. */
export async function switchRole(me, role) {
  if (me.role === 'admin') throw conflict('An administrator account cannot be changed here.', 'ADMIN');
  const own = { owner: me._id }; const mine = { user: me._id };
  const used = (await listCvs(me._id)).length || await Job.exists(own) || await Company.exists(own) || await TalentProfile.exists(own)
    || await Application.exists({ candidate: me._id }) || await Payment.exists(mine) || await FreeUsage.exists(mine);
  if (used) throw conflict('You have already used this account, so its type cannot change. Create another account with a different email.', 'ACCOUNT_USED');
  const user = await User.findOneAndUpdate({ _id: me._id, role: { $ne: 'admin' } }, { $set: { role }, $unset: { employerApprovedAt: 1 } }, { returnDocument: 'after' });
  await audit(user, 'account.role', user, { role });
  return view.me(user);
}

/* Deletes the person's own account. Payment records and reports stay, without a link to the person. */
export async function deleteAccount(me, password) {
  await checkPassword(me, password);
  const user = me._id;
  await transaction(async (session) => {
    const o = { session };
    if (me.role === 'admin') {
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
    await Report.updateMany({ reporter: user }, { $set: { reporter: null } }, o);
    await User.deleteOne({ _id: user }, o);
    await audit(null, 'account.delete', me, { role: me.role }, session);
  });
  // Files are not part of the transaction. Nobody can open them once the account is gone.
  for (const f of await listCvs(user)) await deleteCv(f._id).catch((err) => console.error('[delete] CV left behind:', String(f._id), err.message));
  return 'Your account and personal data have been deleted.';
}

export async function notifications(user, query) {
  const mine = { user: user._id };
  const result = await paginate(Notification.find(mine).sort({ createdAt: -1 }), query);
  const unread = await Notification.countDocuments({ ...mine, readAt: null });
  return { ...result, unread, items: result.items.map((n) => ({ id: String(n._id), message: n.message, link: n.link, read: !!n.readAt, createdAt: n.createdAt })) };
}
export const markAllRead = (user) => Notification.updateMany({ user: user._id, readAt: null }, { readAt: new Date() });
