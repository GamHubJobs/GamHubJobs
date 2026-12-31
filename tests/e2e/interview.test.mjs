// Interview practice with professional questions: code keeps its lines, samples and choices belong to the question, and practice still counts and saves as before.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { launch, open, ARTIFACTS } from './helpers.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());
const made = { id: 'made-dev', title: 'Software Engineer', company: 'A made-up company', category: 'IT & Tech', type: 'Full-Time', location: 'Banjul', description: 'A made-up job.', requirements: '2 years of experience in JavaScript\nGood communication skills', deadline: '2027-06-30' };

for (const mobile of [true, false]) {
  test(`a programming interview from start to result, on a ${mobile ? 'phone' : 'computer'}`, async () => {
    const { ctx, page, errors } = await open(browser, { mobile });
    assert.equal(await page.evaluate(() => typeof IP_BANK), 'undefined', 'the questions are only downloaded for practice');
    await page.evaluate(async (j) => { JOB_LISTINGS.push(j); await ipOpenForJob(j.id); }, made);
    await page.waitForSelector('#ip-start-btn');
    assert.match(await page.textContent('#ip-root'), /Professional questions for this field \(Software development\)/);
    await page.click('#ip-start-btn');
    const asked = await page.evaluate(() => ipActive().questions.map((q) => q.id));
    assert.equal(asked.length, 5); assert.ok(asked.includes('b-sw-total') && asked.includes('req0'), asked.join());
    // Go to the question with code.
    await page.evaluate((i) => { ipUpdateActive((a) => { a.idx = i; }); ipRender(); }, asked.indexOf('b-sw-total'));
    const q = page.locator('#ip-question-text');
    assert.match(await q.innerText(), /\n {2}let sum = 0;\n {2}for/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nothing is wider than the screen');
    await page.screenshot({ path: path.join(ARTIFACTS, `interview-${mobile ? 'phone' : 'computer'}.png`), fullPage: true });
    // The best approach.
    await page.click('#iam-tab-mcq');
    assert.equal(await page.locator('.iam-opt-btn').count(), 4);
    await page.click('.iam-opt-btn:has-text("<= reads one item past the end")');
    assert.match(await page.textContent('.iam-mcq-result'), /Well spotted/);
    // The sample is for this question; its own example must be filled in, and the brackets of the code are left alone.
    await page.click('#iam-tab-suggested');
    assert.equal(await page.locator('.iam-sample').count(), 2);
    assert.equal(await page.locator('.iam-sample-text .iam-ph').count(), 1);
    await page.screenshot({ path: path.join(ARTIFACTS, `interview-sample-${mobile ? 'phone' : 'computer'}.png`), fullPage: true });
    await page.click('.iam-sample button');
    assert.match(await page.textContent('#iam-ph-note'), /Replace 1 bracketed placeholder/);
    const box = page.locator('#ip-answer');
    await box.fill((await box.inputValue()).replace(/ \[Your own[^\]]+\]/, ' I check prices[index] in the same way in my own small projects.'));
    assert.equal(await page.locator('#ip-answer').inputValue().then((t) => t.includes('prices[prices.length]')), true);
    await page.click('button[onclick*="ipSubmitAnswer"]');
    await page.waitForSelector('.iam-compare');
    const saved = await page.evaluate(() => Object.values(ipActive().answers).map((a) => ipEvaluate(ipActive().questions.find((x) => x.id === 'b-sw-total'), a.text).total));
    assert.ok(saved[0] >= 75, 'score ' + saved);
    // The session is still there after the page is opened again.
    await page.evaluate(() => ipExitSession());
    assert.match(await page.textContent('#ip-root'), /Practice in progress/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}
