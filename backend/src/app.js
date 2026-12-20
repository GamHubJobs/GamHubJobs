import { join } from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { config } from './config.js';
import { notFound } from './lib/errors.js';
import { newAddress, pageMaker, sitemap } from './lib/pages.js';
import { createLimits } from './lib/rate-limits.js';
import { fromNetlify } from './lib/site.js';
import { csrf, errorHandler, requestLog, loadUser, requireUser } from './middleware.js';
import { accountRoutes } from './routes/account.js';
import { adminRoutes } from './routes/admin.js';
import { applicationRoutes, cvRoutes } from './routes/applications.js';
import { authRoutes } from './routes/auth.js';
import { documentRoutes, practiceRoutes } from './routes/documents.js';
import { googleRoutes } from './routes/google.js';
import { companyRoutes, jobRoutes, talentRoutes } from './routes/listings.js';
import { reportRoutes } from './routes/reports.js';
import { paymentRoutes } from './routes/payments.js';
import { webhook as modemPayWebhook } from './controllers/payments.controller.js';
import { savedJobRoutes } from './routes/saved-jobs.js';
import { twoFactorRoutes } from './routes/two-factor.js';

// The web app's own rules: no inline scripts, and only the one outside script that makes PDFs.
const pagePolicy = { useDefaults: false, directives: {
  defaultSrc: ["'self'"], baseUri: ["'none'"], objectSrc: ["'none'"], frameAncestors: ["'none'"], formAction: ["'self'"],
  scriptSrc: ["'self'", 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/'], connectSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
  imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
} };
/** Serves the built web app, so one address has both the pages and the API. */
function serveClient(dir, limits) {
  const page = pageMaker(dir);
  const r = express.Router();
  r.use(/^(?!\/api(\/|$))/, helmet.contentSecurityPolicy(pagePolicy));
  // People's profiles are for visitors to this site, not for search engines.
  r.use('/talent', (req, res, next) => { res.set('X-Robots-Tag', 'noindex'); next(); });
  r.use('/assets', express.static(join(dir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  r.use(express.static(dir, { index: false }));
  r.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nAllow: /\n\nSitemap: ${config.appUrl}/sitemap.xml\n`));
  r.get('/sitemap.xml', limits.general, async (req, res) => res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(await sitemap()));
  r.get(/^(?!\/api(\/|$))/, limits.general, async (req, res) => {
    const moved = newAddress(req.path, req.query);
    if (moved) return res.redirect(301, moved);
    const { status, html } = await page(req.path);
    return res.status(status).set('Cache-Control', 'no-cache').type('html').send(html);
  });
  return r;
}

/** There is no CORS setup on purpose: the web app and this API share one address, and no other
    website may read from it. */
export function createApp({ rateLimits = true, clientDir = config.clientDir } = {}) {
  const app = express();
  const limits = createLimits(rateLimits);
  app.set('trust proxy', config.trustProxy);
  app.use(fromNetlify);
  app.use(helmet({ strictTransportSecurity: config.hosted && { maxAge: 31_536_000, includeSubDomains: false }, referrerPolicy: { policy: 'strict-origin-when-cross-origin' } }));
  // A staging copy must never appear in search results.
  if (config.name === 'staging') app.use((req, res, next) => { res.set('X-Robots-Tag', 'noindex, nofollow'); next(); });
  app.get('/api/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });
  app.use(requestLog);
  if (clientDir) app.use(serveClient(clientDir, limits));
  app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  // ModemPay calls this from its own servers, so it proves itself with a signature over the exact bytes.
  app.post('/api/payments/webhook', limits.general, express.raw({ type: () => true, limit: '100kb' }), modemPayWebhook);
  app.use(limits.general, csrf, cookieParser(), loadUser);
  // A saved CV can hold a photo. Only signed-in people may send bodies this large.
  const [small, large, medium] = ['100kb', '1mb', '400kb'].map((limit) => express.json({ limit }));
  app.use('/api/documents', requireUser, large);
  app.use('/api/practice', requireUser, medium);
  app.use(small);
  app.use('/api/auth/two-factor', twoFactorRoutes(limits));
  app.use('/api/auth/google', googleRoutes(limits));
  app.use('/api/auth', authRoutes(limits));
  app.use('/api/account', accountRoutes(limits));
  app.use('/api/jobs', jobRoutes());
  app.use('/api/saved-jobs', savedJobRoutes());
  app.use('/api/companies', companyRoutes());
  app.use('/api/talent', talentRoutes(limits));
  app.use('/api/cvs', cvRoutes(limits));
  app.use('/api/applications', applicationRoutes(limits));
  app.use('/api/documents', documentRoutes());
  app.use('/api/practice', practiceRoutes());
  app.use('/api/payments', paymentRoutes(limits));
  app.use('/api/reports', reportRoutes(limits));
  app.use('/api/admin', adminRoutes(limits));
  app.use(() => { throw notFound(); });
  app.use(errorHandler);
  return app;
}
