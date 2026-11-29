// Guided tour end-to-end test.
// Runs every page tour to completion for several roles / auth states /
// screen sizes, and checks Next/Back/Skip/Finish/Esc, restart & replay
// controls, persistence, and that no hidden element is ever highlighted.
//
// usage: NODE_PATH=... node tour-e2e.js <appRoot> <device: desktop|laptop|mobile>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2];
const DEVICE = process.argv[3] || 'desktop';
const SIZES = { desktop: [1366, 900], laptop: [1024, 768], mobile: [390, 844] };
const [W, H] = SIZES[DEVICE];
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

let pass = 0, fail = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) pass++; else { fail++; failures.push(`[${DEVICE}] ${msg}`); console.log('  ✗ ' + msg); } };

const VIEW_SETUP = {
  'job-details': `openJobPage(JOB_LISTINGS.find(j => j.requirements) || JOB_LISTINGS[0])`,
  'interview-prep': `ipOpenForJob((JOB_LISTINGS.find(j => j.requirements) || JOB_LISTINGS[0]).id)`,
  'company-profile': `openCompanyProfile((getCompanies().find(c => c.jobs && c.jobs.length) || getCompanies()[0]).id)`,
  'talent-profile': `tbOpenProfilePage(TB_PROFILES[0])`,
  'account': `ghjShowAccount ? ghjShowAccount() : showView('account')`,
};

