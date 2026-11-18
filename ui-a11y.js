/* ============================================================
   GAMHUB JOBS — APP-WIDE ACCESSIBILITY FIXES  (ui-a11y.js)

   Small, behaviour-neutral fixes found in the UI/UX audit that
   repeat across many views, applied in one place instead of
   hand-editing hundreds of lines of markup:

   1. FORM LABELS — almost every form uses
        <div class="form-group"><label>Name</label><input id="x"></div>
      with no for=/id link, so screen readers announce inputs with
      no name. Each such label is linked to its group's single text
      control (for= when the control has an id, aria-label
      otherwise). Groups holding radios/checkboxes or several
      controls are left alone so clicking a label never changes a
      selection. Re-runs for dynamically added blocks (skills,
      work experience, education, portfolio, CV builder lists).

   2. SEARCH BARS — Job Search / Companies / Talent Board filters
      have placeholder text only; give them accessible names.

   3. MOBILE MENU — hamburger now reports aria-expanded, Escape
      closes the drawer (focus returns to the button), and the
      closed off-screen drawer is inert so Tab can't land in it.

   4. OFF-CANVAS PANELS (Smart Search bookmarks, CV Preview
      customizer) — inert while closed, for the same reason.

   5. COVER LETTER paragraphs and icon-only "✕" buttons get
      accessible names.

   No ids, handlers, data or flows are changed.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 1. label ↔ control association ---------- */
  const TEXT_CONTROL = 'input:not([type=radio]):not([type=checkbox]):not([type=hidden]):not([type=file]):not([type=button]):not([type=submit]), select, textarea';

  function labelText(label) {
    // Strip helper spans like "(optional)" / "(min 100 characters)" from the name.
    const clone = label.cloneNode(true);
    clone.querySelectorAll('span').forEach(s => s.remove());
    return clone.textContent.replace(/\s+/g, ' ').replace(/\*$/, '').trim();
  }

  function linkGroup(group) {
    if (group.dataset.a11yLinked) return;
    const label = Array.from(group.children).find(c => c.tagName === 'LABEL');
    if (!label || label.hasAttribute('for') || label.querySelector('input,select,textarea')) return;
    if (group.querySelector('input[type=radio], input[type=checkbox]')) return;
    const controls = group.querySelectorAll(TEXT_CONTROL);
    if (controls.length !== 1) return;
    const ctl = controls[0];
    if (ctl.getAttribute('aria-label') || ctl.getAttribute('aria-labelledby')) return;
    if (ctl.id) {
      if (!document.querySelector(`label[for="${CSS.escape(ctl.id)}"]`)) label.htmlFor = ctl.id;
    } else {
      const txt = labelText(label);
      if (txt) ctl.setAttribute('aria-label', txt);
    }
    group.dataset.a11yLinked = '1';
  }

  function linkAll(root) {
    const r = root || document;
    r.querySelectorAll('.form-group').forEach(linkGroup);

    // Cover Letter paragraphs: heading is a <div class="cl-para-label"><span>…</span>
    // (not a <label>), so name each textarea from that span.
    r.querySelectorAll('.cl-para-item').forEach((item, i) => {
      const ta = item.querySelector('textarea');
      const span = item.querySelector('.cl-para-label > span');
      if (!ta || !span || ta.getAttribute('aria-labelledby')) return;
      if (!span.id) span.id = 'cl-para-label-' + (ta.id || i);
      ta.setAttribute('aria-labelledby', span.id);
    });

    // Icon-only close buttons ("✕" / "×") are announced as just the glyph.
    r.querySelectorAll('button').forEach(b => {
      if (b.getAttribute('aria-label')) return;
      if (/^[✕×✖xX]$/.test(b.textContent.trim())) b.setAttribute('aria-label', 'Close');
    });
  }

  /* ---------- 2. search / filter controls ---------- */
  const NAMED = {
    'js-keyword': 'Search jobs by title, company or keyword',
    'js-cat': 'Filter jobs by category',
    'js-type': 'Filter jobs by job type',
    'co-keyword': 'Search companies',
    'co-industry': 'Filter companies by industry',
    'co-location': 'Filter companies by location',
    'tb-keyword': 'Search talent by name, profession or skill',
    'tb-cat': 'Filter talent by profession',
    'tb-avail': 'Filter talent by availability',
  };
  function nameSearchControls() {
    Object.entries(NAMED).forEach(([id, name]) => {
      const el = document.getElementById(id);
      if (el && !el.getAttribute('aria-label') && !document.querySelector(`label[for="${id}"]`)) {
        el.setAttribute('aria-label', name);
      }
    });
  }

  /* ---------- 3 & 4. off-canvas drawers ---------- */
  function syncDrawer() {
    const drawer = document.getElementById('mobile-drawer');
    const burger = document.getElementById('hamburger');
    if (!drawer || !burger) return;
    const open = drawer.classList.contains('open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    drawer.inert = !open;
    if (open) drawer.removeAttribute('aria-hidden'); else drawer.setAttribute('aria-hidden', 'true');
  }

  // Off-canvas side panels toggled by an `.open` class: Smart Search
  // bookmarks and the CV Preview customizer.
  function syncPanel(panel) {
    if (!panel) return;
    const open = panel.classList.contains('open');
    panel.inert = !open;
    if (open) panel.removeAttribute('aria-hidden'); else panel.setAttribute('aria-hidden', 'true');
  }

  function watchClass(el, fn) {
    if (!el) return;
    new MutationObserver(fn).observe(el, { attributes: true, attributeFilter: ['class'] });
    fn();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const drawer = document.getElementById('mobile-drawer');
    if (drawer && drawer.classList.contains('open') && typeof closeMobileNav === 'function') {
      closeMobileNav();
      document.getElementById('hamburger')?.focus();
    }
  });

  /* ---------- init ---------- */
  function init() {
    const burger = document.getElementById('hamburger');
    if (burger) burger.setAttribute('aria-controls', 'mobile-drawer');
    watchClass(document.getElementById('mobile-drawer'), syncDrawer);
    ['.ss-bookmarks-panel', '#customizer-panel'].forEach(sel => {
      const panel = document.querySelector(sel);
      watchClass(panel, () => syncPanel(panel));
    });
    nameSearchControls();
    linkAll();

    // Dynamically rendered form blocks (skills, experience, etc.)
    let pending = null;
    new MutationObserver((muts) => {
      if (!muts.some(m => m.addedNodes.length)) return;
      clearTimeout(pending);
      pending = setTimeout(() => linkAll(), 120);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
