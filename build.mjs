// build.mjs — production build for GamHub Jobs
// Concatenates first-party JS/CSS in their existing load order, minifies,
// content-hashes the output, and rewrites index.html to reference only the
// hashed bundles. No behavior change: execution order and global scope are
// preserved exactly as the current <script>/<link> tags produce today.
//
// Run: npm run build   ->  output in ./dist

import { build, transformSync } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, readFileSync, writeFileSync, cpSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const ASSETS_OUT = path.join(DIST, 'assets');

// Exact current load order, taken from index.html.
const JS_FILES = [
  'companies-data.js',
  'job-listings-data.js',
  'script.js',
  'companies.js',
  'career-guide-data.js',
  'career-guide.js',
  'js/auth.js',
  'tour-system.js',
  'unlock-share-feature.js',
  'talent-board-data.js',
  'talent-board.js',
  'job-post-helpers.js',
  'smart-search.js',
  'theme-toggle.js',
];

const CSS_FILES = [
  'styles.css',
  'companies.css',
  'tour-system.css',
  'unlock-share.css',
  'talent-board.css',
  'smart-search.css',
  'career-guide.css',
  'theme.css',
  'css/auth.css',
];

// Third-party CDN tags stay exactly as-is — they're not ours to hide, and
// rewriting them buys nothing (their URLs are already public/versioned).
const KEEP_SCRIPT_TAGS = [
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>',
];

function hash8(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

async function bundleJs() {
  // Join with `;\n` boundaries so a missing semicolon at the end of one
  // file can never merge with the next (classic ASI footgun when
  // concatenating independent scripts).
  const combined = JS_FILES.map((f) => readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
  const tmp = path.join(ROOT, '.build-tmp.js');
  writeFileSync(tmp, combined);

  const result = await build({
    entryPoints: [tmp],
    bundle: false, // plain concatenation, not module resolution — these are global-scope scripts
    minify: true,
    legalComments: 'none',
    write: false,
    target: ['es2019'],
  });
  rmSync(tmp);

  const code = result.outputFiles[0].contents;
  const name = `app.${hash8(code)}.min.js`;
  mkdirSync(ASSETS_OUT, { recursive: true });
  writeFileSync(path.join(ASSETS_OUT, name), code);
  return name;
}

async function bundleCss() {
  const combined = CSS_FILES.map((f) => readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const tmp = path.join(ROOT, '.build-tmp.css');
  writeFileSync(tmp, combined);

  const result = await build({
    entryPoints: [tmp],
    bundle: false,
    minify: true,
    write: false,
  });
  rmSync(tmp);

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

function rewriteHtml(jsName, cssName) {
  let html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // Strip the individual first-party <link rel="stylesheet"> tags.
  for (const f of CSS_FILES) {
    const re = new RegExp(`\\s*<link rel="stylesheet" href="${f.replace('/', '\\/')}">\\n?`, 'g');
    html = html.replace(re, '');
  }
  // Insert one hashed CSS tag right before </head> (position doesn't
  // matter functionally since order is now baked into the bundle itself).
  html = html.replace(
    '<link rel="icon" type="image/png" href="favicon.png">',
    `<link rel="icon" type="image/png" href="favicon.png">\n<link rel="stylesheet" href="assets/${cssName}">`
  );

  // Strip the individual first-party <script src> tags.
  for (const f of JS_FILES) {
    const re = new RegExp(`\\s*<script src="${f.replace('/', '\\/')}" defer><\\/script>\\n?`, 'g');
    html = html.replace(re, '');
  }
  // Insert one hashed, deferred bundle in the same slot the scripts used to occupy.
  const anchor = KEEP_SCRIPT_TAGS[1]; // supabase CDN tag, which sits right above the script block
  html = html.replace(anchor, `${anchor}\n<script src="assets/${jsName}" defer></script>`);

  // Strip HTML comments. Several are maintainer notes that name internal
  // files directly (e.g. "used by tour-system.js") — harmless to the app,
  // but visible in View Source, so they go too. Verified no inline
  // <script> block in this file contains a literal "<!--"/"-->" sequence,
  // so a plain non-greedy strip can't corrupt any script contents.
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  html = minifyInlineScripts(html);

  writeFileSync(path.join(DIST, 'index.html'), html);
}

async function main() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });

  const [jsName, cssName] = await Promise.all([bundleJs(), bundleCss()]);
  rewriteHtml(jsName, cssName);

  // Copy everything else untouched: favicon, vercel.json, and the assets/
  // folder (avatar/logo images referenced by path at runtime).
  cpSync(path.join(ROOT, 'favicon.png'), path.join(DIST, 'favicon.png'));
  if (existsSync(path.join(ROOT, 'vercel.json'))) {
    cpSync(path.join(ROOT, 'vercel.json'), path.join(DIST, 'vercel.json'));
  }
  cpSync(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true });

  console.log('Built:');
  console.log('  dist/index.html');
  console.log(`  dist/assets/${jsName}`);
  console.log(`  dist/assets/${cssName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
