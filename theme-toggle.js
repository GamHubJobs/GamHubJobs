/* ============================================================
   GAMHUB JOBS — THEME TOGGLE
   theme-toggle.js
   Pure vanilla JS. No frameworks, no APIs.

   NOTE: the actual *first paint* theme is applied by a tiny
   inline <script> in <head> (see index.html patch) so there is
   no flash of the wrong theme before this file loads. This file
   only wires up the toggle button / drawer row and keeps the
   UI in sync afterwards.
   ============================================================ */

(function () {
  const THEME_KEY = 'ghj_theme';

  function getStoredTheme() {
    try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  }
  function storeTheme(theme) {
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
  }

  function updateToggleUI(theme) {
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      btn.setAttribute('title', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
      btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    }
    const drawerLabel = document.getElementById('drawer-theme-label');
    if (drawerLabel) {
      drawerLabel.textContent = theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    }
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) {
      storeTheme(theme);
      if (typeof setGA4UserProperties === 'function') {
        setGA4UserProperties({ preferred_theme: theme });
      }
    }
    updateToggleUI(theme);
  }

  /* Exposed globally so onclick="toggleTheme()" in the HTML works */
  window.toggleTheme = function () {
    const next = currentTheme() === 'light' ? 'dark' : 'light';
    applyTheme(next, true);
  };

  document.addEventListener('DOMContentLoaded', function () {
    // <html data-theme> was already set pre-paint by the inline head script.
    // Just sync the button/drawer label to whatever that ended up being.
    updateToggleUI(currentTheme());

    // If the user never explicitly chose a theme, keep following the
    // OS-level light/dark preference live (e.g. system switches at sunset).
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const handler = function (e) {
        if (!getStoredTheme()) applyTheme(e.matches ? 'light' : 'dark', false);
      };
      if (mq.addEventListener) mq.addEventListener('change', handler);
      else if (mq.addListener) mq.addListener(handler); // older Safari
    }
  });
})();
