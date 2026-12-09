# ADR 0005: Separate local learners on the same origin

Date: 2026-11-29. Status: accepted.

## Decision

The top-bar learner selector offers Edu, Theo, and Nino (added 2026-12-04), and Amanda (`?profile=amanda`, added 2026-12-09; storage `uke-master-v1-amanda` / `uke-master-amanda`). The default URL is Edu; `?profile=theo` selects Theo and `?profile=nino` selects Nino. Switching navigates on the same origin and stops practice tools. Each page keeps its profile for its whole lifetime, so asynchronous callbacks and separate tabs cannot accidentally save into another learner's state.

Edu retains `uke-master-v1` localStorage and the `uke-master` IndexedDB database, without migrating or copying his existing journey. Theo uses `uke-master-v1-theo` and `uke-master-theo`; Nino uses `uke-master-v1-nino` and `uke-master-nino`. Each learner has separate onboarding, language, song, deadline, mastery, check-ins, archives, theme, and up to 30 recordings.

Backups remain individual state objects for compatibility, with an added `learnerProfile` field and learner name in the filename. Imports reject a labeled backup for the other learner and confirm replacement for the current learner. Older unlabeled backups are still accepted after confirmation. JSON backups exclude recording audio, as before.

## Consequences

No accounts, server storage, new credentials, or cloud sync. The old-address progress transfer continues to target Edu's original key. Both profiles use the shared cached app shell offline. A fresh visit to the base address defaults to Edu; Theo's bookmark and reload keep his profile. Browser Back/Forward returns to the corresponding learner. These are convenient local profiles, not access-control boundaries.

## Verification

`python3 tests/profiles.py` seeds a synthetic Three Little Birds journey displaying 12/18 (11 mastered lessons plus today's tuning), then checks preservation across profile changes, independent song/check-in/recording storage, concurrent tabs, reload, labeled backup import/export, and offline switching. It never reads or writes Edu's real browser profile.
