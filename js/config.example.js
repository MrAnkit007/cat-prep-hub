// CAT Prep Hub — Supabase config (EXAMPLE ONLY — copy to config.js and fill in)
// DO NOT commit config.js. It is in .gitignore.
// The anon key is safe to expose in a public client (Supabase docs): it is
// protected by Row Level Security, and it is NOT the service_role key.
// NEVER put the service_role key in this file, in the repo, or in the browser.
//
// How to fill this in:
// 1. Create a free project at https://supabase.com/dashboard
// 2. Project Settings > API: copy Project URL and anon public key
// 3. Copy this file to js/config.js and paste those two values, OR
//    paste them once in the app itself: Settings tab > Supabase setup.
//    The app stores them in this browser's localStorage only (per device),
//    never in the repo.
//
// For Vercel / Netlify: set SUPABASE_URL and SUPABASE_ANON_KEY as
// environment variables in the hosting dashboard for future use, and
// paste the same two values into js/config.js in GitHub (anon key only).
// If you add a build step later, read them from process.env instead.

window.CATPREP_CONFIG = {
  SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR-ANON-KEY-HERE"
};
