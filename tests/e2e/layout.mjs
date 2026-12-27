// Looks at the page as it is now and lists what a person on a phone would trip over. Used by mobile.test.mjs.
/** Runs in the browser. `root`: only this part (a window). */
export function layoutFaults(root) {
  const vw = document.documentElement.clientWidth, vh = innerHeight, out = [];
  const name = (e) => { const c = typeof e.className === 'string' ? e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''; return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (c ? '.' + c : '') + ' “' + (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 28) + '”'; };
  const top = root ? document.querySelector(root) : document.body;
  if (!top) return ['nothing at ' + root];
  const css = (e) => getComputedStyle(e);
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); };
  // Boxes that are meant to move sideways (tab rows, wide tables, the paper of a CV), and things fixed to the screen.
  const up = (e, test) => { for (let p = e; p && p !== document.documentElement; p = p.parentElement) if (test(p)) return p; return null; };
  const slider = (e) => up(e.parentElement, (p) => /auto|scroll/.test(css(p).overflowX) && p.scrollWidth > p.clientWidth + 1);
  const paper = (e) => e.closest('.doc-view, .doc-host, svg, iframe, [aria-hidden="true"], .leaflet-container');
  const away = (e) => { const f = fixed(e), r = f && f.getBoundingClientRect(); return f && (r.left >= vw - 1 || r.right <= 1 || r.top >= vh - 1); }; // a panel that is closed
  const fixed = (e) => up(e, (p) => css(p).position === 'fixed');

  if (document.documentElement.scrollWidth > vw + 1) out.push(`the page is ${document.documentElement.scrollWidth - vw}px too wide`);
  const all = [...top.querySelectorAll('*')].filter((e) => seen(e) && !paper(e) && !away(e));
  const wide = all.filter((e) => { const r = e.getBoundingClientRect(); return (r.right > vw + 1 || r.left < -1) && !slider(e) && css(e).position !== 'absolute' && !/^(br|option)$/i.test(e.tagName); });
  wide.filter((e) => !wide.includes(e.parentElement)).forEach((e) => { const r = e.getBoundingClientRect(); out.push(`off the screen (${Math.round(r.left)} to ${Math.round(r.right)} of ${vw}): ${name(e)}`); });

  for (const e of all) {
    const s = css(e);
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (!own || /^(input|select|textarea|option|script|style)$/i.test(e.tagName) || s.display === 'inline') continue;
    // Where the words themselves are, not decorations drawn around them.
    const r = document.createRange(), b = e.getBoundingClientRect();
    const t = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).flatMap((n) => { r.selectNodeContents(n); return [...r.getClientRects()]; });
    if (!t.length || s.textOverflow === 'ellipsis' || (s.webkitLineClamp && s.webkitLineClamp !== 'none')) continue;
    const edge = e.matches('.btn:not(.btn-text)') && parseFloat(s.paddingRight) >= 4 ? 4 : -1;
    if (Math.max(...t.map((x) => x.right)) > b.right - edge || Math.min(...t.map((x) => x.left)) < b.left + edge) out.push('words reach over the side of: ' + name(e));
    if (/hidden|clip/.test(s.overflowY) && Math.max(...t.map((x) => x.bottom)) > b.bottom + 3) out.push('words cut at the bottom of: ' + name(e));
  }

  const inline = (e) => css(e).display === 'inline' && e.tagName === 'A';
  const press = all.filter((e) => e.matches('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=tab], [onclick]') && css(e).pointerEvents !== 'none');
  const boxes = press.filter((e) => !inline(e)).map((e) => ({ e, r: e.getBoundingClientRect(), fix: fixed(e), sl: slider(e) }));
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    if (vw <= 600 && a.r.height < 32 && a.r.width < 400 && !a.e.matches('input[type=checkbox], input[type=radio], input[type=range], input[type=file]') && !a.e.closest('label') && a.e.matches('button:not(.cl-tbtn, .theme-btn), select, .btn, [role=tab], input')) out.push(`small to press (${Math.round(a.r.width)}×${Math.round(a.r.height)}): ${name(a.e)}`);
    if (vw <= 600 && a.e.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]), select, textarea') && parseFloat(css(a.e).fontSize) < 16) out.push(`an iPhone zooms in on this field (${css(a.e).fontSize}): ${name(a.e)}`);
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      if (a.e.contains(b.e) || b.e.contains(a.e) || (a.fix || b.fix) && a.fix !== b.fix || a.e.closest('footer,header') !== b.e.closest('footer,header') && root || a.sl !== b.sl) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 2 && y > 2 && !(css(a.e).position === 'absolute' || css(b.e).position === 'absolute')) out.push(`on top of each other: ${name(a.e)} and ${name(b.e)}`);
      else if (a.e.matches('.btn') && b.e.matches('.btn') && ((x > 2 && y > -4) || (y > 2 && x > -4))) out.push(`touching: ${name(a.e)} and ${name(b.e)}`);
    }
  }
  for (const f of all.filter((e) => css(e).position === 'fixed' && e.getBoundingClientRect().height > vh + 2 && css(e).overflowY === 'visible' && e.id !== 'customizer-panel')) out.push('taller than the screen and cannot be scrolled: ' + name(f));
  return [...new Set(out)];
}
/** At the end of the page: is anything to press hidden behind a bar fixed to the bottom? */
export async function hiddenAtTheEnd(page) {
  // A page that is still loading grows after it was scrolled: go to the end until its height stays the same.
  await page.evaluate(async () => {
    for (let before = -1, i = 0; i < 20 && before !== document.documentElement.scrollHeight; i++) {
      before = document.documentElement.scrollHeight;
      scrollTo({ top: before, behavior: 'instant' });
      await new Promise((done) => setTimeout(done, 150));
    }
  });
  return page.evaluate(() => {
    const bar = document.querySelector('#tabbar'), r = bar && bar.getBoundingClientRect();
    if (!r || !r.height || document.querySelector('#view-discover.active') /* more is added at the end */ || getComputedStyle(bar).display === 'none') return [];
    return [...document.querySelectorAll('.view.active button, .view.active a, .site-footer a, .site-footer button')].filter((e) => { const b = e.getBoundingClientRect(); return b.height && b.bottom > r.top + 2 && b.top < innerHeight && !e.closest('#tabbar') && e.checkVisibility() && !['fixed', 'sticky'].includes(getComputedStyle(e).position); }).map((e) => 'behind the bottom bar: ' + e.textContent.trim().slice(0, 30));
  });
}
