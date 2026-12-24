#!/usr/bin/env python3
"""
One-command build for a CharacterSkit episode: validate -> voice each line -> caption sync -> render.

  1. validate src/sync/skit.json (same rules as src/skit/spec.ts validateSkit)
  2. scan the clip bank public/skit/<character>/ -> src/sync/skit-assets.json
  3. Kokoro: one take per turn with that turn's voice_id (cached by line + voice + speed),
     joined with each turn's pause_after_ms -> public/skit/audio/skit-<slug>.wav
  4. faster-whisper word timestamps per take -> word-synced captions -> src/sync/skit-timing.json
  5. npx tsc --noEmit
  6. npx remotion render CharacterSkit out/skit-<slug>.mp4, verify it, archive skit + timing

Usage
  python scripts/build_skit.py                      # full build
  python scripts/build_skit.py --validate-only      # schema check only (no files written)
  python scripts/build_skit.py --estimate           # no voice: estimated timing so Studio previews the edit
  python scripts/build_skit.py --skip-render        # voice + sync + type-check
  python scripts/build_skit.py --no-whisper         # captions spread by word length instead of Whisper
  python scripts/build_skit.py -- --concurrency=4   # anything after -- goes to `remotion render`

Requirements: pip install -r scripts/requirements.txt, ffmpeg/ffprobe on PATH,
voice/kokoro-v1.0.onnx + voice/voices-v1.0.bin, and `npm install`.
"""
from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "voice"))
sys.path.insert(0, str(ROOT / "scripts"))
from make_voice import slugify, speakable, trim_silence  # noqa: E402

SKIT = ROOT / "src" / "sync" / "skit.json"
TIMING = ROOT / "src" / "sync" / "skit-timing.json"
ASSETS = ROOT / "src" / "sync" / "skit-assets.json"
GLOSSARY = ROOT / "src" / "sync" / "glossary.json"
BANK = ROOT / "public" / "skit"

SPEAKERS = ("host", "learner", "mascot")
CAMERAS = ("wide_board", "host_close", "learner_close", "reaction")
EXPRESSIONS = ("neutral", "pointing", "surprised", "deadpan", "blush")
ACTIONS = ("reveal", "highlight", "arrow", "strike")
DEPTHS = ("eli5", "plain", "practitioner")  # scripting register; default "plain"; no effect on rendering
PNG_ICONS = ("agent", "attacker", "wristband", "shieldLock", "browserScan", "emailOtp", "bankVault",
             "phishingLogin", "passkeyBio", "lockShattered", "cloudServer", "scannerEye")
VIDEO_EXT = (".webm", ".mov", ".mp4")
IMAGE_EXT = (".png", ".webp", ".jpg", ".jpeg")
FPS = 30
LEAD_IN = 0.3
TAIL = 0.45
MIN_GAP = 0.08


class SkitError(Exception):
    pass


# ------------------------------------------------------------------ validation ---

def tokens(text: str) -> list[str]:
    """Same tokeniser as wordTokens() in src/skit/spec.ts."""
    out = []
    for piece in re.split(r"[\s\-\u2010-\u2015]+", text.lower().replace("\u2019", "'")):
        t = re.sub(r"[^a-z0-9']", "", piece).strip("'")
        if t:
            out.append(t)
    return out


def find_phrase(words: list[str], phrase: str) -> int:
    ph = tokens(phrase)
    if not ph:
        return -1
    for i in range(len(words) - len(ph) + 1):
        if words[i:i + len(ph)] == ph:
            return i
    return -1


def actions_of(turn: dict) -> list[dict]:
    a = turn.get("board_action")
    return [] if not a else (a if isinstance(a, list) else [a])


