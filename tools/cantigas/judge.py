"""Measure a sung take against the score: is it the right tune, in tune, and in rhythm?

  python tools/cantigas/judge.py <song-id> <vocals.mp3> <elevenlabs-key-file> [--from SEC] [--to SEC]

The take should be the voice alone (separate it from any backing first). Nothing is generated or changed.
It locates every syllable with forced alignment of the lyrics, then reports
  tempo      the steady tempo that fits the take best (BPM)
  rhythm     how far syllables fall from that steady grid (median and worst-tenth, in ms and in % of a beat)
  shift      semitones to transpose the take so it sits in the score's key
  tune       share of syllables sung on the score's note (within half a semitone, after that shift)
  flat       median distance from the note, in cents, on the syllables that are on the right note
  wobble     median pitch movement inside a held syllable, in cents (a real voice moves; a machine voice is flat or jumps)
Run it on a professional recording of the same song to see what "good" measures like.
"""
import json
import subprocess
import sys

import librosa
import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
from align_voice import FS, lyric_times  # noqa: E402
from score import songs  # noqa: E402


def cut(path, start, end, out):
    cmd = ['ffmpeg', '-v', 'error', '-y', '-i', path]
    if start is not None:
        cmd += ['-ss', str(start)]
    if end is not None:
        cmd += ['-to', str(end)]
    subprocess.check_call(cmd + ['-ac', '1', '-ar', str(FS), '-b:a', '160k', out])
    return out


def judge(song, path, key_file):
    lines = songs[song]['lines']
    ticks = np.array([t for line in lines for t in line['ticks']], dtype=float)
    notes = np.array([n for line in lines for n in line['notes']], dtype=float)
    t = np.asarray(lyric_times(song, path, key_file), dtype=float)
    assert len(t) == len(ticks), (len(t), len(ticks))

    # Rhythm: best steady grid through the syllables (robust line fit), then the distance from it.
    b, a = np.polyfit(ticks, t, 1)
    for _ in range(3):  # drop outliers and refit
        res = t - (a + b * ticks)
        keep = np.abs(res) <= max(2.5 * np.median(np.abs(res)), 0.03)
        b, a = np.polyfit(ticks[keep], t[keep], 1)
    res = np.abs(t - (a + b * ticks)) * 1000
    beat_ms = 2 * b * 1000  # a tick is an eighth note

    # Pitch of each syllable.
    y, _ = librosa.load(path, sr=22050, mono=True)
    f0, voiced, _ = librosa.pyin(y, fmin=110, fmax=880, sr=22050, frame_length=2048, hop_length=256)
    ft = librosa.times_like(f0, sr=22050, hop_length=256)
    midi = 69 + 12 * np.log2(f0 / 440.0)
    ends = np.append(t[1:], t[-1] + 2 * b)
    sung, wobble = [], []
    for s, e in zip(t, ends):
        e = min(e, s + 4 * b)
        m = midi[(ft >= s + 0.04) & (ft < e - 0.02) & voiced & np.isfinite(midi)]
        sung.append(np.median(m) if len(m) >= 3 else np.nan)
        wobble.append(np.subtract(*np.percentile(m, [90, 10])) * 100 if len(m) >= 8 else np.nan)
    sung = np.array(sung)
    ok = np.isfinite(sung)
    diff = sung[ok] - notes[ok]
    shifts = np.arange(-18, 19)
    hits = [np.mean(np.abs(diff - k - np.median((diff - k)[np.abs(diff - k) < 0.5]) if np.any(np.abs(diff - k) < 0.5) else diff - k) < 0.5) for k in shifts]
    k = shifts[int(np.argmax(hits))]
    on = np.abs(diff - k) < 0.5
    fine = float(np.median((diff - k)[on])) if on.any() else 0.0
    right = np.abs(diff - k - fine) < 0.5
    return {
        'syllables': int(len(t)),
        'tempo_bpm': round(60000 / beat_ms, 1),
        'rhythm_ms_median': round(float(np.median(res))),
        'rhythm_ms_worst_tenth': round(float(np.percentile(res, 90))),
        'rhythm_pct_of_beat': round(float(np.median(res)) / beat_ms * 100, 1),
        'shift_semitones': round(float(-(k + fine)), 2),
        'tune_pct': round(float(np.mean(right)) * 100),
        'flat_cents': round(float(np.median(np.abs((diff - k - fine)[right]))) * 100) if right.any() else None,
        'wobble_cents': round(float(np.nanmedian(wobble))) if np.isfinite(wobble).any() else None,
        'unpitched_syllables': int((~ok).sum()),
        'first_syllable_s': round(float(t[0]), 2),
        'tick_s': round(float(b), 4),
    }


if __name__ == '__main__':
    args = sys.argv[1:]
    opt = {}
    for flag in ('--from', '--to'):
        if flag in args:
            i = args.index(flag)
            opt[flag] = float(args[i + 1])
            del args[i:i + 2]
    song, path, key_file = args[:3]
    if opt:
        path = cut(path, opt.get('--from'), opt.get('--to'), path.rsplit('.', 1)[0] + '.cut.mp3')
    print(json.dumps(judge(song, path, key_file)))
