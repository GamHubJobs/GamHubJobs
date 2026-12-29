// The mascot drawings on the pages: they load, fill their frames, and the next step beside each one works.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, open } from './helpers.mjs';

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser.close(); });

const PAGES = { landing: [2, 2], 'job-search': [1, 1], companies: [1, 1], 'talent-board': [1, 1], 'interview-prep': [1, 1], 'career-guide': [1, 0], employer: [1, 0] }; // computer, phone

for (const mobile of [false, true]) {
  test(`the scenes show and fill their frames (${mobile ? 'phone' : 'computer'})`, async () => {
    const { page, ctx, errors } = await open(browser, { mobile });
    for (const [view, n] of Object.entries(PAGES)) {
      await page.evaluate((v) => showView(v), view);
      await page.waitForFunction((v) => document.querySelector(`#view-${v}.active`) && (v !== 'interview-prep' || document.querySelector('.ip-choose')), view);
      await page.evaluate(() => document.querySelectorAll('.view.active .scene img').forEach((i) => { i.loading = 'eager'; }));
      await page.waitForFunction(() => [...document.querySelectorAll('.view.active .scene')].filter((e) => e.checkVisibility()).every((e) => e.firstElementChild.naturalWidth > 0), view);
      const seen = await page.evaluate(() => [...document.querySelectorAll('.view.active .scene')].filter((e) => e.checkVisibility()).map((e) => {
        const f = e.getBoundingClientRect(), s = e.firstElementChild.getBoundingClientRect();
        return Math.abs(f.width - s.width) < 4 && Math.abs(f.height - s.height) < 4;
      }));
      assert.deepEqual(seen, Array(n[mobile ? 1 : 0]).fill(true), view);
    }
    await page.evaluate(() => { showView('landing'); showAuthModal(); });
    assert.equal(await page.locator('.auth-scene').isVisible(), !mobile, 'beside the sign-in form only where there is room');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('the next step beside each scene opens the right page', async () => {
  const { page, ctx } = await open(browser);
  for (const [from, to] of [['job-search', 'wizard'], ['companies', 'add-company'], ['talent-board', 'employer']]) {
    await page.evaluate((v) => showView(v), from);
    await page.click(`#view-${from} .next-band .btn`);
    await page.waitForSelector(`#view-${to}.active`);
  }
  await ctx.close();
});

test('an empty list shows its own drawing, in its real proportions', async () => {
  const { page, ctx } = await open(browser, { mobile: true });
  for (const [view, name] of [['talent-board', 'notalent'], ['smart-search', 'match'], ['not-found', 'lost']]) {
    await page.evaluate((v) => showView(v), view);
    const img = page.locator(`.view.active img[src$="/${name}.svg"]`).filter({ visible: true });
    await img.scrollIntoViewIfNeeded();
    await page.waitForFunction((n) => [...document.querySelectorAll(`.view.active img[src$="/${n}.svg"]`)].some((i) => i.naturalWidth > 0), name);
    const box = await img.boundingBox();
    assert.ok(Math.abs(box.width / box.height - 1.6) < 0.03, name);
    assert.ok(box.width >= 200 && box.x >= 0 && box.x + box.width <= 390, name);
  }
  await ctx.close();
});
