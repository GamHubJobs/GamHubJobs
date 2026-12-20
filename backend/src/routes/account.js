import { Router } from 'express';
import * as account from '../controllers/account.controller.js';
import { requireRecentCode, requireUser } from '../middleware.js';

/** /api/account: the signed-in person's own account. */
export function accountRoutes(limits) {
  const r = Router();
  r.use(requireUser);
  r.patch('/', account.update);
  r.post('/password', requireRecentCode, limits.password, account.changePassword);
  r.post('/email', requireRecentCode, limits.password, limits.mail, account.changeEmail);
  r.post('/role', account.switchRole);
  r.post('/delete', requireRecentCode, limits.password, account.remove);
  r.get('/notifications', account.notifications);
  r.post('/notifications/read', account.markRead);
  return r;
}
