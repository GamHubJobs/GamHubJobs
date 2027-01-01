/* ============================================================
   GAMHUB JOBS — AUTH SYSTEM  (js/auth.js)

   Architecture
   ────────────
   This file owns ALL authentication logic and replaces the
   magic-link-only auth that was inline in script.js.

   It is loaded AFTER script.js so it can:
     • Override showAuthModal() / closeAuthModal() / authSignOut()
     • Call toast(), showView(), updateAuthUI() from script.js
     • Access the already-created `supabaseClient` from script.js

   The auth modal is a multi-panel SPA inside a single overlay:
     Panel  login     — email + password + remember me + forgot link
     Panel  signup    — email + password + confirm password
     Panel  forgot    — email → send reset email
     Panel  reset     — new password + confirm (opened via URL hash #reset)
     Panel  sent      — "check your email" success screen
     Panel  verified  — "email verified" success screen

   Password reset flow:
     1. User clicks Forgot Password
     2. Supabase sends email with link: …?type=recovery&...
     3. On page load, detectPasswordReset() finds the hash tokens
        and opens the "reset" panel automatically.
   ============================================================ */

/* ── Rate limiter for auth attempts ────────────────────────── */
const AUTH_RATE_LIMIT = {
  _counts: {},
  _times:  {},
  check(key, max = 5, windowMs = 60_000) {
    const now  = Date.now();
    const last = this._times[key] || 0;
    if (now - last > windowMs) {
      this._counts[key] = 0;
      this._times[key]  = now;
    }
    this._counts[key] = (this._counts[key] || 0) + 1;
    return this._counts[key] <= max;
  },
  remainingSecs(key, windowMs = 60_000) {
    const elapsed = Date.now() - (this._times[key] || 0);
    return Math.max(0, Math.ceil((windowMs - elapsed) / 1000));
  },
};

/* ── Password strength scorer ───────────────────────────────── */
function ghjPwStrength(pw) {
  let score = 0;
  if (!pw) return { score: 0, label: '', color: '' };
  if (pw.length >= 8)  score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const levels = [
    { label: '',          color: '' },
    { label: 'Weak',      color: 'var(--error)' },
    { label: 'Fair',      color: 'var(--warning)' },
    { label: 'Good',      color: '#C89B3C' },
    { label: 'Strong',    color: 'var(--success)' },
    { label: 'Very Strong', color: 'var(--success)' },
  ];
  return { score, ...levels[Math.min(score, 5)] };
}

/* ── Email validator ────────────────────────────────────────── */
function ghjValidEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
}

/* ── Phone number normaliser + validator ────────────────────────
   Accepts what people actually type — "312 3456", "+220 312-3456",
   "00220 3123456", "(0)7700 900123" — and returns either
   { ok: true, e164: '+2203123456' } or { ok: false, error: '…' }.
   The selected calling code (default +220, The Gambia) is used only
   when the number itself has no "+" / "00" international prefix.
   Only the clean E.164 form (+ and digits) is ever sent to Supabase,
   and the database re-checks the same format (see the SQL in the
   setup guide), so a malformed number can never be saved. */
const GHJ_PHONE_E164_RE = /^\+[1-9]\d{6,14}$/;   // 7–15 digits, per ITU E.164

function ghjNormalizePhone(raw, callingCode) {
  const input = String(raw || '').trim();
  if (!input) return { ok: false, error: 'Please enter your phone number.' };

  if (/[^\d\s\-().+]/.test(input) || /.\+/.test(input)) {
    return { ok: false, error: 'Use digits only, with an optional leading +.' };
  }

  let s = input.replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);

  if (!s.startsWith('+')) {
    if (!callingCode || callingCode === 'other') {
      return { ok: false, error: 'Please include your country code, e.g. +44 7700 900123.' };
    }
    // Someone on +220 typing "2203123456" / "220877123456" already included the code.
    if (callingCode === '220' && /^220(\d{7}|8[367]\d{7})$/.test(s)) {
      s = '+' + s;
    } else {
      s = '+' + callingCode + s.replace(/^0+/, '');   // drop national trunk "0"
    }
  }

  if (s.startsWith('+220')) {
    // The Gambia (PURA numbering change, from Sept 2026):
    //   • 9-digit mobile = network prefix 87 (Africell), 83 (QCell) or
    //     86 (Comium) + the existing 7-digit number, e.g. +220 87 712 3456
    //   • 7-digit numbers stay valid (Gamcel, Gamtel, and older numbers
    //     still in the transition period), e.g. +220 312 3456
    if (!/^\+220([2-9]\d{6}|8[367][2-9]\d{6})$/.test(s)) {
      return { ok: false, error: 'Gambian numbers have 7 digits, or 9 with the new 87/83/86 prefix — e.g. +220 312 3456 or +220 87 712 3456.' };
    }
  } else if (s.startsWith('+1')) {
    if (!/^\+1[2-9]\d{9}$/.test(s)) {
      return { ok: false, error: 'US/Canada numbers have 10 digits after +1.' };
    }
  } else if (!GHJ_PHONE_E164_RE.test(s)) {
    return { ok: false, error: 'Please enter a valid phone number, e.g. +220 312 3456.' };
  }
  return { ok: true, e164: s };
}

/* Reads + validates the sign-up phone field, showing the inline error.
   Returns the E.164 number, or null when invalid. */
function ghjValidateSignupPhone() {
  const raw = $id('ghj-su-phone')?.value || '';
  const cc  = $id('ghj-su-phone-cc')?.value || '220';
  const res = ghjNormalizePhone(raw, cc);
  ghjFieldErr('ghj-su-phone-err', res.ok ? '' : res.error);
  ghjInputState('ghj-su-phone', res.ok ? 'valid' : 'invalid');
  return res.ok ? res.e164 : null;
}

/* Inline feedback: validate on blur, re-validate while typing only once
   an error is showing (so we don't nag mid-typing). */
