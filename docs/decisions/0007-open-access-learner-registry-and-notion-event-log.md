# 0007 — Open production access, in-app learners, and a Notion event log

Date: 2026-12-15 · Decided by: Edu · Recorded by: Claude Code (Opus 5.5)

## Context

Amanda could not open the app on her phone: Vercel deployment protection covered production, and Hobby teams cannot add members. Nephews and sisters are about to join, and each new learner needed a code change. Edu had no view of practice or errors: everything lived only on each device.

## Decision

1. **Production is open to anyone with the link.** Vercel protection is `prod_deployment_urls_and_all_previews`: previews stay behind Vercel sign-in. No personal data is on the server. The exposed costs are the AI song lookup (already capped at $2/day) and `/api/log` (validated and row-capped).
2. **Learners can be added without code.** Built-in learners (Edu, Theo, Nino, Amanda) keep their storage names. Extra learners live in the device-wide `uke-learners` registry with `uke-master-v1-<id>` / `uke-master-<id>` stores. An invite link (`?profile=<id>&name=<Name>&kid=1|2`) creates the learner on another device.
3. **Events and errors go to Notion.** `js/log.js` keeps each learner's last 200 events locally (also in the Diary backup) and sends batches to `api/log.js`. The route writes one row per event to the Notion database "Ukulele Master — app events", through an insert-only integration that can reach only that database. No third-party analytics service.

## Consequences

- A link that leaks lets a stranger use the app and spend at most the AI cap. To undo, set protection back to `all`; the Mac app keeps working through its bypass key.
- Notion rows show only what learners do in the app: no lyrics, recordings or free text beyond short error messages and feedback notes.
- If Notion is down or the token is missing, devices keep events queued; nothing in the practice flow depends on it.
- Progress still does not sync between devices.
