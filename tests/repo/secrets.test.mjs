// Stops secrets from being committed. Reports the file and the kind of secret, never its value.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
// New files count too, unless they are ignored.
const files = git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter((f) => f && !/\.(png|jpe?g|ico|woff2?)$|package-lock\.json$/.test(f));
const KINDS = {
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'payment key': /\bsk_(live|test)_[A-Za-z0-9]{8,}/, 'AWS key': /\bAKIA[0-9A-Z]{16}\b/,
  'GitHub token': /\bgh[pousr]_[A-Za-z0-9]{30,}/, 'Google key': /\bAIza[\w-]{30,}/, 'Supabase secret key': /\bsb_secret_\w{10,}/,
  'address with a password': /\b(mongodb(\+srv)?|smtps?|postgres(ql)?):\/\/[^\s:/@'"`]+:(?!made-up-|password@|PASSWORD@)[^\s@'"`]+@/,
};
const jwtRole = (token) => { try { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).role; } catch { return 'unreadable'; } };

test('no tracked file holds a secret', () => {
  const found = [];
  for (const file of files) {
    let text; try { text = readFileSync(`${root}/${file}`, 'utf8'); } catch { continue; } // deleted but not committed yet
    for (const [kind, pattern] of Object.entries(KINDS)) if (pattern.test(text)) found.push(`${file}: ${kind}`);
    // The "anon" key is meant to be public. Any other Supabase key is not.
    for (const [token] of text.matchAll(/eyJ[\w-]+\.eyJ[\w-]+/g)) if (jwtRole(token) !== 'anon') found.push(`${file}: Supabase key that is not the public one`);
  }
  assert.deepEqual(found, []);
});

test('settings files are ignored by git, and only the example is tracked', () => {
  assert.deepEqual(files.filter((f) => /(^|\/)\.env/.test(f)), ['backend/.env.example']);
  for (const f of ['.env', 'backend/.env', 'backend/.env.staging', 'backend/.env.production', 'frontend/.env.local', 'backend/key.pem', 'backup.dump']) {
    assert.doesNotThrow(() => git('check-ignore', '-q', f), f);
  }
});