function ghjPhoneBlur() {
  if (($id('ghj-su-phone')?.value || '').trim()) ghjValidateSignupPhone();
}
function ghjPhoneInput() {
  const inp = $id('ghj-su-phone');
  if (!inp) return;
  // Typing "+44…" keeps the selector in sync when that code is listed.
  const m = inp.value.trim().replace(/^00/, '+').match(/^\+(\d{1,3})/);
  const sel = $id('ghj-su-phone-cc');
  if (m && sel) {
    for (let len = Math.min(3, m[1].length); len >= 1; len--) {
      const code = m[1].slice(0, len);
      if (sel.querySelector(`option[value="${code}"]`)) { sel.value = code; break; }
    }
  }
  if (inp.classList.contains('invalid') || inp.classList.contains('valid')) ghjValidateSignupPhone();
}
function ghjPhoneCountryChanged() {
  const inp = $id('ghj-su-phone');
  const cc  = $id('ghj-su-phone-cc')?.value || '220';
  if (inp) inp.placeholder = cc === '220' ? 'XXX XXXX'
                           : cc === 'other' ? '+ code and number'
                           : 'Phone number';
  if (inp && inp.value.trim()) ghjValidateSignupPhone();
}
function ghjResetPhoneField() {
  const sel = $id('ghj-su-phone-cc');
  if (sel) sel.value = '220';
  const inp = $id('ghj-su-phone');
  if (inp) inp.placeholder = 'XXX XXXX';
}

/* ── Helpers ────────────────────────────────────────────────── */
function $id(id) { return document.getElementById(id); }

/* Show/hide an inline banner inside the auth card */
function ghjSetBanner(id, type, msg) {
  const el = $id(id);
  if (!el) return;
  el.className = 'ghj-auth-banner ' + (msg ? type + ' show' : '');
  const icon = '';
  el.innerHTML = msg
    ? `<span class="ghj-banner-icon">${icon}</span><span>${msg}</span>`
    : '';
}

/* Show/hide field-level error */
function ghjFieldErr(id, msg) {
  const el = $id(id);
  if (!el) return;
  el.textContent = msg || '';
  el.className = 'ghj-field-err' + (msg ? ' show' : '');
}

/* Mark an input as valid / invalid / neutral */
function ghjInputState(id, state) {           /* state: 'valid'|'invalid'|'' */
  const el = $id(id);
  if (!el) return;
  el.classList.remove('valid', 'invalid');
  if (state) el.classList.add(state);
}

/* Start/stop spinner and disable/enable a submit button */
function ghjSetLoading(btnId, spinId, loading) {
  const btn  = $id(btnId);
  const spin = $id(spinId);
  if (btn)  btn.disabled = loading;
  if (spin) spin.className = 'ghj-spin' + (loading ? ' show' : '');
}

/* Every submit button + spinner pair in the auth modal — used to
   guarantee no button is ever left stuck mid-"loading" once the
   modal is reopened or the user signs out. */
const GHJ_LOADING_PAIRS = [
  ['ghj-li-btn',    'ghj-li-spin'],
  ['ghj-su-btn',    'ghj-su-spin'],
  ['ghj-fp-btn',    'ghj-fp-spin'],
  ['ghj-rp-btn',    'ghj-rp-spin'],
  ['ghj-magic-btn', null],
  ['ghj-google-btn', null],
];
function ghjResetAllLoading() {
  GHJ_LOADING_PAIRS.forEach(([btnId, spinId]) => ghjSetLoading(btnId, spinId, false));
}

/* Every credential field in the auth modal — cleared whenever the
   modal is opened, closed, or the user signs out, so a previous
   session's email/password never lingers in the DOM. "Remember me"
   only controls session persistence (see ghjSignIn), not whether
   credentials stay typed into the form. */
const GHJ_AUTH_FIELD_IDS = [
  'ghj-li-email', 'ghj-li-pw',
  'ghj-su-email', 'ghj-su-phone', 'ghj-su-pw', 'ghj-su-pw-conf',
  'ghj-fp-email',
  'ghj-rp-pw', 'ghj-rp-pw-conf',
];
function ghjClearFormValues() {
  GHJ_AUTH_FIELD_IDS.forEach(id => {
    const el = $id(id);
    if (el) el.value = '';
  });
  ghjResetPhoneField();
}

/* ── Panel navigation ───────────────────────────────────────── */
const AUTH_PANELS = ['login', 'signup', 'forgot', 'reset', 'sent'];

function ghjShowPanel(name) {
  AUTH_PANELS.forEach(p => {
    const el = $id('ghj-panel-' + p);
    if (el) el.style.display = p === name ? '' : 'none';
  });
  /* Auto-focus first visible input */
  const panel = $id('ghj-panel-' + name);
  if (panel) {
    const first = panel.querySelector('input');
    /* Only if the user hasn't already moved into a field: moving focus while
       someone types can put their password into the visible email box. */
    if (first) setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body && panel.contains(active)) return;
      first.focus();
    }, 80);
  }
}

/* ── Tab switching (Login ↔ Sign Up) ────────────────────────── */
function ghjSetTab(tab) {   /* tab: 'login' | 'signup' */
  ['login', 'signup'].forEach(t => {
    const btn = $id('ghj-tab-' + t);
    if (btn) btn.className = 'ghj-auth-tab' + (t === tab ? ' active' : '');
  });
  ghjShowPanel(tab);
  ghjClearAll();
}

/* ── Clear all banners + field states ───────────────────────── */
function ghjClearAll() {
  ghjClearMessages();
  ghjClearFormValues();
  ghjResetStrengthMeters();
}

/* Clears messages but keeps what the user typed. Used on submit, so a wrong
   password or network error never makes someone re-enter the whole form. */
function ghjClearMessages() {
  document.querySelectorAll('.ghj-auth-banner').forEach(el => {
    el.className = 'ghj-auth-banner'; el.innerHTML = '';
  });
  document.querySelectorAll('.ghj-field-err').forEach(el => {
    el.className = 'ghj-field-err'; el.textContent = '';
  });
  document.querySelectorAll('.ghj-auth-input').forEach(el => {
    el.classList.remove('valid', 'invalid');
  });
  ghjResetAllLoading();
}

/* ============================================================
   OPEN / CLOSE MODAL
   (overrides the script.js showAuthModal / closeAuthModal)
   ============================================================ */
