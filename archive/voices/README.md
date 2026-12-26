# Sung voice: closed (2026-12-24)

Edu's decision: the app has no sung voice and none is planned. The songs play melody and ukulele only (`hasVoice: false`).

These scripts are kept for the record and are not used by the app or by any build:

- `elevenlabs_convert.py`: voice changer over a score-exact source. Right notes and rhythm, rejected as fake.
- `align_voice.py`: re-timing of earlier takes. Rejected; those takes were rhythmic speech, not singing.
- `judge.py`: measures a take against the score (tempo, beat, notes). It imports `score.py` from `tools/cantigas/`, so it runs only with that folder on the path.

All audio from these attempts is outside the repo, in `~/Music/Ukulele Master/_ARQUIVO vozes - nao usar/` on Edu's Mac. Nothing from it was ever shipped.
