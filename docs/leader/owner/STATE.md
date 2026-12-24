# Ukulele Master — where it stands

Last updated: 2026-12-24 (written by hand in a Claude Code session; not yet refreshed nightly).
Dated claims: verify against `PROGRESS.md`, the Notion task and the operator view before relying on them.

## Now

- **Live:** https://ukulele-master-two.vercel.app/ at commit `141ace4` plus docs. Freeze on 24–25 Dec:
  blockers only.
- **Christmas gift flow, checked 24 Dec (headless, sandbox card):** scan → sticker guide (4 steps) →
  "Quem vai tocar?" with the right four people → every learner reaches a first lesson, for both
  Fê's and Deia's rosters, Android-sized Chromium and iPhone-sized WebKit. The three printed QR
  tokens are accepted by production.
- **Not checked by anyone yet:** a real phone, a real ukulele, real stickers, a real microphone.
- **Usage, 24 Dec (operator view):** 1 of 3 families has signed in (1 device), 4 of 12 people opened
  a profile, 0 saved practices, 0 feedback messages on the server.

## Open items

| Item | Stands | Waits on |
|---|---|---|
| First real family use | cards printed; delivery at Christmas | Fê's and Deia's families |
| Sung voice in the six cantigas | removed from the app 22 Dec; on 24 Dec all six were sung again in "Voz A", rhythm-locked, both tempos, in `~/Music/Ukulele Master/Vozes 2026-12-24/` (not in the app). Method and measurements: `docs/cantigas.md` | Edu: listen, pick the voice and the octave for two songs; then a small release |
| Other one-finger course songs (about 27 more sheets) as modules with sung audio | not started; sheets are PDFs inside the Drive archive; each needs a syllable-by-syllable score | Edu: which songs first; next session |
| Support by WhatsApp (bot → leader → Edu) | `docs/SUPPORT.md` and this pack drafted; not connected to `dccrvz/support-agent`; no family phone registered | Edu: yes to connect, and which family phones |
| Leader channel and Notion leader page | not created; "ukulele" is not yet a value of the Task Database "Leader" field | Edu: yes to create |
| Practice events to Notion (uke-6) | `/api/log` answers 503 | Edu: `NOTION_LOG_TOKEN` |
| Microphone thresholds on a real ukulele (uke-1) | one possible miss, not located | Edu: next practice |
| Dead-code cleanup | candidates listed in `docs/cleanup-candidates.md`, nothing deleted | nobody; do after the freeze |

## Unverified in the support pack

- "Adults change the song by tapping its name at the top" — the control exists; the full path was
  not walked.
- iPhone microphone path (Ajustes → Safari → Microfone) — written from general knowledge, not
  tested on a device.

## Questions the leader should be able to answer

- Is it safe to change X before the families' first use? (Freeze rule; sandbox card for tests.)
- Who has used it? (Operator view; `tools/family-desk.cjs --check` prints the five headline numbers.)
- Can we add a song or a family? (`CAPABILITIES.md`.)
