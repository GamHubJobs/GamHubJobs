// "Answer a few questions to generate" (js/ghj-guided.js): on every form with a longer text, one helper, the person's own words.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open, reach, ARTIFACTS } from './helpers.mjs';
import { makeBackend, PEOPLE, PASSWORD } from './platform-backend.mjs';

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser.close(); });

const login = async (page, who) => {
  await page.evaluate(() => showAuthModal());
  await page.fill('#ghj-li-email', who.email);
  await page.fill('#ghj-li-pw', PASSWORD);
  await page.click('#ghj-li-btn');
  await page.waitForFunction(() => currentUser && !document.querySelector('#ghj-auth-overlay.open'));
};
/** Answers the open helper: given answers first, then the example of each question still empty (or only the required ones). */
async function answer(page, given = {}, onlyRequired = false) {
  await page.waitForSelector('#ghj-guide form');
  for (let i = 0; i < 5; i++) {
    for (const el of await page.locator('#ghj-guide form [name]').all()) {
      const name = await el.getAttribute('name'), tag = await el.evaluate((x) => x.tagName);
      if (given[name] !== undefined) await (tag === 'SELECT' ? el.selectOption(given[name]) : el.fill(given[name]));
      else if (await el.inputValue()) continue;
      else if (tag === 'SELECT') { if (!onlyRequired) await el.selectOption({ index: 1 }); }
      else if (!onlyRequired || await el.getAttribute('aria-required')) await el.fill((await el.getAttribute('placeholder')).replace(/^e\.g\. /, ''));
    }
    const last = (await page.textContent('#ghj-guide .btn-gold')) === 'Generate';
    await page.click('#ghj-guide .btn-gold');
    if (last) return;
  }
  throw new Error('the questions did not end');
}
/** The job form's first steps, filled in, then the step with the two long texts. */
async function jobTexts(page, title = 'Clerk') {
  await reach(page, '#pj-company'); await page.fill('#pj-company', 'Example Ltd'); await page.fill('#pj-email', 'hr@example.test');
  await reach(page, '#pj-title'); await page.fill('#pj-title', title); await page.selectOption('#pj-category', 'Finance'); await page.selectOption('#pj-location', { index: 1 });
  await reach(page, '#pj-description');
}
const guide = (page, forId) => page.click(`[data-guide-for="${forId}"]`);
const gone = (page) => page.waitForSelector('#ghj-guide', { state: 'detached', timeout: 5000 }).catch(async () => { throw new Error('still open: ' + (await page.innerText('#ghj-guide')).slice(0, 900)); });
const checkText = (text, name) => {
  assert.ok(text.length > 20, `${name}: too short: ${text}`);
  assert.doesNotMatch(text, /undefined|null|NaN|\[object|\.\.|,\.|  |\bI I\b|to to |,,/, `${name}: ${text}`);
  assert.match(text, /^[A-Z•]/, name);
};

test('every kind of text reads well, with all answers and with only the required ones', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/post-a-job' });
  await jobTexts(page); await guide(page, 'pj-description'); await page.waitForSelector('#ghj-guide');
  const out = await page.evaluate(() => Object.entries(GHJ_GUIDE_KINDS).map(([name, k]) => {
    const all = {}, some = {};
    k.steps.forEach((s) => s.ask.forEach((x) => { const v = x.choose ? x.choose[1] : x.example; all[x.name] = v; if (x.required) some[x.name] = v; }));
    return { name, all: k.build({ ...all, company: 'Example Ltd', role: 'Officer', org: 'Example Ltd', person: 'Awa Ceesay', location: 'Banjul', industry: all.industry || 'Tourism', job: all.job || 'Clerk' }), some: k.build(some),
      typedAgain: k.build(Object.fromEntries(k.steps.flatMap((s) => s.ask.map((x) => [x.name, x.start ? x.start.replace('…', ' ') + x.example + '.' : x.choose ? '' : x.example + '.'])))) };
  }));
  assert.equal(out.length, 15);
  for (const o of out) {
    if (process.env.SHOW) console.log(`\n### ${o.name}\n${o.all}\n--- required only\n${o.some}\n--- typed the start again\n${o.typedAgain}`);
    checkText(o.all, o.name); checkText(o.typedAgain, o.name + ' (start typed again)');
    if (o.name !== 'job-requirements') checkText(o.some, o.name + ' (required only)');
    assert.doesNotMatch(o.all + o.some, /proven track record|exceed|stakeholder|excellence|cross-functional/i, `${o.name} claims something nobody said`);
  }
  assert.deepEqual(errors, []); await ctx.close();
});

