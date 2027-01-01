// A stand-in Supabase for the browser tests, backed by the real platform migrations on an in-memory
// PostgreSQL (PGlite). Every database request runs as the role Supabase would give that browser, with row
// security on, so what the page can and cannot do here is what the SQL allows. Never contacts Supabase.
//
// Covers what the site uses: password sign-in, rpc(), simple table reads, the storage upload, signed-link
// and delete calls, and the payments Edge Function (answered as "not set up", as it is until the owner deploys it).
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const file = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const MIGRATIONS = ['01_containment.sql', '02_hardening.sql', '05_retire_payments.sql', '07_platform.sql', '08_platform_functions.sql', '09_storage.sql', '10_direct_submissions.sql', '12_premium_media.sql', '13_analytics.sql', '14_no_free_renewal.sql', '15_pay_before_submission.sql', '16_discover.sql', '17_paged_lists.sql', '18_admin_second_step.sql', '19_paid_days_and_changes.sql', '20_talent_video.sql', '21_abuse_limits.sql'];
export const PASSWORD = 'test-password';
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const PEOPLE = {
  seeker: { id: id(11), email: 'seeker@example.test' },
  employer: { id: id(12), email: 'employer@example.test' },
  admin: { id: id(13), email: 'admin@example.test' },
};

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
export const MFA_CODE = '246810';
const claims = (token) => { try { return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString()); } catch (e) { return {}; } };
// A 1×1 PNG, served for any public picture.
const PIXEL = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' + '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
const IDENT = /^[a-z_][a-z0-9_]*$/;

