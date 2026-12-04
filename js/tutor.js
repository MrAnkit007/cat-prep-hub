// Kuki — speaking visual tutor, Web Speech API ONLY. The visual character
// is now Wobnimo Mochi (MIT), driven by window.CatMascot (js/mascot.js).
// Speaking is a looped "speaking" state on Web Speech onstart/onend, not
// true phoneme lip-sync.
// No API key, no ElevenLabs, no server. This matters: voice did NOT work
// well inside Muse (sandbox / no voice), so test Speak in a normal browser
// (Chrome / Edge on phone or laptop). If speech is unavailable the app
// shows a clear fallback and the text + visuals still work.
(function () {
  var synth = window.speechSynthesis || null;
  var speaking = false, rate = 1, currentUtterance = null;
  var speakToken = 0; // a newer Listen tap / Stop cancels any pending speak
  var voicesReady = false, voicesWaiters = [];
  function supported() { return !!synth; }
  function pickVoice() {
    if (!synth) return null;
    var voices = synth.getVoices() || [];
    return voices.find(function (v) { return /en[-_]IN/i.test(v.lang); }) ||
           voices.find(function (v) { return /^en/i.test(v.lang); }) || voices[0] || null;
  }
  // iOS / Safari quirk: getVoices() is empty on first call; the voices
  // only arrive later via the voiceschanged event. Speaking before they
  // arrive fails silently, so wait for them (at most ~1.2s), then speak
  // anyway with the default voice if none arrived.
  function ensureVoices(cb) {
    if (!synth) { cb(); return; }
    if (voicesReady || (synth.getVoices() || []).length) { voicesReady = true; cb(); return; }
    voicesWaiters.push(cb);
    var done = false;
    function fire() {
      if (done) return; done = true;
      voicesReady = true;
      var w = voicesWaiters; voicesWaiters = [];
      w.forEach(function (f) { try { f(); } catch (e) {} });
    }
    try { synth.addEventListener('voiceschanged', fire); } catch (e) {}
    setTimeout(fire, 1200);
  }
  if (synth) { try { synth.addEventListener('voiceschanged', function () { voicesReady = true; }); } catch (e) {} }
  function mascot(state) { if (window.CatMascot) { try { window.CatMascot.set(state); } catch (e) {} } }
  function speak(text, onEnd, afterState) {
    if (!synth) { mascot('error'); if (onEnd) onEnd(false, 'Voice is not available in this browser. Try Chrome or Safari. The text below still works.'); return; }
    var tk = ++speakToken;
    ensureVoices(function () {
      if (tk !== speakToken) return; // a newer tap / Stop replaced this one
      speakNow(text, onEnd, afterState, tk);
    });
  }
  function speakNow(text, onEnd, afterState, tk) {
    // iOS quirk: a fresh speak() right after cancel() gets cancelled too,
    // so stop first and let the cancel settle before speaking.
    var wasSpeaking = speaking;
    stop();
    tk = speakToken; // the stop() above was ours — a later Stop / Listen still cancels this one
    var delay = wasSpeaking ? 120 : 0;
    setTimeout(function () {
      if (tk !== speakToken) return;
      var u, v;
      try {
        u = new SpeechSynthesisUtterance(text);
        v = pickVoice();
        // A voice object that is not a real SpeechSynthesisVoice (or a
        // browser that rejects it) must never kill the speak — fall back
        // to the default voice instead.
        if (v) { try { u.voice = v; } catch (e) { v = null; } }
        u.rate = rate; u.lang = (v && v.lang) || 'en-IN';
      } catch (e) {
        speaking = false; mascot('error');
        if (onEnd) onEnd(false, 'Voice did not start. Try Chrome or Safari. The text below still works.');
        return;
      }
      u.onstart = function () { mascot('speaking'); };
      u.onend = function () { speaking = false; mascot(afterState || 'idle'); if (onEnd) onEnd(true); };
      u.onerror = function (ev) {
        speaking = false; mascot('error');
        // 'canceled' / 'interrupted' means the user pressed Stop, or a new
        // Listen tap replaced this one — not a failure, so stay quiet.
        if (u._stopped || (ev && (ev.error === 'canceled' || ev.error === 'interrupted'))) { if (onEnd) onEnd(true); return; }
        if (onEnd) onEnd(false, 'Voice did not start. Try Chrome or Safari. The text below still works.');
      };
      currentUtterance = u; speaking = true; mascot('thinking');
      try { synth.speak(u); } catch (e) { speaking = false; mascot('error'); if (onEnd) onEnd(false, 'Voice did not start. Try Chrome or Safari. The text below still works.'); }
    }, delay);
  }
  function stop() {
    speakToken++;
    if (currentUtterance) { try { currentUtterance._stopped = true; } catch (e) {} }
    if (synth) { try { synth.cancel(); } catch (e) {} }
    speaking = false; currentUtterance = null; mascot('idle');
  }
  function pause() { if (synth && speaking) { try { synth.pause(); } catch (e) {} } }
  function resume() { if (synth) { try { synth.resume(); } catch (e) {} } }
  function setRate(r) { rate = r; }
  function explain(module) {
    var lines = [
      'Hi, I am Kuki. Let us learn ' + module.title + '.',
      'First, the idea: ' + module.objective,
      'The key formula is: ' + module.formula,
      'Now watch the best video for this topic, then try the practice questions. Small steps every day beat one big day.'
    ];
    return lines.join(' ');
  }
  function visualFor(module) {
    // Simple, honest visuals: a bar / pie drawn with CSS, driven by the module.
    if (/Percent/.test(module.title)) return { kind:'bar', label:'25% of 200 = 50  •  50% of 200 = 100  •  75% of 200 = 150', bars:[25,50,75] };
    if (/Profit/.test(module.title)) return { kind:'bar', label:'Cost 100 → Marked 140 → Sold at 105 after 25% off = 5% profit', bars:[100,140,105] };
    if (/Time-Speed/.test(module.title)) return { kind:'bar', label:'Guwahati → Nagaon, 120 km at 60 km/h = 2 hours', bars:[60,120] };
    if (/Interest/.test(module.title)) return { kind:'bar', label:'₹10,000 at 10%: SI 2 yrs = ₹2,000 • CI 2 yrs = ₹2,100', bars:[100,105,110] };
    return { kind:'bar', label: module.formula, bars:[30,60,90] };
  }
  if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = function () {};
  window.CatTutor = { supported: supported, speak: speak, stop: stop, pause: pause, resume: resume, setRate: setRate, explain: explain, visualFor: visualFor, isSpeaking: function () { return speaking; } };
})();