def validate(skit: dict) -> list[str]:
    errs: list[str] = []
    for k in ("title", "slug", "premise"):
        if not isinstance(skit.get(k), str) or not skit[k].strip():
            errs.append(f'missing "{k}"')
    ts = skit.get("target_seconds")
    if not isinstance(ts, (int, float)) or not 45 <= ts <= 65:
        errs.append('"target_seconds" must be 45-65')
    stage = skit.get("stage") or {}
    r = stage.get("board_rect")
    if r is not None and not (isinstance(r, list) and len(r) == 4 and r[2] > r[0] and r[3] > r[1]):
        errs.append("stage.board_rect must be [x1, y1, x2, y2] with x2 > x1 and y2 > y1")
    if stage.get("backdrop") and not (ROOT / "public" / stage["backdrop"]).is_file():
        errs.append(f'stage.backdrop: public/{stage["backdrop"]} not found')
    if skit.get("depth") is not None and skit["depth"] not in DEPTHS:
        errs.append(f'"depth" must be {" | ".join(DEPTHS)} (or omitted = plain)')
    if skit.get("slug") and slugify(skit["slug"]) != skit["slug"]:
        errs.append(f'"slug" must be lower-case-with-dashes, e.g. "{slugify(skit["slug"])}"')
    for who, c in (skit.get("cast") or {}).items():
        if who not in SPEAKERS:
            errs.append(f'cast "{who}": must be one of {" | ".join(SPEAKERS)}')
        if c.get("shape") not in (None, "person", "bot"):
            errs.append(f'cast "{who}": shape must be person | bot')
        for expr, stem in (c.get("clips") or {}).items():
            if expr not in EXPRESSIONS:
                errs.append(f'cast "{who}".clips: "{expr}" is not an expression')
            if not isinstance(stem, str) or not stem:
                errs.append(f'cast "{who}".clips.{expr}: must be a file name without extension')
    board = skit.get("board") or {}
    ids: set[str] = set()
    node_ids = {n.get("id") for n in board.get("nodes") or []}
    arrow_ids = {a.get("id") for a in board.get("arrows") or []}
    for kind in ("nodes", "arrows", "legend"):
        for el in board.get(kind) or []:
            if not el.get("id"):
                errs.append(f"board {kind}: an item has no id")
                continue
            if el["id"] in ids:
                errs.append(f'board id "{el["id"]}" is used twice')
            ids.add(el["id"])
            if kind == "nodes":
                if not (0 <= el.get("x", -1) <= 1 and 0 <= el.get("y", -1) <= 1):
                    errs.append(f'node "{el["id"]}": x and y are 0-1 fractions of the board')
                if el.get("icon") and el["icon"] not in PNG_ICONS:
                    errs.append(f'node "{el["id"]}": icon must be one of {", ".join(PNG_ICONS)}')
                if len(el.get("label", "")) > 9:
                    errs.append(f'node "{el["id"]}": label over 9 characters will overflow the card')
            if kind == "arrows" and (el.get("from") not in node_ids or el.get("to") not in node_ids):
                errs.append(f'arrow "{el["id"]}": from/to must be node ids')
            if kind == "legend" and len(f'{el.get("left", "")} = {el.get("right", "")}') > 34:
                errs.append(f'legend "{el["id"]}": "left = right" over 34 characters will overflow the board')
    turns = skit.get("turns")
    if not isinstance(turns, list) or not turns:
        errs.append('no "turns"')
        return errs
    for i, t in enumerate(turns, 1):
        p = f"turn {i}"
        if t.get("speaker") not in SPEAKERS:
            errs.append(f"{p}: speaker must be {' | '.join(SPEAKERS)}")
        if not t.get("voice_id"):
            errs.append(f"{p}: missing voice_id")
        line = t.get("line") or ""
        toks = tokens(line)
        if not toks:
            errs.append(f"{p}: empty line")
        pa = t.get("pause_after_ms")
        if not isinstance(pa, (int, float)) or not 0 <= pa <= 3000:
            errs.append(f"{p}: pause_after_ms must be 0-3000")
        if t.get("camera") not in CAMERAS:
            errs.append(f"{p}: camera must be {' | '.join(CAMERAS)}")
        if t.get("expression") not in EXPRESSIONS:
            errs.append(f"{p}: expression must be {' | '.join(EXPRESSIONS)}")
        if t.get("speed") is not None and not 0.5 <= t["speed"] <= 2:
            errs.append(f"{p}: speed must be 0.5-2")
        emph = t.get("caption_emphasis")
        if not isinstance(emph, list):
            errs.append(f"{p}: caption_emphasis must be a list of words")
        else:
            for w in emph:
                if find_phrase(toks, w) < 0:
                    errs.append(f'{p}: caption_emphasis "{w}" is not in the line')
        for a in actions_of(t):
            if a.get("type") not in ACTIONS:
                errs.append(f"{p}: board_action type must be {' | '.join(ACTIONS)}")
            if a.get("target") not in ids:
                errs.append(f'{p}: board_action target "{a.get("target")}" is not a board id')
            if a.get("type") == "arrow" and a.get("target") not in arrow_ids:
                errs.append(f'{p}: "arrow" target "{a.get("target")}" must be an arrow id')
            if a.get("type") == "highlight" and a.get("target") not in node_ids:
                errs.append(f'{p}: "highlight" target "{a.get("target")}" must be a node id')
            at = a.get("at")
            if isinstance(at, str) and find_phrase(toks, at) < 0:
                errs.append(f'{p}: at "{at}" is not in the line')
            if isinstance(at, (int, float)) and not 0 <= at <= 1:
                errs.append(f"{p}: numeric at must be 0-1")
    used = {t.get("speaker") for t in turns}
    for who in used & set(SPEAKERS):
        voices = {t.get("voice_id") for t in turns if t.get("speaker") == who}
        if len(voices) > 1:
            print(f"  note: {who} uses several voices: {', '.join(sorted(map(str, voices)))}")
    return errs


