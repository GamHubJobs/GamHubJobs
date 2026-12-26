// The GamHub Jobs logo, drawn once here. `node scripts/brand.mjs` writes every version into assets/brand/ and the
// browser icons beside index.html. It needs Chrome and the test tools (npm ci in tests/) to make the PNG files.
// The letters are Plus Jakarta Sans Bold turned into shapes (licence: assets/fonts/OFL-PlusJakartaSans.txt),
// so the logo files look the same on computers that do not have the font.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/brand');
export const COLOURS = { gold: '#C89B3C', brown: '#2A1B0A', bronze: '#8A6100', white: '#FFFFFF', night: '#0E1117' };
const { gold, brown, bronze, white, night } = COLOURS;

/* The symbol: a briefcase that is also a G. Every bar of the letter is 44 wide, and so is the gap under its crossbar. */
const CASE = 'M308 44A44 44 0 0 0 264 0H66A66 66 0 0 0 0 66V176A66 66 0 0 0 66 242H242A66 66 0 0 0 308 176V110H154V154H264V176A22 22 0 0 1 242 198H66A22 22 0 0 1 44 176V66A22 22 0 0 1 66 44Z';
const HANDLE = 'M80 0V-26A40 40 0 0 1 120 -66H188A40 40 0 0 1 228 -26V0H192V-26A4 4 0 0 0 188 -30H120A4 4 0 0 0 116 -26V0Z';
/* The same symbol for 16 to 40 pixels: heavier, and drawn on whole pixels so its edges stay sharp. */
const SMALL = 'M24 4A4 4 0 0 0 20 0H5A5 5 0 0 0 0 5V15A5 5 0 0 0 5 20H19A5 5 0 0 0 24 15V8H12V12H20V15A1 1 0 0 1 19 16H5A1 1 0 0 1 4 15V5A1 1 0 0 1 5 4ZM6 0V-2A2 2 0 0 1 8 -4H16A2 2 0 0 1 18 -2V0H16V-2H8V0Z';