test('every longer text field on the forms has the helper', async () => {
  const { ctx, page } = await open(browser);
  const missing = await page.evaluate(() => {
    addExperience(); addAchievement(); tbAddWorkEntry(); tbAddPortfolioProject();
    return [...document.querySelectorAll('textarea')].filter((t) => {
      const b = document.querySelector(`[data-guide-for="${t.id}"]`) || t.closest('.form-group')?.querySelector('[data-guide]');
      return !b;
    }).map((t) => t.id || t.className);
  });
  assert.deepEqual(missing, []);
  const buttons = await page.evaluate(() => [...document.querySelectorAll('[data-guide]')].map((b) => b.textContent.trim()));
  assert.ok(buttons.length >= 18);
  assert.deepEqual([...new Set(buttons)], ['Answer a few questions to generate']);
  await ctx.close();
});

for (const mobile of [false, true]) {
  test(`job form (${mobile ? 'phone' : 'computer'}): both texts are written in place, can be edited, and are saved as edited`, async () => {
    const b = await makeBackend();
    const { ctx, page, errors } = await open(browser, { backend: b.handle, mobile });
    await login(page, PEOPLE.employer);
    await page.evaluate(() => showView('employer'));
    await jobTexts(page, 'Test Accountant');

    await guide(page, 'pj-description');
    await page.waitForSelector('#ghj-guide form');
    assert.equal(await page.inputValue('#ghj-guide [name=title]'), 'Test Accountant', 'the job title is already filled in');
    // A required question left empty is pointed out.
    await page.click('#ghj-guide .btn-gold');
    assert.match(await page.textContent('.ghj-guide-error'), /Please answer: What is the main purpose/);
    assert.equal(await page.evaluate(() => document.activeElement.name), 'purpose');
    const wide = await page.evaluate(() => document.getElementById('ghj-guide').scrollWidth - document.getElementById('ghj-guide').clientWidth);
    assert.ok(wide <= 0, 'no sideways scrolling');
    await page.screenshot({ path: `${ARTIFACTS}/guided-${mobile ? 'phone' : 'computer'}.png` });
    await answer(page, { purpose: 'keep the company accounts correct', duties: 'prepare monthly accounts, pay salaries of GMD 50,000 or more' });
    await gone(page);
    const text = await page.inputValue('#pj-description');
    assert.match(text, /^Example Ltd is looking for a Test Accountant to join our Marketing team/);
    assert.match(text, /You will keep the company accounts correct\./);
    assert.match(text, /• Pay salaries of GMD 50,000 or more/);
    assert.equal(await page.textContent('#pj-desc-count'), `${text.length} / 2000`);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pj-description', 'the cursor is in the text, ready to edit');
    await page.locator('#pj-description').press('Control+End');
    await page.keyboard.type(' Edited by hand.');

    await guide(page, 'pj-requirements'); await answer(page, { technical: 'Microsoft Excel, Sage' }); await gone(page);
    assert.match(await page.inputValue('#pj-requirements'), /• Good knowledge of Microsoft Excel and Sage/);
    assert.equal(await page.inputValue('#pj-title'), 'Test Accountant', 'the rest of the form is untouched');
    await reach(page, '#submit-job-btn'); await page.click('#submit-job-btn');
    await page.waitForSelector('#submission-success .ghj-pf-sync:has-text("Saved to your dashboard")');
    const [job] = await b.sql(`select description, requirements from public.jobs where title = 'Test Accountant'`);
    assert.match(job.description, /You will keep the company accounts correct[\s\S]*Edited by hand\.$/);
    assert.match(job.requirements, /Microsoft Excel and Sage/);
    assert.deepEqual(errors, []); await ctx.close();
  });
}

