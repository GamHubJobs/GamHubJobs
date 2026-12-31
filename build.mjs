// build.mjs — production build for GamHub Jobs
// Concatenates first-party JS/CSS in their existing load order, minifies,
// content-hashes the output, and rewrites index.html to reference only the
// hashed bundles. No behavior change: execution order and global scope are
// preserved exactly as the current <script>/<link> tags produce today.
//
// Run: npm run build   ->  output in ./dist

import { build, transform, transformSync } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
// `node build.mjs --dev` (npm run build:dev): the same site, pointed at the development Supabase project named in
// supabase/dev.env (never committed), written to dist-dev/ (never deployed). Without --dev, dev.env is never read.
const DEV = process.argv.includes('--dev');
const DIST = process.env.GHJ_BUILD_OUT ? path.resolve(process.env.GHJ_BUILD_OUT) : path.join(ROOT, DEV ? 'dist-dev' : 'dist'); // GHJ_BUILD_OUT: tests only
const ASSETS_OUT = path.join(DIST, 'assets');
const SITE_URL = 'https://www.gamhubjobs.com'; // keep in sync with seo-manager.js SITE_URL

// Exact current load order, taken from index.html. ghj-router.js and
// ghj-detail-nav.js must stay first — script.js/companies.js/talent-board.js
// call into GHJRouter/GHJDetailNav during their own init.
const JS_FILES = [
  'js/ghj-analytics.js',  // first: the files below record events through it
  'js/ghj-router.js',
  'js/ghj-detail-nav.js',
  'seo-manager.js',
  'companies-data.js',
  'job-listings-data.js',
  'job-documents.js',
  'script.js',
  'companies.js',
  'career-guide-data.js',
  'career-guide.js',
  'ghj-progress.js',
  'interview-bank.js',
  'interview-bank-tech.js',
  'interview-bank-business.js',
  'interview-bank-field.js',
  'interview-prep-data.js',
  'interview-prep.js',
  'interview-answer-methods.js',
  'career-paths-data.js',
  'career-hub.js',
  'js/auth.js',
  'js/ghj-tour-start.js',  // the "Show me how" buttons; the guides themselves are downloaded when one is opened
  'tour-system.js',
  'unlock-share-feature.js',
  'talent-board.js',
  'developer-data.js',
  'developer.js',
  'js/ghj-guided.js',     // "Answer a few questions to generate", on every form
  'smart-search.js',
  'theme-toggle.js',
  'update-request.js',
  'a11y.js',
  'js/ghj-platform.js',   // platform data layer (database/supabase/07–09)
  'js/ghj-dashboards.js', // /dashboard and /admin; adds to the submission flows above
  'js/ghj-research.js',   // the administrators' research report
  'js/ghj-direct.js',     // "Submit directly on GamHub Jobs" on Post a Job and Add Company (database/supabase/10)
  'js/ghj-documents.js',  // CV and cover letter pages: preview, PDF and print
  'motion.js',        // must stay last — wraps globals defined by the files above
];

// Parts most visits never use. They keep their place in index.html's <script> order, but the build puts each group in
// its own file, downloaded the first time one of its `stubs` is called (see lazyStubs). `now` answers a stub at once.
const LAZY = {
  career: {
    files: ['career-guide-data.js', 'career-guide.js', 'ghj-progress.js', 'career-paths-data.js', 'career-hub.js'],
    stubs: ['chInit', 'cgInit', 'chSetTab', 'cgShareResults'],
  },
  interview: {
    needs: 'career', // its saved progress (ghj-progress.js)
    files: ['interview-bank.js', 'interview-bank-tech.js', 'interview-bank-business.js', 'interview-bank-field.js',
      'interview-prep-data.js', 'interview-prep.js', 'interview-answer-methods.js'],
    stubs: ['ipInit', 'ipOpenForJob'],
    now: { ipPracticeButtonLabel: "'Practice interview'" },
  },
  tour: { files: ['tour-system.js'], stubs: [] },
  guided: { files: ['js/ghj-guided.js'], stubs: ['ghjGuide'] },
  research: { files: ['js/ghj-research.js'], stubs: ['ghjRenderResearch'] },
};
const LAZY_FILES = new Set(Object.values(LAZY).flatMap((g) => g.files));

