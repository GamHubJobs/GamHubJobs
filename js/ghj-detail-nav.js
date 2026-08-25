/* ============================================================
   GHJ DETAIL NAV — reusable section navigation for detail pages
   js/ghj-detail-nav.js

   One tab system, configured per page type (Talent, Company, Job)
   instead of three separate implementations. Handles:
     • Rendering the tab bar (only tabs with real content)
     • Active-state styling + a11y (role=tablist/tab/tabpanel)
     • Instant section switching (show/hide, no scrolling)
     • URL sync via a hash on the entity's own canonical URL
       (/job/<id>#requirements, /talent/<id>#portfolio, …) —
       kept as a hash rather than an extra path segment so it
       layers on top of js/ghj-router.js without touching its
       path-matching rules.
     • Browser Back/Forward between sections (via history state)
     • Refresh / direct navigation landing on the right section
     • Mobile horizontal-scroll tab bar (CSS, see styles.css)

   NOT used for Property or Vehicle pages — Talent/Company/Job only.

   ── USAGE ──────────────────────────────────────────────────
   const nav = GHJDetailNav.init({
     type: 'talent',                 // 'talent' | 'company' | 'job'
     entityId: profile.id,
     tabsEl: document.getElementById('tp-tabs'),
     panelsEl: document.getElementById('tp-panels'),   // parent of all [data-ghj-panel]
     sections: [                      // ONLY sections with real content
       { id: 'overview',   label: 'Overview',   icon: '📋' },
       { id: 'experience', label: 'Experience', icon: '💼' },
       ...
     ],
     defaultSection: 'overview',
     initialSection: opts.section,   // from the URL hash on open, or null
   });
   nav.goTo('portfolio');            // switch section programmatically
   ============================================================ */
const GHJDetailNav = (function () {

  /** Which entity (type+id) currently has an initialized nav, and
   *  its controller — used by the popstate handler in script.js to
   *  do a cheap in-place tab switch instead of a full page reopen
   *  when Back/Forward lands on a different section of the SAME
   *  entity that's already on screen. */
  let _active = null; // { type, id, controller }

  function getActiveFor(type, id) {
    if (_active && _active.type === type && String(_active.id) === String(id)) {
      return _active.controller;
    }
    return null;
  }

  function init(config) {
    const {
      type, entityId, tabsEl, panelsEl, sections,
      defaultSection, initialSection,
    } = config;

    if (!tabsEl || !panelsEl || !sections || !sections.length) return null;

    const validIds = sections.map(s => s.id);
    const startId  = (initialSection && validIds.includes(initialSection))
      ? initialSection
      : (validIds.includes(defaultSection) ? defaultSection : validIds[0]);

    let currentId = startId;

    /* ── Render tab bar ── */
    tabsEl.innerHTML = sections.map(s => `
      <button type="button"
        class="ghj-tab"
        role="tab"
        id="ghj-tab-${type}-${s.id}"
        aria-controls="ghj-panel-${type}-${s.id}"
        data-ghj-tab="${s.id}">
        ${s.icon ? `<span class="ghj-tab-icon" aria-hidden="true">${s.icon}</span>` : ''}<span class="ghj-tab-label">${s.label}</span>
      </button>
    `).join('');
    tabsEl.setAttribute('role', 'tablist');

    /* Tag each panel with an id/role for a11y — panels themselves
       (the actual content) are left completely untouched. */
    sections.forEach(s => {
      const panel = panelsEl.querySelector(`[data-ghj-panel="${s.id}"]`);
      if (panel) {
        panel.id = `ghj-panel-${type}-${s.id}`;
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', `ghj-tab-${type}-${s.id}`);
      }
    });

    function applyActive(id, opts) {
      currentId = id;
      tabsEl.querySelectorAll('.ghj-tab').forEach(btn => {
        const on = btn.dataset.ghjTab === id;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
        btn.tabIndex = on ? 0 : -1;
      });
      panelsEl.querySelectorAll('[data-ghj-panel]').forEach(panel => {
        const on = panel.dataset.ghjPanel === id;
        panel.style.display = on ? '' : 'none';
        if (on && !(opts && opts.silent)) {
          panel.classList.remove('ghj-panel-fade');
          // Restart the fade-in animation on every real switch.
          void panel.offsetWidth;
          panel.classList.add('ghj-panel-fade');
        }
      });
    }

    /* ── URL sync — hash on the entity's own canonical URL.
       Default section keeps a clean URL; any other section adds
       #sectionId so it's directly shareable and restorable. ── */
    function syncUrl(id, opts) {
      const push = !!(opts && opts.push);
      const path = window.location.pathname;
      const url  = (id === defaultSection) ? path : path + '#' + id;
      const state = { ghjEntity: type, ghjId: String(entityId), ghjSection: id };
      if (push) history.pushState(state, '', url);
      else       history.replaceState(state, '', url);
    }

    function goTo(id, opts) {
      if (!validIds.includes(id) || id === currentId) {
        if (id === currentId) return controller;
        id = validIds[0];
      }
      const silent = !!(opts && opts.silent); // true for popstate-driven switches
      applyActive(id, { silent });
      if (!silent) syncUrl(id, { push: true });
      return controller;
    }

    /* Click handling — single delegated listener, works for any
       number of tabs and needs no per-button wiring. */
    tabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.ghj-tab');
      if (!btn || !tabsEl.contains(btn)) return;
      goTo(btn.dataset.ghjTab);
    });

    /* Keyboard: Left/Right/Home/End move between tabs (a11y). */
    tabsEl.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const idx = validIds.indexOf(currentId);
      let next = idx;
      if (e.key === 'ArrowLeft')  next = (idx - 1 + validIds.length) % validIds.length;
      if (e.key === 'ArrowRight') next = (idx + 1) % validIds.length;
      if (e.key === 'Home')       next = 0;
      if (e.key === 'End')        next = validIds.length - 1;
      goTo(validIds[next]);
      const btn = tabsEl.querySelector(`[data-ghj-tab="${validIds[next]}"]`);
      if (btn) btn.focus();
    });

    const controller = {
      goTo,
      getActive: () => currentId,
      /** Called by the popstate handler when Back/Forward lands on
       *  a section of this same entity — switches the panel without
       *  re-pushing history (the browser already moved it) and
       *  without re-running the fade-in (feels instant, matches
       *  native Back behavior). */
      restoreSection: (id) => applyActive(validIds.includes(id) ? id : validIds[0], { silent: true }),
      scrollTabIntoView: () => {
        const btn = tabsEl.querySelector('.ghj-tab.active');
        if (btn && typeof btn.scrollIntoView === 'function') {
          btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
        }
      },
    };

    /* Initial paint — replace (don't push) so opening the page
       doesn't itself create a Back-button step; setEntityUrl()
       already handled that one history entry. */
    applyActive(startId, { silent: true });
    syncUrl(startId, { push: false });

    _active = { type, id: entityId, controller };
    return controller;
  }

  return { init, getActiveFor };
})();
