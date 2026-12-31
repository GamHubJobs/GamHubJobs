// The professional interview questions: complete, fairly scored by the site's own rules, and right for the job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const FILES = ['companies-data.js', 'job-listings-data.js', 'interview-bank.js', 'interview-bank-tech.js', 'interview-bank-business.js', 'interview-bank-field.js', 'interview-prep-data.js', 'interview-prep.js', 'interview-answer-methods.js'];
const load = (files) => {
  const ctx = vm.createContext({ console, setTimeout, clearTimeout, window: {}, ghjJobIsClosed: () => false, document: { getElementById: () => null, addEventListener() {} }, GHJProgress: { get: () => ({ sessions: [], activeByJob: {} }), onChange() {}, update() {} } });
  vm.runInContext(files.map(read).join('\n;\n') + '\n;globalThis.X = { JOB_LISTINGS, ipBuildPlan, ipSelectQuestions, ipEvaluate, iamSamples, iamOptions, iamBuilderSteps, ...(typeof IP_BANK === "object" ? { IP_BANK, IP_FIELDS, IP_FIELD_BY_CATEGORY, ipProQuestion, ipProFind } : {}) };', ctx);
  return ctx.X;
};
const X = load(FILES);
const all = Object.entries(X.IP_BANK).flatMap(([set, list]) => [...list].map((q) => ({ set, q })));
const job = (title, category = 'Other', extra = {}) => ({ id: 'made-' + title + category, title, category, ...extra });
const ids = (j) => X.ipBuildPlan(j).questions.map((q) => q.id);

test('every question is complete and has its own id', () => {
  const seen = new Set(); const wrong = [];
  for (const { set, q } of all) {
    const bad = (why) => wrong.push(`${set}/${q.id}: ${why}`);
    if (seen.has(q.id)) bad('id used twice'); seen.add(q.id);
    if (!/^[TPSJ]$/.test(q.t) || !/^(1|2|3|12|23|123)$/.test(q.l) || !(q.m?.test)) bad('type, level or words');
    if (q.k.length !== 4 || q.k.some((k) => !/^[^|]+\|[^|]+$/.test(k))) bad('key points');
    if (q.o.length < 3 || q.o.some((o) => !/^[^:]{2,40}: ./.test(o))) bad('outline');
    if (q.x.length !== 3 || q.x.some((x) => x.length !== 2) || new Set([q.b, ...q.x.map((x) => x[0])]).size !== 4) bad('best approach');
    for (const k of ['n', 'f', 'y', 'z']) if (!q[k]?.length) bad(k);
    if (!/^Also valid: /.test(q.y.at(-1))) bad('does not name another good answer');
  }
  assert.ok(all.length > 180, 'questions: ' + all.length);
  assert.deepEqual(wrong, []);
});

test('a strong sample scores well, a weak one does not, and a sample must be made personal first', () => {
  const wrong = [];
  for (const { q: b } of all) {
    const q = X.ipProQuestion(b, 'Test'); const act = { jobId: 'x' };
    const [strong, weak] = X.iamSamples(q, act);
    const e = X.ipEvaluate(q, strong.text, { ignorePlaceholders: true });
    if (e.total < 75 || e.missing.length) wrong.push(`${b.id}: strong ${e.total}, missing ${[...e.missing]}`);
    if (X.ipEvaluate(q, strong.text).total > 55) wrong.push(b.id + ': not capped before it is made personal');
    if (X.ipEvaluate(q, weak.text).total >= 45) wrong.push(b.id + ': weak sample scores too high');
    const options = X.iamOptions(q, act);
    if (options.length !== 4 || options.filter((o) => o.best).length !== 1) wrong.push(b.id + ': options');
  }
  assert.deepEqual(wrong, []);
});

test('brackets in code are not taken for a part to fill in', () => {
  const q = X.ipProQuestion(X.ipProFind('b-sw-dup'), 'Test');
  const text = X.ipProFind('b-sw-dup').s.replace('seen.add(item)', 'counts[item] = counts[item] + 1');
  assert.ok(X.ipEvaluate(q, text).total >= 75);
});