test('text already written is never lost: keep, add, replace, Back and Escape', async () => {
  const { ctx, page, errors } = await open(browser, { url: '/post-a-job' });
  await jobTexts(page);
  const mine = 'My own words about this job.';
  await page.fill('#pj-description', mine);
  const run = async () => { await guide(page, 'pj-description'); await answer(page, { title: 'Clerk' }, true); await page.waitForSelector('.ghj-guide-choices'); };
  await run();
  assert.equal(await page.inputValue('#pj-description'), mine, 'nothing changed before choosing');
  await page.click('.ghj-guide-choices [data-do=close]'); await gone(page);
  assert.equal(await page.inputValue('#pj-description'), mine);
  await run(); await page.click('[data-do=add]'); await gone(page);
  assert.match(await page.inputValue('#pj-description'), /^My own words about this job\.\n\nExample Ltd is looking for a Clerk/);
  await run(); await page.click('[data-do=replace]'); await gone(page);
  assert.match(await page.inputValue('#pj-description'), /^Example Ltd is looking for a Clerk/);

  // The browser's Back button and Escape close only the helper; the answers are still there next time.
  const path = await page.evaluate(() => location.pathname + location.hash);
  await guide(page, 'pj-description'); await page.fill('#ghj-guide [name=purpose]', 'kept answer');
  await page.goBack(); await gone(page);
  await guide(page, 'pj-description');
  assert.equal(await page.inputValue('#ghj-guide [name=purpose]'), 'kept answer');
  await page.keyboard.press('Escape'); await gone(page);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => location.pathname + location.hash), path);
  assert.equal(await page.evaluate(() => currentView), 'employer');
  assert.equal(await page.locator('#pj-description').isVisible(), true);

  // Too long together: adding is not offered, and the new text fits the field.
  await page.fill('#pj-description', 'x'.repeat(1990)); await run();
  assert.equal(await page.locator('[data-do=add]').count(), 0);
  await page.click('[data-do=replace]'); await gone(page);
  await guide(page, 'pj-description');
  await answer(page, { duties: Array(40).fill('do something useful for the team').join(', ').slice(0, 600), purpose: 'word '.repeat(110), why: 'good reason, '.repeat(45), extra: 'More words here. '.repeat(35) });
  await page.click('[data-do=replace]'); await gone(page);
  const long = await page.inputValue('#pj-description');
  assert.ok(long.length <= 2000 && !/\s$/.test(long), String(long.length));
  assert.deepEqual(errors, []); await ctx.close();
});

test('if the helper does not load, the person is told, and pressing again works', async () => {
  const { ctx, page } = await open(browser, { url: '/post-a-job' });
  await jobTexts(page);
  let fail = true;
  await page.route('**/app.guided.*', (r) => fail ? r.abort() : r.fallback());
  await guide(page, 'pj-description');
  await page.waitForSelector('.toast:has-text("Check your connection and try again")');
  assert.equal(await page.locator('#ghj-guide').count(), 0);
  fail = false;
  await guide(page, 'pj-description'); await page.waitForSelector('#ghj-guide form');
  // An error while writing: answers and form are kept, and Try again works.
  await page.evaluate(() => { const k = GHJ_GUIDE_KINDS['job-description']; const real = k.build; let n = 0; k.build = (a) => { if (!n++) throw new Error('made up'); return real(a); }; });
  await answer(page, {}, true).catch(() => {});
  await page.fill('#ghj-guide [name=title]', 'Clerk').catch(() => {});
  await page.waitForSelector('#ghj-guide :text("could not be written")');
  assert.equal(await page.inputValue('#pj-description'), '');
  await page.click('[data-do=retry]'); await gone(page);
  assert.match(await page.inputValue('#pj-description'), /is looking for a Clerk/);
  await ctx.close();
});

