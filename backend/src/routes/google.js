import { Router } from 'express';
import { config } from '../config.js';
import { hashPassword, newToken } from '../lib/crypto.js';
import { isDuplicate, notFound } from '../lib/errors.js';
import { googleFinish, googleOn, googleStart } from '../lib/google.js';
import { startSession } from '../middleware.js';
import { EmailToken, Session, User } from '../models/index.js';

const COOKIE = config.hosted ? '__Host-ghj_google' : 'ghj_google';
const cookie = () => ({ httpOnly: true, sameSite: 'lax', secure: config.hosted, path: '/' });

async function findOrCreate({ googleId, email, name }, role) {
  const known = await User.findOne({ googleId }) ?? await User.findOne({ email });
  if (!known) return User.create({ email, name, role, googleId, emailVerifiedAt: new Date(), passwordHash: await hashPassword(newToken()) });
  if (known.googleId && known.googleId !== googleId) throw new Error('This email belongs to another Google account');
  if (!known.emailVerifiedAt) {
    // Anyone could have signed up with this address. The real owner is here now, so that password must not work.
    Object.assign(known, { name, emailVerifiedAt: new Date(), passwordHash: await hashPassword(newToken()) });
    await Session.deleteMany({ user: known._id });
    await EmailToken.deleteMany({ user: known._id });
  }
  known.googleId = googleId;
  return known.save();
}

export function googleRoutes(limits) {
  const r = Router();
  r.use((req, res, next) => next(googleOn() ? undefined : notFound()));
  r.get('/', limits.form, (req, res) => {
    const { url, state, verifier } = googleStart();
    const role = req.query.role === 'employer' ? 'employer' : 'candidate';
    res.cookie(COOKIE, [state, verifier, role].join('.'), { ...cookie(), maxAge: 10 * 60_000 });
    res.redirect(url);
  });
  r.get('/callback', limits.form, async (req, res) => {
    const [state, verifier, role] = String(req.cookies?.[COOKIE] ?? '').split('.');
    res.clearCookie(COOKIE, cookie());
    const back = (problem) => res.redirect(`/sign-in${problem ? `?problem=${problem}` : ''}`);
    // The cookie shows that this same browser started the sign-in.
    if (!state || req.query.state !== state || typeof req.query.code !== 'string') return back('google');
    try {
      const person = await googleFinish(req.query.code, verifier);
      // Two tabs at once can both try to create the account. The second then finds it.
      const user = await findOrCreate(person, role).catch((err) => { if (isDuplicate(err)) return findOrCreate(person, role); throw err; });
      if (user.disabledAt) return back('suspended');
      await startSession(req, res, user); // an administrator still has to enter the code from their phone
      return back();
    } catch (err) {
      console.error('[google]', err.message);
      return back('google');
    }
  });
  return r;
}