function showAuthModal(afterLoginAction) {
  /* Store callback to run after successful sign-in */
  if (typeof afterLoginAction === 'function') {
    window._ghjPendingAction = afterLoginAction;
  }

  const overlay = $id('ghj-auth-overlay');
  if (!overlay) return;

  ghjClearAll();
  ghjSetTab('login');
  if (!overlay.classList.contains('open')) _ghjAuthOpener = document.activeElement;
  overlay.classList.add('open');
  document.body.classList.add('modal-open');
  /* The window itself, not the first field: a phone's keyboard stays closed until it is wanted. */
  overlay.tabIndex = -1;
  overlay.focus({ preventScroll: true });
}
let _ghjAuthOpener = null;

function closeAuthModal() {
  const overlay = $id('ghj-auth-overlay');
  /* Blur whatever input was focused (e.g. the field the user just typed
     a password into) before hiding the modal. On iOS Safari, an input
     with a sub-16px font triggers an auto-zoom on focus that only
     reverts on a proper blur — closing the modal while the input still
     has focus is what leaves the page looking "zoomed in" afterward. */
  if (document.activeElement && overlay && overlay.contains(document.activeElement)) {
    document.activeElement.blur();
  }
  const wasOpen = overlay && overlay.classList.contains('open');
  if (overlay) overlay.classList.remove('open');
  document.body.classList.remove('modal-open');
  ghjClearAll();
  /* Keyboard users carry on where they were. */
  if (wasOpen && _ghjAuthOpener && _ghjAuthOpener.isConnected && _ghjAuthOpener !== document.body) _ghjAuthOpener.focus({ preventScroll: true });
  _ghjAuthOpener = null;
}

/* Close on backdrop click */
function ghjOverlayClick(e) {
  if (e.target === $id('ghj-auth-overlay')) closeAuthModal();
}

/* ── ESC key closes modal ───────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAuthModal();
  if (e.key !== 'Tab') return;
  /* While it is open, Tab stays inside the sign-in window. */
  const overlay = $id('ghj-auth-overlay');
  if (!overlay || !overlay.classList.contains('open')) return;
  const stops = [...overlay.querySelectorAll('button, input, a[href]')].filter((x) => !x.disabled && x.offsetParent);
  if (!stops.length) return;
  const first = stops[0], last = stops[stops.length - 1], at = document.activeElement;
  if (!overlay.contains(at) || at === overlay) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
});

/* ============================================================
   PASSWORD VISIBILITY TOGGLE
   ============================================================ */
function ghjToggleEye(inputId, btnId) {
  const inp = $id(inputId);
  const btn = $id(btnId);
  if (!inp || !btn) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.textContent = show ? 'Hide' : 'Show';
  btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
}

/* ============================================================
   PASSWORD STRENGTH FEEDBACK
   ============================================================ */
function ghjUpdateStrength(inputId, barId, labelId) {
  const inp  = $id(inputId);
  if (!inp) return;
  const bar   = $id(barId);
  const label = $id(labelId);
  const { score, color, label: lbl } = ghjPwStrength(inp.value);
  const pct = inp.value ? Math.max(5, (score / 5) * 100) : 0;
  if (bar)   { bar.style.width = pct + '%'; bar.style.background = color || 'transparent'; }
  if (label) { label.textContent = lbl; label.style.color = color; }
}

/* Every password-strength bar/label pair rendered inside the auth
   modal — reset alongside the fields whenever the modal is cleared
   (opened, closed, or tab-switched) so a previous password's
   strength never lingers on a now-empty field. */
const GHJ_STRENGTH_METER_IDS = [
  ['ghj-su-strength-bar', 'ghj-su-strength-label'],
  ['ghj-rp-strength-bar', 'ghj-rp-strength-label'],
];
function ghjResetStrengthMeters() {
  GHJ_STRENGTH_METER_IDS.forEach(([barId, labelId]) => {
    const bar   = $id(barId);
    const label = $id(labelId);
    if (bar)   { bar.style.width = '0%'; bar.style.background = 'transparent'; }
    if (label) { label.textContent = ''; label.style.color = ''; }
  });
}

/* ============================================================
   SIGN UP
   ============================================================ */
async function ghjSignUp() {
  /* Rate limit */
  if (!AUTH_RATE_LIMIT.check('signup')) {
    const s = AUTH_RATE_LIMIT.remainingSecs('signup');
    return ghjSetBanner('ghj-signup-banner', 'error', `Too many attempts. Wait ${s}s before trying again.`);
  }

  const email    = ($id('ghj-su-email')?.value    || '').trim();
  const pw       = ($id('ghj-su-pw')?.value       || '');
  const pwConf   = ($id('ghj-su-pw-conf')?.value  || '');
  const phoneRaw = ($id('ghj-su-phone')?.value    || '');
  const phoneCc  = ($id('ghj-su-phone-cc')?.value || '220');
  const phoneRes = ghjNormalizePhone(phoneRaw, phoneCc);
  let   valid    = true;

  /* Validation */
  ghjClearMessages();

  if (!ghjValidEmail(email)) {
    ghjFieldErr('ghj-su-email-err', 'Please enter a valid email address.');
    ghjInputState('ghj-su-email', 'invalid'); valid = false;
  }
  if (!phoneRes.ok) {
    ghjFieldErr('ghj-su-phone-err', phoneRes.error);
    ghjInputState('ghj-su-phone', 'invalid'); valid = false;
  }
  if (pw.length < 8) {
    ghjFieldErr('ghj-su-pw-err', 'Password must be at least 8 characters.');
    ghjInputState('ghj-su-pw', 'invalid'); valid = false;
  }
  if (pw !== pwConf) {
    ghjFieldErr('ghj-su-pwc-err', 'Passwords do not match.');
    ghjInputState('ghj-su-pw-conf', 'invalid'); valid = false;
  }
  if (!valid) return;

  ghjSetLoading('ghj-su-btn', 'ghj-su-spin', true);

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password: pw,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
        /* Stored on the user as user_metadata.phone (E.164, e.g. +2203123456).
           A database trigger copies it into public.profiles.phone and
           rejects anything malformed — see the setup SQL. */
        data: { phone: phoneRes.e164, account_type: ghjChosenType() },
        captchaToken: await ghjHumanToken('ghj-su-btn'),
      },
    });

    if (error) throw error;

    /* Supabase returns identities:[] when the email is already registered
       but email confirmation is enabled — treat as success to avoid
       leaking whether an account exists (security best practice). */

    /* The profile row is created by the on_auth_user_created database trigger. */

    _gtag('sign_up_submitted', { account_type: ghjChosenType() });

    /* Show success screen */
    ghjShowPanel('sent');
    $id('ghj-sent-email-display') && ($id('ghj-sent-email-display').textContent = email);
    $id('ghj-sent-msg') && ($id('ghj-sent-msg').textContent =
      'We sent a confirmation link to:');

  } catch (err) {
    console.error('[Auth] Sign-up failed:', err);
    ghjAuthFailed('sign_up', err);
    ghjSetBanner('ghj-signup-banner', 'error', ghjFriendlyError(err));
  } finally {
    ghjSetLoading('ghj-su-btn', 'ghj-su-spin', false);
  }
}