test('CV, cover letter, talent profile and company forms: the text lands in the right field and is kept', async () => {
  const { ctx, page, errors } = await open(browser);
  // CV: summary, then the second of two jobs.
  await page.evaluate(() => { showView('builder'); goToBuilderStep(1); });
  await guide(page, 'b-summary'); await answer(page, { title: 'Accountant' }); await gone(page);
  assert.match(await page.inputValue('#b-summary'), /^Reliable accountant with 4 years of experience in banking\./);
  assert.equal(await page.evaluate(() => currentView), 'builder');
  await page.evaluate(() => { document.getElementById('experience-list').innerHTML = ''; addExperience({ title: 'Clerk', org: 'First Ltd' }); addExperience({ title: 'Manager', org: 'Second Ltd' });
    const s = document.querySelector('#experience-list').closest('.builder-step'); goToBuilderStep(Number(s.id.replace(/\D/g, ''))); });
  await page.locator('.exp-entry [data-guide]').nth(1).click(); await answer(page); await gone(page);
  assert.equal(await page.locator('.exp-desc').nth(0).inputValue(), '');
  assert.match(await page.locator('.exp-desc').nth(1).inputValue(), /^As Manager at Second Ltd, I managed/);
  await page.evaluate(() => { document.getElementById('achievements-list').innerHTML = ''; addAchievement({ title: 'Campaign' });
    const s = document.querySelector('#achievements-list').closest('.builder-step'); goToBuilderStep(Number(s.id.replace(/\D/g, ''))); });
  await page.click('.ach-entry [data-guide]'); await answer(page); await gone(page);
  assert.match(await page.inputValue('.ach-desc'), /It shows my ability/);
  const saved = await page.evaluate(() => loadData('cvData'));
  assert.match(saved.experience[1].desc, /^As Manager/); assert.match(saved.summary, /^Reliable accountant/);

  // Cover letter: each paragraph; the preview follows; "Write it for me" asks before replacing.
  await page.evaluate(() => showView('coverletter'));
  await page.fill('#cl-job-title', 'Accounts Assistant'); await page.fill('#cl-company', 'Example Bank');
  for (const p of ['opening', 'skills', 'achievement', 'company', 'closing']) { await guide(page, 'cl-para-' + p); await answer(page); await gone(page); }
  const opening = await page.inputValue('#cl-para-opening');
  assert.match(opening, /Accounts Assistant job at Example Bank/);
  assert.ok((await page.textContent('#cl-paper')).includes(opening));
  let asked = 0; page.on('dialog', (d) => { asked++; d.dismiss(); });
  await page.click('#ai-btn-opening'); await page.click('#ai-write-all-btn');
  await page.waitForTimeout(300);
  assert.equal(asked, 2); assert.equal(await page.inputValue('#cl-para-opening'), opening);

  // Talent profile: summary, a project and a job, each block its own text.
  await page.evaluate(() => { showView('talent-post'); tbAddPortfolioProject({ title: 'Hotel site' }); tbAddWorkEntry({ role: 'Nurse', company: 'Clinic' }); });
  await page.fill('#tpp-name', 'Fatou Example'); await page.fill('#tpp-title', 'Nurse'); await page.selectOption('#tpp-category', { index: 1 }); await page.selectOption('#tpp-experience', '5–10 years');
  await reach(page, '#tpp-summary'); await guide(page, 'tpp-summary'); await answer(page);
  await page.click('[data-do=replace]'); await gone(page); // the form had copied the CV's summary, so the helper asked first
  const sum = await page.inputValue('#tpp-summary');
  assert.ok(sum.length >= 80 && sum.length <= 600); assert.equal((await page.textContent('#tpp-sum-count')).trim(), `${sum.length} / 600`);
  for (const [box, field, want] of [['.pf-entry', '.pf-description', /The goal was to bring in/], ['.wh-entry', '.wh-description', /^As Nurse at Clinic, I managed/]]) {
    const last = page.locator('#tp-page-form ' + box).last();
    await reach(page, '#tp-page-form ' + box); await last.locator('[data-guide]').click(); await answer(page); await gone(page);
    assert.match(await last.locator(field).inputValue(), want);
  }

  // Company form, then the three "update my listing" pages.
  await page.evaluate(() => showView('add-company'));
  await reach(page, '#ac-name'); await page.fill('#ac-name', 'Example Ltd'); await page.selectOption('#ac-location', { index: 1 }); await page.fill('#ac-email', 'info@example.test');
  await reach(page, '#ac-description'); await guide(page, 'ac-description'); await answer(page); await gone(page);
  assert.match(await page.inputValue('#ac-description'), /We build websites/); assert.equal(await page.inputValue('#ac-name'), 'Example Ltd');
  for (const [view, type, key, id] of [['update-company', 'company', 'description', 'upd-co-field-description'], ['update-job', 'job', 'description', 'upd-job-field-description'],
    ['update-job', 'job', 'requirements', 'upd-job-field-requirements'], ['update-talent', 'talent', 'summary', 'upd-tal-field-summary']]) {
    await page.evaluate(([v, t, k]) => { showView(v); ghjUpdSetFieldSelected(t, k, true); }, [view, type, key]);
    await guide(page, id); await answer(page); await gone(page);
    checkText(await page.inputValue('#' + id), id);
    assert.equal(await page.evaluate(() => currentView), view);
  }
  assert.deepEqual(errors, []); await ctx.close();
});

