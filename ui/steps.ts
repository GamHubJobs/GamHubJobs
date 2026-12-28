// Splits the three long forms (post a job, list a company, post a profile) into short steps.
// Every field, draft, check and submit button stays exactly the site's own: this only shows one part at a time.
import { ICONS } from './icons';

declare const GHJAnalytics: { track(name: string, params: Record<string, unknown>): void };

interface Step { title: string; from: string; need?: [id: string, message: string, ok?: (v: string) => boolean][] }
interface Form { form: string; name: string; reset: string[]; steps: Step[] }

const email = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const FORMS: Form[] = [
  { form: 'post-job-form', name: 'post_job', reset: ['resetPostForm'], steps: [
    { title: 'Company', from: '#pj-company', need: [['pj-company', 'Enter the company name'], ['pj-email', 'Enter a valid email address', email]] },
    { title: 'Job', from: '#pj-title', need: [['pj-title', 'Enter the job title'], ['pj-category', 'Choose the job field'], ['pj-location', 'Choose a location'], ['pj-deadline', 'Choose the last day to apply']] },
    { title: 'Description', from: '#pj-description', need: [['pj-description', 'Write at least 100 characters about the job', (v) => v.length >= 100]] },
    { title: 'Plan and submit', from: '#job-plan-cards' }] },
  { form: 'add-company-form', name: 'add_company', reset: ['resetCompanyForm'], steps: [
    { title: 'Company', from: '#ac-name', need: [['ac-name', 'Enter the company name'], ['ac-location', 'Choose a location'], ['ac-email', 'Enter a valid email address', email]] },
    { title: 'About', from: '#ac-description' },
    { title: 'Plan and submit', from: '#company-plan-cards' }] },
  { form: 'tp-page-form', name: 'talent_profile', reset: [], steps: [
    { title: 'You', from: '#tpp-name', need: [['tpp-name', 'Enter your full name'], ['tpp-title', 'Enter your job title'], ['tpp-category', 'Choose a profession category']] },
    { title: 'Skills', from: '#tpp-summary', need: [['tpp-summary', 'Write at least 80 characters about yourself', (v) => v.length >= 80]] },
    { title: 'Experience', from: '#tpp-workhistory-list' },
    { title: 'Contact', from: '#tpp-email', need: [['tpp-email', 'Enter a valid email address', email]] },
    { title: 'Files and submit', from: '#tp-photo-picker' }] },
];

const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? '';
const feedback = () => (window as unknown as { GHJFeedback?: { fieldError(id: string, m: string): void; clearFieldError(id: string): void } }).GHJFeedback;

function build(f: Form) {
  const form = document.getElementById(f.form);
  if (!form || form.dataset.steps) return;
  const top = (el: Element | null) => { while (el && el.parentElement !== form) el = el.parentElement; return el; };
  // Where each step begins: the heading right above its first field, when there is one.
  const starts = f.steps.map((s) => {
    let el = top(form.querySelector(s.from));
    let prev = el?.previousElementSibling;
    if (prev?.matches('.ghj-up-hint')) prev = prev.previousElementSibling; // a line of help under the heading
    if (prev?.matches('.section-label, .tb-form-section-label')) el = prev;
    return el;
  });
  if (starts.some((s) => !s)) { console.warn('[ui] steps: the form changed, showing it in one piece', f.form); return; }
  form.dataset.steps = '1';

  const boxes = f.steps.map((s, i) => {
    const box = document.createElement('section');
    box.className = 'step'; box.setAttribute('aria-label', `Step ${i + 1} of ${f.steps.length}: ${s.title}`); box.tabIndex = -1;
    return box;
  });
  const kids = [...form.children].slice([...form.children].indexOf(starts[0]!));
  form.insertBefore(boxes[0], starts[0]!);
  boxes.slice(1).forEach((b, i) => boxes[i].after(b));
  let at = 0;
  for (const el of kids) {
    const i = starts.indexOf(el);
    if (i > 0) at = i;
    if (el.classList.contains('divider')) { el.remove(); continue; }
    boxes[at].append(el);
  }

  const bar = document.createElement('ol');
  bar.className = 'steps-bar';
  bar.innerHTML = f.steps.map((s, i) => `<li><button type="button" data-step="${i}"><span class="steps-n">${i + 1}</span><span class="steps-t">${s.title}</span></button></li>`).join('');
  boxes[0].before(bar);
  const nav = document.createElement('div');
  nav.className = 'steps-nav';
  nav.innerHTML = `<button type="button" class="btn btn-ghost" data-back><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS.back}</svg> Back</button><button type="button" class="btn btn-gold" data-next>Continue</button>`;
  boxes[boxes.length - 1].after(nav);

  let now = 0, reached = 0;
  const go = (i: number, move = true) => {
    now = i; reached = Math.max(reached, i);
    boxes.forEach((b, n) => { b.hidden = n !== i; });
    bar.querySelectorAll('button').forEach((b, n) => {
      b.disabled = n > reached;
      b.classList.toggle('done', n < i);
      if (n === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    bar.style.setProperty('--done', String(i / (boxes.length - 1)));
    (nav.querySelector('[data-back]') as HTMLElement).hidden = i === 0;
    (nav.querySelector('[data-next]') as HTMLElement).hidden = i === boxes.length - 1;
    if (move) { boxes[i].focus({ preventScroll: true }); bar.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      GHJAnalytics.track('form_step', { form: f.name, step: i + 1, step_name: f.steps[i].title }); }
  };
  /** Marks every missing answer in a step; true when there is none. */
  const check = (i: number) => {
    const wrong = (f.steps[i].need || []).filter(([id, , ok]) => { const v = val(id); return !v || (ok && !ok(v)); });
    wrong.reverse().forEach(([id, m]) => feedback()?.fieldError(id, m));
    if (wrong.length) document.getElementById(wrong[wrong.length - 1][0])?.focus();
    return !wrong.length;
  };
  nav.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b?.hasAttribute('data-back')) go(now - 1);
    if (b?.hasAttribute('data-next') && check(now)) go(now + 1);
  });
  bar.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    const to = Number(b.dataset.step);
    if (to <= now || check(now)) go(to);
  });
  // The site's own checks run on submit. If one marks a field in another step, show that step.
  new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target as Element;
      if (el.getAttribute('aria-invalid') !== 'true') continue;
      const i = boxes.findIndex((b) => b.contains(el));
      if (i >= 0 && i !== now && boxes[i].hidden) { go(i); el.scrollIntoView({ block: 'center' }); (el as HTMLElement).focus(); return; }
    }
  }).observe(form, { attributes: true, subtree: true, attributeFilter: ['aria-invalid'] });
  // Somebody who changes a saved profile can go straight to any step.
  const sync = (first: boolean) => { reached = form.dataset.allSteps ? boxes.length - 1 : first ? 0 : now; go(first ? 0 : now, false); };
  form.addEventListener('ghj:steps', (e) => sync((e as CustomEvent<{ first: boolean }>).detail.first));
  // "Post another job" starts again at the first step.
  const w = window as unknown as Record<string, unknown>;
  for (const name of f.reset) {
    const old = w[name];
    if (typeof old === 'function') w[name] = function (this: unknown, ...a: unknown[]) { const r = old.apply(this, a); reached = 0; go(0); return r; };
  }
  sync(true);
}

export function start() { FORMS.forEach(build); }