const WORD = { gamhub: 'M425 12Q345 12 277 -17Q209 -46 158 -98Q107 -150 79 -220Q50 -290 50 -373Q50 -456 78 -526Q105 -597 156 -648Q206 -700 274 -728Q342 -757 422 -757Q502 -757 566 -730Q629 -703 673 -658Q717 -614 736 -561L615 -503Q594 -561 544 -597Q494 -633 422 -633Q352 -633 299 -600Q245 -567 216 -509Q186 -451 186 -373Q186 -295 217 -236Q247 -178 301 -145Q355 -112 425 -112Q482 -112 530 -134Q578 -157 607 -198Q636 -240 636 -297L636 -354L698 -300L422 -300L422 -415L772 -415L772 -340Q772 -254 743 -188Q714 -122 665 -77Q615 -33 553 -10Q491 12 425 12ZM1012 12Q955 12 913 -7Q871 -26 848 -61Q825 -97 825 -144Q825 -189 845 -224Q865 -260 907 -284Q949 -308 1013 -318L1191 -347L1191 -247L1038 -221Q999 -214 980 -196Q961 -178 961 -149Q961 -121 983 -104Q1004 -88 1036 -88Q1077 -88 1109 -105Q1140 -123 1158 -154Q1175 -185 1175 -222L1175 -362Q1175 -397 1148 -420Q1120 -444 1075 -444Q1033 -444 1001 -421Q968 -399 953 -362L846 -414Q862 -457 897 -488Q931 -520 978 -538Q1025 -556 1080 -556Q1147 -556 1198 -531Q1249 -507 1278 -463Q1306 -420 1306 -362L1306 0L1182 0L1182 -93L1210 -95Q1189 -60 1160 -36Q1131 -13 1094 0Q1057 12 1012 12ZM1405 0L1405 -544L1528 -544L1528 -418L1514 -439Q1529 -498 1574 -527Q1619 -556 1680 -556Q1747 -556 1798 -521Q1849 -486 1864 -429L1827 -426Q1852 -491 1902 -523Q1952 -556 2017 -556Q2075 -556 2121 -530Q2166 -504 2192 -457Q2218 -411 2218 -350L2218 0L2087 0L2087 -319Q2087 -355 2074 -381Q2061 -407 2038 -421Q2015 -436 1982 -436Q1951 -436 1927 -421Q1903 -407 1890 -381Q1877 -355 1877 -319L1877 0L1746 0L1746 -319Q1746 -355 1733 -381Q1720 -407 1697 -421Q1673 -436 1641 -436Q1610 -436 1586 -421Q1562 -407 1549 -381Q1536 -355 1536 -319L1536 0ZM2318 0L2318 -745L2454 -745L2454 -420L2771 -420L2771 -745L2908 -745L2908 0L2771 0L2771 -300L2454 -300L2454 0ZM3212 12Q3149 12 3103 -16Q3056 -44 3032 -94Q3007 -144 3007 -211L3007 -544L3138 -544L3138 -222Q3138 -188 3152 -162Q3165 -137 3191 -122Q3216 -108 3248 -108Q3280 -108 3305 -122Q3330 -137 3344 -163Q3358 -189 3358 -225L3358 -544L3489 -544L3489 0L3365 0L3365 -107L3376 -88Q3357 -38 3314 -13Q3270 12 3212 12ZM3886 12Q3827 12 3778 -11Q3728 -35 3699 -79L3712 -105L3712 0L3589 0L3589 -757L3720 -757L3720 -436L3700 -463Q3728 -507 3776 -531Q3824 -556 3887 -556Q3964 -556 4026 -518Q4088 -480 4125 -416Q4161 -352 4161 -272Q4161 -193 4125 -128Q4089 -63 4027 -25Q3965 12 3886 12ZM3871 -108Q3916 -108 3951 -129Q3986 -150 4006 -187Q4025 -224 4025 -272Q4025 -320 4006 -356Q3986 -393 3951 -414Q3916 -436 3871 -436Q3828 -436 3794 -415Q3759 -394 3740 -356Q3720 -319 3720 -272Q3720 -224 3740 -187Q3759 -150 3794 -129Q3828 -108 3871 -108Z', jobs: 'M4373 0L4373 -125L4416 -125Q4464 -125 4493 -152Q4521 -180 4521 -226L4521 -745L4658 -745L4658 -231Q4658 -162 4629 -110Q4599 -58 4545 -29Q4490 0 4416 0ZM5032 12Q4952 12 4887 -25Q4821 -62 4783 -126Q4744 -190 4744 -272Q4744 -354 4783 -418Q4821 -482 4886 -519Q4951 -556 5032 -556Q5112 -556 5177 -519Q5242 -482 5281 -418Q5319 -355 5319 -272Q5319 -190 5280 -126Q5241 -62 5176 -25Q5111 12 5032 12ZM5032 -108Q5076 -108 5110 -129Q5143 -150 5163 -187Q5182 -225 5182 -272Q5182 -320 5163 -356Q5143 -393 5110 -414Q5076 -436 5032 -436Q4987 -436 4953 -414Q4919 -393 4900 -356Q4880 -320 4880 -272Q4880 -225 4900 -187Q4919 -150 4953 -129Q4987 -108 5032 -108ZM5693 12Q5634 12 5585 -11Q5535 -35 5506 -79L5519 -105L5519 0L5396 0L5396 -757L5527 -757L5527 -436L5507 -463Q5535 -507 5583 -531Q5631 -556 5694 -556Q5771 -556 5833 -518Q5895 -480 5932 -416Q5968 -352 5968 -272Q5968 -193 5932 -128Q5896 -63 5834 -25Q5772 12 5693 12ZM5678 -108Q5723 -108 5758 -129Q5793 -150 5813 -187Q5832 -224 5832 -272Q5832 -320 5813 -356Q5793 -393 5758 -414Q5723 -436 5678 -436Q5635 -436 5601 -415Q5566 -394 5547 -356Q5527 -319 5527 -272Q5527 -224 5547 -187Q5566 -150 5601 -129Q5635 -108 5678 -108ZM6253 12Q6166 12 6102 -29Q6037 -71 6013 -142L6111 -189Q6132 -143 6170 -117Q6207 -91 6253 -91Q6289 -91 6310 -107Q6331 -123 6331 -149Q6331 -165 6323 -175Q6314 -186 6300 -193Q6285 -201 6268 -206L6179 -231Q6110 -251 6075 -292Q6039 -333 6039 -389Q6039 -439 6065 -476Q6090 -514 6136 -535Q6181 -556 6240 -556Q6317 -556 6376 -519Q6435 -482 6460 -415L6360 -368Q6346 -405 6313 -427Q6280 -449 6239 -449Q6206 -449 6187 -434Q6168 -419 6168 -395Q6168 -380 6176 -369Q6184 -358 6199 -351Q6213 -344 6232 -338L6319 -312Q6386 -292 6423 -252Q6459 -212 6459 -154Q6459 -105 6433 -67Q6407 -30 6361 -9Q6315 12 6253 12Z', width: 6499 };
const JOBS_ALONE = 'M39 0L39 -125L82 -125Q130 -125 159 -152Q187 -180 187 -226L187 -745L324 -745L324 -231Q324 -162 295 -110Q265 -58 211 -29Q156 0 82 0ZM698 12Q618 12 553 -25Q487 -62 449 -126Q410 -190 410 -272Q410 -354 449 -418Q487 -482 552 -519Q617 -556 698 -556Q778 -556 843 -519Q908 -482 947 -418Q985 -355 985 -272Q985 -190 946 -126Q907 -62 842 -25Q777 12 698 12ZM698 -108Q742 -108 776 -129Q809 -150 829 -187Q848 -225 848 -272Q848 -320 829 -356Q809 -393 776 -414Q742 -436 698 -436Q653 -436 619 -414Q585 -393 566 -356Q546 -320 546 -272Q546 -225 566 -187Q585 -150 619 -129Q653 -108 698 -108ZM1359 12Q1300 12 1251 -11Q1201 -35 1172 -79L1185 -105L1185 0L1062 0L1062 -757L1193 -757L1193 -436L1173 -463Q1201 -507 1249 -531Q1297 -556 1360 -556Q1437 -556 1499 -518Q1561 -480 1598 -416Q1634 -352 1634 -272Q1634 -193 1598 -128Q1562 -63 1500 -25Q1438 12 1359 12ZM1344 -108Q1389 -108 1424 -129Q1459 -150 1479 -187Q1498 -224 1498 -272Q1498 -320 1479 -356Q1459 -393 1424 -414Q1389 -436 1344 -436Q1301 -436 1267 -415Q1232 -394 1213 -356Q1193 -319 1193 -272Q1193 -224 1213 -187Q1232 -150 1267 -129Q1301 -108 1344 -108ZM1919 12Q1832 12 1768 -29Q1703 -71 1679 -142L1777 -189Q1798 -143 1836 -117Q1873 -91 1919 -91Q1955 -91 1976 -107Q1997 -123 1997 -149Q1997 -165 1989 -175Q1980 -186 1966 -193Q1951 -201 1934 -206L1845 -231Q1776 -251 1741 -292Q1705 -333 1705 -389Q1705 -439 1731 -476Q1756 -514 1802 -535Q1847 -556 1906 -556Q1983 -556 2042 -519Q2101 -482 2126 -415L2026 -368Q2012 -405 1979 -427Q1946 -449 1905 -449Q1872 -449 1853 -434Q1834 -419 1834 -395Q1834 -380 1842 -369Q1850 -358 1865 -351Q1879 -344 1898 -338L1985 -312Q2052 -292 2089 -252Q2125 -212 2125 -154Q2125 -105 2099 -67Q2073 -30 2027 -9Q1981 12 1919 12Z', GAMHUB_WIDTH = 4200, CAP = 745 / 1000;

