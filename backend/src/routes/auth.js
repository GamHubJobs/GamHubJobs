import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { requireUser } from '../middleware.js';

/** /api/auth: sign-up, sign-in and email links. */
export function authRoutes(limits) {
  const r = Router();
  r.post('/sign-up', limits.form, limits.mail, auth.signUp);
  r.post('/sign-in', limits.signIn, auth.signIn);
  r.get('/options', auth.options);
  r.post('/sign-out', auth.signOut);
  r.get('/me', auth.me);
  r.post('/verify-email', limits.form, auth.verifyEmail);
  r.post('/resend-verification', requireUser, limits.form, limits.mail, auth.resendVerification);
  r.post('/forgot-password', limits.form, limits.mail, auth.forgotPassword);
  r.post('/reset-password', limits.form, auth.resetPassword);
  return r;
}