test('dashboard: company, social media request, talent profile and editing a job, saved to the database', async () => {
  const b = await makeBackend();
  const { ctx, page, errors } = await open(browser, { backend: b.handle });
  await login(page, PEOPLE.employer);
  const tab = async (name, form) => { await page.evaluate(() => showView('dashboard')); await page.click(`#ghj-dash-root .ghj-pf-tab:has-text("${name}")`); await page.waitForSelector(form); };
  const inForm = async (form, name, given) => { await page.locator(`${form} [name=${name}] + [data-guide]`).click(); await answer(page, given); await gone(page); return page.inputValue(`${form} [name=${name}]`); };

  await tab('Company', '[data-form=service]');
  const ask = await inForm('[data-form=service]', 'message');
  await page.click('[data-form=service] [type=submit]'); await page.waitForSelector('.toast:has-text("Request sent")');
  assert.equal((await b.sql('select message from public.service_requests'))[0].message, ask);
  await tab('Company', '[data-form=company]');
  await page.fill('[data-form=company] [name=name]', 'Example Ltd');
  const about = await inForm('[data-form=company]', 'description');
  await page.click('[data-form=company] [type=submit]'); await page.waitForSelector('.toast:has-text("Saved. Our team reviews it")');
  assert.equal((await b.sql('select description from public.companies where owner_id = $1', [PEOPLE.employer.id]))[0].description, about);

  await tab('Talent profile', '[data-form=talent]');
  await page.fill('[data-form=talent] [name=full_name]', 'Test Person'); await page.fill('[data-form=talent] [name=headline]', 'Registered nurse');
  const bio = await inForm('[data-form=talent]', 'bio');
  assert.match(bio, /^Reliable registered nurse/i);
  await page.click('[data-form=talent] [type=submit]');
  for (let i = 0; i < 40 && !(await b.sql('select 1 from public.talent_profiles')).length; i++) await page.waitForTimeout(100);
  assert.equal((await b.sql('select bio from public.talent_profiles'))[0].bio, bio);
  assert.deepEqual(errors, []); await ctx.close();
});

test('editing a job, applying with a cover letter and writing to a talent: over the open dialog, saved to the database', async () => {
  const b = await makeBackend();
  const { ctx, page, errors } = await open(browser, { backend: b.handle });
  await login(page, PEOPLE.employer);
  await page.evaluate(() => showView('employer')); await jobTexts(page, 'Test Accountant');
  await page.fill('#pj-description', 'A made-up job used only by the automated tests. '.repeat(3));
  await reach(page, '#submit-job-btn'); await page.click('#submit-job-btn');
  await page.waitForSelector('#submission-success .ghj-pf-sync:has-text("Saved to your dashboard")');
  await page.evaluate(() => showView('dashboard')); await page.click('#ghj-dash-root .ghj-pf-tab:has-text("My jobs")');
  await page.click('[data-act=edit-job]');
  await page.locator('#ghj-pf-modal [name=description] + [data-guide]').click(); await answer(page); await page.click('[data-do=replace]'); await gone(page);
  await page.locator('#ghj-pf-modal [name=requirements] + [data-guide]').click(); await answer(page); await gone(page);
  const want = await page.inputValue('#ghj-pf-modal [name=description]');
  assert.match(want, /looking for a Test Accountant/);
  await page.click('#ghj-pf-modal [type=submit]'); await page.waitForSelector('.toast:has-text("Saved and sent for review")');
  const [job] = await b.sql(`select id, description, requirements from public.jobs where title = 'Test Accountant'`);
  assert.equal(job.description, want); assert.match(job.requirements, /ACCA Part 2/);

  // The application and message dialogs: the helper closes, the dialog stays with the text in it.
  await page.evaluate((id) => { const x = document.createElement('button'); x.id = 'try-apply'; x.dataset.act = 'apply'; x.dataset.job = id; x.dataset.title = 'Test Accountant'; x.textContent = 'x'; x.style = 'position:fixed;top:0;left:0;z-index:99999'; document.body.append(x); }, job.id);
  await page.click('#try-apply'); await page.waitForSelector('#ghj-in-cover'); await page.evaluate(() => document.getElementById('try-apply').remove());
  await guide(page, 'ghj-in-cover'); await answer(page); await page.keyboard.press('Shift'); await gone(page);
  assert.match(await page.inputValue('#ghj-in-cover'), /^Dear Hiring Manager,\n\nI am writing to apply for the Test Accountant job\./);
  await page.click('#ghj-pf-modal [data-act=close-modal]');
  await page.evaluate(() => GHJDashboards.contactTalent({ id: 'x', name: 'Awa Ceesay', category: 'Health' }));
  await guide(page, 'ghj-talent-msg'); await answer(page, {}, true); await gone(page);
  assert.match(await page.inputValue('#ghj-talent-msg'), /^Hello Awa,\n\nWe are looking for/);
  assert.deepEqual(errors, []); await ctx.close();
});
