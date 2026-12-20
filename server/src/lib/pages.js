// What search engines and link previews (WhatsApp, Facebook) read: they look at the page as it is sent,
// before the web app runs. Also the sitemap, and the addresses of the earlier website.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import { Company, Job } from '../models/index.js';
import { isOpen, liveFilter, openJobFilter, publicJob } from './helpers.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (s, max = 200) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : t; };
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c'); // so that no text can close the script element

const NAME = 'GamHub Jobs';
const PAGES = {
  '/': ['', 'Find work in The Gambia. Browse open jobs, build your CV, write cover letters and apply online.'],
  '/jobs': ['Jobs in The Gambia', 'Open jobs across The Gambia. Search by field, place and job type.'],
  '/companies': ['Companies in The Gambia', 'Employers in The Gambia and their open jobs.'],
  '/job-match': ['Find jobs that fit you', 'Tell us your skills and what you are looking for, and see which open jobs in The Gambia fit best.'],
  '/cv-builder': ['Free CV Builder', 'Build a professional CV for free and download it as a PDF.'],
  '/cover-letter': ['Free cover letters', 'Write a cover letter for the job you want.'],
  '/career-guide': ['Career guide', 'Explore careers, follow a roadmap, find your skills gaps and get practical advice for The Gambia.'],
  '/privacy': ['Privacy policy', 'What GamHub Jobs keeps about you, and your choices.'],
  '/terms': ['Terms of service', 'The rules for using GamHub Jobs.'],
};
const IN_SITEMAP = ['/', '/jobs', '/companies', '/job-match', '/cv-builder', '/cover-letter', '/career-guide'];
// Real pages that are for one person, or that should not be found by search.
const PRIVATE = /^\/(talent(\/[^/]+)?|sign-in|sign-up|forgot-password|reset-password|verify-email|account|saved-jobs|candidate|cover-letter\/[^/]+|employer(\/post|\/jobs\/[^/]+(\/edit)?)?|admin(\/jobs\/[^/]+)?)$/;

const TYPE = { 'Full-Time': 'FULL_TIME', 'Part-Time': 'PART_TIME', Contract: 'CONTRACTOR', Internship: 'INTERN' };
const place = (location) => ({ '@type': 'PostalAddress', addressLocality: location?.split(',')[0].trim() || undefined, addressCountry: 'GM' });
const day = (d) => d.toISOString().slice(0, 10);
/** Google for Jobs. The salary is free text here, so it is left out: a wrong number is worse than none. */
const jobData = (j) => ({
  '@context': 'https://schema.org/', '@type': 'JobPosting', title: j.title, url: `${config.appUrl}/job/${j.slug}`,
  description: [j.description, j.requirements && `Requirements:\n${j.requirements}`, j.perks && `Benefits:\n${j.perks}`].filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''),
  identifier: { '@type': 'PropertyValue', name: NAME, value: j.slug }, datePosted: day(j.approvedAt),
  ...(j.deadline && { validThrough: `${day(j.deadline)}T23:59:59Z` }),
  employmentType: TYPE[j.type] ?? 'OTHER', hiringOrganization: { '@type': 'Organization', name: j.companyName, ...(j.logoUrl && { logo: j.logoUrl }) },
  jobLocation: { '@type': 'Place', address: place(j.location) }, directApply: !!j.owner,
  ...(j.type === 'Remote' && { jobLocationType: 'TELECOMMUTE', applicantLocationRequirements: { '@type': 'Country', name: 'The Gambia' } }),
});

