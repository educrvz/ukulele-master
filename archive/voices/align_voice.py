"""Put an existing sung take into the exact rhythm of the score, keeping the singer's own voice and tone.

  python tools/cantigas/align_voice.py <song-id> <bpm> <reference.wav> <sung-take.mp3> <out.mp3> [elevenlabs-key-file]

With a key file the syllables are located in the take by ElevenLabs forced alignment of the lyrics (more reliable);
without it, by matching the take to the reference sound by sound.

<reference.wav> is the exact-rhythm source that `build.py --wav` renders from score.py (same words, robotic voice).
The take is matched to it sound by sound (MFCC + onset features, dynamic time warping with a slope limit), the timing
map is read at every syllable onset of the score, and the take is re-timed with WSOLA one syllable at a time, which
moves syllables without changing pitch or timbre.
Nothing is generated: every sound in the output comes from the original take.

Prints how far syllable onsets were from the score before and after. Needs librosa and pytsmod (see docs/cantigas.md).
"""
import subprocess
import sys

import librosa
import numpy as np
import pytsmod

FS = 44100  # keep the take's full bandwidth
HOP = 512  # 11.6 ms


def load(path):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-'])
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def features(y):
    """Voice-independent picture of what is being sung: spectral shape (no loudness, per-file normalised) plus onsets."""
    m = librosa.feature.mfcc(y=y, sr=FS, n_mfcc=14, hop_length=HOP, n_fft=2048)[1:]
    m = (m - m.mean(1, keepdims=True)) / (m.std(1, keepdims=True) + 1e-9)
    o = librosa.onset.onset_strength(y=y, sr=FS, hop_length=HOP)
    o = (o - o.mean()) / (o.std() + 1e-9)
    e = librosa.feature.rms(y=y, frame_length=2048, hop_length=HOP)[0]
    e = np.log(e + 1e-4)
    e = (e - e.mean()) / (e.std() + 1e-9)
    n = min(m.shape[1], len(o), len(e))
    return np.vstack([m[:, :n], 2.0 * o[None, :n], 1.5 * e[None, :n]])


def onsets(y):
    return librosa.onset.onset_detect(y=y, sr=FS, hop_length=HOP, units='time', backtrack=False, delta=0.12)


def deviation(ref, y):
    """For each onset of the reference, distance to the nearest onset of the take (seconds)."""
    a, b = onsets(ref), onsets(y)
    if not len(a) or not len(b):
        return np.array([np.nan])
    return np.array([np.min(np.abs(b - t)) for t in a])


def report(tag, ref, y):
    d = deviation(ref, y)
    n = min(len(ref), len(y))
    ea = librosa.feature.rms(y=ref[:n], frame_length=2048, hop_length=HOP)[0]
    eb = librosa.feature.rms(y=y[:n], frame_length=2048, hop_length=HOP)[0]
    corr = float(np.corrcoef(ea, eb)[0, 1])
    print(f'  {tag:7s} onsets within 60 ms of the score: {np.mean(d < 0.06) * 100:4.0f} %   median distance {np.median(d) * 1000:4.0f} ms   '
          f'worst tenth {np.percentile(d, 90) * 1000:4.0f} ms   loudness-shape match {corr:.2f}')
    return float(np.mean(d < 0.06)), float(np.median(d))


