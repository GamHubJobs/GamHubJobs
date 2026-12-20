// The practice rules the app copies from the website, run on every listed job without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { siteCode } from '../../frontend/site-code.js';
import { practiceSession } from '../../backend/src/lib/documents.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const { code } = siteCode().transform.call({ addWatchFile() {} }, read('frontend/src/site/interview.js'), '/src/site/interview.js');
const rules = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const { jobs, companies } = vm.runInNewContext(`${read('companies-data.js')}\n;${read('job-listings-data.js')}\n;({ jobs: JOB_LISTINGS, companies: companyListings })`, { console });
const all = JSON.parse(JSON.stringify(jobs)).map((j) => {
  const c = companies.find((x) => x.id === j.companyId);
  return { job: { ...j, slug: j.id, companyName: j.company, open: true }, employer: c && { ...JSON.parse(JSON.stringify(c)), slug: c.id } };
});

test('every job gives its own questions, which the server accepts', () => {
  for (const { job, employer } of all) {
    const plan = rules.jobPlan(job, employer);
    assert.ok(plan.questions.length >= 4, job.id);
    assert.ok(plan.questions.some((q) => q.q.includes(plan.title)), `${job.id} does not mention the role`);
    const questions = JSON.parse(JSON.stringify(plan.questions.map(rules.ipSnapshot)));
    const result = practiceSession.safeParse({ level: plan.level, timed: true, timeLimit: 120, questions, idx: 0, answers: {}, drafts: {}, builder: {}, mcq: {}, hints: {}, origin: {}, timeUsed: {} });
    assert.ok(result.success, `${job.id}: ${result.error?.message}`);
  }
});

test('a sample answer sent without personal details is always capped', () => {
  for (const { job, employer } of all) {
    const plan = rules.jobPlan(job, employer);
    for (const q of plan.questions) {
      for (const s of rules.iamSamples(q, { jobId: job.id, jobTitle: plan.title, level: plan.level }).filter((x) => !x.weak && x.text.includes('['))) {
        assert.equal((s.text.match(/\[[^\]\n]{2,160}\]/g) ?? []).length, s.text.split('[').length - 1, `${job.id} ${q.id}: ${s.text}`);
        const left = s.text.replace(/\[[^\]\n]{2,160}\]/, 'real details');
        assert.ok(rules.ipEvaluate(q, s.text).total <= 55, `${job.id} ${q.id}`);
        // Every bracket counts, also when it is the only one left.
        const longest = s.text.match(/\[[^\]\n]+\]/g).sort((a, b) => b.length - a.length)[0];
        assert.ok(rules.ipEvaluate(q, `${left.replace(/\[[^\]]*\]/g, 'real details')} ${longest}`).total <= 55, `${job.id} ${q.id}: ${longest}`);
      }
      const options = rules.iamOptions(q, { jobId: job.id, jobTitle: plan.title, level: plan.level });
      assert.equal(options.filter((o) => o.best).length, 1);
      assert.equal(new Set(options.map((o) => o.text)).size, 4);
    }
  }
});
