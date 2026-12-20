// Two-step verification for administrators: codes from a phone app, and one-time recovery codes.
import { hashToken } from '../lib/crypto.js';
import { badRequest, forbidden } from '../lib/errors.js';
import { audit } from '../lib/helpers.js';
import { sendMailSafely } from '../lib/mail.js';
import { checkNewSecret, hashRecovery, loadTwoFactor, newRecoveryCodes, newSecret, seal, unseal, useCode } from '../lib/two-factor.js';
import { EmailToken, Session, User } from '../models/index.js';

const wrongCode = () => badRequest('That code is not correct or was already used. Wait for a new one and try again.', 'BAD_CODE');
const tell = (user, what) => sendMailSafely({ to: user.email, subject: `GamHub Jobs: ${what}`,
  text: `${what} on your administrator account.\n\nIf this was not you, change your password now and tell the GamHub Jobs team.` });

export async function status(user) {
  const tf = await loadTwoFactor(user);
  return { enabledAt: tf.enabledAt, recoveryLeft: tf.recovery.length };
}
export const isOn = async (person) => !!(await loadTwoFactor(person))?.enabledAt;

/** Checks a code. A recovery code works once, and its owner is told it was used. */
export async function verify(person, code) {
  const used = await useCode(person, code);
  if (!used) throw wrongCode();
  if (used === 'recovery') { await audit(person, 'two-factor.recovery-used', person); tell(person, 'A recovery code was used'); }
}
/** Marks the current session as having passed the code just now. */
export const markSession = (session) => Session.updateOne({ _id: session._id }, { twoFactorAt: new Date() });

/* The first time, a password is not enough: the setup code comes from whoever runs the server
   (npm run make-admin). Otherwise a stolen password could claim an account before its owner does. */
export async function checkSetupCode(person, setupCode) {
  const found = await EmailToken.exists({ user: person._id, kind: 'two-factor', tokenHash: hashToken(setupCode), expiresAt: { $gt: new Date() } });
  if (!found) throw badRequest('That setup code is not correct or has expired.', 'BAD_CODE');
}
export async function startSetup(person) {
  const secret = newSecret();
  await User.updateOne({ _id: person._id }, { 'twoFactor.pending': seal(secret) });
  const label = encodeURIComponent(`GamHub Jobs:${person.email}`);
  return { secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=GamHub%20Jobs` };
}

/** Turns it on with the first code from the phone. Returns the recovery codes, shown once. */
export async function enable(person, code, { signedIn, keepSession }) {
  const tf = await loadTwoFactor(person);
  if (!tf?.pending) throw badRequest('Start the setup again.', 'NO_SETUP');
  if (tf.enabledAt && !signedIn) throw forbidden();
  const step = checkNewSecret(unseal(tf.pending), code);
  if (step === null) throw wrongCode();
  const codes = newRecoveryCodes();
  // Replaced only if nothing changed since it was read, so two setups at once cannot mix.
  const done = await User.updateOne({ _id: person._id, 'twoFactor.pending': tf.pending },
    { $set: { twoFactor: { secret: tf.pending, lastStep: step, enabledAt: new Date(), recovery: codes.map(hashRecovery) } } });
  if (!done.modifiedCount) throw badRequest('Start the setup again.', 'NO_SETUP');
  await EmailToken.deleteMany({ user: person._id, kind: 'two-factor' });
  await Session.deleteMany({ user: person._id, _id: { $ne: keepSession._id } });
  await audit(person, tf.enabledAt ? 'two-factor.replace' : 'two-factor.enable', person);
  tell(person, 'Two-step verification was set up');
  return codes;
}

export async function replaceRecoveryCodes(user) {
  const codes = newRecoveryCodes();
  await User.updateOne({ _id: user._id }, { 'twoFactor.recovery': codes.map(hashRecovery) });
  await audit(user, 'two-factor.new-recovery-codes', user);
  tell(user, 'New recovery codes were made');
  return codes;
}
