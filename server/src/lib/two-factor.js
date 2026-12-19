import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { User } from '../models/index.js';

/* Authenticator app codes (TOTP, RFC 6238): 6 digits, 30 seconds, SHA-1. Every common app uses these. */
const STEP = 30;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(buffer) {
  let out = ''; let bits = 0; let value = 0;
  for (const byte of buffer) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
    value &= (1 << bits) - 1;
  }
  return bits ? out + ALPHABET[(value << (5 - bits)) & 31] : out;
}
export function fromBase32(text) {
  const out = []; let bits = 0; let value = 0;
  for (const c of text) {
    value = (value << 5) | ALPHABET.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
    value &= (1 << bits) - 1;
  }
  return Buffer.from(out);
}
export const stepAt = (ms = Date.now()) => Math.floor(ms / 1000 / STEP);
export function codeFor(secret, step = stepAt()) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
/** The 30-second step a code belongs to, or null. One step either side allows for a slow clock. */
function stepOf(secret, code) {
  const now = stepAt();
  return [now, now - 1, now + 1].find((s) => timingSafeEqual(Buffer.from(codeFor(secret, s)), Buffer.from(code))) ?? null;
}

/* Secrets are encrypted and recovery codes are keyed hashes, so a copied database gives neither. */
const key = config.twoFactorKey ? Buffer.from(config.twoFactorKey, 'base64') : createHash('sha256').update('development only').digest();
export function seal(text) {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString('base64')).join('.');
}
export function unseal(sealed) {
  const [iv, tag, body] = sealed.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString('utf8');
}
const plain = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashRecovery = (code) => createHmac('sha256', key).update(`recovery:${plain(code)}`).digest('base64url');

export const newSecret = () => base32(randomBytes(20));
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => base32(randomBytes(10)).match(/.{4}/g).join('-'));
export const loadTwoFactor = async (user) => (await User.findById(user._id).select('+twoFactor'))?.twoFactor ?? null;

/** Checks a first code against a secret that is being set up. */
export const checkNewSecret = (secret, code) => stepOf(secret, plain(code).padEnd(6).slice(0, 6));

/** Checks a code and uses it up, in one database step, so two requests cannot both use it.
    Returns "app", "recovery" or null. */
export async function useCode(user, text) {
  const tf = await loadTwoFactor(user);
  if (!tf?.enabledAt) return null;
  const code = plain(text);
  if (/^\d{6}$/.test(code)) {
    const step = stepOf(unseal(tf.secret), code);
    if (step === null) return null;
    const r = await User.updateOne({ _id: user._id, 'twoFactor.lastStep': { $lt: step } }, { 'twoFactor.lastStep': step });
    return r.modifiedCount ? 'app' : null;
  }
  const hash = hashRecovery(code);
  const r = await User.updateOne({ _id: user._id, 'twoFactor.recovery': hash }, { $pull: { 'twoFactor.recovery': hash } });
  return r.modifiedCount ? 'recovery' : null;
}
