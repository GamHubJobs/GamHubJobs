// POST /functions/v1/scheduled, called every 10 minutes by a Supabase cron job (see PLATFORM.md).
// Sends waiting notice emails through Brevo, queues renewal reminders, and asks ModemPay about orders that are still unpaid here. Needs the x-cron-secret header.
import { brevoSender, sendWaitingEmails } from '../_shared/email.ts';
import { keyFitsSite, modemPayClient, settleWaiting } from '../_shared/payments.ts';
import { env, ordersToCheck, serviceRpc, SITE_URL } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  const secret = env('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Forbidden', { status: 403 });
  const rpc = serviceRpc();
  const reminders = await rpc('run_daily_tasks');
  let emails = { sent: 0, failed: 0, skipped: 'BREVO_API_KEY is not set' } as Record<string, unknown>;
  if (env('BREVO_API_KEY')) {
    emails = await sendWaitingEmails(rpc, brevoSender(env('BREVO_API_KEY'),
      { email: env('MAIL_FROM') || 'no-reply@gamhubjobs.com', name: 'GamHub Jobs' }), SITE_URL(), 50, env('MAIL_ONLY_TO'));
  }
  let payments: Record<string, unknown> = { skipped: 'no ModemPay key' };
  const key = env('MODEMPAY_SECRET_KEY');
  if (keyFitsSite(key, env('PAYMENTS_MODE'))) {
    try { payments = await settleWaiting(rpc, modemPayClient(key), await ordersToCheck()); }
    catch (err) { console.error('[payments] check failed:', (err as Error).message); payments = { error: true }; }   // the emails went out already
  }
  return new Response(JSON.stringify({ reminders, emails, payments }), { headers: { 'Content-Type': 'application/json' } });
});
