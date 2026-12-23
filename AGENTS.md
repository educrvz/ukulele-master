# Ukulele Master

Bilingual (EN / pt-BR) song-first ukulele practice PWA. Plain HTML/CSS/JS, no build step; Vercel Functions in `api/`.
Live: https://ukulele-master-two.vercel.app/ · Repo: https://github.com/educrvz/ukulele-master (public)

Read first: the newest entries in `PROGRESS.md`, then `docs/CONTEXT.md` and `docs/RUNBOOK.md`.

## Setup, run and test

- Prerequisites: Node 24, Python 3 with Playwright, and Chromium + WebKit
  (`pip install playwright && python3 -m playwright install chromium webkit`). Several suites run both engines.
- `npm ci` once. Only `tests/auth-sync-api.test.js` needs it (`lib/db.js` requires `@neondatabase/serverless`); the
  browser files have no npm dependencies.
- Serve the repo root: `python3 -m http.server 8765 --bind 127.0.0.1`. Browser tests default to that URL; if 8765 is
  taken (another session often holds it), serve on another port and pass the base URL as the first argument,
  e.g. `python3 tests/smoke.py http://127.0.0.1:8791/`.
- `?date=YYYY-MM-DD` overrides "today" for deterministic planning tests. `?view=practice|goal|diary|skills|jam` opens a tab (needs an onboarded learner with a goal).
- Full check before every push (all suites exit non-zero on failure):
  ```bash
  BASE=http://127.0.0.1:8765/   # the server above must already be up (or your port)
  for t in tests/*.test.js; do node "$t" || echo "FAIL $t"; done
  for t in tests/*.py; do case "$t" in *shots.py|*fake-mic.py) continue;; esac; python3 "$t" "$BASE" || echo "FAIL $t"; done
  ```
  About 5 minutes. `python3 tests/smoke.py` alone must print "All checks passed.".
  No test needs real secrets or the network: the API tests mock `fetch` and set fake env values.
- Visual check: `python3 tests/shots.py <folder> [tag] [base]` writes phone, desktop and dark-mode screenshots. Look at them.
- Microphone work (`js/dsp.js`, `js/mic.js`): `python3 tests/fake-mic.py recording.wav [base]` replays a recording as
  the mic; `node tests/lib/trace.js recording.wav` prints per-sound scores. Never commit personal voice recordings:
  the repo is public.
- Service worker runs on localhost too: after editing files reload twice (or DevTools → Service Workers → Update on reload).
- Mac: Edu uses the native app `/Applications/Ukulele Master.app` (`./macos/build-macos-app.sh`), not Brave's
  installed web app. Brave's web-app window sticks to every desktop of its monitor; that is the "follows me across
  desktops" bug.

## Deploy

- Merge verified fixes straight to `main`; Vercel (project `ukulele-master`) deploys production on every push.
- Edu's saved history lives on the production origin, so do not ask him to test on a preview URL (each preview is a
  separate origin with empty storage). Verify locally with tests and screenshots, then ship to production.
- When shipping something the learner will notice, update the change history of the Notion app guide (link in
  `docs/RUNBOOK.md`).

## Rules for changes

- **Never rename the localStorage key `uke-master-v1`** or change the shape of saved progress without a migration:
  progress lives only in each browser.
- Storage per learner: Edu `uke-master-v1` / IndexedDB `uke-master`; any other learner `uke-master-v1-<id>` /
  `uke-master-<id>` (built-ins `theo`, `nino`, `amanda`; extras listed in the device-wide `uke-learners` registry,
  added in the app or with `?profile=<id>&name=<Name>&kid=1|2`). `js/profile.js` fixes the learner once per page load.
  Never route storage through a shared mutable active-profile flag. Run `python3 tests/profiles.py` after
  profile/storage changes (ADR 0005, 0006). V2 skill progress lives additively in `S.v2`.
- One-time learner setups are guarded by `appliedSetups` in that learner's state; keep it in backups and never remove
  it to force a reset.
- **New file the app loads? Add it to `SHELL` in `sw.js`**, or it is missing offline (the smoke test's offline check
  catches most cases). `/api/` requests bypass the cache. Bump `CACHE` in `sw.js` only to force-drop old cached files.
- `index.html` script tags are in dependency order (classic scripts attached to `window`).
- Every user-facing string goes through `T(en, pt)` or a `B(en, pt)` pair. No English-only text.
- Use the design tokens in `css/style.css`; do not hard-code colours. Phone first: check 390 px wide, both themes,
  tap targets at least 44 px, respect `prefers-reduced-motion`.
- No frameworks, bundlers or new npm packages without an ADR in `docs/decisions/`.
- API keys (`AI_GATEWAY_API_KEY`, `AUTH_SECRET`, etc.) stay server-side in `api/` and Vercel env; never in browser
  code or Git. The sandbox family card (`TEST-UKE`, `?fresh=1`) is the only family that may be reset; never touch the
  real `EDU-UKE` / `FE-UKE` / `DEIA-UKE` accounts from tests.

## Teaching rules (from the learner's Notion home page)

- One small idea per lesson, beginning with tuning at each new browser session.
- Every note or chord shows letter + Portuguese name: `A (Lá)`, `Am (Lá menor)`.
- Every chord shows both views: finger placement and the note each string sounds; say whether repeated names are the
  same pitch or an octave apart.
- G (Sol maior) uses the learner's fingering 2–3–1. Standard high-G tuning, right-handed.
- Keep evidence honest: `mic` (verified by microphone) is distinct from `self` (self-reported). Never mark mastery
  from silence.
- Built-in curriculum songs stay public domain or original. Song goals may use any title but store only chord symbols
  and short section sequences with a source link; never copy lyrics or full third-party chord sheets into the app.

## PROGRESS.md

New entry at the top: `## YYYY-MM-DD — title (tool / model)`, then bullets (what and why, checks, next). The items
table under the H1 (`uke-<n>`) gets its row updated in the same commit when an item changes stage; external waits
keep `Waiting on` and a `Review date`.
