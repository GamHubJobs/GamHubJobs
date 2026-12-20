import bcrypt from 'bcryptjs';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

/** bcrypt with cost 12. It reads only the first 72 bytes, so new passwords are limited to that (lib/validate.js). */
const COST = 12;
export const hashPassword = (password) => bcrypt.hash(password.normalize('NFKC'), COST);

/** Passwords saved before 21 December 2026 used scrypt. They still work, and change to bcrypt at the next sign-in. */
export const needsRehash = (stored) => !String(stored).startsWith('$2');

const scryptAsync = promisify(scrypt);
export async function verifyPassword(password, stored) {
  if (String(stored).startsWith('$2')) return bcrypt.compare(password.normalize('NFKC'), stored);
  const [scheme, n, rr, pp, salt, key] = String(stored).split('$');
  if (scheme !== 'scrypt') return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scryptAsync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length,
    { N: Number(n), r: Number(rr), p: Number(pp), maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(actual, expected);
}

// Checked when an email is unknown, so both cases take the same time.
let dummy;
export async function verifyAgainstDummy(password) {
  dummy ??= await hashPassword(randomBytes(16).toString('hex'));
  await verifyPassword(password, dummy);
  return false;
}

export const newToken = () => randomBytes(32).toString('base64url');
/** Only hashes are stored, so a leaked database cannot be used to sign in. */
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
