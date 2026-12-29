// The GamHub Jobs mascot as a flat drawing with joints. The face, hair, sweatshirt and proportions follow the owner's reference
// picture (853 x 1280), and every number for the body here is a place in that picture. Scenes only choose a pose: man({...}).
const r1 = (n) => Math.round(n * 10) / 10;
export const C = { skin: '#C4713C', skinL: '#D48753', skinD: '#A0572A', skinDD: '#7C3F1B', hair: '#15100E', hairL: '#3A302B', top: '#A65C2E', topL: '#B96C3A', topD: '#87481F', topDD: '#6B3715', leg: '#26262C', legL: '#383841', legD: '#19191E', gold: '#D9A441', white: '#FFF9EE' };

/* Capital letters as strokes, 10 high: drawings inside a picture file cannot use the website's fonts. */
const L = { A: [7, 'M0 10 3.5 0 7 10M1.3 6.8h4.4'], B: [6, 'M0 0h3.4a2.4 2.4 0 0 1 0 4.8H0M0 0v10h3.6a2.6 2.6 0 0 0 0-5.2'], C: [6, 'M6 2.6C6 1 4.800 0 3 0S0 1 0 3v4c0 2 1.200 3 3 3s3-1 3-2.600'], D: [6, 'M0 0h2.800C5 0 6 1.400 6 3.500v3C6 8.600 5 10 2.800 10H0z'], E: [5, 'M5 0H0v10h5M0 4.900h4.300'], F: [5, 'M5 0H0v10M0 5h4.200'], G: [6.4, 'M6.200 2.600C6.200 1 5 0 3.200 0S0 1 0 3v4c0 2 1.300 3 3.200 3s3.200-1 3.200-3V5.400H3.600'], H: [6, 'M0 0v10M6 0v10M0 5h6'], I: [0, 'M0 0v10'], J: [5, 'M5 0v7c0 2-.9 3-2.500 3S0 9 0 7.200'], K: [6, 'M0 0v10M6 0 0 6M2.200 4.200 6 10'], L: [4.800, 'M0 0v10h4.800'], M: [8, 'M0 10V0l4 6 4-6v10'], N: [6.200, 'M0 10V0l6.200 10V0'], O: [6.400, 'M0 3c0-2 1.300-3 3.200-3s3.200 1 3.200 3v4c0 2-1.300 3-3.200 3S0 9 0 7z'], P: [6, 'M0 10V0h3.300a2.700 2.700 0 0 1 0 5.600H0'], Q: [6.400, 'M0 3c0-2 1.300-3 3.200-3s3.200 1 3.200 3v4c0 2-1.300 3-3.200 3S0 9 0 7zM4 7.500l2.800 3'], R: [6, 'M0 10V0h3.300a2.600 2.600 0 0 1 0 5.200H0M3.200 5.200 6 10'], S: [5.800, 'M5.600 2.400C5.500.8 4.400 0 2.900 0 1.200 0 .2 1 .2 2.500c0 3.400 5.600 1.600 5.600 5C5.800 9.100 4.600 10 2.900 10 1.200 10 .1 9.100 0 7.400'], T: [6, 'M0 0h6M3 0v10'], U: [6, 'M0 0v7c0 2 1.100 3 3 3s3-1 3-3V0'], V: [7, 'M0 0l3.500 10L7 0'], W: [9.500, 'M0 0l2.300 10L4.750 2 7.200 10 9.500 0'], X: [6.500, 'M0 0l6.500 10M6.500 0 0 10'], Y: [6.600, 'M0 0l3.300 5.200L6.600 0M3.300 5.200V10'], Z: [6, 'M0 0h6L0 10h6'], '?': [5.400, 'M0 2.600C0 1 1.100 0 2.700 0s2.700 1 2.700 2.500C5.400 4.600 2.700 4.700 2.700 6.900M2.700 9.900v.1'], '!': [0, 'M0 0v6.600M0 9.900v.1'], ' ': [3, ''], 4: [6, 'M4.500 10V0L0 7h6'], 0: [6, 'M0 3c0-2 1.200-3 3-3s3 1 3 3v4c0 2-1.200 3-3 3S0 9 0 7z'], 1: [2.500, 'M0 1.800 2.500 0v10'] };
export const width = (s, h, gap = 3) => [...s].reduce((w, c) => w + L[c][0] + gap, -gap) * h / 10;
/** Text with its left edge (or its middle, with mid) at x and its top at y. */
export function text(s, x, y, h, { w = 2.2, c = C.white, gap = 3, mid } = {}) {
  let at = 0, d = ''; const k = h / 10; if (mid) x -= width(s, h, gap) / 2;
  for (const ch of s) { if (L[ch][1]) d += `<path transform="translate(${r1(at)})" d="${L[ch][1]}"/>`; at += L[ch][0] + gap; }
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(k * 10) / 10})" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${d}</g>`;
}

