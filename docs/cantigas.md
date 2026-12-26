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

## The earlier takes, put into the score's rhythm (24 Dec 2026, local only) — current approach

Edu listened to the voice-changer set below and rejected it: fake-sounding, and worse an octave up. He prefers the earlier Style A takes, which are off rhythm. So the earlier takes are kept and only their timing is moved. Nothing is generated.

- **Why they were off:** the takes were fitted to the score of 19 Dec, and the scores were corrected on 22 Dec. Measured against today's score, single syllables sit up to 0.4 s early or late; the typical attack misses its beat by 55–125 ms.
- **Tool:** `tools/cantigas/align_voice.py SONG BPM reference.wav take.mp3 out.mp3 key-file`. It asks ElevenLabs forced alignment (free; lyrics plus audio in, a time for every letter out) where each syllable starts in the take, snaps that to the nearest audible attack, and re-times the take one syllable at a time with WSOLA (pitch and timbre unchanged, 44.1 kHz). Calibration on these takes: the attack sits about 20 ms from the syllable's first letter; the first vowel's mark comes 45–75 ms after the attack, and anchoring on it made the result worse than the original. Needs `librosa` and `pytsmod` in the cantigas environment.
- **Takes used:** `git show 8251cd8^:audio/SONG/guide-BPM.mp3`. Old → new tempo: Borboletinha 90/120 → 90/120, Sapo Cururu 68/80 → 76/92, Marcha Soldado 88/116 → 92/120, Pombinha Branca 90/108 → 90/112.
- **Result** (`~/Music/Ukulele Master/Vozes 2026-12-24/voz-antiga no ritmo/`, plus `com clique/` with a metronome): typical attack-to-beat miss fell from 55–125 ms to 20–35 ms on all eight tracks. Most syllables are sped up or slowed by a factor between 0.6 and 1.7, a few up to 2.4; whether that is audible is for Edu's ear, **nobody has listened yet**.
- **Not covered:** Samba Lelê (the earlier take has a different structure, 107 s against 63 s) and O Sapo Não Lava o Pé (never had a Style A take). They and any new song need a fresh sung take in that style first (Eleven Music, as on 19 Dec; that method is not scripted in this repo), then this tool.

## Rejected by Edu · Voice A through the voice changer (24 Dec 2026, local only)

Edu asked for the sung voice back, in the correct rhythm, in the voice used before. Nothing here is in the app yet: the files are in `~/Music/Ukulele Master/Vozes 2026-12-24/` and wait for his ear.

1. **Exact-rhythm source (free, local):** `build.py /path/to/faber.onnx --wav` in a private Python 3.12 environment (`~/Library/Caches/ukulele-master/cantigas-venv`, with `piper-tts[alignment]==1.9.1`; the plain package fails with "onnx package is required for include_alignments"). Model in `~/Library/Caches/ukulele-master/piper/`. Borboletinha line 3 needed a vowel join (`"borboletinha3": [7]`).
2. **Voice:** ElevenLabs voice `ruO0GGWozaEPvdbyRy3U` ("Ukulele Cantigas - Voz A"), an instant clone made from the AI-sung audition Edu chose (`Sapo Cururu - Voice auditions/A.wav`) plus the earlier Sapo Cururu guide from git history (`8251cd8^`). No real person's voice.
3. **Conversion:** `elevenlabs_convert.py --voice-id ruO0GGWozaEPvdbyRy3U --both-tempos --pitch-shift 0 --out-dir` pointing at a folder outside the repo. Model `eleven_voice_changer_v2`, singing mode. About 150 credits per 11 seconds; the twelve tracks plus auditions and alternates cost 6,630 credits.
4. **Measured against each source** (10 ms envelope cross-correlation and WORLD pitch tracking): every track has the same length as its source and 0 ms timing offset; 84–92 % of voiced frames sit within half a tone of the score.

| Song | Sung range (MIDI) | Note |
|---|---|---|
| Borboletinha | 60–65 | first try at −12 came out at 48–53; redone at 0 |
| Sapo Cururu | 57–69 | |
| O Sapo Não Lava o Pé | 57–65 | |
| Samba Lelê | 64–70 | |
| Marcha Soldado | 53–61 | low; alternate an octave up (65–73) in `voz-A - oitava acima/` |
| Pombinha Branca | 53–64 | low; alternate an octave up (65–74) in `voz-A - oitava acima/` |

The pitch setting is not a plain transpose: at 0 the model lifted the low sources (MIDI 45–57) an octave and left the ones already in a singable range where they were. Measure every new track; do not assume.

Three other voices sang *O Sapo Não Lava o Pé* at 100 BPM for comparison (`testes/`: Angel, Ester, Lala B.). **Not judged by ear by anyone yet:** pronunciation, tone at phrase boundaries, whether it reads as the same singer as before. To release: Edu picks, then copy each `voice-BPM.mp3` into `audio/SONG/`, set `hasVoice` for the song, add the files to `SHELL` in `sw.js`, bump `CACHE`, run `tests/cantigas.py` and `tests/sing-along.py`.

## Right-hand practice

[The strumming tutorial by Cynthia Lin](https://www.youtube.com/watch?v=JKtPE3HfL5c) covers thumb control, index position and alternating strokes. Her [beginner handout, page 3](https://dragonmax.org/wp-content/uploads/2024/12/CynthiaLin-BeginnerHolidaySongbook-2024UPDATE.pdf#page=3) describes building a slow sweep from four separate notes. Follow the three Watch examples in order or select a movement to repeat it. Practise both directions on open strings. In the application the upstroke plays A–E–C lightly between beats, an arrangement choice. The first mic check still asks for four open strums (six for Pombinha). Audio cannot establish which finger or direction produced a chord.

[SpicyUke’s five-minute routine](https://youtu.be/6sk68He4ahI?t=235) includes right-hand home position. Our optional **Back to G** exercise uses four count-in clicks and fourteen G–C–E–A cycles at 60 BPM. Return to G silently after each A. This is a beginner adaptation. The source also covers finger independence, chromatic coordination, diagonal press and release, and barre work. Keep those as later options outside the first song.

Reviewed public video frames, chapter information and creator descriptions. Captions were unavailable. No video frames, soundtrack or paid tabs are distributed. Run `python3 tests/strumming.py http://127.0.0.1:8765/` to check the sequence, timing and practice history in two engines.

## Measuring a sung take (2026-12-24)

`tools/cantigas/judge.py <song> <vocals.mp3> <elevenlabs-key-file> [--from s --to s]` reports, for a voice-only track: the steady tempo that fits, how far syllables fall from that beat, the share of syllables on the score's note, and pitch movement. Separate the voice from any backing first (ElevenLabs `POST /v1/music/stem-separation`). Reference values for Borboletinha at full tempo: Galinha Pintadinha's singer 28 ms from the beat (their recordings are for measuring only and are never bundled); a track built from the score 90% on the tune. A take is worth Edu's ear only at 85% or more on the tune and 40 ms or less from the beat. The earlier "old voice" takes score 16% on the tune: they are rhythmic speech, not singing.

## Sung voice: closed (2026-12-24)

Edu decided the app has no sung voice. Everything above about voices, takes and measuring is history; the scripts are in `archive/voices/` and the audio is outside the repo. Do not restart this without Edu asking.
