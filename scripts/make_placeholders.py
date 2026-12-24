#!/usr/bin/env python3
"""
Create the media files a render needs but this repository does not ship.

  - silent WAVs, the length of the real narration, for every timing.json under src/
    (Remotion stops with a 404 when a composition's audio file is missing)
  - simple icon and backdrop images in public/, if any have been deleted

Existing files are never overwritten, so it is safe to run after adding your own art or voice.

Usage
  python scripts/make_placeholders.py            # create whatever is missing
  python scripts/make_placeholders.py --list     # show what is missing, write nothing

Silent WAVs need only the standard library. Images need Pillow.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
TIMINGS = (ROOT / "src" / "sync" / "timing.json", ROOT / "src" / "videos" / "agent-hijack" / "timing.json")

CYAN = (0, 245, 212)
RED = (255, 51, 102)
AMBER = (255, 183, 3)
DARK = (10, 14, 23)
SIZE = 512
SAMPLE_RATE = 8000

BACKDROP = PUBLIC / "skit" / "bg-room.jpeg"
BACKDROP_SIZE = (1512, 2688)
BOARD = (370, 1065, 1130, 1640)  # must match stage.board_rect in the skit files


# ---- icons: each function draws on a 512x512 transparent canvas -------------------------

def _agent(d):
    d.line((256, 70, 256, 130), fill=CYAN, width=14)
    d.ellipse((236, 45, 276, 85), fill=CYAN)
    d.rounded_rectangle((106, 130, 406, 390), 50, outline=CYAN, width=16)
    for x in (190, 322):
        d.ellipse((x - 28, 215, x + 28, 271), fill=CYAN)
    d.line((190, 325, 322, 325), fill=CYAN, width=14)


def _attacker(d):
    d.pieslice((106, 60, 406, 440), 180, 360, outline=RED, width=16)
    d.rounded_rectangle((96, 240, 416, 440), 40, outline=RED, width=16)
    d.polygon((160, 290, 235, 315, 170, 345), fill=RED)
    d.polygon((352, 290, 277, 315, 342, 345), fill=RED)


def _wristband(d):
    d.ellipse((66, 156, 446, 376), outline=AMBER, width=44)
    d.rounded_rectangle((186, 310, 326, 420), 20, fill=DARK, outline=AMBER, width=14)
    d.ellipse((236, 345, 276, 385), fill=AMBER)


def _padlock(d, colour, box=(166, 230, 346, 370)):
    x0, y0, x1, y1 = box
    mid, w = (x0 + x1) // 2, x1 - x0
    d.arc((x0 + w // 5, y0 - w // 2, x1 - w // 5, y0 + w // 4), 180, 360, fill=colour, width=16)
    d.rounded_rectangle(box, 18, outline=colour, width=16)
    d.ellipse((mid - 16, (y0 + y1) // 2 - 16, mid + 16, (y0 + y1) // 2 + 16), fill=colour)


def _shield_lock(d):
    shield = [(256, 40), (430, 105), (430, 260), (380, 380), (256, 472), (132, 380), (82, 260), (82, 105)]
    d.line(shield + shield[:2], fill=CYAN, width=16, joint="curve")
    _padlock(d, CYAN)


def _browser(d, colour):
    d.rounded_rectangle((56, 96, 456, 416), 28, outline=colour, width=16)
    d.line((56, 176, 456, 176), fill=colour, width=12)
    for x in (100, 140, 180):
        d.ellipse((x - 11, 125, x + 11, 147), fill=colour)


def _browser_scan(d):
    _browser(d, CYAN)
    d.ellipse((186, 206, 306, 326), outline=CYAN, width=14)
    d.line((292, 312, 350, 370), fill=CYAN, width=18)


def _email_otp(d):
    d.rounded_rectangle((56, 126, 456, 386), 24, outline=AMBER, width=16)
    d.line((66, 140, 256, 280, 446, 140), fill=AMBER, width=14, joint="curve")
    for x in (156, 206, 256, 306, 356):
        d.ellipse((x - 13, 322, x + 13, 348), fill=AMBER)


def _bank(d):
    d.polygon((256, 60, 446, 180, 66, 180), outline=CYAN, width=14)
    for x in (120, 210, 302, 392):
        d.line((x, 200, x, 370), fill=CYAN, width=24)
    d.line((66, 400, 446, 400), fill=CYAN, width=24)


def _phishing_login(d):
    _browser(d, RED)
    d.rounded_rectangle((126, 210, 386, 256), 10, outline=RED, width=8)
    d.rounded_rectangle((126, 276, 386, 322), 10, outline=RED, width=8)
    d.rounded_rectangle((186, 344, 326, 388), 12, fill=RED)


def _passkey(d):
    for r in (40, 80, 120, 160):
        d.arc((256 - r, 236 - r, 256 + r, 236 + r), 150, 390, fill=CYAN, width=14)
    d.line((256, 236, 256, 400), fill=CYAN, width=14)


def _lock_shattered(d):
    _padlock(d, RED, (126, 230, 386, 440))
    d.line((236, 200, 276, 280, 226, 340, 286, 460), fill=RED, width=18, joint="curve")


def _cloud_server(d):
    d.arc((86, 170, 246, 330), 90, 290, fill=CYAN, width=16)
    d.arc((166, 80, 346, 260), 190, 350, fill=CYAN, width=16)
    d.arc((276, 170, 426, 330), 250, 90, fill=CYAN, width=16)
    d.line((166, 330, 351, 330), fill=CYAN, width=16)
    d.rounded_rectangle((156, 370, 356, 440), 14, outline=CYAN, width=14)
    d.ellipse((310, 394, 332, 416), fill=CYAN)


def _scanner_eye(d):
    d.arc((46, 126, 466, 546), 215, 325, fill=RED, width=16)
    d.arc((46, -34, 466, 386), 35, 145, fill=RED, width=16)
    d.ellipse((196, 196, 316, 316), outline=RED, width=16)
    d.ellipse((236, 236, 276, 276), fill=RED)


ICONS = {
    "agent-node.png": _agent,
    "attacker-node.png": _attacker,
    "wristband-token.png": _wristband,
    "shield-lock.png": _shield_lock,
    "browser-scan.png": _browser_scan,
    "email-otp.png": _email_otp,
    "bank-vault.png": _bank,
    "phishing-login.png": _phishing_login,
    "passkey-bio.png": _passkey,
    "lock-shattered.png": _lock_shattered,
    "cloud-server.png": _cloud_server,
    "scanner-eye.png": _scanner_eye,
}


def make_icon(path: Path, draw) -> None:
    from PIL import Image, ImageDraw

    im = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw(ImageDraw.Draw(im))
    im.save(path)


def make_backdrop(path: Path) -> None:
    """A plain room with a whiteboard exactly where board_rect says it is."""
    from PIL import Image, ImageDraw

    w, h = BACKDROP_SIZE
    im = Image.new("RGB", (w, h), (28, 34, 48))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 2050, w, h), fill=(20, 24, 34))
    d.line((0, 2050, w, 2050), fill=(52, 62, 84), width=8)
    x0, y0, x1, y1 = BOARD
    d.rounded_rectangle((x0 - 28, y0 - 28, x1 + 28, y1 + 28), 18, fill=(70, 80, 104))
    d.rectangle(BOARD, fill=(236, 240, 245))
    im.save(path, quality=88)


def make_silence(path: Path, seconds: float) -> None:
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(b"\0\0" * math.ceil(seconds * SAMPLE_RATE))


def wanted() -> list[tuple[Path, object]]:
    """(path, function that creates it) for every placeholder."""
    jobs: list[tuple[Path, object]] = []
    for timing in TIMINGS:
        data = json.loads(timing.read_text(encoding="utf-8"))
        seconds = data["total_frames"] / data["fps"]
        jobs.append((PUBLIC / data["audio_file"], lambda p, s=seconds: make_silence(p, s)))
    for name, draw in ICONS.items():
        jobs.append((PUBLIC / name, lambda p, f=draw: make_icon(p, f)))
    jobs.append((BACKDROP, make_backdrop))
    return jobs


def main() -> int:
    ap = argparse.ArgumentParser(description="Create missing placeholder media in public/")
    ap.add_argument("--list", action="store_true", help="Show what is missing and exit")
    args = ap.parse_args()

    missing = [(p, make) for p, make in wanted() if not p.exists()]
    if not missing:
        print("Nothing missing.")
        return 0
    for path, make in missing:
        rel = path.relative_to(ROOT)
        if args.list:
            print(f"missing: {rel}")
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            make(path)
        except ImportError:
            print(f"error: {rel} needs Pillow. Run: python -m pip install Pillow", file=sys.stderr)
            return 1
        print(f"wrote {rel}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
