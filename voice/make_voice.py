#!/usr/bin/env python3
"""
Generate the voiceover WAV with Kokoro (ONNX) from the beats in src/sync/script.json.

Each beat's narration is spoken as its own take, trimmed, and joined with a natural
gap (--beat-gap, default 0.3 s). Punchline and closing beats get a little extra air
before them (0.25-0.45 s) so they land like an edited voiceover, not one flat read:
  - a beat's "pause_before": <seconds> in script.json wins (0-2 s);
  - else a beat marked "punchline": true gets --punch-pause (0.35 s);
  - else the closing beat gets --closing-pause (0.45 s).
--warmth runs an ffmpeg pass: 80 Hz high-pass, a gentle low-shelf lift and light
compression. The WAV goes to public/<slug>.wav. <slug> is --slug, else the slugified
--title, else "slug" (or the slugified "title") in script.json. [pause] markers
become a short spoken pause.

Usage
  python voice/make_voice.py                                   # title from script.json
  python voice/make_voice.py --title "How a Webpage Hijacks Your AI Agent"
  python voice/make_voice.py --slug agent-hijack --voice am_adam --speed 1.05
  python voice/make_voice.py --warmth                         # + vocal-warmth pass (needs ffmpeg)
  python voice/make_voice.py --one-take                       # old behaviour: one continuous read

Prints the path of the written WAV on the last line of output.
Requirements: pip install -r scripts/requirements.txt (kokoro-onnx, soundfile).
Model files: voice/kokoro-v1.0.onnx and voice/voices-v1.0.bin.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

VOICE_DIR = Path(__file__).resolve().parent
ROOT = VOICE_DIR.parent


def slugify(title: str) -> str:
    """'How a Webpage Hijacks Your AI Agent' -> 'how-a-webpage-hijacks-your-ai-agent'."""
    text = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode("ascii")
    text = text.lower().replace("&", " and ").replace("'", "")
    slug = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    slug = re.sub(r"-{2,}", "-", slug)[:80].rstrip("-")
    if not slug:
        raise ValueError(f"Title {title!r} gives an empty filename slug")
    return slug


def speakable(text: str) -> str:
    """[pause] markers become a spoken ellipsis; any other [bracketed] note is dropped."""
    text = re.sub(r"\[\s*pause\s*\]", " ... ", text, flags=re.IGNORECASE)
    text = re.sub(r"\[[^\]]*\]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def load_script(script_path: Path) -> tuple[str, str | None, str | None]:
    """Returns (narration to speak, title, slug) from src/sync/script.json."""
    beats, title, slug = load_beats(script_path)
    return " ".join(b["text"] for b in beats), title, slug


def load_beats(script_path: Path) -> tuple[list[dict], str | None, str | None]:
    """Returns ([{text, pause_before, punchline}], title, slug) from src/sync/script.json."""
    data = json.loads(script_path.read_text(encoding="utf-8"))
    raw = data.get("beats") or []
    beats = []
    for b in raw:
        pb = b.get("pause_before")
        if pb is not None and not (isinstance(pb, (int, float)) and 0 <= pb <= 2):
            raise ValueError(f"{script_path}: beat {b.get('label')!r} pause_before must be 0-2 seconds, got {pb!r}")
        beats.append({"text": speakable(str(b.get("narration", ""))), "pause_before": pb, "punchline": bool(b.get("punchline"))})
    missing = [i + 1 for i, b in enumerate(beats) if not b["text"]]
    if not beats or missing:
        raise ValueError(f"{script_path}: beats with no narration: {missing or 'all'}")
    return beats, data.get("title"), data.get("slug")


def trim_silence(x, sr: int, db: float = -45.0, keep: float = 0.03):
    """Trim leading/trailing near-silence from one take, keeping `keep` s of air on each side."""
    import numpy as np
    thr = 10 ** (db / 20)
    idx = np.flatnonzero(np.abs(x) > thr)
    if idx.size == 0:
        return x
    pad = int(keep * sr)
    return x[max(0, idx[0] - pad): min(len(x), idx[-1] + pad)]


def extra_pause(i: int, n: int, beat: dict, punch: float, closing: float) -> float:
    if i == 0:
        return 0.0
    if beat["pause_before"] is not None:
        return float(beat["pause_before"])
    if beat["punchline"]:
        return punch
    if i == n - 1:
        return closing
    return 0.0


WARMTH_FILTER = (
    "highpass=f=80:poles=2,"
    "bass=g=1.5:f=160:w=0.8,"                                         # gentle low-mid warmth
    "acompressor=threshold=0.125:ratio=2.5:attack=12:release=180:makeup=1.4:knee=4,"  # ~-18 dB, 2.5:1
    "alimiter=limit=0.95:level=disabled"
)


def warm(path: Path, sample_rate: int) -> None:
    """In-place ffmpeg vocal-warmth pass."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("--warmth needs ffmpeg on PATH")
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td) / "warm.wav"
        r = subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(path), "-af", WARMTH_FILTER,
                            "-ar", str(sample_rate), "-ac", "1", "-c:a", "pcm_s16le", str(tmp)],
                           capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(f"ffmpeg warmth pass failed: {r.stderr.strip()}")
        shutil.move(str(tmp), str(path))


