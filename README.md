# Ukulele Master

Choose a song and a date, then learn the ukulele from the beginning through short lessons that lead toward that song. The plan adapts after every check-in. English and Brazilian Portuguese are supported.

**Play it:** <https://ukulele-master-two.vercel.app/> — Vercel sign-in required. The app can be installed on a phone and the starter songs work offline.

<p>
  <img src="docs/screenshots/home.png" alt="Three Little Birds goal and the tuning step at the start of class" width="260">
  <img src="docs/screenshots/lesson-dark.png" alt="First song lesson in dark mode" width="260">
</p>

## How it works

1. Choose your learner profile (**Edu** Mastery Mode, **Theo** Kid Builder, or **Nino** Kid Explorer). Each keeps independent local progress and recordings.
2. Start each day by tuning G, C, E and A on the live visual tuner (microphone optional; manual confirmation is labeled self-reported).
3. Follow your Song Goal step — upgrading any song's groove (`Basic Down · Island · Reggae · Chuck · Xote · Baião`) or toggling a **1-Finger Kid Version** (`F9`/`C7` or `Am`/`C`) automatically.
4. Use the always-visible navigation (**left sidebar** on desktop, **bottom bar** on phone) to switch in one tap between **Song** (active lesson), **Skills / Play** (**4-Pillar Mastery Map**: Hands & Frets, Neck & Notes, Strum & Groove, Acoustic Instrumental I1–I6; interactive labs: **Strum Gym** with Muted Left Hand mode, **Spider & Pull-Off Lab**, **12-Fret Note Hunter**; **Kid Mode** with **4-Sticker Map**, 2-min mini-games, and 1-finger Brazilian & English kids songs), **Jam** (**Family Jam Co-Play**: Dad full chords + Boys 1-finger stickers in sync), **Tools** (Tuner, Metronome, One-minute changes), and **Diary** (check-ins, archive, JSON backup). Tap the song pill or **Song Plan & Grooves** for the full song roadmap and groove picker.

The play-along uses a recorded CC0 ukulele bank from [FreePats](https://github.com/freepats/ukulele1), bundled locally for offline use. If sample loading fails, the app labels the synthetic backup. Chord-only song arrangements link to their sources; some are beginner excerpts and are labeled that way. A song and artist search needs a network connection.

Progress and recordings stay in this browser. The first visit to version 3 archives the old fixed-course progress on this device and starts the song setup again. Diary shows the current song's check-ins, lists previous journeys and earlier recordings, and can export or import a JSON progress backup. Audio recordings remain on this device and are not included in the JSON backup.

## Install and run

On iPhone, open the live link in Safari and use Share → Add to Home Screen. On Android Chrome, use the Install prompt or browser menu. Sign in to Vercel before installing. The former GitHub Pages address redirects to the protected app and transfers browser progress in the URL fragment; microphone recordings do not transfer.

To run locally, serve the repo root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then visit <http://127.0.0.1:8765/>. The static site has no build step or npm dependencies. The server-side `/api/search` and `/api/song` routes run on Vercel, so local song search needs a mocked route or Vercel dev.

## Test

With the local server running:

```bash
python3 tests/smoke.py
python3 tests/profiles.py
python3 tests/theo-setup.py
python3 tests/v2-ui.py
node tests/v2.test.js
node tests/song-api.test.js
node tests/listening.test.js
```

The smoke test covers first-run song selection, “Three Little Birds,” session tuning, adaptive check-ins, history migration, both languages, recorded audio, and offline load. Microphone recognition still needs calibration with a real ukulele and phone.

## Code and documentation

- `js/v2-engine.js` and `js/v2-ui.js`: V2 Mastery Lab (4 pillars + Acoustic Instrumental I1–I6), 12-fret Note Hunter, Generalized 1-Finger Auto-Arranger, 4-Sticker Kid Mode, and Family Jam Co-Play.
- `js/song-goal.js`: song setup, foundation and song lessons, tuning gate, 3-tier grooves, 1-finger toggle, check-ins and planning.
- `js/audio.js` and `audio/ukulele/`: recorded sound, sample playback (incl. muted left-hand mode) and fallback. License and provenance are in the audio folder.
- `js/app.js`: views, responsive 5-tab navigation (desktop sidebar with bottom learner switcher / phone bottom bar), full-page Song Plan / Skills / Jam / Tools / Diary views, visual adventure paths, and local migration under the unchanged `uke-master-v1` key.
- `api/search.js`, `api/song.js`, `lib/chord-source.js`: server-side suggestions and source-linked chord lookup, with a capped AI fallback. The key is never sent to the browser.
- `sw.js`: offline shell and sample cache; dynamic API requests bypass it.
- [Context](docs/CONTEXT.md), [runbook](docs/RUNBOOK.md), [V2 research](docs/research/2026-12-07-ukulele-v2-pedagogy-and-ux.md), [decisions](docs/decisions/), [progress log](PROGRESS.md).
- Private Notion pages: [learner's record](https://app.notion.com/p/417eeae1044a8102acf7dc2bdce60a7a) and [app guide](https://app.notion.com/p/421eeae1044a8113b377fd6bcdeb3c94).

The [GitHub repository](https://github.com/educrvz/ukulele-master) is public. The live Vercel app is protected by sign-in. Browser-local usage and recordings are not part of the repository.