const svg = (w, h, body, title = 'GamHub Jobs') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">${body}</svg>\n`;
const at = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const p = (d, fill) => `<path fill="${fill}" d="${d}"/>`;
const symbol = (fill) => p(CASE + HANDLE, fill);
/* The tile is 512 wide; the symbol fills 64% of it. `cut` makes the symbol a hole, for one-colour printing. */
const inTile = (fill) => at(93, 163, 1.06, symbol(fill));
const tile = (back, front) => `<rect width="512" height="512" rx="112" fill="${back}"/>` + inTile(front);
const cutTile = (fill) => `<mask id="g"><rect width="512" height="512" fill="#fff"/>${inTile('#000')}</mask><rect width="512" height="512" rx="112" fill="${fill}" mask="url(#g)"/>`;
const fullBleed = (scale) => `<rect width="512" height="512" fill="${gold}"/>` + at(256 - 154 * scale, 256 - 88 * scale, scale, symbol(brown));
const smallTile = `<rect width="32" height="32" rx="7" fill="${gold}"/>` + at(4, 8, 1, p(SMALL, brown));

const FS = 84, H = 120, GAP = 28, base = (H + FS * CAP) / 2;
function primary(icon, a, b) {
  return svg(Math.ceil(H + GAP + WORD.width * FS / 1000), H, at(0, 0, H / 512, icon) + at(H + GAP, base, FS / 1000, p(WORD.gamhub, a) + p(WORD.jobs, b)));
}
function compact(icon, a, b) {
  const fs = 62, x = H + 22;
  return svg(Math.ceil(x + GAMHUB_WIDTH * fs / 1000), H, at(0, 0, H / 512, icon) + at(x, 8 + fs * CAP, fs / 1000, p(WORD.gamhub, a)) + at(x, H - 8, fs / 1000, p(JOBS_ALONE, b)));
}
const files = {
  'logo-on-light.svg': primary(tile(gold, brown), brown, bronze),
  'logo-on-dark.svg': primary(tile(gold, brown), white, gold),
  'logo-black.svg': primary(cutTile('#000000'), '#000000', '#000000'),
  'logo-white.svg': primary(cutTile(white), white, white),
  'logo-compact-on-light.svg': compact(tile(gold, brown), brown, bronze),
  'logo-compact-on-dark.svg': compact(tile(gold, brown), white, gold),
  'icon.svg': svg(512, 512, tile(gold, brown)),
  'icon-small.svg': svg(32, 32, smallTile),
  'icon-black.svg': svg(512, 512, cutTile('#000000')),
  'icon-white.svg': svg(512, 512, cutTile(white)),
};

