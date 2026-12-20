import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { hashToken, newToken } from './lib/crypto.js';
import { ApiError, forbidden, unauthorized } from './lib/errors.js';
import { Session } from './models/index.js';

// The "__Host-" prefix makes browsers refuse a copy set by another subdomain or over plain http.
const COOKIE = config.hosted ? '__Host-ghj_sid' : 'ghj_sid';
const HOUR = 60 * 60 * 1000;
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: config.hosted, path: '/' });

const SETUP_MINUTES = 15; // how long an administrator has to enter a code after the password
const RECENT_MINUTES = 15;

export async function startSession(req, res, user, remember = true, twoFactorAt = null) {
  if (req.session) await Session.deleteOne({ _id: req.session._id }); // the one this browser had before
  const id = newToken();
  // Without "remember me" the cookie ends with the browser, and the session within a day.
  // An administrator can see and change the most, so those sessions are always short.
  const hours = user.role === 'admin' ? (twoFactorAt ? config.adminSessionHours : SETUP_MINUTES / 60) : remember ? config.sessionDays * 24 : 24;
  const lifetime = hours * HOUR;
  await Session.create({ user: user._id, tokenHash: hashToken(id), expiresAt: new Date(Date.now() + lifetime), persistent: remember, twoFactorAt });
  // A JWT naming the user and this session. It lives in an httpOnly cookie, so page scripts cannot read it.
  const token = jwt.sign({ sid: id }, secret(), { algorithm: 'HS256', subject: String(user._id), issuer: ISSUER, expiresIn: Math.round(lifetime / 1000) });
  res.cookie(COOKIE, token, { ...cookieOptions(), ...(remember ? { maxAge: lifetime } : {}) });
}
export async function endSession(req, res) {
  if (req.session) await Session.deleteOne({ _id: req.session._id });
  res.clearCookie(COOKIE, cookieOptions());
}

const ISSUER = 'gamhub-jobs';
const secret = () => Buffer.from(config.jwtSecret, 'base64');
/** What a valid token says, or null. Only HS256 is accepted, so a token cannot choose a weaker check. */
function readToken(token) {
  try {
    const claims = jwt.verify(token, secret(), { algorithms: ['HS256'], issuer: ISSUER });
    return typeof claims.sid === 'string' && /^[a-f0-9]{24}$/.test(claims.sub ?? '') ? claims : null;
  } catch { return null; }
}

/** Checks the JWT, then loads its session and user fresh on every request, so signing out, a ban or a role change apply at once. */
export async function loadUser(req, res, next) {
  const claims = typeof req.cookies?.[COOKIE] === 'string' && readToken(req.cookies[COOKIE]);
  if (claims) {
    const session = await Session.findOne({ tokenHash: hashToken(claims.sid), user: claims.sub, expiresAt: { $gt: new Date() } }).populate('user');
    if (session?.user && !session.user.disabledAt) {
      req.session = session;
      // An administrator with only a password is not signed in. Every route sees a visitor.
      if (session.user.role === 'admin' && !session.twoFactorAt) req.pending = session.user;
      else req.user = session.user;
    }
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

/** For actions that are hard to undo: an administrator must have entered a code in the last few minutes. */
export const requireRecentCode = (req, res, next) => {
  const recent = req.session?.twoFactorAt > new Date(Date.now() - RECENT_MINUTES * 60_000);
  next(req.user?.role !== 'admin' || recent ? undefined : forbidden('Enter a code from your authenticator app to continue.', 'CONFIRM_CODE'));
};

/** Blocks requests forged by other websites: they cannot set this header, and their
    Origin does not match. SameSite cookies are a second barrier. Our Netlify site's
    address counts only on requests Netlify has signed (lib/site.js). */
export function csrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (req.get('x-ghj-client') !== 'web' || (origin && origin !== config.appUrl && origin !== req.site)) {
    return next(forbidden('This request was blocked. Please refresh the page and try again.', 'CSRF'));
  }
  next();
}

/** One line per request when hosted: which route, the result and the time. No addresses, names,
    search words or ids, so the log holds no personal data. */
export function requestLog(req, res, next) {
  req.id = randomUUID().slice(0, 8);
  res.set('X-Request-Id', req.id);
  if (!config.hosted) return next();
  const start = performance.now();
  res.on('finish', () => {
    const route = req.route ? `${req.baseUrl}${req.route.path instanceof RegExp ? '(page)' : req.route.path}` : '(none)';
    if (res.statusCode < 400 && /\(page\)|\(none\)/.test(route)) return; // pages and files
    console.log(JSON.stringify({ at: new Date().toISOString(), id: req.id, method: req.method, route, status: res.statusCode, ms: Math.round(performance.now() - start),
      ...(req.site && { via: 'netlify', visitorAddress: !!req.visitorFromNetlify }) })); // whether Netlify sent it, never the address
  });
  return next();
}
/** Database errors repeat the values that caused them, such as an email address. */
const forLog = (err) => (/Mongo|Validation|Cast/.test(err.name) ? `${err.name} ${err.code ?? ''}\n${String(err.stack).split('\n').filter((l) => /^\s+at /.test(l)).join('\n')}` : err.stack ?? err);

export function errorHandler(err, req, res, next) { // Express needs all four arguments
  if (res.headersSent) return next(err);
  const send = (status, code, message, details) => res.status(status).json({ error: { code, message, details } });
  if (err instanceof ApiError) return send(err.status, err.code, err.message, err.details);
  if (err.code === 'LIMIT_FILE_SIZE') return send(413, 'FILE_TOO_LARGE', 'The file is too large. The limit is 5 MB.');
  if (err.name === 'MulterError') return send(400, 'BAD_UPLOAD', 'That upload could not be read.');
  if (err.status >= 400 && err.status < 500) return send(err.status, 'BAD_REQUEST', 'The request could not be read.');
  console.error(`[error] ${req.id} ${req.method} ${req.baseUrl}${req.route?.path ?? ''}`, forLog(err));
  send(500, 'SERVER_ERROR', `Something went wrong. Please try again. If it keeps happening, tell us this code: ${req.id}`);
}
