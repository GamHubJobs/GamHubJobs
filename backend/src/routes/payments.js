import { Router } from 'express';
import * as payments from '../controllers/payments.controller.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';

/** /api/payments. The ModemPay webhook is added in app.js, because it needs the raw body. */
export function paymentRoutes(limits) {
  const r = Router();
  r.get('/plans', payments.plans);
  r.get('/mine', requireUser, payments.mine);
  r.post('/orders', requireRole('employer', 'candidate'), requireVerified, limits.order, payments.createOrder);
  r.post('/orders/:id/checkout', requireUser, requireVerified, limits.order, payments.checkout);
  r.post('/orders/:id/check', requireUser, limits.form, payments.check);
  return r;
}