function lazyStubs(names) {
  const logos = readdirSync(path.join(ROOT, 'assets/logos')).map((f) => f.replace(/\.\w+$/, ''));
  return `const GHJ_LOGOS = ${JSON.stringify(logos)};
const GHJ_CHUNKS = ${JSON.stringify(names)};
const _ghjChunks = {};
function ghjLoadChunk(name) {
  return _ghjChunks[name] || (_ghjChunks[name] = new Promise((ok, fail) => {
    const s = document.createElement('script');
    const gone = () => { clearTimeout(late); delete _ghjChunks[name]; s.remove(); document.dispatchEvent(new CustomEvent('ghj:chunkfailed', { detail: name })); toast('That part of the site did not load. Check your connection and try again.', 'error', 6000); fail(new Error('chunk ' + name)); };
    const late = setTimeout(gone, 45000);
    s.src = GHJ_CHUNKS[name]; s.onload = () => { clearTimeout(late); ok(); };
    s.onerror = gone;
    document.head.appendChild(s);
  }));
}
${Object.entries(LAZY).flatMap(([chunk, g]) => g.stubs.map((n) => `function ${n}() { const a = arguments; return ${g.needs ? `ghjLoadChunk('${g.needs}').then(() => ghjLoadChunk('${chunk}'))` : `ghjLoadChunk('${chunk}')`}.then(() => window.${n}.apply(window, a), () => {}); }`)).join('\n')}
${Object.values(LAZY).flatMap((g) => Object.entries(g.now || {})).map(([n, v]) => `function ${n}() { return ${v}; }`).join('\n')}
`;
}

const CSS_FILES = [
  'styles.css',
  'companies.css',
  'tour-system.css',
  'unlock-share.css',
  'talent-board.css',
  'job-documents.css',
  'smart-search.css',
  'career-guide.css',
  'interview-prep.css',
  'career-hub.css',
  'developer.css',
  'theme.css',
  'css/auth.css',
  'update-request.css',
  'css/platform.css',
  'css/discover.css',
  'motion.css',       // refines the styles above
  'css/documents.css', // CV and cover letter pages
  'css/ui.css',       // the design system (2026)
  'css/visuals.css',  // must stay last — drawings
];

// Third-party CDN tags stay exactly as-is — they're not ours to hide, and
// rewriting them buys nothing (their URLs are already public/versioned).
const KEEP_SCRIPT_TAGS = [
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js" integrity="sha384-Yv5O+t3uE3hunW8uyrbpPW3iw6/5/Y7HitWJBLgqfMoA36NogMmy+8wWZMpn3HWc" crossorigin="anonymous"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js" integrity="sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7" crossorigin="anonymous"></script>',
];

