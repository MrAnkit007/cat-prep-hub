# CAT Prep Hub — Akash (CAT 2027)

All-in-one free CAT preparation hub for Akash in Guwahati: Start Here guide
(what CAT is, how to prepare, motivation, time management), 36 modules with
best-video cards, 5 full mocks + 10 PYQ-pattern papers + 9 sectional mocks,
revision (flashcards, Mistake Book, formula sheets), Pomodoro, XP / streaks /
quests, 18 colleges, 16 deadlines, and a resources library.

**Login + database + daily auto-refresh are built in, via Supabase.**
Progress syncs across phone and laptop when logged in. Offline, progress is
saved on the device (localStorage) and syncs later.

> **Voice:** the tutor (Kuki) uses the browser Web Speech API
> only — Speak / pause / replay, 0.75× / 1× / 1.25×, en-IN preferred.
> No API key, no ElevenLabs. Voice did **not** work reliably inside Muse,
> so test Speak in a normal browser (Chrome / Edge). If speech is
> unavailable the app shows a fallback and text + visuals still work.

## Mascot — Kuki is now Wobnimo Mochi

The tutor is called Kuki, but the visual character is no longer the static
hornbill SVG. It is **Mochi, from Wobnimo** (MIT licence,
https://github.com/Pouryaak/wobnimo, 87 stars, 2026-10-23). Mochi is the
character used in Wobnimo's own README example, so its id is confirmed in
version 0.2. It is a friendly rounded jelly with a sprout, recoloured to
the hub's Duolingo green (#58cc02).

- CDN, no build, no key: `<script type="module" src="https://cdn.jsdelivr.net/npm/wobnimo@0.2/dist/wobnimo.js"></script>` and `<wobnimo-mascot character="mochi" state="idle">`, in `index.html`, the Home card and each lesson card. Controller in `js/mascot.js` (`window.CatMascot`), ~25 KB gzipped engine, zero dependencies, WebGL2.
- States wired: `speaking` on Web Speech `onstart`, `idle` on `onend`; `thinking` while a lesson is being prepared; `listening` while the learner types in a field; `celebrating` on a correct quiz/mock answer, quest claim, video watched, module mastery (80%+) and Pomodoro finish; `sad` on a wrong answer (with encouraging text, never mocking); `error` if speech or WebGL2 is unavailable. A "Test Kuki" row on Home previews Idle / Speaking / Celebrating / Sad / Thinking.
- Honest limit: `speaking` is a looped state, not true phoneme lip-sync. Web Speech gives `onstart` / `onend` only, no audio stream to analyse.
- Fallback: if the Wobnimo CDN fails to load, or WebGL2 is unavailable, `js/mascot.js` hides the `<wobnimo-mascot>` elements and shows the old static `assets/kuki.svg` instead (kept on disk, not deleted). The tutor still works with text + Web Speech.

> **PYQ-pattern papers** use ORIGINAL questions in the real papers'
> pattern. They are **NOT** actual copyrighted CAT papers. Real PYQ
> solutions: 2IIM / ExamOven (Resources tab).

> **CAT 2027 dates are ESTIMATES** until IIMCAT announces them.
> Official site: https://iimcat.ac.in

## Animations & sound — interesting, not irritating, not unreal

Restraint is the rule. Small feedback per answer, big celebration only
for lesson / mock / level-up / streak milestone. No confetti on every
correct answer in a 68-question mock, no fanfare per answer, no
animated card on every tab, no flashing, no persistent animated
background.

- Sounds (`js/feedback.js`, `window.CatFeedback`, ~150 lines, no audio
  files, no key, no library): synthesised in code with the Web Audio API
  (OscillatorNode + GainNode). One consistent set of soft sine/triangle
  tones, every effect <1s, most <0.5s, master volume 0.5, quiet by
  default. `click` soft pop <0.15s (primary buttons only);
  `correct` bright C-E-G chime ~0.42s; `wrong` soft low descending tone
  ~0.3s, never a harsh buzz; `xp` single coin ping; `streak(n)`
  escalating notes, more notes = higher streak, capped at 5;
  `levelUp` C-E-G-C fanfare ~0.8s; `questComplete` sparkle arpeggio
  ~0.4s; `pomodoroDone` bell ding ~0.5s.
- Confetti: canvas-confetti 1.9.4, **ISC licence**, CDN
  `https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.4/dist/confetti.browser.min.js`
  (~4-6 KB gz). `burstSmall` 40 particles, colours #58cc02/#1cb0f6/#ffc800,
  spread 70; `burstBig` 150 particles + side cannons, only for mock
  finish / level-up. If the CDN fails, sounds still work and nothing
  throws.
- Wiring: correct quiz answer — chime + small burst + Mochi celebrating
  (260ms bounce so it is seen before moving on); correct mock answer —
  chime only, no confetti in a 68-question mock; wrong answer — soft
  tone only, no confetti, Mochi sad; video watched / flashcard — coin
  ping + "+XP" toast; quest claim — sparkle + small burst; module
  mastery 80%+ — sparkle + small burst, or fanfare + big burst if that
  XP crossed a level; mock finish — fanfare + big burst; Pomodoro focus
  finish — bell + small burst; streak raised (first XP of a new day) —
  escalating notes.
- CSS (`css/style.css`, hand-written, Duolingo easings only, no new
  library): correct-answer bounce `cubic-bezier(.34,1.56,.64,1)`,
  wrong-answer small shake, XP toast float-up fade, level-up modal
  zoom-in. All 200-300ms.
- Mute: header Sound button (next to the theme button) and a Sound row
  in Settings, both calling `CatFeedback.toggleMute()`. Persisted in
  localStorage `catprep.v1.sound_muted`, default sound ON but quiet.
  Audio unlocks only on the first user gesture (click/tap), never on
  page load. Nothing plays on page load.
- Reduced motion: `prefers-reduced-motion: reduce` disables confetti
  (also via confetti's `disableForReducedMotion`) and the CSS animations,
  leaving only a simple fade.

## Icons — no emojis, no API, no key

All icons in the app are **inline SVG in the Lucide style** (24×24,
stroke `currentColor`, stroke-width 2, round caps/joins), defined in
`js/icons.js` and used with `window.CatIcons.icon('home')` etc. They work
offline — no icon CDN, API or key is needed. (An optional Lucide CDN load
was deliberately **not** added, so the app never depends on the network
for its icons.)

Attribution: **Lucide** (https://lucide.dev), MIT licence. Note: the
lucide.dev raw SVG files could not be fetched in this session
(raw.githubusercontent.com returned 404 / timed out), so the paths in
`js/icons.js` are hand-drawn equivalents in Lucide's format, not verbatim
copies of the upstream files. If you want the exact upstream SVGs later,
check https://lucide.dev/icons and replace the paths in `js/icons.js`.

No emoji is used anywhere in the UI. Mathematical symbols in formulas
(↔, √, ≥, −, →, ∪, ∩) are kept — they are maths notation, not emojis.

## Run it locally

No build step, no `package.json`, plain HTML/CSS/JS only.

```bash
# Option 1 — just open it
open index.html            # double-click index.html in a file browser

# Option 2 — local server (better, Supabase + speech work best over http)
python3 -m http.server 8000
# then open http://localhost:8000
```

## 1. Supabase setup (free, ~10 minutes — Akash creates this)

1. Go to https://supabase.com/dashboard → New project → name it
   `cat-prep-hub` → pick a region near India (Mumbai if offered) →
   set a strong database password (save it in a password manager, never
   in this repo) → Create.
2. In the project: **SQL Editor → New query → paste the whole file
   `supabase/schema.sql` → Run.** This creates 13 tables
   (`profiles`, `progress`, `module_progress`, `xp_events`,
   `pomodoro_logs`, `quiz_attempts`, `mock_attempts`, `mistakes`,
   `flashcards`, `video_watches`, `quest_claims`,
   `official_deadlines`, `learner_deadlines`) with Row Level Security:
   a user can only read/write rows where `user_id = auth.uid()`.
   `official_deadlines` is public-read only — learners cannot write it.
3. **Authentication → Providers → Email**: make sure Email is enabled.
   (Magic link uses the same Email provider.)
4. **Project Settings → API**: copy **Project URL** and the **anon
   public key**. These are the only two values the app needs.
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_ANON_KEY` = anon public key
   - **NEVER copy the `service_role` key anywhere in this app or repo.**
     It bypasses RLS. It is only used, if ever, as a GitHub Actions
     secret for the daily refresh (see below).

## 2. Tell the app your Supabase values (no secret in the repo)

Pick **one** of these:

- **Easiest:** open the app → Settings tab → paste URL + anon key →
  Save. Stored in that browser's localStorage only, per device.
- **Or:** copy `js/config.example.js` to `js/config.js` and fill it in.
  `config.js` is in `.gitignore` — it is never committed.
- **Or for hosting:** set `SUPABASE_URL` / `SUPABASE_ANON_KEY` as
  environment variables in the Vercel / Netlify dashboard (see §4).
  Note: a no-build static site cannot read hosting env vars at runtime,
  so also paste the anon key in Settings (first option) — the anon key
  is public-safe, protected by RLS.

Then: open the app → **Sign up** with email + password (or magic link) →
log in. Your progress now syncs via Supabase.

## 3. Push to GitHub

```bash
git init
git add .
git commit -m "CAT Prep Hub: Supabase login + DB, 36 modules, mocks, daily refresh"
git branch -M main
git remote add origin https://github.com/<username>/cat-prep-hub.git
git push -u origin main
```

**Never commit:** `js/config.js`, `.env`, any key / token / password.
The repo is public by default for the free hosting below — check
`.gitignore` before every push.

## 4. Deploy on Vercel (recommended) or Netlify

### Vercel (default — best for frequent updates)
1. https://vercel.com → sign up with GitHub → Add New → Project →
   Import `cat-prep-hub`.
2. **Framework Preset: Other** • **Build Command:** *(blank)* •
   **Output Directory:** `.` • **Install Command:** *(blank)* → Deploy.
3. Live in ~2–3 min at `<project>.vercel.app`. Every `git push` to
   `main` auto-redeploys. Free Hobby: 100 GB transfer/month, 100
   deploys/day, personal / non-commercial only.

### Netlify (alternative — allows commercial use)
1. https://app.netlify.com → sign up with GitHub → Add new project →
   Import `cat-prep-hub`.
2. **Branch:** `main` • **Build command:** *(blank)* •
   **Publish directory:** `.` → Deploy. See `netlify.toml`.
3. Free: 300 credits/month (a deploy costs 15 credits — about 20
   deploys/month), 100 form submissions/month.

## 5. Daily auto-refresh (exam dates) — GitHub Actions (chosen)

**Method chosen: GitHub Actions, not a Supabase Edge Function.**
Scraping iimcat.ac.in from an Edge Function is fragile (JS-heavy site,
no official API, dates change once a year). A daily Action is simpler,
visible in the repo, and free.

- Workflow: `.github/workflows/daily-refresh.yml`
- Runs daily at **02:20 UTC = 07:50 IST**, and on manual dispatch.
- Script: `scripts/refresh-dates.mjs` (Node, no dependencies).
  It fetches https://iimcat.ac.in, looks for a confirmed CAT 2027
  announcement, and **only** updates `js/data.js` + the Supabase
  `official_deadlines` table when a confirmed official date is found.
  It never touches `learner_deadlines` — dates Akash edited himself
  are never overwritten. The app shows source + last-checked date.
- If the script finds nothing new, it commits nothing.
- To update Supabase from the Action, add two **GitHub repository
  secrets** (Settings → Secrets → Actions, never in code):
  `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (service_role only
  here, as an Actions secret — never in the repo, never in the app).
  Without those secrets the Action still updates `js/data.js`, and the
  next Vercel deploy picks it up.
- The app prefers Supabase `official_deadlines` when logged in, so a
  DB update shows without a redeploy; otherwise it uses `js/data.js`.

## What is kept / lost vs the Muse dashboard

Kept: all content, videos, mocks, revision, Pomodoro, XP/streaks,
dark/light, Kuki tutor (Web Speech). Lost: the Muse database (progress
now lives in Supabase instead — start fresh, export/import JSON in
Settings to move progress), the Muse daily cron (replaced by GitHub
Actions), no server AI tutor (explanations are pre-written in the app).

## File structure

```
cat-prep-hub/
├── index.html                  # app shell + login screen
├── css/style.css
├── js/
│   ├── icons.js                # inline SVG icons, Lucide style (MIT) — no CDN, no key
│   ├── data.js                 # ALL content: modules, videos, questions, colleges, dates, resources, flashcards, mocks
│   ├── app.js                  # tabs, quizzes, mocks, Pomodoro, XP
│   ├── mascot.js               # Wobnimo Mochi mascot controller + fallback
│   ├── tutor.js                # Kuki + Web Speech API only
│   ├── storage.js              # Supabase-first storage, localStorage cache
│   ├── supabase.js             # Supabase Auth client (anon key only)
│   └── config.example.js       # copy to config.js (gitignored) — never commit the real one
├── supabase/schema.sql         # 12 tables + RLS + seed deadlines
├── scripts/refresh-dates.mjs   # daily refresh script (GitHub Actions)
├── .github/workflows/daily-refresh.yml
├── assets/kuki.svg           # fallback image only, kept on disk
├── .env.example  .gitignore  netlify.toml  vercel.json
└── README.md
```

## Honest gaps

- Akash must still create the Supabase project, run `schema.sql`,
  and paste the anon key into the app / Vercel — I cannot create
  accounts or projects for him.
- Voice quality depends on the device's built-in voices; en-IN may
  not exist on every phone — the app falls back to any English voice.
- The daily refresh can only *detect* an official CAT 2027 date if
  iimcat.ac.in publishes it in fetchable text; if the site blocks the
  fetch, the Action logs it and dates stay as estimates — check the
  Actions tab.
- Progress syncs only when logged in and online; offline work is
  cached locally and syncs on the next save.

## Auth screen, sounds, design polish, PWA (4 Dec 2026)

- **Auth:** one mode at a time — Log in / Sign up / Magic link tabs above the
  form. Magic link shows email only (no password field); Sign up shows
  confirm-password and errors if the two do not match; one big status area
  (info / success / error) names the email; the submit button shows its
  own progress ("Sending your link…") and disables while in flight.
  `authAction(kind)` in js/app.js keeps kinds login/signup/magic.
- **Sounds:** every action has its own sound in js/feedback.js (Web Audio
  only, no files, all <1s, master 0.5): tab tick, primary tap, correct
  chime, wrong low tone, XP ping, quest sparkle, module-mastered warm
  chord, level-up fanfare, mock-finished fanfare + closing note, streak
  escalating notes, Pomodoro bell, video-watched note, auth-success
  two-note chime, auth-error soft double-tap. Mute + reduced-motion +
  gesture unlock unchanged.
- **Design:** Duolingo tokens from the GitHub specs (ricocc
  rico-ui-ux-themes duolingo DESIGN.md and ricocc brands-design-md
  duolingo DESIGN.md): Nunito 700/800, 8px spacing scale, 16px button
  radius, 48px buttons, 3D shadow 0 4px 0 #46A302, secondary = outlined
  green-dark text (never grey), disabled = flat grey, focus = green
  border + green ring. Desktop: 960px column, top nav at >=1024px.
  Mobile: bottom tab bar, 44px+ touch targets, tables scroll in-card.
- **PWA:** manifest.webmanifest (CAT Prep Hub, standalone, theme #58cc02),
  icons generated locally with PIL from assets/kuki.svg (192/512 any +
  maskable, 180 apple-touch). sw.js (cache cat-prep-hub-v1) caches the
  app shell only — Supabase and js/config.js are never cached, so login
  still works and offline falls back to localStorage mode. Install-prompt
  behaviour can only be verified in a live browser.
