import { hkdfSync, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAMES = ['development', 'test', 'staging', 'production'];
/** Who may see the contact details on a talent profile, from the most open to the strictest. */
export const CONTACT_POLICIES = ['confirmed-email', 'approved-employer', 'approved-job'];
const serverRoot = fileURLToPath(new URL('..', import.meta.url));
const FROM_NODE_ENV = { production: 'production', test: 'test' };

export function readConfig(env = process.env) {
  const name = env.APP_ENV || FROM_NODE_ENV[env.NODE_ENV] || 'development';
  const [scannerHost, scannerPort] = (env.CLAMAV_HOST || '').split(':');
  return {
    name,
    /** Staging and production: reachable by other people, so every protection is on. */
    hosted: name === 'staging' || name === 'production',
    nodeEnv: env.NODE_ENV || '',
    port: Number(env.PORT) || 4000,
    mongoUri: env.MONGODB_URI || '',
    appUrl: (env.APP_URL || 'http://localhost:5180').replace(/\/+$/, ''),
    trustProxy: Number(env.TRUST_PROXY) || 0,
    // Shared with the Netlify site (netlify.toml: signed = "NETLIFY_PROXY_SECRET"). Unset: Netlify is not used.
    netlifySecret: env.NETLIFY_PROXY_SECRET || '',
    smtpUrl: env.SMTP_URL || '',
    contactEmail: 'gamhubjobs@gmail.com',
    mailFrom: env.MAIL_FROM || 'GamHub Jobs <no-reply@example.com>',
    // Set to serve the built web app from this server, so one address has both. Relative to backend/.
    clientDir: env.CLIENT_DIR ? resolve(serverRoot, env.CLIENT_DIR) : '',
    scanner: scannerHost ? { host: scannerHost, port: Number(scannerPort) || 3310 } : null,
    acceptUnscannedCvs: env.ACCEPT_UNSCANNED_CVS === 'true',
    // Encrypts administrators' authenticator secrets. Losing it means setting them all up again.
    twoFactorKey: env.TWO_FACTOR_KEY || '',
    // "Continue with Google" appears only when both are set. docs/STAGING.md explains how to get them.
    // Signs the sign-in tokens (JWT). Without JWT_SECRET it is made from TWO_FACTOR_KEY, so staging needs no new setting.
    // Changing it signs everyone out. Where neither is set, a random one is made at each start.
    jwtSecret: env.JWT_SECRET || (env.TWO_FACTOR_KEY ? Buffer.from(hkdfSync('sha256', Buffer.from(env.TWO_FACTOR_KEY, 'base64'), '', 'gamhub-jobs sign-in tokens', 32)).toString('base64') : randomBytes(32).toString('base64')),
    googleId: env.GOOGLE_CLIENT_ID || '',
    googleSecret: env.GOOGLE_CLIENT_SECRET || '',
    // Online payment with ModemPay appears only when both are set. Only production may use a live key.
    modemPayKey: env.MODEMPAY_SECRET_KEY || '',
    modemPayWebhook: env.MODEMPAY_WEBHOOK_SECRET || '',
    /* Owner policies. The defaults change nothing. See docs/PRIVACY.md before turning them on. */
    cvAccessMonths: env.CV_ACCESS_MONTHS ? Number(env.CV_ACCESS_MONTHS) : 0, // 0: no time limit
    contactPolicy: env.TALENT_CONTACT_POLICY || 'confirmed-email',
    sessionDays: 30,
    adminSessionHours: 12,
    maxCvBytes: 5 * 1024 * 1024,
  };
}
export const config = readConfig();

/** Keeps each environment on its own database. Returns problems in words, never the address itself. */
export function databaseProblems(c) {
  if (!c.mongoUri) return c.hosted ? ['MONGODB_URI is missing'] : [];
  const [, host, db] = c.mongoUri.match(/^mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)(?:\/([^?]*))?/) ?? [];
  if (!host) return ['MONGODB_URI is not a MongoDB address'];
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  if (!db) return local && !c.hosted ? [] : ['MONGODB_URI must end with a database name'];
  if (c.name === 'staging' && !/staging/i.test(db)) return ['MONGODB_URI: the staging database name must contain "staging"'];
  if (c.name === 'production' && /staging|dev|test/i.test(db)) return ['MONGODB_URI: production is pointed at a staging, development or test database'];
  if (!c.hosted && !local && !/dev|test/i.test(db)) return ['MONGODB_URI: outside staging and production, a remote database name must contain "dev" or "test"'];
  return [];
}

