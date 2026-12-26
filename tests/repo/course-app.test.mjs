// The course app copies functions out of the website's files by name when it is built (frontend/site-code.js).
// Removing or renaming one here stops that app from building, so it is caught here first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('every function the course app copies is still in the website', () => {
  const missing = []; let count = 0;
  for (const f of readdirSync(new URL('frontend/src/site/', root)).filter((n) => n.endsWith('.js'))) {
    for (const [, from, names] of read('frontend/src/site/' + f).matchAll(/^\/\/#site ([\w.-]+): (.+)$/gm)) {
      const code = read(from);
      for (const n of names.trim().split(/\s*,\s*/)) {
        count++;
        if (!new RegExp(`^(async )?(function|const|let|var) ${n.replace(/\$/g, '\\$')}\\b`, 'm').test(code)) missing.push(`${n} (${from}, used by ${f})`);
      }
    }
  }
  assert.ok(count > 50, 'names found: ' + count);
  assert.deepEqual(missing, []);
});
