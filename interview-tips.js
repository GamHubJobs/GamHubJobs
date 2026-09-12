/* ============================================================
   INTERVIEW TIPS — TikTok-style quiz experience — ENGINE
   interview-tips.js

   Ported from the standalone Quizzy prototype (index.html +
   script.js + styles.css) into a full-screen overlay that lives
   inside the GamHub Jobs SPA instead of owning the whole page.
   Same three-stage sequence per tip, same reveal timing, same
   Web Audio sound design as the prototype — only the entry point
   (a button instead of DOMContentLoaded) and the tip-selection
   logic (random session instead of playing the array in order)
   are new.

   Reads its configuration from IT_TIPS / IT_SESSION_LENGTH /
   IT_DEFAULT_*_READ_TIME (interview-tips-data.js) and reuses
   GamHub Jobs' existing globals: toast(), escHtml(), _gtagSafe()
   (from career-guide.js, which loads just before this file).
   Load order in index.html: interview-tips-data.js then
   interview-tips.js, both after script.js/career-guide.js.

   Modules within this file:
     - Shared Web Audio context
     - ITMusicManager   — looping background pad, ducks under effects
     - ITAudioManager   — one-shot sound effects (swoosh/tick/ding/pop)
     - itShuffle()      — general-purpose Fisher\u2013Yates helper
     - Session state    — random tip order, position, overlay open/closed
     - Stage sequencing — hook \u2192 two-box reveal \u2192 why-it-works
     - Playback controls — Start / Pause-Resume / Stop / Restart, and
       the end-of-session screen once a playthrough's tips run out
     - Screen switching — opening hook / tip content / end
   ============================================================ */

/* ── Shared Web Audio context ────────────────────────────────
   One AudioContext for everything (music + effects) so they always
   stay in sync and we never spin up duplicate contexts. */
let itSharedAudioCtx = null;

function itGetSharedAudioContext() {
  if (!itSharedAudioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    itSharedAudioCtx = new AudioCtx();
  }
  if (itSharedAudioCtx.state === 'suspended') {
    itSharedAudioCtx.resume().catch(() => {});
  }
  return itSharedAudioCtx;
}

// Browsers block audio until a user gesture; unlock as soon as one
// happens so both music and effects work once the viewer interacts.
// Registered once at load — harmless if the overlay is never opened.
['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
  document.addEventListener(evt, itGetSharedAudioContext, { once: true, passive: true });
});

/* ── Music manager ─────────────────────────────────────────────
   Subtle, looping background pad. No audio asset exists in the
   project, so this is synthesized \u2014 but it's isolated behind
   start()/stop()/duck() so it can be swapped for a real music file
   later (e.g. an <audio>/buffer source feeding the same masterGain)
   without touching quiz logic or any of the call sites below.
   Lowest priority in the audio mix: it never affects effect
   volumes, only the reverse (see duck()). */
