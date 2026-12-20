import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import * as reports from '../controllers/reports.controller.js';
import { requireRecentCode, requireRole } from '../middleware.js';

/** /api/admin: every address needs the admin role. Actions that are hard to undo also need a fresh code from the phone. */
export function adminRoutes(limits) {
  const r = Router();
  r.use(requireRole('admin'));

  r.get('/report', admin.overview);
  r.get('/statistics', admin.statistics);
  r.get('/reports', reports.list);
  r.post('/reports/:id', reports.decide);

  r.get('/listings/:type', admin.listings);
  r.post('/listings/:type/:id/review', admin.review);
  r.get('/job-changes', admin.jobChanges);
  r.post('/job-changes/:id', admin.decideJobChange);

  r.get('/company-names', admin.companyNames);
  r.get('/jobs/:id', admin.ourJob);
  r.post('/jobs', admin.createOurJob);
  r.put('/jobs/:id', admin.updateOurJob);
  r.post('/jobs/:id/open', admin.setOurJobOpen);

  r.get('/users', admin.users);
  r.post('/users/:id/employer-approval', requireRecentCode, admin.setEmployerApproval);
  r.post('/users/:id/status', requireRecentCode, admin.setUserStatus);
  r.get('/policies', admin.policies);

  r.get('/payments', admin.payments);
  r.post('/payments/:id/confirm', requireRecentCode, limits.adminPayment, admin.confirmPayment);
  r.post('/payments/:id/solved', limits.adminPayment, admin.paymentSolved);
  r.post('/payments/:id/check', limits.adminPayment, admin.checkPayment);
  r.post('/payments/:id/cancel', limits.adminPayment, admin.cancelPayment);

  r.get('/audit', admin.auditLog);
  return r;
}