async function describe(path) {
  const [, kind, slug] = path.match(/^\/(job|company)\/([^/]+)$/) ?? [];
  if (kind === 'job') {
    const j = await Job.findOne({ slug, ...publicJob });
    if (!j) return { status: 404 };
    const open = isOpen(j);
    const facts = [j.type, j.location, open && j.deadline && `apply by ${j.deadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`].filter(Boolean).join(', ');
    return { title: `${j.title} at ${j.companyName}`, description: short(`${open ? '' : 'This job is closed. '}${facts && `${facts}. `}${j.description}`), image: j.logoUrl, data: open && jobData(j) };
  }
  if (kind === 'company') {
    const c = await Company.findOne({ slug, ...liveFilter() });
    if (!c) return { status: 404 };
    return { title: `${c.name}: jobs and profile`, description: short(c.description || `${c.name} on ${NAME}.`), image: c.logoUrl,
      data: { '@context': 'https://schema.org/', '@type': 'Organization', name: c.name, url: c.website || `${config.appUrl}${path}`, ...(c.logoUrl && { logo: c.logoUrl }), address: place(c.location) } };
  }
  if (Object.hasOwn(PAGES, path)) return { title: PAGES[path][0], description: PAGES[path][1] };
  return PRIVATE.test(path) ? { hide: true } : { status: 404 };
}

/** Reads the built page once. The result makes the page for one address: { status, html }. */
export function pageMaker(dir) {
  const shell = readFileSync(join(dir, 'index.html'), 'utf8').replace(/\s*<meta name="description"[^>]*>/, '');
  return async (rawPath) => {
    let path = rawPath.replace(/\/+$/, '') || '/';
    try { path = decodeURIComponent(path); } catch { /* a broken address is simply not found */ }
    // If the database is away the app still opens and says so itself.
    const p = await describe(path).catch((err) => { console.error('[page]', err.name); return {}; });
    const title = p.title ? `${p.title} | ${NAME}` : NAME;
    const url = `${config.appUrl}${encodeURI(path)}`;
    const image = /^https:\/\//.test(p.image ?? '') ? p.image : `${config.appUrl}/favicon.png`;
    const head = [`<title>${esc(title)}</title>`];
    // The web app removes what is marked data-page when the visitor moves to another page.
    if (p.hide || p.status) head.push('<meta name="robots" content="noindex" data-page>');
    else if (p.description) {
      head.push(`<meta name="description" content="${esc(p.description)}">`, `<link rel="canonical" href="${esc(url)}" data-page>`, '<meta name="twitter:card" content="summary">');
      for (const [k, v] of Object.entries({ type: 'website', site_name: NAME, title, description: p.description, url, image })) head.push(`<meta property="og:${k}" content="${esc(v)}">`);
      if (p.data) head.push(`<script type="application/ld+json" data-page>${json(p.data)}</script>`);
    }
    return { status: p.status ?? 200, html: shell.replace(/<title>[^<]*<\/title>/, () => head.join('\n    ')) };
  };
}

export async function sitemap() {
  const [jobs, companies] = await Promise.all([Job.find(openJobFilter(), 'slug updatedAt').limit(20_000), Company.find(liveFilter(), 'slug updatedAt').limit(20_000)]);
  const row = (path, at) => `<url><loc>${esc(config.appUrl + path)}</loc>${at ? `<lastmod>${day(at)}</lastmod>` : ''}</url>`;
  const rows = [...IN_SITEMAP.map((p) => row(p)), ...jobs.map((j) => row(`/job/${encodeURIComponent(j.slug)}`, j.updatedAt)), ...companies.map((c) => row(`/company/${encodeURIComponent(c.slug)}`, c.updatedAt))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
}

const OLD = { '/job-search': '/jobs', '/talent-board': '/talent', '/smart-ai-search': '/job-match', '/post-a-job': '/employer/post', '/career-guidance': '/career-guide' };
/** Links to the earlier website keep working. Returns the new address, or null. */
export function newAddress(path, query) {
  const clean = path.replace(/\/+$/, '') || '/';
  if (Object.hasOwn(OLD, clean)) return OLD[clean];
  if (clean === '/') for (const [key, kind] of [['job', 'job'], ['company', 'company'], ['profile', 'talent']]) if (typeof query[key] === 'string' && query[key]) return `/${kind}/${encodeURIComponent(query[key])}`;
  return null;
}