function hash8(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

/* The development project's address and public key, from supabase/dev.env. Refuses the live project and any secret
   key, so a development build can never point at real people's data or put a private key in a page. */
function readDevTarget() {
  const file = process.env.GHJ_DEV_ENV_FILE || path.join(ROOT, 'supabase', 'dev.env');
  const fail = (why) => { throw new Error(`Development build stopped: ${why}`); };
  if (!existsSync(file)) fail('supabase/dev.env is missing. Copy supabase/dev.env.example to supabase/dev.env and fill it in (database/supabase/DEVELOPMENT.md).');
  const vars = {};
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    vars[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
  }
  const url = (vars.GHJ_DEV_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = vars.GHJ_DEV_SUPABASE_PUBLIC_KEY || '';
  const config = readFileSync(path.join(ROOT, 'script.js'), 'utf8');
  const prodUrl = (/SUPABASE_URL:\s*'([^']+)'/.exec(config) || [])[1];
  const prodKey = (/SUPABASE_ANON_KEY:\s*'([^']+)'/.exec(config) || [])[1];
  if (!prodUrl || !prodKey) fail('could not find the live address and key in script.js.');
  const prodRef = new URL(prodUrl).hostname.split('.')[0];
  if (!url || !key) fail('GHJ_DEV_SUPABASE_URL and GHJ_DEV_SUPABASE_PUBLIC_KEY must both be filled in.');
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) {
    fail('GHJ_DEV_SUPABASE_URL is not a Supabase project address (https://<20 letters>.supabase.co).');
  }
  if (url.includes(prodRef) || key === prodKey) fail('that is the LIVE project. Use the development project.');
  if (/^sb_secret_/.test(key)) fail('that is a SECRET key. Use the publishable (or "anon") key; a secret key must never be in a page.');
  if (key.startsWith('eyJ')) {
    let claims = {};
    try { claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')); } catch { fail('the key is not readable.'); }
    if (claims.role !== 'anon') fail(`that key is "${claims.role}". Use the "anon" key; a service_role key must never be in a page.`);
    if (claims.ref === prodRef) fail('that key belongs to the LIVE project. Use the development project.');
  } else if (!/^sb_publishable_/.test(key)) {
    fail('GHJ_DEV_SUPABASE_PUBLIC_KEY is not a publishable or anon key.');
  }
  return { url, key, prodUrl, prodKey, prodRef };
}
let DEV_TARGET = null; // set at the start of main(), before anything is deleted

async function minify(code, loader) {
  return (await transform(code, { loader, minify: true, legalComments: 'none', target: ['es2019'] })).code;
}
function writeHashed(prefix, code, ext) {
  const name = `${prefix}.${hash8(code)}.min.${ext}`;
  mkdirSync(ASSETS_OUT, { recursive: true });
  writeFileSync(path.join(ASSETS_OUT, name), code);
  return name;
}

/* The TypeScript part of the interface (ui/). Small modules, each downloaded by the page that uses it. */
async function bundleUi() {
  const result = await build({
    entryPoints: [path.join(ROOT, 'ui/main.ts')], bundle: true, format: 'esm', splitting: true, minify: true,
    outdir: path.join(ASSETS_OUT, 'ui'), entryNames: '[name].[hash]', chunkNames: '[name].[hash]',
    target: ['es2020'], legalComments: 'none', metafile: true, tsconfig: path.join(ROOT, 'ui/tsconfig.json'),
  });
  const out = Object.entries(result.metafile.outputs).find(([, o]) => o.entryPoint && o.entryPoint.endsWith('ui/main.ts'));
  return path.basename(out[0]);
}

