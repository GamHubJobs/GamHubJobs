// Interview timer bar test. usage: node timerbar-e2e.js <appRoot> <outDir>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp/tb'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };

async function setup(browser, w, h, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 }, opts));
  const page = await ctx.newPage(); page._errs = [];
  page.on('pageerror', e => page._errs.push(e.message));
  await page.route('**/*', r => {
    const u = r.request().url(); if (!u.startsWith('http://app.local')) return r.abort();
    const rel = new URL(u).pathname; let fp = path.join(ROOT, rel);
    if (rel === '/' || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { if (path.extname(rel)) return r.fulfill({ status: 404, body: '' }); fp = path.join(ROOT, 'index.html'); }
    return r.fulfill({ path: fp, contentType: { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(fp)] || 'text/plain' });
  });
  await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.ghj-tour-popover,.ghj-tour-ring,#tour-overlay,#wa-channel-overlay,#cookie-banner{display:none!important}'; document.head.appendChild(st); }); });
  await page.goto('http://app.local/');
  await page.waitForFunction(() => typeof ipStartSession === 'function' && typeof JOB_LISTINGS !== 'undefined');
  await page.evaluate(() => { document.querySelector('.ghj-boot-skip')?.click(); });
  return { ctx, page };
}
const scale = (page) => page.evaluate(() => { const f = document.getElementById('ip-timerbar-fill'); if (!f) return null; const m = getComputedStyle(f).transform; if (m === 'none') return 1; return parseFloat(m.split('(')[1]); });
const stage = (page) => page.$eval('#ip-timerbar', e => (e.className.match(/ip-tb-(\w+)/) || [])[1]);
const color = (page) => page.$eval('#ip-timerbar-fill', e => getComputedStyle(e).backgroundColor);
// jump the running question's clock forward by `s` seconds and wait for a tick
async function advance(page, s) {
  await page.evaluate(s => { ipTimerState.started -= s * 1000; ipTimerBarSync(); }, s);
  await page.waitForTimeout(1150);
}
async function startTimed(page, minutes, length) {
  await page.evaluate(({ minutes, length }) => {
    const j = JOB_LISTINGS.find(x => x.requirements) || JOB_LISTINGS[0];
    ipOpenForJob(j.id);
    IP_STATE.setup.timed = true; IP_STATE.setup.minutes = minutes; IP_STATE.setup.length = length || 'quick';
    ipStartSession();
    document.documentElement.classList.remove('ghj-tour-scroll-lock'); document.body.classList.remove('ghj-tour-scroll-lock');
  }, { minutes, length });
  await page.waitForSelector('#ip-timerbar');
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const { ctx, page } = await setup(browser, 1280, 900);
  await startTimed(page, 1);

  // Structure
  ok(await page.isVisible('#ip-timer'), 'numeric countdown visible');
  ok(await page.isVisible('#ip-timerbar-track'), 'timer bar visible');
  ok((await page.$$('#ip-timer')).length === 1, 'exactly one countdown (no duplicate pill)');
  ok(/^(1:00|0:59)$/.test(await page.textContent('#ip-timer')), 'starts at the allocated time: ' + await page.textContent('#ip-timer'));
  ok(await page.$eval('#ip-timerbar-track', e => e.getAttribute('role') === 'progressbar' && e.getAttribute('aria-valuemax') === '60'), 'progressbar semantics with max = allocated seconds');
  ok(await stage(page) === 'ok', 'starts green');
  const green = await color(page);
  await page.screenshot({ path: OUT + '/1-start.png', clip: { x: 0, y: 60, width: 1280, height: 360 } });

  // Smooth, monotonic, no flicker: sample every animation frame for ~1.5s
  const samples = await page.evaluate(() => new Promise(res => {
    const out = []; const f = document.getElementById('ip-timerbar-fill');
    const t0 = performance.now();
    const step = () => { const m = getComputedStyle(f).transform; out.push(m === 'none' ? 1 : parseFloat(m.split('(')[1])); if (performance.now() - t0 < 1500) requestAnimationFrame(step); else res(out); };
    requestAnimationFrame(step);
  }));
  let mono = true, bigJump = 0;
  for (let i = 1; i < samples.length; i++) { if (samples[i] > samples[i - 1] + 1e-4) mono = false; bigJump = Math.max(bigJump, samples[i - 1] - samples[i]); }
  ok(samples.length > 40, 'bar animates every frame (' + samples.length + ' frames sampled)');
  ok(mono, 'bar only ever shrinks — no flicker/jumps back');
  ok(bigJump < 0.01, 'no visible jumps between frames (max step ' + bigJump.toFixed(4) + ')');
  const s0 = samples[0], s1 = samples[samples.length - 1];
  ok(Math.abs((s0 - s1) - 1.5 / 60) < 0.01, `bar decreases in real time (${(s0 - s1).toFixed(4)} ≈ ${(1.5 / 60).toFixed(4)} per 1.5s)`);

  // Bar position matches the clock
  const sc = await scale(page); const exp = await page.evaluate(() => Math.max(0, 1 - ipTimerElapsed() / ipTimerState.limit));
  ok(Math.abs(sc - exp) < 0.02, `bar matches remaining time (${sc.toFixed(3)} vs ${exp.toFixed(3)})`);

  // Orange at half time
  await advance(page, 30);
  ok(await stage(page) === 'warn', 'orange after half the time');
  ok(await color(page) !== green, 'bar colour changed');
  await page.screenshot({ path: OUT + '/2-warn.png', clip: { x: 0, y: 60, width: 1280, height: 360 } });
  // Red near the end
  await advance(page, 20);
  ok(await stage(page) === 'low', 'red in the final stretch');
  ok(await page.$eval('#ip-timer', e => e.classList.contains('low')), 'number marked low');
  await page.screenshot({ path: OUT + '/3-low.png', clip: { x: 0, y: 60, width: 1280, height: 360 } });
  // Time's up → existing timeout behaviour
  await advance(page, 12);
  ok(await stage(page) === 'over', 'over state at zero');
  ok(/Time’s up/.test(await page.textContent('#ip-timer')), 'number shows Time’s up');
  ok((await scale(page)) < 0.005, 'bar empty at zero');
  ok(await page.evaluate(() => ipTimerState.warned === true), 'existing time-up toast fired once');
  ok(await page.$eval('#ip-timerbar-track', e => e.getAttribute('aria-valuenow') === '0'), 'aria value reaches 0');
  ok(await page.isEnabled('#ip-answer'), 'candidate can still finish the answer after time-up');
  await page.screenshot({ path: OUT + '/4-over.png', clip: { x: 0, y: 60, width: 1280, height: 360 } });

  // Submit → timeUsed recorded, timer stopped, bar frozen/removed
  await page.fill('#ip-answer', 'In my previous role I was responsible for this work. First I planned it, then I did it carefully because quality mattered, and as a result we delivered on time.');
  await page.click('#ip-submit'); await page.waitForSelector('#ip-feedback');
  const rec = await page.evaluate(() => { const a = ipActive(); const q = a.questions[a.idx]; return { used: a.answers[q.id].timeUsed, handle: ipTimerHandle }; });
  ok(rec.used >= 60 && rec.handle === null, `timeUsed recorded (${rec.used}s) and timer stopped`);
  ok(!(await page.$('#ip-timerbar')), 'no timer bar on the feedback screen');

  // Next question resets to full and green
  await page.click('.ip-feedback-actions .btn-gold'); await page.waitForSelector('#ip-timerbar');
  await page.waitForTimeout(300);
  ok(await stage(page) === 'ok' && (await scale(page)) > 0.97, 'next question: bar resets to full & green');
  ok(/^(1:00|0:59)$/.test(await page.textContent('#ip-timer')), 'next question: countdown resets');
  ok(await page.evaluate(() => ipTimerState.warned === false), 'next question: timeout state reset');

  // Save & exit then resume keeps elapsed time
  await advance(page, 20);
  await page.click('button[onclick="ipExitSession()"]');
  ok(await page.evaluate(() => ipTimerHandle === null), 'exit stops the timer');
  await page.evaluate(() => ipResumeSession()); await page.waitForSelector('#ip-timerbar'); await page.waitForTimeout(300);
  const resumed = await scale(page);
  ok(resumed < 0.7 && resumed > 0.5, `resume continues from saved time (bar ${resumed.toFixed(2)})`);
  const txt = await page.textContent('#ip-timer');
  ok(/^0:(3[5-9]|40)$/.test(txt), 'resume countdown ≈ 0:39: ' + txt);

  // Hidden tab → visible resync
  await page.evaluate(() => { ipTimerState.started -= 5000; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100);
  const sc2 = await scale(page), exp2 = await page.evaluate(() => Math.max(0, 1 - ipTimerElapsed() / ipTimerState.limit));
  ok(Math.abs(sc2 - exp2) < 0.02, 'bar re-syncs to the clock after returning to the tab');

  // Untimed sessions have no bar
  await page.evaluate(() => { ipExitSession(); IP_STATE.setup.timed = false; ipStartSession(); });
  await page.waitForSelector('#ip-answer');
  ok(!(await page.$('#ip-timerbar')) && !(await page.$('#ip-timer')), 'untimed practice shows no timer');
  ok(page._errs.length === 0, 'no JS errors (desktop): ' + page._errs.slice(0, 3).join(' | '));
  await ctx.close();

  // Mobile
  const m = await setup(browser, 360, 780);
  await startTimed(m.page, 3);
  const box = await m.page.$eval('#ip-timerbar', e => { const r = e.getBoundingClientRect(); const t = document.getElementById('ip-timerbar-track').getBoundingClientRect(); return { w: r.width, track: t.width, overflow: document.documentElement.scrollWidth - innerWidth }; });
  ok(box.overflow <= 1 && box.track > 150, `mobile: fits (track ${Math.round(box.track)}px, overflow ${box.overflow})`);
  ok(await m.page.isVisible('#ip-timer'), 'mobile: number visible');
  await m.page.screenshot({ path: OUT + '/5-mobile.png' });
  ok(m.page._errs.length === 0, 'no JS errors (mobile)');
  await m.ctx.close();

  // Dark mode + reduced motion
  const d = await setup(browser, 1280, 900, { colorScheme: 'dark', reducedMotion: 'reduce' });
  await d.page.evaluate(() => { if (typeof toggleTheme === 'function' && document.documentElement.getAttribute('data-theme') !== 'dark') toggleTheme(); });
  await startTimed(d.page, 1);
  await advance(d.page, 31);
  const rs = await scale(d.page);
  ok(Math.abs(rs - (1 - 32 / 60)) < 0.05, 'reduced motion: bar still tracks time, stepped per second (' + rs.toFixed(2) + ')');
  ok(await d.page.$eval('#ip-timerbar-fill', e => getComputedStyle(e).transitionProperty.indexOf('transform') === -1 || getComputedStyle(e).transitionDuration.split(',')[0] === '0s'), 'reduced motion: no long transform animation');
  await d.page.screenshot({ path: OUT + '/6-dark.png', clip: { x: 0, y: 60, width: 1280, height: 360 } });
  await d.ctx.close();

  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
