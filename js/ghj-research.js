/* ============================================================
   GAMHUB JOBS — RESEARCH REPORT  (js/ghj-research.js)
   Admin dashboard > Research. Downloaded only when that tab opens.

   Two sources, kept apart:
   • Job adverts: public already, so they are counted here in the browser.
   • People (talent, applicants, employers): counted by the database
     (admin_research), which never returns a group under the minimum.
   What each figure means and its limits: docs/ANALYTICS.md.
   ============================================================ */
(function () {
  'use strict';

  const place = (s) => String(s || '').split(',')[0].trim() || 'Not given';
  const count = (list, of) => {
    const m = new Map();
    list.forEach((x) => [].concat(of(x)).forEach((k) => m.set(k, (m.get(k) || 0) + 1)));
    return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0]));
  };
  const text = (j) => [j.title, j.description, j.requirements, j.experience].join(' ');

  /** The lowest qualification an advert names. "Not stated" is common and is itself a finding. */
  const LEVELS = [['Secondary school', /\b(wassce|wasce|secondary school|high school|gabece)\b/i], ['Certificate', /\bcertificate\b/i], ['Diploma', /\b(diploma|hnd)\b/i],
    ["Bachelor's degree", /\b(bachelor|bsc|b\.sc|undergraduate degree|university degree|degree in|first degree)/i], ["Master's degree", /\b(master'?s|msc|m\.sc|mba)\b/i], ['Doctorate', /\b(phd|ph\.d|doctorate)\b/i]];
  const level = (j) => (LEVELS.find(([, re]) => re.test(text(j))) || ['Not stated'])[0];

  /** Years of experience: the first figure written as years. */
  function years(j) {
    const m = /(\d{1,2})\s*(?:\+|-|–|to\s*\d+)?\s*(?:\d{1,2}\s*)?\+?\s*years?/i.exec(j.experience || '') || /(?:minimum|at least)\D{0,20}(\d{1,2})\s*\+?\s*years?/i.exec(j.requirements || '');
    if (!m) return 'Not stated';
    const n = Number(m[1]);
    return n < 1 ? 'Under 1 year' : n < 3 ? '1 to 2 years' : n < 6 ? '3 to 5 years' : n < 11 ? '6 to 10 years' : 'Over 10 years';
  }
  /** A monthly amount in dalasi, only when the advert says so plainly. */
  function monthly(j) {
    const s = String(j.salary || '').replace(/,/g, '');
    if (!/(gmd|dalasi|\bd\s?\d)/i.test(s) || !/month/i.test(s)) return null;
    const n = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((x) => x >= 1000).slice(0, 2);
    return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
  }
  const median = (a) => { const s = [...a].sort((x, y) => x - y), i = Math.floor(s.length / 2); return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  const mentions = (skill) => { const re = new RegExp('(^|[^a-z0-9])' + skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'i'); return (j) => re.test(text(j)); };

  function adverts(from, to) {
    // An advert with no posting date can only be counted when no dates are chosen.
    const list = JOB_LISTINGS.filter((j) => (!from && !to) || (j.postedDate && (!from || j.postedDate >= from) && (!to || j.postedDate <= to)));
    const pay = list.map(monthly).filter((n) => n !== null);
    return { list, pay, employers: new Set(list.map((j) => String(j.company || '').toLowerCase())).size,
      groups: { 'Job field': count(list, (j) => j.category || j.industry || 'Not given'), Place: count(list, (j) => place(j.location)), 'Type of work': count(list, (j) => j.type || 'Not given'),
        'Lowest qualification named': count(list, level), 'Experience asked for': count(list, years), 'Month posted': count(list, (j) => (j.postedDate || '').slice(0, 7) || 'Not known').sort((a, b) => String(a[0]).localeCompare(b[0])) } };
  }

  window.ghjRenderResearch = async function (el, { esc, bars, csv, call }) {
    const from = el.dataset.from || '', to = el.dataset.to || '';
    const people = await call('admin_research', { p_from: from || null, p_to: to || null });
    const ads = adverts(from, to);
    // "2026-11" reads as "Nov 2026" on the page; the CSV keeps the short form, which sorts.
    const label = (s) => (/^\d{4}-\d{2}$/.test(s) ? new Date(s + '-15').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : s);
    const card = (title, rows) => '<div class="ghj-profile-card"><h3>' + esc(title) + '</h3>' + bars(rows.slice(0, 15).map(([k, n]) => [label(k), n])) + '</div>';
    const few = 'Fewer than ' + people.minimum + ' people in every group, so nothing is shown.';
    /** Figures side by side. What has nothing to show is named once, not drawn as a row of empty cards. */
    const cards = (list, why) => { const has = list.filter(([, v]) => v.length), not = list.filter(([, v]) => !v.length).map(([k]) => k);
      return (has.length ? '<div class="ghj-pf-cols">' + has.map(([k, v]) => card(k, v)).join('') + '</div>' : '') +
        (not.length ? '<div class="ghj-profile-card"><h3>' + (has.length ? 'Not shown' : 'Nothing to show yet') + '</h3><p>' + why + '</p><p class="ghj-pf-muted">' + esc(not.join(' · ')) + '</p></div>' : ''); };
    const rows = (list) => (list || []).map((x) => [x.name, x.people]);
    const about = (n) => (n ? 'about ' + n : 'fewer than ' + people.minimum);
    const T = people.talent, A = people.applicants, E = people.employers;
    const gap = T.skills.map((s) => ({ skill: s.name, talents: s.people, adverts: ads.list.filter(mentions(s.name)).length }));
    el.innerHTML = '<div class="ghj-profile-card"><h3>Research report</h3><p>Totals only, for researchers, schools, NGOs and public bodies. These are the adverts and people on GamHub Jobs, <b>not the whole Gambian labour market</b>.</p>' +
      '<form class="ghj-pf-filter" id="ghj-research-form"><label>From<input class="ghj-auth-input" type="date" name="from" value="' + esc(from) + '"></label><label>To<input class="ghj-auth-input" type="date" name="to" value="' + esc(to) + '"></label>' +
      '<p class="ghj-pf-muted">Leave both dates empty to count everything.</p><div class="ghj-pf-acts"><button class="btn btn-gold btn-sm" type="submit">Show</button><button class="btn btn-ghost btn-sm" type="button" id="ghj-research-csv">Download CSV</button></div></form></div>' +
      '<h2 class="ghj-pf-h2">What employers ask for</h2><p class="ghj-pf-muted">' + ads.list.length + ' job adverts from ' + ads.employers + ' employers. Open and closed adverts still on the website are counted.</p>' +
      cards(Object.entries(ads.groups), 'No adverts in these dates.') +
      '<div class="ghj-profile-card"><h3>Pay</h3><p>' + ads.pay.length + ' of ' + ads.list.length + ' adverts state a monthly amount in dalasi.' +
        (ads.pay.length >= 5 ? ' The middle amount is <b>GMD ' + Math.round(median(ads.pay)).toLocaleString('en-GB') + '</b> a month.' : ' At least 5 are needed to show a middle amount.') + '</p></div>' +
      '<h2 class="ghj-pf-h2">People</h2><p class="ghj-pf-muted">Published talent profiles: ' + about(T.people) + '. People who applied: ' + about(A.people) + '. Published companies: ' + about(E.people) + '. Groups of fewer than ' + people.minimum + ' are never shown, and totals are rounded down.</p>' +
      cards([['Talent by field', T.by_category], ['Talent by place', T.by_place], ['Talent by experience', T.by_experience], ['Talent by highest education', T.by_education],
        ['Applicants by job field', A.by_category], ['Applicants by month', A.by_month], ['Companies by industry', E.by_industry], ...(gap.length ? [] : [['Skills', []]])].map(([k, v]) => [k, rows(v)]), few) +
      (gap.length ? '<div class="ghj-profile-card"><h3>Skills: available and asked for</h3><table class="ghj-pf-table"><thead><tr><th>Skill</th><th>Talents with it</th><th>Adverts naming it</th></tr></thead><tbody>' +
        gap.map((g) => '<tr><td>' + esc(g.skill) + '</td><td>' + g.talents + '</td><td>' + g.adverts + '</td></tr>').join('') + '</tbody></table></div>' : '');
    el.querySelector('#ghj-research-form').addEventListener('submit', (e) => {
      e.preventDefault(); el.dataset.from = e.target.from.value; el.dataset.to = e.target.to.value;
      window.ghjRenderResearch(el, { esc, bars, csv, call }).catch((err) => { el.textContent = err.message; });
    });
    el.querySelector('#ghj-research-csv').addEventListener('click', () => {
      const out = [], add = (source, measure, list) => list.forEach(([group, n]) => out.push({ source, measure, group, number: n, from: from || 'start', to: to || 'today' }));
      Object.entries(ads.groups).forEach(([k, v]) => add('Job adverts on GamHub Jobs', k, v));
      add('Job adverts on GamHub Jobs', 'Monthly pay stated', [['Adverts', ads.pay.length]].concat(ads.pay.length >= 5 ? [['Middle amount, GMD', Math.round(median(ads.pay))]] : []));
      const P = 'People on GamHub Jobs (groups of ' + people.minimum + ' or more)';
      [['Talent by field', T.by_category], ['Talent by place', T.by_place], ['Talent by experience', T.by_experience], ['Talent by highest education', T.by_education], ['Talent by skill', T.skills],
        ['Applicants by job field', A.by_category], ['Applicants by month', A.by_month], ['Applicants by status', A.by_status], ['Companies by industry', E.by_industry], ['Companies by place', E.by_place]].forEach(([k, v]) => add(P, k, rows(v)));
      add('Skills compared', 'Adverts naming the skill', gap.map((g) => [g.skill, g.adverts]));
      csv(out, 'research');
    });
  };
})();
