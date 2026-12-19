import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { config } from './config.js';
import { notFound } from './lib/errors.js';
import { createLimits, csrf, errorHandler, loadUser, requireUser } from './middleware.js';
import { accountRoutes } from './routes/account.js';
import { adminRoutes } from './routes/admin.js';
import { applicationRoutes, cvRoutes } from './routes/applications.js';
import { authRoutes } from './routes/auth.js';
import { documentRoutes, practiceRoutes } from './routes/documents.js';
import { companyRoutes, jobRoutes, talentRoutes } from './routes/listings.js';
import { paymentRoutes } from './routes/payments.js';

/** The web app must reach this under the same site (for example /api on the same domain). */
export function createApp({ rateLimits = true } = {}) {
  const app = express();
  const limits = createLimits(rateLimits);
  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.get('/api/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });
  app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use(limits.general, csrf, cookieParser(), loadUser);
  // A saved CV can hold a photo. Only signed-in people may send bodies this large.
  const [small, large, medium] = ['100kb', '1mb', '400kb'].map((limit) => express.json({ limit }));
  app.use('/api/documents', requireUser, large);
  app.use('/api/practice', requireUser, medium);
  app.use(small);
  app.use('/api/auth', authRoutes(limits));
  app.use('/api/account', accountRoutes(limits));
  app.use('/api/jobs', jobRoutes());
  app.use('/api/companies', companyRoutes());
  app.use('/api/talent', talentRoutes());
  app.use('/api/cvs', cvRoutes());
  app.use('/api/applications', applicationRoutes());
  app.use('/api/documents', documentRoutes());
  app.use('/api/practice', practiceRoutes());
  app.use('/api/payments', paymentRoutes());
  app.use('/api/admin', adminRoutes());
  app.use(() => { throw notFound(); });
  app.use(errorHandler);
  return app;
}