def lyric_times(song, take_path, key_file):
    """Where each syllable starts in the take, from ElevenLabs forced alignment of the lyrics (free, no audio is generated)."""
    import json, pathlib, urllib.request, uuid
    sys.path.insert(0, __file__.rsplit('/', 1)[0])
    from score import songs
    text, marks = '', []
    for line in songs[song]['lines']:
        for j, syl in enumerate(line['syllables']):
            if j == 0:
                syl = syl.lstrip()
            # The syllable's first letter: measured on these takes, the audible attack sits within about 20 ms of it
            # (the first vowel's mark comes 45-75 ms after the attack).
            marks.append(len(text) + len(syl) - len(syl.lstrip()))
            text += syl
        text = text.rstrip() + '\n'
    key = pathlib.Path(key_file).read_text().strip()
    bnd = uuid.uuid4().hex
    audio = pathlib.Path(take_path).read_bytes()
    body = (f'--{bnd}\r\nContent-Disposition: form-data; name="text"\r\n\r\n{text}\r\n').encode() + \
           (f'--{bnd}\r\nContent-Disposition: form-data; name="file"; filename="take.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode() + audio + f'\r\n--{bnd}--\r\n'.encode()
    req = urllib.request.Request('https://api.elevenlabs.io/v1/forced-alignment', data=body, method='POST',
                                 headers={'xi-api-key': key, 'Content-Type': f'multipart/form-data; boundary={bnd}'})
    chars = json.loads(urllib.request.urlopen(req, timeout=180).read())['characters']
    if len(chars) != len(text):
        sys.exit(f'Forced alignment returned {len(chars)} characters for {len(text)} of text')
    t = np.array([chars[m]['start'] for m in marks])
    # Snap each mark to the nearest audible attack when one is close, so the attack itself lands on the beat.
    y = load(take_path)
    att = librosa.onset.onset_detect(y=y, sr=FS, hop_length=HOP, units='time', backtrack=False, delta=0.1)
    if len(att):
        near = att[np.argmin(np.abs(att[None, :] - t[:, None]), axis=1)]
        t = np.where(np.abs(near - t) < 0.06, near, t)
    return t


def align(ref, take, onset_times, take_times=None):
    if take_times is not None:
        ref_f = np.asarray(onset_times, dtype=float) * FS / HOP
        take_f = np.asarray(take_times, dtype=float) * FS / HOP
        ok = np.concatenate([[True], np.diff(take_f) > 0])  # the aligner sometimes repeats a time; keep the first
        return retime(ref, take, onset_times, ref_f[ok], take_f[ok])
    X, Y = features(ref), features(take)
    # Slope limited to 1/2x..2x so a mismatch cannot collapse or freeze a stretch of singing.
    steps = np.array([[1, 1], [1, 2], [2, 1]])
    _, wp = librosa.sequence.dtw(X=X, Y=Y, metric='cosine', step_sizes_sigma=steps, weights_add=np.zeros(3), weights_mul=np.array([1.0, 1.3, 1.3]))
    wp = wp[::-1]
    return retime(ref, take, onset_times, wp[:, 0].astype(float), wp[:, 1].astype(float))


def retime(ref, take, onset_times, ref_f, take_f):
    # Read the take position at every syllable onset of the score and move each syllable as one piece: the timing
    # inside a syllable stays the singer's own, so nothing warbles.
    t_ref = np.unique(np.concatenate([[0.0], np.asarray(onset_times, dtype=float), [len(ref) / FS]]))
    f_ref = t_ref * FS / HOP
    order = np.argsort(ref_f, kind='stable')
    first = np.concatenate([[True], np.diff(ref_f[order]) > 0])
    t_take = np.interp(f_ref, ref_f[order][first], take_f[order][first]) * HOP / FS
    t_take[0], t_take[-1] = 0.0, len(take) / FS
    # Every syllable goes exactly where the score puts it. An anchor that would need more than 2.5x or less than 0.4x
    # is a wrong match rather than a singer's choice: drop it and let its neighbours carry that stretch.
    src = np.round(t_take * FS).astype(int)
    dst = np.round(t_ref * FS).astype(int)
    src[-1], dst[-1] = len(take) - 1, len(ref) - 1
    keep = np.ones(len(src), dtype=bool)
    for _ in range(len(src)):
        idx = np.flatnonzero(keep)
        ds, dd = np.diff(src[idx]), np.diff(dst[idx])
        with np.errstate(divide='ignore', invalid='ignore'):
            sp = np.where(ds > 128, dd / np.maximum(ds, 1), np.inf)
        bad = np.flatnonzero((sp > 2.5) | (sp < 0.4) | (dd <= 128))
        bad = [b for b in bad if idx[b + 1] != len(src) - 1] or [b - 1 for b in bad if b > 0 and idx[b] != 0]
        if not bad:
            break
        keep[idx[bad[0] + 1]] = False
    retime.dropped = int((~keep).sum())
    src, dst = src[keep], dst[keep]
    local = np.diff(dst) / np.diff(src)
    out = pytsmod.wsola(take, np.vstack([src, dst]).astype(int), win_size=2048, syn_hop_size=512, tolerance=1024)
    out = np.asarray(out, dtype=np.float64).reshape(-1)[: len(ref)]
    return out, local


def score_onsets(song, bpm):
    """Syllable onsets of the score in seconds (ticks are eighth notes)."""
    sys.path.insert(0, __file__.rsplit('/', 1)[0])
    from score import songs
    unit = 30 / float(bpm)
    return sorted({t * unit for line in songs[song]['lines'] for t in line['ticks']})


def nearest_to(times, take_times):
    return np.abs(np.asarray(times) - np.asarray(take_times))


def nearest(times, y):
    b = onsets(y)
    return np.array([np.min(np.abs(b - t)) for t in times]) if len(b) else np.array([np.nan])


def main():
    song, bpm, ref_path, take_path, out_path = sys.argv[1:6]
    key_file = sys.argv[6] if len(sys.argv) > 6 else None
    ref, take = load(ref_path), load(take_path)
    times = score_onsets(song, bpm)
    stretched = pytsmod.wsola(take, len(ref) / len(take)) if abs(len(ref) / len(take) - 1) > 0.005 else take
    stretched = np.asarray(stretched, dtype=np.float64).reshape(-1)
    print(f'{take_path.split("/")[-1]} -> {out_path.split("/")[-1]}   take {len(take) / FS:.1f} s, score {len(ref) / FS:.1f} s, {len(times)} syllables')
    report('before', ref, stretched)
    take_times = None
    if key_file:
        # One anchor per syllable, in score order (the same tick can carry two lines' syllables only at a seam).
        sys.path.insert(0, __file__.rsplit('/', 1)[0])
        from score import songs
        unit = 30 / float(bpm)
        times = [t * unit for line in songs[song]['lines'] for t in line['ticks']]
        take_times = lyric_times(song, take_path, key_file)
        d = nearest_to(times, take_times * (len(ref) / len(take)))
        print(f'  lyrics found in the take: syllables within 60 ms of the score before re-timing: {np.mean(d < 0.06) * 100:.0f} %, median {np.median(d) * 1000:.0f} ms')
    out, local = align(ref, take, times, take_times)
    report('after', ref, out)
    print(f'  syllable speed changes: middle 80 % between x{np.percentile(local, 10):.2f} and x{np.percentile(local, 90):.2f}; extremes x{local.min():.2f} / x{local.max():.2f}; anchors dropped as wrong matches: {getattr(retime, "dropped", 0)}')
    peak = float(np.max(np.abs(out))) or 1.0
    pcm = (out / peak * 0.89 * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(FS), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '1', '-b:a', '160k', out_path], input=pcm, check=True)


if __name__ == '__main__':
    main()
