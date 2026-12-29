// Drawings: every one that a page asks for is in the set at the end of index.html, and the big scenes are the ones scripts/scenes.mjs draws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defs, scenes } from '../../scripts/scenes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const code = ['index.html', 'interview-prep.js', 'js/ghj-dashboards.js', ...readdirSync(path.join(ROOT, 'ui')).filter((f) => f.endsWith('.tsx')).map((f) => 'ui/' + f)].map(read).join('\n');

test('every drawing that is used is in the set, and every big scene is used', () => {
  const set = new Set([...html.matchAll(/<symbol id="art-(\w+)"/g)].map((m) => m[1]));
  const used = new Set([...code.matchAll(/#art-(\w+)"/g), ...code.matchAll(/ghjArt\('(\w+)'/g), ...code.matchAll(/<Art name="(\w+)"/g)].map((m) => m[1]));
  assert.ok(used.size > 18);
  assert.deepEqual([...used].filter((n) => !set.has(n)), []);
  assert.deepEqual(Object.keys(scenes).filter((n) => !used.has(n)), []);
});

test('the scenes in index.html are up to date (node scripts/scenes.mjs)', () => {
  assert.ok(html.includes(defs));
});
