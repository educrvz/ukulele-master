# Context

## What and who

Ukulele Master is a personal practice game for Eduardo (Edu), his sons Theo and Nino, and Amanda (adult absolute beginner, added 2026-12-09), learning ukulele in short daily sessions. The top-bar learner selector switches between independent local journeys on the same page. It is not a commercial product.

The Notion page *Ukulele — lessons, visuals & progress* holds Edu's earlier teaching rules and history. The app stores new song check-ins on the device; they are not automatically synchronized to Notion.

On 2026-11-29 Edu confirmed the profile switch works and requested Theo's goal: **One Love — Bob Marley**, English, target **2026-12-31**. A one-time setup in `js/app.js` applies this when Theo next opens the updated app, using the existing 15 min/day default for a new goal. It archives a different test song or preserves a matching One Love journey. `appliedSetups` prevents repeated resets; later learner edits stay authoritative. Edu's storage is never involved. The bundled arrangement contains sourced intro/chorus/verse teaching excerpts in C, not a full transcription or the original recording's key.

On 2026-12-07 Edu asked to restore **Theo** back to **One Love — Bob Marley** (recovering his archived progress when present, or starting fresh on One Love with 5 min/day, English, target **2026-12-31**) and switch **Nino** to **We Are the Champions — Queen** (arranged in 1-finger Key F using `Fadd9` Green & `C7` Yellow at 64 BPM, 3/4 waltz, 5 min/day, with `fullSong` preserved for Family Jam / full-chord restore). Both run once via `appliedSetups` (`theo-restore-one-love-2026-12-07`, `we-are-the-champions-2026-12-07`) without touching other learners' storage.

## Product shape (v5.3 / Ukulele Master V2, ADR 0006)

