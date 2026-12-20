// "Continue with Google": finds or creates the account for a Google sign-in.
import { hashPassword, newToken } from '../lib/crypto.js';
import { isDuplicate } from '../lib/errors.js';
import { googleFinish, googleStart } from '../lib/google.js';
import { EmailToken, Session, User } from '../models/index.js';

export { googleStart as start };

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

/** Swaps Google's code for the person, then their account here. */
export async function finish(code, verifier, role) {
  const person = await googleFinish(code, verifier);
  // Two tabs at once can both try to create the account. The second then finds it.
  return findOrCreate(person, role).catch((err) => { if (isDuplicate(err)) return findOrCreate(person, role); throw err; });
}
