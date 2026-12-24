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
| Cecilia's gift (4th family, Portuguese only) | family live on production; card and link on Edu's Desktop | Edu: send it; confirm her age; say whether a painted portrait may be made from her photos |
| Support by WhatsApp (bot → leader → Edu) | Edu said yes on 24 Dec. [support-agent PR 32](https://github.com/dccrvz/support-agent/pull/32) adds the project (CI green, 188 tests); first Codex review rejected it, fixes made, second review running. Not merged; no family phone registered. For this project support never opens pull requests in this public repo, so the FAQ is updated by hand | second review; Edu: the phone numbers to allow |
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
