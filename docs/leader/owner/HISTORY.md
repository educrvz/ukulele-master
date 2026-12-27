# Ukulele Master — decisions log (append-only, newest first)

- **2026-12-26 · Edu:** wants a dashboard of who has been using the app and whether they had problems, so he can
  reach out, tell them about updates or check in. He sends the messages himself.
- **2026-12-24 · Edu:** no sung voice in the app, ever, unless he asks again. All generated voice material is archived and stays out of production.
- **2026-12-24 · Edu:** Cecilia's picture must be made the same way as the family portraits (painted from photos), not drawn by hand.
- **2026-12-24 · Edu:** the relatives' adults are whitelisted on the support bot; each may only ask about their own family's use. (The bot has no app access at all, which satisfies this.)
- **2026-12-24 · Edu:** anything he should listen to must be playable from the chat; he will not look for files.
- **2026-12-24 · Edu (night):** do not over-engineer the bot. It only has to give support here and he has to be
  able to test; ship now. And Cecilia's card gets one picture only, a cartoon of her in the Spider-Man outfit.
- **2026-12-24 · Edu (evening, clarification):** one support bot serves many projects (library, 4CS, maybe Gilda,
  the ukulele). Projects are told apart by the whitelisted phone numbers: a number on no list gets no answer; a
  number on two lists is asked which project, or the bot works it out from the question. "Make sure everything is
  safe and secure." So the ukulele does join the shared service; "separate" meant no mixing between projects.
- **2026-12-24 · Edu (evening):** the ukulele is not related to 4CS in any way; keep it separate. It does not join
  the shared client support service. support-agent PR 32 is a draft on hold.
- **2026-12-24 · Edu (afternoon):** the voice-changer voices are rejected ("fake"); keep the earlier voice and fix
  its rhythm; no versions an octave higher. Build the other "1 dedo" songs on file. Yes to connecting the support
  bot, with a short list of allowed WhatsApp numbers (numbers still to come).
- **2026-12-24 · Edu:** one more gift, for Cecilia: lessons only in Portuguese, no English letters for the notes, a
  digital card for her mom (not printed).
- **2026-12-24 · Edu:** the family picker must only ever show one family's four people. A view
  across families is for Edu alone, in the administration (the Mac operator view).
- **2026-12-24 · Edu:** the ukulele joins the support chain: WhatsApp support bot with an FAQ first,
  project leader second (full context, code access, also reviews and works pending items), Edu last.
- **2026-12-24 · Edu:** wants a dashboard of who signed in, used it and tried it.
- **2026-12-24 · Edu:** bring the sung voice back. Generate with ElevenLabs, in the correct rhythm,
  in the voice used before, for the existing songs and for every one-finger song on file, modules
  included. Use this month's credits. Build locally; do not release to the app yet.
- **2026-12-23 · Edu:** printed cards are frozen, QR included. Test only with the sandbox card.
- **2026-12-22 · (Gemini session):** sung MP3 guides removed and replaced by a synthesised melody.
  Reversed by Edu's request of 24 Dec.
- **2026-12-20 · Edu:** freeze on 24–25 Dec: only blockers to joining, tuning, the first song,
  saving progress and reaching support.
- **2026-12-16 · Edu:** git `main` is what is live; publish by commit and push only.
- **2026-12-15 · Edu:** production opens for anyone with the link, so family can use it.

Earlier decisions: `docs/decisions/` and `PROGRESS.md`.
