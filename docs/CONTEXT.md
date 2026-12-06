# Context

## What and who

Ukulele Master is a personal practice game for Eduardo (Edu) and his sons Theo and Nino, learning ukulele in short daily sessions. The top-bar learner selector switches between independent local journeys on the same page. It is not a commercial product.

The Notion page *Ukulele — lessons, visuals & progress* holds Edu's earlier teaching rules and history. The app stores new song check-ins on the device; they are not automatically synchronized to Notion.

On 2026-11-29 Edu confirmed the profile switch works and requested Theo's goal: **One Love — Bob Marley**, English, target **2026-12-31**. A one-time setup in `js/app.js` applies this when Theo next opens the updated app, using the existing 15 min/day default for a new goal. It archives a different test song or preserves a matching One Love journey. `appliedSetups` prevents repeated resets; later learner edits stay authoritative. Edu's storage is never involved. The bundled arrangement contains sourced intro/chorus/verse teaching excerpts in C, not a full transcription or the original recording's key.

On 2026-12-06 Edu asked to restart Theo with genuinely easy chords (one finger preferred,
two maximum). A new one-time setup archives Theo's current goal, including its mastery
and history, and starts the existing **We Will Rock You — Queen** beginner excerpt with
**Am and C only**, one finger each, slowed to **60 BPM**, **5 min/day**, English and the
same **2026-12-31** target. This supersedes the earlier One Love default, whose G chord
requires three fingers. It runs once per Theo browser state; later edits/progress remain.
Edu and Nino keep their existing goals, tempos, progress and recordings unchanged.

On 2026-12-04 Edu requested a third profile for **Nino** with an easy 1-finger rock song. A one-time setup in `js/app.js` sets **We Will Rock You — Queen** (1-finger beginner excerpt in Am using only **Am** and **C**, 81 BPM, 10 min/day, English, target **2026-12-31**) when Nino opens `?profile=nino`. Edu's and Theo's storage are never touched.

## Product shape

- **Single-screen stage:** song and target date first, then a daily GCEA live tuner (once per calendar day, reopenable anytime), one-screen song lessons with side-by-side paired diagrams, and a quiet post-check-in reward screen (goal-gradient pips, next step, 4-days/week rhythm, optional ~35% 30-second chord-change bonus).
- **Slide-over drawer (`Song · Tools · Diary`):** tucks secondary controls off the practice canvas — song facts, deadline forecast, tappable roadmap (never hard-locked), date/minutes editor, standalone tuner, metronome, 1-minute chord-change game, chord library, check-in log, recordings, previous-journey archive, report/backup export, theme, and install.
- **Original course:** the 48-dose curriculum remains in `js/data.js` for reference; existing pre-v3 learner state is archived in `previousJourneys`.

## Architecture

Plain HTML, CSS and JavaScript served as static files from Vercel, with Vercel Functions for song suggestions and chord lookup. No build step, framework or analytics. Vercel deployment protection restricts access to invited team members. The former GitHub Pages URL redirects to Vercel and carries saved local progress in a URL fragment.

- Scripts are classic `<script>` tags that attach to `window` (`UKE`, `DG`, `DSP`, `Snd`, `Player`, `Mic`, `RecStore`, `UI`, `PWA`, `SongGoal`). Load order in `index.html` matters.
- Views are functions in `js/app.js` that return HTML strings; one delegated click handler dispatches `data-act` attributes to the `A` action table. Song Goal uses `data-goal-act`.
- Sound uses the bundled CC0 FreePats ukulele recordings through Web Audio, with a labeled synthetic fallback. Microphone checks use pitch detection, onset detection and chroma matching from `js/dsp.js`.
- A service worker (`sw.js`) precaches the app and recorded samples, serves static files network-first, and bypasses `/api/` requests so dynamic search does not become stale.
- `api/search.js` looks up song titles and artists in a public Ultimate Guitar chord index, deduplicates charts, and returns clickable suggestions. The learner must select one before saving a goal; a “find this song on the web” choice with the typed name is always offered, for songs missing from the index. `api/song.js` then extracts short chord sequences from sourced charts on the server and transposes them into supported ukulele shapes; it never returns lyrics. If no usable chart is found, it tries `openai/gpt-5-mini` through Vercel AI Gateway with web search and accepts an explicit “no reliable source” answer. The gateway key is a Vercel production secret. The daily $2 gateway key and project budgets constrain spending. Direct chord search has no model charge. Model results go through the same chord simplifier and transposer as sourced charts, and each server instance stops after 25 model calls per day.

## Data (all on the device)

| Where | Key | Holds |
| --- | --- | --- |
| localStorage | `uke-master-v1` | `lang`, `onboarded`, `goal` (song, mastery, check-in history), `journeyVersion`, `journeyStartedAt`, `previousJourneys`, `theme`; legacy `doses`, `log`, `xp`, `changes` are archived during migration |
| localStorage | `uke-install-dismissed` | whether the install banner was closed |
| IndexedDB | `uke-master` / `rec` | up to 30 microphone recordings |

These original storage names belong to Edu and stay unchanged. Theo uses `uke-master-v1-theo` (localStorage) and `uke-master-theo` / `rec` (IndexedDB); Nino uses `uke-master-v1-nino` (localStorage) and `uke-master-nino` / `rec` (IndexedDB), each with the same shapes and their own recording limit. `js/profile.js` selects the learner once per page load: default Edu, `?profile=theo` for Theo, `?profile=nino` for Nino. Backups include a `learnerProfile` tag and remain per learner; they do not contain recording audio. See ADR 0005.

Evidence levels: `mic` (verified by the microphone) and `self` (self-reported). Tuning check-ins do not count toward song mastery. The old `placement` level remains only in archived journeys.

## Known gaps

- Microphone thresholds are untested on a real ukulele and phone.
- No sync between devices or back to Notion (manual report / backup only).
- Automatic song search needs a network connection and a reliable source. The app shows a retry when analysis cannot find one; it does not accept pasted AI output.
