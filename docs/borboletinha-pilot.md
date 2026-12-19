# Borboletinha pilot · local teaching pilot, 2026-12-19

Edu plays and sings through one complete song without stopping or needing the app's backing track. Offer a sing-along with no score and a separate solo instrument check. Singing may mask the ukulele. Test solo before expanding to songs Edu chooses.

## Local build under test

The illustrated path replaces the 17-step route for the one-finger Borboletinha arrangement. Choose the featured song on a fresh Solo profile. Tune or use the manual tuning option. The six stops reuse existing milestone IDs so previous progress survives. Historical completions do not establish that the new checks passed.

## Singing together

Edu requested the complete traditional Portuguese words for this local pilot. The text and one-finger chord positions come from his local *Borboletinha (adaptada - 1 dedo)* sheet marked domínio público, listed in [the resource library](https://app.notion.com/p/428eeae1044a8163bdc6c623cbeced32). The course art and sheet stay outside the app. Green F9 (app ID Fadd9) uses E (Mi) fret 1. Yellow C7 uses A (Lá) fret 1.

The guide follows the 2/4 pulse and eighth-note pickup in [Traverzim, figure 13, p. 114](https://repositorio.unesp.br/server/api/core/bitstreams/f536077b-5dc7-4246-8e02-4d29d9b3b948/content#page=114). Compare [Soler, figure 10, printed p. 178](https://repositorio.unesp.br/server/api/core/bitstreams/2a798ece-3116-4573-a7fb-654ca4fe7976/content#page=179), which groups the opening in 4/4 and differs at the ending. The pilot transposes the tune to F and keeps the three closing hits on green from the one-finger sheet. The performance and practice speeds of 120 and 90 BPM are teaching choices.

In lessons 1–4, use **In the song** to hear an excerpt. Lesson 5 splits the opening and answer. Lesson 6 plays the entire song with one count-in. Switch the view between lyrics and neck or mute the guide without losing the beat. **Your turn** checks four then six chord attacks, ten in the full song. Only the first pulse exercise grades even spacing. No vocals or rest durations are graded.

The score in `js/borboletinha.js` uses eighth-note ticks from the pickup. The first accented strum is tick 5. The second phrase begins at 32 and the final three attacks land at 61, 63 and 65. Playback uses the Web Audio clock for voice, clicks, strums and visual cues. The two source vocals were created locally with [Piper Faber pt-BR](https://huggingface.co/rhasspy/piper-voices/blob/main/pt/pt_BR/faber/medium/MODEL_CARD) and WORLD pitch and duration resynthesis. The model card lists the dataset as CC0. The offline MP3s now use [direct Eleven Music vocals in style A](cantigas.md#offline-vocals--take-a). No course recording or learner audio was used.

Run `python3 tests/sing-along.py http://127.0.0.1:8765/` for both browsers and a cached Chromium run. Listen through on the actual devices before release. Check pronunciation, rhythm, the balance between voice and ukulele and how the voice feels to sing with.

## Six lessons to test

The Gemini and Sonnet reviews proposed seven lessons by separating open-string picking from the first strum. Keep six for the pilot. The tuner already checks each open string in any order. Reuse those four successful plucks and show a short guided picking warm-up if tuning was skipped or the player needs it. Keep picking and strumming on separate screens. If the warm-up is repeatedly needed, promote it to lesson one of seven.

Tune at session start. Offer short optional Portuguese voice cues first, e.g. “Aperte um pouco”, “Solte um pouco”, “Afinou”. Suspend pitch scoring while a cue plays and until its sound fades. Keep tuning outside the lesson count.

1. **Find the pulse.** Show the relaxed hand brushing all four open strings at the neck joint. Count in, then play four even strokes with a silent return. Count attacks and timing only. A microphone cannot prove hand posture.
2. **Play green.** Hold F9. Two strums, four individual strings from face to floor, two strums. Show eight markers in three groups. Wait for a fresh attack after the second strum. Retry just the missed marker. Finish on a complete chord.
3. **Play yellow.** Repeat with C7. Require the complete chord on strum steps. An isolated B-flat can pass its own string check only.
4. **Move one finger.** Two green strums, two silent beats to move, two yellow strums. Show six positions left to right. Add two return beats when looping. Practise both directions. Wrong chords must not count. Fade the practice rests before playing the song.
5. **Connect the phrases.** Play the opening, then the answering phrase and short ending. Show the current phrase, beat, held finger and upcoming change. Verify each phrase against the agreed musical timing. Retry the missed transition in context.
6. **Play the whole song.** Count in once, follow the butterfly through both phrases and the ending without stopping. Practise with backing, then offer an uninterrupted solo attempt. Give a specific result and offer Choose another song, Play again or Practise a change. Never suggest a nonexistent next level.

Fold holding and pressing into the first use. Leave unrelated sticker notes, the three-note melody and extra rhythm patterns available as optional practice. Keep Ponte 1+1 Dedos as a separate route. Preserve existing learner records and distinguish old self-reports from new evidence.

## Put the song map in the lesson flow

Scrawl 60 shows a completed 17/17 journey before the learner discovers the map. The plan opens on early steps and still invites a finished learner to start. The map should answer “What did I just learn, and what can I play next?”

- On first entry after tuning, show the six destinations and a clear Start button. On return, show the current destination and Resume. During playing, keep only a small labelled progress control so the instrument remains the focus.
- Use the existing reward screen for the map. Show the just-completed stop, move the butterfly to the next one and name the next action, e.g. “Next: switch between green and yellow”. One tap continues. No extra dismissal or mandatory animation.
- Replace the generic island and tiny codes with a coherent illustrated garden. Six large, named stops lead to the final performance. Use a winding vertical path on phones and a wider composition on desktop. Keep the active stop in view, distinguish completed, current and upcoming stops without relying on colour, and support reduced motion.
- Show earned stars arriving in the same visible total used by mini-games. Keep game rounds separate from song completion. Reopening a stop must preserve progress. Distinguish self-report, skipped practice and mic verification.
- At the finish, show the butterfly at the last stop with replay and song selection. Remove starter advice and the rehearsal loop. Keep scheduling, settings and grooves in the plan.
- Acceptance: complete the pilot without ever opening the song menu. The learner sees the route, each transition and the ending. Reload midway and at completion. Check the correct stop, next action and saved total on phone and desktop in both languages.

## Baseline findings before implementation and tests to repeat

Local synthetic audio through the existing Node audio harness at 1fafdfe, seed 4242, one attack per second starting at two seconds. These checks exercise the practice lesson, not the separate Caterpillar game.

- The pulse configuration accepted 12/12 C7 strums while displaying green F9. Restricting the candidate list alone still counted 3/4 open strums as F9 and 4/4 as C7. Compare against plausible wrong chords including open strings, then require the winner to match the displayed target.
- A two-hit check for F9 → F9 → C7 produced counts [4, 0, 0]. F9 → C7 passed with [2, 2]. Advance by required attack count for repeated bars. This affects future phrase grading, which is absent today.
- The song parser turns two beats into four and the playback grouping takes only the first chord in a bar. Verify the pickup, duration of each chord and final hits before deciding which timing support this song needs. Do not assume the PDF establishes meter.
- First solo timing test: sing the opening two lines at a comfortable pace. Strum once at each marked syllable, green → yellow → yellow → green. Check whether the second yellow lands naturally and whether the first green comes after the opening syllables. No app playback or upload needed. Follow with the ending separately.

## Acceptance before reuse

- Use one sequence for demonstration, guided play and Your turn. Show a clear next action and an earned celebration. Keep self-report secondary and clearly labelled. Listening does not require saving or uploading audio.
- Keep the large labelled neck, finger position and sounding notes together. Highlight only the sounding strings on the beat, all four for a chord. Preserve silent beats, reduced motion and phone legibility. Replace the floating nail graphic with a credible hand demonstration.
- Verify target versus other chord, single-note versus full strum, silence, speech and backing bleed. A wrong chord must leave the target count unchanged. Check on both real instruments. Test singing separately before claiming reliable accompaniment recognition under vocals.
- Check the final note, completion choices, saved progress and replay on an isolated learner. No family profiles. Validate on phone and Mac before generalizing.

## Repeatable process for the next selected song

Use one copy per song after Edu validates the pilot and chooses another title. Record the result of each step and any open questions.

1. **Source and goal.** Record the source link, version, permitted material and what a beginner should play independently. Keep licensed sheets outside the repo. Use short cue words and original artwork.
2. **Play it first.** Write the two simplest suitable shapes, string names, frets and sounding pitches. Sing through the pickup, each change and the ending. Mark beat numbers, rests, tempo and repeated strokes. Record which timings Edu confirmed.
3. **Teach only the gaps.** List the skills a learner needs for this arrangement. Give each lesson one objective, a visible action, a pass condition and one helpful retry. Reuse common skills and put optional drills outside the main path.
4. **Build a shared score.** Follow the events in `js/garden.js` and display them using `js/garden-neck.js`. Drive the demo, guided practice and solo targets from the same sequence. Define which aspects the microphone actually assesses. Keep song matching narrow, preserve learner history and add new assets to `sw.js`.
5. **Challenge the check.** Replay correct, wrong, open and single-string attacks, repeats, silence and playback bleed. Test pause, retry, self-report, reload, replay and the final exit. Run `node tests/listening.test.js`, `python3 tests/garden.py http://127.0.0.1:8765/` and `python3 tests/games-v7.py http://127.0.0.1:8765/` against a local server. Add the new song to the cases. Review both languages and themes on phone and desktop.
6. **Solo sign-off.** On both ukuleles check the transitions and then perform the song without backing. Record misses, false accepts, cue drift, and whether the player could find the next action. Resolve the issues before expanding the selection.
