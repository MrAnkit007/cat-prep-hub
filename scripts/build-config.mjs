// Vercel build step: generate js/config.js from Vercel env vars.
// The Supabase publishable key is NEVER committed to git.
// Vercel env vars (production + preview):
//   NEXT_PUBLIC_SUPABASE_URL
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
// Fallbacks (older names) are accepted so local .env files still work.
// Run by Vercel via vercel.json buildCommand. Fails the build if the
// vars are missing, so a deploy can never go live unconfigured.
import { writeFileSync } from 'node:fs';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error('build-config: missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  process.exit(1);
}
if (key.startsWith('sb_secret_') || key.includes('service_role')) {
  console.error('build-config: refusing to write a secret/service_role key into the client bundle');
  process.exit(1);
}

const out = `// CAT Prep Hub — Supabase config, generated at Vercel build time from env vars.
// The publishable / anon key is safe to expose in a public client
// (Supabase docs): it is protected by Row Level Security, and it is
// NOT the service_role key. NEVER put the service_role key here.
window.CATPREP_CONFIG = {
  SUPABASE_URL: ${JSON.stringify(url)},
  SUPABASE_ANON_KEY: ${JSON.stringify(key)}
};
`;

writeFileSync(new URL('../js/config.js', import.meta.url), out);
console.log('build-config: wrote js/config.js from env vars');