/* A sleeve or trouser leg: one smooth shape along start, joint, end, with its own width at each. */
function limb([a, b, c], [wa, wb, wc], n = 5) {
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], k = 0.34;
  const b1 = mix(b, a, k), b2 = mix(b, c, k), mid = [];
  for (let i = 0; i <= n; i++) mid.push([mix(a, b1, i / n), wa + (wb - wa) * (i / n) * (1 - k)]);
  for (let i = 1; i < 6; i++) { const t = i / 6; mid.push([mix(mix(b1, b, t), mix(b, b2, t), t), wa + (wb - wa) * (1 - k) + (wb - (wa + (wb - wa) * (1 - k))) * t]); }
  for (let i = 0; i <= n; i++) mid.push([mix(b2, c, i / n), wb + (wc - wb) * (i / n)]);
  const dir = mid.map((_, i) => { const p = mid[Math.max(0, i - 1)][0], q = mid[Math.min(mid.length - 1, i + 1)][0], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / d, (q[0] - p[0]) / d]; });
  const side = (f) => mid.map(([p, w], i) => [p[0] + dir[i][0] * w * f, p[1] + dir[i][1] * w * f]);
  const smooth = (p) => p.slice(1).map((q, i) => { const o = p[Math.max(0, i - 1)], s = p[i], e = p[Math.min(p.length - 1, i + 2)]; return `C${[s[0] + (q[0] - o[0]) / 6, s[1] + (q[1] - o[1]) / 6, q[0] - (e[0] - s[0]) / 6, q[1] - (e[1] - s[1]) / 6, ...q].map(r1).join(' ')}`; }).join('');
  const area = (f, g, cap) => { const p = side(f), q = side(g).reverse(); return `M${p[0].map(r1).join(' ')}${smooth(p)}L${q[0].map(r1).join(' ')}${smooth(q)}${cap ? `A${r1(wa / 2)} ${r1(wa / 2)} 0 0 0 ${p[0].map(r1).join(' ')}` : ''}z`; };
  const sharp = ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / (Math.hypot(a[0] - b[0], a[1] - b[1]) * Math.hypot(c[0] - b[0], c[1] - b[1])) > 0.15; // a tight bend: no shade, it would cross itself
  const low = dir.reduce((s, d) => s + d[1], 0) >= 0 ? 1 : -1; // the shaded side is the lower one
  return { all: area(0.5, -0.5, 1), shade: sharp ? '' : area(0.5 * low, 0.24 * low), angle: Math.atan2(c[1] - b[1], c[0] - b[0]) * 180 / Math.PI - 90 };
}

