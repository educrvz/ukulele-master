# Ukulele Master — where it stands

Last updated: 2026-12-24 (written by hand in a Claude Code session; not yet refreshed nightly).
Dated claims: verify against `PROGRESS.md`, the Notion task and the operator view before relying on them.

## Now

- **Live:** https://ukulele-master-two.vercel.app/ (`main`). Four families: the three Christmas ones and Cecilia's (added 24 Dec, outside the seed code). Freeze on 24–25 Dec:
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
| Sung voice in the six cantigas | Edu rejected the voice-changer set and, on 24 Dec, every re-timed old take. Both routes abandoned; the app has no sung voice | Edu: a person sings to the click, or a score-driven singing synthesizer |
| Other one-finger songs on file | local branch `songs/one-finger-pack` (not pushed): five public-domain songs scored and wired as garden paths without audio, three rights-uncertain ones scored outside Git, five not built; 13 uncertain spots listed in that branch's `docs/cantigas.md` | Edu: ear check of the voice approach, then of the uncertain lines |
| Cecilia's gift (4th family, Portuguese only) | family live on production; card on Edu's Desktop (wording fixed: she already has a ukulele). Edu finds the painted portrait not like her; two regeneration attempts were refused by the image generator | Edu: a sharp face photo or another generator; then send card and link |
| Support by WhatsApp for the families | Live (support-agent `b9e2743`): six relatives' adults and Edu whitelisted in the ukulele's own list, plus Edu's test phone. The bot has no app access, so it cannot answer about anyone's account. No real message sent through yet | Edu: one test message |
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
