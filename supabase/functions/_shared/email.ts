// Sends the notices waiting in the database by email, through Brevo's transactional email API
// (POST https://api.brevo.com/v3/smtp/email with the "api-key" header). The same notice is always in the
// dashboard too, so an email that is skipped or fails loses nothing. Web-standard code only.
import type { Rpc } from './payments.ts';

export interface Mail { to: string; subject: string; text: string; html: string }
export type Send = (mail: Mail) => Promise<void>;

export function brevoSender(apiKey: string, from: { email: string; name: string }, fetchFn: typeof fetch = fetch): Send {
  return async ({ to, subject, text, html }) => {
    const res = await fetchFn('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: from, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
    });
    if (!res.ok) throw new Error(`Brevo answered ${res.status}`);
  };
}

/** Never the made-up addresses used in tests. When `onlyTo` is filled (GamHub Dev: the MAIL_ONLY_TO secret), only the addresses in it. */
export function mayEmail(to: string, onlyTo = ''): boolean {
  const address = to.trim().toLowerCase();
  if (/@(.+\.)?example\.(com|org|net)$/.test(address)) return false;
  const list = onlyTo.toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  return !list.length || list.includes(address);
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** GamHub Jobs' look, in the plain table HTML that email apps understand. Everything passed in is escaped. */
export function brandedHtml({ title, body, button, footer }: { title: string; body: string; button?: { label: string; url: string }; footer: string }): string {
  const lines = body.split('\n').map((l) => `<p style="margin:0 0 12px">${esc(l) || '&nbsp;'}</p>`).join('');
  return `<!doctype html><html lang="en"><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#111827;padding:20px 28px;font-size:20px;font-weight:bold;color:#e5b64a">GamHub <span style="color:#ffffff">Jobs</span></td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6"><h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${esc(title)}</h1>${lines}${button
  ? `<p style="margin:20px 0 4px"><a href="${esc(button.url)}" style="display:inline-block;background:#c89b3c;color:#111827;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">${esc(button.label)}</a></p>` : ''}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.5;color:#6b7280">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Sends up to `limit` waiting notices. Returns how many were sent and how many failed. */
export async function sendWaitingEmails(rpc: Rpc, send: Send, siteUrl: string, limit = 50, onlyTo = ''): Promise<{ sent: number; failed: number }> {
  const rows = (await rpc('emails_to_send', { p_limit: limit }) as { id: string; email: string; title: string; body: string; link: string | null }[]) ?? [];
  let sent = 0; let failed = 0;
  for (const n of rows) {
    const url = n.link ? siteUrl + (n.link.startsWith('/') && !n.link.startsWith('//') ? n.link : '/') : '';
    const link = url ? `\n\nOpen GamHub Jobs: ${url}` : '';
    const text = `${n.body || n.title}${link}\n\nYou can turn these emails off under Settings in your dashboard: ${siteUrl}/dashboard?tab=settings`;
    const html = brandedHtml({ title: n.title, body: n.body || '', button: url ? { label: 'Open GamHub Jobs', url } : undefined,
      footer: `You get this email because you have a GamHub Jobs account. Turn these emails off under Settings in your dashboard: ${siteUrl}/dashboard?tab=settings` });
    let ok = true;
    try {
      if (!mayEmail(n.email, onlyTo)) throw new Error('this address is not emailed (test address, or not in MAIL_ONLY_TO)');
      await send({ to: n.email, subject: n.title.replace(/\s+/g, ' ').slice(0, 150), text, html });
    } catch (err) { ok = false; console.error('[email] not sent:', (err as Error).message); }
    await rpc('email_sent', { p_id: n.id, p_ok: ok });
    if (ok) sent++; else failed++;
  }
  return { sent, failed };
}
