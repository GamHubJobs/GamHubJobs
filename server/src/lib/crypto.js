import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
// OWASP-recommended scrypt settings that need 32 MB per login, to suit small servers.
const N = 2 ** 15, r = 8, p = 3, KEYLEN = 32;
const options = { N, r, p, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, KEYLEN, options);
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, n, rr, pp, salt, key] = String(stored).split('$');
  if (scheme !== 'scrypt') return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scryptAsync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length,
    { N: Number(n), r: Number(rr), p: Number(pp), maxmem: options.maxmem });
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
