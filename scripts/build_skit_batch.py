#!/usr/bin/env python3
"""
Batch builder for CharacterSkit episodes: skits/*.json -> out/skit-<slug>.mp4, one after another.

For each skit file (in file-name order):
  1. glossary rules against src/sync/glossary.json (as it stands after the previous episodes):
       - skit.json "glossary": {"new": [{term, short_def}], "reused": [term, ...]}
       - at most 2 new terms, none already in the glossary, each actually said in a line
       - every reused term must be in the glossary and said in a line; a warning if the line that first
         says it has no micro-refresh (no word from its short_def nearby)
       - any glossary term said in the episode but not declared as reused is an error
  2. copy it to src/sync/skit.json and run scripts/build_skit.py (schema check, cached per-line
     Kokoro voice, Whisper word captions, tsc, render)
  3. append its new terms to src/sync/glossary.json (deduplicated, introduced_in = slug)

At the end it prints (and writes out/skit-batch-summary.md) a table of slugs, durations, new glossary
terms and expression fallbacks (expressions with no matching sprite), then restores the skit that was
active in src/sync before the batch unless --keep-last is given.

Usage
  python scripts/build_skit_batch.py                         # every skits/*.json
  python scripts/build_skit_batch.py --only dns caching      # some slugs
  python scripts/build_skit_batch.py --check-only            # glossary + schema rules only, nothing written
  python scripts/build_skit_batch.py --skip-render           # voice + captions + tsc, no MP4
  python scripts/build_skit_batch.py -- --concurrency=4      # anything after -- goes to `remotion render`
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT / "voice"))
import build_skit as bs  # noqa: E402

SKITS_DIR = ROOT / "skits"
SYNC = ROOT / "src" / "sync"
STOP = {"with", "that", "your", "from", "then", "them", "they", "what", "into", "just", "only", "over", "than", "this"}


class BatchError(Exception):
    pass


def load_glossary() -> list[dict]:
    if not bs.GLOSSARY.is_file():
        return []
    data = json.loads(bs.GLOSSARY.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise BatchError("src/sync/glossary.json must be a JSON array")
    return data


def line_tokens(skit: dict) -> list[list[str]]:
    return [bs.tokens(t.get("line", "")) for t in skit.get("turns") or []]


def first_mention(lines: list[list[str]], term: str) -> int:
    for i, toks in enumerate(lines):
        if bs.find_phrase(toks, term) >= 0:
            return i
    return -1


def check_glossary_rules(skit: dict, glossary: list[dict]) -> tuple[list[str], list[str]]:
    """Returns (errors, warnings) for the jargon budget of one episode."""
    errs: list[str] = []
    warns: list[str] = []
    g = skit.get("glossary")
    if not isinstance(g, dict):
        return ['missing "glossary": {"new": [{term, short_def}], "reused": [...]}'], warns
    new = g.get("new") or []
    reused = g.get("reused") or []
    known = {e["term"].lower(): e for e in glossary}
    lines = line_tokens(skit)
    if len(new) > 2:
        errs.append(f"{len(new)} new technical terms (max 2): {', '.join(n.get('term', '?') for n in new)}")
    for n in new:
        term, short = n.get("term"), n.get("short_def")
        if not (isinstance(term, str) and term.strip() and isinstance(short, str) and short.strip()):
            errs.append(f"glossary.new entry needs term and short_def: {n}")
            continue
        if term.lower() in known:
            errs.append(f'"{term}" is already in the glossary (introduced in {known[term.lower()]["introduced_in"]}); list it under reused')
        if first_mention(lines, term) < 0:
            errs.append(f'new term "{term}" is never said in a line')
    for term in reused:
        entry = known.get(str(term).lower())
        if not entry:
            errs.append(f'reused term "{term}" is not in the glossary')
            continue
        i = first_mention(lines, term)
        if i < 0:
            errs.append(f'reused term "{term}" is never said in a line')
            continue
        # micro-refresh: the first line that says it should also carry a word of its short definition
        window = set(lines[i]) - set(bs.tokens(term))
        hint = {w for w in bs.tokens(entry["short_def"]) if len(w) >= 4 and w not in STOP}
        if hint and not (window & hint):
            warns.append(f'reused term "{term}" (turn {i + 1}) has no micro-refresh; glossary says "{entry["short_def"]}"')
    declared = {str(t).lower() for t in reused} | {str(n.get("term", "")).lower() for n in new}
    for term, entry in known.items():
        if term not in declared and first_mention(lines, entry["term"]) >= 0:
            errs.append(f'glossary term "{entry["term"]}" is said but not declared under glossary.reused')
    return errs, warns


def append_terms(skit: dict, glossary: list[dict]) -> list[str]:
    added = []
    known = {e["term"].lower() for e in glossary}
    for n in (skit.get("glossary") or {}).get("new") or []:
        if n["term"].lower() in known:
            continue
        glossary.append({"term": n["term"], "short_def": n["short_def"], "introduced_in": skit["slug"]})
        known.add(n["term"].lower())
        added.append(n["term"])
    bs.write_json(bs.GLOSSARY, glossary) if added else None
    return added


def fallbacks(skit: dict, assets: dict) -> list[str]:
    """Expressions that don't have their own sprite: which file they fall back to (or the placeholder)."""
    out = []
    cast = skit.get("cast") or {}
    used: dict[str, set] = {}
    for t in skit["turns"]:
        used.setdefault(t["speaker"], set()).add(t["expression"])
    for who in bs.SPEAKERS:
        if who not in used:
            continue
        bank = (assets.get("characters") or {}).get(who, {})
        clips = (cast.get(who) or {}).get("clips") or {}
        for expr in sorted(used[who]):
            src = bs.resolve_clip(bank, expr, clips)
            if src is None:
                out.append(f"{who}.{expr} -> placeholder")
                continue
            stem = Path(src).stem.lower()
            wanted = (clips.get(expr) or expr).lower()
            if stem.split("_")[0] != wanted:
                out.append(f"{who}.{expr} -> {Path(src).name}")
    return out


