import { Router } from 'express';
import * as google from '../controllers/google.controller.js';

/** /api/auth/google: only when the two Google keys are set. */
export function googleRoutes(limits) {
  const r = Router();
  r.use(google.isOn);
  r.get('/', limits.form, google.start);
  r.get('/callback', limits.form, google.callback);
  return r;
}