async function newPage(browser, { signedIn }) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: DEVICE === 'mobile', hasTouch: DEVICE === 'mobile', deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p._errors = [];
  p.on('pageerror', e => p._errors.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.route('**/*', r => {
    const u = r.request().url();
    if (!u.startsWith('http://app.local')) return r.abort();
    const rel = decodeURIComponent(new URL(u).pathname); let fp = path.join(ROOT, rel);
    if (rel === '/' || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { if (path.extname(rel)) return r.fulfill({ status: 404, body: '' }); fp = path.join(ROOT, 'index.html'); }
    if (rel === '/tour-system.js') {
      // Test-only hook: expose the step list and engine helpers.
      const src = fs.readFileSync(fp, 'utf8').replace('return {\n    init,', 'return {\n    _t: { steps: () => TOURS, forView: _stepsForView, get: _getTarget, ready: _isReady, ens: _ensureTargetIds },\n    init,');
      return r.fulfill({ body: src, contentType: 'application/javascript' });
    }
    return r.fulfill({ path: fp, contentType: MIME[path.extname(fp)] || 'text/plain' });
  });
  await p.addInitScript(() => {
    const st = document.createElement('style');
    st.textContent = '#cookie-banner,#wa-channel-overlay{display:none!important}';
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
  });
  await p.goto('http://app.local/');
  await p.waitForFunction(() => typeof GHJTour !== 'undefined' && GHJTour._t && typeof showView === 'function');
  await p.evaluate(() => { const b = document.querySelector('.ghj-boot-skip'); if (b) b.click(); });
  if (signedIn) {
    await p.evaluate(() => {
      currentUser = { id: 'u-test', email: 'tester@example.com', email_confirmed_at: '2026-01-01', created_at: '2026-01-01', last_sign_in_at: '2026-11-01', user_metadata: {} };
      updateAuthUI();
      if (window.ghjFitNav) window.ghjFitNav();
    });
  }
  await p.waitForTimeout(400);
  return { ctx, p };
}

async function waitPopover(p, timeout = 5000) {
  try {
    await p.waitForFunction(() => { const el = document.querySelector('.ghj-tour-popover.visible'); return el && GHJTour.isActive(); }, null, { timeout });
    await p.waitForTimeout(380); // animation + ring placement
    return true;
  } catch { return false; }
}

// Inspect the visible popover: step id, counter, target visibility,
// ring-on-target, popover inside the viewport, controls present.
async function inspect(p) {
  return p.evaluate(() => {
    const pop = document.querySelector('.ghj-tour-popover.visible');
    const ring = document.querySelector('.ghj-tour-ring.visible');
    const id = GHJTour.activeStepId();
    const step = GHJTour._t.steps().find(s => s.id === id);
    GHJTour._t.ens();
    const tgt = step ? GHJTour._t.get(step) : null;
    const tr = tgt ? tgt.getBoundingClientRect() : null;
    const rr = ring ? ring.getBoundingClientRect() : null;
    const pr = pop.getBoundingClientRect();
    const ringOnTarget = !!(tr && rr && Math.abs(rr.left + 5 - tr.left) < 3 && Math.abs(rr.top + 5 - tr.top) < 3);
    const pill = pop.querySelector('.ghj-tour-step-pill span');
    const popCoversTarget = tr ? Math.max(0, Math.min(pr.right, tr.right) - Math.max(pr.left, tr.left)) * Math.max(0, Math.min(pr.bottom, tr.bottom) - Math.max(pr.top, tr.top)) : 0;
    return {
      id, view: step && step.view, role: step && step.role,
      count: pill ? pill.textContent.trim() : '1 of 1',
      targetReady: GHJTour._t.ready(tgt),
      targetInViewport: !!tr && tr.bottom > 0 && tr.top < innerHeight && tr.right > 0 && tr.left < innerWidth,
      ringOnTarget,
      popInViewport: pr.left >= 0 && pr.top >= 0 && pr.right <= innerWidth + 1 && pr.bottom <= innerHeight + 1,
      popCoverFrac: tr ? popCoversTarget / Math.max(1, tr.width * tr.height) : 0,
      hasNext: !!pop.querySelector('.ghj-tour-btn-next:not(.ghj-tour-btn-finish)'),
      hasFinish: !!pop.querySelector('.ghj-tour-btn-finish'),
      hasBack: !!pop.querySelector('.ghj-tour-btn-prev'),
      hasSkip: !!pop.querySelector('.ghj-tour-skip'),
      hasRoles: !!pop.querySelector('.ghj-tour-roles'),
      popovers: document.querySelectorAll('.ghj-tour-popover').length,
      text: pop.querySelector('.ghj-tour-text').textContent.trim().slice(0, 70),
    };
  });
}

async function expectedFor(p, view) {
  return p.evaluate(v => GHJTour._t.forView(v).map(s => s.id), view);
}

async function openView(p, view) {
  await p.evaluate(({ view, setup }) => { window.scrollTo(0, 0); if (setup) (new Function(setup))(); else showView(view); }, { view, setup: VIEW_SETUP[view] || null });
}

// Run one page's tour start → Finish, clicking Next each time.
async function runPageTour(p, view, label, { role } = {}) {
  await openView(p, view);
  const shown = await waitPopover(p, 6000);
  const expected0 = await expectedFor(p, view);
  if (!expected0.length) { ok(!shown, `${label} ${view}: no steps expected and none shown`); return []; }
  ok(shown, `${label} ${view}: tour appears (${expected0.length} steps expected)`);
  if (!shown) return [];
  const visited = [];
  let expected = expected0;
  for (let guard = 0; guard < 20; guard++) {
    let s = await inspect(p);
    if (!s.ringOnTarget || !s.targetInViewport || !s.popInViewport) { await p.waitForTimeout(700); s = await inspect(p); } // allow 0.1s ring transition / late scroll to finish
    visited.push(s.id);
    ok(s.view === view, `${label} ${view}/${s.id}: step belongs to this page`);
    ok(s.targetReady, `${label} ${view}/${s.id}: highlighted target is visible & interactable`);
    ok(s.targetInViewport, `${label} ${view}/${s.id}: target scrolled into view`);
    ok(s.ringOnTarget, `${label} ${view}/${s.id}: ring drawn on target`);
    ok(s.popInViewport, `${label} ${view}/${s.id}: popover inside viewport`);
    ok(s.popCoverFrac < 0.35, `${label} ${view}/${s.id}: popover doesn't hide its target (${(s.popCoverFrac * 100) | 0}%)`);
    ok(s.popovers === 1, `${label} ${view}/${s.id}: exactly one popover`);
    if (role && role !== 'all' && s.role) ok(s.role === role, `${label} ${view}/${s.id}: role-filtered (${s.role})`);

    if (s.hasRoles) {
      // Landing role picker
      const sel = role === 'seeker' ? 'button[onclick*="seeker"]' : role === 'employer' ? 'button[onclick*="employer"]' : 'button[onclick*="\'all\'"]';
      await p.click('.ghj-tour-popover.visible .ghj-tour-roles ' + sel);
      ok(await waitPopover(p), `${label} ${view}: tour continues after choosing role "${role}"`);
      expected = await expectedFor(p, view);
      ok(!expected.includes('landing-welcome-role'), `${label} ${view}: role step gone after choosing`);
      visited.length = 0; // compare post-choice sequence
      continue;
    }
    const pos = expected.indexOf(s.id);
    ok(s.count === `${pos + 1} of ${expected.length}`, `${label} ${view}/${s.id}: counter "${s.count}" = ${pos + 1} of ${expected.length}`);
    if (s.hasFinish) {
      ok(!s.hasNext && !s.hasSkip, `${label} ${view}/${s.id}: last step shows Finish only`);
      await p.click('.ghj-tour-popover.visible .ghj-tour-btn-finish');
      await p.waitForTimeout(450);
      break;
    }
    ok(s.hasNext, `${label} ${view}/${s.id}: Next present`);
    await p.click('.ghj-tour-popover.visible .ghj-tour-btn-next');
    if (!(await waitPopover(p, 17000))) { ok(false, `${label} ${view}: next step after ${s.id} never appeared`); break; }
  }
  ok(JSON.stringify(visited) === JSON.stringify(expected), `${label} ${view}: visited all steps in order\n      expected ${expected.join(', ')}\n      visited  ${visited.join(', ')}`);
  const left = await p.evaluate(() => document.querySelectorAll('.ghj-tour-popover, .ghj-tour-ring').length + (document.getElementById('tour-overlay').classList.contains('active') ? 1 : 0));
  ok(left === 0, `${label} ${view}: nothing left on screen after Finish`);
  const locked = await p.evaluate(() => document.body.classList.contains('ghj-tour-scroll-lock'));
  ok(!locked, `${label} ${view}: scroll unlocked after Finish`);
  console.log(`  ✓ ${label} ${view}: ${visited.join(' → ')}`);
  return visited;
}

const ALL_VIEWS = ['landing', 'wizard', 'builder', 'preview', 'job-search', 'job-details', 'interview-prep', 'smart-search', 'coverletter',
  'employer', 'update-job', 'update-company', 'update-talent', 'companies', 'company-profile', 'add-company', 'career-guide',
  'talent-board', 'talent-post', 'talent-profile'];

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const allErrors = [];

  // ── 1. Full tour, "show everything", signed out ─────────────
  {
    const { ctx, p } = await newPage(browser, { signedIn: false });
    console.log(`\n=== ${DEVICE}: role=all, signed out — every page`);
    for (const v of ALL_VIEWS) await runPageTour(p, v, 'all/out', { role: 'all' });
    // Completed tours stay completed after reload
    await p.reload();
    await p.waitForFunction(() => typeof GHJTour !== 'undefined' && GHJTour._t);
    await p.evaluate(() => { const b = document.querySelector('.ghj-boot-skip'); if (b) b.click(); });
    for (const v of ['landing', 'job-search', 'career-guide']) {
      await openView(p, v);
      ok(!(await waitPopover(p, 1500)), `persist: ${v} tour does not reappear after reload`);
    }
    allErrors.push(...p._errors);
    await ctx.close();
  }

  // ── 2. Job seeker, signed in ───────────────────────────────
  {
    const { ctx, p } = await newPage(browser, { signedIn: true });
    console.log(`\n=== ${DEVICE}: role=seeker, signed in`);
    const lv = await runPageTour(p, 'landing', 'seeker/in', { role: 'seeker' });
    ok(!lv.some(id => /post-job/.test(id)), 'seeker: no employer steps on landing');
    if (DEVICE !== 'mobile') { // the nav Log in / Account buttons only exist on wider layouts
      const auth = await p.evaluate(() => GHJTour._t.steps().find(s => s.id === 'landing-nav-auth').text());
      ok(/Account/.test(auth), 'seeker/in: auth step copy reflects signed-in state');
    }
    for (const v of ['job-search', 'job-details', 'interview-prep', 'preview', 'career-guide', 'companies', 'talent-board', 'talent-profile', 'account']) {
      const vis = await runPageTour(p, v, 'seeker/in', { role: 'seeker' });
      if (v === 'job-details') ok(vis.includes('jobdetails-practice'), 'seeker: job details tour covers 🎤 Practice Interview');
      if (v === 'job-search') ok(!vis.includes('jobsearch-post-job'), 'seeker: no Post a Job step on Job Search');
      if (v === 'talent-board') ok(vis.includes('talentboard-post-btn') && !vis.includes('talentboard-contact-btn'), 'seeker: talent board shows post-profile, hides employer contact');
      if (v === 'account') ok(vis.includes('account-tour'), 'account: tour card step present');
    }
    allErrors.push(...p._errors);
    await ctx.close();
  }

  // ── 3. Employer, signed out ────────────────────────────────
  {
    const { ctx, p } = await newPage(browser, { signedIn: false });
    console.log(`\n=== ${DEVICE}: role=employer, signed out`);
    const lv = await runPageTour(p, 'landing', 'employer/out', { role: 'employer' });
    ok(lv.includes('landing-post-job-card') && !lv.includes('landing-hero-build'), 'employer: landing shows hiring steps, hides CV steps');
    for (const v of ['job-search', 'companies', 'talent-board', 'talent-profile', 'employer', 'add-company']) {
      const vis = await runPageTour(p, v, 'employer/out', { role: 'employer' });
      if (v === 'talent-board') ok(vis.includes('talentboard-search') && !vis.includes('talentboard-post-btn'), 'employer: talent board shows search/contact, hides post-profile');
      if (v === 'job-search') ok(vis.includes('jobsearch-post-job') || DEVICE === 'mobile', 'employer: job search shows Post a Job');
    }
    allErrors.push(...p._errors);
    await ctx.close();
  }

  // ── 4. Controls: Back, Skip, Esc, ✕, restart, restartAll, replay UI
  {
    const { ctx, p } = await newPage(browser, { signedIn: true });
    console.log(`\n=== ${DEVICE}: controls`);
    // landing: choose role then Back/Next
    await openView(p, 'landing');
    await waitPopover(p);
    await p.click('.ghj-tour-popover.visible button[onclick*="\'all\'"]');
    await waitPopover(p);
    const first = await inspect(p);
    ok(!first.hasBack, 'controls: no Back on first step');
    await p.click('.ghj-tour-popover.visible .ghj-tour-btn-next'); await waitPopover(p);
    const second = await inspect(p);
    ok(second.hasBack && second.id !== first.id, 'controls: Next moves forward, Back appears');
    await p.click('.ghj-tour-popover.visible .ghj-tour-btn-prev'); await waitPopover(p);
    ok((await inspect(p)).id === first.id, 'controls: Back returns to previous step');
    // Esc closes
    await p.keyboard.press('Escape'); await p.waitForTimeout(450);
    ok(!(await p.evaluate(() => GHJTour.isActive())), 'controls: Esc closes the tour');
    ok(!(await p.evaluate(() => document.body.classList.contains('ghj-tour-scroll-lock'))), 'controls: Esc releases scroll lock');
    // Skip on job search
    await openView(p, 'job-search'); await waitPopover(p);
    await p.click('.ghj-tour-popover.visible .ghj-tour-skip'); await p.waitForTimeout(450);
    ok(!(await p.evaluate(() => GHJTour.isActive())), 'controls: Skip ends the page tour');
    await openView(p, 'landing'); await p.waitForTimeout(300); await openView(p, 'job-search');
    ok(!(await waitPopover(p, 1500)), 'controls: skipped page tour stays dismissed on revisit');
    // ✕ on career guide
    await openView(p, 'career-guide'); await waitPopover(p);
    await p.click('.ghj-tour-popover.visible .ghj-tour-dismiss'); await p.waitForTimeout(450);
    ok(!(await p.evaluate(() => GHJTour.isActive())), 'controls: ✕ closes the tour');
    // restart(): replay this page
    await openView(p, 'job-search'); await p.waitForTimeout(500);
    await p.evaluate(() => GHJTour.restart());
    ok(await waitPopover(p), 'restart(): page tour replays');
    ok((await inspect(p)).id === (await expectedFor(p, 'job-search'))[0], 'restart(): replays from the first step');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    // Drawer link (mobile / collapsed nav)
    const hamb = await p.evaluate(() => GHJTour._t.ready(document.getElementById('hamburger')));
    if (hamb) {
      await p.click('#hamburger'); await p.waitForTimeout(400);
      await p.click('#drawer-tour-link');
      ok(await waitPopover(p), 'drawer: "Guided tour of this page" replays the page tour');
      ok((await inspect(p)).view === 'job-search', 'drawer: replays the current page');
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    }
    // Account card → employer tour from the home page
    await openView(p, 'account'); await p.waitForTimeout(600);
    if (await p.evaluate(() => GHJTour.isActive())) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
    await p.evaluate(() => document.querySelector('#ghj-acct-tour-card button[onclick*="employer"]').scrollIntoView());
    await p.click('#ghj-acct-tour-card button[onclick*="employer"]');
    ok(await waitPopover(p), 'account card: employer tour starts');
    const ac = await inspect(p);
    ok(ac.view === 'landing' && !ac.hasRoles, 'account card: starts on home page with role preset (no picker)');
    ok(await p.evaluate(() => GHJTour.getRole()) === 'employer', 'account card: role saved as employer');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    // Footer link → full restart with picker
    await p.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { document.getElementById('cookie-banner') && document.getElementById('cookie-banner').remove(); document.getElementById('footer-tour-link').scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    await p.click('#footer-tour-link');
    ok(await waitPopover(p), 'footer: "Take the guided tour" restarts');
    ok((await inspect(p)).hasRoles, 'footer: restart shows the role picker again');
    ok(await p.evaluate(() => window.scrollY) < 50, 'footer: restart returns to top of page');
    // Next on role picker without choosing → full tour
    await p.click('.ghj-tour-popover.visible .ghj-tour-btn-next'); await waitPopover(p);
    ok(!(await inspect(p)).hasRoles && (await p.evaluate(() => GHJTour.getRole())) === null, 'role picker: Next without choosing keeps the full tour');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    allErrors.push(...p._errors);
    await ctx.close();
  }

  // ── 5. Resize mid-tour: popover stays on a visible target
  {
    const { ctx, p } = await newPage(browser, { signedIn: false });
    await openView(p, 'employer'); await waitPopover(p);
    await p.setViewportSize({ width: DEVICE === 'mobile' ? 360 : 900, height: 700 });
    await p.waitForTimeout(400);
    const s = await inspect(p);
    ok(s.popInViewport && s.ringOnTarget, 'resize: popover/ring follow target after viewport change');
    allErrors.push(...p._errors);
    await ctx.close();
  }

  ok(allErrors.length === 0, 'no JavaScript errors: ' + allErrors.slice(0, 5).join(' | '));
  console.log(`\n[${DEVICE}] ${pass} passed, ${fail} failed`);
  if (failures.length) console.log('FAILURES:\n' + failures.join('\n'));
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
