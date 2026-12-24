"""Build the four local singing guides and matching browser scores from score.py."""

import itertools
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import pyworld as w
import soundfile as sf
from piper_tts import PiperVoice, SynthesisConfig
from scipy.ndimage import gaussian_filter1d as smooth
from scipy.signal import butter, fftconvolve, sosfilt
from score import songs

args = sys.argv[1:]
wav_only = "--wav" in args
if wav_only:
    args.remove("--wav")
if len(args) not in (1, 3) or (len(args) == 3 and args[1] != "--only"):
    sys.exit("Usage: python tools/cantigas/build.py /path/to/faber.onnx [--only <key>] [--wav]")

only_key = args[2] if len(args) == 3 else None
selected = {only_key: songs[only_key]} if only_key else songs

# Source renders are inputs for voice conversion. Never replace the finished
# ElevenLabs recordings or the browser score during a local rebuild.
root = Path(tempfile.mkdtemp(prefix="cantigas-source-"))
(root / "audio").mkdir()
(root / "js").mkdir()
print(f"Source guides and score: {root}", flush=True)
v = PiperVoice.load(args[0], include_alignments=True)
work = tempfile.TemporaryDirectory()
os.chdir(work.name)
for key, s in selected.items():
    for i, line in enumerate(s["lines"]):
        path = f"{key}{i}.npz"
        text = (
            "".join(line["syllables"]).replace(",", "").replace("…", "").strip("?!")
            + "."
        )
        text = (
            text.replace(" ô ", " [[ˈo]] ")
            .replace("Acode acode acode", "Acode, acode, acode")
            .replace("Como é", "Como, é")
            .replace("Deixe a", "Deixe, a")
        )
        c = next(
            v.synthesize(
                text,
                SynthesisConfig(
                    length_scale=1.35, noise_scale=0.42, noise_w_scale=0.22
                ),
                include_alignments=True,
            )
        )
        a = c.phoneme_alignments
        np.savez(
            path,
            y=c.audio_float_array,
            ns=[p.num_samples for p in a],
            ph=[p.phoneme for p in a],
        )

# Join adjacent vowel sounds where the singer uses a single syllable.
# The phoneme indices depend on the Faber model and the punctuation above.
fs = 22050
skip = {
    "borboletinha3": [7],
    "sapo7": [7],
    "marcha1": [19],
    "marcha2": [9],
    "marcha3": [21],
    "marcha4": [10],
    "marcha5": [14],
    "pombinha1": [2],
    "pombinha10": [6],
    "pombinha11": [3],
    "pombinha14": [7, 16],
    "pombinha15": [15, 27],
    "pombinha16": [22],
    "samba10": [5],
    "sapo-pe0": [12, 21],
    "sapo-pe1": [4, 23],
    "sapo-pe3": [4, 13, 29],
}

