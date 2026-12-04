# CAT Prep Hub — Akash (CAT 2027)

All-in-one CAT preparation hub for Akash in Guwahati: a Learn path of
36 lessons with videos, practice questions and a speaking tutor, 5 full
mocks + 10 past-paper-pattern papers + 9 sectional mocks, revision
(flashcards, Mistake Book, formula sheets), a focus timer, 18 colleges,
16 exam dates, and a resources library.

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step. Static
files deploy as-is; progress is stored on the device and in the
database when signed in.

- Maths: KaTeX from CDN, with a plain-text fallback in `js/math.js`
  if it fails to load. Every formula goes through `CatMath.renderMath`
  / `CatMath.formula` — never raw `$...$` on screen.
- Mascot: the tutor character is Kuki. Animated when available, static
  picture (`assets/kuki.svg`) if not. Kuki floats on every app screen
  (bottom-right, above the bottom nav; lifts above the Pomodoro pill
  when a session runs) — tap Kuki to open Ask Kuki, hide with the
  × badge (Settings brings Kuki back). Kuki's face and sound always match
  the moment: celebrating on correct answers, level-ups, quests and
  streaks; sad on wrong answers; thinking while answering a doubt;
  listening while typing; speaking while the voice plays; worried
  briefly on a voice error, then back to idle.
- Sounds: short tones made in code (`js/feedback.js`), under 1 second.
- Icons: inline SVG in `js/icons.js`, drawn in a 24×24 stroke style.
- Confetti: canvas-confetti from CDN, only for lesson / mock / level-up.
- Fonts: Nunito (Google Fonts) with a system fallback.

## Files

- `index.html` — shell: header, sidebar, bottom nav, sign-in screen
- `css/style.css` — all styling, light + dark themes
- `js/data.js` — all content: 36 modules (each with a `tex` formula),
  72 practice questions, 24 mocks, 24 flashcards, 18 colleges,
  16 deadlines, 23 resources
- `js/app.js` — screens, Learn path, lessons, mocks, timer
- `js/math.js` — maths rendering helper
- `js/storage.js` — progress, XP, streaks (keys `catprep.v1.*`)
- `js/supabase.js` — sign-in + database client
- `js/tutor.js` — Kuki explains + Listen (remote voice first, browser voice fallback)
- `js/mascot.js` — Kuki animation states + static fallback
- `js/feedback.js` — sounds + confetti
- `js/icons.js` — icons
- `js/config.js` — generated at deploy time, never committed
- `manifest.webmanifest`, `sw.js` — installable + offline shell
- `supabase/schema.sql` — 13 tables
- `supabase/functions/tts/index.ts` — voice proxy (Edge Function, deployed; secret set separately — see its README)
- `scripts/build-config.mjs` — writes `js/config.js` from deploy vars
- `scripts/refresh-dates.mjs` — daily exam-date refresh (GitHub Action)

## Design system (counted, enforced — audit 4 Dec 2026)

One style, committed: Duolingo for onboarding + the Learn path (the
reference Ankit saved). Everything else follows the same tokens.

- Colours: 1 primary (green, 8 shades), 2 neutrals (grey ramp,
  slate ramp for dark), 6 semantic colours with 3 shades each
  (blue / red / amber / yellow / orange / purple). Every colour lives
  in `:root` as a variable; no raw colour value appears anywhere else
  in `css/style.css` (verified by grep).
- Fonts: 1 family (Nunito). Type scale 12 / 14 / 16 / 20 / 24 / 28 / 48.
- Buttons: 3 styles only — primary (green), secondary (outlined),
  text (underlined). Navigation, choice tiles and the segmented
  sign-in control are separate components, not button styles.
- Spacing: 4px grid only. Radii: 12 / 16 / 9999, plus 50% circles.
- Motion: only feedback with meaning (correct pop, wrong shake,
  progress transitions). No looping decoration.
- One action per screen; the Learn path IS the progress indicator
  (Zeigarnik + Goal Gradient): every lesson ends with "N of 36 done"
  and the next lesson one tap away. Primary actions are 48–56px,
  full-width, at the bottom of the thumb's reach (Fitts's Law).
- Re-audited 4 Dec 2026 (batch): `rgba()` values live only as
  `:root` tokens, inline styles replaced by classes (`.center`,
  `.btn.small`, `.quest-row>span`, `.rate-sel`, `.mascot-inline`),
  Dates has a loading state, and the desktop bottom-nav hide was
  fixed — its base `display:flex` rule came after the media query
  and won, so the hide now sits in a media block at the end of the
  file. Verified at 390px and 1280px, light and dark.

