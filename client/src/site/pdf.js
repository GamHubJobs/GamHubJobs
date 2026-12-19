/* Makes the PDF in the browser, so nobody's CV is sent to another service. */
//#site script.js: fitCVToOnePage, fitCoverLetterToOnePage

const LIBRARY = { src: 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  integrity: 'sha384-Yv5O+t3uE3hunW8uyrbpPW3iw6/5/Y7HitWJBLgqfMoA36NogMmy+8wWZMpn3HWc', crossOrigin: 'anonymous' };
let loading;
const library = () => loading ??= new Promise((resolve, reject) => {
  const script = Object.assign(document.createElement('script'), LIBRARY, { onload: () => resolve(window.html2pdf) });
  script.onerror = () => { loading = undefined; script.remove(); reject(new Error('The PDF tool could not load. Check your internet and try again, or use Print.')); };
  document.head.append(script);
});

const PT = 0.75; // one pixel in PDF points
const A4 = [595.28, 841.89];
const KEEP = ['.cv-keep', '.cv-entry', '.cv-ref', '.cv-bullets li', '.cv-skill-grid li', '.cv-summary', '.cl-letter-para', '.cl-letter-closing'];
const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

/** Where each line of text sits. One entry per line, in reading order. */
function textLines(root) {
  const origin = root.getBoundingClientRect();
  const lines = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = getComputedStyle(node.parentElement);
    let line;
    for (const word of node.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      const box = range.getClientRects()[0];
      if (!box) continue;
      const text = style.textTransform === 'uppercase' ? word[0].toUpperCase() : word[0];
      if (line && Math.abs(line.y - (box.top - origin.top)) < 2) { line.text += ` ${text}`; line.right = box.right - origin.left; }
      else lines.push(line = { text, x: box.left - origin.left, y: box.top - origin.top, right: box.right - origin.left, height: box.height, size: parseFloat(style.fontSize) });
    }
  }
  return lines;
}
// The built-in PDF font covers Western European letters, which is what it can hold here.
const plain = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();

/** The page is drawn as a picture. This adds the same words invisibly on top, so the text can
    be searched, copied, and read by screen readers and by employers' software. */
function addText(pdf, lines, pageHeight, margin) {
  pdf.setFont('helvetica', 'normal');
  for (const l of lines) {
    const text = plain(l.text);
    if (!text) continue;
    const middle = l.y + l.height / 2;
    const page = Math.floor(middle / pageHeight);
    if (page >= pdf.internal.getNumberOfPages()) continue;
    pdf.setPage(page + 1);
    pdf.setFontSize(l.size * PT);
    const width = pdf.getTextWidth(text);
    pdf.text(text, l.x * PT, margin + (middle - page * pageHeight + l.size * 0.35) * PT,
      { renderingMode: 'invisible', horizontalScale: width ? Math.min(3, ((l.right - l.x) * PT) / width) : 1 });
  }
}

/** paper: an element built like the preview. Returns { blob, pages }. */
export async function makePdf(paper, { letter = false, title }) {
  const html2pdf = await library();
  const margin = letter ? 0 : 21;
  const shell = document.createElement('div');
  shell.className = 'pdf-shell'; shell.ariaHidden = 'true';
  shell.append(paper);
  document.body.append(shell);
  try {
    await document.fonts.ready;
    await Promise.all([...paper.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    await frames();
    const room = Math.floor((A4[1] - margin * 2) / PT) - 2;
    paper.style.minHeight = '0';
    (letter ? fitCoverLetterToOnePage : fitCVToOnePage)(paper, room);
    if (paper.scrollHeight <= room) paper.style.minHeight = `${room}px`;

    let lines; let pageHeight;
    const pdf = await html2pdf().set({
      margin: [margin, 0, margin, 0], image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, logging: false, scrollX: 0, scrollY: 0, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'pt', format: A4, orientation: 'portrait', compress: true },
      pagebreak: { mode: ['css', 'legacy'], avoid: KEEP },
    }).from(paper).toContainer().get('container', (c) => { lines = textLines(c); }).toCanvas()
      .get('canvas', (c) => { pageHeight = Math.floor(c.width * ((A4[1] - margin * 2) / A4[0])) / 2; })
      .toPdf().get('pdf');
    addText(pdf, lines, pageHeight, margin);
    pdf.setProperties({ title });
    return { blob: pdf.output('blob'), pages: pdf.internal.getNumberOfPages() };
  } finally { shell.remove(); }
}

export const fileName = (name, kind) => `${[name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, ''), kind].filter(Boolean).join('-')}.pdf`;
export function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
