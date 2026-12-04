// CAT Prep Hub — text-to-speech proxy (Supabase Edge Function).
//
// The browser never sees the provider key: it lives in the function secret
// ELEVENLABSOFFICIAL_API_KEY (set in Supabase Dashboard > Edge Functions >
// Secrets, or via the Management API — never in the repo or the client).
//
// Two-step design, because Edge Function invocations must stay short —
// the function never polls inside one invocation:
//   POST /tts  {text, speed?}            -> {task_id}
//   GET  /tts?task_id=<id>               -> {status:"processing"}
//                                         or the MP3 bytes (audio/mpeg)
// The audio URL from the provider is fetched server-side and the bytes
// are returned; the URL itself is never handed to the browser (it
// contains a private email address in its path).
//
// Limits: input capped at 500 characters (the provider bills per
// character, and the anon key is public by design — the cap is the
// protection). verify_jwt=false, so the hub calls it with the public
// anon key; the provider's own credit balance is the other guard.
//
// CORS: only the live site, its preview alias, and localhost for dev.
const PROVIDER = "https://elevenlabsofficial.com";
const VOICE_ID = "EL:Hh0rE70WfnSFN80K8uJC";
const MAX_CHARS = 500;
// The provider's Cloudflare blocks the default fetch User-Agent, so
// send a browser-like one (same fix as the eleven.py helper).
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const ALLOWED_ORIGINS = [
  "https://cat-prep-hub-three.vercel.app",
  "https://cat-prep-hub-mrankit007s-projects.vercel.app",
  "http://localhost:3000",
];

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = ALLOWED_ORIGINS.includes(origin)
    ? origin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
}

function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

function providerHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${Deno.env.get("ELEVENLABSOFFICIAL_API_KEY") ?? ""}`,
    "User-Agent": UA,
    "Accept": "application/json",
  };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  const key = Deno.env.get("ELEVENLABSOFFICIAL_API_KEY");
  if (!key) {
    return json(req, 500, { error: "voice service is not set up yet" });
  }

  try {
    if (req.method === "POST") {
      const body = await req.json().catch(() => null);
      const text =
        typeof body?.text === "string" ? body.text.trim() : "";
      const speed =
        typeof body?.speed === "number" && body.speed > 0 && body.speed <= 2
          ? body.speed
          : 1;
      if (!text) return json(req, 400, { error: "text is required" });
      if (text.length > MAX_CHARS) {
        return json(req, 400, {
          error: "text is too long (max 500 characters)",
        });
      }
      const res = await fetch(`${PROVIDER}/v1/tts`, {
        method: "POST",
        headers: providerHeaders(),
        body: JSON.stringify({
          input: text,
          voice_id: VOICE_ID,
          engine: "el",
          speed,
          async: true,
        }),
      });
      if (!res.ok) return json(req, 502, { error: "voice service failed" });
      const data = await res.json().catch(() => null);
      if (!data?.task_id) {
        return json(req, 502, { error: "voice service failed" });
      }
      return json(req, 200, { task_id: data.task_id });
    }

    if (req.method === "GET") {
      const taskId =
        new URL(req.url).searchParams.get("task_id") ?? "";
      if (!taskId) {
        return json(req, 400, { error: "task_id is required" });
      }
      const res = await fetch(
        `${PROVIDER}/v1/tts/result/${encodeURIComponent(taskId)}`,
        { headers: providerHeaders() },
      );
      if (!res.ok) return json(req, 502, { error: "voice service failed" });
      const data = await res.json().catch(() => null);
      if (!data) return json(req, 502, { error: "voice service failed" });
      if (data.status === "processing" || data.status === "queued") {
        return json(req, 200, { status: "processing" });
      }
      if (data.status === "completed" && data.audio_url) {
        // Fetch the MP3 server-side and return the bytes. Never hand
        // the provider's audio URL to the browser.
        const audio = await fetch(data.audio_url, {
          headers: { "User-Agent": UA },
        });
        if (!audio.ok) {
          return json(req, 502, { error: "voice service failed" });
        }
        const bytes = await audio.arrayBuffer();
        return new Response(bytes, {
          headers: {
            ...corsHeaders(req),
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      }
      return json(req, 502, { error: "voice service failed" });
    }

    return json(req, 405, { error: "method not allowed" });
  } catch (_e) {
    return json(req, 502, { error: "voice service failed" });
  }
});
