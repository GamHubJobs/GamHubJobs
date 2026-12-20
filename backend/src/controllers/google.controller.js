// /api/auth/google: sends the browser to Google and back. A short cookie proves the same browser started it.
import { config } from '../config.js';
import { notFound } from '../lib/errors.js';
import { googleOn } from '../lib/google.js';
import { startSession } from '../middleware.js';
import * as google from '../services/google.service.js';

const COOKIE = config.hosted ? '__Host-ghj_google' : 'ghj_google';
const cookie = () => ({ httpOnly: true, sameSite: 'lax', secure: config.hosted, path: '/' });

export const isOn = (req, res, next) => next(googleOn() ? undefined : notFound());

export function start(req, res) {
  const { url, state, verifier } = google.start();
  const role = req.query.role === 'employer' ? 'employer' : 'candidate';
  res.cookie(COOKIE, [state, verifier, role].join('.'), { ...cookie(), maxAge: 10 * 60_000 });
  res.redirect(url);
}

export async function callback(req, res) {
  const [state, verifier, role] = String(req.cookies?.[COOKIE] ?? '').split('.');
  res.clearCookie(COOKIE, cookie());
  const back = (problem) => res.redirect(`/sign-in${problem ? `?problem=${problem}` : ''}`);
  if (!state || req.query.state !== state || typeof req.query.code !== 'string') return back('google');
  try {
    const user = await google.finish(req.query.code, verifier, role);
    if (user.disabledAt) return back('suspended');
    await startSession(req, res, user); // an administrator still has to enter the code from their phone
    return back();
  } catch (err) {
    console.error('[google]', err.message);
    return back('google');
  }
}