/* ============================================================
   LOG IN
   ============================================================ */
async function ghjSignIn() {
  if (!AUTH_RATE_LIMIT.check('signin')) {
    const s = AUTH_RATE_LIMIT.remainingSecs('signin');
    return ghjSetBanner('ghj-login-banner', 'error', `Too many attempts. Wait ${s}s.`);
  }

  const email      = ($id('ghj-li-email')?.value  || '').trim();
  const pw         = ($id('ghj-li-pw')?.value      || '');
  const remember   = $id('ghj-li-remember')?.checked;
  let valid = true;

  ghjClearMessages();

  if (!ghjValidEmail(email)) {
    ghjFieldErr('ghj-li-email-err', 'Please enter a valid email address.');
    ghjInputState('ghj-li-email', 'invalid'); valid = false;
  }
  if (!pw) {
    ghjFieldErr('ghj-li-pw-err', 'Please enter your password.');
    ghjInputState('ghj-li-pw', 'invalid'); valid = false;
  }
  if (!valid) return;

  ghjSetLoading('ghj-li-btn', 'ghj-li-spin', true);

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password: pw, options: { captchaToken: await ghjHumanToken('ghj-li-btn') } });
    if (error) throw error;

    ghjSetSessionOnly(!remember);

    /* onAuthStateChange fires → calls updateAuthUI + pendingAction */

  } catch (err) {
    ghjAuthFailed('login', err);
    ghjSetBanner('ghj-login-banner', 'error', ghjFriendlyError(err));
  } finally {
    ghjSetLoading('ghj-li-btn', 'ghj-li-spin', false);
  }
}

/* ============================================================
   SIGN OUT
   (overrides authSignOut in script.js)
   ============================================================ */
/* True while a sign-out the USER asked for is in progress, so the
   SIGNED_OUT listener below can tell it apart from a session that
   expired on its own (which gets a "please sign in again" message). */
let _ghjUserSignOut = false;

async function authSignOut() {
  _ghjUserSignOut = true;
  /* Without a connection the server cannot be told. This device must still forget the sign-in: the next
     person to use it may be somebody else. */
  const { error } = await supabaseClient.auth.signOut().catch((e) => ({ error: e }));
  if (error) await supabaseClient.auth.signOut({ scope: 'local' }).catch(() => {});
  setTimeout(() => { _ghjUserSignOut = false; }, 4000);
  currentUser = null;
  ghjSetSessionOnly(false);
  ghjClearAll();
  updateAuthUI();
  /* If currently on account view, go back to landing */
  if (typeof currentView !== 'undefined' && currentView === 'account') {
    showView('landing');
  }
  toast(error ? 'You are signed out on this device.' : 'You are signed out.', 'default', 3000);
}

/* ============================================================
   FORGOT PASSWORD — send reset email
   ============================================================ */
async function ghjForgot() {
  if (!AUTH_RATE_LIMIT.check('forgot', 3, 120_000)) {
    const s = AUTH_RATE_LIMIT.remainingSecs('forgot', 120_000);
    return ghjSetBanner('ghj-forgot-banner', 'error', `Please wait ${s}s before requesting another email.`);
  }

  const email = ($id('ghj-fp-email')?.value || '').trim();
  ghjClearMessages();

  if (!ghjValidEmail(email)) {
    ghjFieldErr('ghj-fp-email-err', 'Please enter a valid email address.');
    ghjInputState('ghj-fp-email', 'invalid'); return;
  }

  ghjSetLoading('ghj-fp-btn', 'ghj-fp-spin', true);

  try {
    /* No '#' here: Supabase adds its own '#access_token=...' to this address. */
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo, captchaToken: await ghjHumanToken('ghj-fp-btn') });
    if (error) throw error;
    _gtag('password_reset_requested');

    /* Show sent screen */
    ghjShowPanel('sent');
    $id('ghj-sent-email-display') && ($id('ghj-sent-email-display').textContent = email);
    $id('ghj-sent-msg') && ($id('ghj-sent-msg').textContent =
      'We sent a password reset link to:');

  } catch (err) {
    ghjSetBanner('ghj-forgot-banner', 'error', ghjFriendlyError(err));
  } finally {
    ghjSetLoading('ghj-fp-btn', 'ghj-fp-spin', false);
  }
}

/* ============================================================
   PASSWORD RESET — set new password after clicking email link
   ============================================================ */
/* Supabase only accepts a new password for an account with two-step sign-in once
   this sign-in was confirmed with a code. `form` is 'rp' (reset window) or
   'acct' (Account page): the code field of that form is shown when needed. */
