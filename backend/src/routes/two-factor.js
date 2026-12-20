import { Router } from 'express';
import * as twoFactor from '../controllers/twoFactor.controller.js';
import { requireRecentCode, requireUser } from '../middleware.js';

/** /api/auth/two-factor: for administrators only. */
export function twoFactorRoutes(limits) {
  const r = Router();
  r.use(twoFactor.adminsOnly);
  r.get('/', requireUser, twoFactor.status);
  r.post('/verify', limits.code, twoFactor.verify);
  r.post('/setup', limits.code, twoFactor.setupAllowed, twoFactor.setup);
  r.post('/enable', limits.code, twoFactor.enable);
  r.post('/recovery-codes', requireUser, requireRecentCode, twoFactor.recoveryCodes);
  return r;
}
