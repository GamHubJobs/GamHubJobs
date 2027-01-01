// Opens the development build (dist-dev/, from `npm run build:dev`) at http://localhost:5173, on this computer only.
// Like Vercel, any page address that is not a file (/dashboard, /job/<id>) gets index.html.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(process.env.GHJ_SERVE_DIR || 'dist-dev');
const PORT = Number(process.env.PORT || 5173);
const TYPES = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json' };

// The live site's security headers, so that something they would block is noticed here; the database is the development one.
const HEADERS = Object.fromEntries(JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers
  .find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value.replace(/[a-z0-9]{20}\.supabase\.co/g, '*.supabase.co')]));

if (!existsSync(path.join(DIR, 'index.html'))) {
  console.error('There is no development build yet. Run: npm run build:dev');
  process.exit(1);
}

const server = createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { pathname = '/'; }
  let file = path.resolve(DIR, '.' + pathname);
  if (file !== DIR && !file.startsWith(DIR + path.sep)) file = DIR; // never outside dist-dev
  if (!existsSync(file) || !statSync(file).isFile()) {
    if (/^\/(assets|_vercel)\//.test(pathname)) return res.writeHead(404).end();
    file = path.join(DIR, 'index.html');
  }
  res.writeHead(200, { ...HEADERS, 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Development site: http://localhost:${server.address().port}  (press Ctrl+C to stop)`);
});
