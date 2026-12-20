// The web app can be opened at two addresses: this server's own (APP_URL), and a Netlify site that
// passes /api requests on to this server. Netlify signs each request it passes on (netlify.toml:
// signed = "NETLIFY_PROXY_SECRET"), so only a request that really came through our Netlify site is
// treated as one. Nothing a browser sends can make a request look as if it came from Netlify.
import { AsyncLocalStorage } from 'node:async_hooks';
import { isIP } from 'node:net';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const current = new AsyncLocalStorage();

/** The address the person is using: links in emails, Google sign-in and ModemPay bring them back there. */
export const siteUrl = () => current.getStore() ?? config.appUrl;

/** Reads Netlify's signature. A request without a valid one is handled exactly as before. */
export function fromNetlify(req, res, next) {
  const token = req.get('x-nf-sign');
  if (!config.netlifySecret || !token) return next();
  let site;
  try {
    const claims = jwt.verify(token, config.netlifySecret, { algorithms: ['HS256'], issuer: 'netlify' });
    site = URL.canParse(claims.site_url) ? new URL(claims.site_url) : null;
  } catch { /* not signed with our secret, or too old */ }
  if (site?.protocol !== 'https:') return next();
  req.site = site.origin;
  // The visitor's own address, for the limits per address. Without it, every visitor would share Netlify's.
  const visitor = req.get('x-nf-client-connection-ip');
  if (isIP(visitor ?? '')) {
    Object.defineProperty(req, 'ip', { value: visitor, configurable: true });
    req.visitorFromNetlify = true;
  }
  return current.run(req.site, next);
}
