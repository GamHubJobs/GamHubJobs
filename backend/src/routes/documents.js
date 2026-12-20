import { Router } from 'express';
import * as documents from '../controllers/documents.controller.js';
import { requireUser } from '../middleware.js';

/** /api/documents: the CV draft, career plan and cover letters. Only their owner reaches them. */
export function documentRoutes() {
  const r = Router();
  r.use(requireUser);
  for (const kind of ['cv', 'career']) {
    r.get(`/${kind}`, documents.getDraft(kind));
    r.put(`/${kind}`, documents.saveDraft(kind));
    r.delete(`/${kind}`, documents.deleteDraft(kind));
  }
  r.get('/letters', documents.letters);
  r.post('/letters', documents.createLetter);
  r.get('/letters/:id', documents.getLetter);
  r.put('/letters/:id', documents.saveLetter);
  r.delete('/letters/:id', documents.deleteLetter);
  return r;
}

/** /api/practice: interview practice for a job. */
export function practiceRoutes() {
  const r = Router();
  r.use(requireUser);
  r.get('/', documents.practiceSummary);
  r.get('/job/:slug', documents.practiceForJob);
  r.post('/job/:slug', documents.startPractice);
  r.delete('/job/:slug', documents.clearPractice);
  r.get('/:id', documents.getPractice);
  r.put('/:id', documents.savePractice);
  r.delete('/:id', documents.deletePractice);
  return r;
}
