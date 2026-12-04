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
  function supported() { return !!synth; }
  function pickVoice() {
    if (!synth) return null;
    var voices = synth.getVoices() || [];
    return voices.find(function (v) { return /en[-_]IN/i.test(v.lang); }) ||
           voices.find(function (v) { return /^en/i.test(v.lang); }) || voices[0] || null;
  }
  function mascot(state) { if (window.CatMascot) { try { window.CatMascot.set(state); } catch (e) {} } }
  function speak(text, onEnd, afterState) {
    if (!synth) { mascot('error'); if (onEnd) onEnd(false, 'Speech is not available in this browser. Try Chrome or Edge, and check your device volume. The text and visuals below still work.'); return; }
    stop();
    mascot('thinking');
    var u = new SpeechSynthesisUtterance(text);
    var v = pickVoice(); if (v) u.voice = v;
    u.rate = rate; u.lang = (v && v.lang) || 'en-IN';
    u.onstart = function () { mascot('speaking'); };
    u.onend = function () { speaking = false; mascot(afterState || 'idle'); if (onEnd) onEnd(true); };
    u.onerror = function () { speaking = false; mascot('error'); if (onEnd) onEnd(false, 'Speech failed to start. Try Chrome or Edge.'); };
    currentUtterance = u; speaking = true; synth.speak(u);
  }
  function stop() { if (synth) { try { synth.cancel(); } catch (e) {} } speaking = false; mascot('idle'); }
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
