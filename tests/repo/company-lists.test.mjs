// The company form, the request form, the posting form and the filter on the Companies page must offer the same names:
// a company saved under a name the filter does not know can never be found with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const html = read('index.html');
const list = (id) => {
  const m = html.match(new RegExp('<select[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</select>'));
  assert.ok(m, id + ' is a list');
  return [...m[1].matchAll(/<option([^>]*)>([^<]*)/g)].filter((x) => !/value=""/.test(x[1])).map((x) => x[2].trim().replace(/&amp;/g, '&'));
};

test('forms and filters offer the same industries, places and professions, and every built-in company can be found', () => {
  for (const id of ['ac-industry', 'upd-co-field-industry', 'pj-industry']) assert.deepEqual(list(id), list('co-industry'), id);
  for (const id of ['ac-location', 'upd-co-field-location']) assert.deepEqual(list(id), list('co-location'), id);
  for (const id of ['tpp-category', 'upd-tal-field-category']) assert.deepEqual(list(id), list('tb-cat'), id);
  const box = vm.createContext({ window: {} });
  vm.runInContext(read('companies-data.js') + ';globalThis.out = companyListings', box);
  assert.ok(box.out.length > 5);
  for (const c of box.out) assert.ok(list('co-industry').includes(c.industry), c.name + ': ' + c.industry);
});
