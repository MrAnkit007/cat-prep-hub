// CAT Prep Hub — daily exam-dates refresh (GitHub Actions, Node, no deps)
// Chosen over a Supabase Edge Function: iimcat.ac.in has no official API
// and is JS-heavy, so scraping from an Edge Function is fragile. This
// script only updates dates when it finds a CONFIRMED official date in
// fetchable text. It never touches learner_deadlines — learner-edited
// dates are never overwritten. If nothing is confirmed, it changes nothing.
// Usage in Actions: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY as secrets
// (service_role only here, never in the repo/app). Without them it still
// updates js/data.js, and the next Vercel deploy picks it up.
import { readFileSync, writeFileSync } from 'node:fs';

const OFFICIAL = 'https://iimcat.ac.in';
const today = new Date().toISOString().slice(0, 10);

async function fetchText(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'CAT-Prep-Hub-daily-refresh' } });
    if (!r.ok) { console.log(`fetch ${url}: HTTP ${r.status}`); return ''; }
    return await r.text();
  } catch (e) { console.log(`fetch ${url} failed: ${e.message}`); return ''; }
}

// Look for a clear "CAT 2027" + a date pattern in the official page text.
// This is intentionally conservative: a vague mention does not update a date.
function findConfirmedDate(text) {
  if (!/CAT\s*2027/i.test(text)) return null;
  const m = text.match(/(?:exam|examination)[^<]{0,120}?(2[0-9]\s*(?:November|December)\s*2027|November\s*2[0-9],?\s*2027)/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}

async function upsertSupabase(dateText) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.log('No Supabase secrets in Actions — skipping DB upsert (js/data.js still updated).'); return; }
  try {
    const r = await fetch(`${url}/rest/v1/official_deadlines?id=eq.cat2027-exam`, {
      method: 'PATCH',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ date_text: dateText, is_estimate: false, source: 'iimcat.ac.in (confirmed by daily refresh)', last_checked: new Date().toISOString() }),
    });
    console.log('Supabase upsert:', r.status);
  } catch (e) { console.log('Supabase upsert failed:', e.message); }
}

const text = await fetchText(OFFICIAL);
const confirmed = findConfirmedDate(text);
if (!confirmed) {
  console.log(`[${today}] No confirmed CAT 2027 exam date found on ${OFFICIAL}. Dates stay as estimates.`);
  // Still record the check in data.js metadata if the file exists.
  try {
    const p = 'js/data.js';
    const src = readFileSync(p, 'utf8');
    if (!src.includes(`lastChecked: '${today}'`)) {
      writeFileSync(p, src.replace(/lastChecked: '[^']*'/, `lastChecked: '${today}'`));
      console.log('Updated lastChecked to', today);
    }
  } catch (e) { console.log('Could not update lastChecked:', e.message); }
  process.exit(0);
}

console.log(`[${today}] Confirmed CAT 2027 date found:`, confirmed);
try {
  const p = 'js/data.js';
  const src = readFileSync(p, 'utf8');
  const next = src.replace(/date:'Sunday 28 November 2027'/, `date:'${confirmed}'`);
  writeFileSync(p, next);
  console.log('Updated js/data.js exam date.');
} catch (e) { console.log('Could not update js/data.js:', e.message); }
await upsertSupabase(confirmed);
