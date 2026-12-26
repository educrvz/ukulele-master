# Ukulele Master — how it is built

Last updated: 2026-12-24. The full description is `docs/CONTEXT.md`; file layout and change rules
are in `AGENTS.md`. This page is the short version and the traps.

- **Front end:** plain HTML, CSS and JavaScript, no build step, no framework (ADR 0001). Classic
  script tags in dependency order in `index.html`. Service worker precaches the shell and samples.
- **Server:** Vercel Functions in `api/` (`auth`, `sync`, `feedback`, `log`, `search`, `song`), Neon
  Postgres through `lib/db.js`, private Vercel Blob for voice notes (ADR 0007, 0008).
- **Accounts:** families and learners are seeded from `lib/db.js`. A QR carries a join token derived
  from `AUTH_SECRET`; rotating that secret breaks every printed card.
- **Data:** each learner's progress lives in the browser (`uke-master-v1…` keys, ADR 0005) and is
  mirrored per family through `/api/sync`. Never rename the keys or reshape saved progress without
  a migration.
- **Deploy:** push to `main`; Vercel builds it. `main` must equal production.
- **Tests:** 17 headless Playwright suites and 6 Node suites, listed in `AGENTS.md`. `garden.py`,
  `games-v7.py` and `cantigas.py` default to port 18765: pass `http://127.0.0.1:8765/`.

## Traps

- The sandbox family (`test`, code in `lib/db.js`) is the only one that can be reset. Use it for any
  first-scan test; never open the app as a real family to test.
- Posting a real card's token to `/api/auth?action=join` only creates a session row. It is the safe
  way to prove a printed QR still works.
- The repo is public: no voice recordings of people, no family codes in docs, no lyrics or full
  third-party chord sheets.
- Sung guide audio must be checked by ear by Edu before release (pronunciation, melody).
