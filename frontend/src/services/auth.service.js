// Sign-up, sign-in and two-step verification: /api/auth
import { get, post } from './http.js';

export const me = () => get('/auth/me');
export const options = () => get('/auth/options');
export const signUp = (data) => post('/auth/sign-up', data);
export const signIn = (data) => post('/auth/sign-in', data);
export const signOut = () => post('/auth/sign-out');
export const verifyEmail = (token) => post('/auth/verify-email', { token });
export const resendVerification = () => post('/auth/resend-verification');
export const forgotPassword = (data) => post('/auth/forgot-password', data);
export const resetPassword = (data) => post('/auth/reset-password', data);
/** "Continue with Google" is a page the browser opens, not a call. */
export const googleUrl = (role) => `/api/auth/google${role ? `?role=${encodeURIComponent(role)}` : ''}`;

export const twoFactorStatus = () => get('/auth/two-factor');
export const verifyCode = (data) => post('/auth/two-factor/verify', data);
export const setupTwoFactor = (data) => post('/auth/two-factor/setup', data);
export const enableTwoFactor = (data) => post('/auth/two-factor/enable', data);
export const newRecoveryCodes = (data) => post('/auth/two-factor/recovery-codes', data);
