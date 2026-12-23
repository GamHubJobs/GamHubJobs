// ModemPay for GamHub Jobs, as documented at docs.modempay.com (the same calls the reference app uses,
// read there on 20 December 2026). Written with web-standard code only, so it runs in Supabase Edge
// Functions (Deno) and in the Node tests alike. ModemPay's own answer is the only proof of payment:
// the return page and the webhook only tell us to ask.

/** Calls one database function with the service key. Arguments are named, as Supabase sends them. */
export type Rpc = (fn: string, args?: Record<string, unknown>) => Promise<unknown>;

export interface Intent { secret: string; link: string; expiresAt: string }
export interface ModemPay {
  create(order: { id: string; amount: number; currency: string; title: string; returnUrl: string; callbackUrl: string }): Promise<Intent>;
  find(secret: string): Promise<{ status?: string; id?: string | number; amount?: number | string; currency?: string }>;
}

export class PaymentError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

const API = 'https://api.modempay.com/v1';

/** ModemPay's key decides whether money is real: sk_test_ or sk_live_ (docs.modempay.com, test mode). The live site takes
    only a live key, so a test payment can never unlock a paid plan; a site with PAYMENTS_MODE=test takes only a test key. */
export const keyFitsSite = (key: string, mode: string): boolean => key.startsWith(mode === 'test' ? 'sk_test_' : 'sk_live_');

export function modemPayClient(key: string, fetchFn: typeof fetch = fetch): ModemPay {
  // ModemPay sometimes needs more than 10 seconds (seen on 23 December 2026), so it gets 25 to open a payment, and questions are asked twice.
  async function call(path: string, init: RequestInit = {}, seconds = 25) {
    let res: Response | undefined; let body: any;
    try {
      res = await fetchFn(API + path, { ...init, signal: AbortSignal.timeout(seconds * 1000),
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } });
      body = await res.json();
    } catch (err) { console.error('[modempay] no answer:', (err as Error).name); }
    if (!res?.ok || !body) {
      if (res) console.error('[modempay] answered', res.status);
      throw new PaymentError(502, 'PAYMENT_SERVICE', 'ModemPay does not answer at the moment. Please try again in a few minutes.');
    }
    return body.data ?? body;
  }
  return {
    async create({ id, amount, currency, title, returnUrl, callbackUrl }) {
      const made = await call('/payments', { method: 'POST', body: JSON.stringify({ data: { amount, currency,
        title: `GamHub Jobs: ${title}`, metadata: { order_id: id }, return_url: returnUrl, cancel_url: returnUrl, callback_url: callbackUrl, from_sdk: false } }) });
      const link = URL.canParse(made.payment_link) ? new URL(made.payment_link) : null;
      if (!made.intent_secret || link?.protocol !== 'https:' || !/(^|\.)modempay\.com$/.test(link.hostname)) {
        console.error('[modempay] unexpected answer to a new payment');
        throw new PaymentError(502, 'PAYMENT_SERVICE', 'ModemPay could not start this payment. Please try again later.');
      }
      const expires = new Date(made.expires_at);
      return { secret: made.intent_secret, link: link.href,
        expiresAt: (Number.isNaN(expires.getTime()) ? new Date(Date.now() + 15 * 60_000) : expires).toISOString() };
    },
    find: (secret) => {
      const ask = () => call(`/payments/verify?${new URLSearchParams({ intent_secret: secret })}`, {}, 12);
      return ask().catch(ask);
    },
  };
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Each payment carries its own callback address, so the account's one webhook stays free for other apps. ModemPay signs callbacks
    with the SHA-256 of the account's newest secret key (docs.modempay.com, Callback URL, read 23 December 2026). */
export const callbackSecret = async (key: string): Promise<string> => key ? sha256(key) : '';

/** True only if ModemPay signed exactly these bytes with that secret (HMAC SHA-512, hex). */
export async function signedByModemPay(secret: string, raw: Uint8Array, signature: string | null): Promise<boolean> {
  if (!secret || typeof signature !== 'string') return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, raw));
  if (signature.length !== expected.length) return false;
  let diff = 0; // compare every character, so the time taken says nothing about the secret
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

const sha256 = async (text: string | Uint8Array) =>
  hex(await crypto.subtle.digest('SHA-256', typeof text === 'string' ? new TextEncoder().encode(text) : text));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ModemPay page for one of the signed-in person's orders. While a link still works it is reused,
    so an order is not paid twice; the database lock stops two clicks from opening two payments. */
