/* Lets files in src/site/ use code from the main website, so questions, templates and
   scoring rules live in one place while both versions exist.

   In JavaScript:   //#site script.js: h, PROFESSIONS, buildCVHTML
   In CSS:          a comment with: #site styles.css: cv-paper cv-name   (class name beginnings)

   Each named declaration is copied in at build time, and only those. The build stops if
   one is missing, so a rename on the website cannot silently break the app. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';

const siteFile = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));

export function pickDeclarations(code, names, file) {
  const found = new Map();
  for (const node of parseAst(code).body) {
    for (const d of node.type === 'VariableDeclaration' ? node.declarations : [node]) {
      if (names.includes(d.id?.name)) found.set(d.id.name, code.slice(node.start, node.end));
    }
  }
  const missing = names.filter((n) => !found.has(n));
  if (missing.length) throw new Error(`${file} no longer has: ${missing.join(', ')}`);
  return [...new Set(found.values())].join('\n');
}

/** Top-level rules, and phone rules written for the on-screen preview. */
export function pickRules(css, prefixes) {
  const wanted = (selector) => new RegExp(`^\\.(${prefixes.join('|')})`).test(selector) && !selector.includes('pdf-export');
  const out = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (let i = 0; i < text.length;) {
    const open = text.indexOf('{', i);
    if (open < 0) break;
    let end = open + 1;
    for (let depth = 1; depth && end < text.length; end++) depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
    const head = text.slice(i, open).trim();
    const body = text.slice(open + 1, end - 1);
    if (/^@media \(max-width/.test(head)) {
      const inner = body.match(/\.cv-wrapper \.cv-[^{}]*\{[^{}]*\}/g);
      if (inner) out.push(`${head} {\n${inner.join('\n')}\n}`);
    } else if (head.split(',').every((s) => wanted(s.trim()))) out.push(`${head} {${body}}`);
    i = end;
  }
  if (!out.length) throw new Error('No matching styles found');
  return out.join('\n');
}

export const siteCode = () => ({
  name: 'site-code',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]src[\\/]site[\\/]/.test(id)) return null;
    const fill = (pick) => (_, file, names) => {
      this.addWatchFile(siteFile(file));
      return pick(readFileSync(siteFile(file), 'utf8'), names.split(/[\s,]+/).filter(Boolean), file);
    };
    const next = code.replace(/^\/\/#site ([\w.-]+): (.+)$/gm, fill(pickDeclarations)).replace(/\/\*#site ([\w.-]+): ([^*]+)\*\//g, fill(pickRules));
    return next === code ? null : { code: next, map: null };
  },
});
