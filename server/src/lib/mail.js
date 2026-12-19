import nodemailer from 'nodemailer';
import { config } from '../config.js';

export const mailOptions = () => ({ url: config.smtpUrl, requireTLS: config.hosted, connectionTimeout: 10_000, socketTimeout: 20_000 });
let transport;
/** Recent messages, kept only in development and tests so tests and developers can read links. */
export const outbox = [];

export async function sendMail({ to, subject, text }) {
  if (config.smtpUrl) {
    transport ??= nodemailer.createTransport(mailOptions());
    await transport.sendMail({ from: config.mailFrom, to, subject, text });
    return;
  }
  if (config.hosted) throw new Error('Email is not configured');
  outbox.push({ to, subject, text });
  if (outbox.length > 100) outbox.shift();
  if (config.name !== 'test') console.log(`[mail] To: ${to}\n${subject}\n${text}\n`);
}

/** For messages that must not make the request fail. */
export const sendMailSafely = (message) =>
  sendMail(message).catch((err) => console.error('[mail] failed:', err.message));