def resolve(p: Path, base: Path) -> Path:
    return p if p.is_absolute() else (Path.cwd() / p if (Path.cwd() / p).exists() else base / p)


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate public/<slug>.wav with Kokoro from src/sync/script.json")
    ap.add_argument("--title", help="Video title (default: 'title' in script.json)")
    ap.add_argument("--slug", help="Filename slug (default: 'slug' in script.json, else the slugified title)")
    ap.add_argument("--script", type=Path, default=ROOT / "src" / "sync" / "script.json")
    ap.add_argument("--voice", default="am_adam", help="Kokoro voice id (default: am_adam)")
    ap.add_argument("--speed", type=float, default=1.05, help="Speaking speed (default: 1.05)")
    ap.add_argument("--lang", default="en-us", help="Language code (default: en-us)")
    ap.add_argument("--model", type=Path, default=VOICE_DIR / "kokoro-v1.0.onnx")
    ap.add_argument("--voices", type=Path, default=VOICE_DIR / "voices-v1.0.bin")
    ap.add_argument("--lead-in", type=float, default=0.3,
                    help="Seconds of silence before the first word, so beat 1 gets its visual lead-in (default: 0.3)")
    ap.add_argument("--beat-gap", type=float, default=0.3, help="Silence between beats in seconds (default: 0.3)")
    ap.add_argument("--punch-pause", type=float, default=0.35,
                    help='Extra pause before beats marked "punchline": true (default: 0.35)')
    ap.add_argument("--closing-pause", type=float, default=0.45, help="Extra pause before the closing beat (default: 0.45)")
    ap.add_argument("--one-take", action="store_true", help="Speak all narration as one continuous take (no beat pauses)")
    ap.add_argument("--warmth", action="store_true", help="ffmpeg vocal-warmth pass: 80 Hz high-pass, gentle compression")
    ap.add_argument("--out-dir", type=Path, default=ROOT / "public", help="Folder for the WAV (default: public/)")
    args = ap.parse_args()

    try:
        script_path = resolve(args.script, ROOT)
        if not script_path.is_file():
            raise FileNotFoundError(f"Script not found: {script_path}")
        beats, script_title, script_slug = load_beats(script_path)
        text = " ".join(b["text"] for b in beats)
        title = args.title or script_title
        # Precedence: --slug, then --title, then script.json "slug", then script.json "title".
        source = args.slug or args.title or script_slug or title
        if not source:
            raise ValueError("Give --title or --slug, or add \"title\"/\"slug\" to script.json")
        slug = slugify(source)
        if not 0.5 <= args.speed <= 2.0:
            raise ValueError("--speed must be between 0.5 and 2.0")
        for name in ("beat_gap", "punch_pause", "closing_pause"):
            if not 0 <= getattr(args, name) <= 2:
                raise ValueError(f"--{name.replace('_', '-')} must be between 0 and 2 seconds")
        if not 0 <= args.lead_in <= 5:
            raise ValueError("--lead-in must be between 0 and 5 seconds")

        model, voices = resolve(args.model, VOICE_DIR), resolve(args.voices, VOICE_DIR)
        for f in (model, voices):
            if not f.is_file():
                raise FileNotFoundError(f"Kokoro file not found: {f}")

        try:
            import soundfile as sf
            from kokoro_onnx import Kokoro
        except ImportError as e:
            raise RuntimeError("Missing packages. Run: pip install -r scripts/requirements.txt") from e

        out_dir = resolve(args.out_dir, ROOT)
        out_dir.mkdir(parents=True, exist_ok=True)
        out = out_dir / f"{slug}.wav"

        import numpy as np

        mode = "one take" if args.one_take else f"{len(beats)} beat takes"
        print(f"Kokoro: {len(text.split())} words, {mode}, voice {args.voice}, speed {args.speed} -> {out}", flush=True)
        kokoro = Kokoro(str(model), str(voices))

        def speak(t: str):
            a, sr = kokoro.create(t, voice=args.voice, speed=args.speed, lang=args.lang)
            if a is None or len(a) == 0:
                raise RuntimeError(f"Kokoro returned no audio for: {t[:60]!r}")
            return np.asarray(a, dtype=np.float32), sr

        if args.one_take:
            samples, sample_rate = speak(text)
            samples = trim_silence(samples, sample_rate)
        else:
            pieces, sample_rate = [], None
            for i, b in enumerate(beats):
                a, sr = speak(b["text"])
                sample_rate = sample_rate or sr
                a = trim_silence(a, sr)
                if i:
                    gap = args.beat_gap + extra_pause(i, len(beats), b, args.punch_pause, args.closing_pause)
                    pieces.append(np.zeros(int(round(gap * sr)), dtype=np.float32))
                    if gap > args.beat_gap:
                        print(f"  beat {i + 1}: +{gap - args.beat_gap:.2f}s pause before", flush=True)
                pieces.append(a)
            samples = np.concatenate(pieces)
        lead = np.zeros(int(round(args.lead_in * sample_rate)), dtype=np.float32)
        tail = np.zeros(int(round(0.25 * sample_rate)), dtype=np.float32)
        samples = np.concatenate([lead, samples, tail])
        sf.write(str(out), samples, sample_rate, subtype="PCM_16")
        if args.warmth:
            warm(out, sample_rate)
            print("Applied vocal-warmth pass (high-pass 80 Hz, low-shelf +1.5 dB, 2.5:1 compression)")
        print(f"Wrote {len(samples) / sample_rate:.2f}s of audio")
        print(out)
        return 0
    except (OSError, ValueError, RuntimeError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
