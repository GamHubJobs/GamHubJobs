import { Router } from 'express';
import { hashToken } from '../lib/crypto.js';
import { badRequest, conflict, forbidden, unauthorized } from '../lib/errors.js';
import { audit } from '../lib/helpers.js';
import { sendMailSafely } from '../lib/mail.js';
import { checkNewSecret, hashRecovery, loadTwoFactor, newRecoveryCodes, newSecret, seal, unseal, useCode } from '../lib/two-factor.js';
import { parse, schemas } from '../lib/validate.js';
import { requireRecentCode, requireUser, startSession } from '../middleware.js';
import { EmailToken, Session, User } from '../models/index.js';

const wrongCode = () => badRequest('That code is not correct or was already used. Wait for a new one and try again.', 'BAD_CODE');
const tell = (user, what) => sendMailSafely({ to: user.email, subject: `GamHub Jobs: ${what}`,
  text: `${what} on your administrator account.\n\nIf this was not you, change your password now and tell the GamHub Jobs team.` });

/** Two-step verification, for administrators only. `req.pending` is someone who has given the
    right password but no code yet: they can use these addresses and nothing else. */
export function twoFactorRoutes(limits) {
  const r = Router();
  r.use((req, res, next) => {
    const person = req.user ?? req.pending;
    if (!person) return next(unauthorized());
    req.person = person;
    return next(person.role === 'admin' ? undefined : forbidden());
  });

  r.get('/', requireUser, async (req, res) => {
    const tf = await loadTwoFactor(req.user);
    res.json({ enabledAt: tf.enabledAt, recoveryLeft: tf.recovery.length });
  });

  // Also used while signed in, to confirm a sensitive action.
  r.post('/verify', limits.code, async (req, res) => {
    const used = await useCode(req.person, parse(schemas.code, req.body).code);
    if (!used) throw wrongCode();
    if (used === 'recovery') { await audit(req.person, 'two-factor.recovery-used', req.person); tell(req.person, 'A recovery code was used'); }
    if (req.user) await Session.updateOne({ _id: req.session._id }, { twoFactorAt: new Date() });
    else await startSession(req, res, req.person, req.session.persistent, new Date());
    res.status(204).end();
  });

  /* The first time, a password is not enough: the setup code comes from whoever runs the server
     (npm run make-admin). Otherwise a stolen password could claim an account before its owner does. */
  const setupToken = (req, code) => ({ user: req.person._id, kind: 'two-factor', tokenHash: hashToken(code), expiresAt: { $gt: new Date() } });
  r.post('/setup', limits.code, async (req, res, next) => {
    const tf = await loadTwoFactor(req.person);
    if (tf?.enabledAt) return req.user ? requireRecentCode(req, res, next) : next(conflict('Two-step verification is already on. Enter a code to sign in.', 'ALREADY_ON'));
    const { setupCode } = parse(schemas.setupCode, req.body);
    return next(await EmailToken.exists(setupToken(req, setupCode)) ? undefined : badRequest('That setup code is not correct or has expired.', 'BAD_CODE'));
  }, async (req, res) => {
    const secret = newSecret();
    await User.updateOne({ _id: req.person._id }, { 'twoFactor.pending': seal(secret) });
    const label = encodeURIComponent(`GamHub Jobs:${req.person.email}`);
    res.json({ secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=GamHub%20Jobs` });
  });

  r.post('/enable', limits.code, async (req, res) => {
    const { code } = parse(schemas.code, req.body);
    const tf = await loadTwoFactor(req.person);
    if (!tf?.pending) throw badRequest('Start the setup again.', 'NO_SETUP');
    if (tf.enabledAt && !req.user) throw forbidden();
    const step = checkNewSecret(unseal(tf.pending), code);
    if (step === null) throw wrongCode();
    const codes = newRecoveryCodes();
    // Replaced only if nothing changed since it was read, so two setups at once cannot mix.
    const done = await User.updateOne({ _id: req.person._id, 'twoFactor.pending': tf.pending },
      { $set: { twoFactor: { secret: tf.pending, lastStep: step, enabledAt: new Date(), recovery: codes.map(hashRecovery) } } });
    if (!done.modifiedCount) throw badRequest('Start the setup again.', 'NO_SETUP');
    await EmailToken.deleteMany({ user: req.person._id, kind: 'two-factor' });
    await Session.deleteMany({ user: req.person._id, _id: { $ne: req.session._id } });
    await startSession(req, res, req.person, req.session.persistent, new Date());
    await audit(req.person, tf.enabledAt ? 'two-factor.replace' : 'two-factor.enable', req.person);
    tell(req.person, 'Two-step verification was set up');
    res.json({ recoveryCodes: codes });
  });

  r.post('/recovery-codes', requireUser, requireRecentCode, async (req, res) => {
    const codes = newRecoveryCodes();
    await User.updateOne({ _id: req.user._id }, { 'twoFactor.recovery': codes.map(hashRecovery) });
    await audit(req.user, 'two-factor.new-recovery-codes', req.user);
    tell(req.user, 'New recovery codes were made');
    res.json({ recoveryCodes: codes });
  });
  return r;
}