def check_glossary() -> list[str]:
    """src/sync/glossary.json: [{term, short_def, introduced_in}] shared by every skit (written by the skill)."""
    if not GLOSSARY.is_file():
        return []
    try:
        data = json.loads(GLOSSARY.read_text(encoding="utf-8"))
    except ValueError as e:
        return [f"glossary.json is not valid JSON: {e}"]
    if not isinstance(data, list):
        return ["glossary.json must be an array of {term, short_def, introduced_in}"]
    errs, seen = [], set()
    for i, g in enumerate(data, 1):
        if not isinstance(g, dict) or not all(isinstance(g.get(k), str) and g[k].strip() for k in ("term", "short_def", "introduced_in")):
            errs.append(f"glossary.json entry {i}: needs term, short_def and introduced_in")
            continue
        if g["term"].lower() in seen:
            errs.append(f'glossary.json: "{g["term"]}" is listed twice')
        seen.add(g["term"].lower())
    return errs


# ---------------------------------------------------------------- asset bank ---

def run(cmd: list[str]) -> subprocess.CompletedProcess:
    try:
        return subprocess.run(cmd, capture_output=True, check=True)
    except FileNotFoundError as e:
        raise SkitError(f"'{cmd[0]}' not found on PATH") from e
    except subprocess.CalledProcessError as e:
        raise SkitError(f"{cmd[0]} failed:\n{e.stderr.decode(errors='replace')[-800:]}") from e


def clip_frames(path: Path) -> int:
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)])
    try:
        return max(1, int(float(r.stdout.decode().strip()) * FPS))
    except ValueError as e:
        raise SkitError(f"Could not read the duration of {path}") from e


BBOX_RE = re.compile(r"x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)")


def alpha_bbox(path: Path, crop: tuple[int, int] | None = None) -> list[int] | None:
    """Bounding box [x1, y1, x2, y2] of the opaque pixels (ffmpeg bbox on the alpha channel)."""
    vf = "alphaextract," + (f"crop=iw:{crop[1]}:0:{crop[0]}," if crop else "") + "bbox=min_val=40"
    try:
        r = run(["ffmpeg", "-hide_banner", "-i", str(path), "-vf", vf, "-frames:v", "1", "-f", "null", "-"])
    except SkitError:
        return None  # no alpha channel: framed with defaults
    m = BBOX_RE.findall(r.stderr.decode(errors="replace"))
    if not m:
        return None
    x1, x2, y1, y2 = map(int, m[-1])
    off = crop[0] if crop else 0
    return [x1, y1 + off, x2, y2 + off]


def image_size(path: Path) -> list[int] | None:
    r = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(path)])
    try:
        w, h = r.stdout.decode().strip().split(",")[:2]
        return [int(w), int(h)]
    except ValueError:
        return None


def still_ref(rel: str, f: Path) -> dict:
    """Still + where the character and its head are, so CharacterSkit can frame any pose on the face."""
    ref: dict = {"src": rel, "kind": "image"}
    size = image_size(f)
    box = alpha_bbox(f)
    if size and box:
        h = box[3] - box[1]
        head = alpha_bbox(f, (box[1], max(40, int(h * 0.18))))
        ref.update(size=size, bbox=box, head=head or box)
    return ref


