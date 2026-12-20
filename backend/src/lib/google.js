// "Continue with Google", by Google's standard OpenID Connect flow. Off until GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET are set. We ask only for name and email, and keep no Google token.
import { createHash } from 'node:crypto';
import { config } from '../config.js';
import { newToken } from './crypto.js';
import { siteUrl } from './site.js';

export const googleOn = () => !!(config.googleId && config.googleSecret);
const callbackUrl = () => `${siteUrl()}/api/auth/google/callback`;

export function googleStart() {
  const state = newToken(); const verifier = newToken();
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: config.googleId, redirect_uri: callbackUrl(), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  })}`;
  return { url, state, verifier };
}

/** Swaps the one-time code for the person's confirmed email. Throws if anything does not add up. */
export async function googleFinish(code, verifier) {
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ code, client_id: config.googleId, client_secret: config.googleSecret, redirect_uri: callbackUrl(), grant_type: 'authorization_code', code_verifier: verifier }) });
  if (!res.ok) throw new Error(`Google answered ${res.status}`);
  const { id_token: token } = await res.json();
  // It came straight from Google over https, so OpenID Connect (3.1.3.7) lets us rely on that instead of the signature.
  const claims = JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString());
  const good = claims.aud === config.googleId && ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) && claims.exp * 1000 > Date.now()
    && claims.email_verified === true && typeof claims.email === 'string' && typeof claims.sub === 'string' && claims.sub;
  if (!good) throw new Error('Google did not confirm this account');
  const email = claims.email.trim().toLowerCase();
  return { googleId: claims.sub, email, name: String(claims.name || email.split('@')[0]).trim().slice(0, 100) };
}