async function ghjFactorsToConfirm() {
  const { data: aal } = await supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === 'aal2') return [];
  const { data, error } = await supabaseClient.auth.mfa.listFactors();
  if (error) throw error;
  return data?.totp || [];   /* verified ones only */
}
async function ghjAskForCode(form) {
  const factors = await ghjFactorsToConfirm();
  $id('ghj-' + form + '-code-field').hidden = !factors.length;
  return factors;
}
/* Returns '' when the password may be saved, or what to tell the person. */
async function ghjConfirmCode(form) {
  const wasHidden = $id('ghj-' + form + '-code-field').hidden;
  const factors = await ghjAskForCode(form);
  if (!factors.length) return '';
  const input = $id('ghj-' + form + '-code');
  const code = input.value.replace(/\s/g, '');
  if (wasHidden || !/^\d{6}$/.test(code)) {
    input.focus();
    return 'Your account has two-step sign-in. Type the 6-digit code from your authenticator app, then press the button again.';
  }
  for (const f of factors) {   /* a spare authenticator counts too */
    const { error } = await supabaseClient.auth.mfa.challengeAndVerify({ factorId: f.id, code });
    if (!error) { input.value = ''; $id('ghj-' + form + '-code-field').hidden = true; return ''; }
    if (error.code !== 'mfa_verification_failed') throw error;
  }
  input.value = ''; input.focus();
  return 'That code did not work. Type the newest code from your authenticator app.';
}

async function ghjResetPassword() {
  const pw    = ($id('ghj-rp-pw')?.value    || '');
  const pwc   = ($id('ghj-rp-pw-conf')?.value || '');
  ghjClearMessages();

  if (pw.length < 8) {
    ghjFieldErr('ghj-rp-pw-err', 'Password must be at least 8 characters.');
    ghjInputState('ghj-rp-pw', 'invalid'); return;
  }
  if (pw !== pwc) {
    ghjFieldErr('ghj-rp-pwc-err', 'Passwords do not match.');
    ghjInputState('ghj-rp-pw-conf', 'invalid'); return;
  }

  ghjSetLoading('ghj-rp-btn', 'ghj-rp-spin', true);

  try {
    const problem = await ghjConfirmCode('rp');
    if (problem) return ghjSetBanner('ghj-reset-banner', 'error', problem);
    const { error } = await supabaseClient.auth.updateUser({ password: pw });
    if (error) throw error;
    _gtag('password_reset_completed');

    ghjSetBanner('ghj-reset-banner', 'success', 'Password updated. You are now signed in.');
    setTimeout(() => closeAuthModal(), 2000);
    toast('Password updated.', 'success', 4000);

  } catch (err) {
    ghjAuthFailed('password_reset', err);
    ghjSetBanner('ghj-reset-banner', 'error', ghjFriendlyError(err));
  } finally {
    ghjSetLoading('ghj-rp-btn', 'ghj-rp-spin', false);
  }
}

/* ============================================================
   GOOGLE OAUTH (Supabase-hosted)
   Redirects the browser to Google, then back to Supabase, then
   back here — onAuthStateChange('SIGNED_IN') handles the rest
   exactly like email/password or magic-link sign-in.
   ============================================================ */
async function ghjSignInWithGoogle() {
  const btn = $id('ghj-google-btn');
  if (btn) btn.disabled = true;
  ghjSetSessionOnly(false);
  /* Google sends the person back without the choice made here, so it waits in this tab. */
  try { if ($id('ghj-panel-signup')?.style.display !== 'none') sessionStorage.setItem('ghj_signup_type', ghjChosenType()); else sessionStorage.removeItem('ghj_signup_type'); } catch (e) {}

  try {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    });
    if (error) throw error;
    /* The browser leaves for Google here. Coming back with the Back button frees the button again. */
    await GHJFeedback.leaving();
    if (btn) btn.disabled = false;
  } catch (err) {
    if (btn) btn.disabled = false;
    ghjSetBanner('ghj-login-banner', 'error', ghjFriendlyError(err));
  }
}

/* ============================================================
   MAGIC LINK (kept as optional secondary flow)
   ============================================================ */
/* ============================================================
   PROTECTION AGAINST PROGRAMS (Cloudflare Turnstile, free)
   Off while this is empty. To switch it on: put the public "site key" here and publish, and only then switch on
   CAPTCHA protection in Supabase (Authentication > Attack Protection). See database/supabase/PLATFORM.md.
   Supabase itself checks the answer, so leaving it out does not get a program in.
   ============================================================ */
var GHJ_TURNSTILE_KEY = '';
let _ghjTurnstile = null;
function ghjLoadTurnstile() {
  return _ghjTurnstile || (_ghjTurnstile = new Promise((ok, fail) => {
    const s = document.createElement('script');
    const gone = () => { clearTimeout(late); _ghjTurnstile = null; s.remove(); fail(new Error('human check not loaded')); };
    const late = setTimeout(gone, 20000);
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.onload = () => { clearTimeout(late); ok(); };
    s.onerror = gone;
    document.head.appendChild(s);
  }));
}
/** One answer for one request, or undefined while the check is off. Most people see nothing; a few get a box to tick above the button. */
async function ghjHumanToken(btnId) {
  if (!GHJ_TURNSTILE_KEY) return undefined;
  await ghjLoadTurnstile();
  const box = document.createElement('div');
  box.className = 'ghj-human';
  $id(btnId).before(box);
  let id;
  try {
    return await new Promise((ok, fail) => {
      const no = () => fail(new Error('human check failed'));
      id = turnstile.render(box, { sitekey: GHJ_TURNSTILE_KEY, appearance: 'interaction-only', theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
        callback: ok, 'error-callback': no, 'timeout-callback': no, 'unsupported-callback': no });
    });
  } finally { if (id !== undefined) turnstile.remove(id); box.remove(); }
}

async function ghjSendMagicLink() {
  if (!AUTH_RATE_LIMIT.check('magic', 3, 60_000)) {
    const s = AUTH_RATE_LIMIT.remainingSecs('magic', 60_000);
    return ghjSetBanner('ghj-login-banner', 'error', `Please wait ${s}s before sending another link.`);
  }

  const email = ($id('ghj-li-email')?.value || '').trim();
  ghjClearMessages();

  if (!ghjValidEmail(email)) {
    ghjFieldErr('ghj-li-email-err', 'Please enter a valid email address.');
    ghjInputState('ghj-li-email', 'invalid'); return;
  }

  ghjSetLoading('ghj-magic-btn', null, true);

  try {
    const { error } = await supabaseClient.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
        shouldCreateUser: true,
        captchaToken: await ghjHumanToken('ghj-magic-btn'),
      },
    });
    if (error) throw error;
    ghjSetSessionOnly(false);
    _gtag('magic_link_requested');

    ghjShowPanel('sent');
    $id('ghj-sent-email-display') && ($id('ghj-sent-email-display').textContent = email);
    $id('ghj-sent-msg') && ($id('ghj-sent-msg').textContent = 'We sent a magic link to:');

  } catch (err) {
    ghjSetBanner('ghj-login-banner', 'error', ghjFriendlyError(err));
  } finally {
    ghjSetLoading('ghj-magic-btn', null, false);
  }
}

