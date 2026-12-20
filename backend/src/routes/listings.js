import { Router } from 'express';
import * as listings from '../controllers/listings.controller.js';
import { requireRole, requireUser, requireVerified } from '../middleware.js';

const employer = [requireRole('employer', 'admin'), requireVerified];
const candidate = [requireRole('candidate'), requireVerified];

/** /api/jobs */
export function jobRoutes() {
  const r = Router();
  r.get('/', listings.jobList);
  r.get('/filters', listings.jobFilters);
  r.get('/index', listings.jobIndex);
  r.get('/mine', ...employer, listings.myJobs);
  r.post('/', ...employer, listings.createJob);
  r.put('/:id', ...employer, listings.updateJob);
  r.delete('/:id/change', ...employer, listings.cancelJobChange);
  r.post('/:id/close', ...employer, listings.closeJob);
  r.delete('/:id', ...employer, listings.deleteJob);
  r.get('/:slug', listings.jobBySlug);
  return r;
}

/** /api/companies */
export function companyRoutes() {
  const r = Router();
  r.get('/', listings.companyList);
  r.get('/mine', ...employer, listings.myCompanies);
  r.post('/', ...employer, listings.createCompany);
  r.put('/:id', ...employer, listings.updateCompany);
  r.delete('/:id', ...employer, listings.deleteCompany);
  r.get('/:slug', listings.companyBySlug);
  return r;
}

/** /api/talent. Seeing contact details is limited, so an employer account cannot collect everyone's. */
export function talentRoutes(limits) {
  const r = Router();
  const contactLimit = (req, res, next) => (['employer', 'admin'].includes(req.user?.role) ? limits.contact(req, res, next) : next());
  r.get('/', listings.talentList);
  r.get('/mine', requireUser, listings.myTalent);
  r.put('/mine', ...candidate, listings.saveTalent);
  r.patch('/mine/visibility', requireUser, listings.setTalentVisibility);
  r.delete('/mine', requireUser, listings.deleteTalent);
  r.get('/:slug', contactLimit, listings.talentBySlug);
  return r;
}
