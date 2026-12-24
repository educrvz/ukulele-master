"""Offline ElevenLabs Voice Changer v2 (singing mode) converter for Ukulele Master cantigas.

Reads exact-rhythm dry source WAVs built by tools/cantigas/build.py --wav and converts
them into audio/<id>/voice-<bpm>.mp3 using eleven_voice_changer_v2 with singing mode.
Never commits or logs API keys; enforces an explicit credit cap before converting.
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import subprocess
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

from score import songs

API_BASE = "https://api.elevenlabs.io/v1"
REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = REPO_ROOT / "audio"
CREDITS_PER_MIN_EST = 1100


def load_api_key(key_file: str | None) -> str:
    if key_file:
        key = Path(key_file).read_text(encoding="utf-8").strip()
    else:
        key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not key:
        sys.exit("Missing API key. Set ELEVENLABS_API_KEY or pass --key-file.")
    return key


def api_json(path: str, api_key: str) -> dict:
    req = urllib.request.Request(
        f"{API_BASE}{path}",
        headers={"xi-api-key": api_key, "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        sys.exit(f"ElevenLabs API {path} failed: HTTP {err.code} {err.read().decode('utf-8', 'replace')[:400]}")


def multipart_post(path: str, api_key: str, fields: dict[str, str], file_field: str, file_path: Path) -> bytes:
    boundary = uuid.uuid4().hex
    parts: list[bytes] = []
    for k, v in fields.items():
        parts.append(
            (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{k}"\r\n\r\n'
                f"{v}\r\n"
            ).encode("utf-8")
        )
    mime = mimetypes.guess_type(file_path.name)[0] or "audio/wav"
    parts.append(
        (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'
            f"Content-Type: {mime}\r\n\r\n"
        ).encode("utf-8")
    )
    parts.append(file_path.read_bytes())
    parts.append(f"\r\n--{boundary}--\r\n".encode("utf-8"))
    body = b"".join(parts)

    req = urllib.request.Request(
        f"{API_BASE}{path}",
        data=body,
        method="POST",
        headers={
            "xi-api-key": api_key,
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Accept": "audio/mpeg",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            return resp.read()
    except urllib.error.HTTPError as err:
        sys.exit(f"ElevenLabs STS failed: HTTP {err.code} {err.read().decode('utf-8', 'replace')[:400]}")


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def audio_stats(path: Path) -> tuple[float, float]:
    out = subprocess.check_output(
        [
            "ffmpeg",
            "-i",
            str(path),
            "-af",
            "volumedetect",
            "-f",
            "null",
            "-",
        ],
        stderr=subprocess.STDOUT,
        text=True,
    )
    mean_db = max_db = -99.0
    for line in out.splitlines():
        if "mean_volume:" in line:
            mean_db = float(line.split("mean_volume:")[1].split("dB")[0].strip())
        elif "max_volume:" in line:
            max_db = float(line.split("max_volume:")[1].split("dB")[0].strip())
    return mean_db, max_db


def encode_mp3(src: Path, dst: Path, atempo: float | None = None) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(src)]
    filters: list[str] = []
    if atempo is not None:
        filters.append(f"atempo={atempo:.6f}")
    filters.append("loudnorm=I=-16:TP=-1.5:LRA=11")
    cmd += ["-af", ",".join(filters), "-ar", "44100", "-ac", "1", "-b:a", "96k", str(dst)]
    subprocess.run(cmd, check=True)


def list_voices(api_key: str) -> None:
    sub = api_json("/user/subscription", api_key)
    used = sub.get("character_count", 0)
    limit = sub.get("character_limit", 0)
    print(f"Credits: {used} used / {limit} limit ({limit - used} remaining)")
    data = api_json("/voices", api_key)
    voices = data.get("voices", [])
    print(f"Voices ({len(voices)} total):")
    for v in voices:
        labels = v.get("labels") or {}
        lang = labels.get("language", "")
        gender = labels.get("gender", "")
        desc = labels.get("description", "")
        accent = labels.get("accent", "")
        print(f"  {v.get('voice_id')}  {v.get('name')}  [{gender} | {lang} {accent} | {desc}]")


def convert_songs(args: argparse.Namespace, api_key: str) -> None:
    if not args.voice_id:
        sys.exit("Pass --voice-id (run --list-voices first).")
    src_root = Path(args.source_dir)
    if not src_root.is_dir():
        sys.exit(f"Source directory not found: {src_root}")

    ids = list(songs.keys()) if args.song == "all" else [args.song]
    for sid in ids:
        if sid not in songs:
            sys.exit(f"Unknown song id: {sid} (valid: {', '.join(songs)})")

    sub = api_json("/user/subscription", api_key)
    remaining = max(0, int(sub.get("character_limit", 0)) - int(sub.get("character_count", 0)))
    jobs: list[tuple[str, int, Path]] = []
    total_sec = 0.0
    for sid in ids:
        tempos = songs[sid]["tempo"] if args.both_tempos else [songs[sid]["tempo"][1]]
        for bpm in tempos:
            wav = src_root / "audio" / sid / f"source-{bpm}.wav"
            if not wav.exists():
                sys.exit(f"Missing source WAV: {wav} (run build.py --wav first)")
            total_sec += probe_duration(wav)
            jobs.append((sid, bpm, wav))

    est_credits = int((total_sec / 60.0) * CREDITS_PER_MIN_EST) + 1
    print(f"Planned: {len(jobs)} STS calls, {total_sec:.1f}s audio, est. ~{est_credits} credits (cap {args.max_credits}, remaining {remaining})")
    if est_credits > args.max_credits:
        sys.exit(f"Refusing to run: estimated ~{est_credits} credits exceeds --max-credits {args.max_credits}.")
    if remaining and est_credits > remaining:
        sys.exit(f"Refusing to run: estimated ~{est_credits} credits exceeds remaining balance {remaining}.")

    out_root = Path(args.out_dir)
    tmp_dir = src_root / "_sts_raw"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    for sid, bpm, wav in jobs:
        print(f"Converting {sid} @ {bpm} BPM...", flush=True)
        raw_mp3 = tmp_dir / f"{sid}-{bpm}.mp3"
        audio_bytes = multipart_post(
            f"/speech-to-speech/{args.voice_id}",
            api_key,
            {
                "model_id": "eleven_voice_changer_v2",
                "voice_changer_mode": "singing",
                "pitch_shift_semitones": str(args.pitch_shift),
                "remove_background_noise": "false",
            },
            "audio",
            wav,
        )
        raw_mp3.write_bytes(audio_bytes)
        dst = out_root / sid / f"voice-{bpm}.mp3"
        encode_mp3(raw_mp3, dst)
        src_dur = probe_duration(wav)
        dst_dur = probe_duration(dst)
        mean_db, max_db = audio_stats(dst)
        print(f"  -> {dst} dur={dst_dur:.2f}s (src {src_dur:.2f}s) mean={mean_db:.1f}dB peak={max_db:.1f}dB")

        if not args.both_tempos:
            slow_bpm, fast_bpm = songs[sid]["tempo"]
            ratio = slow_bpm / fast_bpm
            slow_dst = out_root / sid / f"voice-{slow_bpm}.mp3"
            encode_mp3(raw_mp3, slow_dst, atempo=ratio)
            s_dur = probe_duration(slow_dst)
            s_mean, s_max = audio_stats(slow_dst)
            print(f"  -> {slow_dst} (atempo {ratio:.3f}) dur={s_dur:.2f}s mean={s_mean:.1f}dB peak={s_max:.1f}dB")


def main() -> None:
    p = argparse.ArgumentParser(description="Convert cantiga singing guides with ElevenLabs Voice Changer v2.")
    p.add_argument("--key-file", help="Path to temporary file containing ELEVENLABS_API_KEY.")
    p.add_argument("--list-voices", action="store_true", help="List available voices and credit balance.")
    p.add_argument("--song", default="all", help="Song id or 'all'.")
    p.add_argument("--voice-id", help="Target ElevenLabs voice ID.")
    p.add_argument("--source-dir", help="Output directory printed by tools/cantigas/build.py --wav.")
    p.add_argument("--out-dir", default=str(DEFAULT_OUT), help="Target audio root (default: repo audio/).")
    p.add_argument("--max-credits", type=int, default=7500, help="Safety cap in estimated credits.")
    p.add_argument("--pitch-shift", type=int, default=0, help="Extra semitone shift. Leave 0: the model already moves a low source up an octave into the target voice's range (measured 2026-12-24); 12 lands an octave too high.")
    p.add_argument("--both-tempos", action="store_true", help="Call STS for both slow and full tempos instead of atempo stretch.")
    args = p.parse_args()

    api_key = load_api_key(args.key_file)
    if args.list_voices:
        list_voices(api_key)
        return
    if not args.source_dir:
        sys.exit("Pass --source-dir pointing at build.py --wav output.")
    convert_songs(args, api_key)


if __name__ == "__main__":
    main()