export function configProblems(c) {
  if (!NAMES.includes(c.name)) return [`APP_ENV must be one of: ${NAMES.join(', ')}`];
  const problems = databaseProblems(c);
  if (!Number.isInteger(c.cvAccessMonths) || c.cvAccessMonths < 0 || c.cvAccessMonths > 60) problems.push('CV_ACCESS_MONTHS must be a whole number from 1 to 60, or empty for no limit');
  if (!CONTACT_POLICIES.includes(c.contactPolicy)) problems.push(`TALENT_CONTACT_POLICY must be one of: ${CONTACT_POLICIES.join(', ')}`);
  if (!c.modemPayKey !== !c.modemPayWebhook) problems.push('Set both MODEMPAY_SECRET_KEY and MODEMPAY_WEBHOOK_SECRET, or neither');
  if (c.modemPayKey) {
    const kind = c.name === 'production' ? 'sk_live_' : 'sk_test_';
    if (!c.modemPayKey.startsWith(kind)) problems.push(`MODEMPAY_SECRET_KEY must start with ${kind} here${c.name === 'production' ? '' : ': real money only moves in production'}`);
    if (c.modemPayWebhook && !c.modemPayWebhook.startsWith('wh')) problems.push('MODEMPAY_WEBHOOK_SECRET must be the signing secret of the webhook, which starts with wh');
  }
  if (!c.hosted) {
    if (c.nodeEnv === 'production') problems.push('NODE_ENV=production needs APP_ENV=staging or APP_ENV=production');
    return problems;
  }
  const url = URL.canParse(c.appUrl) ? new URL(c.appUrl) : null;
  if (c.nodeEnv !== 'production') problems.push('NODE_ENV must be production');
  if (url?.protocol !== 'https:' || url.origin !== c.appUrl) problems.push('APP_URL must be an https address with nothing after the domain');
  if (!/^smtps?:\/\//.test(c.smtpUrl)) problems.push('SMTP_URL is missing');
  if (/example\.(com|test)/.test(c.mailFrom)) problems.push('MAIL_FROM must be your own address');
  if (!Number.isInteger(c.trustProxy) || c.trustProxy < 1) problems.push('TRUST_PROXY must be the number of proxies in front of the server (usually 1)');
  if (Buffer.from(c.jwtSecret, 'base64').length < 32) problems.push('JWT_SECRET must be at least 32 random bytes in base64');
  if (c.netlifySecret && c.netlifySecret.length < 32) problems.push('NETLIFY_PROXY_SECRET must be at least 32 characters');
  if (Buffer.from(c.twoFactorKey, 'base64').length !== 32) problems.push('TWO_FACTOR_KEY must be 32 random bytes in base64');
  if (!c.googleId !== !c.googleSecret) problems.push('Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither');
  if (!c.scanner && !c.acceptUnscannedCvs) problems.push('Set CLAMAV_HOST to scan CVs for viruses, or ACCEPT_UNSCANNED_CVS=true to accept the risk');
  return problems;
}

/** Refuses to start a server that would silently misbehave. */
export function assertConfig(c = config, check = configProblems) {
  const problems = check(c);
  if (problems.length) throw new Error(`Settings to fix (${c.name}):\n- ${problems.join('\n- ')}`);
}
