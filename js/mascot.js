// Kuki — animated talking mascot, Wobnimo (MIT, https://github.com/Pouryaak/wobnimo)
// Character: Mochi, the documented example character in Wobnimo 0.2.
// Why Mochi: it is the character used in the README example, so its id
// is confirmed to exist in 0.2; the other named characters (Volt, Pip, Hop)
// have no confirmed description, and the robot duck's id was not verified.
// Mochi is a friendly rounded jelly with a sprout, and its green is
// recoloured to the Duolingo green used by this hub (#58cc02).
// Speaking is a looped "speaking" state driven by Web Speech events, NOT
// true phoneme lip-sync — Web Speech gives onstart/onend only, no audio.
// Requires WebGL2. If the CDN or WebGL2 fails, the static Kuki SVG
// If it fails, the static Kuki picture (assets/kuki.svg, kept on disk)
// is used and the tutor still works with text and voice.
(function () {
  var STATES = ['idle', 'listening', 'thinking', 'speaking', 'working', 'celebrating', 'error', 'surprised', 'sad', 'sleeping'];
  var current = 'idle', ready = false, fallback = false, flashTimer = null, speaking = false;
  var PALETTE = { jelly: '#58cc02' };

  function webgl2() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
    } catch (e) { return false; }
  }
  function elements() {
    return Array.prototype.slice.call(document.querySelectorAll('wobnimo-mascot'));
  }
  function fallbacks() {
    return Array.prototype.slice.call(document.querySelectorAll('.mascot-fallback'));
  }
  function applyToElement(el) {
    try {
      if (typeof el.setState === 'function') el.setState(current);
      else el.setAttribute('state', current);
    } catch (e) {
      try { el.setAttribute('state', current); } catch (e2) {}
    }
    try {
      if (typeof el.setPalette === 'function') el.setPalette(PALETTE);
    } catch (e) {}
  }
  function showFallback() {
    if (fallback) return;
    fallback = true; ready = false;
    elements().forEach(function (el) { el.style.display = 'none'; });
    fallbacks().forEach(function (img) { img.classList.remove('hidden'); });
  }
  function showMascot() {
    fallback = false; ready = true;
    elements().forEach(function (el) { el.style.display = ''; applyToElement(el); });
    fallbacks().forEach(function (img) { img.classList.add('hidden'); });
  }
  function refresh() {
    // Called after every renderHome / renderModule, because those rebuild
    // the mascot element in innerHTML. Re-apply state and palette.
    if (fallback || !webgl2()) { showFallback(); return; }
    if (!window.customElements || !customElements.get('wobnimo-mascot')) {
      // CDN script not loaded yet — give it a moment, then fall back.
      setTimeout(function () {
        if (!window.customElements || !customElements.get('wobnimo-mascot')) showFallback();
        else showMascot();
      }, 1500);
      return;
    }
    showMascot();
  }
  function set(state, opts) {
    opts = opts || {};
    if (STATES.indexOf(state) === -1) state = 'idle';
    if (state === 'speaking') speaking = true;
    if (state !== 'speaking') speaking = false;
    current = state;
    if (flashTimer) { clearTimeout(flashTimer); flashTimer = null; }
    if (fallback) return current;
    if (!webgl2()) { showFallback(); return current; }
    elements().forEach(applyToElement);
    return current;
  }
  // Show a state briefly, then return to idle.
  function flash(state, ms) {
    // Never cut a speaking face short: speaking is lifecycle-driven by
    // the tutor (onstart / onend / watchdog / Stop). A flash during
    // speech would return to idle and lose the speaking state.
    if (current === 'speaking') return current;
    set(state);
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { set('idle'); }, ms || 2500);
    return current;
  }
  function celebrate(ms) { return flash('celebrating', ms || 2500); }

  // Listening while the learner types in a field (a doubt, a date, a
  // setting). Only from idle, so it never overrides speaking/celebrating.
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && current === 'idle') set('listening');
  });
  document.addEventListener('focusout', function (e) {
    if (current === 'listening') set('idle');
  });

  // CDN load failure: the module script itself has no reliable onerror in
  // every browser, so refresh() above times out and falls back. Also catch
  // a failed script element if one is present.
  window.addEventListener('load', function () {
    setTimeout(function () {
      // No WebGL2: show the static picture and stay idle. Setting an
      // 'error' state here would stick forever (no face exists to show
      // it, and the static picture cannot change expression) and would
      // block later states such as 'listening' on input focus.
      if (!webgl2()) { showFallback(); return; }
      if (!window.customElements || !customElements.get('wobnimo-mascot')) showFallback();
      else showMascot();
    }, 1500);
  });

  window.CatMascot = {
    set: set, flash: flash, celebrate: celebrate, refresh: refresh,
    getState: function () { return current; },
    isReady: function () { return ready && !fallback; },
    isFallback: function () { return fallback; },
    states: STATES,
    character: 'mochi'
  };
})();
