// Sends the notices waiting in the database by email, through Brevo's transactional email API
// (POST https://api.brevo.com/v3/smtp/email with the "api-key" header). The same notice is always in the
// dashboard too, so an email that is skipped or fails loses nothing. Web-standard code only.
import type { Rpc } from './payments.ts';

export interface Mail { to: string; subject: string; text: string }
export type Send = (mail: Mail) => Promise<void>;

export function brevoSender(apiKey: string, from: { email: string; name: string }, fetchFn: typeof fetch = fetch): Send {
  return async ({ to, subject, text }) => {
    const res = await fetchFn('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: from, to: [{ email: to }], subject, textContent: text }),
    });
    if (!res.ok) throw new Error(`Brevo answered ${res.status}`);
  };
}

/** Sends up to `limit` waiting notices. Returns how many were sent and how many failed. */
export async function sendWaitingEmails(rpc: Rpc, send: Send, siteUrl: string, limit = 50): Promise<{ sent: number; failed: number }> {
  const rows = (await rpc('emails_to_send', { p_limit: limit }) as { id: string; email: string; title: string; body: string; link: string | null }[]) ?? [];
  let sent = 0; let failed = 0;
  for (const n of rows) {
    const link = n.link ? `\n\nOpen GamHub Jobs: ${siteUrl}${n.link.startsWith('/') ? n.link : '/'}` : '';
    const text = `${n.body || n.title}${link}\n\nYou can turn these emails off under My Account: ${siteUrl}/account`;
    let ok = true;
    try { await send({ to: n.email, subject: n.title.replace(/\s+/g, ' ').slice(0, 150), text }); }
    catch (err) { ok = false; console.error('[email] not sent:', (err as Error).message); }
    await rpc('email_sent', { p_id: n.id, p_ok: ok });
    if (ok) sent++; else failed++;
  }
  return { sent, failed };
}
