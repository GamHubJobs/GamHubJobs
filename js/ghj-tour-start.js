/* ============================================================
   GAMHUB JOBS — GUIDES, THE SMALL PART  (js/ghj-tour-start.js)
   Always loaded. It remembers which guides a person has finished,
   answers the "Show me how" buttons, and downloads the guides
   themselves (tour-system.js) the first time one is opened.

   A guide never opens by itself. After a page reload an unfinished
   one comes back as a small "Continue" button, nothing more.

   What is remembered is only which guides are finished or put away.
   It decides what help is offered and nothing else: every permission
   is checked by the database, whatever is written here.
   ============================================================ */
(function () {
  'use strict';
  const KEY = 'ghj_guides:';               // + account id, or "guest": people sharing a phone keep their own
  const OPEN = 'ghj_guide_open';           // this tab has a guide open
  const META = 'ghj_guides';               // the same list on the person's own account, for their other devices
  const user = () => (typeof currentUser !== 'undefined' && currentUser) || null;
  const owner = () => (user() ? user().id : 'guest');
  const isId = (x) => typeof x === 'string' && /^[a-z-]{2,30}$/.test(x);
  const ids = (list) => (Array.isArray(list) ? list.filter(isId).slice(0, 40) : []);
  const union = (a, b) => [...new Set([...a, ...b])];

  function read(who) {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY + who)); } catch (e) { /* damaged or blocked: start clean */ }
    d = d && typeof d === 'object' ? d : {};
    const at = d.at && isId(d.at.guide) && Number.isInteger(d.at.step) && d.at.step >= 0 ? { guide: d.at.guide, step: d.at.step } : null;
    return { done: ids(d.done), away: ids(d.away), at, role: d.role === 'employer' || d.role === 'seeker' ? d.role : null };
  }
  function write(who, d) { try { localStorage.setItem(KEY + who, JSON.stringify(d)); } catch (e) { /* private window */ } }

  /** What this person has seen: this device, their account, and what they did here before signing in. */
  function state() {
    const d = read(owner());
    if (!user()) return d;
    const far = (user().user_metadata || {})[META] || {}, guest = read('guest');
    d.done = union(union(d.done, ids(far.done)), guest.done);
    d.away = union(union(d.away, ids(far.away)), guest.away);
    d.at = d.at || guest.at;
    return d;
  }
  function update(change) {
    const d = state();
    const before = JSON.stringify([d.done, d.away]);
    change(d);
    write(owner(), d);
    if (user()) {
      try { localStorage.removeItem(KEY + 'guest'); } catch (e) { /* private window */ }
      if (JSON.stringify([d.done, d.away]) !== before) keepOnAccount();
    }
    return d;
  }
  let timer = null;
  function keepOnAccount() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!user() || typeof supabaseClient === 'undefined' || !supabaseClient.auth) return;
      const d = state();
      window._ghjSilentUserUpdateUntil = Date.now() + 8000;      // no "Account updated" message (js/auth.js)
      try { await supabaseClient.auth.updateUser({ data: { [META]: { done: d.done, away: d.away } } }); } catch (e) { /* it stays on this device */ }
      window._ghjSilentUserUpdateUntil = Date.now() + 500;
    }, 1500);
  }

  const load = () => (window.GHJGuides || typeof ghjLoadChunk !== 'function' ? Promise.resolve() : ghjLoadChunk('tour')).then(() => window.GHJGuides);
  const ask = (work) => load().then((g) => g && work(g), () => {});   // ghjLoadChunk has told the person

  window.GHJTour = {
    start: (id, from) => ask((g) => g.start(id, from)),
    /** The guide for the page on screen, or the list when it has none. */
    here: () => ask((g) => g.here()),
    open: () => ask((g) => g.open()),
    isActive: () => !!(window.GHJGuides && window.GHJGuides.isActive()),
    stepId: () => (window.GHJGuides ? window.GHJGuides.stepId() : null),
    state, update,
    remember(id) { try { if (id) sessionStorage.setItem(OPEN, id); else sessionStorage.removeItem(OPEN); } catch (e) { /* private window */ } },
    /** One line on a dashboard, until the guide is finished, skipped or put away. */
    offer(id, text) {
      const d = state();
      if (d.done.includes(id) || d.away.includes(id)) return '';
      return '<div class="ghj-guide-offer"><p>' + text + '</p><div><button type="button" class="btn btn-gold btn-sm" data-guide-start="' + id + '">Show me around</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-guide-away="' + id + '">No thanks</button></div></div>';
    },
  };

  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-guide-start],[data-guide-away],[data-guides]');
    if (!t) return;
    e.preventDefault();
    if (t.closest('#mobile-drawer')) closeMobileNav();
    const menu = t.closest('details.nav-menu');
    if (menu) menu.open = false;
    if (t.dataset.guideAway) {
      update((d) => { d.away = union(d.away, [t.dataset.guideAway]); });
      const box = t.closest('.ghj-guide-offer');
      if (box) box.remove();
    } else if (t.dataset.guideStart) GHJTour.start(t.dataset.guideStart, 'button');
    else if (t.dataset.guides === 'here') GHJTour.here();
    else GHJTour.open();
  });

  document.addEventListener('DOMContentLoaded', () => {
    try { ['ghj_tour_v5', 'ghj_tour_role'].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* the old tour's notes */ }
    let open = null;
    try { open = sessionStorage.getItem(OPEN); } catch (e) { /* private window */ }
    if (isId(open)) setTimeout(() => ask((g) => g.comeBack(open)), 1200);   // after sign-in is known and the page is drawn
  });
})();
