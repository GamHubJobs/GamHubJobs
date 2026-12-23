// POST /functions/v1/payments  { action: "checkout" | "check", payment_id }
// checkout: the ModemPay page for one of my orders. check: asks ModemPay whether it was paid.
// The browser sends only the order's id; the amount comes from the database.
import { checkPayment, keyFitsSite, modemPayClient, PaymentError, startCheckout } from '../_shared/payments.ts';
import { CALLBACK_URL, caller, cors, env, json, serviceRpc, SITE_URL } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Use POST.' });
  if (!keyFitsSite(env('MODEMPAY_SECRET_KEY'), env('PAYMENTS_MODE'))) return json(req, 503, { error: 'Online payment is not set up yet. Please pay by arrangement on WhatsApp.', code: 'ONLINE_OFF' });
  const user = await caller(req);
  if (!user) return json(req, 401, { error: 'Please sign in first.', code: 'AUTH_REQUIRED' });
  let body: { action?: string; payment_id?: string };
  try { body = await req.json(); } catch { return json(req, 400, { error: 'Invalid request.' }); }
  const rpc = serviceRpc();
  const mp = modemPayClient(env('MODEMPAY_SECRET_KEY'));
  try {
    if (body.action === 'checkout') {
      return json(req, 200, { link: await startCheckout(rpc, mp, String(body.payment_id), user, SITE_URL(), CALLBACK_URL()) });
    }
    if (body.action === 'check') {
      // Only the payer may ask about an order.
      const mine = await rpc('payment_owner', { p_id: String(body.payment_id) });
      if (mine !== user) return json(req, 404, { error: 'Order not found.' });
      return json(req, 200, await checkPayment(rpc, mp, String(body.payment_id)));
    }
    return json(req, 400, { error: 'Unknown action.' });
  } catch (err) {
    const e = err as PaymentError;
    return json(req, e.status ?? 500, { error: e.status ? e.message : 'Something went wrong. Please try again.', code: e.code });
  }
});
