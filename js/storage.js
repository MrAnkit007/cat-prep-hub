// CAT Prep Hub — storage: Supabase is the source of truth when logged in,
// localStorage (catprep.v1.*) is the offline cache / fallback when logged out
// or offline. Nothing here ever holds a secret; the anon key lives only in
// js/config.js (gitignored) or in this browser's localStorage via Settings.
(function () {
  var P = 'catprep.v1.';
  function lsGet(k, fallback) { try { var v = localStorage.getItem(P + k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } }
  function lsSet(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} }

  // Local state shape (mirrors the Supabase tables in supabase/schema.sql)
  var state = {
    xp: lsGet('xp', 0), streak: lsGet('streak', 0), lastActive: lsGet('lastActive', null),
    modules: lsGet('modules', {}),           // moduleId -> {completed, mastery, best}
    mistakes: lsGet('mistakes', []),         // {q, module, correct, mine, reviewed}
    flashcards: lsGet('flashcards', {}),     // cardId -> {ease, due, reviews}
    videos: lsGet('videos', {}),             // moduleId -> true
    pomodoros: lsGet('pomodoros', []),       // {minutes, mode, at}
    quests: lsGet('quests', {}),             // date -> [questId]
    learnerDeadlines: lsGet('learnerDeadlines', [])
  };
  function saveLocal() {
    lsSet('xp', state.xp); lsSet('streak', state.streak); lsSet('lastActive', state.lastActive);
    lsSet('modules', state.modules); lsSet('mistakes', state.mistakes);
    lsSet('flashcards', state.flashcards); lsSet('videos', state.videos);
    lsSet('pomodoros', state.pomodoros); lsSet('quests', state.quests);
    lsSet('learnerDeadlines', state.learnerDeadlines);
  }
  function todayStr() { return new Date().toISOString().slice(0, 10); }
  function touchDay() {
    var t = todayStr();
    if (state.lastActive !== t) {
      var y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      state.streak = (state.lastActive === y) ? state.streak + 1 : 1;
      state.lastActive = t; saveLocal(); syncProgress();
    }
  }
  function addXp(n, reason, refId) {
    var streakBefore = state.streak;
    state.xp += n; touchDay(); saveLocal();
    // Streak milestone: first XP of a new day raised the streak.
    if (state.streak > streakBefore) {
      if (window.CatFeedback) { try { window.CatFeedback.streak(state.streak); } catch (e) {} }
      if (window.CatMascot) { try { window.CatMascot.flash('celebrating', 2500); } catch (e) {} }
    }
    if (window.CatSupabase) { var c = window.CatSupabase.getClient(); if (c) { c.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) return;
      c.from('xp_events').insert({ user_id: u.id, amount: n, reason: reason, ref_id: refId || null });
      syncProgress();
    }); } }
    // Refresh Home stats only when Home is the tab on screen. Before this
    // fix addXp() always called renderHome(), which replaced the whole
    // main view — so a correct quiz/mock answer (which awards XP) wiped
    // the quiz screen and any answer animation before it could be seen.
    // Callers on other tabs re-render their own view after addXp().
    var homeBtn = (typeof document !== 'undefined') ? document.querySelector('#tabs button[data-tab="home"].active') : null;
    if (homeBtn && window.CatApp && window.CatApp.renderHome) window.CatApp.renderHome();
  }
  async function syncProgress() {
    try {
      var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      await c.from('progress').upsert({ user_id: u.id, xp: state.xp, streak_days: state.streak, last_active_date: state.lastActive, level: 1 + Math.floor(state.xp / 200), updated_at: new Date().toISOString() });
      await c.from('profiles').upsert({ id: u.id, email: u.email, updated_at: new Date().toISOString() });
    } catch (e) { /* offline: local cache is the fallback, sync on next save */ }
  }
  async function pullFromSupabase() {
    try {
      var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return false;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return false;
      var p = await c.from('progress').select('*').eq('user_id', u.id).single();
      if (p.data) { state.xp = p.data.xp || 0; state.streak = p.data.streak_days || 0; state.lastActive = p.data.last_active_date; }
      var m = await c.from('module_progress').select('*').eq('user_id', u.id);
      if (m.data) m.data.forEach(function (row) { state.modules[row.module_id] = { completed: row.completed, mastery: row.mastery || 0, best: row.best_quiz_score }; });
      var mk = await c.from('mistakes').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(100);
      if (mk.data) state.mistakes = mk.data.map(function (row) { return { q: row.question, module: row.module_id, correct: row.correct_answer, mine: row.user_answer, reviewed: row.reviewed }; });
      var v = await c.from('video_watches').select('*').eq('user_id', u.id);
      if (v.data) v.data.forEach(function (row) { state.videos[row.module_id] = true; });
      saveLocal(); return true;
    } catch (e) { return false; }
  }
  async function saveModule(moduleId, patch) {
    state.modules[moduleId] = Object.assign({}, state.modules[moduleId] || {}, patch); saveLocal();
    try {
      var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      await c.from('module_progress').upsert({ user_id: u.id, module_id: moduleId, completed: !!state.modules[moduleId].completed, mastery: state.modules[moduleId].mastery || 0, best_quiz_score: state.modules[moduleId].best || null, updated_at: new Date().toISOString() });
    } catch (e) {}
  }
  async function saveMistake(m) {
    state.mistakes.unshift(m); saveLocal();
    try { var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      await c.from('mistakes').insert({ user_id: u.id, question: m.q, module_id: m.module || null, correct_answer: m.correct || null, user_answer: m.mine || null });
    } catch (e) {}
  }
  async function saveVideoWatch(moduleId, url) {
    state.videos[moduleId] = true; saveLocal();
    try { var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      await c.from('video_watches').upsert({ user_id: u.id, module_id: moduleId, video_url: url || null }, { onConflict: 'user_id,module_id,video_url' });
    } catch (e) {}
  }
  async function savePomodoro(minutes, mode, moduleId) {
    state.pomodoros.push({ minutes: minutes, mode: mode, at: new Date().toISOString() }); saveLocal();
    try { var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      await c.from('pomodoro_logs').insert({ user_id: u.id, minutes: minutes, mode: mode, module_id: moduleId || null });
    } catch (e) {}
  }
  async function saveAttempt(kind, row) {
    try { var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return;
      var r = await c.auth.getUser(); var u = r.data && r.data.user; if (!u) return;
      if (kind === 'quiz') await c.from('quiz_attempts').insert({ user_id: u.id, module_id: row.module_id, score: row.score, total: row.total });
      if (kind === 'mock') await c.from('mock_attempts').insert({ user_id: u.id, mock_id: row.mock_id, mock_type: row.mock_type, score: row.score, total: row.total, correct: row.correct, wrong: row.wrong, unattempted: row.unattempted, time_seconds: row.time_seconds || null });
    } catch (e) {}
  }
  async function fetchOfficialDeadlines() {
    // Supabase is the source of truth when logged in; otherwise use js/data.js.
    try { var c = window.CatSupabase && window.CatSupabase.getClient(); if (!c) return null;
      var r = await c.from('official_deadlines').select('*').order('updated_at', { ascending: true });
      if (r.data && r.data.length) return r.data.map(function (d) { return { id: d.id, exam: d.exam, event: d.event, date: d.date_text, estimate: d.is_estimate, source: d.source, url: d.source_url, lastChecked: d.last_checked }; });
      return null;
    } catch (e) { return null; }
  }
  function exportJSON() {
    return JSON.stringify({ app: 'cat-prep-hub', version: 1, exportedAt: new Date().toISOString(), state: state }, null, 2);
  }
  function importJSON(text) {
    try { var d = JSON.parse(text); if (!d.state) return false;
      state = Object.assign(state, d.state); saveLocal(); syncProgress(); return true;
    } catch (e) { return false; }
  }
  window.CatStore = {
    state: state, saveLocal: saveLocal, addXp: addXp, touchDay: touchDay,
    syncProgress: syncProgress, pullFromSupabase: pullFromSupabase,
    saveModule: saveModule, saveMistake: saveMistake, saveVideoWatch: saveVideoWatch,
    savePomodoro: savePomodoro, saveAttempt: saveAttempt,
    fetchOfficialDeadlines: fetchOfficialDeadlines, exportJSON: exportJSON, importJSON: importJSON
  };
})();
