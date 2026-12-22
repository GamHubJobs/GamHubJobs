// POST /functions/v1/payments-webhook, called by ModemPay's servers. Deploy with --no-verify-jwt:
// ModemPay proves itself with the x-modem-signature header over the exact bytes, checked here before anything else.
// This is a new function; the old modempay-webhook was retired on 19 December 2026 and must not come back.
import { handleWebhook, keyFitsSite, modemPayClient } from '../_shared/payments.ts';
import { env, serviceRpc } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Use POST', { status: 405 });
  const secret = env('MODEMPAY_WEBHOOK_SECRET');
  if (!secret || !keyFitsSite(env('MODEMPAY_SECRET_KEY'), env('PAYMENTS_MODE'))) return new Response('Not set up', { status: 404 });
  const raw = new Uint8Array(await req.arrayBuffer());
  if (raw.length > 100_000) return new Response('Too large', { status: 413 });
  try {
    const { status, body } = await handleWebhook(serviceRpc(), modemPayClient(env('MODEMPAY_SECRET_KEY')), secret, raw,
      req.headers.get('x-modem-signature'));
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  } catch (err) {
    console.error('[webhook] failed:', (err as Error).message); // never the body: it can hold customer details
    return new Response('Try again', { status: 500 });
  }
});
