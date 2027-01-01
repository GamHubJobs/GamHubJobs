/* CV and cover letter pages. One set of A4 pages is made from the person's text, and the preview, the PDF and the
   printer all show those same pages, so they cannot differ.

   ghjDocPages(type)     makes the pages: text flows from one to the next, nothing is cut, headings stay with their text
   ghjDocRender(type)    shows them on screen, sized to fit, with page and zoom buttons
   ghjDocDownload(type)  saves them as a true A4 PDF with text that can be searched, copied and read by hiring software
   ghjDocPrint(type)     prints them */
(function () {
  'use strict';
  const W = 794, H = 1123; // A4 at 96 dots per inch
  const VIEW = { cv: 'preview', coverletter: 'coverletter' };
  const BOX = { cv: 'cv-paper', coverletter: 'cl-paper' };

  // Never the last thing on a page: what follows belongs to it.
  const WITH_NEXT = '.cv-section-title,.cv-entry-head,.cv-entry-sub,.cv-entry-meta,.cl-letter-date,.cl-letter-recipient,.cl-letter-subject,.cl-letter-salutation';
  // Text that may continue on the next page, at least two lines on each side.
  const TEXT = '.cl-letter-para,.cv-summary,.cv-bullets li';
  // Boxes whose parts may be on different pages.
  const PARTS = '.cv-section,.cv-entry,.cv-bullets,.cv-skill-grid,.cv-ref-grid';

  /* ---------- the parts of each document ---------- */
  function cvSource() {
    const data = loadData('cvData') || {};
    if (!cvHasContent(data)) return null;
    const box = document.createElement('div');
    box.innerHTML = buildCVHTML(data);
    box.querySelectorAll('.cv-keep').forEach((k) => k.replaceWith(...k.childNodes));
    // Three columns suit short words; longer ones get two, so they do not wrap into uneven rows.
    box.querySelectorAll('.cv-skill-grid').forEach((g) => {
      const longest = Math.max(...[...g.children].map((li) => li.textContent.trim().length));
      g.classList.toggle('is-wide', longest > 26 && !g.classList.contains('cv-lang-grid'));
    });
    return { look: 'cv-paper theme-' + currentTheme + (currentTheme === 'own' ? ' font-' + wizardData.font : ''), top: null,
      parts: [box.querySelector('.cv-header'), ...box.querySelectorAll('.cv-section')].filter(Boolean) };
  }

  function letterSource() {
    if (!_clLoaded) { _clLoaded = true; loadCoverLetterData(); setDefaultDate(); }
    const d = collectCLData();
    const has = (v) => String(v || '').trim();
    const written = [d.paraOpening, d.paraSkills, d.paraAchieve, d.paraCompany, d.paraClosing].map(has).filter(Boolean);
    // An empty letter shows an example; a started one shows only what the person wrote.
    const paras = written.length ? written : ['opening', 'skills', 'achievement', 'company', 'closing'].map((k) => CL_PLACEHOLDERS[k]);
    const sample = written.length ? '' : ' doc-sample';
    const contacts = [d.email, d.phone, d.location].filter(has).map((v) => `<span>${h(v)}</span>`).join('');
    const job = has(d.jobTitle), company = has(d.company);
    const subject = job ? `Re: Application for ${h(job)}${company ? ' — ' + h(company) : ''}` : 'Cover Letter';
    const top = document.createElement('div');
    top.className = 'cl-letter-header';
    top.innerHTML = `<div class="cl-letter-name">${h(has(d.fullname) || 'Your Name')}</div>` +
      (has(d.myTitle) || !written.length ? `<div class="cl-letter-jobtitle">${h(has(d.myTitle) || 'Professional Title')}</div>` : '') +
      (contacts ? `<div class="cl-letter-contacts">${contacts}</div>` : '');
    const box = document.createElement('div');
    box.innerHTML = `<div class="cl-letter-date">${h(has(d.date) || todayCLDate())}</div>` +
      (has(d.hiringMgr) || company || has(d.companyAddr) ? '<div class="cl-letter-recipient">' +
        (has(d.hiringMgr) ? `<div class="cl-letter-recipient-name">${h(d.hiringMgr)}</div>` : '') +
        [company, has(d.companyAddr)].filter(Boolean).map((v) => `<div class="cl-letter-recipient-sub">${h(v)}</div>`).join('') + '</div>' : '') +
      `<div class="cl-letter-subject">${subject}</div>` +
      `<div class="cl-letter-salutation">${has(d.hiringMgr) ? `Dear ${h(has(d.hiringMgr))},` : 'Dear Hiring Manager,'}</div>` +
      paras.map((p, i) => `<div class="cl-letter-para${sample}"${i === paras.length - 1 ? ' data-last' : ''}>${h(p)}</div>`).join('') +
      `<div class="cl-letter-closing"><div class="cl-letter-closing-line">${h(d.closingPhrase || 'Yours sincerely,')}</div>` +
      `<div class="cl-letter-sig">${h(has(d.fullname) || 'Your Name')}</div>` +
      (has(d.myTitle) ? `<div class="cl-letter-sig-sub">${h(d.myTitle)}</div>` : '') + '</div>';
    return { look: 'cl-paper ' + clTheme, top, parts: [...box.children], ready: !!(written.length && has(d.fullname)) };
  }
  const source = (type) => (type === 'coverletter' ? letterSource() : cvSource());

  /* ---------- making pages ---------- */
  function paginate(src, scale, host) {
    const pages = [];
    let flow, limit, fresh;
    const open = []; // the boxes being filled now: { from, el }

    function addPage() {
      const page = document.createElement('div');
      page.className = 'doc-page ' + src.look + (pages.length ? ' doc-next' : '');
      page.style.setProperty('--doc', scale);
      if (!pages.length && src.top) page.append(src.top.cloneNode(true));
      flow = document.createElement('div');
      flow.className = 'doc-flow';
      page.append(flow);
      host.append(page);
      pages.push(page);
      limit = page.getBoundingClientRect().top + H - parseFloat(getComputedStyle(flow).paddingBottom);
      fresh = true;
    }
    const here = () => (open.length ? open[open.length - 1].el : flow);
    const bottom = (el) => el.getBoundingClientRect().bottom;
    const fits = () => !flow.lastElementChild || bottom(flow.lastElementChild) <= limit + 0.5;
    const lineOf = (el) => parseFloat(getComputedStyle(el).lineHeight) || 18;

    /* Leaves in `el` the words that end above `max`, and returns an element with the rest (null when none fit). */
    function cut(el, max, force) {
      const words = el.textContent.split(/(\s+)/);
      const line = lineOf(el), top = el.getBoundingClientRect().top;
      const put = (n) => { el.textContent = words.slice(0, n).join('').trimEnd(); return bottom(el); };
      const most = (y) => {
        let lo = 0, hi = words.length;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (put(mid) <= y + 0.5) lo = mid; else hi = mid - 1; }
        return lo;
      };
      let n = most(max);
      if (n >= words.length) { put(n); return null; }
      const rest = el.cloneNode(false);
      rest.classList.add('doc-cont');
      const lines = (x) => Math.round(x.getBoundingClientRect().height / line);
      rest.textContent = words.slice(n).join('').trimStart();
      el.after(rest);
      if (lines(rest) < 2) { n = most(max - line); rest.textContent = words.slice(n).join('').trimStart(); }
      rest.remove();
      put(n);
      const tooLittle = !n || Math.round((bottom(el) - top) / line) < 2;
      if (tooLittle && !force) { el.textContent = words.join(''); return null; }
      if (!n) { // one unbroken run of letters taller than a page: cannot happen with the fields' limits
        el.textContent = words.join(''); return null;
      }
      el.classList.add('doc-split');
      return rest;
    }

    /* Starts a page, bringing along what must not be left behind at the bottom of the last one. */
    function turn() {
      const moved = open.map(() => []), loose = [];
      const take = (box, into) => {
        while (box.lastElementChild && box.lastElementChild.matches(WITH_NEXT)) { const x = box.lastElementChild; x.remove(); into.unshift(x); }
      };
      let i = open.length - 1;
      for (; i >= 0; i--) {
        take(open[i].el, moved[i]);
        if (open[i].el.childElementCount) break;
        open[i].el.remove();
      }
      if (i < 0) take(flow, loose);
      addPage();
      flow.append(...loose);
      let into = flow;
      open.forEach((o, k) => { o.el = o.from.cloneNode(false); o.el.append(...moved[k]); into.append(o.el); into = o.el; });
    }

    function place(node) {
      const el = node.cloneNode(true);
      here().append(el);
      if (fits()) { fresh = false; return; }
      if (node.matches(PARTS)) {
        el.remove();
        const box = { from: node.cloneNode(false), el: node.cloneNode(false) };
        here().append(box.el);
        open.push(box);
        [...node.children].forEach(place);
        open.pop();
        if (!box.el.childElementCount) box.el.remove();
        return;
      }
      if (node.matches(TEXT)) {
        const rest = cut(el, limit, fresh);
        if (rest) { turn(); place(rest); return; }
      }
      if (fresh) { fresh = false; return; } // taller than a whole page and cannot be divided
      el.remove();
      // The name never stands alone: the last lines of the letter go with it.
      let tail = null;
      if (node.matches('.cl-letter-closing')) {
        const last = flow.lastElementChild;
        if (last && last.matches('[data-last]')) {
          const line = lineOf(last), tall = last.getBoundingClientRect().height;
          if (tall > line * 5.5) tail = cut(last, bottom(last) - line * 3, false);
          else if (last.previousElementSibling) { tail = last; last.remove(); }
        }
      }
      turn();
      if (tail) place(tail);
      place(node);
    }

    addPage();
    if (!src.top) fresh = true;
    src.parts.forEach(place);
    const lastTop = flow.getBoundingClientRect().top;
    return { pages, fill: flow.lastElementChild ? (bottom(flow.lastElementChild) - lastTop) / H : 0 };
  }

  function layoutHost() {
    const host = document.createElement('div');
    host.className = 'doc-host';
    host.setAttribute('aria-hidden', 'true');
    document.body.append(host);
    return host;
  }

  /* A short document gets slightly roomier type; a few lines on an extra page are drawn in by slightly tighter type
     (never under 92%). Anything longer simply continues on the next page. */
  function ghjDocPages(type, host) {
    const src = source(type);
    if (!src) return [];
    const own = host || layoutHost();
    const lay = (scale) => { own.replaceChildren(); return paginate(src, scale, own); };
    let best = lay(1);
    if (best.pages.length === 1) {
      if (best.fill < 0.8) { const more = lay(1.06); best = more.pages.length === 1 ? more : lay(1); }
    } else if (best.fill < 0.3) {
      const n = best.pages.length;
      for (const s of [0.96, 0.92]) { best = lay(s); if (best.pages.length < n) break; }
      if (best.pages.length === n) best = lay(1);
    }
    if (!host) own.remove();
    return best.pages;
  }

  /* ---------- on screen ---------- */
  const zoom = { cv: 0, coverletter: 0 }; // 0: fit the width
  const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  const box = (type) => document.getElementById(BOX[type]);

  function size(type) {
    const el = box(type), view = el && el.querySelector('.doc-view');
    if (!view || !view.clientWidth) return;
    const fit = Math.min(1, view.clientWidth / W), s = Math.max(fit, zoom[type] || fit);
    el.style.setProperty('--zoom', s);
    el.querySelector('.doc-pct').textContent = Math.round(s * 100) + '%';
    el.querySelector('[data-zoom="-1"]').disabled = s <= fit + 0.001;
    el.querySelector('[data-zoom="1"]').disabled = s >= 2;
  }
  function current(el) {
    const mid = window.innerHeight / 2;
    const sheets = [...el.querySelectorAll('.doc-sheet')];
    let at = 0;
    sheets.forEach((s, i) => { if (s.getBoundingClientRect().top < mid) at = i; });
    return { sheets, at };
  }
  function count(type) {
    const el = box(type);
    if (!el || !el.querySelector('.doc-count')) return;
    const { sheets, at } = current(el);
    el.querySelector('.doc-count').textContent = sheets.length > 1 ? `Page ${at + 1} of ${sheets.length}` : '1 page';
    el.querySelectorAll('[data-page]').forEach((b) => { b.hidden = sheets.length < 2; b.disabled = !sheets[at + Number(b.dataset.page)]; });
  }

  function ghjDocRender(type) {
    const el = box(type);
    if (!el) return;
    const pages = ghjDocPages(type);
    el.className = 'doc';
    if (!pages.length) { el.className = 'doc cv-paper doc-none'; el.innerHTML = buildCVHTML({}); return; }
    if (!el.querySelector('.doc-view')) {
      el.innerHTML = '<div class="doc-bar" role="group" aria-label="Pages and zoom">' +
        '<button type="button" data-page="-1" aria-label="Previous page">‹</button><span class="doc-count" role="status"></span><button type="button" data-page="1" aria-label="Next page">›</button>' +
        '<i></i><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><span class="doc-pct"></span><button type="button" data-zoom="1" aria-label="Zoom in">+</button></div>' +
        '<div class="doc-view" tabindex="0" role="region" aria-label="' + (type === 'cv' ? 'Your CV' : 'Your cover letter') + '"></div>';
      el.onclick = (e) => {
        const b = e.target.closest('.doc-bar button');
        if (!b) return;
        if (b.dataset.zoom) {
          const now = Number(el.style.getPropertyValue('--zoom'));
          zoom[type] = b.dataset.zoom > 0 ? STEPS.find((s) => s > now + 0.01) || 2 : [...STEPS].reverse().find((s) => s < now - 0.01) || 0;
          size(type);
        } else {
          const { sheets, at } = current(el), next = sheets[at + Number(b.dataset.page)];
          if (next) next.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
      };
      if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(() => size(type))).observe(el);
    }
    el.querySelector('.doc-view').replaceChildren(...pages.map((p) => {
      const sheet = document.createElement('div');
      sheet.className = 'doc-sheet';
      sheet.append(p);
      return sheet;
    }));
    size(type); count(type);
  }
  document.addEventListener('scroll', () => { const t = Object.keys(VIEW).find((k) => VIEW[k] === currentView); if (t) count(t); }, { capture: true, passive: true });
  // Letters have other widths once the chosen typeface has arrived, so the pages are made again.
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => { const t = Object.keys(VIEW).find((k) => VIEW[k] === currentView); if (t && box(t).querySelector('.doc-sheet')) ghjDocRender(t); });
  }

  /* ---------- PDF ---------- */
  /* Puts the words over the picture of the page, unseen, so the file can be searched, copied and read aloud. */
  const PLAIN = { '‘': "'", '’': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '\u00a0': ' ' };
  function addWords(pdf, page, k) {
    const o = page.getBoundingClientRect(), range = document.createRange();
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    pdf.setFont('helvetica', 'normal');
    while (walk.nextNode()) {
      const node = walk.currentNode;
      let line = null;
      const flush = () => {
        const text = line && line.text.replace(/[‘’“”–—…\u00a0]/g, (c) => PLAIN[c]);
        if (text && /^[\x20-\x7e\xa1-\xff]+$/.test(text)) {
          pdf.setFontSize(line.h * 0.8 * k);
          pdf.text(text, (line.x - o.left) * k, (line.y - o.top + line.h * 0.8) * k, { renderingMode: 'invisible' });
        }
        line = null;
      };
      for (const m of node.data.matchAll(/\S+/g)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        if (line && Math.abs(line.y - r.top) < 3) line.text += ' ' + m[0];
        else { flush(); line = { text: m[0], x: r.left, y: r.top, h: r.height }; }
      }
      flush();
    }
    page.querySelectorAll('a[href^="http"]').forEach((a) => {
      const r = a.getBoundingClientRect();
      pdf.link((r.left - o.left) * k, (r.top - o.top) * k, r.width * k, r.height * k, { url: a.href });
    });
  }

  async function ghjDocPdf(type) {
    ghjLoadCvFonts();
    const host = layoutHost();
    try {
      ghjDocPages(type, host);                                   // asks for the typefaces it uses …
      if (document.fonts) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 6000))]);
      }
      const pages = ghjDocPages(type, host);                     // … and measures again once they are here
      if (!pages.length) throw new Error('no pages');
      const shot = (page) => html2pdf().set({
        margin: 0, jsPDF: { unit: 'pt', format: 'a4', compress: true },
        html2canvas: { scale: 2, useCORS: true, logging: false, width: W, height: H, scrollX: 0, scrollY: 0, backgroundColor: '#ffffff' },
      }).from(page);
      let pdf = null;
      for (const page of pages) {
        const canvas = await shot(page).toCanvas().get('canvas');
        if (!canvas || !canvas.width) throw new Error('empty page');
        if (!pdf) {
          const blank = document.createElement('div');
          blank.textContent = ' ';
          pdf = await html2pdf().set({ margin: 0, jsPDF: { unit: 'pt', format: 'a4', compress: true } }).from(blank).toPdf().get('pdf');
          while (pdf.internal.getNumberOfPages() > 1) pdf.deletePage(pdf.internal.getNumberOfPages());
        } else pdf.addPage('a4', 'portrait');
        const w = pdf.internal.pageSize.getWidth(), hh = pdf.internal.pageSize.getHeight();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, w, hh);
        addWords(pdf, page, w / W);
        canvas.width = canvas.height = 0; // phones have little memory for pictures
      }
      pdf.setProperties({ title: type === 'cv' ? 'CV' : 'Cover letter', creator: 'GamHub Jobs' });
      return pdf;
    } finally { host.remove(); }
  }

  /** The reason this document cannot be saved yet, or ''. */
  function ghjDocMissing(type) {
    if (type === 'cv') return cvHasContent(loadData('cvData') || {}) ? '' : 'Your CV is empty. Add your details in the CV Builder first.';
    return letterSource().ready ? '' : 'Your letter is not ready. Add your full name and write at least one paragraph first.';
  }

  async function ghjDocDownload(type) {
    const raw = type === 'cv' ? (loadData('cvData') || {}).fullname : document.getElementById('cl-fullname').value;
    const name = String(raw || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const file = (name ? name + '-' : '') + (type === 'cv' ? 'cv.pdf' : 'cover-letter.pdf');
    const wait = toast('Preparing your ' + (type === 'cv' ? 'CV' : 'cover letter') + '…', 'default', 60000);
    try {
      const pdf = await ghjDocPdf(type);
      await pdf.save(file, { returnPromise: true });
    } finally { if (wait) wait.dismiss(); }
    toast(file + ' downloaded', 'success', 4000);
  }

  /* ---------- printing ---------- */
  let sheetRule = null;
  addEventListener('beforeprint', () => {
    if (!Object.values(VIEW).includes(currentView) || sheetRule) return;
    sheetRule = document.createElement('style');
    sheetRule.textContent = '@page{size:A4 portrait;margin:0}';
    document.head.append(sheetRule);
  });
  addEventListener('afterprint', () => { if (sheetRule) sheetRule.remove(); sheetRule = null; });
  function ghjDocPrint(type) {
    if (currentView !== VIEW[type]) showView(VIEW[type]);
    ghjDocRender(type);
    window.print();
  }

  Object.assign(window, { ghjDocPages, ghjDocRender, ghjDocPdf, ghjDocDownload, ghjDocMissing, ghjDocPrint });
})();