def scan_assets() -> dict:
    """Every clip/still in public/skit/<character>/ -> skit-assets.json, keyed by lower-case file stem.
    Files named <expression>[_talk|_idle] are used automatically; other names via cast.<who>.clips. Videos win over stills."""
    chars: dict[str, dict] = {}
    for who in SPEAKERS:
        d = BANK / who
        if not d.is_dir():
            continue
        bank: dict[str, dict] = {}
        for f in sorted(d.iterdir()):
            stem, ext = f.stem.lower(), f.suffix.lower()
            if not f.is_file() or ext not in VIDEO_EXT + IMAGE_EXT:
                continue
            rel = f.relative_to(ROOT / "public").as_posix()
            if ext in VIDEO_EXT:
                if ext == ".mp4":
                    print(f"  note: {rel} is MP4 (no alpha); use WebM VP9 or ProRes 4444 .mov for a transparent background")
                bank[stem] = {"src": rel, "kind": "video", "frames": clip_frames(f)}
            elif ext in IMAGE_EXT and bank.get(stem, {}).get("kind") != "video":
                bank[stem] = still_ref(rel, f)
        if bank:
            chars[who] = bank
    backdrops = {}
    if BANK.is_dir():
        for f in sorted(BANK.iterdir()):
            if f.is_file() and f.suffix.lower() in IMAGE_EXT:
                size = image_size(f)
                if size:
                    backdrops[f.relative_to(ROOT / "public").as_posix()] = size
    return {"_comment": "Generated by scripts/build_skit.py from public/skit/. Do not edit by hand.",
            "characters": chars, "backdrops": backdrops}


def resolve_clip(bank: dict, expr: str, clips: dict, state: str = "idle") -> str | None:
    """Same fallback order as pickClip() in src/skit/Character.tsx."""
    def names(e):
        a = (clips.get(e) or "").lower()
        return ([f"{a}_{state}", a] if a else []) + [f"{e}_{state}", e]
    for k in names(expr) + names("neutral"):
        if k in bank:
            return bank[k]["src"]
    return None


def report_bank(skit: dict, assets: dict) -> None:
    """Prints which file each used expression will show, and flags aliases that point at nothing."""
    cast = skit.get("cast") or {}
    used = {}
    for t in skit["turns"]:
        used.setdefault(t["speaker"], set()).add(t["expression"])
    print("Clip bank:")
    for who in SPEAKERS:
        if who not in used:
            continue
        bank = assets["characters"].get(who, {})
        clips = (cast.get(who) or {}).get("clips") or {}
        for stem in clips.values():
            if stem.lower() not in bank and not any(k.startswith(stem.lower() + "_") for k in bank):
                print(f"  warning: {who}.clips -> '{stem}' but public/skit/{who}/{stem}.* does not exist")
        parts = [f"{e}->{resolve_clip(bank, e, clips) or 'placeholder'}" for e in sorted(used[who])]
        print(f"  {who:<8} " + ", ".join(parts))


# --------------------------------------------------------------------- voice ---

def voice_turns(skit: dict, slug: str, model: Path, voices: Path, lang: str, force: bool):
    """One cached Kokoro take per turn. Returns ([(take_path, duration)], sample_rate)."""
    try:
        import numpy as np
        import soundfile as sf
        from kokoro_onnx import Kokoro
    except ImportError as e:
        raise SkitError("Missing packages. Run: pip install -r scripts/requirements.txt") from e
    for f in (model, voices):
        if not f.is_file():
            raise SkitError(f"Kokoro file not found: {f}")
    take_dir = BANK / "audio" / slug
    take_dir.mkdir(parents=True, exist_ok=True)
    cast = skit.get("cast") or {}
    kokoro = None
    takes = []
    sr_all = None
    keep = set()
    for i, t in enumerate(skit["turns"], 1):
        speed = float(t.get("speed") or (cast.get(t["speaker"]) or {}).get("speed") or 1.0)
        text = speakable(t["line"])
        key = hashlib.sha1(f"{text}|{t['voice_id']}|{speed}|{lang}".encode()).hexdigest()[:10]
        path = take_dir / f"{i:02d}-{t['speaker']}-{key}.wav"
        keep.add(path.name)
        if force or not path.is_file():
            if kokoro is None:
                kokoro = Kokoro(str(model), str(voices))
            try:
                a, sr = kokoro.create(text, voice=t["voice_id"], speed=speed, lang=lang)
            except Exception as e:  # kokoro raises plain errors for unknown voices
                raise SkitError(f"turn {i}: Kokoro failed for voice '{t['voice_id']}': {e}") from e
            if a is None or len(a) == 0:
                raise SkitError(f"turn {i}: Kokoro returned no audio")
            a = trim_silence(np.asarray(a, dtype=np.float32), sr)
            sf.write(str(path), a, sr, subtype="PCM_16")
            print(f"  turn {i:2d} {t['speaker']:<7} {t['voice_id']:<10} {len(a) / sr:5.2f}s  {t['line'][:48]}")
        else:
            print(f"  turn {i:2d} {t['speaker']:<7} cached")
        info = sf.info(str(path))
        if sr_all and info.samplerate != sr_all:
            raise SkitError(f"{path.name}: sample rate {info.samplerate} != {sr_all}")
        sr_all = info.samplerate
        takes.append((path, info.frames / info.samplerate))
    stems = {Path(n).stem for n in keep}
    for old in take_dir.iterdir():  # takes and Whisper caches of lines that no longer exist
        if old.is_file() and old.name.split(".")[0] not in stems:
            old.unlink()
    return takes, sr_all


