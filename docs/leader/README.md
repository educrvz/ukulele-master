# Ukulele Master — leader pack

Last updated: 2026-12-24

> What the **project leader** reads: the model that holds the full context of this project, so Edu
> gets back up to speed in minutes, and the second line between the family support bot and Edu
> (bot → leader → Edu, project-kit `docs/SUPPORT_CHAIN.md`). It is also who Edu calls to review and
> work on pending items. **Never here:** secrets, phone numbers, e-mails, family codes, QR links.
> The repo is public. The client-facing bot never receives this folder.

## What this is

A song-first ukulele practice app (static PWA on Vercel, pt-BR and English) that Edu built for
himself and his sons, then gave to his two sisters' families with a ukulele and a printed QR card
for Christmas 2026. Three family accounts, twelve learners, from a 2-year-old to adults. It is a
personal project: no client, no price, no contract. Stage: live, first real family use starts
25 Dec 2026.

## Who is who (roles, no contacts)

| Role | Who | Notes |
|---|---|---|
| Owner, sole decision maker | Edu | also a daily user (adult, mastery mode) |
| Edu's house | Edu, Amanda, Theo (7), Nino (5) | the only family with real history so far |
| Fê's house | Fê, Max, Elena (7), Mathias (5) | card printed; first scan expected at Christmas |
| Deia's house | Deia, Augusto, Julia (8), Lucas (2) | card printed; first scan expected at Christmas |
| Test card | sandbox family `test` | resets on every scan; wears Fê's or Deia's roster |

## Where everything lives

| What | Where |
|---|---|
| Code | https://github.com/educrvz/ukulele-master (public, `main` = production) |
| Live app | https://ukulele-master-two.vercel.app/ |
| Tasks | Notion Task Database, project "Ukulele Master"; main task "Christmas readiness and remote family support" |
| Rules for AI tools | `AGENTS.md` |
| What, who, architecture | `docs/CONTEXT.md` |
| Run, test, deploy, rollback, secrets table | `docs/RUNBOOK.md` |
| Lasting decisions | `docs/decisions/` (ADR 0001–0009) |
| Session log between models | `PROGRESS.md` (newest first) |
| What families may be told (support bot) | `docs/SUPPORT.md` |
| Who signed in and used it | Desktop launcher "Ukulele — Famílias" (`tools/family-desk.cjs`, Mac only, read-only) |
| Printed cards | `local-cards/` (git-ignored; QR codes are frozen) |
| Song audio production notes | `docs/cantigas.md`, `tools/cantigas/` |

## How to use this pack

- `CAPABILITIES.md`: answer "can it do this?" (built / roadmap / would be new work).
- `owner/STATE.md`: where the project stands today. `owner/HISTORY.md`: decisions, append-only.
- `team/ARCHITECTURE.md`: how it is built, for whoever works on the code.

## What the leader may do

- Alone: read; answer Edu; write drafts; run the test suites; keep STATE and HISTORY current; open
  docs-only pull requests; propose FAQ entries for `docs/SUPPORT.md`.
- Only with Edu's yes: anything sent to a family member; any change to the printed cards, family
  accounts, learner data or a live bot; spending (ElevenLabs, AI Gateway); new accounts or keys.
- Code fixes that pass every test in `AGENTS.md` may be merged to `main` (Edu's standing rule), but
  during a freeze only for blockers to joining, tuning, the first song, saving progress or support.