/* ============================================================
   ACCOUNT / PROFILE VIEW
   ============================================================ */
/* /account opened as an address (the emails link to it). The sign-in may still be loading, so wait for it first. */
async function ghjOpenAccountPage() {
  if (!currentUser) {
    try { const { data } = await supabaseClient.auth.getSession(); if (data && data.session) currentUser = data.session.user; } catch (e) { /* asks to sign in below */ }
  }
  if (!currentUser) showView('landing');
  ghjShowAccount();
}

async function ghjShowAccount() {
  if (!currentUser) { showAuthModal(() => ghjShowAccount()); return; }

  /* Add 'account' to the views list if not already present */
  if (typeof VIEWS !== 'undefined' && !VIEWS.includes('account')) {
    VIEWS.push('account');
  }
  showView('account');

  /* What this device knows is shown at once; the newest answer follows when it can be reached. */
  ghjFillAccount(currentUser);
  try {
    const { data } = await supabaseClient.auth.getUser();
    if (data && data.user) ghjFillAccount(data.user);
  } catch (e) { /* what is shown stays */ }
}
function ghjFillAccount(user) {

  /* Avatar letter */
  const letter = (user.email || 'U')[0].toUpperCase();
  const av = $id('ghj-acct-avatar');
  if (av) av.textContent = letter;

  /* Email */
  const em = $id('ghj-acct-email');
  if (em) em.textContent = user.email || '—';

  /* Verified badge */
  const vb = $id('ghj-acct-verified');
  if (vb) {
    const ok = !!user.email_confirmed_at;
    vb.className = 'ghj-verified-badge ' + (ok ? 'ok' : 'no');
    vb.textContent = ok ? 'Verified' : 'Not verified';
  }

  /* Meta info */
  const createdAt = user.created_at
    ? new Date(user.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—';
  const lastSign = user.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

  const idEl   = $id('ghj-acct-id');
  const crEl   = $id('ghj-acct-created');
  const lsEl   = $id('ghj-acct-lastsign');
  if (idEl) idEl.textContent     = user.id;
  if (crEl) crEl.textContent     = createdAt;
  if (lsEl) lsEl.textContent     = lastSign;
}

/* Change password from account view */
async function ghjChangePassword() {
  const pw  = ($id('ghj-acct-pw')?.value  || '');
  const pwc = ($id('ghj-acct-pwc')?.value || '');

  ghjSetBanner('ghj-acct-pw-banner', '', '');

  if (pw.length < 8) {
    return ghjSetBanner('ghj-acct-pw-banner', 'error', 'Password must be at least 8 characters.');
  }
  if (pw !== pwc) {
    return ghjSetBanner('ghj-acct-pw-banner', 'error', 'Passwords do not match.');
  }

  const btn = $id('ghj-acct-pw-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Updating…'; }

  try {
    const problem = await ghjConfirmCode('acct');
    if (problem) return ghjSetBanner('ghj-acct-pw-banner', 'error', problem);
    const { error } = await supabaseClient.auth.updateUser({ password: pw });
    if (error) throw error;
    ghjSetBanner('ghj-acct-pw-banner', 'success', 'Password updated.');
    if ($id('ghj-acct-pw'))  $id('ghj-acct-pw').value  = '';
    if ($id('ghj-acct-pwc')) $id('ghj-acct-pwc').value = '';
  } catch (err) {
    ghjSetBanner('ghj-acct-pw-banner', 'error', ghjFriendlyError(err));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Update password'; }
  }
}

/* Account deletion request.
   A browser must never hold the key that can delete accounts, and there is no
   server for it yet, so this prepares an email for the GamHub Jobs team. It
   must not claim the account was deleted, and it leaves the user signed in. */
function ghjDeleteAccount() {
  if (!currentUser) return;
  const email = currentUser.email || '';
  const body =
    'Please delete my GamHub Jobs account and the personal data linked to it.\n\n' +
    'Account email: ' + email + '\n' +
    'User ID: ' + currentUser.id + '\n\n' +
    'I understand that this cannot be undone.';
  const url = 'mailto:' + GHJ_SUBMISSION_EMAIL +
    '?subject=' + encodeURIComponent('Account deletion request') +
    '&body=' + encodeURIComponent(body);

  const status = $id('ghj-acct-delete-status');
  if (status) status.hidden = false;
  const link = $id('ghj-acct-delete-link');
  if (link) link.href = url;
  ghjOpenMailtoLink(url);
}

/* ============================================================
   DETECT PASSWORD RESET (URL hash from Supabase email)
   Call on page load. Supabase appends tokens to the URL hash
   when the user clicks the reset link in their email.
   ============================================================ */
/* Read now: the Supabase library and the page router both clear the address.
   Only the part after the last '#': older reset emails lead to '#reset#access_token=...'. */
const GHJ_LINK = new URLSearchParams(window.location.hash.split('#').pop());

async function detectPasswordReset(oldSessionShouldEnd) {
  const token = GHJ_LINK.get('access_token');
  if (!token) return ghjShowLinkError(GHJ_LINK);
  const type = GHJ_LINK.get('type');

  /* Say nothing until the sign-in from the link is really there: without it a
     new password cannot be saved ("Auth session missing"). */
  let session = null;
  try {
    await supabaseClient.auth.initialize?.();
    session = (await supabaseClient.auth.getSession()).data.session;
    if (session?.access_token !== token) {
      session = (await supabaseClient.auth.setSession({
        access_token: token, refresh_token: GHJ_LINK.get('refresh_token') || '' })).data.session;
    }
  } catch (e) { session = null; }
  window.history.replaceState({}, '', window.location.pathname + window.location.search);

  if (!session) {
    if (oldSessionShouldEnd) await ghjEndOldSession();
    return ghjShowLinkError(new URLSearchParams('error_code=otp_expired'));
  }
  if (oldSessionShouldEnd) ghjSetSessionOnly(true);   /* still ends when the browser closes */
  if (type === 'recovery') {
    showAuthModal();
    ghjShowPanel('reset');
    ghjAskForCode('rp').catch(() => {});   /* asked again when saving */
  }
  if (type === 'signup' || type === 'email_change') {
    if (type === 'signup') _gtag('email_verified');
    toast('Email verified! You are now signed in.', 'success', 5000);
  }
}

/* Supabase sends people back with #error=...&error_code=... when an email link
   no longer works (or Google sign-in was cancelled). Say so: without this the
   page looks as if nothing happened. The text from the address is never shown,
   because anyone can write a link. */
async function ghjShowLinkError(params) {
  if (!params.get('error_code') && !params.get('error_description')) return;
  const expired = params.get('error_code') === 'otp_expired';
  window.history.replaceState({}, '', window.location.pathname + window.location.search);

  let session = null;
  try { session = (await supabaseClient.auth.getSession()).data.session; } catch (e) {}
  if (session) {
    toast(expired ? 'That email link no longer works, but you are already signed in.'
      : 'That did not work. You are still signed in.', 'warning', 9000);
    return;
  }
  showAuthModal();
  ghjSetBanner('ghj-login-banner', 'error', expired
    ? 'This email link no longer works: it was already used, a newer email replaced it, or it is too old. ' +
      'To reset your password, choose "Forgot password?" and use only the newest email. ' +
      'If you were confirming your address, try logging in first.'
    : 'Signing in was not completed. Please try again.');
}

/* ============================================================
   "REMEMBER ME" OFF
   Supabase keeps the session in localStorage, which survives closing the
   browser. When Remember me is unticked we also set a cookie with no expiry,
   which the browser drops when it closes. On the next visit a missing cookie
   means the browser was closed, so the session is ended. Refreshing the page
   or opening another tab keeps the user signed in.
   ============================================================ */
const GHJ_SESSION_ONLY_KEY = 'ghj_session_only';
const GHJ_SESSION_COOKIE   = 'ghj_session_alive';

function ghjSetSessionOnly(on) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  try {
    if (on) localStorage.setItem(GHJ_SESSION_ONLY_KEY, '1');
    else    localStorage.removeItem(GHJ_SESSION_ONLY_KEY);
    document.cookie = GHJ_SESSION_COOKIE + '=' + (on ? '1' : '; Max-Age=0') + '; Path=/; SameSite=Lax' + secure;
  } catch (e) {}
}
function ghjSessionShouldEnd() {
  try {
    return localStorage.getItem(GHJ_SESSION_ONLY_KEY) === '1' &&
      !document.cookie.split('; ').includes(GHJ_SESSION_COOKIE + '=1');
  } catch (e) { return false; }
}

