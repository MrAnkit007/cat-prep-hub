// CAT Prep Hub — restrained animations + sound (js/feedback.js)
// No audio files, no library for sound, no key, no server.
// Sounds are synthesised in code with the Web Audio API (OscillatorNode
// + GainNode envelopes). One consistent set: soft sine/triangle tones,
// every effect <1s, most <0.5s, master volume 0.5, quiet by default.
// Restraint rule: small feedback per answer, big celebration only for
// lesson / mock / level-up / streak milestone. burstSmall is a
// 40-particle pop, used sparingly; burstBig (150 + side cannons) is
// only for mock finish / level-up.
// Confetti: canvas-confetti 1.9.4, ISC licence, CDN in index.html.
// If the CDN fails, sounds still work and nothing throws.
// Audio unlocks only on a real user gesture (click/tap), never on
// page load. Mute is persisted in localStorage catprep.v1.sound_muted.
(function () {
  var LS_KEY = 'catprep.v1.sound_muted';
  var MASTER = 0.5;
  var muted = false;
  try { muted = localStorage.getItem(LS_KEY) === '1'; } catch (e) {}
  var ctx = null;
  var reduced = false;
  try { reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function isMuted() { return muted; }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(LS_KEY, muted ? '1' : '0'); } catch (e) {}
    return muted;
  }

  // Create / resume the AudioContext only inside a user gesture.
  function unlock() {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
    return ctx;
  }
  // First real gesture wakes audio. Never on page load.
  document.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('keydown', unlock, { passive: true });

  // One soft tone: freq in Hz, start offset in s, duration in s,
  // type sine/triangle, vol 0..1 (scaled by MASTER), optional glide to.
  function tone(freq, start, dur, type, vol, glideTo) {
    if (muted) return;
    var ac = unlock();
    if (!ac) return;
    try {
      var t0 = ac.currentTime + start;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, glideTo), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * MASTER), t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
    } catch (e) { /* sound is decoration; never break the app */ }
  }
  // A short chord: notes staggered by step seconds.
  function arpeggio(notes, step, dur, type, vol) {
    notes.forEach(function (f, i) { tone(f, i * step, dur, type, vol); });
  }

  // --- Sounds (all <1s, most <0.5s) ---
  function click() { tone(660, 0, 0.09, 'triangle', 0.25, 520); } // soft pop, <0.15s
  function correct() { arpeggio([523.25, 659.25, 783.99], 0.07, 0.28, 'triangle', 0.32); } // C-E-G, ~0.42s
  function wrong() { tone(220, 0, 0.3, 'sine', 0.22, 160); } // soft low descend, ~0.3s, no harsh buzz
  function xp() { tone(987.77, 0, 0.14, 'sine', 0.3); tone(1318.5, 0.02, 0.1, 'sine', 0.12); } // single coin ping
  function streak(n) { // escalating notes, more = higher streak, cap 5 notes
    var notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    var count = Math.max(1, Math.min(5, n || 1));
    arpeggio(notes.slice(0, count), 0.08, 0.16, 'triangle', 0.3);
  }
  function levelUp() { arpeggio([523.25, 659.25, 783.99, 1046.5], 0.11, 0.22, 'triangle', 0.34); } // C-E-G-C, ~0.8s
  function questComplete() { arpeggio([1046.5, 1318.5, 1568.0], 0.07, 0.18, 'sine', 0.28); } // sparkle arpeggio, ~0.4s
  function pomodoroDone() { tone(880, 0, 0.5, 'sine', 0.3); tone(1760, 0, 0.3, 'sine', 0.08); } // bell ding, ~0.5s
  // --- One sound per action: each has its own pitch contour / rhythm / timbre.
  // tab: a very quiet short tick, higher and shorter than a button click.
  function tab() { tone(880, 0, 0.05, 'triangle', 0.14, 740); }
  // videoWatched: one warm single note gliding gently up (G5 -> A5), 0.18s.
  // A single note, not a chord — distinct from xp (ping + harmonic) and correct.
  function videoWatched() { tone(783.99, 0, 0.18, 'sine', 0.22, 880); }
  // moduleMastered: warm resolving major arpeggio, low-to-high (E-G-B-E),
  // triangle, ~0.6s. Lower and warmer than the quest sparkle (high sine).
  function moduleMastered() { arpeggio([329.63, 392.0, 493.88, 659.25], 0.09, 0.3, 'triangle', 0.3); }
  // mockFinished: the level-up fanfare, then one low warm closing note (A4),
  // ~0.9s. Only at the end of a mock — distinct from a plain level-up.
  function mockFinished() { arpeggio([523.25, 659.25, 783.99, 1046.5], 0.11, 0.22, 'triangle', 0.34); tone(392.0, 0.48, 0.35, 'triangle', 0.3); }
  // authSuccess: calm two-note "you're in" (C5 -> G5), slow step, sine, ~0.45s.
  function authSuccess() { arpeggio([523.25, 783.99], 0.14, 0.3, 'sine', 0.28); }
  // authError: soft low double-tap (F3, twice), no buzz, ~0.35s.
  // Two short taps — distinct from wrong-answer (one long descending tone).
  function authError() { tone(196, 0, 0.09, 'sine', 0.2, 175); tone(196, 0.16, 0.09, 'sine', 0.2, 175); }

  // --- Confetti (canvas-confetti CDN; no-op if it failed to load) ---
  var CONFETTI_COLORS = ['#58cc02', '#1cb0f6', '#ffc800'];
  function burstSmall() {
    if (reduced || typeof window.confetti !== 'function') return;
    try { window.confetti({ particleCount: 40, spread: 70, origin: { y: 0.6 }, colors: CONFETTI_COLORS, disableForReducedMotion: true }); } catch (e) {}
  }
  function burstBig() {
    if (reduced || typeof window.confetti !== 'function') return;
    try {
      window.confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 }, colors: CONFETTI_COLORS, disableForReducedMotion: true });
      setTimeout(function () { try { window.confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: CONFETTI_COLORS }); } catch (e) {} }, 150);
      setTimeout(function () { try { window.confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: CONFETTI_COLORS }); } catch (e) {} }, 350);
    } catch (e) {}
  }

  window.CatFeedback = {
    click: click, correct: correct, wrong: wrong, xp: xp, streak: streak,
    levelUp: levelUp, questComplete: questComplete, pomodoroDone: pomodoroDone,
    tab: tab, videoWatched: videoWatched, moduleMastered: moduleMastered,
    mockFinished: mockFinished, authSuccess: authSuccess, authError: authError,
    burstSmall: burstSmall, burstBig: burstBig,
    toggleMute: toggleMute, isMuted: isMuted, unlock: unlock,
    isReducedMotion: function () { return reduced; }
  };
})();
