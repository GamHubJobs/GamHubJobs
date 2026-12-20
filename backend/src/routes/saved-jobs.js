import { Router } from 'express';
import * as savedJobs from '../controllers/savedJobs.controller.js';
import { requireUser } from '../middleware.js';

/** /api/saved-jobs: only the person can see their list. */
export function savedJobRoutes() {
  const r = Router();
  r.use(requireUser);
  r.get('/', savedJobs.list);
  r.post('/', savedJobs.add);
  r.delete('/:slug', savedJobs.remove);
  return r;
}
