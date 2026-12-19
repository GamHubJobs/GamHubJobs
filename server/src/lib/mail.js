import nodemailer from 'nodemailer';
import { config } from '../config.js';

let transport;
/** Recent messages, kept only outside production so tests and developers can read links. */
export const outbox = [];

export async function sendMail({ to, subject, text }) {
  if (config.smtpUrl) {
    transport ??= nodemailer.createTransport(config.smtpUrl);
    await transport.sendMail({ from: config.mailFrom, to, subject, text });
    return;
  }
  if (config.production) throw new Error('Email is not configured');
  outbox.push({ to, subject, text });
  if (outbox.length > 100) outbox.shift();
  if (process.env.NODE_ENV !== 'test') console.log(`[mail] To: ${to}\n${subject}\n${text}\n`);
}

/** For messages that must not make the request fail. */
export const sendMailSafely = (message) =>
  sendMail(message).catch((err) => console.error('[mail] failed:', err.message));
