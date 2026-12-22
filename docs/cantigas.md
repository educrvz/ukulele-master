# Six one-finger songs

All six Garden songs (`Borboletinha` + five additions below) use a **pure Web Audio acoustic marimba/kalimba melody guide** paired with the **recorded CC0 FreePats ukulele chords** — zero AI vocal MP3s, zero offline download bloat (~5.7 MB removed). Rhythm and tempo are verified against public-domain references and Galinha Pintadinha recordings (never bundled). Toggle `♪ Melody on/off` (`♪ Com melodia / Sem melodia`) to sing solo over the ukulele backing.

| Song | Practice / full BPM | Galinha Pintadinha ref | Notes |
|---|---|---|---|
| Borboletinha | 90 / 120 | ~123 BPM, 2/4 | Verified against Traverzim p. 114 (`downbeat: 1`). |
| Sapo Cururu | 76 / 92 | ~92 BPM, 2/4 | Pickup, F9 on last “ru”, switch on call. |
| O Sapo Não Lava o Pé | 78 / 100 | ~99 BPM, 2/4 | Pickup “O”, F9 on “sa-”/“la-”, C7 on “quer”/“mo-”/“pé,”, F9 on “lé!”. |
| Pombinha Branca | 90 / 112 | ~112 BPM, 3/4 | Waltz pickup (`downbeat: 3`), full melody on “Limpa aí seu porcalhão”. |
| Marcha Soldado | 92 / 120 | ~123 BPM, 2/4 | Crisp marching pulse across chord changes. |
| Samba Lelê | 72 / 92 | ~92 BPM, 2/4 | Corrected half-time tick grid (`end: 192`, true quarter-note clicks). |

## Repeat the process

1. Confirm the selected traditional version and verse order. In `tools/cantigas/score.py` mark syllables with pipes, retain word spaces, assign one MIDI pitch and one onset to each syllable, then mark strum positions by syllable index. Timing uses eighth notes from the start of a line. Check the phrase boundaries and choose four short excerpts for lessons 1–4.
2. Prepare a separate Python 3.12 environment with piper-tts 1.9.1, pyworld 0.3.5, numpy 2.5.5, scipy 1.18.1, soundfile 0.14.0 and setuptools below 81. Use the [Faber pt_BR medium model](https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_BR/faber/medium) with its adjacent .onnx.json file and LAME on PATH. Run `python tools/cantigas/build.py /path/to/faber.onnx` from the repository. The script prints a temporary directory for four pairs of source MP3s and a candidate `js/cantigas.js`. The finished recordings stay in place. Inspect any vowel alignment assertion before replacing tracks. Piper synthesis can vary between renders.
3. Register the score, pickup and section boundaries in `js/borboletinha.js`. Add an original landscape WebP with a clear central path, responsive crop, guide symbol and bilingual practice cue. Include artwork, scores and both tempos in the service worker. Keep song identity stable so archived courses resume correctly.
4. Run `python3 tests/cantigas.py http://127.0.0.1:8765/` against a local server. Check both languages, phone crops, lyric scrolling, switching songs, replay, and the final cadence by ear. In lesson 5 finish every phrase. In lesson 6 sing straight through with voice on, then mute it and keep playing. The microphone checks instrument events in sequence. It does not grade singing or rhythmic accuracy.

## Offline vocals · Take A

Edu picked the warm Brazilian alto audition. The installed guides use direct Eleven Music v2.5 singing. No learner recordings went into any generation. The browser plays the finished files offline. The earlier Jessica conversions are superseded.

Sapo Cururu uses the chosen sample as its opening. Samba Lelê was generated with that sample as a reference, with the same sung chorus repeated after each verse. Marcha Soldado uses the chosen style description. Borboletinha and Pombinha Branca combine reference-guided phrases and fresh takes in that style. The model can vary the singer and tune. These are teaching adaptations, not an identity-locked voice.

For a revision, obtain a fresh budget. Keep the reference separate from the lyric text, then transcribe the actual audio independently. Several preliminary generations repeated the words of the reference despite correct timestamps in the provider metadata. Check every passage, including the repeated ending. Retain the same performance at both tempos. Align the phrases to the score using overlap-add time stretching with matched waveform boundaries, normalize levels and check the exported mixes for clipping. Test offline after replacing both MP3s. Keep the final vocal masters separate from the intermediate score renders.

Listen with Edu for Brazilian pronunciation, regional melody, changes in vocal tone at phrase boundaries, and chord placement before release.

In 6.1.1 the existing Style A vocals for Sapo Cururu and Pombinha Branca were rephrased locally at both tempos. Pitch adjustment follows the score while retaining pitch movement within each syllable. Pombinha keeps its spoken ending. Check the four-line neck view and the chord labels above each strummed syllable during playback and microphone practice.

## Right-hand practice

[The strumming tutorial by Cynthia Lin](https://www.youtube.com/watch?v=JKtPE3HfL5c) covers thumb control, index position and alternating strokes. Her [beginner handout, page 3](https://dragonmax.org/wp-content/uploads/2024/12/CynthiaLin-BeginnerHolidaySongbook-2024UPDATE.pdf#page=3) describes building a slow sweep from four separate notes. Follow the three Watch examples in order or select a movement to repeat it. Practise both directions on open strings. In the application the upstroke plays A–E–C lightly between beats, an arrangement choice. The first mic check still asks for four open strums (six for Pombinha). Audio cannot establish which finger or direction produced a chord.

[SpicyUke’s five-minute routine](https://youtu.be/6sk68He4ahI?t=235) includes right-hand home position. Our optional **Back to G** exercise uses four count-in clicks and fourteen G–C–E–A cycles at 60 BPM. Return to G silently after each A. This is a beginner adaptation. The source also covers finger independence, chromatic coordination, diagonal press and release, and barre work. Keep those as later options outside the first song.

Reviewed public video frames, chapter information and creator descriptions. Captions were unavailable. No video frames, soundtrack or paid tabs are distributed. Run `python3 tests/strumming.py http://127.0.0.1:8765/` to check the sequence, timing and practice history in two engines.
