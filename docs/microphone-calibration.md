# Microphone calibration — uke-1

## Status on 2026-11-29

**In progress.** The automated suites pass. Edu reports: “I think one was missed, but the last one worked well.” The latest attempt is a positive live result; the possible missed strum has not been localized to a chord/exercise. The available replay is an incomplete exercise and cannot resolve that uncertainty. `CHORD_MIN` remains **0.72**, `CHORD_ENERGY_MIN` remains **0.45**, and the candidate margin remains **0.04**. Lowering the fit threshold alone is not supported by this evidence: speech already produces an accepted candidate in the general strum counter.

[Live app](https://ukulele-master-two.vercel.app/) · [deployed detector fix, PR #12](https://github.com/educrvz/ukulele-master/pull/12) · [Notion follow-up](https://app.notion.com/p/427eeae1044a812c946ddfc24ccf4eae)

## Source and method

- Code checked: `125f598` on `main`, including the PR #12 detector. Only documentation/status changes follow this check.
- Private local source: `~/Library/Application Support/scrawl/captures/scrawl-1795871805957-8e1-8.scrawl/audio.wav` and its `scrawl.json`. This is Edu's original incomplete C → G → C → G demonstration, with speech around and during playing. It is **42.752 seconds**, PCM16 mono at 16 kHz; SHA-256 `40da57a68836a640dc7785e2d5715bd9b2e1d3b38373478d836335558e0a7084`.
- The 2026-11-28 log describes a 46.5-second file. Its relationship to this original 42.752-second source is not established; it may reflect an export or a duration discrepancy. Preserve the earlier log rather than assuming identical replay inputs.
- Node: `tests/lib/audio-harness.js` resamples the WAV to 48 kHz and feeds the real `DSP.FrameAnalyzer` and `makeCheck` implementations. All four checks below consume the same frames, using the C/G candidates. Candidate fit, chord energy, ring ratio and margin are computed at each settlement from its pending accumulator.
- Browser: headless Playwright Chromium with `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, `--use-file-for-fake-audio-capture=<absolute WAV path>`, and `--autoplay-policy=no-user-gesture-required`; context microphone permission granted. A fresh local context calls `Mic.start(frame => checks.forEach(check => check.feed(frame)), false)` for 42.8 seconds and then `Mic.stop()`. This exercises the app's real dual Web Audio analysers and microphone frame loop. The app's recording store is not used.
- No personal recording, transcript, audio extract, or saved learner progress is committed. Scratch replay scripts and numerical traces are outside this repository in the originating Codex chat's `work/` folder.

## Observations

| Check / specification | Node replay | Chromium microphone replay |
| --- | --- | --- |
| `strum`, `n:999`, chords C/G | 6 accepted candidates; one during speech at 16.02 s | 6 accepted candidates; one during speech at 16.23 s |
| `chords`, sequence C/G/C/G, `per:1` | Does not pass; hits `[1,2,0,0]` | Does not pass; hits `[1,2,0,0]` |
| Same sequence, `per:2` (current lesson) | Does not pass; final hits `[0,0,0,0]` after early switches | Does not pass; final hits `[0,0,0,0]` after early switches |
| `changes`, pair C/G | 2 switches; final chord C | 2 switches; final chord C |

The chord-sequence checks accept three playing events, classified **C, G, G**. In Chromium their detection times are approximately **27.96, 30.54, 34.68 s**, with fit **0.882–0.979**, energy **0.696–0.768**, and candidate margins **0.377–0.651**. These clear events are comfortably above `CHORD_MIN`; the intended intervening C is not established as an accepted C. The spoken demonstration supplies intent, not proof that each played shape sounded cleanly.

No chord-sequence candidate is accepted during the opening 26.5 seconds of speech. This confirms rejection for that part of this source, not universal speech immunity: the shorter general strum window accepts a speech candidate with fit **0.781**, energy **0.474**, and ring ratio **1.173**. The fast change check also differs from the chord-sequence check; it must not be treated as proof that three correct switches were recognized.

Both replays correctly keep the two-strum exercise incomplete. This is a negative case, not a successful full two-strum performance. Replaying it repeatedly, duplicating isolated snippets or passing synthetic tests cannot substitute for the missing positive check.

## Next concrete check

Edu’s latest feedback is recorded above. Waiting on **which chord/exercise had the possible miss, or a repeat at the next practice**, review **2026-11-30** in the [Notion task](https://app.notion.com/p/427eeae1044a812c946ddfc24ccf4eae). No new recording is required to report the result.

1. Identify the exercise/chord from the possible missed strum. If it is not remembered, check it at the next normal practice; do not reset or restart the learning journey. Open the existing production URL in the usual phone browser to keep its saved progress. Tune, then choose a C/G two-strum chord-change exercise from the roadmap.
2. Speak briefly without playing: the first box should stay at `0/2`.
3. Play the requested full sequence with **two quiet, clean downstrums per box**, pausing as instructed to switch. Each box should show `0/2` → `1/2` → complete, advancing once per strum.
4. Use Again and switch after only one strum: the exercise must stay incomplete. Report any chord that is missed or any speech/extra count.

Completion requires a correct full exercise advancing once per played strum, no advance from speech, rejection of an early switch, and passing listening/browser tests after any evidence-based tuning. If a clean strum is missed, inspect onset detection, ringing, loudness, energy and candidate margin before changing `CHORD_MIN`. Phone installation/PWA behavior remains the separate `uke-2` item.

## Checks run

- `node tests/listening.test.js` — all listening checks passed, including 17 synthesized chord shapes, speech/noise rejection, two-strum counts and chord switches. Its diagnostic still reports 17 counts for 16 synthesized strums under continuous talking; passing the suite is not a claim of perfect recognition.
- `python3 tests/smoke.py` — all browser checks passed: bilingual lesson flow, progress preservation, mobile layout and offline audio.
- `node tests/migrate.test.js` — progress transfer passed.
- `node tests/song-api.test.js` — sourced lookup and fallback contracts passed.
- The two private real-recording replays above — observations recorded, **full calibration not passed**.
