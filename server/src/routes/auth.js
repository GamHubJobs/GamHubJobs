import { Router } from 'express';
import { setTimeout } from 'node:timers/promises';
import { config } from '../config.js';
import { hashPassword, hashToken, newToken, verifyAgainstDummy, verifyPassword } from '../lib/crypto.js';
import { ApiError, badRequest, isDuplicate } from '../lib/errors.js';
import { audit, view } from '../lib/helpers.js';
import { sendMail, sendMailSafely } from '../lib/mail.js';
import { loadTwoFactor } from '../lib/two-factor.js';
import { parse, schemas } from '../lib/validate.js';
import { endSession, requireUser, startSession } from '../middleware.js';
import { EmailToken, Session, User } from '../models/index.js';

const HOUR = 60 * 60 * 1000;

async function emailLink(user, kind) {
  const token = newToken();
  await EmailToken.deleteMany({ user: user._id, kind });
  await EmailToken.create({ user: user._id, kind, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + (kind === 'verify' ? 48 : 1) * HOUR) });
  // The token goes after "#", which browsers never send to servers or in Referer headers.
  return `${config.appUrl}/${kind === 'verify' ? 'verify-email' : 'reset-password'}#${token}`;
}
const verificationMail = async (user) => ({
  to: user.email, subject: 'Confirm your email for GamHub Jobs',
  // No name here: anyone can sign up with someone else's address and any text as the name.
  text: `Hello,\n\nConfirm your email address to finish setting up your account:\n${await emailLink(user, 'verify')}\n\nThe link works for 48 hours. If you did not sign up, ignore this email.`,
});

export const passwordChangedMail = (user) => ({ to: user.email, subject: 'Your GamHub Jobs password was changed',
  text: `The password for your GamHub Jobs account was just changed.\n\nIf this was not you, set a new one now: ${config.appUrl}/forgot-password` });

/** What an administrator must do after the password: enter a "code", or "setup" the first time. */
const twoFactorStep = async (user) => ((await loadTwoFactor(user))?.enabledAt ? 'code' : 'setup');

/** Uses a link once. Two clicks at the same moment cannot both succeed. */
async function useToken(token, kind) {
  const found = await EmailToken.findOneAndDelete({ tokenHash: hashToken(token), kind, expiresAt: { $gt: new Date() } });
  const user = found && await User.findById(found.user);
  if (!user) throw badRequest('This link has expired or was already used. Please request a new one.', 'BAD_TOKEN');
  return user;
}

export function authRoutes(limits) {
  const r = Router();

  // The reply is the same whether or not the email already has an account.
  r.post('/sign-up', limits.form, limits.mail, async (req, res) => {
    const { password, ...data } = parse(schemas.signUp, req.body);
    const passwordHash = await hashPassword(password);
    let mail;
    try {
      mail = await verificationMail(await User.create({ ...data, passwordHash }));
    } catch (err) {
      if (!isDuplicate(err)) throw err;
      mail = { to: data.email, subject: 'You already have a GamHub Jobs account',
        text: `Someone tried to sign up with this email, but it already has an account.\n\nSign in or reset your password here: ${config.appUrl}/sign-in\n\nIf this was not you, no action is needed.` };
    }
    sendMailSafely(mail);
    res.status(201).json({ message: 'Check your email for a link to confirm your account.' });
  });

  r.post('/sign-in', limits.signIn, async (req, res) => {
    const { email, password, remember } = parse(schemas.signIn, req.body);
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
    if (!ok) throw new ApiError(401, 'BAD_CREDENTIALS', 'Incorrect email or password.');
    if (user.disabledAt) throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been suspended. Please contact GamHub Jobs.');
    await startSession(req, res, user, remember);
    if (user.role === 'admin') return res.json({ user: null, twoFactor: await twoFactorStep(user) });
    res.json({ user: view.me(user) });
  });

  r.post('/sign-out', async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  });
  r.get('/me', async (req, res) => res.json({ user: req.user ? view.me(req.user) : null, ...(req.pending && { twoFactor: await twoFactorStep(req.pending) }) }));

  r.post('/verify-email', limits.form, async (req, res) => {
    const user = await useToken(parse(schemas.token, req.body).token, 'verify');
    user.emailVerifiedAt ??= new Date();
    await user.save();
    res.json({ message: 'Your email is confirmed.' });
  });
  r.post('/resend-verification', requireUser, limits.form, limits.mail, async (req, res) => {
    if (!req.user.emailVerifiedAt) await sendMail(await verificationMail(req.user));
    res.json({ message: 'We sent a new link to your email.' });
  });

  r.post('/forgot-password', limits.form, limits.mail, async (req, res) => {
    const { email } = parse(schemas.emailOnly, req.body);
    const ready = setTimeout(300); // so the time taken does not show whether the account exists
    const user = await User.findOne({ email, disabledAt: null });
    if (user) {
      // Sending is not awaited: a much slower reply would reveal that the account exists.
      sendMailSafely({ to: email, subject: 'Reset your GamHub Jobs password',
        text: `Set a new password here:\n${await emailLink(user, 'reset')}\n\nThe link works for one hour. If you did not ask for this, ignore this email.` });
    }
    await ready;
    res.json({ message: 'If that email has an account, we sent a link to reset the password.' });
  });
  r.post('/reset-password', limits.form, async (req, res) => {
    const { token, password } = parse(schemas.resetPassword, req.body);
    const user = await useToken(token, 'reset');
    user.passwordHash = await hashPassword(password);
    user.emailVerifiedAt ??= new Date(); // the link proves they own the address
    await user.save();
    await Session.deleteMany({ user: user._id }); // sign out everywhere
    await EmailToken.deleteMany({ user: user._id });
    sendMailSafely(passwordChangedMail(user));
    await audit(user, 'password.reset', user);
    res.json({ message: 'Your password is changed. Please sign in.' });
  });
  return r;
}
