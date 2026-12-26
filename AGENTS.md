# Ukulele Master

A bilingual (English / Brazilian Portuguese) song-first ukulele practice app. Installable PWA (Progressive Web App), hosted privately on Vercel with server-side song suggestions and chord lookup. The browser files remain plain HTML, CSS and JavaScript with no build step or dependencies.

Live: https://ukulele-master-two.vercel.app/ · Repo: https://github.com/educrvz/ukulele-master

Read first: the newest entries in `PROGRESS.md`, then `docs/CONTEXT.md` and `docs/RUNBOOK.md`. For the big picture (who is who, what it can do, current state, decisions log) read the leader pack in `docs/leader/`; keep `docs/leader/owner/STATE.md` true when a session changes where things stand, and append Edu's decisions to `docs/leader/owner/HISTORY.md`. `docs/SUPPORT.md` is the only thing a family-facing support bot may say; never put family codes, QR links or names in it.

## Run and test
- Serve: `python3 -m http.server 8765 --bind 127.0.0.1` in the repo root, then open `http://127.0.0.1:8765/`.
- `?date=YYYY-MM-DD` overrides "today" for deterministic planning tests. `?view=practice|goal|diary` opens a tab directly.
- Test before every push: `python3 tests/smoke.py` (headless Playwright; must print "All checks passed."), `python3 tests/profiles.py`, `python3 tests/learners.py`, `python3 tests/event-log.py`, `python3 tests/kids-session.py`, `python3 tests/theo-setup.py`, `python3 tests/v2-ui.py`, `python3 tests/first-scan.py`, and `node tests/v2.test.js`. Also run `node tests/song-api.test.js` when changing the lookup route, and `python3 tests/mac-transfer.py` + `node tests/migrate.test.js` when touching `js/migrate.js` or `macos/`.
- Mac: Edu uses the native app `/Applications/Ukulele Master.app` (`./macos/build-macos-app.sh`), not Brave's installed web-app. The Brave web-app window attaches to every desktop of its monitor (measured 2026-12-08), which is the "follows me across desktops" bug.
- Touching `js/dsp.js` or `js/mic.js`? Also run `node tests/listening.test.js` (no browser needed; must print "All listening checks passed."). To hear what the checks make of a real recording: `python3 tests/fake-mic.py recording.wav` (replays it as the microphone) or `node tests/lib/trace.js recording.wav` (per-sound scores). Do not commit personal voice recordings: the repo is public.
- Visual check: `python3 tests/shots.py <folder>` writes phone, desktop and dark-mode screenshots. Look at them.
- Deploy: merge verified fixes directly to `main`; Vercel (project `ukulele-master`) deploys automatically to `https://ukulele-master-two.vercel.app/`. Edu is the sole user and his saved history lives on the production origin, so do not ask him to test on a separate blank preview URL — verify with tests/screenshots locally and ship to production while preserving `uke-master-v1`. GitHub Pages redirects to the private address and transfers local progress in the URL fragment.
- Learner's record and app guide live in Notion; links are in `docs/RUNBOOK.md`. Update the Notion app guide's change history when shipping something the learner will notice.