def run_build(extra: list[str], render_extra: list[str]) -> None:
    cmd = [sys.executable, str(ROOT / "scripts" / "build_skit.py"), *extra]
    if render_extra:
        cmd += ["--", *render_extra]
    r = subprocess.run(cmd, cwd=ROOT)
    if r.returncode != 0:
        raise BatchError(f"build_skit.py failed (exit {r.returncode})")


def main() -> int:
    ap = argparse.ArgumentParser(description="Build every skits/*.json episode in order")
    ap.add_argument("--only", nargs="*", default=None, help="slugs to build (default: all)")
    ap.add_argument("--check-only", action="store_true", help="schema + glossary rules only; writes nothing")
    ap.add_argument("--skip-render", action="store_true")
    ap.add_argument("--no-whisper", action="store_true")
    ap.add_argument("--keep-last", action="store_true", help="leave the last episode active in src/sync")
    args, render_extra = ap.parse_known_args()
    render_extra = [a for a in render_extra if a != "--"]

    files = sorted(SKITS_DIR.glob("*.json"))
    if not files:
        print(f"error: no skit files in {SKITS_DIR.relative_to(ROOT)}/", file=sys.stderr)
        return 1
    skits = [(f, json.loads(f.read_text(encoding="utf-8"))) for f in files]
    if args.only:
        skits = [(f, s) for f, s in skits if s.get("slug") in args.only]
        missing = set(args.only) - {s["slug"] for _, s in skits}
        if missing:
            print(f"error: no skit with slug {', '.join(sorted(missing))}", file=sys.stderr)
            return 1

    glossary = load_glossary()
    sim = [dict(e) for e in glossary]  # glossary as it will grow episode by episode
    problems = 0
    for f, s in skits:
        errs = bs.validate(s)
        g_errs, warns = check_glossary_rules(s, sim)
        for w in warns:
            print(f"  warning [{s.get('slug')}]: {w}")
        if errs or g_errs:
            problems += 1
            print(f"{f.name}: {len(errs) + len(g_errs)} problem(s):\n  - " + "\n  - ".join(errs + g_errs))
        for n in (s.get("glossary") or {}).get("new") or []:
            if n.get("term", "").lower() not in {e["term"].lower() for e in sim}:
                sim.append({"term": n.get("term", ""), "short_def": n.get("short_def", ""), "introduced_in": s.get("slug", "")})
    if problems:
        print(f"\n{problems} skit(s) failed the checks; nothing built.", file=sys.stderr)
        return 1
    print(f"Checks OK: {len(skits)} skit(s), glossary {len(glossary)} -> {len(sim)} terms.")
    if args.check_only:
        return 0

    backup = {p: p.read_bytes() for p in (bs.SKIT, bs.TIMING) if p.is_file()}
    rows = []
    failed = None
    try:
        for f, s in skits:
            slug = s["slug"]
            print(f"\n################ {slug} ({f.name}) ################", flush=True)
            shutil.copyfile(f, bs.SKIT)
            extra = (["--skip-render"] if args.skip_render else []) + (["--no-whisper"] if args.no_whisper else [])
            run_build(extra, render_extra)
            added = append_terms(s, glossary)
            timing = json.loads(bs.TIMING.read_text(encoding="utf-8"))
            assets = json.loads(bs.ASSETS.read_text(encoding="utf-8"))
            mp4 = ROOT / "out" / f"skit-{slug}.mp4"
            rows.append({
                "slug": slug,
                "title": s["title"],
                "seconds": timing["total_frames"] / timing["fps"],
                "new_terms": added or [n["term"] for n in s["glossary"]["new"]],
                "fallbacks": fallbacks(s, assets),
                "mp4": mp4.relative_to(ROOT).as_posix() if mp4.is_file() and not args.skip_render else "-",
            })
    except (BatchError, bs.SkitError) as e:
        failed = str(e)
    finally:
        if not args.keep_last:
            for p, data in backup.items():
                p.write_bytes(data)

    lines = ["| Slug | Title | Duration | New glossary terms | Sprite fallbacks | Output |", "|---|---|---|---|---|---|"]
    for r in rows:
        lines.append(f"| {r['slug']} | {r['title']} | {r['seconds']:.1f} s | {', '.join(r['new_terms'])} | "
                     f"{'; '.join(r['fallbacks']) or 'none'} | {r['mp4']} |")
    table = "\n".join(lines)
    print("\n" + table)
    (ROOT / "out").mkdir(exist_ok=True)
    (ROOT / "out" / "skit-batch-summary.md").write_text(table + "\n", encoding="utf-8")
    if failed:
        print(f"\nerror: stopped at episode {len(rows) + 1}: {failed}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