const ITMusicManager = (function () {
  const BASE_VOLUME = 0.05; // very low, sits under everything else
  const DUCK_VOLUME = 0.016; // briefly dipped while an effect plays

  let masterGain = null;
  let lfo = null;
  let voices = [];
  let playing = false;
  let duckResetTimeout = null;

  // A gentle I-IV-V-I progression (Cmaj7 -> Fmaj7 -> G -> Cmaj7)
  // arpeggiated over the pedal-tone pad below, giving the loop an
  // actual sense of forward motion/resolution rather than sitting
  // on one static chord. Scheduled with lookahead (rather than
  // setInterval) so it never drifts.
  const ARP_PATTERN = [
    261.63, 329.63, 392.0, 493.88, // Cmaj7  (C4 E4 G4 B4)
    349.23, 440.0, 523.25, 659.25, // Fmaj7  (F4 A4 C5 E5)
    392.0, 493.88, 587.33, 783.99, // G      (G4 B4 D5 G5)
    261.63, 329.63, 392.0, 523.25 // Cmaj7  (C4 E4 G4 C5, resolving)
  ];
  const ARP_NOTE_INTERVAL = 0.5;
  const ARP_NOTE_GAIN = 0.3;
  let arpStep = 0;
  let nextArpTime = 0;
  let arpSchedulerId = null;

  function buildPad(context, destination) {
    // A grounded, consonant pedal tone (C3-G3-C4 \u2014 root, fifth,
    // octave) that sits comfortably under every chord in the
    // arpeggio above without clashing.
    const notes = [
      { freq: 130.81, type: 'sine', gain: 0.5 }, // C3
      { freq: 196.0, type: 'triangle', gain: 0.3 }, // G3
      { freq: 261.63, type: 'sine', gain: 0.22 } // C4 (light shimmer)
    ];

    return notes.map((note) => {
      const osc = context.createOscillator();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, context.currentTime);

      const voiceGain = context.createGain();
      voiceGain.gain.setValueAtTime(note.gain, context.currentTime);

      osc.connect(voiceGain);
      voiceGain.connect(destination);
      osc.start();

      return osc;
    });
  }

  function playArpNote(context, freq, time) {
    if (!masterGain) return;
    const osc = context.createOscillator();
    const noteGain = context.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    noteGain.gain.setValueAtTime(0.0001, time);
    noteGain.gain.exponentialRampToValueAtTime(ARP_NOTE_GAIN, time + 0.025);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.42);

    osc.connect(noteGain);
    noteGain.connect(masterGain);

    osc.start(time);
    osc.stop(time + 0.46);
  }

  function scheduleArp(context) {
    if (!playing) return;
    // Lookahead scheduling (queue notes ~200ms ahead) instead of
    // setInterval, so the tempo never drifts and nothing can
    // double-schedule the same beat.
    while (nextArpTime < context.currentTime + 0.2) {
      playArpNote(context, ARP_PATTERN[arpStep % ARP_PATTERN.length], nextArpTime);
      nextArpTime += ARP_NOTE_INTERVAL;
      arpStep++;
    }
    arpSchedulerId = setTimeout(() => scheduleArp(context), 60);
  }

  function start() {
    if (playing) return; // never create a second instance
    const context = itGetSharedAudioContext();
    if (!context) return;

    masterGain = context.createGain();
    masterGain.gain.setValueAtTime(0.0001, context.currentTime);
    masterGain.gain.linearRampToValueAtTime(BASE_VOLUME, context.currentTime + 2);
    masterGain.connect(context.destination);

    // A slow, gentle breathing movement so the loop never feels
    // static or draws attention to itself.
    lfo = context.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.07, context.currentTime);
    const lfoGain = context.createGain();
    lfoGain.gain.setValueAtTime(BASE_VOLUME * 0.2, context.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(masterGain.gain);
    lfo.start();

    voices = buildPad(context, masterGain);
    playing = true;

    arpStep = 0;
    nextArpTime = context.currentTime + 0.6;
    scheduleArp(context);
  }

  function stop() {
    if (!playing) return;
    const context = itGetSharedAudioContext();
    if (context && masterGain) {
      masterGain.gain.cancelScheduledValues(context.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.0001, context.currentTime + 0.6);
    }

    const voicesToStop = voices;
    const lfoToStop = lfo;
    setTimeout(() => {
      voicesToStop.forEach((o) => { try { o.stop(); } catch (e) {} });
      if (lfoToStop) { try { lfoToStop.stop(); } catch (e) {} }
    }, 650);

    voices = [];
    lfo = null;
    masterGain = null;
    playing = false;
    clearTimeout(duckResetTimeout);
    clearTimeout(arpSchedulerId);
    arpSchedulerId = null;
  }

  // Briefly lower the music so a sound effect reads clearly, then
  // smoothly restore it. Safe to call repeatedly/overlappingly \u2014
  // each call just re-schedules the same restore.
  function duck(holdMs) {
    if (!playing || !masterGain) return;
    const context = itGetSharedAudioContext();
    if (!context) return;

    clearTimeout(duckResetTimeout);
    masterGain.gain.cancelScheduledValues(context.currentTime);
    masterGain.gain.setTargetAtTime(DUCK_VOLUME, context.currentTime, 0.05);

    duckResetTimeout = setTimeout(() => {
      if (!playing || !masterGain) return;
      masterGain.gain.setTargetAtTime(BASE_VOLUME, context.currentTime, 0.3);
    }, holdMs || 350);
  }

  // Indefinite pause/resume for the ▶/⏸ control — unlike stop(),
  // the pad/arp oscillators keep running silently underneath rather
  // than being torn down, so resume() is an instant, seamless fade
  // back in with no restart glitch (the arp simply continues wherever
  // the loop naturally is by then, since it's just an ambient pad).
  function pause() {
    if (!playing || !masterGain) return;
    const context = itGetSharedAudioContext();
    if (!context) return;
    clearTimeout(duckResetTimeout);
    masterGain.gain.cancelScheduledValues(context.currentTime);
    masterGain.gain.setTargetAtTime(0.0001, context.currentTime, 0.15);
  }

  function resume() {
    if (!playing || !masterGain) return;
    const context = itGetSharedAudioContext();
    if (!context) return;
    clearTimeout(duckResetTimeout);
    masterGain.gain.cancelScheduledValues(context.currentTime);
    masterGain.gain.setTargetAtTime(BASE_VOLUME, context.currentTime, 0.4);
  }

  return { start, stop, duck, pause, resume };
})();

