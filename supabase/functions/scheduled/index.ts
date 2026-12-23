// POST /functions/v1/scheduled, called every 10 minutes by a Supabase cron job (see PLATFORM.md).
// Sends waiting notice emails through Brevo and queues renewal reminders. Needs the x-cron-secret header.
import { brevoSender, sendWaitingEmails } from '../_shared/email.ts';
import { env, serviceRpc, SITE_URL } from '../_shared/supabase.ts';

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
  return new Response(JSON.stringify({ reminders, emails }), { headers: { 'Content-Type': 'application/json' } });
});
