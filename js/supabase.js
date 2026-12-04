// CAT Prep Hub — Supabase client wrapper (no build step, CDN client)
// Uses only SUPABASE_URL + SUPABASE_ANON_KEY. The service_role key must
// NEVER appear here, in the repo, or in the browser.
// Config resolution, in order:
//  1. window.CATPREP_CONFIG (js/config.js, gitignored, copy of config.example.js)
//  2. localStorage catprep.v1.supabase_config (pasted once in Settings tab)
//  3. placeholder -> app runs in offline / demo mode (localStorage only)
// Auth: email + password, and magic link (passwordless email link).
// All data access goes through the tables in supabase/schema.sql with RLS:
// a user can only read/write rows where user_id = auth.uid().
(function () {
  var LS_KEY = 'catprep.v1.supabase_config';
  var client = null;
  var config = null;

  function readConfig() {
    var c = null;
    if (window.CATPREP_CONFIG && window.CATPREP_CONFIG.SUPABASE_URL &&
        window.CATPREP_CONFIG.SUPABASE_URL.indexOf('YOUR-PROJECT') !== 0) {
      c = window.CATPREP_CONFIG;
    }
    try {
      var saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      if (saved && saved.SUPABASE_URL && saved.SUPABASE_ANON_KEY) c = saved;
    } catch (e) { /* ignore corrupt saved config */ }
    return c;
  }

  function saveConfig(url, anonKey) {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey })); } catch (e) {}
    config = { SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey };
    client = null;
    init();
  }

  function init() {
    config = readConfig();
    if (!config) { client = null; return null; }
    if (!window.supabase || !window.supabase.createClient) { client = null; return null; }
    try {
      client = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
    } catch (e) { client = null; }
    return client;
  }

  function isConfigured() { return !!readConfig(); }
  function getClient() { if (!client) init(); return client; }
  async function getUser() {
    var c = getClient(); if (!c) return null;
    var r = await c.auth.getUser(); return r.data ? r.data.user : null;
  }
  async function signUp(email, password) {
    var c = getClient(); if (!c) throw new Error('Supabase is not set up yet. Add your URL and anon key in Settings.');
    // Explicit redirect to the live site: Supabase's Site URL was
    // localhost:3000 by default, which broke confirmation links on a phone.
    return await c.auth.signUp({ email: email, password: password, options: { emailRedirectTo: window.location.origin } });
  }
  async function signIn(email, password) {
    var c = getClient(); if (!c) throw new Error('Supabase is not set up yet. Add your URL and anon key in Settings.');
    return await c.auth.signInWithPassword({ email: email, password: password });
  }
  async function sendMagicLink(email) {
    var c = getClient(); if (!c) throw new Error('Supabase is not set up yet.');
    return await c.auth.signInWithOtp({ email: email, options: { emailRedirectTo: window.location.origin } });
  }
  async function signOut() {
    var c = getClient(); if (c) await c.auth.signOut();
  }
  function onAuthChange(cb) {
    var c = getClient(); if (!c) return;
    c.auth.onAuthStateChange(function (_event, session) { cb(session ? session.user : null); });
  }

  window.CatSupabase = {
    init: init, isConfigured: isConfigured, getClient: getClient, getUser: getUser,
    signUp: signUp, signIn: signIn, sendMagicLink: sendMagicLink, signOut: signOut,
    onAuthChange: onAuthChange, saveConfig: saveConfig, readConfig: readConfig
  };
})();
