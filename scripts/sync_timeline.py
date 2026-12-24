#!/usr/bin/env python3
"""
Sync Remotion beats and narration cues to the spoken words in a voiceover.

Reads   src/sync/script.json  (title, slug, beats: label, narration, visual, cues)
Writes  src/sync/timing.json  (beat start/end frames, cue times, total frames)

src/timeline.ts and src/theme.ts read timing.json, so the beats, every
phrase-timed animation/SFX and the composition's durationInFrames all update
together. Nothing in TypeScript is edited by hand.

How it works
  1. Transcribe the WAV with faster-whisper (word-level timestamps).
  2. Align the script's words to the transcript (difflib, so small ASR
     mistakes such as "Pasky's" for "passkeys" don't break the match).
  3. Snap each cue to the exact speech onset from ffmpeg silencedetect when
     one lies within --snap-window seconds (Whisper often starts the first
     word after a pause a little early).
  4. Beat N starts --lead frames before its first word (beat 1 starts at 0).
     The last beat runs to the end of the audio (+ --tail frames).

Usage
  python scripts/sync_timeline.py                         # public/<slug from script.json>.wav
  python scripts/sync_timeline.py public/voiceover.wav --lead 4 --fps 30
  python scripts/sync_timeline.py --dry-run               # print the table only

Requirements: Python 3.9+, ffmpeg + ffprobe on PATH, `pip install -r scripts/requirements.txt`.
The first run downloads the Whisper model from Hugging Face (~480 MB for small.en).
"""
from __future__ import annotations

import argparse
import difflib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SCRIPT = ROOT / "src" / "sync" / "script.json"
DEFAULT_TIMING = ROOT / "src" / "sync" / "timing.json"


class SyncError(Exception):
    pass


# ---------------------------------------------------------------- helpers ---

def label_of(beat: dict, i: int) -> str:
    """Beat headline: 'label' (current schema) or 'title' (older script.json files)."""
    label = beat.get("label") or beat.get("title")
    if not label:
        raise SyncError(f"Beat {i + 1} has no 'label'")
    return str(label)


def tokens(text: str) -> list[str]:
    """Lower-case word tokens; [pause]-style markers dropped; hyphenated words split; punctuation dropped."""
    out = []
    text = re.sub(r"\[[^\]]*\]", " ", text)
    for piece in re.split(r"[\s\-\u2010-\u2015]+", text.replace("\u2019", "'")):
        t = re.sub(r"[^a-z0-9']", "", piece.lower()).strip("'")
        if t:
            out.append(t)
    return out


def run(cmd: list[str]) -> subprocess.CompletedProcess:
    try:
        return subprocess.run(cmd, capture_output=True, check=True)
    except FileNotFoundError as e:
        raise SyncError(f"'{cmd[0]}' not found. Install ffmpeg and make sure it is on PATH.") from e
    except subprocess.CalledProcessError as e:
        raise SyncError(f"{cmd[0]} failed:\n{e.stderr.decode(errors='replace')[-800:]}") from e


def audio_duration(path: Path) -> float:
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)])
    try:
        return float(r.stdout.decode().strip())
    except ValueError as e:
        raise SyncError(f"Could not read the duration of {path}") from e


def speech_onsets(path: Path, noise_db: float, min_silence: float) -> list[float]:
    """Times where speech resumes after a silence (ffmpeg silencedetect)."""
    r = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af",
             f"silencedetect=noise={noise_db}dB:d={min_silence}", "-f", "null", "-"])
    return [float(m) for m in re.findall(r"silence_end:\s*([0-9.]+)", r.stderr.decode(errors="replace"))]


def transcribe(path: Path, model_name: str, device: str, compute_type: str) -> list[dict]:
    try:
        import numpy as np
        from faster_whisper import WhisperModel
    except ImportError as e:
        raise SyncError("faster-whisper is not installed. Run: pip install -r scripts/requirements.txt") from e

    # Decode with ffmpeg ourselves: avoids PyAV version mismatches inside faster-whisper.
    pcm = run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"]).stdout
    audio = np.frombuffer(pcm, dtype=np.float32)
    if audio.size == 0:
        raise SyncError(f"{path} decoded to no audio")

    print(f"Transcribing {path.name} with faster-whisper '{model_name}' ({device}/{compute_type})...", flush=True)
    model = WhisperModel(model_name, device=device, compute_type=compute_type)
    segments, _ = model.transcribe(audio, word_timestamps=True, beam_size=5, language="en")
    words = []
    for seg in segments:
        for w in seg.words or []:
            words.append({"w": w.word.strip(), "start": float(w.start), "end": float(w.end), "p": float(w.probability)})
    if not words:
        raise SyncError("Whisper returned no words. Is the file silent or not speech?")
    return words