/* ── Pictures ── */
const inline = (name, height) => files[name].replace('<svg ', `<svg style="height:${height}px;display:block" `);
const cover = (w, h, logo) => `<div style="width:${w}px;height:${h}px;background:${night};display:flex;align-items:center;justify-content:center">${inline('logo-on-dark.svg', logo)}</div>`;
const font = `data:font/woff2;base64,${readFileSync(path.join(ROOT, 'assets/fonts/jakarta-latin-v1.woff2')).toString('base64')}`;
const card = `<style>@font-face{font-family:J;src:url(${font}) format('woff2');font-weight:200 800}</style>
<div style="width:1200px;height:630px;background:${night};color:#fff;font-family:J;box-sizing:border-box;padding:76px 84px;position:relative">${inline('logo-on-dark.svg', 84)}
<div style="font-weight:800;font-size:74px;line-height:82px;letter-spacing:-.03em;margin-top:64px">Jobs and talent<br>in The Gambia</div>
<div style="font-size:32px;color:#C6CCD6;margin-top:22px">Find a job, build your CV and cover letter, or post a vacancy.</div>
<div style="font-weight:700;font-size:29px;color:#E5B64A;position:absolute;left:84px;bottom:68px">gamhubjobs.com</div></div>`;
const square = (body, size) => svg(512, 512, body).replace('<svg ', `<svg style="display:block;width:${size}px;height:${size}px" `);

