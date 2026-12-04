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
  picture (`assets/kuki.svg`) if not.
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
- `js/tutor.js` — Kuki explains + Listen (browser voice, en-IN first)
- `js/mascot.js` — Kuki animation states + static fallback
- `js/feedback.js` — sounds + confetti
- `js/icons.js` — icons
- `js/config.js` — generated at deploy time, never committed
- `manifest.webmanifest`, `sw.js` — installable + offline shell
- `supabase/schema.sql` — 13 tables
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
- The tutor speaks with the device's own voice. If voices are not
  loaded yet (iOS / Safari), the app waits briefly for them; if voice
  is not available at all, it says so in plain words in the lesson
  and the text still works. No ElevenLabs, no server.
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