# -------------------------------------------------------------- alignment ---

def align(script: dict, words: list[dict], onsets: list[float], snap_window: float):
    beats = script["beats"]
    # transcript tokens -> (token, word index)
    t_tok, t_word = [], []
    for wi, w in enumerate(words):
        for t in tokens(w["w"]):
            t_tok.append(t)
            t_word.append(wi)

    s_tok, s_beat = [], []
    for bi, b in enumerate(beats):
        for t in tokens(b["narration"]):
            s_tok.append(t)
            s_beat.append(bi)

    sm = difflib.SequenceMatcher(a=s_tok, b=t_tok, autojunk=False)
    match = {}
    for a, b, size in sm.get_matching_blocks():
        for k in range(size):
            match[a + k] = b + k
    ratio = len(match) / max(1, len(s_tok))
    print(f"Matched {len(match)}/{len(s_tok)} script words to the transcript ({ratio:.0%}).")
    if ratio < 0.8:
        raise SyncError("Under 80% of the script matched the audio. Check that script.json narration matches this voiceover.")

    def snap(t: float, word_end: float) -> float:
        lo, hi = t - snap_window, max(t + snap_window, word_end)
        cands = [o for o in onsets if lo <= o <= hi]
        return min(cands, key=lambda o: abs(o - t)) if cands else t

    def phrase_time(bi: int, name: str, phrase: str) -> float:
        ph = tokens(phrase)
        if not ph:
            raise SyncError(f"Beat {bi + 1} cue '{name}' is empty")
        idx = [i for i, b in enumerate(s_beat) if b == bi]
        for i in idx:
            if s_tok[i:i + len(ph)] == ph:
                for k in range(len(ph)):
                    if i + k in match:
                        w = words[t_word[match[i + k]]]
                        if k:
                            print(f"  note: beat {bi + 1} cue '{name}': first {k} word(s) not heard; using '{w['w']}'")
                        return snap(w["start"], w["end"])
                raise SyncError(f"Beat {bi + 1} cue '{name}' (\"{phrase}\") was not found in the audio")
        raise SyncError(f"Beat {bi + 1} cue '{name}' (\"{phrase}\") is not in that beat's narration")

    result = []
    for bi, b in enumerate(beats):
        first = next(i for i, x in enumerate(s_beat) if x == bi)
        k = first
        while k < len(s_beat) and s_beat[k] == bi and k not in match:
            k += 1
        if k >= len(s_beat) or s_beat[k] != bi:
            raise SyncError(f"Beat {bi + 1} ('{label_of(b, bi)}'): none of its words were found in the audio")
        w = words[t_word[match[k]]]
        start = snap(w["start"], w["end"])
        if bi == 0:
            start = min(start, words[0]["start"])
        cues = {name: round(phrase_time(bi, name, ph), 3) for name, ph in (b.get("cues") or {}).items()}
        result.append({"label": label_of(b, bi), "start_sec": round(start, 3), "cues": cues})
    return result


def to_frames(aligned: list[dict], fps: int, lead: int, total_frames: int) -> list[dict]:
    froms = [0] + [max(0, round(b["start_sec"] * fps) - lead) for b in aligned[1:]]
    for i in range(1, len(froms)):
        if froms[i] <= froms[i - 1]:
            raise SyncError(
                f"Beat {i + 1} starts at or before beat {i} (frame {froms[i]} <= {froms[i - 1]}). "
                "Check the narration order in script.json.")
    out = []
    for i, b in enumerate(aligned):
        to = froms[i + 1] if i + 1 < len(froms) else total_frames
        if to - froms[i] < fps:
            print(f"  warning: beat {i + 1} '{b['label']}' is only {to - froms[i]} frames long")
        out.append({**b, "from": froms[i], "to": to})
    return out


# ------------------------------------------------------------------- main ---

