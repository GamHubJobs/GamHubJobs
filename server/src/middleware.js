import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { hashToken, newToken } from './lib/crypto.js';
import { ApiError, forbidden, unauthorized } from './lib/errors.js';
import { Session } from './models/index.js';

const COOKIE = 'ghj_sid';
const DAY = 24 * 60 * 60 * 1000;
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' });

export async function startSession(res, user, remember = true) {
  const token = newToken();
  // Without "remember me" the cookie ends with the browser, and the session within a day.
  const lifetime = (remember ? config.sessionDays : 1) * DAY;
  await Session.create({ user: user._id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + lifetime) });
  res.cookie(COOKIE, token, { ...cookieOptions(), ...(remember ? { maxAge: lifetime } : {}) });
}
export async function endSession(req, res) {
  if (req.session) await Session.deleteOne({ _id: req.session._id });
  res.clearCookie(COOKIE, cookieOptions());
}

/** Loads the signed-in user fresh on every request, so a role or ban change applies at once. */
export async function loadUser(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (typeof token === 'string' && token) {
    const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).populate('user');
    if (session?.user && !session.user.disabledAt) { req.session = session; req.user = session.user; }
  }
  next();
}

export const requireUser = (req, res, next) => next(req.user ? undefined : unauthorized());
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(unauthorized());
  next(roles.includes(req.user.role) ? undefined : forbidden());
};
export const requireVerified = (req, res, next) => {
  if (!req.user) return next(unauthorized());
  next(req.user.emailVerifiedAt ? undefined : forbidden('Please confirm your email address first.', 'EMAIL_NOT_VERIFIED'));
};

/** Blocks requests forged by other websites: they cannot set this header, and their
    Origin does not match. SameSite cookies are a second barrier. */
export function csrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (req.get('x-ghj-client') !== 'web' || (origin && origin !== config.appUrl)) {
    return next(forbidden('This request was blocked. Please refresh the page and try again.', 'CSRF'));
  }
  next();
}

const limiter = (windowMinutes, limit, extra = {}) => rateLimit({
  windowMs: windowMinutes * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please wait a few minutes and try again.')),
  ...extra,
});
/** Counts are kept in memory, so they are per server. Use a shared store if you run several. */
export const createLimits = (enabled) => {
  const off = (req, res, next) => next();
  if (!enabled) return { general: off, auth: off, account: off, mail: off };
  const keyGenerator = (req) => `email:${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`;
  return {
    general: limiter(5, 600),
    auth: limiter(15, 30),
    // Wrong passwords for one account, even when they come from many addresses.
    account: limiter(15, 10, { skipSuccessfulRequests: true, keyGenerator }),
    // Stops this site being used to flood someone's inbox.
    mail: limiter(60, 5, { keyGenerator }),
  };
};

export function errorHandler(err, req, res, next) { // Express needs all four arguments
  if (res.headersSent) return next(err);
  const send = (status, code, message, details) => res.status(status).json({ error: { code, message, details } });
  if (err instanceof ApiError) return send(err.status, err.code, err.message, err.details);
  if (err.code === 'LIMIT_FILE_SIZE') return send(413, 'FILE_TOO_LARGE', 'The file is too large. The limit is 5 MB.');
  if (err.name === 'MulterError') return send(400, 'BAD_UPLOAD', 'That upload could not be read.');
  if (err.status >= 400 && err.status < 500) return send(err.status, 'BAD_REQUEST', 'The request could not be read.');
  console.error(`[error] ${req.method} ${req.path}`, err);
  send(500, 'SERVER_ERROR', 'Something went wrong. Please try again.');
}