/* ── Audio manager (sound effects) ───────────────────────────────
   Centralized, single-instance sound effects via the Web Audio API.
   Every sound goes through this manager so a new instance always
   stops/replaces any previous instance of the same sound \u2014 nothing
   can stack or overlap, no matter how quickly stages change. Each
   effect also ducks the background music briefly so it always reads
   clearly over the music (effects outrank music in the mix; music
   never affects effects). */
const ITAudioManager = (function () {
  const active = {};

  function getContext() {
    return itGetSharedAudioContext();
  }

  function stop(key) {
    const entry = active[key];
    if (entry) {
      try { entry.stop(); } catch (e) { /* already stopped */ }
      delete active[key];
    }
  }

  function playSwoosh(key, options) {
    const context = getContext();
    if (!context) return;
    stop(key);

    const opts = options || {};
    const duration = opts.duration || 0.32;
    const startFreq = opts.startFreq || 1400;
    const endFreq = opts.endFreq || 300;
    const volume = opts.volume || 0.22;

    const bufferSize = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = context.createBufferSource();
    noise.buffer = buffer;

    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, context.currentTime);
    filter.frequency.exponentialRampToValueAtTime(endFreq, context.currentTime + duration);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);

    noise.start();
    noise.stop(context.currentTime + duration);

    active[key] = { stop: () => { try { noise.stop(); } catch (e) {} } };
    noise.onended = () => { delete active[key]; };

    ITMusicManager.duck(duration * 1000 + 150);
  }

  function playPop(key) {
    const context = getContext();
    if (!context) return;
    stop(key);

    const osc = context.createOscillator();
    const gain = context.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, context.currentTime + 0.09);

    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.28, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(context.destination);

    osc.start();
    osc.stop(context.currentTime + 0.22);

    active[key] = { stop: () => { try { osc.stop(); } catch (e) {} } };
    osc.onended = () => { delete active[key]; };

    ITMusicManager.duck(350);
  }

  function playTick(key) {
    const context = getContext();
    if (!context) return;
    stop(key);

    const osc = context.createOscillator();
    const gain = context.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(1000, context.currentTime);

    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.1, context.currentTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.06);

    osc.connect(gain);
    gain.connect(context.destination);

    osc.start();
    osc.stop(context.currentTime + 0.07);

    active[key] = { stop: () => { try { osc.stop(); } catch (e) {} } };
    osc.onended = () => { delete active[key]; };

    ITMusicManager.duck(150);
  }

  function playDing(key) {
    const context = getContext();
    if (!context) return;
    stop(key);

    // Two-tone E6 -> G6 ding.
    const now = context.currentTime;
    const tones = [
      { freq: 1318.51, start: now, duration: 0.45, peak: 0.26, attack: 0.005 }, // E6
      { freq: 1567.98, start: now + 0.09, duration: 0.45, peak: 0.2, attack: 0.005 } // G6
    ];

    const stopHandles = [];
    let latestEnd = now;

    tones.forEach(({ freq, start, duration, peak, attack }) => {
      const osc = context.createOscillator();
      const gain = context.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(context.destination);

      osc.start(start);
      osc.stop(start + duration + 0.02);

      stopHandles.push(() => { try { osc.stop(); } catch (e) {} });
      latestEnd = Math.max(latestEnd, start + duration);
    });

    active[key] = { stop: () => { stopHandles.forEach((fn) => fn()); } };
    const cleanupDelayMs = (latestEnd - now + 0.05) * 1000;
    setTimeout(() => { delete active[key]; }, cleanupDelayMs);

    ITMusicManager.duck((latestEnd - now) * 1000 + 150);
  }

  function stopAll() {
    Object.keys(active).forEach(stop);
  }

  return { playSwoosh, playPop, playTick, playDing, stop, stopAll };
})();

