# Cleanup candidates (dead-code audit, 2026-12-23)

**Status: recommendation only. Nothing has been deleted.** Consider these items when you next work on
this project. Re-check each item before acting on it: the evidence below was gathered on commit
`22028b8` on 2026-12-23 and may have drifted.

- **Proven**: no imports, dynamic references, scripts, CI or scheduled jobs, or callers in Edu's other repos
  and skills were found.
- **Unproven**: it looks dead, but something is still missing (usually a deployed route, a manual use, or Edu's
  confirmation). Close that gap first.
- **Retired AI models**: these need an upgrade, not a deletion.

## How to remove an item without losing history

1. **Tag before deleting.** On the last commit that still has the files, run
   `git tag -a archive/<yyyy-mm>-<topic> -m "<what, why, audit date>"` and then `git push origin --tags`.
   A tag keeps the files reachable even if branches change later.
2. **One small PR per item.** Run the tests before and after. In the PR description, and in `docs/ARCHIVE.md`
   (create it if it doesn't exist), record the tag, the paths and the restore command:
   `git checkout archive/<tag> -- <path>`.
3. **Large binaries and data** that someone may still want: attach them to a GitHub Release on that tag
   (or move them to Drive) instead of keeping them in the tree. Deleting files from the tree does not make
   the clone smaller. Only a history rewrite does that, and it is not recommended.
4. **Docs that carry useful history**: move them to `docs/archive/` with a one-line "superseded by …"
   header instead of deleting them.
5. When an item is done or rejected, update this file and add a `PROGRESS.md` entry.

The cross-repo summary of all 51 repos is in Edu's Notion task "Dead-code cleanup across all repos".

## Findings

- Tests: all 6 Node suites pass on main (`node tests/{v2,listening,migrate,song-api,log-api,auth-sync-api}.test.js`; auth-sync-api needs `npm ci` first). The 17 Python Playwright suites were not run (they need a local server and take more than 3 min).
- Deploy: Vercel project `ukulele-master` serving https://ukulele-master-two.vercel.app (AGENTS.md; HTTP 200). GitHub Pages only redirects (`.nojekyll`).
- The rest of the JS is clean. A scan of every declared function/const across `js/ api/ lib/` found no unreferenced names apart from one-off local helpers. Every `/api/*` file is called from `js/`. Both npm deps are used (`lib/db.js` and `api/feedback.js`).

### Proven
| # | candidate (paths) | category | lines removed | risk | proof |
|---|---|---|---|---|---|
| 1 | Archived 48-dose course in `js/data.js` lines 71–516 (`ISLANDS`, melody helpers `N`/`mel`/`Q`, `DOSES`, the strum-chords loop, `dailyDose`), plus `ISLANDS, DOSES, dailyDose` in the `window.UKE` export (line 518) and the two DOSES checks in `tests/listening.test.js` lines 84–91 | replaced feature (v1 course next to the song-first v3 journey) | 446 + 8 test lines | med | `git grep -n "DOSES\|dailyDose\|ISLANDS\|\.isl\b" \| grep -v ^js/data.js` → only `tests/listening.test.js:85,91`. Every runtime consumer reads `const U = window.UKE` and uses only `U.CHORDS/OPEN/STICKERS/STR/chordStickers/noteName/notePt/noteShort/pc` (`git grep -noh "\bU\.[A-Za-z]*" js \| sort \| uniq -c`), with no `UKE.DOSES`. Nothing in outside repos or skills references it. ADR 0003 and ADR 0006 say the course is no longer reachable. **Caveats:** `docs/CONTEXT.md:23` says it "remains in js/data.js for reference" (a deliberate keep, so ask Edu), and the listening test uses DOSES sequences as mic-checker regression input, so move a few sequences into the test if it is deleted. The saved `S.doses` history in `app.js` is separate and must stay (archived journeys). |

### Unproven (looks dead, can't prove)
| candidate | why it looks dead | what's missing to prove it |
|---|---|---|
| `docs/borboletinha-pilot.md` (72 lines) and the "Offline vocals · Take A" section of `docs/cantigas.md` (~8 lines) | Stale docs: they describe Eleven Music / Piper vocal MP3s that PROGRESS 2026-12-22 says were all removed (`audio/*/guide-*.mp3` gone; the app now uses a Web Audio melody) | Edu decides whether the pilot notes are still useful history. Rewrite, don't just delete, because the vocal pipeline (`tools/cantigas/elevenlabs_convert.py`) is waiting for a key |
| `docs/plans/2026-11-26-001-feat-song-first-lessons-natural-audio-plan.md` (284 lines) | Front-matter `status: active`, but the plan shipped (ADR 0003, v3+) | Edu's convention on keeping finished plans. Fixing the status to `completed` is a safe minimum |
| README.md statements "no build step or npm dependencies" and "Vercel sign-in required" | Contradicted by `package.json` (2 deps) and by open access (ADR 0007/0008) | Doc fix, not deletion |
