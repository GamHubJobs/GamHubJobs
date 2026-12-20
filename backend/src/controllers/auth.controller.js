// /api/auth: reads the request, calls services/auth.service.js, and sets or clears the sign-in cookie.
import { googleOn } from '../lib/google.js';
import { view } from '../lib/helpers.js';
import { parse, schemas } from '../lib/validate.js';
import { endSession, startSession } from '../middleware.js';
import * as auth from '../services/auth.service.js';

export async function signUp(req, res) {
  res.status(201).json({ message: await auth.signUp(parse(schemas.signUp, req.body)) });
}
export async function signIn(req, res) {
  const { remember, ...credentials } = parse(schemas.signIn, req.body);
  const user = await auth.checkSignIn(credentials);
  await startSession(req, res, user, remember);
  // An administrator is not signed in until they enter the code from their phone.
  if (user.role === 'admin') return res.json({ user: null, twoFactor: await auth.twoFactorStep(user) });
  return res.json({ user: view.me(user) });
}
export const options = (req, res) => res.json({ google: googleOn() });
export async function signOut(req, res) {
  await endSession(req, res);
  res.status(204).end();
}
export async function me(req, res) {
  res.json({ user: req.user ? view.me(req.user) : null, ...(req.pending && { twoFactor: await auth.twoFactorStep(req.pending) }) });
}
export async function verifyEmail(req, res) {
  res.json({ message: await auth.confirmEmail(parse(schemas.token, req.body).token, req.user, req.session) });
}
export async function resendVerification(req, res) {
  res.json({ message: await auth.resendVerification(req.user) });
}
export async function forgotPassword(req, res) {
  res.json({ message: await auth.forgotPassword(parse(schemas.emailOnly, req.body).email) });
}
export async function resetPassword(req, res) {
  res.json({ message: await auth.resetPassword(parse(schemas.resetPassword, req.body)) });
}
