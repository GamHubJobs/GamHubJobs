// Brings the members of the earlier website over. The list comes from database/supabase/06_export_members.sql,
// saved as JSON or CSV outside this repository: it is personal data.
//   npm run import-members -- FILE            shows what would happen, changes nothing
//   npm run import-members -- FILE --write    does it. Safe to repeat: an account that exists is left alone
// Passwords do not come along. Members use "Continue with Google", or "Forgot your password?" once.
import { readFileSync } from 'node:fs';
import { assertConfig, config, databaseProblems } from '../config.js';
import { connect, disconnect } from '../db.js';
import { hashPassword, newToken } from '../lib/crypto.js';
import { isDuplicate } from '../lib/errors.js';
import { audit } from '../lib/helpers.js';
import { schemas } from '../lib/validate.js';
import { User } from '../models/index.js';

/** Reads CSV with quoted fields, as Supabase writes it. */
export function readCsv(text) {
  const rows = [[]]; let field = ''; let quoted = false;
  const s = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') field += c; else if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') { rows.at(-1).push(field); field = ''; if (c === '\n') rows.push([]); }
    else field += c;
  }
  if (field || rows.at(-1).length) rows.at(-1).push(field);
  const [head, ...body] = rows.filter((r) => r.length && r.some(Boolean));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const yes = (v) => v === true || /^(true|t|1)$/i.test(v);

export async function importMembers(rows, { write = false } = {}) {
  const result = { members: rows.length, added: 0, already: 0, unconfirmed: 0, administrators: 0, invalid: 0 };
  for (const row of rows) {
    const email = schemas.emailOnly.safeParse({ email: row.email }).data?.email;
    if (!email) { result.invalid++; continue; }
    if (!yes(row.confirmed)) { result.unconfirmed++; continue; } // nobody showed that this address is theirs
    if (row.role === 'admin') { result.administrators++; continue; } // only make-admin makes administrators
    if (await User.exists({ email })) { result.already++; continue; }
    if (write) {
      const joined = new Date(row.created_at);
      const phone = schemas.updateAccount.safeParse({ phone: String(row.phone ?? '').replace(/[\s()-]/g, '') }).data?.phone ?? '';
      const user = new User({ email, name: String(row.name || email.split('@')[0]).trim().slice(0, 100), phone, role: 'candidate', emailVerifiedAt: new Date(),
        passwordHash: await hashPassword(newToken()), createdAt: Number.isNaN(joined.getTime()) ? new Date() : joined });
      try { await user.save(); } catch (err) { if (isDuplicate(err)) { result.already++; continue; } throw err; }
      await audit(null, 'account.import', user);
    }
    result.added++;
  }
  return result;
}

if (import.meta.main) {
  const [file, option] = process.argv.slice(2);
  if (!file || (option && option !== '--write')) { console.error('usage: npm run import-members -- FILE [--write]'); process.exit(1); }
  const text = readFileSync(file, 'utf8');
  const rows = /^\s*\[/.test(text) ? JSON.parse(text) : readCsv(text);
  if (!rows.length || !('email' in rows[0]) || !('confirmed' in rows[0])) { console.error('This does not look like the member list. It needs the columns email and confirmed.'); process.exit(1); }
  assertConfig(config, databaseProblems);
  await connect(config.mongoUri);
  // Counts only, so no address ends up in a log.
  console.log(await importMembers(rows, { write: option === '--write' }));
  if (!option) console.log('Nothing was changed. Add --write to do it.');
  await disconnect();
}