test('every set that a field names exists, and every set is used', () => {
  const named = new Set(); const wrong = [];
  const fields = [...X.IP_FIELDS].map((f) => f[2]).concat(Object.values(X.IP_FIELD_BY_CATEGORY).map((f) => f[1]));
  for (const s of fields.flatMap((f) => f.split(' '))) {
    if (s[0] === '=') { if (!X.ipProFind('b-' + s.slice(1))) wrong.push(s); } else { named.add(s.replace('?', '')); if (!X.IP_BANK[s.replace('?', '')]) wrong.push(s); }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(Object.keys(X.IP_BANK).filter((s) => !named.has(s)), []);
});

test('job titles get the questions of their own profession', () => {
  const field = { // title: [field shown, a question it must have, sets it may never use]
    'Frontend Developer': ['Frontend development', 'fe-react'], 'Backend Developer': ['Backend development', 'be-rest'], 'Full Stack Developer': ['Full-stack development', 'be-rest'],
    'Software Engineer': ['Software development', 'sw-total'], 'Mobile App Developer': ['Mobile development', 'mo-offline'], 'QA Engineer': ['Software testing', 'qa-login'],
    'DevOps Engineer': ['DevOps', 'do-pipe'], 'IT Support Officer': ['IT support', 'it-net'], 'Data Analyst': ['Data analysis', 'da-group'], 'Accountant': ['Accounting and finance', 'ac-bankrec'],
    'Civil Engineer': ['Civil engineering', 'cv-concrete'], 'Electrical Engineer': ['Electrical engineering', 'el-isolate'], 'Mechanical Engineer': ['Mechanical engineering', 'me-pump'],
    'Chemical Engineer': ['Chemical and process engineering', 'ch-chlorine'], 'Nurse': ['Nursing', 'nu-dose'], 'Medical Officer': ['Medicine', 'dr-fever'], 'Pharmacist': ['Pharmacy', 'ph-script'],
    'Laboratory Technician': ['Laboratory work', 'lb-qc'], 'Legal Officer': ['Law and compliance', 'lw-advise'], 'Digital Marketing Officer': ['Marketing', 'dg-seo'], 'HR Officer': ['Human resources', 'hr-conflict'],
    'Primary School Teacher': ['Education', 'te-mixed'], 'Driver': ['Driving', 'dv-check'], 'Storekeeper': ['Logistics and procurement', 'lo-stock'], 'Chef': ['Kitchen and catering', 'kt-rush'], 'Security Guard': ['Security work', 'gd-entry'],
    'Business Developer': ['Sales and business development', 'sl-price'], 'Executive Secretary': ['Administration', 'ad-double'],
  };
  for (const [title, [label, id]] of Object.entries(field)) {
    const j = job(title); assert.equal(X.ipBuildPlan(j).field, label, title); assert.ok(ids(j).includes('b-' + id), `${title}: ${ids(j)}`);
  }
  assert.ok(!ids(job('Chef')).includes('b-fs-plan')); assert.ok(!ids(job('Laboratory Technician')).includes('b-hc-two'));
  assert.equal(X.ipBuildPlan(job('Tailor')).field, 'Working life', 'an unknown job still has questions'); assert.ok(ids(job('Tailor')).length >= 6);
});

test('every job category of the search has its own questions', () => {
  const html = read('index.html'); const from = html.indexOf('<option value="IT & Tech">');
  const names = [...html.slice(from, html.indexOf('</select>', from)).matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(names.length > 10, names.join());
  assert.deepEqual(names.concat([...X.JOB_LISTINGS].map((j) => j.category)).filter((n) => n !== 'Other' && !X.IP_FIELD_BY_CATEGORY[n]), []);
  for (const n of names) assert.ok(ids(job('Officer', n)).length >= 6, n);
});

test('no question is harder than the job, and general ones never dominate', () => {
  const wrong = [];
  for (const j of X.JOB_LISTINGS) {
    const plan = X.ipBuildPlan(j); const pro = [...plan.questions].filter((q) => q.pro); const full = [...plan.questions];
    for (const q of pro) if (Math.min(...X.ipProFind(q.id).l) > plan.level) wrong.push(`${j.title}: ${q.id} is too hard`);
    if (pro.length < 5 || full.length > 14) wrong.push(`${j.title}: ${pro.length} of ${full.length}`);
    if (full[0].id !== 'open' || full.at(-1).id !== 'close') wrong.push(j.title + ': beginning or end');
    if (new Set(full.map((q) => q.id)).size !== full.length) wrong.push(j.title + ': a question twice');
    const quick = [...X.ipSelectQuestions(plan, 'quick')];
    if (quick.length !== 5 || quick.filter((q) => q.pro).length < 2) wrong.push(j.title + ': quick ' + quick.map((q) => q.id));
  }
  assert.deepEqual(wrong, []);
});

test('without the professional questions, practice works as before (the course app)', () => {
  const old = load(FILES.filter((f) => !f.startsWith('interview-bank')));
  for (const j of old.JOB_LISTINGS) {
    const plan = old.ipBuildPlan(j);
    assert.ok(![...plan.questions].some((q) => q.pro)); assert.equal(plan.field, '');
    for (const q of plan.questions) assert.equal(old.iamOptions(q, { jobId: j.id }).length, 4);
  }
});
