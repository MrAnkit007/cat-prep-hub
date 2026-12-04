// Kuki — speaking visual tutor.
// Voice, in order: the remote voice (Supabase Edge Function `tts` ->
// voice provider) first, the browser's own Web Speech voice as fallback.
// The provider key never reaches the browser: it lives only in the
// function secret ELEVENLABSOFFICIAL_API_KEY. If the function is not
// set up yet, is unreachable, or any step fails, Kuki just uses the
// browser voice — nothing breaks, no dialogue, one plain message at most.
// The visual character is Wobnimo Mochi (MIT), driven by
// window.CatMascot (js/mascot.js). Speaking is a looped "speaking"
// state, not true phoneme lip-sync.
// Test Speak in a normal browser (Chrome / Edge on phone or laptop):
// voice did NOT work well inside Muse (sandbox / no voice).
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
  // arrive fails silently, so wait for them (at most ~1.2s).
  // The callback receives true when at least one voice is available.
  // An environment with NO voices at all (some in-app browsers) must
  // never be spoken to: the utterance never progresses, onend never
  // fires, and the app would sit "speaking" forever.
  function ensureVoices(cb) {
    if (!synth) { cb(false); return; }
    if ((synth.getVoices() || []).length) { voicesReady = true; cb(true); return; }
    voicesWaiters.push(cb);
    var done = false;
    function fire() {
      if (done) return; done = true;
      var has = (synth.getVoices() || []).length > 0;
      if (has) voicesReady = true;
      var w = voicesWaiters; voicesWaiters = [];
      w.forEach(function (f) { try { f(has); } catch (e) {} });
    }
    try { synth.addEventListener('voiceschanged', fire); } catch (e) {}
    setTimeout(fire, 1200);
  }
  if (synth) { try { synth.addEventListener('voiceschanged', function () { voicesReady = true; }); } catch (e) {} }
  function mascot(state) { if (window.CatMascot) { try { window.CatMascot.set(state); } catch (e) {} } }
  // An error face is a flash, not a sticky state: Kuki looks worried
  // briefly, then back to idle. A sticky 'error' would never clear.
  function mascotError() { if (window.CatMascot) { try { window.CatMascot.flash('error', 2500); } catch (e) {} } }
  function speak(text, onEnd, afterState) {
    var tk = ++speakToken;
    // Remote voice first; ANY failure falls back to the browser voice.
    tryRemote(text, tk, onEnd, afterState, function (handled) {
      if (tk !== speakToken) return; // a newer tap / Stop replaced this one
      if (!handled) speakWeb(text, onEnd, afterState, tk);
    });
  }
  function speakWeb(text, onEnd, afterState, tk) {
    if (!synth) { mascotError(); if (onEnd) onEnd(false, 'Voice is not available in this browser. Try Chrome or Safari. The text below still works.'); return; }
    ensureVoices(function (hasVoices) {
      if (tk !== speakToken) return; // a newer tap / Stop replaced this one
      // No usable voice: do NOT call speak() — the utterance would hang
      // forever with no onend. Fail fast: Kuki looks worried briefly,
      // then back to idle, and the plain message explains what to do.
      if (!hasVoices || (synth.getVoices() || []).length === 0) {
        speaking = false; mascotError();
        if (onEnd) onEnd(false, 'Voice is not available in this browser. Try Chrome or Safari. The text below still works.');
        return;
      }
      speakNow(text, onEnd, afterState, tk);
    });
  }
  // --- Remote voice (Supabase Edge Function `tts` -> voice provider) ---
  // POST /tts {text, speed} -> {task_id}; GET /tts?task_id=... polls
  // every 2.5s (up to 90s) and returns the MP3 bytes when done. The
  // provider's own audio URL never reaches the browser. Any failure at
  // any step calls done(false) and the caller falls back to Web Speech.
  // The anon key is public by design (RLS); the provider key is only in
  // the function secret, never here.
  var remotePollTimer = null;
  var remoteAudio = null; // HTMLAudioElement playing the provider audio
  var remoteUrl = null;   // blob URL for that audio, revoked on stop
  function remoteConfig() {
    try {
      var c = window.CatSupabase && window.CatSupabase.readConfig ? window.CatSupabase.readConfig() : null;
      if (!c || !c.SUPABASE_URL || !c.SUPABASE_ANON_KEY) return null;
      return { base: c.SUPABASE_URL.replace(/\/$/, '') + '/functions/v1/tts', anon: c.SUPABASE_ANON_KEY };
    } catch (e) { return null; }
  }
  function fetchWithTimeout(url, options, ms) {
    // A hung function call must never block the Web Speech fallback.
    return new Promise(function (resolve, reject) {
      var ctrl = null;
      try { ctrl = new AbortController(); } catch (e) {}
      var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, ms);
      var opts = options || {};
      if (ctrl) opts.signal = ctrl.signal;
      fetch(url, opts).then(function (r) { clearTimeout(timer); resolve(r); }, function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function stopRemote() {
    if (remotePollTimer) { clearTimeout(remotePollTimer); remotePollTimer = null; }
    if (remoteAudio) {
      try { remoteAudio.pause(); } catch (e) {}
      try { remoteAudio.src = ''; } catch (e) {}
      remoteAudio = null;
    }
    if (remoteUrl) { try { URL.revokeObjectURL(remoteUrl); } catch (e) {} remoteUrl = null; }
    speaking = false;
  }
  function tryRemote(text, tk, onEnd, afterState, done) {
    var cfg = remoteConfig();
    if (!cfg) { done(false); return; } // no Supabase config: browser voice
    mascot('thinking');
    var startedAt = Date.now();
    var finished = false; // guards onEnd: remote and fallback never both fire it
    function fail() { if (finished) return; finished = true; stopRemote(); done(false); }
    function ok() { if (finished) return; finished = true; if (onEnd) onEnd(true); done(true); }
    function playBytes(buf) {
      if (finished || tk !== speakToken) return;
      try {
        var blob = new Blob([buf], { type: 'audio/mpeg' });
        remoteUrl = URL.createObjectURL(blob);
        var a = new Audio(remoteUrl);
        remoteAudio = a;
        a.onplay = function () { mascot('speaking'); speaking = true; };
        a.onended = function () { mascot(afterState || 'idle'); speaking = false; ok(); };
        a.onerror = function () { fail(); }; // audio broke: fall back
        // onpause only fires when stopRemote() pauses the audio (the user
        // pressed Stop, or navigation stopped it): a clean stop, like the
        // browser voice's 'canceled' path — restore the button via onEnd.
        a.onpause = function () { if (!finished) { mascot(afterState || 'idle'); speaking = false; ok(); } };
        var p = a.play();
        // play() can reject when the browser blocks audio started long
        // after the tap (first-use voice prep is slow): fall back.
        if (p && p.catch) p.catch(function () { fail(); });
      } catch (e) { fail(); }
    }
    function poll(taskId) {
      if (finished || tk !== speakToken) return;
      if (Date.now() - startedAt > 90000) { fail(); return; } // 90s: fall back
      remotePollTimer = setTimeout(function () {
        if (finished || tk !== speakToken) return;
        fetchWithTimeout(cfg.base + '?task_id=' + encodeURIComponent(taskId), {
          headers: { apikey: cfg.anon, Authorization: 'Bearer ' + cfg.anon }
        }, 10000).then(function (res) {
          if (finished || tk !== speakToken) return;
          var ct = '';
          try { ct = res.headers.get('Content-Type') || ''; } catch (e) {}
          if (ct.indexOf('audio/') === 0) {
            res.arrayBuffer().then(function (buf) { playBytes(buf); }, function () { fail(); });
            return;
          }
          if (!res.ok) { fail(); return; }
          res.json().then(function (data) {
            if (finished || tk !== speakToken) return;
            if (data && data.status === 'processing') { poll(taskId); return; }
            fail(); // anything else is not a voice we can play
          }, function () { fail(); });
        }, function () { fail(); });
      }, 2500);
    }
    fetchWithTimeout(cfg.base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anon, Authorization: 'Bearer ' + cfg.anon },
      body: JSON.stringify({ text: text, speed: rate })
    }, 10000).then(function (res) {
      if (finished || tk !== speakToken) return;
      if (!res.ok) { fail(); return; }
      res.json().then(function (data) {
        if (finished || tk !== speakToken) return;
        if (!data || !data.task_id) { fail(); return; }
        poll(data.task_id);
      }, function () { fail(); });
    }, function () { fail(); });
  }
  var watchdog = null; // fires if a started utterance never ends
  function clearWatchdog() { if (watchdog) { clearTimeout(watchdog); watchdog = null; } }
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
        speaking = false; mascotError();
        if (onEnd) onEnd(false, 'Voice did not start. Try Chrome or Safari. The text below still works.');
        return;
      }
      // One callback, ever, for this utterance. onend, onerror and the
      // watchdog all go through finish(), so a hang can never double-fire.
      var finished = false;
      function finish(ok, msg) {
        if (finished) return; finished = true;
        clearWatchdog();
        speaking = false;
        if (onEnd) onEnd(ok, msg);
      }
      u.onstart = function () { mascot('speaking'); };
      u.onend = function () { mascot(afterState || 'idle'); finish(true); };
      u.onerror = function (ev) {
        // 'canceled' / 'interrupted' means the user pressed Stop, or a new
        // Listen tap replaced this one, or navigation stopped the speech —
        // not a failure, so stay quiet and stay idle.
        if (u._stopped || (ev && (ev.error === 'canceled' || ev.error === 'interrupted'))) { mascot(afterState || 'idle'); finish(true); return; }
        mascotError();
        finish(false, 'Voice did not start. Try Chrome or Safari. The text below still works.');
      };
      currentUtterance = u; speaking = true; mascot('thinking');
      try { synth.speak(u); } catch (e) { mascotError(); finish(false, 'Voice did not start. Try Chrome or Safari. The text below still works.'); return; }
      // Watchdog: if the utterance starts but never ends (no voice
      // progressing, no error), force-stop instead of staying "speaking"
      // forever. Estimate from the text at 150 words/minute, +15s buffer.
      var words = (text || '').trim().split(/\s+/).filter(function (w) { return w; }).length;
      var secs = Math.min(180, Math.max(20, Math.round(words / 150 * 60) + 15));
      clearWatchdog();
      watchdog = setTimeout(function () {
        if (finished || tk !== speakToken) return;
        // Mark finished first so the cancel's own onend/onerror cannot
        // fire a second callback.
        finished = true; clearWatchdog();
        stop(); // cancels the utterance, resets mascot to idle
        if (onEnd) onEnd(false, 'The voice did not finish. Try tapping Listen again, or read the text above.');
      }, secs * 1000);
    }, delay);
  }
  function stop() {
    speakToken++;
    clearWatchdog();
    stopRemote(); // cancels polling + provider audio, if any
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
