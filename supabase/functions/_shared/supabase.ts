// Small helpers shared by the Edge Functions (Deno). Secrets come only from Supabase's function secrets.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { serverKey } from './keys.ts';
import type { Rpc } from './payments.ts';

export const env = (name: string): string => Deno.env.get(name) ?? '';
/** Where ModemPay reports what happens to each payment. */
export const CALLBACK_URL = () => `${env('SUPABASE_URL')}/functions/v1/payments-webhook`;
export const SITE_URL = () => (env('SITE_URL') || 'https://www.gamhubjobs.com').replace(/\/$/, '');

const service = () => createClient(env('SUPABASE_URL'), serverKey(env('SUPABASE_SECRET_KEYS'), env('SUPABASE_SERVICE_ROLE_KEY')), { auth: { persistSession: false } });

/** Database functions called with the service key. Never sent to a browser. */
export const serviceRpc = (): Rpc => {
  const db = service();
  return async (fn, args = {}) => {
    const { data, error, status } = await db.rpc(fn, args);
    if (error) throw Object.assign(new Error(error.message), { code: error.hint || 'DATABASE', status: status === 429 ? 429 : 409 });
    return data;
  };
};

/** Unpaid orders whose ModemPay page was opened in the last two days, newest first. */
export async function ordersToCheck(limit = 10): Promise<string[]> {
  const since = new Date(Date.now() - 48 * 3600_000).toISOString();
  const { data, error } = await service().from('payments').select('id, payment_intents!inner(created_at)')
    .eq('status', 'pending').gt('payment_intents.created_at', since).order('created_at', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return data.map((p) => p.id);
}

/** The signed-in person who sent the request, checked with Supabase Auth, or null. */
export async function caller(req: Request): Promise<string | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await service().auth.getUser(token);
  return data.user?.id ?? null;
}

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = (env('ALLOWED_ORIGINS') || 'https://www.gamhubjobs.com,https://gamhubjobs.com').split(',').map((s) => s.trim());
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

export const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
