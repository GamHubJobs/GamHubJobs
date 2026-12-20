// ModemPay, as documented at docs.modempay.com (read on 20 December 2026). Off until both keys are set.
// We create a payment, send the person to ModemPay's page, and ask ModemPay whether it was paid.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { ApiError } from './errors.js';
import { siteUrl } from './site.js';

const API = 'https://api.modempay.com/v1';
export const modemPayOn = () => !!(config.modemPayKey && config.modemPayWebhook);

async function call(path, options = {}) {
  let res; let body;
  try {
    res = await fetch(API + path, { ...options, signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${config.modemPayKey}`, 'Content-Type': 'application/json' } });
    body = await res.json();
  } catch (err) { console.error('[modempay] no answer:', err.name); }
  if (!res?.ok || !body) {
    if (res) console.error('[modempay] answered', res.status);
    throw new ApiError(502, 'PAYMENT_SERVICE', 'ModemPay does not answer at the moment. Please try again in a few minutes.');
  }
  return body.data ?? body;
}

/** Starts a payment for one order. Nothing about the person is sent; ModemPay asks them itself. */
export async function createIntent(payment, title) {
  const back = `${siteUrl()}/account?payment=${payment._id}`;
  const made = await call('/payments', { method: 'POST', body: JSON.stringify({ data: { amount: payment.amount, currency: payment.currency, title: `GamHub Jobs: ${title}`,
    metadata: { order_id: String(payment._id) }, return_url: back, cancel_url: back, from_sdk: false } }) });
  const link = URL.canParse(made.payment_link) ? new URL(made.payment_link) : null;
  if (!made.intent_secret || link?.protocol !== 'https:' || !/(^|\.)modempay\.com$/.test(link.hostname)) {
    console.error('[modempay] unexpected answer to a new payment');
    throw new ApiError(502, 'PAYMENT_SERVICE', 'ModemPay could not start this payment. Please try again later.');
  }
  const expires = new Date(made.expires_at);
  return { secret: made.intent_secret, link: link.href, expiresAt: Number.isNaN(expires.getTime()) ? new Date(Date.now() + 15 * 60_000) : expires };
}

export const findIntent = (secret) => call(`/payments/verify?${new URLSearchParams({ intent_secret: secret })}`);

/** True if ModemPay signed exactly these bytes. */
export function signedByModemPay(raw, signature) {
  const expected = createHmac('sha512', config.modemPayWebhook).update(raw).digest('hex');
  return typeof signature === 'string' && signature.length === expected.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
