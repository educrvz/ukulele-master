# Runbook

## Where things live

| Thing | Location |
| --- | --- |
| Live app (the one to use and install) | https://ukulele-master-two.vercel.app/ (open to anyone with the link since 2026-12-15; previews need Vercel sign-in) |
| Code | https://github.com/educrvz/ukulele-master (public, branch `main`) |
| Main hosting + branch previews | Vercel project `ukulele-master` in team `educrvzs-projects`, connected to the GitHub repo; deployment protection enabled |
| Old public address | https://educrvz.github.io/ukulele-master/ redirects to the private app, transferring local progress in a URL fragment |
| Local folder | `~/Documents/Codex/2026-11-23/i-want-you-to-create-a/work/ukulele-master` |
| Learner's record | Notion: [Ukulele — lessons, visuals & progress](https://app.notion.com/p/417eeae1044a8102acf7dc2bdce60a7a) |
| App guide in Notion | [Ukulele Master app — guide & documentation](https://app.notion.com/p/421eeae1044a8113b377fd6bcdeb3c94) |

### Progress when moving addresses

Use the **Edu / Theo / Nino / Amanda** switcher (bottom of left sidebar on desktop, top bar on phone) on the existing production address. Edu resumes the original saved journey. Direct links: https://ukulele-master-two.vercel.app/?profile=theo (Theo — restored *One Love* by Bob Marley) and https://ukulele-master-two.vercel.app/?profile=nino (Nino — *We Are the Champions* by Queen, 1-finger `Fadd9`/`C7` in Key F) and https://ukulele-master-two.vercel.app/?profile=amanda (Amanda — *Ainda Bem* by Marisa Monte, in Am). Each profile has separate local progress and recordings; no browser sign-in change is needed. Reload/bookmark preserves the selected URL; opening the base URL defaults to Edu. Export a backup separately from each learner's Diary. Imports reject backups tagged for another learner; legacy untagged imports ask before replacing the selected learner. A rollback to pre-profile code should use the base URL for Edu; Theo's and Nino's separate stored data remains but older code cannot display it.

Saved progress belongs to the web address it was made on. Version 3 archives prior course state in `previousJourneys` under the same localStorage key and starts new song setup. Archive data is included in Diary backup export. Previous IndexedDB recordings remain stored on that device under Previous journeys in Diary. The JSON backup and old-origin transfer exclude recording audio. Opening the old GitHub Pages address online redirects to Vercel with the saved `uke-master-v1` state in the URL fragment. Vercel imports it if no state exists there; if there is already state, it asks before replacing it. The source copy remains on the old address. IndexedDB microphone recordings do not transfer. Preview deployments have their own origin and local progress.

### Vercel settings

- Framework: none (static files plus `api/search.js`, `api/song.js`, `api/auth.js`, `api/sync.js`, `api/feedback.js`, and `api/log.js`; `package.json` holds server-only `@neondatabase/serverless` and `@vercel/blob`).
- Test a family card from zero: scan `local-cards/card-test.png` (`?code=TEST-UKE&fresh=1&as=deia`, or `as=fe`). Each scan puts the sandbox family `test` back to the chosen family's seed roster (server: `resetSandbox` in `lib/db.js`; device: `wipeLocalFamily` in `js/sync.js`) and signs out other devices of the sandbox. Typing `TEST-UKE` by hand joins without resetting. Real families cannot be reset this way. Rebuild the card with `python3 tools/build-cards.py --test-card-only` (touches no real card).
- Sign-in guards (2026-12-23): wrong Family Codes and wrong QR tokens are counted per hashed IP in Postgres table `join_failures` (raw IPs are never stored; rows older than a day are pruned). A valid QR token always joins. A correct typed code joins unless the same IP made 10 wrong guesses in the last 15 minutes, or, while the whole app sees 200+ wrong guesses in 15 minutes, unless that IP made any wrong guess (then the app says "wait 15 minutes or scan the QR code"). Storage errors never block a join. Kill switch: set Vercel env `JOIN_THROTTLE=off` and redeploy. To lift a throttle at once, Edu can run `DELETE FROM join_failures;` in the Neon console. Sessions record how they were opened (`sessions.method`: `token`, `code`, `email`; `NULL` for sessions made before this). Linking a parent email (`link-email`) needs a QR- or email-opened session plus a 6-digit code sent to that address, so it is off until `RESEND_API_KEY` is set; an email can belong to one family only. `/api/feedback` takes the family from the session (cookie or Bearer), never from the request body: 30 per session per day; senders without a session (local learners) are stored with `verified = false`, `family_id = NULL`, capped at 10 per IP and 60 in total per day. `/api/log` stays open; each Notion row's Details starts with `family: <id>` (signed-in session) or `unverified`.
- Christmas cards & avatars: `tools/make-avatars.py` generates `avatars/*.svg`; `AUTH_SECRET=<secret> python3 tools/build-cards.py` generates git-ignored `local-cards/christmas-cards.html` + PNGs with Chromium-verified QR codes (`?join=` tokens matching `lib/auth-core.js`).
- Production branch: `main`. Every push to `main` deploys to production; other branches get preview deployments.
- Plan: Hobby. AI Gateway key and project budgets are each $2/day, with 50/75/100% key alerts. These are soft caps; a crossing request may finish. Do not enable automatic top-ups or overage.
- Song search: `api/search.js` returns distinct songs from title and artist searches in a public chord index. The user selects one. `lib/chord-source.js` then keeps only short chord sequences and the source URL, transposing into supported ukulele shapes. `api/song.js` tries `openai/gpt-5-mini` with web search only if that source path fails. That model answered on the current free AI Gateway tier; direct source lookup has no model charge. The model may decline when its search results lack reliable chord details. No credits were purchased. No AI prompt or JSON importer is shown in the app.
- Find a song on the web: every search with 3+ characters also offers “Find “…” on the web”, so a song missing from the chord index (common for Brazilian children's songs) still reaches the model web search. Chart chords from either path are simplified to beginner shapes (Am7 → Am, C7M → C, D/F# → D) and transposed; diminished/augmented chords, answers without an HTTPS source and one-chord answers are refused. Spend limits: the $2/day key and project budgets are the global cap (the gateway refuses calls once a budget is reached; only the call in flight can overshoot, worth cents); each lookup makes at most one model call; and `api/song.js` stops a warm instance after 25 model calls per UTC day (HTTP 429, shown as “daily limit”). That last counter is per instance, not global. A shared persistent counter would need a storage service (e.g. Upstash Redis via Vercel Marketplace), which is not set up.
- Access (changed 2026-12-15, Edu's decision, so Amanda and future learners can open it): Vercel standard protection, SSO `deploymentType: prod_deployment_urls_and_all_previews`. The production address opens for anyone with the link (HTTP 200); preview and deployment-specific URLs still need a Vercel sign-in. No personal data is on the server; exposure is the AI song lookup (capped $2/day) and `/api/log` (validated, row-capped). To lock production again: `npx vercel api /v9/projects/prj_hNoIaFcyU5Rxr7E5vVmAINprvWZB -X PATCH --input <file with {"ssoProtection":{"deploymentType":"all"}}>`; the Mac app keeps working through its bypass key, other learners would be locked out. The GitHub Pages address is a public redirect only.
- Learners: anyone can be added from the app (learner picker → Add learner) or with an invite link from that learner's Diary (Copy link). Each device keeps its own learner list and progress.
- Event log: `js/log.js` keeps each learner's last 200 events on the device (`uke-log-<id>`, also in the Diary backup) and sends them to `/api/log`, which writes rows to the Notion database [Ukulele Master — app events](https://app.notion.com/p/437eeae1044a8178990ff526b3c33c9d). Needs Vercel production env `NOTION_LOG_TOKEN` + `NOTION_LOG_DB`; without them the route returns 503 and devices keep events queued. Local runs (127.0.0.1) and `?nolog=1` never send.
- `.vercel/` (local link file) is git-ignored. Re-link a fresh clone with `vercel link --yes --project ukulele-master --scope educrvzs-projects`.

## Adding a gift family that is not in the seeds

For one more person or house after the Christmas cards (first use: 2026-12-24). Nothing about them goes into Git.

1. Write `local-cards/family-ID.json` (git-ignored): id, name, joinCode, defaultLang, learners with id, name, role, age, mode, avatarUrl, emoji and a starting `state` (copy the shape from `seedState` in `lib/db.js`). Add `"ptOnly": true` to a learner's state for Portuguese only with no letter note names (`js/solfege.js`).
2. Add `avatars/ID.svg` for each learner (this file is public; a drawing, never a photo). To match the family portraits: generate a painted storybook bust from reference photos kept in git-ignored `local-cards/ref-photos/ID/` (image model with one existing `local-cards/avatars-raw/*.jpg` as the style sample; describe a costume, do not name a character), save the chosen 1024 px result as `local-cards/avatars-raw/ID.jpg`, then `python3 tools/pack-avatar.py local-cards/avatars-raw/ID.jpg ID '#ring' '#fill' avatars/ID.svg`.
3. `vercel env run -e production -- node tools/add-family.cjs local-cards/family-ID.json local-cards/ID-join-token.txt` (same Node and Vercel CLI as the family view). It creates the family with a random invite token and writes the token only to that file. Safe to run twice.
4. `python3 tools/build-gift-card.py local-cards/family-ID.json local-cards/ID-join-token.txt local-cards/ref-photos/ID` builds `local-cards/cartao-ID.png` and `local-cards/ID-link.txt`. Send the picture and paste the link next to it: a QR on the same phone cannot be scanned.
5. To take a family away again, delete its row from `families` (learners and sessions go with it).

## Family support on the operator Mac

The Desktop launcher Ukulele — Famílias runs `vercel env run -e production -- node tools/family-desk.cjs` from this checkout (Node 24, authenticated Vercel CLI). Add `--check` after the filename for a read-only health check without opening a window. No new credential is created. The CLI passes the existing project's environment to this local process. Do not point it at untrusted code. The launcher uses the installed nvm Node and cached Vercel CLI. Refresh those paths after upgrades.

The view (rebuilt 2026-12-26) answers three questions: who is using the app, who had a problem, and who to write to. It opens with five numbers, which `--check` also prints, then one card per family, the ones that need attention first:

| Status | Means |
|---|---|
| Teve problema | an app error or a 👎 message in the last 7 days |
| Parou de usar | no sign of use for 5 days or more |
| Entrou, ainda sem treino | someone got in, no exercise saved |
| Ainda sem sinal de uso | nobody signed in since Christmas; earlier sign-ins may be our own tests |
| Usando | practised, and used in the last 5 days |

Each card has the problems, one line per person (last use, practice days in the last 14, totals), the phones that signed in, and three messages in Portuguese to edit: a check-in, a problem, an update. "Abrir no WhatsApp" opens WhatsApp with that text; the person and the send are chosen there. The page stores no phone number and sends nothing. The operator's own family gets no message box, and the test card is listed at the bottom, uncounted. Phones of the same kind in one family share a line, because a session keeps only the first 24 characters of the browser's name.

App errors and app opens come from `app_events` (ADR 0009) and appear only after that version is published and each phone opens the app once online. Before that the page says so and everything else works.

`node tools/family-desk.cjs --demo` shows made-up families; it needs no database, Vercel login or package. Family support for the families themselves: `docs/SUPPORT.md` (bot FAQ) and `docs/leader/` (project leader pack).

An ephemeral loopback URL expires when the 30-minute server shuts down. Keep it private. Click Refresh for current state, or relaunch after expiry. Only synced progress is visible. Activity is not inferred from an account creation timestamp. Messages are the last 60 self-reported submissions, newest first. No audio loads until requested. Never share learner data or recordings. If this fails, check Vercel login and database connectivity. To roll back the local dashboard, remove its shortcut and let the process expire. No migration or public route is involved.

## Run locally

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/. The service worker also runs on localhost, so after changing files reload twice, or tick "Update on reload" in the browser's developer tools (Application → Service Workers).

## Test

```bash
python3 tests/smoke.py
```

Must end with "All checks passed." It needs the local server above and Python Playwright with Chromium. It never opens a visible window. Run `node tests/v2.test.js`, `node tests/auth-sync-api.test.js`, `node tests/log-api.test.js`, `node tests/song-api.test.js`, `python3 tests/v2-ui.py`, `python3 tests/kids-session.py`, and `python3 tests/family-sync.py` after UI, sync, or API changes.

For profile/storage changes also run `python3 tests/profiles.py` (must end with "All profile checks passed"). This verifies a synthetic 12/18 Edu journey, independent Theo setup/check-ins/recordings, concurrent tabs, backups and offline switching.

Run `python3 tests/theo-setup.py` for Theo's one-finger restart: Am/C only, 60 BPM, five minutes/day, English/2026-12-31 defaults; archival of an existing goal even with the old One Love setup marker; later edits/progress surviving reload; and bundled title/artist search when remote suggestions fail. The `appliedSetups` marker in Theo's state must be kept in backups; do not remove it to force an unwanted reset.

## Deploy

1. Work on a branch, run the smoke test and song API test, inspect phone screenshots, then open a pull request.
2. Merge into `main`. Vercel deploys the static files and the function; GitHub Pages updates its redirect.
3. Open the protected live URL and test a song lookup. Installed copies update themselves the next time they are opened online; a "New version ready" notice offers a reload.

## Roll back

Revert the bad commit on `main` and push:

```bash
git revert <commit>
```

```bash
git push origin main
```

Vercel and Pages redeploy the previous state. Saved progress is not touched by a rollback, because it lives in each browser.

## Native macOS app (no Brave browser chrome, stays on its Space)

Run `./macos/build-macos-app.sh` to compile and install `/Applications/Ukulele Master.app` (760 KB native `arm64` AppKit + `WKWebView` app, `com.dccruz.ukulele-master`). It uses `WKWebsiteDataStore.default()` so Vercel sign-in, learner progress, and recordings persist natively, grants microphone access for the live tuner/checks, and uses `.managed` window behavior so it stays on the Space where you open it.

**Moving progress from Brave (v5.5.0):** WKWebView storage is separate from Brave's. In the Brave copy, Diary → *Move my progress to the Mac app* copies `UKE-IMPORT-ALL:` + the JSON of `uke-master-v1`, `-theo`, `-nino` and `-amanda` to the clipboard and opens the short link `ukulelemaster://import`. On launch, on that link, and on a Dock click, the Mac app reads the clipboard, clears it, and injects the payload as `window.__ukeImportAll` (a document-start user script, removed after the load). `js/migrate.js` writes the learner keys before the app starts, and asks before replacing different local progress. Voice recordings (IndexedDB) do not move. Why the clipboard: v5.4 put the whole payload in the link, and Brave dropped it silently. macOS logged no launch attempt on 2026-12-09. The older `#uke-import-all=` hash route still works for short payloads. Check the scheme with `lsregister -dump | grep ukulelemaster`.

## Force every device to drop its cached files

Only if a broken file got cached. Change the `CACHE` name in `sw.js` (currently `uke-master-shell-v16`) and deploy. New sound assets, avatar SVGs, or JS scripts must be in `SHELL`. Dynamic `/api/` requests are never cached. Old caches are deleted when the new worker activates.

## Change the app icon

Edit `icons/icon.svg`, then:

```bash
python3 tools/make-icons.py
```

## Secrets and credentials

| Credential | Scope | Expiry | Notes |
| --- | --- | --- | --- |
| ElevenLabs conversion key | Offline production of course audio only, supplied through a private card | Revoke after this run. Provider expiry unverified. | No browser or deployment secret. For future work use a new restricted key for Music or Speech to Speech as needed and an approved credit cap. The conversion, auditions and final music renders used 7,436 of 7,500 authorized credits. **2026-12-24:** a new key came through a private card for the voice-changer run (`docs/cantigas.md`); 6,630 credits used (89,852 → 83,222 on the account). Its scope, cap and expiry were set by Edu and were not verified by the session: it listed voices, read the subscription, created one voice ("Ukulele Cantigas - Voz A", `ruO0GGWozaEPvdbyRy3U`) and ran speech-to-speech. Edu revokes it when the song work is finished. |
| `AI_GATEWAY_API_KEY` (key ID `uOZwbMCBrfoey3IkBJmp9q0TvytDWZLLrPYPc23MymX45t8D`) | Vercel AI Gateway, team `educrvzs-projects`, production secret in project `ukulele-master`; no browser access | 2027-02-22 (90 days from creation) | $2/day key budget, 50/75/100% alerts; $2/day project budget. Renew with a new 90-day key, replace the production secret, deploy, then revoke the old key. Never commit the value. |
| Vercel Deployment Protection automation bypass "Ukulele Master Mac app (Edu Mac) 2026-12-09" | Project `ukulele-master` only; lets the native Mac app open the protected site without a Vercel sign-in (sets the `_vercel_jwt` cookie). Grants viewing the site and calling its `/api/` routes (AI spend still capped at $2/day). | No expiry: Vercel bypass secrets do not support one. Review date 2027-03-09. | Value only in `~/.config/ukulele-master/vercel-bypass` (mode 600) and in the installed app's Info.plist (`UKVercelBypass`, added by `macos/build-macos-app.sh`). Never in Git. Created with `npx vercel api /v1/projects/<id>/protection-bypass --method PATCH` (the Vercel MCP lacks permission). Revoke: same call with `{"revoke":{"secret":"…","regenerate":false}}`, or Vercel → Project → Settings → Deployment Protection. After a rotation, write the new value to the file and rerun the build script. |
| `NOTION_LOG_TOKEN` — **WAITING ON SECRET**, plus `NOTION_LOG_DB` = `437eeae1044a8178990ff526b3c33c9d` (already set on Vercel production & preview) | Notion internal integration "Ukulele Master logger": capability **Insert content only**, access to the one database [Ukulele Master — app events](https://app.notion.com/p/437eeae1044a8178990ff526b3c33c9d). Used by `api/log.js` and `api/feedback.js`. Optional since ADR 0009: errors and use reach the private view without it. | No expiry: Notion integration secrets do not support one. Review date 90 days after creation; rotate if a leak is suspected. | `NOTION_LOG_DB` is set on Vercel. Edu creates the secret at notion.so/profile/integrations, runs `npx vercel env add NOTION_LOG_TOKEN production`, and redeploys (`git push` / `npx vercel --prod`). |
| `POSTGRES_URL` (`ukulele-master-db`, Neon `free_v3`, `gru1`, `store_2SeOdsRJZazTHh8w`) | Vercel Neon Marketplace integration on `ukulele-master` (`production` & `preview`) | Managed by Neon integration; rotate via Vercel Storage dashboard if leaked | Stores seeded families (`edu`, `fe`, `deia`), email OTP sessions/codes, per-learner JSON state (`/api/sync`), and feedback metadata (`/api/feedback`). |
| `BLOB_READ_WRITE_TOKEN` (`ukulele-master-media`, `private`, `gru1`, `store_ZqP83VeuF5xiSuJJ`) | Private Vercel Blob store connected to `ukulele-master` (`production` & `preview`) | Managed by Vercel Storage | Stores 30 s voice notes uploaded via Feedback (`/api/feedback`), served only through HMAC-signed `/api/feedback?audio=...&sig=...` requests. |
| `AUTH_SECRET` | Vercel secret (`production` & `preview`, 32-byte random hex) | Review / rotate yearly (re-run `tools/build-cards.py` after rotation so QR tokens match `lib/db.js`) | HMAC-SHA256 key deriving Christmas `?join=` tokens (`lib/auth-core.js`) and signing voice-note audio playback links. Never commit or pull in plaintext. |
| `RESEND_API_KEY` (optional, not yet set) | Scoped transactional sending key for `/api/auth?action=request-code` and `?action=link-email` | Recommended 90-day expiry | Enables live 6-digit email OTP sign-in for public families outside the 3 seeded Family Codes (`EDU-UKE`, `FE-UKE`, `DEIA-UKE`), and verified parent-email linking. Without it, linking an email is refused. |
| `JOIN_THROTTLE` (optional, not set) | Plain flag, not a secret | n/a | Leave unset (throttle on). Set to `off` only as an emergency switch if real families get "too many tries" at the code prompt. |

The key cannot be scoped to a single project by Vercel; the production secret and the additional project budget constrain this app. Check budgets with `vercel --scope educrvzs-projects ai-gateway budgets list --json`. To revoke the key: `vercel --scope educrvzs-projects ai-gateway api-keys revoke uOZwbMCBrfoey3IkBJmp9q0TvytDWZLLrPYPc23MymX45t8D --yes`.
