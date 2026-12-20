// Accounts, email links and passwords. Cookies and sessions are set by the controller.
import { setTimeout } from 'node:timers/promises';
import { config } from '../config.js';
import { hashPassword, hashToken, needsRehash, newToken, verifyAgainstDummy, verifyPassword } from '../lib/crypto.js';
import { ApiError, badRequest, conflict, isDuplicate } from '../lib/errors.js';
import { audit } from '../lib/helpers.js';
import { sendMail, sendMailSafely } from '../lib/mail.js';
import { loadTwoFactor } from '../lib/two-factor.js';
import { EmailToken, Session, User } from '../models/index.js';
import { siteUrl } from '../lib/site.js';

const HOUR = 60 * 60 * 1000;

export async function emailLink(user, kind, newEmail) {
  const token = newToken();
  await EmailToken.deleteMany({ user: user._id, kind });
  await EmailToken.create({ user: user._id, kind, newEmail, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + { verify: 48, email: 24, reset: 1 }[kind] * HOUR) });
  // The token goes after "#", which browsers never send to servers or in Referer headers.
  return `${siteUrl()}/${kind === 'reset' ? 'reset-password' : 'verify-email'}#${token}`;
}
const verificationMail = async (user) => ({
  to: user.email, subject: 'Confirm your email for GamHub Jobs',
  // No name here: anyone can sign up with someone else's address and any text as the name.
  text: `Hello,\n\nConfirm your email address to finish setting up your account:\n${await emailLink(user, 'verify')}\n\nThe link works for 48 hours. If you did not sign up, ignore this email.`,
});

export const passwordChangedMail = (user) => ({ to: user.email, subject: 'Your GamHub Jobs password was changed',
  text: `The password for your GamHub Jobs account was just changed.\n\nIf this was not you, set a new one now: ${siteUrl()}/forgot-password` });

/** What an administrator must do after the password: enter a "code", or "setup" the first time. */
export const twoFactorStep = async (user) => ((await loadTwoFactor(user))?.enabledAt ? 'code' : 'setup');

/** Uses a link once. Two clicks at the same moment cannot both succeed. */
async function useToken(token, kind) {
  const found = await EmailToken.findOneAndDelete({ tokenHash: hashToken(token), kind, expiresAt: { $gt: new Date() } });
  const user = found && await User.findById(found.user);
  if (!user) throw badRequest('This link has expired or was already used. Please request a new one.', 'BAD_TOKEN');
  return { user, newEmail: found.newEmail };
}

/** The reply is the same whether or not the email already has an account. */
export async function signUp({ password, ...data }) {
  const passwordHash = await hashPassword(password);
  let mail;
  try {
    mail = await verificationMail(await User.create({ ...data, passwordHash }));
  } catch (err) {
    if (!isDuplicate(err)) throw err;
    mail = { to: data.email, subject: 'You already have a GamHub Jobs account',
      text: `Someone tried to sign up with this email, but it already has an account.\n\nSign in or reset your password here: ${siteUrl()}/sign-in\n\nIf this was not you, no action is needed.` };
  }
  sendMailSafely(mail);
  return 'Check your email for a link to confirm your account.';
}

/** The user for this email and password, or an error that does not say which one was wrong. */
export async function checkSignIn({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!ok) throw new ApiError(401, 'BAD_CREDENTIALS', 'Incorrect email or password.');
  if (user.disabledAt) throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been suspended. Please contact GamHub Jobs.');
  if (needsRehash(user.passwordHash)) await User.updateOne({ _id: user._id }, { passwordHash: await hashPassword(password) });
  return user;
}

/** Confirms an address, either the first one or a new one. `session` is the browser's current session, if any. */
export async function confirmEmail(token, signedIn, session) {
  // Only the person who asked may confirm a new address. Otherwise someone could send a stranger this link,
  // and one tap would put the stranger's address on an account they do not control.
  const change = await EmailToken.findOne({ tokenHash: hashToken(token), kind: 'email', expiresAt: { $gt: new Date() } });
  if (change && !signedIn?._id.equals(change.user)) throw new ApiError(403, 'SIGN_IN_FIRST', 'Sign in to your account with your current email first. Then open the link again.');
  const { user, newEmail } = await useToken(token, { $in: ['verify', 'email'] });
  if (!newEmail) {
    user.emailVerifiedAt ??= new Date();
    await user.save();
    return 'Your email is confirmed.';
  }
  const old = { email: user.email, confirmed: !!user.emailVerifiedAt };
  // The Google account of the old address must not open this account any more.
  Object.assign(user, { email: newEmail, emailVerifiedAt: new Date(), googleId: undefined });
  try { await user.save(); } catch (err) { if (isDuplicate(err)) throw conflict('Another account already uses this email.', 'EMAIL_USED'); throw err; }
  // Links sent to the old address stop working, and other devices have to sign in again.
  await EmailToken.deleteMany({ user: user._id, kind: { $ne: 'two-factor' } });
  await Session.deleteMany({ user: user._id, ...(session && { _id: { $ne: session._id } }) });
  if (old.confirmed) sendMailSafely({ to: old.email, subject: 'Your GamHub Jobs email was changed',
    text: `Your GamHub Jobs account now uses another email address, and this one no longer opens it.\n\nIf this was not you, write to us at once: ${config.contactEmail}` });
  await audit(user, 'email.change', user);
  return 'Your new email is confirmed. Use it to sign in from now on.';
}

export async function resendVerification(user) {
  if (!user.emailVerifiedAt) await sendMail(await verificationMail(user));
  return 'We sent a new link to your email.';
}

export async function forgotPassword(email) {
  const ready = setTimeout(300); // so the time taken does not show whether the account exists
  const user = await User.findOne({ email, disabledAt: null });
  if (user) {
    // Sending is not awaited: a much slower reply would reveal that the account exists.
    sendMailSafely({ to: email, subject: 'Reset your GamHub Jobs password',
      text: `Set a new password here:\n${await emailLink(user, 'reset')}\n\nThe link works for one hour. If you did not ask for this, ignore this email.` });
  }
  await ready;
  return 'If that email has an account, we sent a link to reset the password.';
}

export async function resetPassword({ token, password }) {
  const { user } = await useToken(token, 'reset');
  user.passwordHash = await hashPassword(password);
  user.emailVerifiedAt ??= new Date(); // the link proves they own the address
  await user.save();
  await Session.deleteMany({ user: user._id }); // sign out everywhere
  await EmailToken.deleteMany({ user: user._id });
  sendMailSafely(passwordChangedMail(user));
  await audit(user, 'password.reset', user);
  return 'Your password is changed. Please sign in.';
}
