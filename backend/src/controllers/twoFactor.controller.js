// /api/auth/two-factor. `req.pending` is an administrator who gave the right password but no code yet:
// they can use these addresses and nothing else.
import { conflict, forbidden, unauthorized } from '../lib/errors.js';
import { parse, schemas } from '../lib/validate.js';
import { requireRecentCode, startSession } from '../middleware.js';
import * as twoFactor from '../services/twoFactor.service.js';

/** Only administrators, signed in or halfway through signing in. */
export function adminsOnly(req, res, next) {
  const person = req.user ?? req.pending;
  if (!person) return next(unauthorized());
  req.person = person;
  return next(person.role === 'admin' ? undefined : forbidden());
}

export async function status(req, res) {
  res.json(await twoFactor.status(req.user));
}
// Also used while signed in, to confirm a sensitive action.
export async function verify(req, res) {
  await twoFactor.verify(req.person, parse(schemas.code, req.body).code);
  if (req.user) await twoFactor.markSession(req.session);
  else await startSession(req, res, req.person, req.session.persistent, new Date());
  res.status(204).end();
}
/** Setting up again needs a fresh code; the first setup needs the setup code from the server's owner. */
export async function setupAllowed(req, res, next) {
  if (await twoFactor.isOn(req.person)) {
    return req.user ? requireRecentCode(req, res, next) : next(conflict('Two-step verification is already on. Enter a code to sign in.', 'ALREADY_ON'));
  }
  await twoFactor.checkSetupCode(req.person, parse(schemas.setupCode, req.body).setupCode);
  return next();
}
export async function setup(req, res) {
  res.json(await twoFactor.startSetup(req.person));
}
export async function enable(req, res) {
  const codes = await twoFactor.enable(req.person, parse(schemas.code, req.body).code, { signedIn: !!req.user, keepSession: req.session });
  await startSession(req, res, req.person, req.session.persistent, new Date());
  res.json({ recoveryCodes: codes });
}
export async function recoveryCodes(req, res) {
  res.json({ recoveryCodes: await twoFactor.replaceRecoveryCodes(req.user) });
}
