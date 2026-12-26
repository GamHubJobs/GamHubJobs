// POST /functions/v1/tiktok-link { url }: the full link of the TikTok video a short link leads to. For signed-in people only.
import { caller, cors, json } from '../_shared/supabase.ts';
import { type LinkError, resolveLink } from '../_shared/tiktok.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Use POST.' });
  if (!(await caller(req))) return json(req, 401, { error: 'Please sign in first.', code: 'AUTH_REQUIRED' });
  try { return json(req, 200, { url: await resolveLink((await req.json()).url) }); }
  catch (err) {
    const e = err as LinkError;
    return json(req, e.status ?? 400, { error: e.status ? e.message : 'Invalid request.', code: e.code });
  }
});