def mix(skit: dict, takes, sr: int, out: Path) -> list[tuple[float, float]]:
    """Joins the takes with each turn's pause. Returns [(start, end)] seconds per turn."""
    import numpy as np
    import soundfile as sf
    pieces = [np.zeros(int(LEAD_IN * sr), dtype=np.float32)]
    t = LEAD_IN
    spans = []
    for (path, dur), turn in zip(takes, skit["turns"]):
        a, _ = sf.read(str(path), dtype="float32")
        pieces.append(a)
        spans.append((t, t + dur))
        t += dur
        gap = 0 if turn is skit["turns"][-1] else max(MIN_GAP, turn["pause_after_ms"] / 1000)
        pieces.append(np.zeros(int(round(gap * sr)), dtype=np.float32))
        t += gap
    pieces.append(np.zeros(int(TAIL * sr), dtype=np.float32))
    out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out), np.concatenate(pieces), sr, subtype="PCM_16")
    return spans


# ------------------------------------------------------------------- captions ---

def spread(words: list[str], start: float, end: float) -> list[dict]:
    """Fallback: share the take's time between words by length."""
    weights = [max(2, len(re.sub(r"[^\w]", "", w))) + 1 for w in words]
    total = sum(weights)
    out, t = [], start
    for w, wt in zip(words, weights):
        d = (end - start) * wt / total
        out.append({"text": w, "start": round(t, 3), "end": round(t + d * 0.92, 3)})
        t += d
    return out


def whisper_words(path: Path, model) -> list[dict]:
    import numpy as np
    pcm = run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"]).stdout
    audio = np.frombuffer(pcm, dtype=np.float32)
    segs, _ = model.transcribe(audio, word_timestamps=True, beam_size=5, language="en")
    return [{"w": w.word.strip(), "start": float(w.start), "end": float(w.end)} for s in segs for w in (s.words or [])]


