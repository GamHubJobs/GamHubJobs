// CV and cover letter pages (js/ghj-documents.js): nothing is cut or lost, the preview and the saved PDF are the same
// pages, and page breaks fall in sensible places. The PDFs are really made and read back. The PDF library is downloaded
// once from the address the site pins (checked against the same hash) and kept in tests/.artifacts.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { ARTIFACTS, launch, open } from './helpers.mjs';

const site = readFileSync(new URL('../../script.js', import.meta.url), 'utf8');
const LIB = /https:\/\/cdnjs[^']+html2pdf[^']+/.exec(site)[0], HASH = /integrity = 'sha384-([^']+)'/.exec(site)[1];
let browser, library;
before(async () => {
  mkdirSync(ARTIFACTS, { recursive: true });
  const kept = `${ARTIFACTS}/html2pdf.js`;
  if (!existsSync(kept)) writeFileSync(kept, Buffer.from(await (await fetch(LIB)).arrayBuffer()));
  library = readFileSync(kept);
  assert.equal(createHash('sha384').update(library).digest('base64'), HASH, 'the library is the pinned one');
  browser = await launch();
});
after(() => browser.close());

const words = 'planned checked reported budgets campaigns partners weekly schools farmers markets'.split(' ');
const text = (n, tag) => Array.from({ length: n }, (_, i) => (i % 9 === 8 ? `${tag}${i}.` : words[(i * 7) % words.length])).join(' ') + ` ${tag}end.`;
const job = (i, lines = 3) => ({ title: `Job title ${i}`, org: `Employer ${i}`, duration: `20${10 + (i % 15)} – Present`, desc: Array.from({ length: lines }, (_, k) => text(14, `J${i}L${k}x`)).join('\n') });
const CV = {
  short: { fullname: 'Made-up Person', title: 'Tester', email: 'made-up@example.test', phone: '+220 000 0000', location: 'Banjul', summary: 'Made-up text for a test.',
    experience: [job(1, 2)], skills: [{ name: 'Excel' }, { name: 'Writing' }] },
  optional: { fullname: 'Only A Name', title: 'Tester', email: 'made-up@example.test', education: [{ institution: '', qualification: 'BSc', year: '' }, { institution: 'College only', qualification: '', year: '2019' }],
    certifications: [{ name: '', org: 'Issuer only', year: '' }], references: [{ name: '', pos: 'Head of Office', company: 'Made-up Ltd', contact: '' }], skills: [{ name: '' }], achievements: [{}] },
  long: { fullname: 'Made-up Person With A Rather Long Double-Barrelled Family Name', title: 'Senior Programme Coordination and Partnerships Manager', email: 'a.very.long.address.for.a.person@example.test', phone: '+220 000 0000', location: 'Banjul, The Gambia', linkedin: 'https://linkedin.com/in/made-up',
    summary: text(150, 'Sum'), experience: Array.from({ length: 12 }, (_, i) => job(i + 1, 1 + (i % 6))),
    education: Array.from({ length: 5 }, (_, i) => ({ institution: `University ${i}`, qualification: `Degree ${i}`, year: `201${i}` })),
    skills: Array.from({ length: 23 }, (_, i) => ({ name: `Skill number ${i}` })), competencies: [{ name: 'Leadership, communication and teamwork across several offices' }, { name: 'Planning' }],
    certifications: Array.from({ length: 6 }, (_, i) => ({ name: `Certificate ${i}`, org: `Issuer ${i}`, year: '2023' })),
    achievements: [{ title: 'Project one', tools: 'Canva', desc: text(60, 'Ach'), link: 'https://example.test/a-long-address/that-goes-on/and-on' }],
    languages: [{ lang: 'Mandinka', level: 'Fluent' }, { lang: 'English', level: '' }], references: Array.from({ length: 5 }, (_, i) => ({ name: `Referee ${i}`, pos: 'Head', company: 'Company', contact: `+220 000 000${i}` })) },
};