/* Hands, drawn from the wrist (0 0) outwards along +y. "back" is behind the thing that is held, "front" before it. */
const line = (d, w, c) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const wrist = `<path fill="${C.skinD}" d="M-19-8h38v22h-38z"/>`;
const palm = `<path fill="${C.skin}" d="M-19-4h38c2 12 12 20 13 36 1 18-8 30-31 30s-33-11-32-29C-30 18-21 9-19-4z"/>`;
const curl = line('M-22 42v15M-7.500 44v18M7.500 44v17M22 41v14', 15.500, C.skin) + line('M-14.700 40v22M0 42v23M14.800 41v21', 2.200, C.skinD);
const HANDS = {
  grip: (m) => [wrist + palm, curl + line(`M${-24 * m} 20c${8 * m} 10 ${18 * m} 11 ${32 * m} 8`, 15, C.skin) + line(`M${-14 * m} 35c${10 * m} 3 ${17 * m} 2 ${25 * m} 0`, 2.200, C.skinD)],
  point: (m) => [wrist + palm + line(`M${-21 * m} 44v58`, 15.500, C.skin), line('M-7.500 44v18M7.500 44v17M22 41v14', 15.500, C.skin).replace('M22', `M${22 * m}`) + line(`M${-13.500 * m} 46v18M0 42v23M${14.800 * m} 41v21`, 2.200, C.skinD) + line(`M${-22 * m} 18c${8 * m} 12 ${16 * m} 14 ${28 * m} 13`, 15, C.skin)],
  open: (m) => ['', wrist + palm + line(`M${-22 * m} 50l${-7 * m} 36M${-8 * m} 56l${-2 * m} 45M${8 * m} 56l${4 * m} 42M${22 * m} 48l${9 * m} 31`, 15.500, C.skin) + line(`M${-22 * m} 24c${-10 * m} 8 ${-18 * m} 14 ${-25 * m} 26`, 16.500, C.skin) + line(`M${-15 * m} 50l${-2 * m} 14M0 54v14M${15 * m} 50l${2.500 * m} 13`, 2.200, C.skinD) + line(`M${-12 * m} 24c${5 * m} 8 ${14 * m} 11 ${24 * m} 8`, 2.200, C.skinD)],
  hold: (m) => [wrist + palm + line(`M-22 46v30M-7.500 50v36M7.500 50v34M22 46v27`, 15.500, C.skin) + line('M-14.700 50v26M0 52v32M14.800 51v24', 2.200, C.skinD), line(`M${-20 * m} 16c${-4 * m} 16 ${2 * m} 28 ${10 * m} 40`, 17, C.skin) + line(`M${-11 * m} 14c${-4 * m} 14 ${2 * m} 25 ${9 * m} 33`, 2.200, C.skinD)],
};
/** arm({ side: 'l' | 'r', elbow, wrist, hand, thumb: 1 | -1, item, turn }): item is drawn between the palm and the fingers, in the body's own numbers. */
export function arm({ side = 'l', shoulder, elbow, wrist: w, hand = 'grip', thumb = 1, item = '', turn = 0, cls = '' }) {
  const s = shoulder || (side === 'l' ? [299, 332] : [553, 332]), l = limb([s, elbow, w], [74, 70, 54]), [back, front] = HANDS[hand](thumb);
  const at = `<g transform="translate(${w.map(r1).join(' ')}) rotate(${r1(l.angle)})">`, inHand = `${at}<g transform="translate(0 26) rotate(${turn}) scale(1.080)">`;
  return `<g${cls ? ` class="${cls}"` : ''}><path fill="none" stroke="${C.topDD}" stroke-opacity=".6" stroke-width="5" d="${l.all}"/><path fill="${C.top}" d="${l.all}"/><path fill="${C.topD}" opacity=".8" d="${l.shade}"/>`
    + `${back ? `${inHand}${back}</g></g>` : ''}${at}<path fill="${C.topD}" d="M-28-4c10-4 46-4 56 0l-3 32c-8 4-42 4-50 0z"/><path fill="none" stroke="${C.topDD}" stroke-width="2" stroke-opacity=".7" d="M-28-3c10-4 46-4 56 0M-16 2l1 24M-5 1v26M6 1v26M17 2l-1 24"/></g>${item}${inHand}${front}</g></g></g>`;
}
/** leg({ hip, knee, ankle, foot: degrees }) */
export function leg({ hip, knee, ankle, foot = 0, m = 1 }) {
  const l = limb([hip, knee, ankle], [122, 92, 74]);
  return `<g transform="translate(${ankle.join(' ')}) rotate(${foot})"><path fill="${C.skinD}" d="M-22-6h44v36h-44z"/><path fill="${C.white}" d="M${-34 * m} 60h${92 * m}c${10 * m} 0 ${10 * m} 20 0 20H${-34 * m}c${-7 * m} 0 ${-7 * m} -20 0-20z"/><path fill="${C.leg}" d="M${-34 * m} 62c${-3 * m}-16 0-34 ${5 * m}-46 ${16 * m} 10 ${36 * m} 10 ${50 * m} 0 ${10 * m} 16 ${36 * m} 20 ${41 * m} 46z"/><path fill="none" stroke="${C.legL}" stroke-width="3" d="M${-26 * m} 20c${14 * m} 9 ${32 * m} 9 ${45 * m} 1"/></g>`
    + `<path fill="${C.leg}" d="${l.all}"/><path fill="${C.legD}" opacity=".7" d="${l.shade}"/><g transform="translate(${ankle.join(' ')}) rotate(${r1(l.angle)})"><path fill="${C.legL}" d="M-39-16h78v18h-78z"/></g>`;
}

