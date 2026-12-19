/* ============================================================
   ACCESSIBILITY LAYER — a11y.js
   Fixes three things across every form without changing markup:
   1. Links each visible label to its field.
   2. Makes clickable <div>/<span> controls (plan cards, perk chips,
      home cards, wizard steps) work with Tab, Enter and Space.
   3. Announces whether a plan card or perk chip is selected.
   Content added later (forms built by scripts) is picked up too.
   ============================================================ */
(function () {
  const FIELD = 'input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]), select, textarea';
  const CLICKABLE = '[onclick]:not(button):not(a):not(input):not(select):not(textarea):not(label)';
  const TOGGLES = '.plan-card, .perk-chip';
  let nextId = 0;

  function linkLabels(root) {
    root.querySelectorAll('label:not([for])').forEach(label => {
      if (label.querySelector('input, select, textarea')) return; // already wraps its field
      const group = label.closest('.form-group') || label.parentElement;
      if (!group || group.querySelectorAll('label').length !== 1) return;
      const field = group.querySelector(FIELD);
      if (!field || field.getAttribute('aria-label') || (field.labels && field.labels.length)) return;
      if (!field.id) field.id = 'ghj-field-' + (++nextId);
      label.htmlFor = field.id;
    });
  }

  function syncPressed(el) {
    const value = String(el.classList.contains('selected'));
    if (el.getAttribute('aria-pressed') !== value) el.setAttribute('aria-pressed', value);
  }

  function enableKeyboard(root) {
    root.querySelectorAll(CLICKABLE).forEach(el => {
      // Full-screen backdrops and dialogs are closed with Escape, not focused.
      if (el.hasAttribute('role') || el.tabIndex >= 0 || /overlay/.test(el.id + ' ' + el.className)) return;
      // Clicks inside a dialog card only stop propagation; nothing to activate.
      if (/^\s*event\.stopPropagation\(\);?\s*$/.test(el.getAttribute('onclick'))) return;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.dataset.ghjKey = '1';
      if (el.matches(TOGGLES)) syncPressed(el);
    });
  }

  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target;
    if (!el.dataset || el.dataset.ghjKey !== '1') return; // only when the control itself has focus
    e.preventDefault();
    el.click();
  });

  function refresh() { linkLabels(document); enableKeyboard(document); }

  function start() {
    refresh();
    let queued = false;
    new MutationObserver(list => {
      let added = false;
      list.forEach(m => {
        if (m.type === 'attributes') { if (m.target.matches(TOGGLES)) syncPressed(m.target); }
        else if (m.addedNodes.length) added = true;
      });
      if (!added || queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; refresh(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
