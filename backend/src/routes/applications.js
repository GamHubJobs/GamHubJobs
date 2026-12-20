import { Router } from 'express';
import * as applications from '../controllers/applications.controller.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';

const candidate = [requireRole('candidate'), requireVerified];
const employer = [requireRole('employer', 'admin'), requireVerified];

/** /api/cvs: CV files. */
export function cvRoutes(limits) {
  const r = Router();
  r.get('/', requireRole('candidate'), applications.listCvs);
  r.post('/', ...candidate, limits.upload, applications.checkRoom, applications.readFile, applications.uploadCv);
  r.get('/:id', requireUser, applications.downloadCv);
  r.delete('/:id', requireRole('candidate'), applications.removeCv);
  return r;
}

/** /api/applications: candidates apply and follow; employers see and answer applications to their own jobs. */
export function applicationRoutes(limits) {
  const r = Router();
  r.post('/jobs/:id', ...candidate, limits.apply, applications.apply);
  r.get('/mine', requireRole('candidate'), applications.mine);
  r.post('/:id/withdraw', requireRole('candidate'), applications.withdraw);
  r.get('/received/:jobId', ...employer, applications.received);
  r.post('/:id/status', ...employer, applications.setStatus);
  return r;
}