async function bundleJs() {
  // Join with `;\n` boundaries so a missing semicolon at the end of one
  // file can never merge with the next (classic ASI footgun when
  // concatenating independent scripts).
  const chunks = {};
  for (const [name, group] of Object.entries(LAZY)) {
    const code = await minify(group.files.map((f) => readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n'), 'js');
    chunks[name] = '/assets/' + writeHashed(`app.${name}`, code, 'js');
  }
  let combined = lazyStubs(chunks) + JS_FILES.filter((f) => !LAZY_FILES.has(f)).map((f) => readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
  if (DEV_TARGET) {
    combined = combined.split(DEV_TARGET.prodUrl).join(DEV_TARGET.url).split(DEV_TARGET.prodKey).join(DEV_TARGET.key);
    if (combined.includes(DEV_TARGET.prodRef)) throw new Error('Development build stopped: the live project is still named in the code.');
  }
  const tmpDir = mkdtempSync(path.join(tmpdir(), 'ghj-build-')); // one per build, so two builds never collide
  const tmp = path.join(tmpDir, 'bundle.js');
  writeFileSync(tmp, combined);

  const result = await build({
    entryPoints: [tmp],
    bundle: false, // plain concatenation, not module resolution — these are global-scope scripts
    minify: true,
    legalComments: 'none',
    write: false,
    target: ['es2019'],
  });
  rmSync(tmpDir, { recursive: true, force: true });

  const code = result.outputFiles[0].contents;
  const name = `app.${hash8(code)}.min.js`;
  mkdirSync(ASSETS_OUT, { recursive: true });
  writeFileSync(path.join(ASSETS_OUT, name), code);
  return name;
}

async function bundleCss() {
  const combined = CSS_FILES.map((f) => readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const tmpDir = mkdtempSync(path.join(tmpdir(), 'ghj-build-'));
  const tmp = path.join(tmpDir, 'bundle.css');
  writeFileSync(tmp, combined);

  const result = await build({
    entryPoints: [tmp],
    bundle: false,
    minify: true,
    write: false,
  });
  rmSync(tmpDir, { recursive: true, force: true });

  const code = result.outputFiles[0].contents;
  const name = `app.${hash8(code)}.min.css`;
  mkdirSync(ASSETS_OUT, { recursive: true });
  writeFileSync(path.join(ASSETS_OUT, name), code);
  return name;
}

// Minifies the handful of small inline <script> blocks (theme-init stub,
// Vercel Analytics stub, GA4 consent setup) in place. These have no `src`
// attribute so esbuild's file-based bundling doesn't touch them; without
// this they'd ship to production with their original comments intact,
// including a couple that name script.js by way of explanation.
function minifyInlineScripts(html) {
  return html.replace(/<script>([\s\S]*?)<\/script>/g, (full, body) => {
    const { code } = transformSync(body, { minify: true, legalComments: 'none', loader: 'js' });
    return `<script>${code.trim()}</script>`;
  });
}

function rewriteHtml(jsName, cssName, uiName) {
  let html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // Strip the individual first-party <link rel="stylesheet"> tags. Tolerate
  // an optional leading "/" so this keeps matching whether index.html's
  // source tags are written relative ("styles.css") or root-relative
  // ("/styles.css") — both are valid in source; only the final bundled
  // reference below has to be root-relative.
  for (const f of CSS_FILES) {
    const re = new RegExp(`\\s*<link rel="stylesheet" href="/?${f.replace('/', '\\/')}">\\n?`, 'g');
    html = html.replace(re, '');
  }
  // Insert one hashed CSS tag right before </head> (position doesn't
  // matter functionally since order is now baked into the bundle itself).
  // Root-relative (leading "/") so it still resolves correctly from a
  // deep-link path like /job/<id>, where a bare "assets/..." reference
  // would resolve to /job/assets/... instead and get caught by the
  // vercel.json catch-all rewrite.
  html = html.replace(
    /<link rel="icon" type="image\/png" href="\/?favicon\.png">/,
    `<link rel="icon" type="image/png" href="/favicon.png">\n<link rel="stylesheet" href="/assets/${cssName}">`
  );

  // Strip the individual first-party <script src> tags (optional leading "/",
  // same reasoning as the CSS strip above).
  for (const f of JS_FILES) {
    const re = new RegExp(`\\s*<script src="/?${f.replace('/', '\\/')}" defer><\\/script>\\n?`, 'g');
    html = html.replace(re, '');
  }
  // Insert one hashed, deferred bundle in the same slot the scripts used to
  // occupy. Root-relative for the same deep-link reason as the CSS tag above.
  const anchor = KEEP_SCRIPT_TAGS[1]; // supabase CDN tag, which sits right above the script block
  html = html.replace(anchor, `${anchor}\n<script src="/assets/${jsName}" defer></script>\n<script type="module" src="/assets/ui/${uiName}"></script>`);

  // Strip HTML comments. Several are maintainer notes that name internal
  // files directly (e.g. "used by tour-system.js") — harmless to the app,
  // but visible in View Source, so they go too. Verified no inline
  // <script> block in this file contains a literal "<!--"/"-->" sequence,
  // so a plain non-greedy strip can't corrupt any script contents.
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  html = minifyInlineScripts(html);

  if (DEV_TARGET) {
    // Never indexed, and impossible to mistake for the real site.
    html = html.replace(/<head>/i, '<head>\n<meta name="robots" content="noindex,nofollow">');
    html = html.replace(/<\/body>/i, '<div id="ghj-dev-badge" style="position:fixed;left:8px;bottom:8px;z-index:2147483647;'
      + 'background:#b45309;color:#fff;font:600 12px/1.6 system-ui,sans-serif;padding:2px 8px;border-radius:4px;pointer-events:none">'
      + 'DEVELOPMENT \u2013 test data only</div>\n</body>');
    if (html.includes(DEV_TARGET.prodRef)) throw new Error('Development build stopped: the live project is still named in the page.');
  }

  writeFileSync(path.join(DIST, 'index.html'), html);
}

// ── SEO maintenance: sitemap.xml + robots.txt ──────────────────────
// Reads the live jobListings/companyListings arrays straight out of
// job-listings-data.js / companies-data.js (via a sandboxed vm, since
// they're plain global-scope scripts, not modules) so the sitemap can
// never drift out of sync with what Bamba actually edits in those
// files — no separate list to hand-maintain.
//
// Lists the homepage, the career guidance page, and the canonical /job/<id>
// and /company/<id> pages. Jobs past their deadline are left out, so the
// sitemap is only as fresh as the last build.
function readDataArrays() {
  let captured = null;
  const ctx = { __capture: (jobs, open, companyListings) => { captured = { jobs, open, companyListings }; } };
  vm.createContext(ctx);
  const src = [
    readFileSync(path.join(ROOT, 'companies-data.js'), 'utf8'),
    readFileSync(path.join(ROOT, 'job-listings-data.js'), 'utf8'),
    '__capture(JOB_LISTINGS, ghjOpenJobs(), companyListings);',
  ].join('\n');
  vm.runInContext(src, ctx);
  return captured;
}

// Stops a bad edit from being deployed: a job whose companyId has no entry in
// companies-data.js, and no `company` of its own, shows a blank employer.
function checkListings({ jobs }) {
  const problems = [];
  const seen = new Set();
  for (const j of jobs) {
    if (!j.id || seen.has(j.id)) problems.push(`duplicate or missing id: ${j.id}`);
    seen.add(j.id);
    if (!j.company) problems.push(`${j.id}: no company name (unknown companyId "${j.companyId}")`);
    if (!j.title || !j.description) problems.push(`${j.id}: title and description are required`);
    if (j.deadline && !/^\d{1,2} [A-Z][a-z]{2} \d{4}$/.test(j.deadline)) problems.push(`${j.id}: deadline must look like "05 Jan 2027"`);
  }
  if (problems.length) throw new Error('job-listings-data.js needs fixing:\n  ' + problems.join('\n  '));
}

function xmlEsc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
}

/* Approved jobs from the database (database/supabase/07–09), read with the public key the page itself uses.
   Only when GHJ_SITEMAP_FROM_DB=1 (set it in Vercel), so local builds and tests never call the real project.
   Never fails the build: if Supabase cannot be reached, the sitemap has the static listings only. */
async function readDatabaseJobs() {
  if (process.env.GHJ_SITEMAP_FROM_DB !== '1') return [];
  const config = readFileSync(path.join(ROOT, 'script.js'), 'utf8');
  const url = process.env.GHJ_SUPABASE_URL || (/SUPABASE_URL:\s*'([^']+)'/.exec(config) || [])[1];
  const key = (/SUPABASE_ANON_KEY:\s*'([^']+)'/.exec(config) || [])[1];
  try {
    const q = 'select=slug,deadline,expires_at,updated_at&approved=eq.true&rejected=eq.false&closed_at=is.null&slug=not.is.null&order=id&limit=1000';
    const all = [];
    for (let offset = 0; offset < 50000; offset += 1000) { // Supabase answers with 1,000 rows at most; a sitemap holds 50,000 addresses
      const res = await fetch(`${url}/rest/v1/jobs?${q}&offset=${offset}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = await res.json();
      all.push(...page);
      if (page.length < 1000) break;
    }
    const today = new Date().toISOString().slice(0, 10);
    const rows = all.filter((j) => /^[a-z0-9-]+$/.test(j.slug || '')
      && (!j.deadline || j.deadline >= today) && (!j.expires_at || j.expires_at > new Date().toISOString()));
    console.log(`  sitemap: ${rows.length} database job(s) added`);
    return rows;
  } catch (err) {
    console.warn(`  sitemap: database jobs left out (${err.message}); static listings only`);
    return [];
  }
}

function buildSitemap({ open, companyListings }, dbJobs = []) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
    ...['/job-search', '/discover', '/companies', '/talent-board', '/post-a-job', '/cv-builder', '/cover-letter', '/smart-ai-search', '/add-company', '/post-my-profile']
      .map(p => ({ loc: SITE_URL + p, changefreq: 'weekly', priority: '0.7', lastmod: today })),
    { loc: `${SITE_URL}/career-guidance`, changefreq: 'monthly', priority: '0.5', lastmod: today },
    ...['/privacy', '/terms'].map(p => ({ loc: SITE_URL + p, changefreq: 'yearly', priority: '0.2', lastmod: today })),
    ...open.map(j => ({
      loc: `${SITE_URL}/job/${encodeURIComponent(j.id)}`,
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: today,
    })),
    ...dbJobs.filter(j => !open.some(o => String(o.id) === j.slug)).map(j => ({
      loc: `${SITE_URL}/job/${encodeURIComponent(j.slug)}`,
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: (j.updated_at || '').slice(0, 10) || today,
    })),
    ...companyListings.map(c => ({
      loc: `${SITE_URL}/company/${encodeURIComponent(c.id)}`,
      changefreq: 'monthly',
      priority: '0.6',
      lastmod: today,
    })),
  ];
  const body = urls.map(u =>
    `  <url>\n    <loc>${xmlEsc(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function buildRobots() {
  return `User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /admin\nDisallow: /account\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

async function main() {
  if (DEV) DEV_TARGET = readDevTarget();
  const data = readDataArrays();
  checkListings(data);

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  const [jsName, cssName, uiName] = await Promise.all([bundleJs(), bundleCss(), bundleUi()]);
  rewriteHtml(jsName, cssName, uiName);

  // Copy everything else untouched: the browser icons, vercel.json, and the assets/
  // folder (avatar/logo images referenced by path at runtime).
  for (const f of ['favicon.ico', 'favicon.svg', 'favicon.png', 'apple-touch-icon.png', 'site.webmanifest']) cpSync(path.join(ROOT, f), path.join(DIST, f));
  if (existsSync(path.join(ROOT, 'vercel.json'))) {
    cpSync(path.join(ROOT, 'vercel.json'), path.join(DIST, 'vercel.json'));
  }
  cpSync(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true });

  // Regenerate SEO files fresh on every build so they never go stale.
  writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(data, DEV ? [] : await readDatabaseJobs()));
  writeFileSync(path.join(DIST, 'robots.txt'), DEV ? 'User-agent: *\nDisallow: /\n' : buildRobots());

  console.log(DEV ? `Built for DEVELOPMENT (${DEV_TARGET.url}) into ${path.relative(ROOT, DIST) || DIST}:` : 'Built:');
  console.log('  dist/index.html');
  console.log(`  dist/assets/${jsName}`);
  console.log(`  dist/assets/${cssName}`);
  console.log(`  dist/assets/ui/${uiName}`);
  console.log('  dist/sitemap.xml');
  console.log('  dist/robots.txt');
}

main().catch((err) => {
  console.error(String(err.message || '').startsWith('Development build stopped') ? err.message : err);
  process.exit(1);
});