/* ── Fisher\u2013Yates shuffle ──────────────────────────────────────
   Small, general-purpose helper \u2014 the codebase doesn't have a
   shuffle utility yet. Returns a new array; never mutates the input.
   Deliberately not `Array.sort(() => Math.random() - 0.5)`, which is
   a well-known biased "shuffle" that over/under-represents certain
   orderings. */
function itShuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

/* ── Session state ────────────────────────────────────────────── */
let IT_ORDER = []; // shuffled indices into IT_TIPS for the current playthrough
let IT_POS = 0; // position within IT_ORDER
let IT_LAST_SHOWN_IDX = null; // index of the most recently displayed tip, across opens/laps
let itOverlayOpen = false;
let itSessionToken = 0; // bumped on open/close/stop; guards every deferred callback below
let itStageTimeout = null;
let itCountdownInterval = null;
let itCurrentStageToken = 0;

// Pause/resume bookkeeping for the hook/why stage timer (see
// itStartTimerBar/itPauseTimer/itResumeTimer). itTimerActive is only
// true while a resumable stage timer is running or paused — false
// during the brief reveal/transition windows between stages, so a
// stray Pause click there is a harmless no-op instead of resuming
// a timer that already finished.
let itTimerActive = false;
let itPaused = false;
let itActiveOnComplete = null;
let itActiveDuration = 0;
let itActiveStartedAt = 0;
let itActiveToken = 0;
let itActiveSessionToken = 0;
let itPauseRemainingMs = 0;
let itPauseSecondsLeft = 0;

// Builds one playthrough's tip order: a shuffled subset (or a full
// shuffle, once the pool is smaller than IT_SESSION_LENGTH) of
// IT_TIPS, sized by IT_SESSION_LENGTH so the experience stays a
// fixed, predictable length no matter how large IT_TIPS grows.
// Guards against the new order opening on the exact tip that just
// finished (reasonable de-dup across replays/laps, not guaranteed
// perfect for a 1-tip pool).
function itBuildSession() {
  const n = IT_TIPS.length;
  const count = Math.max(1, Math.min(IT_SESSION_LENGTH, n));
  const order = itShuffle(IT_TIPS.map((_, i) => i)).slice(0, count);

  if (order.length > 1 && IT_LAST_SHOWN_IDX !== null && order[0] === IT_LAST_SHOWN_IDX) {
    const swapWith = 1 + Math.floor(Math.random() * (order.length - 1));
    const tmp = order[0];
    order[0] = order[swapWith];
    order[swapWith] = tmp;
  }

  return order;
}

/* ── Entry point ──────────────────────────────────────────────── */
function itOpen() {
  if (itOverlayOpen) return; // never open a second instance
  const overlay = document.getElementById('it-overlay');
  if (!overlay) return;

  itOverlayOpen = true;
  itSessionToken++;
  itPaused = false;
  itTimerActive = false;
  IT_ORDER = itBuildSession();
  IT_POS = 0;
  itResetVisualState();
  itSetPauseButtonState(false);

  overlay.style.display = 'flex';
  document.body.classList.add('it-lock-scroll');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => overlay.classList.add('active'));
  });

  itRunOpening(itSessionToken);
  _gtagSafe('interview_tips_open', { event_category: 'engagement' });
}

/* ── Teardown ─────────────────────────────────────────────────
   Stops audio/timers and hides the reel instantly, without
   navigating anywhere. This is what showView() calls (via
   script.js) when the user leaves the Interview Prep page for
   any other view — e.g. clicking a different nav link — so the
   session always stops cleanly even when itClose() itself isn't
   the thing that triggered the navigation. itClose() below reuses
   this and then also sends the user back to the Home view, for
   the in-page ✕ button and the Escape key. */
function itTeardown() {
  if (!itOverlayOpen) return;
  itOverlayOpen = false;
  itSessionToken++; // invalidates every deferred callback still in flight
  itPaused = false;
  itTimerActive = false;

  itClearStageTimer();
  ITAudioManager.stopAll();
  ITMusicManager.stop();

  const overlay = document.getElementById('it-overlay');
  if (overlay) {
    overlay.classList.remove('active');
    overlay.style.display = 'none';
  }
  document.body.classList.remove('it-lock-scroll');
}