- **First-class surfaced navigation (no hidden modal drawer):** Always-visible 5-tab bottom bar on phone (`< 860 px`) and 224 px left sidebar on desktop (`>= 860 px`), exposing **Song · Skills (or Play for kids) · Jam · Tools · Diary** directly in 1 tap (hidden only during first-run language/song onboarding). On desktop, **Skills** displays indented pillar subsections (`Hands & Frets`, `Neck & Notes`, `Strum & Groove`, `Instrumental`) with live `done/total` level badges that open each pillar's Adventure Map directly at the top; **Play** shows Kid Mini-Game shortcuts; the **Edu / Theo / Nino** learner switcher sits at the bottom of the left sidebar directly above *Song Plan & Grooves*.
- **Native macOS wrapper (`macos/`):** Standalone `arm64` AppKit + `WKWebView` app (`/Applications/Ukulele Master.app`, built via `macos/build-macos-app.sh`) with native menu bar, mic permission, backup export/import panels, and strict single-Space window behavior (`.managed`, eliminating Brave's `app_mode_loader` Spaces-sticking bug).
- **Visual Island Adventure Learning Paths (`DG.adventurePath`):** Interactive, offline SVG island maps with stepping stones, green `✓` / gold `★` flags, learner cartoon avatar on the current stone, and a Treasure Chest at the finish — rendered across **Song Plan** (Volcano Island), **Kid Play Lab** (Ukulele Island), and all **4 Mastery Pillars** (Coral Cove, Compass Peak, Sunset Lagoon, Starlight Amphitheater).
- **Song stage:** daily GCEA live tuner front door (once per calendar day, reopenable anytime), zero-scroll one-screen song lessons with inline **‹ Easier · Skip · Harder ›** step controls and side-by-side paired diagrams. In **Kid Mode** (Theo & Nino), the song is framed as a **North Star** at the end of 5 bite-sized **Mini-Goal Milestones** (*Hold & First Sound* → *One-Finger Notes* with single-note fret press guide & 3-note tune → *1-Finger Chords* → *Two-Finger Power* → *North Star Song*), with 1-tap instant **Level Up!** celebrations and milestone trophies. Adults keep the quiet post-check-in reward screen.
- **Song Plan:** song facts, deadline forecast, **Song Groove / Tier** selector (`Basic Down · Island · Reggae · Chuck · Xote · Baião`), **1-Finger Kid Version** auto-converter (works on any bundled or web-searched song, with 1-tap restore), **Family Jam** launcher, tappable roadmap, date/minutes editor, switch song.
- **Skills (Edu — Mastery Mode):** full-page 4-Pillar Mastery Map (**Hands & Frets**, **Neck & Notes**, **Strum & Groove**, **Acoustic Instrumental I1–I6**) persisting across songs, Today's 2-min Interleaved Drill, and 4 full-screen interactive labs (**Strum Gym** with Muted-Left-Hand toggle & BPM stepper, **Spider & Pull-Off Lab**, **12-Fret Note Hunter**, and **Family Jam Co-Play**).
- **Play (Theo & Nino — Kid Mode):** full-page 4-Sticker Physical Fretboard Map (**Green** E1 = `F9`/`Fadd9`, **Yellow** A1 = `C7`, **Blue** G2 = `Am`, **Red** A3 = `C`; **Blue + Green = F** for Theo), 2-min Kid Mini-Games (*Wake-Up Caterpillar Finger*, *Red Light / Green Light Strum*, *Echo Bell Strings*, *Blue + Green = F Magic* for Theo), Easy Note Hunt (0–3), Family Jam, and 1-tap **1-Finger Brazilian & English Kids Song Pack**.
- **Jam · Tools · Diary:** 1-tap full-page **Family Jam Co-Play**, standalone tuner/metronome/hands-free 1-minute chord-change game/chord library, and full-page check-in log, recordings, previous-journey archive, per-learner JSON backup/report, theme, and install.
- **Original course & research:** the 48-dose curriculum remains in `js/data.js` for reference; full V2 pedagogy research lives in `docs/research/2026-12-07-ukulele-v2-pedagogy-and-ux.md`.

## Architecture

Plain HTML, CSS and JavaScript served as static files from Vercel, with Vercel Functions for song suggestions, chord lookup and the event log. No build step, framework or third-party analytics. Since 2026-12-15 the production address is open to anyone with the link (previews stay behind Vercel sign-in), and learners can be added in the app or by invite link; each learner's events and errors go to a Notion database through `api/log.js` (ADR 0007). The former GitHub Pages URL redirects to Vercel and carries saved local progress in a URL fragment.

- Scripts are classic `<script>` tags that attach to `window` (`UKE`, `DG`, `DSP`, `Snd`, `Player`, `Mic`, `RecStore`, `UI`, `PWA`, `SONG_CATALOG`, `V2`, `V2UI`, `SongGoal`). Load order in `index.html` matters.
- Views are functions in `js/app.js`, `js/song-goal.js`, and `js/v2-ui.js` that return HTML strings; one delegated click handler dispatches `data-act`, `data-goal-act`, and `data-v2-act`.
- Sound uses the bundled CC0 FreePats ukulele recordings through Web Audio, with a labeled synthetic fallback. Microphone checks use pitch detection, onset detection and chroma matching from `js/dsp.js`.
- A service worker (`sw.js`) precaches the app and recorded samples, serves static files network-first, and bypasses `/api/` requests so dynamic search does not become stale.
- `api/search.js` looks up song titles and artists in a public Ultimate Guitar chord index, deduplicates charts, and returns clickable suggestions. The learner must select one before saving a goal; a “find this song on the web” choice with the typed name is always offered, for songs missing from the index. `api/song.js` then extracts short chord sequences from sourced charts on the server and transposes them into supported ukulele shapes; it never returns lyrics. If no usable chart is found, it tries `openai/gpt-5-mini` through Vercel AI Gateway with web search and accepts an explicit “no reliable source” answer. The gateway key is a Vercel production secret. The daily $2 gateway key and project budgets constrain spending. Direct chord search has no model charge. Model results go through the same chord simplifier and transposer as sourced charts, and each server instance stops after 25 model calls per day.

## Data (all on the device)

| Where | Key | Holds |
| --- | --- | --- |
| localStorage | `uke-master-v1` | `lang`, `onboarded`, `goal` (song, mastery, check-in history, optional `grooveOverride`/`fullSong`), `v2` (4-pillar `mastery`, `stickersEarned`, `hunterBest`, `history`), `journeyVersion`, `journeyStartedAt`, `previousJourneys`, `theme`; legacy `doses`, `log`, `xp`, `changes` are archived during migration |
| localStorage | `uke-install-dismissed` | whether the install banner was closed |
| IndexedDB | `uke-master` / `rec` | up to 30 microphone recordings |

These original storage names belong to Edu and stay unchanged. Theo uses `uke-master-v1-theo` (localStorage) and `uke-master-theo` / `rec` (IndexedDB); Nino uses `uke-master-v1-nino` (localStorage) and `uke-master-nino` / `rec` (IndexedDB), each with the same shapes and their own recording limit. `js/profile.js` selects the learner once per page load: default Edu, `?profile=theo` for Theo, `?profile=nino` for Nino, `?profile=amanda` for Amanda (`uke-master-v1-amanda` / `uke-master-amanda`). Backups include a `learnerProfile` tag and remain per learner; they do not contain recording audio. See ADR 0005.

Evidence levels: `mic` (verified by the microphone) and `self` (self-reported). Tuning check-ins do not count toward song mastery. The old `placement` level remains only in archived journeys.

## Known gaps

- Microphone thresholds are untested on a real ukulele and phone.
- No sync of progress between devices (manual backup only). Events and errors reach Notion once `NOTION_LOG_TOKEN` is set (see RUNBOOK); progress itself stays on each device.
- Each device keeps its own learner list; an invite link recreates a learner on another device but carries no progress.
- Automatic song search needs a network connection and a reliable source. The app shows a retry when analysis cannot find one; it does not accept pasted AI output.
