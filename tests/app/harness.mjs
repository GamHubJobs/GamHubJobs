// Runs the new web app and API together in a real Chrome, with a temporary database.
import { after, before } from 'node:test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
export const SHOTS = root('tests/.artifacts/app');
export const URL_ = 'http://localhost:5180';
export const PASSWORD = 'test-password';
const running = []; let browser;

/** Starts a program and waits until it prints the given text. */
function start(args, cwd, text) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, MONGODB_URI: '', NODE_ENV: 'development' } });
  running.push(child);
  return new Promise((resolve, reject) => {
    let out = '';
    const read = (d) => { out += d; if (out.replace(/\x1b\[\d+m/g, '').includes(text)) resolve(); };
    child.stdout.on('data', read); child.stderr.on('data', read);
    child.on('exit', () => reject(new Error(`${args[0]} stopped:\n${out}`)));
  });
}
before(async () => {
  mkdirSync(SHOTS, { recursive: true });
  await Promise.all([start(['src/scripts/dev.js'], root('backend'), 'Temporary database ready'),
    start(['node_modules/vite/bin/vite.js', 'preview'], root('frontend'), 'localhost:5180')]);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
}, { timeout: 120_000 });
// Waits until they have really stopped, so the next test file can use the same ports.
after(async () => {
  await browser?.close();
  await Promise.all(running.filter((c) => c.exitCode === null && c.signalCode === null).map((c) => new Promise((done) => {
    c.removeAllListeners('exit'); c.once('exit', done); c.kill();
  })));
});

export async function visit({ mobile = false, theme } = {}) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 375, height: 740 } : { width: 1280, height: 900 }, acceptDownloads: true });
  ctx.setDefaultTimeout(8000);
  await ctx.route(/fonts\.g/, (r) => r.abort());
  if (theme) await ctx.addInitScript((t) => localStorage.setItem('ghj_theme', t), theme);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  return page;
}
let codes = 10; // the development server's admin account accepts test-code-10 to test-code-49, once each
export const nextCode = () => `test-code-${codes++}`;
export async function signIn(page, role) {
  await page.goto(`${URL_}/sign-in`);
  await page.getByLabel('Email').fill(`${role}@example.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  if (role === 'admin') {
    await page.getByLabel('Code').fill(nextCode());
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await page.waitForURL(`**/${role}`);
}
export const field = (page, name) => page.getByLabel(name, { exact: false }).first();

/** Calls the API as the person signed in on this page. */
export const call = (page, method, path, body) => page.evaluate(async ([m, p, b]) => {
  const res = await fetch(`/api${p}`, { method: m, headers: { 'X-GHJ-Client': 'web', 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(JSON.stringify(data));
  return data;
}, [method, path, body]);
/** A live job from the test employer, who can have one free job for each test file. */
export async function liveJob(over = {}) {
  const [employer, admin] = [await visit(), await visit()];
  await signIn(employer, 'employer'); await signIn(admin, 'admin');
  const { job } = await call(employer, 'POST', '/jobs', { title: 'Accounts Assistant', companyName: 'Made-up Ltd', contactEmail: 'jobs@example.test', location: 'Banjul', category: 'Finance', type: 'Full-Time', plan: 'free',
    description: 'A made-up job used by the automated tests. Key responsibilities include: preparing monthly bank reconciliation reports; answering customer questions about invoices; keeping clear payment records.',
    requirements: '• At least 2 years of experience in accounting\n• Diploma in Accounting\n• Good knowledge of Microsoft Excel\n• Strong communication skills\n• Aged between 21 and 40 years',
    deadline: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10), ...over });
  await call(admin, 'POST', `/admin/listings/job/${job.id}/review`, { decision: 'approve' });
  await admin.context().close();
  return { job, employer };
}
/** Clicks a download button, keeps the file and measures it. */
export async function savePdf(page, button, to) {
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.getByRole('button', { name: button }).click()]);
  await file.saveAs(`${SHOTS}/${to}`);
  const data = readFileSync(`${SHOTS}/${to}`);
  return { name: file.suggestedFilename(), ...readPdf(data), ink: await pdfInk(page, data) };
}

/** The words in a PDF made by the app, and its number of pages. */
export function readPdf(file) {
  const raw = file.toString('latin1');
  const texts = [];
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try {
      const body = inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
      if (body.includes(' Tj')) texts.push([...body.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((t) => t[1].replace(/\\(.)/g, '$1')).join('\n') + '\n');
    } catch { /* an image */ }
  }
  return { text: texts.join(''), texts, pages: (raw.match(/\/Type \/Page\b(?!s)/g) ?? []).length };
}
/** How far each page's ink reaches, as parts of the page picture (0 = left or top, 1 = right or bottom). */
export async function pdfInk(page, file) {
  const pictures = [...file.toString('latin1').matchAll(/\/DCTDecode[\s\S]*?stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((m) => Buffer.from(m[1], 'latin1').toString('base64'));
  return page.evaluate((all) => Promise.all(all.map(async (b64) => {
    const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const ink = { left: 1, right: 0, top: 1, bottom: 0 };
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      if (data[(y * c.width + x) * 4 + 1] > 200) continue;
      ink.left = Math.min(ink.left, x / c.width); ink.right = Math.max(ink.right, x / c.width);
      ink.top = Math.min(ink.top, y / c.height); ink.bottom = Math.max(ink.bottom, y / c.height);
    }
    return ink;
  })), pictures);
}
/** No sideways scrolling, one main heading, and every field has a name. */
export async function checkLayout(page, name) {
  const found = await page.evaluate(() => ({
    extra: document.documentElement.scrollWidth - document.documentElement.clientWidth, h1: document.querySelectorAll('main .page-head h1').length,
    unnamed: [...document.querySelectorAll('input, select, textarea')].filter((e) => !e.labels.length && !e.ariaLabel).map((e) => e.outerHTML.slice(0, 80)),
  }));
  if (found.extra > 0 || found.h1 !== 1 || found.unnamed.length) throw new Error(`${name}: ${JSON.stringify(found)}`);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}