export async function makeBackend({ now = '2026-12-19T12:00:00Z' } = {}) {
  const db = new PGlite();
  await db.exec(file('../db/baseline.sql'));
  await db.exec(file('../db/supabase-extras.sql'));
  for (const m of MIGRATIONS) await db.exec(file(`../../database/supabase/${m}`));
  for (const p of Object.values(PEOPLE)) await db.query('insert into auth.users (id, email) values ($1, $2)', [p.id, p.email]);
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [PEOPLE.admin.id]);
  await db.query(`update public.profiles set account_type = 'employer' where id = $1`, [PEOPLE.employer.id]);

  const argTypes = new Map();
  const { rows: procs } = await db.query(`select p.proname, p.proargnames, array(select format_type(t, null) from unnest(p.proargtypes) t) types
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`);
  procs.forEach((p) => argTypes.set(p.proname, Object.fromEntries((p.proargnames || []).map((name, i) => [name, p.types[i]]))));

  const at = new Date(now).getTime();
  // Two-step sign-in, as Supabase Auth answers it: authenticator entries per person, and the sign-in level (aal1 after a
  // password, aal2 after a code). The code that works here is MFA_CODE.
  const factors = new Map();
  const metadata = new Map();     // what people keep on their own account (the finished guides)
  const level = new Map();
  const newPasswords = [];   // who saved a new password
  const user = (p) => ({ id: p.id, aud: 'authenticated', role: 'authenticated', email: p.email, email_confirmed_at: '2026-01-01T00:00:00Z',
    created_at: '2026-01-01T00:00:00Z', last_sign_in_at: new Date(at).toISOString(), app_metadata: { provider: 'email' }, user_metadata: metadata.get(p.id) || {}, identities: [], factors: factors.get(p.id) || [] });
  const session = (p) => {
    const exp = Math.floor(at / 1000) + 3600;
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: p.id, email: p.email, exp, role: 'authenticated', aal: level.get(p.id) || 'aal1' })}.c2ln`,
      token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `refresh-${p.id}`, user: user(p) };
  };
  const byId = (uid) => Object.values(PEOPLE).find((p) => p.id === uid);

  /** Runs one statement as the caller: anon, or the signed-in person. */
  function as(uid, sql, params = []) {
    const role = uid ? 'authenticated' : 'anon';
    return db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role, aal: level.get(uid) || 'aal1' } : { role })]);
      await tx.exec(`set local role ${role}`);
      return tx.query(sql, params);
    });
  }
  // As PostgREST does it: an error with the code PGRST carries its own answer (21_abuse_limits.sql: 429).
  const pgStatus = (e) => e.code === 'PGRST' ? JSON.parse(e.detail).status : 400;
  const pgError = (e) => e.code === 'PGRST' ? { details: null, ...JSON.parse(e.message) } : ({ code: e.code || 'P0001', message: e.message, details: e.detail || null, hint: e.hint || null });

  async function rpc(uid, fn, args) {
    const types = argTypes.get(fn);
    if (!types || !IDENT.test(fn)) return [404, { code: 'PGRST202', message: `Could not find the function public.${fn}` }];
    const names = Object.keys(args || {});
    if (names.some((n) => !(n in types))) return [404, { code: 'PGRST202', message: `Could not find the function public.${fn} with those arguments` }];
    const values = names.map((n) => {
      const v = args[n];
      if (v === null || v === undefined) return null;
      if (types[n] === 'jsonb') return JSON.stringify(v);
      if (Array.isArray(v)) return `{${v.join(',')}}`;
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
    const call = `public.${fn}(${names.map((n, i) => `${n} => $${i + 1}::${types[n]}`).join(', ')})`;
    const { rows } = await as(uid, `select ${call} as r`, values);
    return [200, rows[0].r];
  }

  /** GET /rest/v1/<table>: select, eq/neq/is/not.is filters, order and limit, the way supabase-js writes them. */
  async function select(uid, table, q) {
    if (!IDENT.test(table)) return [400, { message: 'bad table' }];
    const cols = (q.get('select') || '*').split(',').map((c) => c.trim());
    if (cols.some((c) => c !== '*' && !IDENT.test(c))) return [400, { message: 'bad select' }];
    const where = [], params = [];
    for (const [k, v] of q.entries()) {
      if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
      if (!IDENT.test(k)) return [400, { message: 'bad filter' }];
      const m = v.match(/^(not\.)?(eq|neq|is|gt|gte|lt|lte)\.(.*)$/);
      if (!m) return [400, { message: 'unsupported filter ' + v }];
      if (m[2] === 'is') { where.push(`${k} is ${m[1] ? 'not ' : ''}${m[3] === 'null' ? 'null' : m[3] === 'true' ? 'true' : 'false'}`); continue; }
      params.push(m[3]);
      const op = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }[m[2]];
      where.push(`${m[1] ? 'not ' : ''}${k} ${op} $${params.length}`);
    }
    const order = (q.get('order') || '').split(',').filter(Boolean).map((o) => {
      const [c, dir] = o.split('.');
      if (!IDENT.test(c)) throw new Error('bad order');
      return `${c} ${dir === 'desc' ? 'desc' : 'asc'}`;
    });
    const limit = Number(q.get('limit')) || null;
    const sql = `select ${cols.join(', ')} from public.${table}${where.length ? ' where ' + where.join(' and ') : ''}` +
      `${order.length ? ' order by ' + order.join(', ') : ''}${limit ? ' limit ' + limit : ''}`;
    return [200, (await as(uid, sql, params)).rows];
  }

  async function storage(uid, req, path) {
    const m = path.match(/^\/storage\/v1\/object\/(sign\/)?([a-z0-9-]+)\/?(.*)$/);
    if (!m) return [404, { statusCode: '404', error: 'not_found', message: 'Not found' }];
    const [, sign, bucket, name] = m;
    const objectName = decodeURIComponent(name);
    if (req.method() === 'POST' && sign) {
      const { rows } = await as(uid, 'select 1 from storage.objects where bucket_id = $1 and name = $2', [bucket, objectName]);
      return rows.length ? [200, { signedURL: `/object/sign/${bucket}/${name}?token=test` }] : [400, { statusCode: '404', error: 'not_found', message: 'Object not found' }];
    }
    if (req.method() === 'POST') {
      let body = req.postDataBuffer() || Buffer.alloc(0);
      let type = (req.headers()['content-type'] || '').split(';')[0];
      if (type === 'multipart/form-data') {
        // supabase-js sends a File as a form; storage reads the file part's own type, as here.
        const boundary = '--' + /boundary=([^;]+)/.exec(req.headers()['content-type'])[1];
        const part = body.toString('latin1').split(boundary).find((p) => /filename=/.test(p));
        const [head, ...rest] = part.split('\r\n\r\n');
        type = (/content-type:\s*([^\r\n;]+)/i.exec(head) || [])[1] || 'application/octet-stream';
        body = Buffer.from(rest.join('\r\n\r\n').replace(/\r\n$/, ''), 'latin1');
      }
      const { rows: [b] } = await db.query('select file_size_limit, allowed_mime_types from storage.buckets where id = $1', [bucket]);
      if (!b) return [400, { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }];
      if (b.file_size_limit && body.length > Number(b.file_size_limit)) return [400, { statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' }];
      if (b.allowed_mime_types && !b.allowed_mime_types.includes(type)) return [400, { statusCode: '415', error: 'invalid_mime_type', message: `mime type ${type} is not supported` }];
      try {
        await as(uid, `insert into storage.objects (bucket_id, name, metadata) values ($1, $2, $3)`, [bucket, objectName, JSON.stringify({ mimetype: type, size: body.length })]);
      } catch (e) { return [400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' }]; }
      return [200, { Key: `${bucket}/${objectName}`, Id: objectName }];
    }
    if (req.method() === 'DELETE') {
      const { prefixes = [] } = req.postDataJSON() || {};
      const { rows } = await as(uid, 'delete from storage.objects where bucket_id = $1 and name = any($2) returning name', [bucket, prefixes]);
      return [200, rows];
    }
    return [405, { message: 'method' }];
  }

  /** The handler for open({ backend }). */
  async function handle(r, req, u, cors) {
    const reply = (status, body) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const token = (req.headers().authorization || '').replace(/^Bearer\s+/i, '');
    const uid = claims(token).sub || null;
    try {
      if (u.pathname === '/auth/v1/token') {
        const body = req.postDataJSON() || {};
        const person = u.searchParams.get('grant_type') === 'refresh_token'
          ? byId(String(body.refresh_token).replace('refresh-', ''))
          : Object.values(PEOPLE).find((p) => p.email === body.email && body.password === PASSWORD);
        if (person && u.searchParams.get('grant_type') === 'password') level.set(person.id, 'aal1');
        return person ? reply(200, session(person)) : reply(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (u.pathname.startsWith('/auth/v1/factors')) {
        if (!uid) return reply(401, { msg: 'no user' });
        const mine = factors.get(uid) || [];
        const [, , , , id, step] = u.pathname.split('/');
        const verified = mine.filter((f) => f.status === 'verified').length;
        if (!id && req.method() === 'POST') {
          if (verified && level.get(uid) !== 'aal2') return reply(422, { code: 422, error_code: 'insufficient_aal', msg: 'AAL2 required to enroll a new factor' });
          const body = req.postDataJSON() || {};
          const f = { id: crypto.randomUUID(), friendly_name: body.friendly_name, factor_type: 'totp', status: 'unverified', created_at: new Date(at).toISOString(), updated_at: new Date(at).toISOString() };
          factors.set(uid, [...mine, f]);
          return reply(200, { id: f.id, type: 'totp', friendly_name: f.friendly_name, totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/x' } });
        }
        const f = mine.find((x) => x.id === id);
        if (!f) return reply(404, { code: 404, error_code: 'mfa_factor_not_found', msg: 'Factor not found' });
        if (req.method() === 'DELETE') {
          if (f.status === 'verified' && level.get(uid) !== 'aal2') return reply(422, { code: 422, error_code: 'insufficient_aal', msg: 'AAL2 required to unenroll a verified factor' });
          factors.set(uid, mine.filter((x) => x !== f));
          return reply(200, { id });
        }
        if (step === 'challenge') return reply(200, { id: crypto.randomUUID(), type: 'totp', expires_at: Math.floor(at / 1000) + 300 });
        if (step === 'verify') {
          if ((req.postDataJSON() || {}).code !== MFA_CODE) return reply(422, { code: 422, error_code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered' });
          f.status = 'verified';
          level.set(uid, 'aal2');
          return reply(200, session(byId(uid)));
        }
      }
      if (u.pathname === '/auth/v1/user' && req.method() === 'PUT' && uid && (req.postDataJSON() || {}).password) {
        if ((factors.get(uid) || []).some((f) => f.status === 'verified') && level.get(uid) !== 'aal2') {
          return reply(401, { code: 401, error_code: 'insufficient_aal', msg: 'AAL2 session is required to update email or password when MFA is enabled.' });
        }
        newPasswords.push(uid);
      }
      if (u.pathname === '/auth/v1/user' && req.method() === 'PUT' && uid && (req.postDataJSON() || {}).data) metadata.set(uid, { ...metadata.get(uid), ...req.postDataJSON().data });
      if (u.pathname === '/auth/v1/user') return uid ? reply(200, user(byId(uid))) : reply(401, { msg: 'no user' });
      if (u.pathname === '/auth/v1/logout') return r.fulfill({ status: 204, headers: cors });
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const [status, body] = await rpc(uid, u.pathname.slice('/rest/v1/rpc/'.length), req.postDataJSON() || {});
        return reply(status, body);
      }
      if (u.pathname.startsWith('/rest/v1/')) {
        if (req.method() !== 'GET' && req.method() !== 'HEAD') return reply(401, { code: '42501', message: 'permission denied', hint: null, details: null });
        const [status, rows] = await select(uid, u.pathname.slice('/rest/v1/'.length), u.searchParams);
        const single = /vnd\.pgrst\.object/.test(req.headers().accept || '');
        if (single && status === 200) return rows.length === 1 ? reply(200, rows[0]) : reply(406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' });
        return reply(status, rows);
      }
      // A public bucket's file, as an <img> loads it: only files in a public bucket, with no sign-in (as Supabase serves them).
      if (u.pathname.startsWith('/storage/v1/object/public/')) {
        const [bucket, ...rest] = u.pathname.slice('/storage/v1/object/public/'.length).split('/');
        const { rows } = await db.query('select o.metadata from storage.objects o join storage.buckets b on b.id = o.bucket_id where b.public and o.bucket_id = $1 and o.name = $2', [bucket, decodeURIComponent(rest.join('/'))]);
        if (!rows.length) return reply(400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
        return r.fulfill({ status: 200, headers: cors, contentType: (rows[0].metadata && rows[0].metadata.mimetype) || 'image/png', body: PIXEL });
      }
      if (u.pathname.startsWith('/storage/v1/')) { const [status, body] = await storage(uid, req, u.pathname); return reply(status, body); }
      // The short-link helper (supabase/functions/tiktok-link, tested in tests/db): one short link is known here.
      if (u.pathname === '/functions/v1/tiktok-link') return !uid ? reply(401, { error: 'Please sign in first.', code: 'SIGN_IN' })
        : /\/ZMknown\/?$/.test((req.postDataJSON() || {}).url || '') ? reply(200, { url: 'https://www.tiktok.com/@career.tips/video/7300000000000000001' }) : reply(400, { error: 'TikTok does not know that short link.', code: 'NOT_FOUND' });
      if (u.pathname.startsWith('/functions/v1/')) return reply(503, { error: 'Online payment is not set up yet.' });
      return reply(404, { message: 'not handled by the test backend' });
    } catch (e) {
      return reply(pgStatus(e), pgError(e));
    }
  }

  /** As the server (no row security), for test set-up and checks. */
  const sql = async (query, params) => (await db.query(query, params)).rows;
  /** Where the link in a password reset email leads for this person: a new sign-in without a code. */
  const resetLink = (p) => { level.set(p.id, 'aal1'); const s = session(p);
    return `/#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=3600&refresh_token=${s.refresh_token}&token_type=bearer&type=recovery`; };
  return { db, handle, sql, as, newPasswords, resetLink, rpc: async (uid, fn, args) => { const [s, b] = await rpc(uid, fn, args); if (s !== 200) throw new Error(JSON.stringify(b)); return b; } };
}
