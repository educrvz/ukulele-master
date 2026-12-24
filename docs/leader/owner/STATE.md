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
| Sung voice in the six cantigas | Edu rejected the voice-changer set. Four songs' earlier takes are re-timed to the score (`voz-antiga no ritmo/` in Music, not in the app); Samba Lelê and O Sapo Não Lava o Pé need fresh takes. `docs/cantigas.md` | Edu: listen to the re-timed takes |
| Other one-finger songs on file | local branch `songs/one-finger-pack` (not pushed): five public-domain songs scored and wired as garden paths without audio, three rights-uncertain ones scored outside Git, five not built; 13 uncertain spots listed in that branch's `docs/cantigas.md` | Edu: ear check of the voice approach, then of the uncertain lines |
| Cecilia's gift (4th family, Portuguese only) | family live on production; card on Edu's Desktop with one drawn cartoon (red and blue hero suit). An image generator refused to paint a portrait from her photo, so the picture is hand-drawn and simpler than the cousins' | Edu: send it; say if another try at a painted portrait is wanted |
| Support by WhatsApp for the families | Live in its simple form since 24 Dec night (support-agent `936a25e`): project added, second line on, Edu's test phone whitelisted. No real message sent through yet; relatives' numbers not added. The hardening from three rejected reviews stays in draft PR 32. Details and roll-back: support-agent `PROGRESS.md` | Edu: one test message; then the relatives' numbers |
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
