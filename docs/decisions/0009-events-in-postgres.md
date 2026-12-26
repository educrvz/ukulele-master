# 0009 — App events also go to the app's own database

Date: 2026-12-26 · Asked by: Edu (a dashboard of who uses the app and whether they had problems) · Status: proposed until the pull request is merged

## Context

ADR 0007 sends events and errors to Notion, which needs a key that does not exist yet, so `/api/log` answered 503 and no error ever left a phone. Two flaws hid that: closing the app sent a beacon and counted it as delivered although the server refused it, and events did not say which family they came from.

## Decision

1. `/api/log` stores each event in Postgres (`app_events`, created on first use by `lib/events.js`). Notion stays optional and additional. With neither, the answer is still 503 and phones keep their queue.
2. The family comes from the signed-in session, never from the request body. Events without a session are kept without a family and shown apart.
3. Every event has a stable id, so sending twice is harmless. A beacon no longer counts as delivered, and each phone offers its kept events (up to 200 per learner) once more after the update.
4. The operator view (`tools/family-desk.cjs`) reads the table. It stays on the operator Mac: no public route, no names in the repo.

## Consequences

- The Notion key is no longer needed to see errors and use. It is only for having the same rows in Notion.
- What is stored is what ADR 0007 already described: event type, song title, lesson step, result, a short error text, app version and a random device id. A search that failed keeps the words typed. Feedback text is not copied, because `feedback_entries` has it.
- The route is open, so it is capped per rolling day: 3,000 events from signed-in families, 300 from everyone else.
- To undo: revert the pull request; the table is unused by older code and can be dropped.
