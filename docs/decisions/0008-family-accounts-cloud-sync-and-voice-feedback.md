# 0008 — Family accounts, cloud cross-device sync, voice feedback, and v6.0 pedagogy

- Date: 2026-12-18
- Status: Accepted

## Context

Three families (Edu, Fê, Deia — 12 learners across adults, older kids ages 7–8, young kids age 5, and a 2-year-old toddler) will practice on separate phones (iOS Safari, Android Chrome), desktop browsers, and the Mac wrapper. Progress stored only in a single browser's `localStorage` left each phone isolated, and beginners/kids found the bear/bird tuner, unguided finger placement, and simultaneous 2-finger chord jumps confusing.

## Decision

1. **Zero-build static PWA preserved; serverless Postgres + Blob added behind `/api/`:**
   - The browser stays plain HTML/CSS/JS with no frontend bundler or npm runtime packages.
   - Server-only Vercel dependencies (`@neondatabase/serverless`, `@vercel/blob`) power `/api/auth`, `/api/sync`, and `/api/feedback`.
   - Unauthenticated usage keeps `uke-master-v1` (Edu), `-theo`, `-nino`, `-amanda`, and `uke-learners` intact.
2. **Low-friction, scalable family sign-in + device memory:**
   - Three ways to enter: (a) scanning a printable Christmas card QR code (`/?join=<HMAC token>`), (b) typing the printed Family Code (`FE-UKE`, `DEIA-UKE`, `EDU-UKE`), or (c) public 6-digit email OTP (`/api/auth?action=request-code` + `verify-code` via Resend when `RESEND_API_KEY` is set) that auto-creates a new family workspace when unseen.
   - Devices persist `uke-auth` + per-family `uke-last-learner-<familyId>` cleanly across sessions and reload into an immutable per-tab `UkeProfile` on switch or logout.
   - Cross-device offline-first merges (`lib/auth-core.js` mirrored in `js/sync.js`) take max per-step mastery, union deduped practice history/previous journeys, preserve newer goal switches, and hydrate compact DB song states from `SONG_CATALOG`.
3. **Pedagogy & UX v6.0:**
   - Replace bear/bird tuner cues with a 2+2 `DG.tunerHeadstock` guide showing the exact string peg and explicit `TIGHTEN / APERTE` vs `LOOSEN / SOLTE` arrows, playing one crisp ping per locked string and the full chime only when all four strings pass.
   - Add animated CSS/SVG `DG.fingerDemo` placements (hover → drop behind fret wire → string ring, respecting `prefers-reduced-motion`).
   - Add sequential `1+1 Finger Bridge` (`bridge:F` sorted ahead of `G6`) before 2-finger chords for `kid-builder` learners with a 1-tap `Stay with 1 finger` escape hatch, plus `kid-toddler` mode (giant open-string pads, skipping the 4-string tuner requirement).
   - Dynamic family member labels + default `Simple (1 strum/bar)` mode in Family Jam, public-domain Christmas chord charts, and 30 s iOS/Android `MediaRecorder` voice notes inside Feedback stored in a private Vercel Blob (`gru1`) and streamed via HMAC-signed URLs.

## Consequences

- Requires `POSTGRES_URL` (Neon Postgres `gru1`), `AUTH_SECRET`, and `BLOB_READ_WRITE_TOKEN` (private Vercel Blob) in Vercel project environment variables; `NOTION_LOG_TOKEN` and `RESEND_API_KEY` remain additive optional integrations.
- Local-only offline tests continue passing without network/DB secrets.