def main() -> int:
    ap = argparse.ArgumentParser(description="Sync Remotion beats to a voiceover with faster-whisper.")
    ap.add_argument("audio", nargs="?", help="Voiceover WAV inside public/ (default: public/<slug>.wav from script.json)")
    ap.add_argument("--script", type=Path, default=DEFAULT_SCRIPT, help="Beat script JSON (default: src/sync/script.json)")
    ap.add_argument("--out", type=Path, default=DEFAULT_TIMING, help="Timing JSON to write (default: src/sync/timing.json)")
    ap.add_argument("--fps", type=int, default=30, help="Composition fps (default: 30)")
    ap.add_argument("--lead", type=int, default=4, help="Frames each beat appears before its first word (default: 4)")
    ap.add_argument("--tail", type=int, default=0, help="Extra frames after the audio ends (default: 0)")
    ap.add_argument("--model", default="small.en", help="faster-whisper model (default: small.en)")
    ap.add_argument("--device", default="cpu", help="cpu or cuda (default: cpu)")
    ap.add_argument("--compute-type", default="int8", help="e.g. int8, float16 (default: int8)")
    ap.add_argument("--snap-db", type=float, default=-35.0, help="Silence threshold for onset snapping (default: -35)")
    ap.add_argument("--snap-min-silence", type=float, default=0.25, help="Minimum pause length in seconds (default: 0.25)")
    ap.add_argument("--snap-window", type=float, default=0.45, help="Max seconds to move a cue onto a speech onset; 0 disables (default: 0.45)")
    ap.add_argument("--words", type=Path, help="Reuse a saved transcript JSON instead of transcribing")
    ap.add_argument("--keep-words", type=Path, help="Save the word-level transcript JSON here")
    ap.add_argument("--dry-run", action="store_true", help="Print the table without writing timing.json")
    args = ap.parse_args()

    try:
        if args.fps <= 0 or args.lead < 0 or args.tail < 0:
            raise SyncError("--fps must be > 0; --lead and --tail must be >= 0")
        if not args.script.is_file():
            raise SyncError(f"Script not found: {args.script}")
        script = json.loads(args.script.read_text(encoding="utf-8"))
        if not script.get("beats"):
            raise SyncError(f"{args.script} has no beats")

        if args.audio:
            audio = Path(args.audio)
        elif script.get("slug") or script.get("title"):
            sys.path.insert(0, str(ROOT / "voice"))
            from make_voice import slugify
            audio = Path("public") / f"{slugify(script.get('slug') or script['title'])}.wav"
        else:
            raise SyncError("Pass the WAV path, or add a \"slug\" or \"title\" to script.json")
        if not audio.is_absolute():
            audio = (Path.cwd() / audio) if (Path.cwd() / audio).exists() else ROOT / audio
        if not audio.is_file():
            raise SyncError(f"Audio not found: {audio}")
        audio = audio.resolve()
        public = (ROOT / "public").resolve()
        try:
            audio_file = audio.relative_to(public).as_posix()
        except ValueError as e:
            raise SyncError(f"{audio} must be inside {public} so Remotion's staticFile() can load it") from e
        for tool in ("ffmpeg", "ffprobe"):
            if not shutil.which(tool):
                raise SyncError(f"'{tool}' not found on PATH. Install ffmpeg first.")

        duration = audio_duration(audio)
        if args.words:
            words = json.loads(args.words.read_text(encoding="utf-8"))["words"]
        else:
            words = transcribe(audio, args.model, args.device, args.compute_type)
        if args.keep_words:
            args.keep_words.write_text(json.dumps({"audio": str(audio), "words": words}, indent=1), encoding="utf-8")

        onsets = speech_onsets(audio, args.snap_db, args.snap_min_silence) if args.snap_window > 0 else []
        aligned = align(script, words, onsets, args.snap_window)
        total = math.ceil(duration * args.fps) + args.tail
        beats = to_frames(aligned, args.fps, args.lead, total)

        old = {}
        if args.out.is_file():
            try:
                old = {i: b["from"] for i, b in enumerate(json.loads(args.out.read_text(encoding="utf-8"))["beats"])}
            except (KeyError, ValueError):
                old = {}

        print(f"\n{'#':>2}  {'label':<28} {'first word':>10} {'old':>6} {'new':>6} {'diff':>6}")
        for i, b in enumerate(beats):
            o = old.get(i)
            diff = f"{b['from'] - o:+d}" if o is not None else ""
            print(f"{i + 1:>2}  {b['label'][:28]:<28} {b['start_sec']:>9.2f}s {'' if o is None else o:>6} {b['from']:>6} {diff:>6}")
        print(f"\nAudio {duration:.2f}s -> {total} frames at {args.fps} fps, lead-in {args.lead} frames.")

        if args.dry_run:
            print("Dry run: nothing written.")
            return 0

        timing = {
            "_comment": "Generated by scripts/sync_timeline.py. Do not edit by hand; edit src/sync/script.json and re-run.",
            "audio": os.path.relpath(audio, ROOT).replace(os.sep, "/"),
            "audio_file": audio_file,
            "audio_duration_sec": round(duration, 3),
            "fps": args.fps,
            "lead_frames": args.lead,
            "total_frames": total,
            "model": "(cached transcript)" if args.words else args.model,
            "beats": beats,
        }
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile("w", delete=False, dir=args.out.parent, suffix=".tmp", encoding="utf-8") as tmp:
            json.dump(timing, tmp, indent=2, ensure_ascii=False)
            tmp.write("\n")
        os.replace(tmp.name, args.out)
        print(f"Wrote {args.out.relative_to(ROOT) if args.out.is_relative_to(ROOT) else args.out}")
        return 0
    except SyncError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