/* The head, traced from an enlarged part of the reference (its middle is x 335). */
const curls = (() => { // the bumpy edge of the flat top, from left to right
  const p = [[113, 204], [111, 178], [118, 150], [134, 126], [152, 105], [174, 88], [197, 72], [222, 58], [250, 48], [279, 40], [308, 37], [337, 35], [366, 37], [395, 42], [424, 50], [451, 62], [476, 77], [500, 95], [521, 116], [538, 139], [550, 165], [554, 190], [553, 208]];
  return `M${p[0]}` + p.slice(1).map((q) => `A19 19 0 0 1 ${q}`).join('');
})();
const texture = 'M160 140q9-11 19-2M205 104q10-11 20-1M254 78q10-10 20 0M306 66q10-10 20 0M360 68q10-10 20 1M412 80q10-9 19 2M460 106q10-8 17 4M500 142q9-6 14 5M184 168q9-10 18-1M232 136q10-10 20 0M286 112q10-10 20 0M340 108q10-10 20 0M394 118q10-9 19 1M444 144q9-9 17 2M476 176q9-7 15 3M150 186q8-9 16-1M268 158q10-9 19 0M326 152q10-9 19 0M382 158q10-9 18 1M520 184q7-6 12 3';
const MOUTHS = {
  smile: `<path fill="#A34E2E" d="M250 511c24-6 44-10 60-10 12 0 20 4 29 4s18-4 30-4c16 0 38 4 60 10-14 42-46 66-90 66s-75-24-89-66z"/><path fill="#7A2F1A" d="M262 516c26 5 50 8 78 8s52-3 77-8c-14 24-42 38-77 38s-64-14-78-38z"/><path fill="#FFFDF8" d="M270 519c24 5 46 7 70 7s46-2 69-7c-14 18-40 27-69 27s-56-9-70-27z"/><path fill="none" stroke="${C.skinDD}" stroke-width="6" stroke-linecap="round" d="M243 506c4 6 10 8 18 9M436 506c-4 6-10 8-18 9"/>`,
  open: `<path fill="#5E2114" d="M256 508c54 14 114 14 168 0-4 50-40 80-84 80s-80-30-84-80z"/><path fill="#FFFDF8" d="M264 511c50 12 102 12 152 0-1 10-4 18-8 24-44 10-92 10-136 0-4-6-7-14-8-24z"/><path fill="#C4604A" d="M296 572c24-16 64-16 88 0-12 11-27 16-44 16s-32-5-44-16z"/>`,
  calm: `<path fill="none" stroke="${C.skinDD}" stroke-width="7" stroke-linecap="round" d="M268 526c42 24 102 24 146-4"/><path fill="none" stroke="${C.skinD}" stroke-width="5" stroke-linecap="round" d="M310 562c20 7 42 7 62 0"/>`,
  oh: `<ellipse cx="340" cy="536" rx="24" ry="27" fill="#5E2114"/><path fill="none" stroke="#B4593B" stroke-width="6" d="M316 536a24 27 0 0 0 48 0"/>`,
};
const eye = (cx, m, [dx, dy]) => `<g transform="translate(${cx} 374)"><path fill="#FFFDF8" d="M${-48 * m} 2C${-36 * m}-44 ${30 * m}-50 ${48 * m} 16 ${28 * m} 38 ${-26 * m} 40 ${-48 * m} 2z"/><g transform="translate(${dx + 5 * m} ${dy - 1})"><circle r="30" fill="#3B1A0C"/><circle r="25" fill="none" stroke="#6B3517" stroke-width="7" opacity=".8"/><circle r="14" fill="#0E0604"/><circle cx="11" cy="-11" r="8.500" fill="#fff"/></g><path fill="none" stroke="${C.hair}" stroke-width="8" stroke-linecap="round" d="M${-53 * m} 5C${-38 * m}-47 ${30 * m}-53 ${49 * m} 15"/><path fill="none" stroke="${C.skinDD}" stroke-width="3" opacity=".6" d="M${-38 * m} 18C${-20 * m} 37 ${22 * m} 37 ${46 * m} 19"/></g>`;
/** head({ turn: -1..1 (looks left or right), look: [x, y] of the eyes, mouth, brow: up (+) or down (-), tilt: degrees }) */
export function head({ turn = 0, look = [0, 0], mouth = 'smile', brow = 0, tilt = 0 } = {}) {
  const t = turn * 24, ear = (x, m) => `<g transform="translate(${x} 438)${m < 0 ? ' scale(-1 1)' : ''}"><path fill="${C.skin}" d="M36-66C10-84-36-74-36-18c0 44 30 100 66 90z"/><path fill="${C.skinD}" d="M22-44C4-58-20-48-20-16c0 30 18 58 40 58-12-14-8-26-2-38-10-14-10-28 4-48z"/></g>`;
  return `<g transform="translate(310 6.700) scale(.3333) rotate(${tilt} 335 640)">`
    + ear(126 - t * 0.5, 1) + ear(541 - t * 0.5, -1)
    + `<path fill="${C.skin}" d="M124 290l12 82 54 30V280zM541 290l-12 82-50 30V280z"/><path fill="url(#mf)" d="M111 190C116 250 124 310 134 372L190 400V180zM553 194C550 250 542 310 530 372L480 400V180z"/>`
    + `<path fill="${C.skin}" d="M152 366C160 300 172 250 182 178H494C506 250 512 300 518 366 520 420 516 460 508 490 496 540 480 572 462 596 430 640 390 666 336 666S238 640 206 596C186 572 168 536 160 490 152 450 150 410 152 366z"/>`
    + `<path fill="${C.skinD}" opacity=".75" d="M498 210C508 260 513 310 518 366 520 420 516 460 508 490 496 540 480 572 462 596 430 640 390 666 336 666c50-12 88-38 112-78 38-66 58-190 50-378z"/>`
    + `<path fill="url(#mf)" d="M112 192c30-30 60-24 74-6-6 60-12 120-34 184-8 0-14 2-18 2-10-62-18-122-22-180zM553 194c-30-32-58-26-68-8 8 60 16 120 34 184 6 0 8 2 12 2 10-62 18-122 22-178z"/>`
    + `<g transform="translate(${r1(t * 0.35)})"><path fill="${C.hair}" d="${curls}C552 230 548 250 546 262 520 250 500 232 492 212 480 192 450 184 336 183S194 192 184 212C172 234 150 254 118 262 116 250 114 226 113 204z"/>${line(texture, 6, C.hairL)}</g>`
    + `<g transform="translate(${r1(t)})"><g fill="${C.hair}" transform="translate(0 ${-brow})"><path d="M180 328C190 292 220 274 262 272c18-1 30 0 36 1 6 10 7 20 4 31-50-6-86 2-122 24z"/><path d="M497 328C488 292 460 275 420 273c-18-1-28 0-34 1-5 10-6 20-2 31 48-8 82 2 113 23z"/></g>`
    + `<g class="blink">${eye(243, 1, look)}${eye(432, -1, look)}</g>`
    + `<path fill="${C.skinL}" d="M318 380c8-6 34-6 42 0 4 26 10 44 18 62-22 16-56 16-78 0 8-18 14-36 18-62z" opacity=".75"/><path fill="${C.skinD}" d="M283 462c8 14 26 12 34 10 14 12 30 12 44 0 10 2 26 4 34-10-2 22-20 26-32 20-14 8-34 8-48 0-14 6-30 2-32-20z"/><path fill="${C.skinDD}" d="M296 466c8-6 22-4 26 4-10 6-20 4-26-4zM382 466c-8-6-22-4-26 4 10 6 20 4 26-4z"/>`
    + MOUTHS[mouth] + `<path fill="${C.hair}" d="M334 600h11l5 22h-21z" opacity=".55"/><path fill="${C.hair}" d="M264 630c26 4 48 0 74-10 28 10 48 14 73 10-14 26-42 37-74 37s-59-11-73-37z" opacity=".86"/></g></g>`;
}