export async function startCheckout(rpc: Rpc, mp: ModemPay, paymentId: string, userId: string, siteUrl: string, callbackUrl: string): Promise<string> {
  if (!UUID.test(paymentId)) throw new PaymentError(400, 'BAD_ORDER', 'Unknown order.');
  const order = await rpc('payment_checkout_begin', { p_id: paymentId, p_user: userId }) as
    { id: string; amount: number; currency: string; label: string; open: { secret: string; link: string }[] };
  let saved: Intent | null = null;
  try {
    for (const open of order.open) {
      const { status } = await mp.find(open.secret);
      if (status === 'requires_payment_method' || status === 'failed') return open.link;
      if (status === 'successful' || status === 'processing') {
        throw new PaymentError(409, 'ALREADY_PAYING', 'ModemPay already has a payment for this order. Reload the page in a minute.');
      }
    }
    saved = await mp.create({ id: order.id, amount: order.amount, currency: order.currency, title: order.label,
      returnUrl: `${siteUrl}/dashboard?tab=payments&payment=${order.id}`, callbackUrl });
    return saved.link;
  } finally {
    await rpc('payment_checkout_end', saved
      ? { p_id: order.id, p_secret: saved.secret, p_link: saved.link, p_expires_at: saved.expiresAt }
      : { p_id: order.id });
  }
}

/** Asks ModemPay about an order and unlocks the plan if it was paid. Safe to repeat. */
export async function checkPayment(rpc: Rpc, mp: ModemPay, paymentId: string): Promise<{ result: string; waiting: boolean }> {
  if (!UUID.test(paymentId)) throw new PaymentError(400, 'BAD_ORDER', 'Unknown order.');
  const secrets = (await rpc('payment_intent_secrets', { p_id: paymentId }) as string[]) ?? [];
  let waiting = false; let result = 'unpaid';
  for (const secret of secrets) {
    const found = await mp.find(secret);
    if (found.status === 'processing') waiting = true;
    if (found.status !== 'successful') continue;
    const reference = found.id ? String(found.id) : `intent-${(await sha256(secret)).slice(0, 24)}`;
    result = await rpc('payment_confirm_online', { p_id: paymentId, p_reference: reference,
      p_amount: Number(found.amount), p_currency: found.currency ?? null }) as string;
  }
  return { result, waiting };
}

/** Asks ModemPay again about orders that opened a payment page and are still unpaid here, in case its message or our question got lost.
    One that fails does not stop the others; the timer asks again in 10 minutes. */
export async function settleWaiting(rpc: Rpc, mp: ModemPay, paymentIds: string[]): Promise<{ checked: number; confirmed: number; failed: number }> {
  const done = await Promise.allSettled(paymentIds.map((id) => checkPayment(rpc, mp, id)));
  return { checked: done.length, confirmed: done.filter((d) => d.status === 'fulfilled' && d.value.result === 'paid').length,
    failed: done.filter((d) => d.status === 'rejected').length };
}

/** A message from ModemPay. Answers 2xx only when the work is done, so ModemPay tries again after a failure. */
export async function handleWebhook(rpc: Rpc, mp: ModemPay, secret: string, raw: Uint8Array, signature: string | null):
  Promise<{ status: number; body: Record<string, unknown> }> {
  if (!await signedByModemPay(secret, raw, signature)) return { status: 400, body: { error: 'Invalid signature' } };
  let event: any;
  try { event = JSON.parse(new TextDecoder().decode(raw)); } catch { return { status: 400, body: { error: 'Invalid body' } }; }
  const order = String(event?.payload?.metadata?.order_id ?? '');
  if (!UUID.test(order)) return { status: 200, body: { ignored: true } }; // other payments on the same ModemPay account
  const type = String(event?.event ?? 'unknown');
  if (type === 'charge.succeeded') await checkPayment(rpc, mp, order);
  else if (type === 'charge.refunded') {
    await rpc('payment_flag_problem', { p_id: order, p_problem: 'ModemPay refunded this payment, fully or partly. Record the refund and decide whether the plan continues.' });
  } else if (type === 'charge.failed' || type === 'charge.cancelled') {
    await rpc('payment_notify_failed', { p_id: order });
  }
  // Logged after the work, so a message that failed half-way is processed again when ModemPay retries.
  await rpc('payment_event_seen', { p_provider: 'modempay', p_event_id: String(event?.id ?? await sha256(raw)), p_type: type, p_payment: order });
  return { status: 200, body: { received: true } };
}
