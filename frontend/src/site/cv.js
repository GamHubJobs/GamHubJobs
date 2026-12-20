/* The website's CV templates, choices and writing helpers (see site-code.js). */
//#site script.js: h, sanitizeUrl, sanitizeCVLink, cvHasText, cvNormalize, cvHasContent, buildCVHTML
//#site script.js: PROFESSIONS, PALETTES, FONTS, BUILDER_TIPS, QA_TONES, qaBuildSummary, qaBuildDesc, qaBuildAchievement
//#site script.js: CV_PHOTO_MAX_BYTES, CV_PHOTO_OUTPUT_SIZE, cropPhotoToSquareDataUrl

// What the copied functions read from the page on the website.
let profession = '';
let helper = {};
const loadData = () => ({ profession });
const qaVal = (id) => String(helper[id] ?? '').trim();
const qaGetBlocks = (id) => qaVal(id).split('\n').map((l) => l.trim()).filter(Boolean);

export { BUILDER_TIPS, FONTS, PALETTES, PROFESSIONS, cvHasContent };
export const THEMES = [['classic', 'Classic'], ['minimal', 'Minimal'], ['bold', 'Bold'], ['elegant', 'Elegant']];
export const LANGUAGE_LEVELS = ['Native / Bilingual', 'Fluent', 'Professional Working', 'Intermediate', 'Basic'];

/** Every value is escaped by the website's h(), and links must be http(s). */
export function cvHtml(cv) {
  profession = cv.design.profession;
  return buildCVHTML({ ...cv, linkedin: sanitizeCVLink(cv.linkedin) || cv.linkedin,
    achievements: cv.achievements.map((a) => ({ ...a, link: sanitizeCVLink(a.link), link2: sanitizeCVLink(a.link2) })) });
}

const BUILD = { summary: qaBuildSummary, duties: qaBuildDesc, project: qaBuildAchievement };
export function writeText(kind, answers) { helper = answers; return BUILD[kind](); }

/** Crops a chosen photo to a small square, so it saves and prints quickly. */
export async function readPhoto(file) {
  if (!/^image\/(jpe?g|png)$/.test(file.type)) throw new Error('Please choose a JPG or PNG image.');
  if (file.size > CV_PHOTO_MAX_BYTES) throw new Error('Please choose an image under 2 MB.');
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try { await img.decode(); return cropPhotoToSquareDataUrl(img); } catch { throw new Error('That image could not be read. Please try another.'); } finally { URL.revokeObjectURL(img.src); }
}

/* Palette colours are used for headings on white paper, so pale ones are darkened
   until they are easy to read (a contrast of at least 4.5 to 1). */
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (rgb) => rgb.map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
export function readable(hex) {
  let rgb = channels(hex);
  while (1.05 / (luminance(rgb) + 0.05) < 4.5) rgb = rgb.map((c) => c * 0.94);
  return `rgb(${rgb.map(Math.round).join(', ')})`;
}
export function cvStyle({ palette, font }) {
  const p = PALETTES.find((x) => x.id === palette); const f = FONTS.find((x) => x.id === font);
  return { ...(p && { '--cv-accent': readable(p.primary), '--cv-accent2': readable(p.accent) }), ...(f && { fontFamily: f.body }) };
}
/** Loads a chosen font only when someone picks it. */
export function loadFont(id) {
  const f = FONTS.find((x) => x.id === id);
  if (!f || document.getElementById(`font-${id}`)) return;
  const link = Object.assign(document.createElement('link'), { id: `font-${id}`, rel: 'stylesheet' });
  const names = [...new Set([f.style, ...(f.body.includes('Outfit') ? ['Outfit'] : [])])];
  link.href = `https://fonts.googleapis.com/css2?${names.map((n) => `family=${n.replaceAll(' ', '+')}`).join('&')}&display=swap`;
  document.head.append(link);
}

/* ── The saved draft ── */
const cut = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const ROWS = {
  skills: [60, { name: 60 }], competencies: [60, { name: 60 }], languages: [20, { lang: 80, level: 40 }],
  experience: [30, { title: 100, org: 100, duration: 60, desc: 1000 }], education: [30, { qualification: 100, institution: 100, year: 20 }],
  achievements: [30, { title: 100, tools: 200, desc: 1000, link: 500, link2: 500 }],
  certifications: [30, { name: 120, org: 100, year: 20 }], references: [10, { name: 100, pos: 100, company: 100, contact: 100 }],
};
const TEXT = { fullname: 100, title: 100, email: 254, phone: 30, location: 100, linkedin: 500, summary: 1000 };
export const LIMITS = { ...TEXT, ...Object.fromEntries(Object.entries(ROWS).map(([k, [, f]]) => [k, f])) };

/** Keeps known fields only. Also reads drafts made on the website, which have extra ones. */
export function cleanCv(d = {}) {
  const pick = (o, limits) => Object.fromEntries(Object.entries(limits).map(([k, max]) => [k, cut(o?.[k], max)]));
  return {
    ...pick(d, TEXT), photo: /^data:image\/(jpe?g|png);base64,[a-z0-9+/=]+$/i.test(d.photo) && d.photo.length <= 700_000 ? d.photo : '',
    refsOnRequest: !!d.refsOnRequest,
    ...Object.fromEntries(Object.entries(ROWS).map(([k, [max, f]]) => [k, (Array.isArray(d[k]) ? d[k] : []).slice(0, max).map((r) => pick(r, f))])),
    design: { theme: 'classic', profession: '', palette: '', font: '', ...Object.fromEntries(Object.entries(d.design ?? {}).filter(([, v]) => v).map(([k, v]) => [k, cut(v, 30)])) },
  };
}
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export function cvProblems(cv) {
  return [!cv.fullname.trim() && 'your full name', !cv.title.trim() && 'your professional title', !isEmail(cv.email) && 'a valid email address'].filter(Boolean);
}
