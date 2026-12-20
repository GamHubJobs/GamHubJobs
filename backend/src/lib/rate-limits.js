import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { RateLimit } from '../models/index.js';
import { ApiError, isDuplicate } from './errors.js';

/** Counts requests in MongoDB, so every copy of the server shares one count and a restart does
    not reset it. Keys are hashed: no email or IP address is stored. Old counts remove themselves. */
export class MongoStore {
  constructor(name) { this.name = name; }
  init({ windowMs }) { this.windowMs = windowMs; }
  id(key) { return `${this.name}:${createHash('sha256').update(key).digest('base64url')}`; }
  async increment(key) {
    const open = { $gt: ['$resetAt', '$$NOW'] };
    const count = () => RateLimit.collection.findOneAndUpdate({ _id: this.id(key) }, [{ $set: {
      count: { $cond: [open, { $add: ['$count', 1] }, 1] },
      resetAt: { $cond: [open, '$resetAt', { $add: ['$$NOW', this.windowMs] }] },
    } }], { upsert: true, returnDocument: 'after' });
    // Two first requests at once can both try to create the record. The second then counts normally.
    const doc = await count().catch((err) => { if (isDuplicate(err)) return count(); throw err; });
    return { totalHits: doc.count, resetTime: doc.resetAt };
  }
  async decrement(key) { await RateLimit.collection.updateOne({ _id: this.id(key), count: { $gt: 0 } }, { $inc: { count: -1 } }); }
  async resetKey(key) { await RateLimit.collection.deleteOne({ _id: this.id(key) }); }
}

const limiter = (name, limit, minutes, key, { failuresOnly = false, shared = true } = {}) => rateLimit({
  windowMs: minutes * 60_000, limit, keyGenerator: key, skipSuccessfulRequests: failuresOnly,
  ...(shared && { store: new MongoStore(name) }), standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please wait a few minutes and try again.')),
});

const ip = (req) => ipKeyGenerator(req.ip);
const user = (req) => String((req.user ?? req.person)._id); // only used after the sign-in check
const email = (req) => String(req.user?.email ?? req.body?.email ?? '').trim().toLowerCase().slice(0, 254);

/** Many people in The Gambia share one mobile network address, so the limits per address are
    generous and the strict ones are per person. */
export function createLimits(enabled) {
  const off = (req, res, next) => next();
  const limits = {
    // Runs on every request, so it stays in this server's memory instead of costing a database write.
    general: limiter('general', 1500, 5, ip, { shared: false }),
    form: limiter('form', 30, 15, ip),
    signIn: [
      limiter('signin-ip', 50, 15, ip, { failuresOnly: true }),
      // Per address as well as per account, so a stranger's guesses do not lock the owner out.
      limiter('signin', 10, 15, (req) => `${email(req)} ${ip(req)}`, { failuresOnly: true }),
      limiter('signin-account', 100, 60, email, { failuresOnly: true }),
    ],
    password: limiter('password', 10, 15, user, { failuresOnly: true }),
    code: [limiter('code', 10, 15, user, { failuresOnly: true }), limiter('code-day', 50, 24 * 60, user, { failuresOnly: true })],
    mail: limiter('mail', 5, 60, email), // messages to one inbox
    upload: limiter('upload', 20, 60, user),
    apply: limiter('apply', 30, 60, user),
    order: limiter('order', 20, 60, user),
    adminPayment: limiter('admin-payment', 120, 60, user),
    contact: limiter('contact', 60, 60, user),
    report: limiter('report', 10, 60, user),
  };
  return enabled ? limits : Object.fromEntries(Object.keys(limits).map((k) => [k, off]));
}
