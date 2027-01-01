// POST /functions/v1/tiktok-link { url }: the full link of the TikTok video a short link leads to. For signed-in people only.
import { caller, cors, json, serviceRpc } from '../_shared/supabase.ts';
import { type LinkError, resolveLink } from '../_shared/tiktok.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Use POST.' });
  const user = await caller(req);
  if (!user) return json(req, 401, { error: 'Please sign in first.', code: 'AUTH_REQUIRED' });
  try {
    // At most 60 an hour for one person (database/supabase/21_abuse_limits.sql). If the count itself fails, the link is still opened.
    await serviceRpc()('link_check_begin', { p_user: user }).catch((e) => { if (e.code === 'TOO_MANY') throw e; console.error('[tiktok-link]', e.message); });
    return json(req, 200, { url: await resolveLink((await req.json()).url) });
  } catch (err) {
    const e = err as LinkError;
    return json(req, e.status ?? 400, { error: e.status ? e.message : 'Invalid request.', code: e.code });
  }
});