def align_line(line: str, heard: list[dict], offset: float, dur: float) -> list[dict]:
    """Maps each display word of the line to Whisper's timing; unheard words are interpolated."""
    display = line.split()
    disp_tok = [(di, tk) for di, w in enumerate(display) for tk in tokens(w)]
    heard_tok = [(hi, tk) for hi, w in enumerate(heard) for tk in tokens(w["w"])]
    sm = difflib.SequenceMatcher(a=[t for _, t in disp_tok], b=[t for _, t in heard_tok], autojunk=False)
    times: dict[int, tuple[float, float]] = {}
    for a, b, size in sm.get_matching_blocks():
        for k in range(size):
            di = disp_tok[a + k][0]
            h = heard[heard_tok[b + k][0]]
            s, e = times.get(di, (h["start"], h["end"]))
            times[di] = (min(s, h["start"]), max(e, h["end"]))
    matched = len(times)
    if matched < max(1, len(display) // 2):
        return spread(display, offset, offset + dur)
    heard_idx = sorted(times)
    out = []
    prev_end = 0.0
    for di, w in enumerate(display):
        if di in times:
            s, e = times[di]
        else:  # unheard word: share the gap up to the next heard word
            nxt_i = next((j for j in heard_idx if j > di), None)
            nxt = times[nxt_i][0] if nxt_i is not None else dur
            count = (nxt_i if nxt_i is not None else len(display)) - di
            step = max(0.05, (nxt - prev_end) / max(1, count))
            s, e = prev_end, prev_end + step
        s = min(max(prev_end, s), dur)
        e = min(max(s + 0.05, e), dur)
        prev_end = e
        out.append({"text": w, "start": round(offset + s, 3), "end": round(offset + e, 3)})
    return out


def caption_timing(skit, takes, spans, use_whisper: bool, model_name: str) -> list[list[dict]]:
    model = None
    if use_whisper:
        try:
            from faster_whisper import WhisperModel
            print(f"Caption sync: faster-whisper '{model_name}' on {len(takes)} takes...", flush=True)
            model = WhisperModel(model_name, device="cpu", compute_type="int8")
        except ImportError:
            print("  note: faster-whisper not installed; spreading captions by word length")
    result = []
    for (path, dur), (start, _), turn in zip(takes, spans, skit["turns"]):
        if model is None:
            result.append(spread(turn["line"].split(), start, start + dur))
            continue
        cache = path.with_suffix(f".{model_name}.words.json")
        if cache.is_file():
            heard = json.loads(cache.read_text(encoding="utf-8"))
        else:
            heard = whisper_words(path, model)
            cache.write_text(json.dumps(heard), encoding="utf-8")
        result.append(align_line(turn["line"], heard, start, dur))
    return result


# ------------------------------------------------------------------- timing ---

def estimate(skit: dict) -> tuple[list[tuple[float, float]], list[list[dict]], float]:
    """Same estimate as estimateTiming() in spec.ts: ~2.7 words/s."""
    t = LEAD_IN
    spans, words = [], []
    for turn in skit["turns"]:
        display = turn["line"].split()
        s0, ws = t, []
        for w in display:
            d = max(0.18, 0.06 * len(w) + 0.12)
            ws.append({"text": w, "start": round(t, 3), "end": round(t + d, 3)})
            t += d + 0.04
        spans.append((s0, t))
        words.append(ws)
        t += 0.3 + turn["pause_after_ms"] / 1000
    return spans, words, t + 0.25


def write_timing(skit, spans, words, duration, audio_file: str | None, estimated: bool) -> int:
    total = int(round(duration * FPS + 0.4999))
    froms = [0] + [max(0, round(s * FPS) - 4) for s, _ in spans[1:]]
    turns = []
    for i, ((s, e), ws, turn) in enumerate(zip(spans, words, skit["turns"])):
        turns.append({"speaker": turn["speaker"], "start": round(s, 3), "end": round(e, 3), "from": froms[i],
                      "to": froms[i + 1] if i + 1 < len(froms) else total, "words": ws})
    data = {"_comment": "Generated by scripts/build_skit.py. Do not edit by hand; edit src/sync/skit.json and re-run.",
            "slug": skit["slug"], "estimated": estimated, "audio_file": audio_file, "fps": FPS,
            "total_frames": total, "turns": turns}
    write_json(TIMING, data)
    return total


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", delete=False, dir=path.parent, suffix=".tmp", encoding="utf-8") as tmp:
        json.dump(data, tmp, indent=2, ensure_ascii=False)
        tmp.write("\n")
    os.replace(tmp.name, path)


# --------------------------------------------------------------------- main ---

def step(name: str, cmd: list[str]) -> None:
    print(f"\n=== {name} ===\n$ {' '.join(cmd)}", flush=True)
    t = time.time()
    r = subprocess.run(cmd, cwd=ROOT)
    if r.returncode != 0:
        raise SkitError(f"'{name}' failed (exit {r.returncode})")
    print(f"--- {name}: done in {time.time() - t:.0f}s", flush=True)


def npx() -> str:
    exe = shutil.which("npx") or shutil.which("npx.cmd")
    if not exe:
        raise SkitError("npx not found. Install Node.js and run `npm install` first.")
    return exe


def main() -> int:
    ap = argparse.ArgumentParser(description="Build a CharacterSkit episode from src/sync/skit.json")
    ap.add_argument("--skit", type=Path, default=SKIT)
    ap.add_argument("--validate-only", action="store_true", help="Check the schema and exit")
    ap.add_argument("--estimate", action="store_true", help="No voice: write estimated timing for a Studio preview")
    ap.add_argument("--skip-render", action="store_true", help="Stop after voice, sync and type-check")
    ap.add_argument("--no-whisper", action="store_true", help="Spread captions by word length (no faster-whisper)")
    ap.add_argument("--force-voice", action="store_true", help="Re-voice every line, ignoring the take cache")
    ap.add_argument("--whisper-model", default="small.en")
    ap.add_argument("--lang", default="en-us")
    ap.add_argument("--model", type=Path, default=ROOT / "voice" / "kokoro-v1.0.onnx")
    ap.add_argument("--voices", type=Path, default=ROOT / "voice" / "voices-v1.0.bin")
    args, render_extra = ap.parse_known_args()
    render_extra = [a for a in render_extra if a != "--"]

    try:
        skit_path = args.skit if args.skit.is_absolute() else ROOT / args.skit
        if not skit_path.is_file():
            raise SkitError(f"skit not found: {skit_path}")
        skit = json.loads(skit_path.read_text(encoding="utf-8"))
        errs = validate(skit) + check_glossary()
        if errs:
            raise SkitError(f"{skit_path.name} has {len(errs)} problem(s):\n  - " + "\n  - ".join(errs))
        slug = skit["slug"]
        words_n = sum(len(tokens(t["line"])) for t in skit["turns"])
        print(f"Skit: {skit['title']}  [depth: {skit.get('depth', 'plain')}]\nSlug: {slug}  ({len(skit['turns'])} turns, {words_n} words, target {skit['target_seconds']} s)")
        if args.validate_only:
            print("Schema OK.")
            return 0

        assets = scan_assets()
        write_json(ASSETS, assets)
        report_bank(skit, assets)

        if args.estimate:
            spans, words, dur = estimate(skit)
            total = write_timing(skit, spans, words, dur, None, True)
            print(f"Estimated {dur:.1f} s ({total} frames). Wrote {TIMING.relative_to(ROOT)}. Preview: npx remotion studio")
            return 0

        print("\n=== 1/4 voice (Kokoro, one take per turn) ===", flush=True)
        takes, sr = voice_turns(skit, slug, args.model, args.voices, args.lang, args.force_voice)
        wav = BANK / "audio" / f"skit-{slug}.wav"
        spans = mix(skit, takes, sr, wav)
        duration = spans[-1][1] + TAIL
        print(f"Wrote {wav.relative_to(ROOT)} ({duration:.2f} s)")
        lo, hi = 45, 65
        if not lo <= duration <= hi:
            print(f"  warning: {duration:.1f} s is outside {lo}-{hi} s; trim or extend lines")
        elif abs(duration - skit["target_seconds"]) > 6:
            print(f"  note: {duration:.1f} s vs target {skit['target_seconds']} s")

        print("\n=== 2/4 caption sync ===", flush=True)
        words = caption_timing(skit, takes, spans, not args.no_whisper, args.whisper_model)
        total = write_timing(skit, spans, words, duration, wav.relative_to(ROOT / "public").as_posix(), False)
        print(f"Wrote {TIMING.relative_to(ROOT)} ({total} frames)")

        step("3/4 type-check", [npx(), "tsc", "--noEmit"])
        if args.skip_render:
            print("\nSkipped render. Preview with: npx remotion studio  (composition CharacterSkit)")
            return 0
        mp4 = ROOT / "out" / f"skit-{slug}.mp4"
        mp4.parent.mkdir(exist_ok=True)
        step("4/4 render", [npx(), "remotion", "render", "CharacterSkit", str(mp4.relative_to(ROOT)), *render_extra])
        if not mp4.is_file() or mp4.stat().st_size == 0:
            raise SkitError(f"render finished but {mp4.relative_to(ROOT)} is missing or empty")
        archive = ROOT / "archive"
        archive.mkdir(exist_ok=True)
        shutil.copyfile(skit_path, archive / f"skit-{slug}-skit.json")
        shutil.copyfile(TIMING, archive / f"skit-{slug}-timing.json")
        print(f"\nDone: {mp4.relative_to(ROOT)}  ({duration:.1f} s, {mp4.stat().st_size / 1e6:.1f} MB)")
        print(f"Archived: archive/skit-{slug}-skit.json, archive/skit-{slug}-timing.json")
        return 0
    except SkitError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