/** Text and pictures of a PDF made by jsPDF. */
function readPdf(bytes) {
  const raw = bytes.toString('latin1'), found = [], sizes = [...raw.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number).slice(2)), jpegs = [];
  for (const m of raw.matchAll(/stream\r?\n/g)) {
    const head = raw.slice(Math.max(0, m.index - 400), m.index), end = raw.indexOf('endstream', m.index);
    let body = bytes.subarray(m.index + m[0].length, end);
    if (/FlateDecode/.test(head.slice(head.lastIndexOf('obj')))) { try { body = inflateSync(body); } catch { continue; } }
    if (/\/Subtype\s*\/Image/.test(head.slice(head.lastIndexOf('obj')))) { jpegs.push(Buffer.from(body)); continue; }
    if (!body.includes('BT\n') || body[0] === 0xff) continue;
    for (const t of body.toString('latin1').matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) found.push(t[1].replace(/\\([()\\])/g, '$1'));
  }
  return { sizes, jpegs, text: found.join(' ').replace(/\s+/g, ' ') };
}
const plain = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

/** Every word of the preview is in the PDF, once and in order. */
function sameWords(pdf, seen) {
  const [a, b] = [pdf, seen].map((s) => s.replace(/\s/g, ''));
  let i = 0; while (i < Math.max(a.length, b.length) && a[i] === b[i]) i++;
  assert.ok(a === b, `the PDF differs from the preview: “${a.slice(i - 30, i + 40)}” and “${b.slice(i - 30, i + 40)}”`);
}

