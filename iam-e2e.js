// End-to-end test of interview answer methods.
// usage: node iam-e2e.js <appRoot> <outDir>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp/iam'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log('  ✗ ' + m); } };

async function setup(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
  const page = await ctx.newPage(); page._errs = [];
  page.on('pageerror', e => page._errs.push(e.message));
  page.on('dialog', d => { page._errs.push('unexpected dialog: ' + d.message()); d.dismiss(); });
  await page.route('**/*', r => {
    const u = r.request().url(); if (!u.startsWith('http://app.local')) return r.abort();
    const rel = new URL(u).pathname; let fp = path.join(ROOT, rel);
    if (rel === '/' || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { if (path.extname(rel)) return r.fulfill({ status: 404, body: '' }); fp = path.join(ROOT, 'index.html'); }
    return r.fulfill({ path: fp, contentType: { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(fp)] || 'text/plain' });
  });
  await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.ghj-tour-popover,.ghj-tour-ring,#tour-overlay,#wa-channel-overlay,#cookie-banner{display:none!important}'; document.head.appendChild(st); }); });
  return { ctx, page };
}
async function openPractice(page, jobId) {
  await page.goto('http://app.local/job/' + jobId + '?practice=interview');
  await page.waitForFunction(() => typeof iamMethodsHTML === 'function' && typeof ipStartSession === 'function');
  await page.evaluate(() => { document.querySelector('.ghj-boot-skip')?.click(); document.documentElement.classList.remove('ghj-tour-scroll-lock'); document.body.classList.remove('ghj-tour-scroll-lock'); });
  await page.waitForSelector('#ip-start-btn');
}
const unlock = (page) => page.evaluate(() => { document.documentElement.classList.remove('ghj-tour-scroll-lock'); document.body.classList.remove('ghj-tour-scroll-lock'); });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const { ctx, page } = await setup(browser, 1280, 900);
  const jobId = await (async () => { await page.goto('http://app.local/'); await page.waitForFunction(() => typeof JOB_LISTINGS !== 'undefined'); return page.evaluate(() => (JOB_LISTINGS.find(j => j.requirements && /experience/i.test(j.requirements)) || JOB_LISTINGS[0]).id); })();
  await openPractice(page, jobId);
  await page.click('#ip-start-btn'); await page.waitForSelector('#ip-answer'); await unlock(page);

  // 1. All four methods visible, write is default, existing ids intact
  const tabs = await page.$$eval('.iam-tab', b => b.map(x => x.id));
  ok(tabs.join() === 'iam-tab-write,iam-tab-guided,iam-tab-suggested,iam-tab-mcq', 'four answer methods shown: ' + tabs);
  ok(await page.$eval('#iam-tab-write', b => b.getAttribute('aria-selected')) === 'true', 'write is the default method');
  ok(!!(await page.$('#ip-submit')), 'existing submit button kept');
  await page.screenshot({ path: OUT + '/1-write.png', fullPage: true });

  // 2. Hints reveal
  await page.click('#iam-hints summary');
  ok(await page.$eval('#iam-hints', d => d.open && d.querySelectorAll('li').length >= 4), 'hints & talking points reveal');

  // 3. Typed draft survives switching through every method
  await page.fill('#ip-answer', 'My own first sentence about the role.');
  for (const m of ['guided', 'suggested', 'mcq', 'write']) {
    await page.click('#iam-tab-' + m); await page.waitForTimeout(150);
    ok(await page.inputValue('#ip-answer') === 'My own first sentence about the role.', `draft kept after switching to ${m}`);
    ok(await page.$eval('#iam-tab-' + m, b => b.getAttribute('aria-selected')) === 'true', `${m} tab selected`);
  }

  // 4. Guided builder: fill prompts, insert (inline confirm, no dialog)
  await page.click('#iam-tab-guided');
  const nSteps = await page.$$eval('.iam-b-input', x => x.length);
  ok(nSteps >= 3, 'guided builder has ' + nSteps + ' prompts');
  const parts = ['In my role as accounts officer at Trust Ltd, we had a backlog of 90 reconciliations', 'My task was to clear it before the month-end close', 'First I sorted them by value, then I checked each one against bank statements because accuracy mattered to the auditors', 'As a result we closed the month two days early with no audit queries', 'That is directly relevant to this role'];
  for (let i = 0; i < nSteps; i++) await page.fill('#iam-b-' + i, parts[i] || 'Extra detail ' + i);
  await page.waitForTimeout(700);
  await page.click('button[onclick="iamBuilderInsert(\'replace\')"]');
  ok(await page.$eval('#iam-confirm', e => !e.hidden), 'inline replace/add prompt shown when answer exists');
  await page.click('#iam-confirm button[onclick="iamConfirmFill(\'replace\')"]');
  const built = await page.inputValue('#ip-answer').catch(() => '');
  if (!built) console.log('DBG', await page.evaluate(() => ({ view: currentView, screen: IP_STATE.screen, url: location.href, root: (document.getElementById('ip-root')||{}).innerHTML?.slice(0, 300) })));
  ok(built.startsWith(parts[0]) && built.includes(parts[Math.min(nSteps, parts.length) - 1]), 'builder parts assembled into the answer: ' + built.slice(0, 120));
  // builder parts persisted through a method switch
  await page.click('#iam-tab-write'); await page.click('#iam-tab-guided');
  ok(await page.inputValue('#iam-b-1') === parts[1], 'builder notes kept after switching away and back');
  await page.screenshot({ path: OUT + '/2-guided.png', fullPage: true });

  // 5. Persistence across reload (method, builder, draft)
  await page.waitForTimeout(800);
  await page.reload(); await page.waitForFunction(() => typeof iamMethodsHTML === 'function'); await unlock(page);
  await page.evaluate(() => document.querySelector('.ghj-boot-skip')?.click());
  await page.waitForFunction(() => IP_STATE.jobId && document.querySelector('#ip-root .ip-banner, #ip-answer'));
  await page.evaluate(() => { if (IP_STATE.screen !== 'session') ipResumeSession(); });
  await page.waitForSelector('#ip-answer');
  ok(await page.$eval('#iam-tab-guided', b => b.getAttribute('aria-selected')) === 'true', 'method remembered after reload');
  ok(await page.inputValue('#iam-b-0') === parts[0], 'builder notes remembered after reload');
  ok((await page.inputValue('#ip-answer')).startsWith(parts[0]), 'draft remembered after reload');

  // 6. Submit guided answer → feedback shows method; scoring unchanged path
  await page.click('#ip-submit'); await page.waitForSelector('#ip-feedback');
  const fb1 = await page.$eval('.ip-your-answer .ip-answer-label', e => e.textContent);
  ok(/Guided builder/.test(fb1), 'feedback shows answer method: ' + fb1.replace(/\s+/g, ' ').trim());
  ok(!!(await page.$('.iam-compare')), 'feedback offers a strong sample to compare');
  const s1 = await page.evaluate(() => { const a = ipActive(); return a.answers[a.questions[a.idx].id]; });
  ok(typeof s1.score === 'number' && s1.method === 'guided' && Array.isArray(s1.criteria) && s1.criteria.length === 7, 'answer saved with score, 7 criteria and method');

  // 7. Next question: suggested → use & personalise → placeholders capped
  await page.click('.ip-feedback-actions .btn-gold'); await page.waitForSelector('#ip-answer'); await unlock(page);
  ok(await page.$eval('#iam-tab-guided', b => b.getAttribute('aria-selected')) === 'true', 'last-used method carries to the next question');
  await page.click('#iam-tab-suggested');
  const nSamples = await page.$$eval('.iam-sample', x => x.length);
  const nWeak = await page.$$eval('.iam-sample-weak', x => x.length);
  ok(nSamples >= 3 && nWeak === 1, `suggested: ${nSamples} samples incl. ${nWeak} weaker example`);
  ok(await page.$$eval('.iam-sample:not(.iam-sample-weak) .ip-score-pill', x => x.every(e => /Strong|Solid/.test(e.textContent))), 'strong samples rate Strong/Solid');
  ok((await page.$$eval('.iam-sample-weak .iam-why li', x => x.length)) >= 2, 'weaker example explains why');
  await page.screenshot({ path: OUT + '/3-suggested.png', fullPage: true });
  await page.click('.iam-sample button[onclick="iamUseSample(0)"]');
  const used = await page.inputValue('#ip-answer');
  ok(/\[[^\]]+\]/.test(used), 'sample copied with placeholders');
  ok(await page.$eval('#iam-ph-note', e => !e.hidden && /placeholder/.test(e.textContent)), 'placeholder reminder shown');
  await page.click('#ip-submit'); await page.waitForSelector('#ip-feedback');
  const capped = await page.evaluate(() => { const a = ipActive(); return a.answers[a.questions[a.idx].id]; });
  ok(capped.score <= 55 && capped.method === 'suggested' && capped.edited === false, 'unfilled sample capped (' + capped.score + ') and marked not personalised');
  ok(/placeholder/i.test(await page.$eval('.ip-dont', e => e.textContent)), 'feedback tells candidate to replace placeholders');
  // Combination: edit and resubmit with real details
  await page.click('button[onclick="ipEditAnswer()"]'); await page.waitForSelector('#ip-answer');
  const filled = used.replace(/\[[^\]]+\]/g, (m, i) => ['accounts officer', 'Trust Ltd', 'checking supplier invoices', '3', '40 invoices a week', 'the reconciliation backlog', 'cleared it within two weeks'][i % 7] || 'real detail');
  await page.fill('#ip-answer', filled.replace(/\[[^\]]+\]/g, 'real detail'));
  ok(await page.$eval('#iam-ph-note', e => e.hidden), 'placeholder reminder disappears once filled');
  await page.click('#ip-submit'); await page.waitForSelector('#ip-feedback');
  const pers = await page.evaluate(() => { const a = ipActive(); return a.answers[a.questions[a.idx].id]; });
  ok(pers.score > capped.score && pers.edited === true && pers.attempts === 2, `personalised answer scores higher (${capped.score} → ${pers.score}), marked personalised`);
  ok(/personalised/.test(await page.$eval('.ip-your-answer .ip-answer-label', e => e.textContent)), 'feedback labels it as personalised suggested answer');

  // 8. MCQ
  await page.click('.ip-feedback-actions .btn-gold'); await page.waitForSelector('#ip-answer'); await unlock(page);
  await page.click('#iam-tab-mcq');
  ok((await page.$$eval('.iam-opt-btn', x => x.length)) === 4, 'four multiple-choice options');
  const order1 = await page.$$eval('.iam-opt-btn', x => x.map(e => e.textContent));
  await page.click('#iam-tab-write'); await page.click('#iam-tab-mcq');
  ok(JSON.stringify(order1) === JSON.stringify(await page.$$eval('.iam-opt-btn', x => x.map(e => e.textContent))), 'option order stable across re-renders');
  // pick a wrong one
  const wrongIdx = await page.evaluate(() => { const c = iamCurrent(); return iamOptions(c.q, c.act).findIndex(o => !o.best); });
  await page.click(`.iam-opt:nth-child(${wrongIdx + 1}) .iam-opt-btn`);
  ok(await page.$eval('.iam-mcq-result', e => e.classList.contains('no')), 'wrong pick flagged');
  ok((await page.$$eval('.iam-opt-why', x => x.length)) === 4, 'every option explained after picking');
  ok((await page.$$('.iam-opt-best')).length === 1, 'strongest option highlighted');
  await page.screenshot({ path: OUT + '/4-mcq.png', fullPage: true });
  await page.click('button[onclick="iamResetMcq()"]');
  const bestIdx = await page.evaluate(() => { const c = iamCurrent(); return iamOptions(c.q, c.act).findIndex(o => o.best); });
  await page.click(`.iam-opt:nth-child(${bestIdx + 1}) .iam-opt-btn`);
  ok(await page.$eval('.iam-mcq-result', e => e.classList.contains('ok')), 'best pick confirmed');
  await page.click('button[onclick="iamUseBest()"]');
  ok((await page.inputValue('#ip-answer')).length > 100, 'best approach turns into an editable starting answer');
  await page.fill('#ip-answer', (await page.inputValue('#ip-answer')).replace(/\[[^\]]+\]/g, 'my real detail'));
  await page.click('#ip-submit'); await page.waitForSelector('#ip-feedback');
  const mc = await page.evaluate(() => { const a = ipActive(); return a.answers[a.questions[a.idx].id]; });
  ok(mc.method === 'mcq' && mc.mcq && mc.mcq.correct === true, 'MCQ result stored with the answer');
  ok(/strongest approach/.test(await page.$eval('.ip-your-answer .ip-answer-label', e => e.textContent)), 'feedback mentions best-approach result');

  // 9. Finish the session; summary + history still work
  for (let g = 0; g < 20; g++) {
    const done = await page.evaluate(() => IP_STATE.screen !== 'session');
    if (done) break;
    if (await page.$('#ip-feedback')) await page.click('.ip-feedback-actions .btn-gold');
    else { await page.fill('#ip-answer', 'In my previous role I was responsible for this work. First I planned it, then I did it carefully because quality mattered, and as a result we delivered on time.'); await page.click('#ip-submit'); }
    await page.waitForTimeout(150);
  }
  const sum = await page.evaluate(() => ({ screen: IP_STATE.screen, sessions: ipJobSessions().length }));
  ok(sum.screen === 'summary' && sum.sessions === 1, 'session completes to summary and is saved to history');
  await page.screenshot({ path: OUT + '/5-summary.png', fullPage: true });
  ok(page._errs.length === 0, 'no JS errors/dialogs (desktop): ' + page._errs.slice(0, 3).join(' | '));
  await ctx.close();

  // 10. Mobile layout + keyboard focus behaviour
  const m = await setup(browser, 390, 844);
  await openPractice(m.page, jobId);
  await m.page.click('#ip-start-btn'); await m.page.waitForSelector('#ip-answer'); await unlock(m.page);
  const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(overflow <= 1, 'no horizontal overflow on mobile (' + overflow + 'px)');
  const tabSizes = await m.page.$$eval('.iam-tab', x => x.map(e => Math.round(e.getBoundingClientRect().height)));
  ok(tabSizes.every(h => h >= 44), 'tap targets ≥44px on mobile: ' + tabSizes);
  await m.page.click('#iam-tab-suggested');
  await m.page.screenshot({ path: OUT + '/6-mobile-suggested.png', fullPage: true });
  await m.page.click('#iam-tab-mcq');
  await m.page.screenshot({ path: OUT + '/7-mobile-mcq.png', fullPage: false });
  ok(m.page._errs.length === 0, 'no JS errors (mobile): ' + m.page._errs.slice(0, 3).join(' | '));
  await m.ctx.close();

  console.log(`\n${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