/* ============================================================
   FRIENDLY ERROR MESSAGES
   Translates Supabase raw error strings to human-readable ones.
   ============================================================ */
function ghjFriendlyError(err) {
  const status = (err && err.status) || 0;
  let msg = String((err && err.message) || err || '').toLowerCase();
  if (msg.includes('no answer in time'))
    return 'This is taking too long. Check your connection and try again.';
  if (status >= 500 && !msg.includes('database error saving'))
    return 'Signing in is not working at the moment. Please try again in a few minutes.';
  if (msg.includes('invalid login credentials') ||
      msg.includes('invalid credentials'))
    return 'Incorrect email or password. Please try again.';
  if (msg.includes('email not confirmed'))
    return 'Please verify your email before signing in. Check your inbox.';
  if (msg.includes('user already registered') ||
      msg.includes('already been registered'))
    return 'An account with this email already exists. Try logging in instead.';
  if (msg.includes('password should be at least'))
    return 'Your password is too short. Use at least 8 characters.';
  if (msg.includes('different from the old password'))
    return 'That is your present password. Choose a different one.';
  if (msg.includes('unable to validate email'))
    return 'That email address appears invalid. Please check and try again.';
  if (msg.includes('human check') || msg.includes('captcha'))
    return 'We could not check that you are a person. Reload the page and try again. If it goes on, switch off any ad blocker for this site.';
  if (msg.includes('rate limit') || msg.includes('too many'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (msg.includes('network') || msg.includes('fetch'))
    return 'GamHub Jobs could not be reached. Check your connection and try again.';
  if (msg.includes('session missing'))
    return 'You are no longer signed in from the email link. Close this window, choose "Log in", then "Forgot password?" to get a new email.';
  if (msg.includes('token') && msg.includes('expired'))
    return 'This link has expired. Please request a new one.';
  if (msg.includes('user not found'))
    return 'No account found with that email address.';
  if (msg.includes('for security purposes'))
    return 'For security reasons, please wait before trying again.';
  /* Supabase returns this generic message whenever ANY database trigger
     fails during sign-up — it doesn't necessarily mean the phone is wrong
     (the phone is already validated in the browser before sending). */
  if (msg.includes('database error saving new user'))
    return 'We couldn\'t create your account right now. Please try again in a moment, or continue with Google.';
  /* Anything else is a technical text: it is logged as a code and said in our own words. */
  console.warn('[Auth]', (err && err.code) || status || 'unknown');
  return 'Something went wrong. Please try again.';
}

/* ============================================================
   INIT AUTH (called on DOMContentLoaded)
   Replaces initAuth() from script.js.
   ============================================================ */
let _ghjHadSession = false;
let _ghjWelcomedUserId = null;

/* Supabase also sends SIGNED_IN when a tab regains focus. Only a sign-in from
   the last few minutes, seen for the first time on this page, is a real one. */
function ghjIsNewSignIn(user) {
  if (!user || user.id === _ghjWelcomedUserId) return false;
  _ghjWelcomedUserId = user.id;
  const at = new Date(user.last_sign_in_at || 0).getTime();
  return Math.abs(Date.now() - at) < 10 * 60 * 1000;
}

function ghjTrackSignIn(user) {
  try {
    const method  = (user.app_metadata && user.app_metadata.provider) || 'email';
    /* A new account: its first sign-in comes right after it was made or its address confirmed. All three times are the
       server's, so a wrong clock on this device changes nothing. */
    const time = (t) => new Date(t || 0).getTime();
    const isNew = time(user.last_sign_in_at) - Math.max(time(user.created_at), time(user.email_confirmed_at)) < 60000;
    if (isNew) ghjKeepAccountType(user);
    /* Supabase reports the same sign-in again after a refresh. */
    if (!GHJAnalytics.once('login:' + user.last_sign_in_at)) return;
    if (isNew) trackNewUserSignup(method, ghjSignupType(user));
    trackUserLogin(method);
  } catch (err) {
    console.warn('[Auth] Analytics failed:', err);
  }
}

/* ── "I want to: find work / hire people" on the sign-up panel ── */
function ghjChosenType() {
  return document.querySelector('input[name="ghj-su-type"]:checked')?.value === 'employer' ? 'employer' : 'job_seeker';
}
function ghjSignupType(user) {
  let type = user.user_metadata && user.user_metadata.account_type;
  try { type = type || sessionStorage.getItem('ghj_signup_type'); } catch (e) {}
  return ['employer', 'job_seeker'].includes(type) ? type : 'not_chosen';
}
/* Accounts start as job seekers in the database: tell it when the person came to hire. */
async function ghjKeepAccountType(user) {
  if (ghjSignupType(user) !== 'employer' || !window.GHJPlatform) return;
  const key = 'ghj_type_kept_' + user.id;
  try {
    if (sessionStorage.getItem(key)) return;   /* once: they may change it later under Settings */
    sessionStorage.setItem(key, '1');
    await GHJPlatform.call('update_my_account', { p: { account_type: 'employer' } });
    GHJPlatform.resetAccount();
  } catch (e) { /* they can still choose it under Settings */ }
}
/* Which step failed and Supabase's short code. Never the address or the message. */
function ghjAuthFailed(step, err) {
  _gtag('auth_failed', { step, error_code: (err && (err.code || err.status)) || 'unknown' });
}

async function ghjEndOldSession() {
  _ghjUserSignOut = true;
  try { await supabaseClient.auth.signOut({ scope: 'local' }); } catch (e) {}
  _ghjUserSignOut = false;
  ghjSetSessionOnly(false);
}

async function initAuth() {
  /* An email link brings a new sign-in that replaces the old one, so signing
     out here would throw the new one away. */
  const shouldEnd = ghjSessionShouldEnd();
  if (shouldEnd && !GHJ_LINK.get('access_token')) await ghjEndOldSession();

  /* ── 1. Auth state listener ──────────────────────────────── */
  supabaseClient.auth.onAuthStateChange(function(event, session) {
    currentUser = session ? session.user : null;
    updateAuthUI();

    if (event === 'SIGNED_IN') {
      if (ghjIsNewSignIn(currentUser)) {
        toast('Signed in as ' + (currentUser?.email || 'user'), 'success', 4000);
        ghjTrackSignIn(currentUser);
      }
      /* Leave the "set a new password" panel open if it is showing. */
      const resetPanel = $id('ghj-panel-reset');
      const resetting = $id('ghj-auth-overlay')?.classList.contains('open') &&
        resetPanel && resetPanel.style.display !== 'none';
      if (!resetting) closeAuthModal();

      /* Fire pending action (e.g. "download after login") */
      const action = window._ghjPendingAction;
      if (typeof action === 'function') {
        window._ghjPendingAction = null;
        setTimeout(action, 400);
      }
    }

    if (event === 'SIGNED_OUT') {
      /* authSignOut() shows its own "Signed out" toast — only speak up
         here when the session ended without the user asking (expired /
         revoked token), and offer a one-tap way back in. */
      if (!_ghjUserSignOut && _ghjHadSession) {
        toast('Your session has expired. Please sign in again to continue.', 'warning', 9000,
          { action: { label: 'Sign in', onClick: () => showAuthModal() } });
      }
    }
    _ghjHadSession = !!session;

    if (event === 'PASSWORD_RECOVERY') {
      /* User followed the reset link — open reset panel */
      showAuthModal();
      ghjShowPanel('reset');
    }

    if (event === 'USER_UPDATED') {
      /* Background progress syncs (ghj-progress.js) update user_metadata
         silently — only toast for updates the user made themselves. */
      if (!(window._ghjSilentUserUpdateUntil && Date.now() < window._ghjSilentUserUpdateUntil)) {
        toast('Account updated', 'success', 3000);
      }
    }
  });

  /* ── 2. Restore session on page load ─────────────────────── */
  supabaseClient.auth.getSession().then(({ data: { session } }) => {
    _ghjHadSession = !!session;
    if (session) {
      currentUser = session.user;
      updateAuthUI();
    } else {
      updateAuthUI();
    }
  }).catch(() => updateAuthUI());

  /* ── 3. Detect password-reset or email-verify URL ────────── */
  detectPasswordReset(shouldEnd);
}

/* ============================================================
   KEYBOARD: Enter submits the active panel
   ============================================================ */
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter') return;
  const overlay = $id('ghj-auth-overlay');
  if (!overlay || !overlay.classList.contains('open')) return;

  /* Find which panel is visible */
  const visiblePanel = AUTH_PANELS.find(p => {
    const el = $id('ghj-panel-' + p);
    return el && el.style.display !== 'none';
  });
  if (!visiblePanel) return;

  /* Only fire if focus is inside the overlay */
  if (!overlay.contains(document.activeElement)) return;

  /* Buttons, links and lists handle Enter themselves ("Forgot password?",
     "Continue with Google", the country list, show password). */
  if (document.activeElement.closest('button, a, select, [role="button"]')) return;

  e.preventDefault();
  const map = {
    login:  ghjSignIn,
    signup: ghjSignUp,
    forgot: ghjForgot,
    reset:  ghjResetPassword,
  };
  if (map[visiblePanel]) map[visiblePanel]();
});
