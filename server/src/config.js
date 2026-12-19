const env = process.env;
const production = env.NODE_ENV === 'production';

export const config = {
  production,
  port: Number(env.PORT) || 4000,
  mongoUri: env.MONGODB_URI || '',
  appUrl: (env.APP_URL || 'http://localhost:5180').replace(/\/+$/, ''),
  trustProxy: Number(env.TRUST_PROXY) || 0,
  smtpUrl: env.SMTP_URL || '',
  mailFrom: env.MAIL_FROM || 'GamHub Jobs <no-reply@example.com>',
  sessionDays: 30,
  maxCvBytes: 5 * 1024 * 1024,
};

/** Refuse to start a production server that would silently misbehave. */
export function assertProductionConfig(c = config) {
  if (!c.production) return;
  const missing = [];
  if (!c.mongoUri) missing.push('MONGODB_URI');
  if (!c.smtpUrl) missing.push('SMTP_URL');
  if (!c.appUrl.startsWith('https://')) missing.push('APP_URL (must be https)');
  if (missing.length) throw new Error(`Missing production settings: ${missing.join(', ')}`);
}
