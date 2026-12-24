#!/usr/bin/env python3
"""
One-command build: voiceover -> beat sync -> render.

  1. voice/make_voice.py      src/sync/script.json -> public/<slug>.wav   (Kokoro)
  2. scripts/sync_timeline.py public/<slug>.wav    -> src/sync/timing.json (faster-whisper)
  3. npx tsc --noEmit
  4. npx remotion render <composition> out/<slug>.mp4
  5. verify the MP4, back up script + timing to archive/<slug>-{script,timing}.json

<slug> comes from --slug / --title, else "slug" / "title" in src/sync/script.json.
The composition reads the active audio file from src/sync/timing.json, so
renaming the WAV never breaks it.

Usage
  python scripts/build_video.py
  python scripts/build_video.py --title "How a Webpage Hijacks Your AI Agent" --voice am_adam --speed 1.05
  python scripts/build_video.py --skip-voice          # keep the existing public/<slug>.wav
  python scripts/build_video.py --skip-render         # voice + sync only
  npm run build:video -- --title "..."                # same, via npm
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "voice"))
from make_voice import slugify  # noqa: E402


def step(name: str, cmd: list[str]) -> None:
    print(f"\n=== {name} ===\n$ {' '.join(cmd)}", flush=True)
    t = time.time()
    r = subprocess.run(cmd, cwd=ROOT)
    if r.returncode != 0:
        raise SystemExit(f"\nerror: '{name}' failed (exit {r.returncode}). Fix it and re-run; use --skip-voice to keep the WAV.")
    print(f"--- {name}: done in {time.time() - t:.0f}s", flush=True)


def npx() -> str:
    exe = shutil.which("npx") or shutil.which("npx.cmd")
    if not exe:
        raise SystemExit("error: npx not found. Install Node.js and run `npm install` in the project first.")
    return exe


def main() -> None:
    ap = argparse.ArgumentParser(description="Voiceover -> sync -> render, named after the video title.")
    ap.add_argument("--title", help="Video title (default: 'title' in script.json)")
    ap.add_argument("--slug", help="Override the filename slug (default: 'slug' in script.json)")
    ap.add_argument("--script", default="src/sync/script.json")
    ap.add_argument("--voice", default="am_adam")
    ap.add_argument("--speed", type=float, default=1.05)
    ap.add_argument("--warmth", action="store_true", help="Vocal-warmth pass on the voiceover (make_voice.py --warmth)")
    ap.add_argument("--one-take", action="store_true", help="Voice all narration as one take, without beat pauses")
    ap.add_argument("--lead", type=int, default=4, help="Frames each beat appears before its first word")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--composition", default=None,
                    help='Remotion composition (default: "composition" in script.json, else CyberExplainer)')
    ap.add_argument("--python", default=sys.executable, help="Python used for the voice and sync steps")
    ap.add_argument("--skip-voice", action="store_true", help="Reuse public/<slug>.wav")
    ap.add_argument("--skip-render", action="store_true", help="Stop after the sync + type-check")
    args, render_extra = ap.parse_known_args()

    script_path = ROOT / args.script
    if not script_path.is_file():
        raise SystemExit(f"error: script not found: {script_path}")
    data = json.loads(script_path.read_text(encoding="utf-8"))
    title = args.title or data.get("title")
    source = args.slug or args.title or data.get("slug") or title
    if not source:
        raise SystemExit('error: give --title or --slug, or add "title"/"slug" to script.json')
    slug = slugify(source)
    composition = args.composition or data.get("composition") or "CyberExplainer"
    wav = ROOT / "public" / f"{slug}.wav"
    mp4 = ROOT / "out" / f"{slug}.mp4"
    print(f"Title: {title}\nSlug:  {slug}\nComposition: {composition}")

    if args.skip_voice:
        if not wav.is_file():
            raise SystemExit(f"error: --skip-voice but {wav.relative_to(ROOT)} does not exist")
    else:
        cmd = [args.python, "voice/make_voice.py", "--slug", slug, "--script", args.script,
               "--voice", args.voice, "--speed", str(args.speed)]
        if title:
            cmd += ["--title", title]
        if args.warmth:
            cmd.append("--warmth")
        if args.one_take:
            cmd.append("--one-take")
        step("1/4 voiceover (Kokoro)", cmd)

    step("2/4 sync beats (faster-whisper)",
         [args.python, "scripts/sync_timeline.py", str(wav.relative_to(ROOT)), "--script", args.script,
          "--lead", str(args.lead), "--fps", str(args.fps)])
    step("3/4 type-check", [npx(), "tsc", "--noEmit"])

    if args.skip_render:
        print(f"\nSkipped render. Preview with: npx remotion studio")
        return
    mp4.parent.mkdir(exist_ok=True)
    step("4/4 render", [npx(), "remotion", "render", composition, str(mp4.relative_to(ROOT)), *render_extra])
    if not mp4.is_file() or mp4.stat().st_size == 0:
        raise SystemExit(f"error: render finished but {mp4.relative_to(ROOT)} is missing or empty")

    # Back up this video's script + timing so the next video can't overwrite them.
    archive = ROOT / "archive"
    archive.mkdir(exist_ok=True)
    timing_path = ROOT / "src" / "sync" / "timing.json"
    shutil.copyfile(script_path, archive / f"{slug}-script.json")
    shutil.copyfile(timing_path, archive / f"{slug}-timing.json")
    timing = json.loads(timing_path.read_text(encoding="utf-8"))
    secs = timing["total_frames"] / timing["fps"]
    mb = mp4.stat().st_size / 1e6
    print(f"\nDone: {mp4.relative_to(ROOT)}  ({secs:.1f} s, {timing['total_frames']} frames, {mb:.1f} MB)")
    print(f"Archived: archive/{slug}-script.json, archive/{slug}-timing.json")


if __name__ == "__main__":
    main()
