import { Router } from 'express';
import * as reports from '../controllers/reports.controller.js';
import { requireUser, requireVerified } from '../middleware.js';

/** /api/reports: a signed-in person's own reports about listings. */
export function reportRoutes(limits) {
  const r = Router();
  r.use(requireUser);
  r.get('/', reports.listMine);
  r.post('/', requireVerified, limits.report, reports.create);
  r.put('/:id', reports.update);
  r.delete('/:id', reports.remove);
  return r;
}
