# Edge Function `tts` — Kuki's voice

Proxy between the CAT Prep Hub and the voice provider
(elevenlabsofficial.com). The browser never sees the provider key.

## How it works

Two steps — the function never polls inside one invocation:

1. `POST https://<project-ref>.supabase.co/functions/v1/tts`
   `{ "text": "...", "speed": 1 }` → `{ "task_id": "ak_..." }`
   Input is capped at 500 characters (400 if longer).
2. `GET https://<project-ref>.supabase.co/functions/v1/tts?task_id=ak_...`
   → `{ "status": "processing" }` while the provider is still working,
   or the MP3 bytes (`audio/mpeg`) once it is done.

The hub (js/tutor.js) tries this first and falls back to the browser's
own voice on any failure, so the function can be down and Kuki still talks.

## Deploy

Requires the Supabase CLI (`supabase login` first):

```sh
cd cat-prep-hub
supabase functions deploy tts --project-ref uekpckxdtwvnljlnhljf --no-verify-jwt
```

Or via the Supabase Management API — one call (creates the function
if it does not exist, updates it if it does):

```sh
curl -X POST "https://api.supabase.com/v1/projects/uekpckxdtwvnljlnhljf/functions/deploy?slug=tts" \
  -H "Authorization: Bearer $SUPABASE_PAT" \
  -F 'metadata={ "entrypoint_path": "index.ts", "name": "tts", "verify_jwt": false }' \
  -F "file=@supabase/functions/tts/index.ts"
```

The helper `~/workspace/custom-connectors/custom.supabase/bin/supabase.py`
has the same call as `functions-deploy <ref> <slug> <file...>`.

## Secret (the one thing that is NOT in this repo)

Set the function secret `ELEVENLABSOFFICIAL_API_KEY` to the provider key
(the user re-enters it via secure entry — it is never pasted in chat,
never committed, never readable by any agent):

```sh
supabase secrets set ELEVENLABSOFFICIAL_API_KEY=<key> --project-ref uekpckxdtwvnljlnhljf
```

Until the secret exists the function answers every call with
`500 { "error": "voice service is not set up yet" }` and the hub
falls back to the browser voice — nothing breaks, Kuki just uses the
built-in voice.

## Notes

- Voice: `EL:Hh0rE70WfnSFN80K8uJC`, engine `el`. First use of a voice
  takes ~60–90s (the provider prepares it); later uses are faster.
  The hub polls every 2.5s for up to 90s, then falls back.
- The provider's audio URL is fetched server-side and only the MP3
  bytes are returned — the URL itself contains a private email address
  and must never reach the browser.
- CORS allows only the live site, its preview alias, and localhost.
- The 500-character cap is the abuse guard: the anon key is public
  by design, and `verify_jwt=false` is deliberate so the hub can call
  the function without a signed-in session.