async function pictures() {
  const { chromium } = createRequire(path.join(ROOT, 'tests/package.json'))('playwright-core');
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 2000, height: 1200 } });
  const shot = async (html, file) => {
    await page.setContent(`<style>body{margin:0}#x{display:block;width:max-content}</style><div id="x">${html}</div>`);
    await page.evaluate(() => document.fonts.ready);
    return page.locator('#x').screenshot({ omitBackground: true, ...(file && { path: path.join(ROOT, file) }) });
  };
  for (const name of Object.keys(files)) {
    if (name.startsWith('logo')) await shot(inline(name, 480), 'assets/brand/' + name.replace('.svg', '.png'));
  }
  for (const name of ['icon.svg', 'icon-black.svg', 'icon-white.svg']) await shot(inline(name, 512), 'assets/brand/' + name.replace('.svg', '-512.png'));
  await shot(inline('icon.svg', 1024), 'assets/brand/icon-1024.png');
  await shot(inline('icon.svg', 192), 'assets/brand/icon-192.png');
  await shot(square(fullBleed(.86), 512), 'assets/brand/icon-maskable-512.png');
  await shot(square(fullBleed(.92), 1080), 'assets/brand/social-profile-1080.png');
  await shot(cover(1640, 624, 150), 'assets/brand/social-cover-facebook-1640x624.png');
  await shot(cover(1500, 500, 130), 'assets/brand/social-cover-x-1500x500.png');
  await shot(cover(1128, 191, 76), 'assets/brand/social-cover-linkedin-1128x191.png');
  await shot(card, 'assets/social-card.png');
  await shot(inline('icon.svg', 192), 'favicon.png');
  await shot(square(fullBleed(1), 180), 'apple-touch-icon.png');
  const cell = (label, bg, ink, body, wide) => `<div style="background:${bg};color:${ink};padding:22px 28px;border-radius:16px;grid-column:span ${wide}">${label}<div style="display:flex;gap:28px;align-items:center;height:130px">${body}</div></div>`;
  await shot(`<style>@font-face{font-family:J;src:url(${font}) format('woff2');font-weight:200 800}</style><div style="width:1400px;box-sizing:border-box;padding:28px;background:#E9E6E0;font:600 17px J;display:grid;grid-template-columns:repeat(6,1fr);gap:20px">${[
    cell('Primary, on light', white, bronze, inline('logo-on-light.svg', 92), 3), cell('Primary, on dark', night, gold, inline('logo-on-dark.svg', 92), 3),
    cell('Compact, on light', white, bronze, inline('logo-compact-on-light.svg', 92), 3), cell('Compact, on dark', night, gold, inline('logo-compact-on-dark.svg', 92), 3),
    cell('One colour, black', white, '#333', inline('logo-black.svg', 72) + inline('icon-black.svg', 72), 3), cell('One colour, white', bronze, white, inline('logo-white.svg', 72) + inline('icon-white.svg', 72), 3),
    cell('Icon: 96, 64 and 48 pixels; small version: 32, 24 and 16', white, bronze, [96, 64, 48].map((z) => inline('icon.svg', z)).join('') + [32, 24, 16].map((z) => inline('icon-small.svg', z)).join(''), 4),
    cell('Profile picture, cut to a circle', white, bronze, `<div style="border-radius:50%;overflow:hidden">${square(fullBleed(.92), 110)}</div>`, 2),
  ].join('')}</div>`, 'docs/brand-overview.png');
  const sizes = [16, 32, 48];   // favicon.ico holds the three sizes browsers and Windows ask for
  const png = []; for (const z of sizes) png.push(await shot(inline('icon-small.svg', z)));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  png.forEach((b, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = sizes[i]; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(offset, o + 12); offset += b.length; });
  writeFileSync(path.join(ROOT, 'favicon.ico'), Buffer.concat([head, ...png]));
  await browser.close();
}

mkdirSync(OUT, { recursive: true });
for (const [name, body] of Object.entries(files)) writeFileSync(path.join(OUT, name), body);
writeFileSync(path.join(ROOT, 'favicon.svg'), files['icon-small.svg']);
await pictures();
console.log(`Wrote ${Object.keys(files).length} drawings and their pictures into assets/brand/`);
