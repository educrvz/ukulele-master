# ADR 0006: Ukulele Master V2 (v5.0) — Mastery Lab, 4-Sticker Kid Mode, 1-Finger Engine & Family Jam

Date: 2026-12-07
Status: accepted

## Context

In v4.5.1, Ukulele Master excelled as a calm, zero-scroll single-screen Song Goal Mode PWA with three isolated learner profiles (Edu, Theo, Nino). However, real family practice revealed four gaps documented in `docs/research/2026-12-07-ukulele-v2-pedagogy-and-ux.md`:

1. Song Goal Mode hardcoded basic `D.D.D.D.` / `D.D.D.` downstrums and left the archived 48-dose curriculum unreachable — never teaching down-up, Island Strum, Chuck, Reggae off-beat, Brazilian levadas, fretboard geography, or fingerstyle.
2. One-size-fits-all UX across Nino (K4/K5, ~4–5 yrs), Theo (Y1/Y2, ~6–7 yrs), and Edu (adult beginner) caused Theo to hit the 3-finger `G` wall on *One Love*, while Nino needed icon-first 1-finger play without reading walls.
3. Fretboard & note blindness persisted because chord shapes were practiced without single-note / scale / landmark drills, despite `DSP.detectPitch()`, `NotesCheck`, `DG.noteMap()`, and FreePats chuck/tap samples already existing in the codebase.
4. Edu's personal acoustic instrumental goals (Spanish pull-offs, *Für Elise*, *Moonlight Sonata*) and family co-play goals (dad + boys playing together on the same song) had no home in the app.

## Decision

- **Preserve ADR 0004's single-screen zero-scroll front door and storage keys:** Keep `uke-master-v1`, `uke-master-v1-theo`, and `uke-master-v1-nino` untouched; store all V2 skill progress, Note Hunter scores, and Kid stars additively under `S.v2` (`{ mastery, stickersEarned, history, hunterBest }`), and song groove/1-finger overrides additively under `S.goal.grooveOverride` / `S.goal.fullSong`.
- **Two clean new zero-build scripts (`js/v2-engine.js`, `js/v2-ui.js`):** Added to `index.html` and `sw.js` (`CACHE = 'uke-master-shell-v5'`), preserving the no-framework, offline-first architecture (ADR 0001).
- **Profile Modes (`js/profile.js`):** Bind `mode` per frozen profile (`edu`: `mastery`; `theo`: `kid-builder`; `nino`: `kid-explorer`) without changing storage isolation (ADR 0005).
- **4-Sticker Physical Fretboard System (`js/data.js`, `js/diagrams.js`):** Add 1-finger `Fadd9` (`F9`, `[0,0,1,0]`) and open `C6` (`[0,0,0,0]`) chords, and define 4 physical dot stickers on frets 1–3: **Green** (`E1 = Fadd9`), **Yellow** (`A1 = C7`), **Blue** (`G2 = Am`), **Red** (`A3 = C`). Nino plays by color; Theo unlocks 2-finger `F` simply as **Blue + Green together**.
- **Generalized 1-Finger Song Auto-Arranger (`V2.makeOneFingerArrangement`):** Automatically converts any bundled or web-searched song into a kid-playable 1-finger arrangement (Major I–V → Key of F `Fadd9/C7`; Minor/Rock → Key of Am `Am/C`; Theo 3-chord bridge → Key of C `C/Am/F/Fadd9`), with 1-tap restore of full chords.
- **4-Pillar Mastery Map & Acoustic Instrumental Track (I1–I6):** Organize cumulative skill progression across **Hands & Frets**, **Neck & Notes**, **Strum & Groove** (incl. Muted-Left-Hand mode, Island, Chuck, Reggae, Brazilian Xote/Baião/Samba), and **Acoustic Instrumental** (PIMA bell arpeggios, High-G campanella, Spanish pull-offs, *Für Elise* `i–m` picking, intro chord-melody, High-G *Moonlight Sonata* triplet étude), tucked cleanly into a 4th drawer tab (`Skills` / `Play`).
- **Interactive Labs & Family Jam Co-Play:** Full-screen zero-scroll stages for **Strum Gym**, **Spider & Pull-Off Lab**, **12-Fret Note Hunter**, **Kid Mini-Games** (*Wake-Up Finger*, *Red/Green Light*, *Echo Bells*, *Blue+Green=F*), and **Family Jam** (same-key dual-row synchronized strip: Dad full chords + groove on top, Theo & Nino 1-finger sticker hits on bottom).

## Consequences

- Existing Edu (12/18), Theo (one-finger restart), and Nino journeys remain 100% preserved with zero migration reset.
- All 390×844 phone screens remain zero-scroll, verified by `tests/smoke.py`, `tests/profiles.py`, `tests/theo-setup.py`, and the new `tests/v2.test.js` + `tests/v2-ui.py` suites.
- Every user-facing V2 string is bilingual EN/PT and works completely offline once cached by `sw.js`.
