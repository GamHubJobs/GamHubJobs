// Prints every API address as a Markdown table, read from the route files themselves, so the list in
// docs/API.md cannot drift from the code. Run: npm run endpoints (in backend/), then paste the output.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');

// Which file and function serve each address prefix, from app.js.
const mounts = [...src('app.js').matchAll(/app\.use\('(\/api[^']*)', (\w+)\(/g)].map(([, base, fn]) => ({ base, fn }));
const fileOf = Object.fromEntries([...src('app.js').matchAll(/import \{ ([^}]+) \} from '\.\/routes\/([\w-]+)\.js'/g)]
  .flatMap(([, names, file]) => names.split(',').map((n) => [n.trim(), file])));

const WORDS = {
  requireUser: 'signed in', requireVerified: 'email confirmed', requireRecentCode: 'fresh two-step code',
  adminsOnly: 'administrators (or one setting up)', isOn: 'only when Google keys are set', setupAllowed: 'setup code or fresh code',
  checkRoom: 'room for another CV', readFile: 'file upload', contactLimit: 'rate limit (employers)',
};
function access(parts, groups) {
  const out = [];
  for (const p of parts) {
    const role = /requireRole\(([^)]*)\)/.exec(p);
    if (role) out.push(`role: ${role[1].replaceAll("'", '').replaceAll(', ', ' or ')}`);
    else if (/^\.\.\.(\w+)$/.test(p)) out.push(...access(groups[p.slice(3)] ?? [], groups));
    else if (/^limits\./.test(p)) out.push('rate limit');
    else { const name = p.split('.').pop(); if (WORDS[name]) out.push(WORDS[name]); }
  }
  return [...new Set(out)];
}

const rows = [];
for (const { base, fn } of mounts) {
  const file = fileOf[fn];
  if (!file) continue; // app.use for body limits, not routes
  const text = src(`routes/${file}.js`);
  const groups = Object.fromEntries([...text.matchAll(/const (\w+) = \[([^\]]+)\];/g)].map(([, n, list]) => [n, list.split(/,\s*(?![^()]*\))/).map((s) => s.trim())]));
  // The body of the function mounted here.
  const body = text.slice(text.indexOf(`export function ${fn}(`)).split(/\nexport function /)[0];
  const shared = [...body.matchAll(/r\.use\(([^)]*(?:\([^)]*\))?[^)]*)\);/g)].flatMap(([, a]) => a.split(/,\s*(?![^()]*\))/).map((s) => s.trim()));
  const loop = /for \(const kind of \[([^\]]+)\]\)/.exec(body);
  for (const [, method, path, args] of body.matchAll(/r\.(get|post|put|patch|delete)\((`[^`]*`|'[^']*'),\s*(.*)\);/g)) {
    const parts = args.split(/,\s*(?![^()]*\))/).map((s) => s.trim());
    const handler = parts.pop();
    const paths = path.startsWith('`') ? loop[1].split(',').map((k) => path.slice(1, -1).replace('${kind}', k.trim().replaceAll("'", ''))) : [path.slice(1, -1)];
    for (const p of paths) {
      const who = access([...shared, ...parts], groups);
      rows.push(`| ${method.toUpperCase()} | \`${(base + (p === '/' ? '' : p)) || '/'}\` | ${who.join(', ') || 'anyone'} | \`${handler.replace(/\(.*$/, '')}\` |`);
    }
  }
}
rows.push('| GET | `/api/health` | anyone | (app.js) |', '| POST | `/api/payments/webhook` | ModemPay\'s signature | `payments.webhook` |');
console.log(['| Method | Address | Who may call it | Controller |', '| --- | --- | --- | --- |', ...rows].join('\n'));
console.error(`${rows.length} addresses`);
