# Ukulele Master — what it can do

Last updated: 2026-12-24

## Built and live

| Area | What works today |
|---|---|
| Joining | QR on the printed card, family code typed by hand, e-mail code (needs `RESEND_API_KEY`, not set). No password. |
| First scan | One-time sticker guide (4 coloured stickers, one screen each), then "Quem vai tocar?" with the family's four people. |
| Learner types | Adult (chords, full song plan) · kid 1→2 fingers · kid 1 finger (Song Garden) · toddler (Magic Strings, no wrong note). |
| Tuning | Headstock tuner with microphone, per-string sound, "already tuned" skip. |
| Lessons | Song-first path: hold, open strings, strum, each chord of the chosen song, switches, sections. Self-report or microphone check, kept distinct. |
| Songs | Any song by search (chord index, then capped AI web lookup); six illustrated one-finger cantigas; one-finger auto-arranger for kids. |
| Song audio | Recorded CC0 ukulele samples plus a synthesised melody. Sung voice guides: **removed 22 Dec 2026**, pipeline ready, see STATE. |
| Games | Kid mini-games and the Ukulele Island map; adult Mastery Lab (hands, neck, groove, instrumental). |
| Family | Family Jam co-play in one key; progress synced per family across phones; each learner's data separate. |
| Feedback | Button in the app: text or a 30-second voice note, stored privately. |
| Offline | Installable PWA; works offline after the first load. |
| Operator view | Mac-only private dashboard: who signed in, who opened a profile, saved practices, feedback messages. |

## Roadmap (asked for, not built)

- Sung voice back in the six cantigas, in rhythm, in the voice Edu chose (ElevenLabs).
- Modules and sung audio for the rest of the one-finger songs from Edu's old course (build locally, do not release yet).
- Family support by WhatsApp: support bot with this repo's `docs/SUPPORT.md`, leader as second line.
- Practice and error events reaching Notion (`NOTION_LOG_TOKEN` missing).
- Real-ukulele microphone threshold tuning (uke-1).

## Would be new work

| Ask | Size | Note |
|---|---|---|
| A fourth family with its own card | small | seed a family, build a card with `tools/build-cards.py` |
| Usage statistics over time (days active, minutes) | medium | today only last sync and check-in counts are stored server-side; the event log goes to Notion once its token exists |
| Teacher or parent view inside the app | medium | the operator view is Mac-only by design |
| Native app in the stores | large | ADR 0001 keeps it a no-build PWA |