## Layout
- `index.html`: shell (top bar, tab bar, script tags in dependency order).
- `css/style.css`: design tokens (light + dark), then components by section. Use the tokens; do not hard-code colours.
- `js/data.js`: chords (incl. 1-finger `Fadd9`/`F9`, open `C6`, and the 4-Sticker physical fretboard map) and the archived 48-dose curriculum (all text in `B(en, pt)` pairs).
- `js/diagrams.js`: SVG chord chart, player's-view neck (5 or 12 frets with inlays, slurs, PIMA badges), 4-Sticker Kid board, fingerstyle TAB timeline, strum patterns.
- `js/dsp.js`: pure pitch / chroma / onset functions. `js/mic.js`: microphone checks and recordings (IndexedDB).
- `js/audio.js`: recorded FreePats sample playback (incl. muted left-hand strum mode), synthetic fallback and play-along. `audio/ukulele/`: CC0 sound bank and provenance. `js/ui.js`: icons, toast, confetti, wake lock, theme.
- `js/song-catalog.js`: starter songs + 1-finger Brazilian/English kids pack + Brazilian rhythms (`groove` tags).
- `js/v2-engine.js` + `js/v2-ui.js`: V2 Mastery Lab (4 pillars: Hands, Neck, Groove, Acoustic Instrumental I1–I6), 12-fret Note Hunter, Generalized 1-Finger Song Auto-Arranger (`Fadd9/C7` & `Am/C`), Kid Mode (Theo & Nino mini-games + 4-sticker map), and same-key Family Jam Co-Play.
- `js/song-goal.js`: main song curriculum, Song Adventure Path, 3-tier song grooves, 1-finger toggle. `js/app.js`: views, first-class responsive navigation (5-tab bottom bar on phone, left sidebar on desktop >= 860 px with bottom learner switcher above *Song Plan & Grooves*), progress.
- `api/search.js`: song and artist suggestions from the chord index. `api/song.js`: server-only chord lookup and AI Gateway fallback. Never expose the key in browser code or Git.
- `js/log.js` → `api/log.js` → `lib/events.js`: app events and errors, stored in Postgres (ADR 0009) and optionally Notion. `tools/family-desk.cjs` + `tools/family-desk-view.cjs`: the private family view on Edu's Mac; `--demo` shows made-up families. When touching these, run `node tests/family-desk.test.js`, `node tests/event-queue.test.js` and `node tests/log-api.test.js`. Never put a real name, family code or phone number in them.
- `sw.js` + `js/pwa.js` + `manifest.webmanifest` + `icons/`: install and offline support.
- `tools/make-icons.py`: regenerate PNG icons after editing `icons/icon.svg`.

## Rules for changes
- **Never rename the localStorage key `uke-master-v1`** or change the shape of saved progress without a migration: the learner's progress lives only in his browser.
- Edu keeps `uke-master-v1` and IndexedDB `uke-master` (`mode: 'mastery'`); Theo uses `uke-master-v1-theo` and `uke-master-theo` (`mode: 'kid-builder'`); Nino uses `uke-master-v1-nino` and `uke-master-nino` (`mode: 'kid-explorer'`); Amanda (adult beginner, added 2026-12-09) uses `uke-master-v1-amanda` and `uke-master-amanda` (`mode: 'mastery'`, not a kid). Extra learners (added in the app or by an invite link `?profile=<id>&name=<Name>&kid=1|2`, added 2026-12-15) are listed in the device-wide `uke-learners` registry and use `uke-master-v1-<id>` / `uke-master-<id>`; built-in ids are reserved and names are stripped of markup characters. `js/profile.js` fixes the learner per page load. Never route storage through a shared mutable active-profile flag. Run `python3 tests/profiles.py` after profile/storage changes (ADR 0005, ADR 0006). V2 skill progress lives additively in `S.v2`.
- **New file the app loads? Add it to `SHELL` in `sw.js`**, or it will be missing offline. The smoke test's offline check catches most cases.
- The service worker caches the CC0 sample bank; dynamic `/api/` requests bypass caching. Deploys need no version bump. Change `CACHE` in `sw.js` only to force-drop old cached files.
- Every user-facing string goes through `T(en, pt)` or a `B(en, pt)` pair. No English-only text.
- Phone first: check 390 px wide, both themes. Tap targets at least 44 px. Respect `prefers-reduced-motion`.
- No frameworks, bundlers or npm packages without an ADR (Architecture Decision Record) in `docs/decisions/`.

## Teaching rules (from the learner's Notion home page)
- One small idea per lesson, beginning with tuning at each new browser session.
- Every note or chord shows letter + Portuguese name: `A (Lá)`, `Am (Lá menor)`.
- Every chord shows both views: finger placement and the note each string sounds; say whether repeated names are the same pitch or an octave apart.
- G (Sol maior) uses the learner's fingering 2–3–1. Standard high-G tuning, right-handed.
- Keep evidence honest: `mic` (verified by microphone) is distinct from `self` (self-reported). Never mark mastery from silence.
- Built-in curriculum songs remain public domain or original. Song goals may use any title, but store chord symbols and short section sequences only, with a source link; do not copy lyrics or full third-party chord sheets into the app.

At the end of every run, follow the global "End of every run: update Notion" rule (Notion Task Database collection://31eeeae1-044a-800c-b3ee-000b62f0ae9f).

## Cleanup backlog

- `docs/cleanup-candidates.md` lists the dead-code candidates found by the 2026-12-23 audit. Consider them when you
  touch those areas. Re-verify each one, and follow the file's archive steps (tag first, one small PR) before deleting anything.