for key, s in selected.items():
    lines = []
    mismatches = False
    for j, line in enumerate(s["lines"]):
        ident = f"{key}{j}"
        a = np.load(ident + ".npz")
        ph = a["ph"]
        vowels = [
            i
            for i, p in enumerate(ph)
            if p[0] in "aɐeɛiɪoɔuʊə" and i not in skip.get(ident, [])
        ]
        if len(vowels) != len(line["ticks"]):
            print("MISMATCH", ident, len(vowels), len(line["ticks"]), [(i, str(p)) for i, p in enumerate(ph)], flush=True)
            print("VOWEL_IDX", vowels, flush=True)
            mismatches = True
            continue
        starts = [1]
        for x, y in itertools.pairwise(vowels):
            k = x + 1
            while k < y and (
                ph[k] in [" ", "̃", "ʊ", "ɪ", ",", "ɾ̥"] or k in skip.get(ident, [])
            ):
                k += 1
            if (
                k + 1 < y
                and ph[k] in ["ɾ", "n", "s", "z"]
                and ph[k + 1] not in ["ˈ", "ˌ", "ɾ"]
            ):
                k += 1
            starts.append(k)
        starts.append(len(ph) - 2)
        centres = [i + 0.35 for i in vowels]
        beats = line["ticks"] + [line["end"] - 0.19]
        if key == "samba":
            beats[-1] = min(beats[-1], beats[-2] + 2.45)
        lines.append((starts, centres, beats, line["notes"]))
    if mismatches:
        sys.exit("Fix phoneme skip indices above")
    (root / "audio" / key).mkdir(exist_ok=True)
    for bpm in s["tempo"]:
        unit = 30 / bpm
        out = np.zeros(round(fs * unit * s["end"]))
        for j, (starts, centres, beats, pitch) in enumerate(lines):
            a = np.load(f"{key}{j}.npz")
            y = a["y"].astype(float)
            t0 = np.r_[0, np.cumsum(a["ns"])] / fs
            f, t = w.dio(y, fs, f0_floor=67, f0_ceil=350, frame_period=5)
            f = w.stonemask(y, f, t, fs)
            sp = w.cheaptrick(y, f, t, fs)
            ap = w.d4c(y, f, t, fs)
            src = []
            dst = []
            for i, v in enumerate(centres):
                left = t0[starts[i]]
                right = t0[starts[i + 1]]
                mid = np.interp(v, np.arange(len(t0)), t0)
                d = (beats[i + 1] - beats[i]) * unit
                before = min(0.105, (mid - left) * 0.78, d * 0.36)
                after = min(0.09, (right - mid) * 0.69, d * 0.28)
                src.extend(
                    [left, mid - (mid - left) * 0.26, mid + (right - mid) * 0.23]
                )
                dst.extend(
                    [
                        beats[i] * unit,
                        beats[i] * unit + before,
                        beats[i + 1] * unit - after,
                    ]
                )
            src.append(right)
            dst.append(beats[-1] * unit)
            tt = np.arange(dst[0], dst[-1], 0.005)
            at = np.interp(tt, dst, src) / 0.005
            k = at.astype(int)
            frac = (at - k)[:, None]

            def interp(m, k=k, frac=frac):
                return m[k] * (1 - frac) + m[k + 1] * frac

            pi = np.searchsorted(np.array(beats[1:-1]) * unit, tt, side="right")
            midi = (
                smooth(np.array(pitch, dtype=float)[pi], 4.8)
                + 0.057 * np.sin(tt * 32)
                + 0.024 * np.sin(tt * 9)
                - 0.3 * np.exp(-(tt - tt[0]) * 18)
            )
            f0 = np.where(f[k] > 0, 440 * 2 ** ((midi - 69) / 12), 0)
            z = w.synthesize(f0, interp(sp), interp(ap), fs, 5)
            rms = np.sqrt(np.maximum(0, smooth(z[::5] ** 2, 220)))
            z *= np.minimum(4, (0.115 / (0.013 + np.repeat(rms, 5)[: len(z)])) ** 0.76)
            z *= np.minimum(1, np.arange(len(z)) / (0.008 * fs)) * np.minimum(
                1, np.arange(len(z))[::-1] / (0.055 * fs)
            )
            pos = round(beats[0] * unit * fs)
            out[pos : pos + len(z)] += z[: len(out) - pos]
            print(
                bpm,
                j,
                round(np.mean(f0 > 0), 2),
                [round(np.mean(f0[pi == i] > 0), 2) for i in range(len(pitch))],
            )
        out = sosfilt(butter(2, 80, fs=fs, btype="highpass", output="sos"), out)
        if wav_only:
            # Clean, dry, un-clipped source WAV for ElevenLabs Speech-to-Speech (peak -1.5 dBFS).
            peak = float(np.max(np.abs(out))) or 1.0
            out = out * (0.84 / peak)
            sf.write(str(root / "audio" / key / f"source-{bpm}.wav"), out, fs, subtype="PCM_16")
        else:
            rng = np.random.default_rng(72)
            ir = rng.normal(size=9000) * np.exp(-np.arange(9000) / 1740)
            ir[:420] = 0
            out += fftconvolve(out, ir / np.linalg.norm(ir))[: len(out)] * 0.078
            out = np.tanh(out * 2.65) * 0.91
            sf.write(f"{key}-{bpm}.wav", out, fs)
            subprocess.run(
                [
                    "lame",
                    "--silent",
                    "-b",
                    "80",
                    f"{key}-{bpm}.wav",
                    str(root / "audio" / key / f"guide-{bpm}.mp3"),
                ],
                check=True,
            )
for key, s in selected.items():
    s["attacks"] = []
    for line in s["lines"]:
        for change in line.pop("changes").split():
            s["attacks"].append([line["ticks"][int(change[:-1])], change[-1]])
        line.pop("end")
        line.pop("notes")
    s["lines"] = [["|".join(l["syllables"]), l["ticks"]] for l in s["lines"]]
(root / "js" / "cantigas.js").write_text(
    "/* One-finger sing-alongs. Syllables and chord attacks use eighth-note ticks. */\nwindow.CANTIGAS = {\n"
    + "".join(
        "  "
        + key
        + ": "
        + json.dumps(s, ensure_ascii=False).replace("], [", "],\n    [")
        + ",\n"
        for key, s in selected.items()
    )
    + "};\n"
)