function itClose() {
  if (!itOverlayOpen) return;
  itTeardown();
  if (typeof showView === 'function') showView('landing');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && itOverlayOpen) itClose();
});

// Clears any residual animation classes from a previous session so
// a fresh open always starts from a clean visual state.
function itResetVisualState() {
  const tipCard = document.getElementById('it-tip-card');
  if (tipCard) tipCard.classList.remove('enter', 'exit');
  ['it-hook-stage', 'it-content-stage', 'it-why-stage'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  const mistakePanel = document.getElementById('it-mistake-panel');
  if (mistakePanel) mistakePanel.classList.remove('fade-out');
  const approachPanel = document.getElementById('it-approach-panel');
  if (approachPanel) approachPanel.classList.remove('spotlight');
  const flash = document.getElementById('it-reveal-flash');
  if (flash) flash.classList.remove('play');
  const countdown = document.getElementById('it-countdown');
  if (countdown) countdown.classList.add('hidden');
  document.querySelectorAll('#it-overlay .it-promo-text').forEach((t) => {
    t.classList.remove('visible');
    t.style.animation = '';
  });
}

// Instantly shows the opening screen's promo text (no stagger
// animation) — used when returning to it after Stop, since the
// viewer has already seen the animated version once this visit.
function itRevealOpeningStatic() {
  document.querySelectorAll('#it-opening-screen .it-promo-text').forEach((t) => {
    t.classList.add('visible');
    t.style.animation = '';
  });
}

/* ── Screen switching ─────────────────────────────────────────── */
function itShowScreen(name) {
  const opening = document.getElementById('it-opening-screen');
  const content = document.getElementById('it-content-screen');
  const end = document.getElementById('it-end-screen');
  if (opening) opening.classList.toggle('active', name === 'opening');
  if (content) content.classList.toggle('active', name === 'content');
  if (end) end.classList.toggle('active', name === 'end');
}

// Resets the Pause/Resume button back to its default label — used
// whenever a fresh session (or stage) starts so a leftover "Resume"
// label from a previous playthrough never lingers.
function itSetPauseButtonState(paused) {
  const btn = document.getElementById('it-pause-btn');
  if (!btn) return;
  btn.textContent = paused ? '▶ Resume' : '⏸ Pause';
  btn.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
}

/* ── Screen 1: opening hook ───────────────────────────────────── */
function itRunOpening(token) {
  itShowScreen('opening');
  ITMusicManager.start(); // begins once, for the whole tips experience
  const texts = document.querySelectorAll('#it-opening-screen .it-promo-text');
  const staggerMs = 2500;

  texts.forEach((text, index) => {
    setTimeout(() => {
      if (token !== itSessionToken) return;
      text.classList.add('visible');
      if (index === texts.length - 1) {
        text.style.animation = 'it-fade-in-up 1.5s forwards';
      }
    }, index * staggerMs);
  });

  // No auto-advance — the viewer starts the tips themselves via the
  // ▶ Start button (always clickable; they don't have to wait for
  // the reveal animation above to finish).
}

function itStartTips() {
  if (!itOverlayOpen) return;
  itShowScreen('content');
  itSetPauseButtonState(false);
  itLoadTip();
}

/* ── Screen 2: the interview tips themselves ──────────────────── */
function itSetActiveStage(name) {
  const hook = document.getElementById('it-hook-stage');
  const content = document.getElementById('it-content-stage');
  const why = document.getElementById('it-why-stage');
  if (hook) hook.classList.toggle('active', name === 'hook');
  if (content) content.classList.toggle('active', name === 'content');
  if (why) why.classList.toggle('active', name === 'why');
}

function itPopulateComparePanel(imageEl, textEl, box) {
  const data = box || {};
  const hasText = !!data.text;
  const hasImage = !!data.image;

  if (hasText) {
    textEl.textContent = data.text;
    textEl.style.display = 'block';
  } else {
    textEl.textContent = '';
    textEl.style.display = 'none';
  }

  if (hasImage) {
    imageEl.onerror = function () {
      // Missing/broken image: hide it and keep the rest of the
      // tip (the other box, hook, why-it-works) working normally.
      this.style.display = 'none';
    };
    imageEl.alt = data.imageAlt || '';
    imageEl.style.display = 'block';
    imageEl.src = data.image;
  } else {
    imageEl.onerror = null;
    imageEl.removeAttribute('src');
    imageEl.style.display = 'none';
  }
}

function itPopulateContentStage(tip) {
  const contentTag = document.getElementById('it-content-tag');
  const mistakePanel = document.getElementById('it-mistake-panel');
  const approachPanel = document.getElementById('it-approach-panel');
  const mistakeImage = document.getElementById('it-mistake-image');
  const mistakeText = document.getElementById('it-mistake-text');
  const approachImage = document.getElementById('it-approach-image');
  const approachText = document.getElementById('it-approach-text');

  if (contentTag) contentTag.textContent = tip.title;
  itPopulateComparePanel(mistakeImage, mistakeText, tip.mistake);
  itPopulateComparePanel(approachImage, approachText, tip.approach);

  if (mistakePanel) mistakePanel.classList.remove('fade-out');
  if (approachPanel) approachPanel.classList.remove('spotlight');
}

function itGetContentStageDuration(tip) {
  const mistake = tip.mistake || {};
  const approach = tip.approach || {};
  const hasText = !!mistake.text || !!approach.text;
  const hasImage = !!mistake.image || !!approach.image;
  const textDuration = tip.readTime || IT_DEFAULT_TEXT_READ_TIME;
  const imageDuration = tip.imageReadTime || IT_DEFAULT_IMAGE_READ_TIME;

  if (hasText && hasImage) {
    return Math.max(textDuration, imageDuration);
  }
  if (hasImage) {
    return imageDuration;
  }
  return textDuration;
}

function itLoadTip() {
  // Make sure the content screen is the one showing.
  itShowScreen('content');
  itTimerActive = false;

  const tipIdx = IT_ORDER[IT_POS];
  const tip = IT_TIPS[tipIdx];
  IT_LAST_SHOWN_IDX = tipIdx;

  const progressBadge = document.getElementById('it-progress-badge');
  const typeTag = document.getElementById('it-type-tag');
  const hookText = document.getElementById('it-hook-text');
  const whyText = document.getElementById('it-why-text');
  const whySource = document.getElementById('it-why-source');
  const tipCard = document.getElementById('it-tip-card');

  if (progressBadge) {
    progressBadge.childNodes[0].textContent = `TIP ${IT_POS + 1}/${IT_ORDER.length} `;
  }
  if (typeTag) typeTag.textContent = tip.title;
  if (hookText) hookText.textContent = tip.prompt;

  itPopulateContentStage(tip);

  if (whyText) whyText.textContent = tip.whyItWorks.text;
  if (whySource) {
    if (tip.whyItWorks.source) {
      whySource.textContent = `\u2014 ${tip.whyItWorks.source}`;
      whySource.style.display = 'block';
    } else {
      whySource.textContent = '';
      whySource.style.display = 'none';
    }
  }

  if (tipCard) tipCard.classList.add('enter');

  const token = itSessionToken;
  setTimeout(() => {
    if (token !== itSessionToken) return;
    if (tipCard) tipCard.classList.remove('enter', 'exit');
    itRunHookStage(tip);
  }, 50);
}

function itRunHookStage(tip) {
  itSetActiveStage('hook');
  ITAudioManager.playSwoosh('reveal', { startFreq: 1700, endFreq: 450, duration: 0.3, volume: 0.22 });
  const duration = tip.hookReadTime || IT_DEFAULT_HOOK_READ_TIME;
  itStartTimerBar(duration, () => itRunContentStage(tip));
}

function itRunContentStage(tip) {
  itSetActiveStage('content');

  // The "reveal" moment: a quick flash + pop as both boxes appear,
  // giving the countdown from the hook stage a payoff.
  const revealFlash = document.getElementById('it-reveal-flash');
  const contentStage = document.getElementById('it-content-stage');
  if (revealFlash) revealFlash.classList.remove('play');
  if (contentStage) contentStage.classList.remove('reveal-pop');
  if (contentStage) void contentStage.offsetWidth;
  if (revealFlash) revealFlash.classList.add('play');
  if (contentStage) contentStage.classList.add('reveal-pop');
  ITAudioManager.playSwoosh('cards', { startFreq: 1500, endFreq: 500, duration: 0.28, volume: 0.2 });

  const duration = itGetContentStageDuration(tip);
  itStartTimerBar(duration, () => itSpotlightApproach(tip));
}

function itSpotlightApproach(tip) {
  // The timer has reached zero: reveal the stronger example with a
  // full-card highlight and a single ding, then move on.
  const approachPanel = document.getElementById('it-approach-panel');
  const mistakePanel = document.getElementById('it-mistake-panel');
  if (approachPanel) approachPanel.classList.add('spotlight');
  if (mistakePanel) mistakePanel.classList.add('fade-out');
  ITAudioManager.playDing('ding');

  const token = itSessionToken;
  setTimeout(() => {
    if (token !== itSessionToken) return;
    itRunWhyStage(tip);
  }, 1800);
}

function itRunWhyStage(tip) {
  itSetActiveStage('why');
  ITAudioManager.playPop('why');
  const duration = tip.whyItWorks.readTime || IT_DEFAULT_WHY_READ_TIME;
  itStartTimerBar(duration, () => itTransitionToNextTip());
}

function itClearStageTimer() {
  clearTimeout(itStageTimeout);
  clearInterval(itCountdownInterval);
  ITAudioManager.stop('timerTick');
}

// Runs the once-per-second countdown display/tick-sound loop for the
// current stage timer. Shared by a fresh itStartTimerBar() call and
// by itResumeTimer() picking a paused one back up, so both use the
// exact same tick/label/ending-class logic.
function itRunCountdown(secondsLeft, token, sessionToken) {
  const timerEl = document.getElementById('it-timer');
  const countdownEl = document.getElementById('it-countdown');
  if (!timerEl || !countdownEl) return;

  countdownEl.textContent = secondsLeft;
  countdownEl.classList.remove('hidden');
  if (secondsLeft <= 2) timerEl.classList.add('ending');
  if (secondsLeft >= 1) ITAudioManager.playTick('timerTick');

  itCountdownInterval = setInterval(() => {
    if (token !== itCurrentStageToken || sessionToken !== itSessionToken) {
      clearInterval(itCountdownInterval);
      return;
    }

    secondsLeft--;
    countdownEl.textContent = Math.max(secondsLeft, 0);

    if (secondsLeft <= 2) {
      timerEl.classList.add('ending');
    }

    if (secondsLeft >= 1) {
      ITAudioManager.playTick('timerTick');
    } else {
      clearInterval(itCountdownInterval);
      ITAudioManager.stop('timerTick');
    }
  }, 1000);
}

function itStartTimerBar(duration, onComplete) {
  // Bumping the token invalidates any callback still in flight from
  // a previous stage/tip, so it can never fire against the stage
  // that's replacing it.
  const token = ++itCurrentStageToken;
  const sessionToken = itSessionToken;
  itClearStageTimer();

  const timerEl = document.getElementById('it-timer');
  const countdownEl = document.getElementById('it-countdown');
  if (!timerEl || !countdownEl) return;

  // Remembered so itPauseTimer()/itResumeTimer() can freeze and
  // later pick this exact stage timer back up.
  itTimerActive = true;
  itActiveOnComplete = onComplete;
  itActiveDuration = duration;
  itActiveStartedAt = Date.now();
  itActiveToken = token;
  itActiveSessionToken = sessionToken;

  timerEl.classList.remove('ending');
  timerEl.style.transition = 'none';
  timerEl.style.width = '100%';

  void timerEl.offsetWidth;

  timerEl.style.transition = `width ${duration / 1000}s linear, background-color 0.5s`;
  timerEl.style.width = '0%';

  itRunCountdown(Math.ceil(duration / 1000), token, sessionToken);

  itStageTimeout = setTimeout(() => {
    if (token !== itCurrentStageToken || sessionToken !== itSessionToken) {
      // A newer stage (or a closed/reopened session) has already
      // taken over; this callback belongs to a stage that no longer
      // exists.
      return;
    }
    itTimerActive = false;
    clearInterval(itCountdownInterval);
    ITAudioManager.stop('timerTick');
    onComplete();
  }, duration);
}

// Freezes the current hook/why stage timer exactly where it is —
// bar width, countdown seconds, and both scheduled callbacks —
// without discarding any of it. Returns false (no-op) if there's
// nothing resumable to pause right now (e.g. mid-transition between
// stages, or already paused).
function itPauseTimer() {
  if (itPaused || !itTimerActive || !itOverlayOpen) return false;

  const elapsed = Date.now() - itActiveStartedAt;
  itPauseRemainingMs = Math.max(250, itActiveDuration - elapsed);
  itPauseSecondsLeft = Math.ceil(itPauseRemainingMs / 1000);
  itPaused = true;

  clearTimeout(itStageTimeout);
  clearInterval(itCountdownInterval);
  ITAudioManager.stop('timerTick');
  ITMusicManager.pause();

  const timerEl = document.getElementById('it-timer');
  if (timerEl) {
    const frac = itActiveDuration > 0 ? itPauseRemainingMs / itActiveDuration : 0;
    timerEl.style.transition = 'none';
    timerEl.style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
  }
  return true;
}

// Picks a paused stage timer back up from exactly where itPauseTimer()
// froze it — same token/onComplete, remaining time only.
function itResumeTimer() {
  if (!itPaused) return;
  itPaused = false;

  const token = itActiveToken;
  const sessionToken = itActiveSessionToken;
  const remaining = itPauseRemainingMs;
  const onComplete = itActiveOnComplete;

  const timerEl = document.getElementById('it-timer');
  if (timerEl) {
    void timerEl.offsetWidth;
    timerEl.style.transition = `width ${remaining / 1000}s linear, background-color 0.5s`;
    timerEl.style.width = '0%';
  }

  itActiveStartedAt = Date.now() - (itActiveDuration - remaining);
  itRunCountdown(itPauseSecondsLeft, token, sessionToken);
  ITMusicManager.resume();

  itStageTimeout = setTimeout(() => {
    if (token !== itCurrentStageToken || sessionToken !== itSessionToken) return;
    itTimerActive = false;
    clearInterval(itCountdownInterval);
    ITAudioManager.stop('timerTick');
    if (onComplete) onComplete();
  }, remaining);
}

// Wired to the Pause/Resume button in the tip screen's control bar.
function itTogglePause() {
  if (itPaused) {
    itResumeTimer();
    itSetPauseButtonState(false);
  } else {
    const paused = itPauseTimer();
    if (paused) itSetPauseButtonState(true);
  }
}

// Wired to the Stop button — ends the current playthrough early and
// drops the viewer back on the (already-revealed) opening screen,
// ready to hit Start again, without leaving the Interview Prep page.
function itStopSession() {
  if (!itOverlayOpen) return;
  itPaused = false;
  itTimerActive = false;
  itClearStageTimer();
  ITMusicManager.stop();
  itSessionToken++; // invalidates every deferred callback from the stopped session
  itResetVisualState();
  itSetPauseButtonState(false);
  itShowScreen('opening');
  itRevealOpeningStatic();
  _gtagSafe('interview_tips_stop', { event_category: 'engagement' });
}

// Shown once the viewer reaches the last tip in this playthrough's
// order — replaces the old infinite-loop behavior.
function itShowEndScreen() {
  itTimerActive = false;
  itShowScreen('end');
  _gtagSafe('interview_tips_complete', { event_category: 'engagement' });
}

// Wired to the Restart button on the end screen — jumps straight
// back into a fresh shuffled session (skips replaying the opening
// screen, since the viewer has already seen it this visit).
function itRestartSession() {
  if (!itOverlayOpen) return;
  itSessionToken++;
  itPaused = false;
  itTimerActive = false;
  IT_ORDER = itBuildSession();
  IT_POS = 0;
  itResetVisualState();
  itStartTips();
}

function itTransitionToNextTip() {
  const tipCard = document.getElementById('it-tip-card');
  if (tipCard) tipCard.classList.add('exit');
  ITAudioManager.playSwoosh('transition', { startFreq: 900, endFreq: 1900, duration: 0.22, volume: 0.16 });

  const token = itSessionToken;
  setTimeout(() => {
    if (token !== itSessionToken) return;
    IT_POS++;
    if (IT_POS >= IT_ORDER.length) {
      itShowEndScreen();
    } else {
      itLoadTip();
    }
  }, 500);
}

/* Small wrapper so analytics never breaks the feature if GA isn't
   loaded/blocked. Reuses career-guide.js's _gtagSafe (already a
   global by the time this file loads) instead of redefining it. */