const text1 = '<g transform="translate(42.500 38) scale(.9)">' + text('GAMHUB', 424.500, 349, 40, { w: 2.500, mid: 1 }) + text('JOBS', 427, 400, 21, { w: 2.300, mid: 1 }) + `<path fill="none" stroke="${C.gold}" stroke-width="6" d="M341 411h36M476 411h36"/></g>`;
const torso = `<path fill="${C.top}" d="M372 252C330 260 296 276 280 304 272 330 282 440 300 540 304 566 306 586 310 606H545C549 590 551 566 555 540 573 440 583 330 575 304 559 276 525 260 478 252z"/>`
  + `<path fill="${C.topD}" d="M575 304C583 330 573 440 555 540 551 566 549 586 545 598H480C520 540 548 430 545 318z"/><path fill="${C.topL}" opacity=".5" d="M292 312C288 400 300 480 316 560 322 500 316 400 322 300z"/>`
  + `<path fill="none" stroke="${C.topD}" stroke-width="4" stroke-linecap="round" d="M330 566c30 10 60 12 90 8M350 540c18 8 34 10 50 8M470 568c18 2 34-2 48-10"/>`
  + `<path fill="${C.topD}" d="M312 594c60 12 172 12 232 0 2 14 1 28-1 38-64 10-166 10-230 0-3-12-3-26-1-38z"/><path stroke="${C.topDD}" stroke-opacity=".5" stroke-width="2" d="M326 602v30M342 604v31M358 605v32M374 606v32M390 607v32M406 607v32M422 607v32M438 607v32M454 607v32M470 606v32M486 605v32M502 604v31M518 603v30"/>`;
