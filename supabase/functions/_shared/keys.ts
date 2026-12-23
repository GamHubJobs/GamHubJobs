/** The key these programs use to call the database: Supabase's new secret key, or the older service_role key where there is no new
    one yet (Supabase retires that in early 2027). Supabase gives both to Edge Functions; neither ever reaches a browser. */
export function serverKey(newKeys: string, oldKey: string): string {
  try { return JSON.parse(newKeys).default || oldKey; } catch { return oldKey; }
}
