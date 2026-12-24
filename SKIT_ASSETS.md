# CharacterSkit clip bank: render once, reuse every episode

`CharacterSkit` never draws 3D characters in code. It composites a fixed bank of pre-rendered clips from
`public/skit/<character>/`. Render the bank **once** (Blender, or an image/video generator with the background
stripped), drop the files in, run `python scripts/build_skit.py` and every episode uses them. Any shot that is
missing falls back to a flat placeholder face, so an episode always renders.

## Characters

| Folder | Role in the skit | Default voice (Kokoro) | Accent colour |
|---|---|---|---|
| `public/skit/host/` | Explains, points at the board | `af_heart` | cyan `#00F5D4` |
| `public/skit/learner/` | Asks the dumb question, gets the joke | `am_puck` | amber `#FFB703` |
| `public/skit/mascot/` | Deadpan security bot, one-liners | `bm_george` | red `#FF3366` |

Keep one consistent look per character across all clips (same model, rig, lighting, outfit).

## What ships in this repository

No character art. Every speaker is drawn as a flat placeholder face until you add clips. `skit.json` still maps
some of the learner's expressions to `confused` and `thumbs-up`, so either name your files that way or change
`cast.learner.clips`.

### Room backdrop

`public/skit/bg-room.jpeg` (full 9:16, a plain placeholder drawn by `scripts/make_placeholders.py`) is set in `skit.json`:

```json
"stage": {"backdrop": "skit/bg-room.jpeg", "board_rect": [370, 1065, 1130, 1640]}
```

`board_rect` is the whiteboard's writing surface in the image's own pixels. Wide board shots zoom the room so
that surface spans the safe width (x 70–920, from y 250) and draw the diagram on it; close-ups show the room
blurred and darkened behind the character. A new backdrop needs its own `board_rect`.

Any file name works. A file named after an expression (`deadpan.png`, `pointing_talk.webm`) is picked up
automatically; anything else (`confused.png`, `thumbs-up.png`) is mapped per character in `skit.json`:

```json
"cast": {"learner": {"name": "Milo", "voice_id": "am_puck", "clips": {"surprised": "confused", "blush": "thumbs-up"}}}
```

`python scripts/build_skit.py --validate-only` doesn't touch files; any other run prints which file each
expression resolves to and warns about a mapping that points at a missing file.

### Still PNG spec

- 2048×2048, transparent background, **full body**, character roughly centred horizontally, head top
  around y 170, feet around y 1930 (same scale in every pose so cuts don't jump).
- Close shots crop it knees-up; wide-shot cards crop it to head and shoulders. Poses far off-centre
  (e.g. pointing) are fine but sit off-centre on screen.
- Stills can't lip-sync: the composition adds a small squash-and-stretch on each spoken word.

## Shot list for animated clips (optional upgrade): 30 files (10 per character)

For each character, render these 10 files. Names must match exactly (lower case):

| File | Used when | Length | Notes |
|---|---|---|---|
| `neutral_idle.webm` | listening, default | 4 s loop | breathing, 1 blink |
| `neutral_talk.webm` | speaking, neutral | 2 s loop | generic mouth cycle (open/close, no phonemes) |
| `pointing_idle.webm` | listening after pointing | 4 s loop | arm half-raised toward frame left |
| `pointing_talk.webm` | explaining at the board | 2 s loop | points up-left (board is top-left on close shots), mouth cycle |
| `surprised_idle.webm` | reaction, silent | 2 s loop | eyes wide, brows up, slight lean back |
| `surprised_talk.webm` | "Wait, what?" lines | 2 s loop | same pose + mouth cycle |
| `deadpan_idle.webm` | reaction shots (the comedy beat) | 3 s loop | half-lidded stare into lens, no motion except 1 slow blink |
| `deadpan_talk.webm` | flat one-liners | 2 s loop | minimal mouth, no head motion |
| `blush_idle.webm` | embarrassed, silent | 3 s loop | cheeks tinted, eyes down, small smile |
| `blush_talk.webm` | embarrassed lines | 2 s loop | same + mouth cycle |

Fallback order per frame: `<expr>_talk|<expr>_idle` → `<expr>` → `neutral_talk|neutral_idle` → `neutral` → placeholder.
So the **minimum useful bank is 2 files per character** (`neutral_idle`, `neutral_talk`); add the rest over time.
A still `<expression>.png` (e.g. `deadpan.png`) also works as a cheap stand-in for both talk and idle.

## Render spec (animated clips)

- **Canvas:** 1080×1920 (9:16), 30 fps, **transparent background**.
- **Framing:** chest-up close shot. Head centre at about **40 % from the top** (y ≈ 770 px), head about 620 px
  wide. Keep the face out of the bottom 500 px: captions sit at y 1330–1530. Keep the top-left 330×330 px
  clear-ish: the mini whiteboard inset lives there on host/learner close shots.
- The same file is cropped to a small card (top-centre of the frame) in wide board shots, so the face must
  read well at 250×200 px.
- **Camera:** locked off, no camera moves (Remotion adds push-ins and cut punches).
- **Lighting:** soft key from frame left, cool rim light; dark-mode friendly (background is `#0A0E17`).
- **Loops:** first and last frame identical. Talk loops: 2 s, mouth opens on a ~6–8 frame cycle.
- **Audio:** none (muted; voice comes from Kokoro).

## Formats

| Format | Alpha | Use |
|---|---|---|
| WebM VP9 (`.webm`) | yes | **Preferred.** Small, plays in Studio and renders |
| ProRes 4444 (`.mov`) | yes | Fine for render, big files |
| PNG still (`.png`/`.webp`) | yes | Quick stand-in for an expression |
| MP4 H.264 | **no** | Works, but shows a solid background (build_skit.py warns) |

Blender → WebM with alpha (Blender can't write VP9 alpha directly; export a PNG sequence with
*Film → Transparent* on, then):

```bash
ffmpeg -framerate 30 -i host_neutral_talk_%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 30 -auto-alt-ref 0 public/skit/host/neutral_talk.webm
```

Generated or filmed footage on a green screen → strip the background:

```bash
ffmpeg -i in.mp4 -vf "chromakey=0x00ff00:0.12:0.08,scale=1080:1920,fps=30" -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 30 -auto-alt-ref 0 public/skit/learner/surprised_talk.webm
```

For stills, the existing `strip_bg.py` (rembg-style) approach works for PNGs.

## After adding clips

```bash
python scripts/build_skit.py --estimate     # rescans the bank -> src/sync/skit-assets.json, Studio preview
python scripts/build_skit.py                # full build (voice, captions, render)
```

In Studio, set the `showMissing` prop on `CharacterSkit` to label every placeholder with the file it wants.