async function start(opts = {}) {
  const s = await open(browser, opts);
  await s.page.route('**/html2pdf*', (r) => r.fulfill({ body: library, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  return s;
}
const showCv = (page, cv) => page.evaluate((d) => { saveData('cvData', d); showView('preview'); }, cv);
async function showLetter(page, fields) {
  await page.evaluate((f) => { showView('coverletter'); for (const [k, v] of Object.entries(f)) document.getElementById('cl-' + k).value = v; renderCoverLetter(); }, fields);
}
async function save(page, type, name) {
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.evaluate((t) => executePDFDownload(t), type)]);
  const path = `${ARTIFACTS}/${name}.pdf`;
  await file.saveAs(path);
  const pdf = readPdf(readFileSync(path));
  pdf.jpegs.forEach((j, i) => writeFileSync(`${ARTIFACTS}/${name}-${i + 1}.jpg`, j));
  return { ...pdf, name: file.suggestedFilename() };
}
/** The picture on each PDF page shows the page of the preview: its ink starts and ends at the same places. */
async function samePictures(page, id, jpegs) {
  const off = await page.evaluate(async ({ id, pics }) => {
    const out = [], pages = [...document.querySelectorAll(`#${id} .doc-page`)];
    for (let i = 0; i < pages.length; i++) {
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + pics[i]; await img.decode();
      const c = document.createElement('canvas'); c.width = 794; c.height = 1123;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, 794, 1123);
      const px = g.getImageData(0, 0, 794, 1123).data;
      const ink = [794, 1123, 0, 0];
      for (let y = 0; y < 1123; y++) for (let x = 12; x < 794; x++) { // the letter's coloured edge is left out
        if (px[(y * 794 + x) * 4] + px[(y * 794 + x) * 4 + 1] < 330) { ink[0] = Math.min(ink[0], x); ink[1] = Math.min(ink[1], y); ink[2] = Math.max(ink[2], x); ink[3] = Math.max(ink[3], y); }
      }
      const o = pages[i].getBoundingClientRect(), k = o.width / 794, want = [794, 1123, 0, 0], r = document.createRange();
      const add = (b) => { want[0] = Math.min(want[0], (b.left - o.left) / k); want[1] = Math.min(want[1], (b.top - o.top) / k); want[2] = Math.max(want[2], (b.right - o.left) / k); want[3] = Math.max(want[3], (b.bottom - o.top) / k); };
      const w = document.createTreeWalker(pages[i], NodeFilter.SHOW_TEXT);
      while (w.nextNode()) if (w.currentNode.data.trim()) { r.selectNodeContents(w.currentNode); [...r.getClientRects()].forEach(add); }
      pages[i].querySelectorAll('.cv-header-inner,.cv-section-title,.cl-letter-header').forEach((e) => add(e.getBoundingClientRect()));
      ink.forEach((v, n) => { if (Math.abs(v - want[n]) > 14) out.push(`page ${i + 1} ${['left', 'top', 'right', 'bottom'][n]}: ${v}, preview ${Math.round(want[n])}`); });
    }
    return out;
  }, { id, pics: jpegs.map((b) => b.toString('base64')) });
  assert.deepEqual(off, []);
}
/** What is wrong with the pages now on screen. */
const faults = (page, id) => page.evaluate((id) => {
  const out = [], pages = [...document.querySelectorAll(`#${id} .doc-page`)];
  pages.forEach((p, i) => {
    const o = p.getBoundingClientRect(), k = o.width / 794, flow = p.querySelector('.doc-flow');
    const low = o.top + (1123 - parseFloat(getComputedStyle(flow).paddingBottom) + 2) * k;
    for (const e of p.querySelectorAll('.doc-flow *')) {
      const r = e.getBoundingClientRect();
      if (r.height && (r.bottom > low || r.right > o.right - 20 * k || r.left < o.left + 20 * k)) out.push(`page ${i + 1}: ${e.className || e.tagName} leaves the page`);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden') out.push(`page ${i + 1}: ${e.className} is cut`);
    }
    if (!flow.textContent.trim()) out.push(`page ${i + 1} is empty`);
    if (i < pages.length - 1) {
      let last = flow.lastElementChild;
      while (last.lastElementChild && !last.matches('li,.cv-ref')) last = last.lastElementChild;
      if (last.closest('.cv-section-title,.cv-entry-head,.cl-letter-salutation')) out.push(`page ${i + 1} ends with a heading`);
      const gap = (low - flow.lastElementChild.getBoundingClientRect().bottom) / k;
      if (gap > 230) out.push(`page ${i + 1} has ${Math.round(gap)}px empty`);
    }
  });
  return out;
}, id);
const shown = (page, id) => page.evaluate((id) => [...document.querySelectorAll(`#${id} .doc-flow, #${id} .cl-letter-header`)].map((e) => {
  const out = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.trim()) out.push(w.currentNode.data); return out.join(' ');
}).join(' '), id);