## Rules the app follows

- No browser dialogues: no `alert()`, `confirm()` or `prompt()`
  anywhere. Confirmations use a short toast; wrong answers show the
  explanation in the lesson itself; form errors show next to the form.
- One clear next step per screen, one primary button per screen.
- All lessons are open. Done / up-next / open states come from
  saved progress — nothing is locked. The Learn path is the
  step-by-step route; **Course — all topics** (top of Learn, and
  under More) lists all 36 modules by section with no gating at all —
  open any lesson, quiz or video. A lesson opened from Course returns
  to Course; one opened from Learn returns to Learn.
- Best videos play inside the lesson: a tap-to-play preview loads
  the player only when tapped. Videos with a checked watch link embed
  (24 entries); playlist-only entries (13) keep the plain link card.
- Every tap plays one quiet click sound; tabs play their own tick,
  CHECK plays the correct / wrong sound, and nothing ever plays two
  sounds at once. Sound is on by default; the toggle mutes it.
- The tutor speaks with the remote voice first (Supabase Edge Function
  `tts` → voice provider, preferred voice, see
  `supabase/functions/tts/README.md`). If the function is not set up
  yet or any step fails, it falls back to the device's own voice. If
  voices are not loaded yet (iOS / Safari), the app waits briefly for
  them; if voice is not available at all, it says so in plain words in
  the lesson and the text still works. The provider key lives only in
  the function secret — never in the app, the repo, or the browser.
  If a voice starts but never finishes, a watchdog (text length / 150
  words per minute + 15 s, clamped 20–180 s; remote polling stops at
  90 s) stops it and says to tap Listen again. Leaving a lesson always
  stops speech. Settings has a **Test sound** row so the user can
  check in 2 seconds whether sound works on their phone.
- **About CAT** (under More) is the guide: what CAT is, exam format,
  how to prepare, section strategy, motivation, time management,
  12-month and 6-month plans, exam-day checklist, application
  timeline. Section cards, short rows, no wall of text.
- **Cheat sheets** (Revise, and a button inside every lesson): one
  tight card per module — its formula, the 3 tricks that matter, the
  2 common mistakes. **Master cheat sheet** (top of the Revise
  cheat-sheet card) has all speed tricks in one place: fast
  multiplication, percentages, divisibility, squares and cubes 1–30,
  fraction–decimal–percent. Every trick is checked — squares and
  cubes are generated, not typed.
- **Ask Kuki** (under More) is the tutor screen: type a doubt in
  plain words and Kuki answers from the app's own lessons —
  keyword + topic matching, client-side only, no server, no key.
  It shows the formula, the matching tricks, and one worked
  example, with Listen and Open lesson. If no lesson matches, it
  says so plainly and suggests what to ask. It never invents
  an answer.
- **Floating Pomodoro**: when a focus or break session is running,
  a small pill sits above the bottom nav (bottom-right on desktop),
  shows Focus/Break + the live countdown, keeps counting across
  tabs, and tapping it opens the Tools timer. When no session is
  running, nothing floats. Tools keeps the full controls.
- Content: all 36 modules checked — 2 questions fixed
  (a malformed Number Systems stem; a Coordinate Geometry question
  that repeated the 3-4-5 idea), 1 formula made concrete
  (Functions & Graphs), 1 flashcard fixed, 54 explanations expanded
  to step-by-step workings. 72 questions total, 2 per module.
  All 36 `tex` formulas render through KaTeX with 0 errors, and
  the render guard keeps sentence text out of maths mode (no
  word-soup like "Area of a circle" in italics).
- XP: correct answer +10, lesson done at 80%+ +20, video watched +15,
  quest +10, flashcard +5, focus session +15, mock finished +30.
  Level = 1 + floor(XP / 200).
- Mocks are practice papers built from the 72-question bank, shuffled
  to length. They are not real past papers.
- CAT 2027 dates are estimates until announced. Dates the learner
  edits themselves are never overwritten by the daily refresh.
- Video links: 24 checked watch links, 13 playlist + position only.
  No watch link is ever invented.

## Setup (already done on the live site)

Sign-in and database are configured at deploy time from
`NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `scripts/build-config.mjs`
and `vercel.json`). The key in the app is the publishable key only —
never a secret key. If the app is not configured, it still works
offline with progress saved on the device.

## Attributions

- KaTeX (MIT), canvas-confetti (ISC), Wobnimo mascot (MIT),
  Lucide-style icons (MIT). Full licence notes live in the code
  comments of the files that use them.