const neck = `<path fill="${C.skin}" d="M374 196h91v52c0 20-20 32-45 32s-46-12-46-32z"/><path fill="${C.skinD}" d="M374 206c22 28 68 28 91 0v36c-26 14-64 12-91-14z"/>`;
const collar = `<path fill="${C.topL}" d="M374 240c6 20 24 32 47 32s40-12 45-32c10 2 19 7 25 13-10 26-38 41-70 41s-60-14-71-40c6-7 14-12 24-14z"/><path fill="none" stroke="${C.topDD}" stroke-opacity=".7" stroke-width="2.500" d="M350 254c11 26 39 40 71 40s60-15 70-41M374 240c6 20 24 32 47 32s40-12 45-32"/>`;
/** man({ x, y, s, tilt, head, back, body, front }): x, y is the middle of the hem in the scene, s the size.
    back: arms or legs behind the body; front: arms and things before it. */
export const man = ({ x, y, s = 0.4, tilt = 0, head: h, back = '', front = '', cls = '' }) =>
  `<g transform="translate(${x} ${y}) scale(${s}) rotate(${tilt}) translate(-427 -632)"${cls ? ` class="${cls}"` : ''}>${back}${torso}${neck}${collar}${text1}${head(h)}${front}</g>`;
export const manDefs = `<linearGradient id="mf" x1="0" y1="180" x2="0" y2="385" gradientUnits="userSpaceOnUse"><stop offset=".25" stop-color="${C.hair}"/><stop offset="1" stop-color="${C.hair}" stop-opacity="0"/></linearGradient>`;
/** Shorter numbers, and no digits that say nothing. */
export const tidy = (svg) => svg.replace(/(\.\d*?[1-9])0+(?=[^\d])/g, '$1').replace(/>\s+</g, '><');