for (const [name, cv, pages] of [['short', CV.short, [1, 1]], ['optional', CV.optional, [1, 1]], ['long', CV.long, [3, 6]]]) {
  test(`CV, ${name}: whole, in order, and the PDF holds the same pages and words`, async () => {
    const { ctx, page, errors } = await start();
    await showCv(page, cv);
    const n = await page.locator('#cv-paper .doc-page').count();
    assert.ok(n >= pages[0] && n <= pages[1], `${n} pages`);
    assert.deepEqual(await faults(page, 'cv-paper'), []);
    const seen = plain(await shown(page, 'cv-paper'));
    const typed = []; (function walk(v) { if (typeof v === 'string') typed.push(...v.split('\n')); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(cv);
    for (const t of typed.filter((x) => x.trim() && !x.startsWith('http'))) {
      // A text continued on the next page is still there word by word, once.
      assert.ok(seen.includes(plain(t)), `missing: ${t.slice(0, 60)}`);
    }
    await page.evaluate(() => scrollTo(0, 700)); // a person downloads from anywhere on the page
    const pdf = await save(page, 'cv', `cv-${name}`);
    assert.equal(pdf.jpegs.length, n);
    pdf.sizes.forEach((s) => assert.deepEqual(s.map(Math.round), [595, 842], 'A4'));
    sameWords(pdf.text, seen);
    await samePictures(page, 'cv-paper', pdf.jpegs);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

const LETTER = { fullname: 'Made-up Person', title: 'Tester', email: 'made-up@example.test', phone: '+220 000 0000', location: 'Banjul', 'job-title': 'Officer', company: 'Made-up Ltd', 'hiring-manager': 'Hiring Person', 'company-address': 'Banjul' };
const paras = (n, long) => ({ 'para-opening': text(n, 'Op'), 'para-skills': text(long || n, 'Sk'), 'para-achievement': text(n, 'Ac'), 'para-company': text(n, 'Co'), 'para-closing': text(n, 'Cl') });
for (const [name, fields, pages] of [
  ['one page', { ...LETTER, ...paras(40) }, 1], ['two pages', { ...LETTER, ...paras(120) }, 2], ['one very long paragraph', { ...LETTER, ...paras(40, 800) }, 3],
  ['long closing', { ...LETTER, ...paras(50), 'para-closing': text(330, 'End') }, 2], ['little filled in', { fullname: 'Made-up Person', 'para-opening': 'Hello.\nSecond line.' }, 1],
]) {
  test(`cover letter, ${name}: the end and the name are there, and the PDF is the same`, async () => {
    const { ctx, page, errors } = await start({ mobile: name === 'two pages' });
    await showLetter(page, fields);
    if (name === 'two pages') await page.click('#cl-toggle-btn');
    assert.equal(await page.locator('#cl-paper .doc-page').count(), pages);
    assert.deepEqual(await faults(page, 'cl-paper'), []);
    const seen = plain(await shown(page, 'cl-paper'));
    for (const [k, v] of Object.entries(fields)) if (k.startsWith('para')) assert.ok(seen.includes(plain(v)), k);
    assert.match(seen, /Yours sincerely, Made-up Person/);
    assert.ok(!/\[|Professional Title/.test(seen), 'no example text in a real letter');
    const lastPage = page.locator('#cl-paper .doc-page').last();
    assert.equal(await lastPage.locator('.cl-letter-sig').count(), 1);
    assert.ok(await lastPage.locator('.cl-letter-para').count() >= 1, 'the name is not alone on a page');
    const pdf = await save(page, 'coverletter', 'letter-' + name.replace(/ /g, '-'));
    assert.equal(pdf.name, 'made-up-person-cover-letter.pdf');
    assert.equal(pdf.jpegs.length, pages);
    sameWords(pdf.text, seen);
    await samePictures(page, 'cl-paper', pdf.jpegs);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('every amount of text breaks cleanly: 40 lengths of CV and letter', async () => {
  const { ctx, page, errors } = await start();
  for (let i = 1; i <= 40; i++) {
    await showCv(page, { ...CV.short, summary: text(i * 6, 'S'), experience: Array.from({ length: 1 + (i % 11) }, (_, k) => job(k, 1 + ((i + k) % 5))), references: CV.long.references.slice(0, i % 5), certifications: CV.long.certifications.slice(0, i % 6) });
    assert.deepEqual(await faults(page, 'cv-paper'), [], `CV ${i}`);
    await showLetter(page, { ...LETTER, ...paras(20 + i * 5) });
    assert.deepEqual(await faults(page, 'cl-paper'), [], `letter ${i}`);
    assert.ok(await page.locator('#cl-paper .doc-page').last().locator('.cl-letter-para').count() >= 1, `letter ${i}: name alone`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a phone shows whole pages, with zoom and page buttons, and the page itself never moves sideways', async () => {
  const layout = [];
  for (const mobile of [true, false]) {
    const { ctx, page } = await start({ mobile });
    if (mobile) await page.setViewportSize({ width: 320, height: 640 });
    await showCv(page, CV.long);
    layout.push(await page.$$eval('#cv-paper .doc-page', (p) => p.map((x) => x.textContent)));
    if (mobile) {
      const wide = () => page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector('.doc-view').scrollWidth - document.querySelector('.doc-view').clientWidth]);
      assert.deepEqual(await wide(), [0, 0]);
      await page.click('[data-zoom="1"]');
      assert.equal(await page.textContent('.doc-pct'), '50%');
      const [body, view] = await wide();
      assert.equal(body, 0); assert.ok(view > 0, 'the paper scrolls inside its own box');
      await page.click('[data-zoom="-1"]');
      assert.deepEqual(await wide(), [0, 0]);
      assert.match(await page.textContent('.doc-count'), /^Page 1 of \d/);
      await page.click('[data-page="1"]');
      await page.waitForFunction(() => /^Page 2 of/.test(document.querySelector('.doc-count').textContent));
    }
    await ctx.close();
  }
  assert.deepEqual(layout[0], layout[1], 'a phone and a computer break the pages at the same words');
});

test('printing gives the same number of A4 pages, without the site around them', async () => {
  const { ctx, page } = await start();
  await showCv(page, CV.long);
  const n = await page.locator('#cv-paper .doc-page').count();
  const raw = (await page.pdf({ preferCSSPageSize: true, printBackground: true, path: `${ARTIFACTS}/print-cv.pdf` })).toString('latin1');
  assert.equal([...raw.matchAll(/\/Type\s*\/Page\b/g)].length, n);
  assert.match(raw, /MediaBox\s*\[0 0 59[45][.\d]* 84[12]/);
  await showLetter(page, { ...LETTER, ...paras(120) });
  const letter = (await page.pdf({ preferCSSPageSize: true, printBackground: true, path: `${ARTIFACTS}/print-letter.pdf` })).toString('latin1');
  assert.equal([...letter.matchAll(/\/Type\s*\/Page\b/g)].length, 2);
  await ctx.close();
});

test('edits reach the preview and the file at once, long text is kept, and a bundle saves both', async () => {
  const { ctx, page, errors } = await start();
  await page.evaluate((d) => { saveData('cvData', d); showView('builder'); }, CV.short);
  const long = text(400, 'Kept');
  await page.evaluate((v) => { document.getElementById('b-fullname').value = 'Changed Name'; document.getElementById('b-summary').value = v; showView('preview'); }, long);
  assert.ok(plain(await shown(page, 'cv-paper')).includes(plain(long)), 'saved on leaving the form, and not shortened');
  await page.evaluate(() => showView('builder'));
  assert.equal(await page.inputValue('#b-fullname'), 'Changed Name');
  await page.evaluate(() => { showView('preview'); setTheme('bold'); });
  assert.equal(await page.locator('#cv-paper .doc-page.theme-bold').count(), await page.locator('#cv-paper .doc-page').count());

  await page.evaluate(() => executePDFDownload('bundle'));
  await page.waitForSelector('text=Your letter is not ready');
  await showLetter(page, { ...LETTER, ...paras(30) });
  const files = []; page.on('download', (d) => files.push(d.suggestedFilename()));
  await page.evaluate(() => { executePDFDownload('bundle'); executePDFDownload('bundle'); });
  for (let i = 0; i < 60 && files.length < 2; i++) await page.waitForTimeout(500);
  await page.waitForTimeout(1500);
  assert.deepEqual(files, ['changed-name-cv.pdf', 'made-up-person-cover-letter.pdf']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a written letter follows a corrected company name, and leaves the person’s own words alone', async () => {
  const { ctx, page } = await start();
  await page.evaluate(() => saveData('cvData', { fullname: 'Made-up Person', title: 'Senior Marketing Manager', summary: 'Collaborative Senior Marketing Manager with 4 years of experience in banking. More.',
    skills: [{ name: 'Photoshop' }, { name: 'Excel' }, { name: 'Canva' }], experience: [{ title: 'Marketing Manager', org: 'Made-up Bank', desc: 'As Marketing Manager at Made-up Bank, I managed the company’s social media. More.' }] }));
  await showLetter(page, { ...LETTER, title: 'Senior Marketing Manager', company: '+220 000 0000' });
  await page.evaluate(() => { typewriterFill = async (t, v) => { t.value = v; }; return aiWriteAll(); });
  await page.fill('#cl-para-company', 'My own words about +220 000 0000.');
  await page.fill('#cl-company', 'Right Company');
  const v = (k) => page.inputValue('#cl-para-' + k);
  assert.match(await v('opening'), /at Right Company, .*I am a collaborative Senior Marketing Manager with 4 years/);
  assert.match(await v('skills'), /in Photoshop, Excel and Canva\. As Marketing Manager at Made-up Bank, I managed the company’s social media\. I am adept/);
  assert.equal(await v('company'), 'My own words about +220 000 0000.');
  assert.ok(!(await v('closing')).includes('+220 000 0000'));
  await ctx.close();
});

test('the colours and font chosen in the wizard are on the CV and in the PDF, and the four other designs still work', async () => {
  const { ctx, page, errors } = await start();
  const look = () => page.evaluate(() => {
    const of = (s) => getComputedStyle(document.querySelector('#cv-paper ' + s));
    return { name: of('.cv-name').color, font: of('.cv-name').fontFamily, body: of('.cv-summary').fontFamily, title: of('.cv-section-title').color };
  });
  // Someone who never used the wizard sees the four designs only.
  await showCv(page, CV.long);
  const classic = await look();
  assert.match(classic.font, /^Arial/);
  assert.equal(await page.locator('.own-design:visible').count(), 0);

  for (const [palette, font, family] of [['gold-obsidian', 'handwritten', /^Pacifico/], ['ocean-depth', 'futuristic', /^Orbitron/], ['sage-garden', 'elegant', /^"Cormorant Garamond"/]]) {
    await page.evaluate(() => { showView('wizard'); goToWizardStep(1); });
    await page.click('#profession-grid > *');
    await page.click('#wizard-next-btn');
    await page.click(`#palette-grid [data-id=${palette}]`);
    await page.click('#wizard-next-btn');
    await page.click(`#font-grid [data-id=${font}]`);
    await page.click('#wizard-next-btn');
    await page.waitForSelector('#view-builder.active');
    await showCv(page, CV.long);
    const own = await look();
    assert.match(own.font, family);
    assert.doesNotMatch(own.body, /^Arial/);
    assert.notEqual(own.name, classic.name);
    assert.equal(own.title, own.name);
    const [r, g, b] = own.name.match(/\d+/g).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    assert.ok(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.45, `${palette} can be read on white paper: ${own.name}`);
    assert.ok(await page.locator('#tbtn-own.active').isVisible());
    assert.deepEqual(await faults(page, 'cv-paper'), []);
  }
  const own = await look(), pdf = await save(page, 'cv', 'cv-own-design');
  sameWords(pdf.text, plain(await shown(page, 'cv-paper')));

  // Another design and back, and after the page is opened again.
  await page.click('#tbtn-classic');
  assert.deepEqual(await look(), classic);
  await page.click('.cust-gear-btn');
  await page.click('#customizer-panel .own-design');
  assert.deepEqual(await look(), own);
  await page.reload();
  await page.waitForFunction(() => typeof renderCV === 'function');
  await page.evaluate(() => showView('preview'));
  await page.waitForSelector('#cv-paper .cv-name');
  assert.deepEqual(await look(), own);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('the Customise panel closes when the CV page is left', async () => {
  const { ctx, page } = await start();
  await showCv(page, CV.short);
  await page.click('.cust-gear-btn');
  await page.click('#customizer-panel button:has-text("Change design")');
  await page.waitForSelector('#view-wizard.active');
  await page.evaluate(() => showView('preview'));
  assert.equal(await page.locator('#customizer-panel.open, #customizer-overlay.open, .cust-gear-btn.open').count(), 0);
  await page.click('.cust-gear-btn');
  assert.equal(await page.locator('#customizer-panel.open').count(), 1, 'it still opens');
  await ctx.close();
});
