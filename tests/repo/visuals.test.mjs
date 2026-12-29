// The mascot drawings: every one that a page asks for exists, every one is used, and the files are the ones scripts/scenes.mjs draws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { files } from '../../scripts/scenes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const code = ['index.html', 'interview-prep.js', 'js/ghj-dashboards.js', 'js/ghj-direct.js', ...readdirSync(path.join(ROOT, 'ui')).filter((f) => f.endsWith('.tsx')).map((f) => 'ui/' + f)].map(read).join('\n');

test('the drawings are up to date (node scripts/scenes.mjs)', () => {
  assert.deepEqual(readdirSync(path.join(ROOT, 'assets/mascot')).sort(), Object.keys(files).sort());
  for (const [name, svg] of Object.entries(files)) assert.ok(read('assets/mascot/' + name) === svg, name);
});

test('every drawing that is used exists, and every drawing is used', () => {
  const used = new Set([...code.matchAll(/assets\/mascot\/(\w+)\.svg/g), ...code.matchAll(/ghjArt\('(\w+)'/g), ...code.matchAll(/<Art name="(\w+)"/g)].map((m) => m[1]));
  for (const tag of code.match(/<Art name=\{[^}]*\}/g) || []) for (const m of tag.matchAll(/[?:] '(\w+)'/g)) used.add(m[1]);
  assert.deepEqual([...used].sort(), Object.keys(files).map((f) => f.slice(0, -4)).sort());
});

test('each drawing is a small, safe file that stands still for people who ask for less movement', () => {
  for (const [name, svg] of Object.entries(files)) {
    assert.ok(svg.length < 32 * 1024, name + ' is too large');
    assert.doesNotMatch(svg, /<script|<image|href=|NaN|undefined|infinite/, name);
    assert.match(svg, /@media\(prefers-reduced-motion:no-preference\)\{\.blink/, name);
    assert.doesNotMatch(svg.split('@media')[0], /animation/, name);
  }
});
