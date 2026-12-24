# How it works

Each video comes from two JSON files. You write the script, which says what is spoken and drawn. The build writes the timing file, which says when.

```text
script.json -> voice/make_voice.py -> public/<slug>.wav
            -> scripts/sync_timeline.py -> timing.json
            -> remotion render -> out/<slug>.mp4
```

## Why the timing is generated

Each beat has cues, which are short phrases copied from its narration. `sync_timeline.py` transcribes the finished voiceover, matches the words back to the script and stores the time of each cue. `makeVideo()` in `src/timeline.ts` joins the two files. A scene then asks for `at('trigger')` and gets a frame number.

So you can change the narration, rebuild, and the animation still lands on the right word. If the beats in the two files don't match, `makeVideo()` throws an error. That is easier to fix than a video that slowly drifts.

Skits work the same way, with one recording per line of dialogue. The recordings are cached, so editing a line only re-voices that line.

## Building an explainer

**Step 1: Write the script.** Fill in **`src/sync/script.json`** by hand or with a tool of your own:

```json
{
  "title": "How a Webpage Hijacks Your AI Agent",
  "slug": "how-a-webpage-hijacks-your-ai-agent",
  "beats": [
    {"label": "Talks vs. Acts", "narration": "A chatbot only talks. ...", "visual": "Split screen: ...", "cues": {"talks": "A chatbot", "agent": "An AI agent"}}
  ]
}
```

`label` is the on-screen headline, `narration` is spoken (`[pause]` allowed), `visual` is the diagram concept, and `cues` are short phrases from the narration that trigger animations and SFX.

Each beat also has a `scene`: the diagram the `CyberExplainer` composition draws. Types and rules are in `src/explainer/spec.ts`:

```json
"scene": {
  "tone": "attack",
  "nodes":  [{"id": "atk", "x": 495, "y": 480, "img": "attacker", "role": "attack", "label": "ATTACKER", "at": -1},
             {"id": "ai",  "x": 495, "y": 1000, "img": "agent", "label": "AI", "turn": {"at": "trigger", "role": "attack"}}],
  "arrows": [{"from": "atk", "to": "ai", "style": "pulse", "at": "trigger", "packet": {"label": "DATA"}}],
  "chips":  [{"text": "TRIGGER WORD", "x": 495, "y": 1300, "role": "data", "at": "trigger"}],
  "boxes":  [], "terminal": {"title": "chat", "lines": [{"text": "step 1", "at": "trigger"}]}
}
```

`at` is a cue name, a 0–1 fraction of the beat, or a negative number (visible from the first frame). `img` is one of the 12 PNGs in `src/assets.ts`. Keep x within 110–880 and y within 330–1500. SFX are added automatically from the scene (very quiet). The first node (or first chip, if a beat has no nodes) is the beat's anchor: it is always on screen from the beat's first frame, so no beat opens on an empty canvas.

**Step 2: Build.**

```bash
.venv\Scripts\python scripts\build_video.py
# or: npm run build:video        (uses the "python" on PATH; activate the venv first)
```

This runs:
1. `voice/make_voice.py` speaks every beat's narration with Kokoro and writes **`public/<slug>.wav`** (each beat is its own take, joined with a 0.3 s gap; +0.45 s before the closing beat and +0.35 s before any beat with `"punchline": true`, or set `"pause_before": 0.25` on a beat; 0.3 s lead-in silence so beat 1 is drawn before the first word)
2. `scripts/sync_timeline.py` transcribes it with faster-whisper and writes **`src/sync/timing.json`** (beat frames, cue times, composition length, active audio file)
3. `npx tsc --noEmit`
4. `npx remotion render <composition>` writes **`out/<slug>.mp4`** (`"composition"` in script.json, default `CyberExplainer`)
5. checks the MP4 is non-empty and backs up script + timing to **`archive/<slug>-script.json`** / **`archive/<slug>-timing.json`**

`<slug>` is `"slug"` in script.json (or the title, lower-cased and hyphenated).

Common options:

| Option | Default | |
|---|---|---|
| `--title "..."` / `--slug` | from script.json | Names the WAV and MP4 |
| `--voice` / `--speed` | `am_adam` / `1.05` | Kokoro voice |
| `--warmth` | off | Vocal-warmth pass with ffmpeg: 80 Hz high-pass, +1.5 dB low shelf, gentle 2.5:1 compression |
| `--one-take` | off | Old behaviour: all narration in one continuous take, no beat pauses |
| `--lead` | `4` | Frames each beat appears before its first word |
| `--skip-voice` | | Reuse the existing `public/<slug>.wav` (`npm run build:video:keep-voice`) |
| `--skip-render` | | Voice + sync + type-check only, then preview with `npx remotion studio` |

Any other flags are passed to `remotion render`, e.g. `--concurrency=4`.

## Editing the video

- Title, slug, beat labels, narration, visuals and cue phrases: `src/sync/script.json`. Re-run the build after any change.
- Visuals: the `scene` of each beat in script.json (`src/explainer/GenericScene.tsx` draws it). AgentHijack's bespoke beats are in `src/scenes/BeatNN.tsx`. Shared components are in `src/components/`.
- Studio props: `showSafeZones` (tints the Shorts UI margins), `enableSfx`, and `bgmVolume` (default 0.08).
- Produced look (CyberExplainer only): slow camera push-in on each beat's diagram (from 1.00 to 1.04, title stays still), springy overshoot when nodes enter, the vignette, and animated film grain at 0.03 opacity.
- Background music: drop a royalty-free track at **`public/bgm.mp3`** and CyberExplainer loops it under the voice at `bgmVolume`, fading in over 0.5 s and out over the last 2 s. No file, no music. To avoid a click at the loop point, cut the track on a bar line.
- Blueprint: `blueprint/BLUEPRINT.md` and `blueprint/scene-blueprint.json`.

Run single steps on their own with `python voice/make_voice.py --help` or `python scripts/sync_timeline.py --help`.

## Skits

`CharacterSkit` is a separate composition for skits of 45 to 65 seconds. A host, a learner and a deadpan mascot talk
through an analogy while a diagram builds up on a whiteboard. It does not touch `CyberExplainer` or `AgentHijack`.

| File | What |
|---|---|
| `src/sync/skit.json` | The episode |
| `src/sync/skit-timing.json` | Per-turn and per-word times (generated) |
| `src/sync/skit-assets.json` | Which character clips exist in `public/skit/` (generated) |
| `src/skit/` | `spec.ts` (types, validation, timeline), `CharacterSkit.tsx`, `Board.tsx`, `Character.tsx` |
| `src/sync/glossary.json` | Channel glossary shared by all skits: `[{"term", "short_def", "introduced_in"}]`. `build_skit_batch.py` checks new terms against it and appends them |
| `SKIT_ASSETS.md` | The 30 reusable character clips to render once |

`skit.json` shape:

```json
{
  "title": "Zero Trust, Explained Like You're Five", "slug": "zero-trust-eli5",
  "premise": "...", "target_seconds": 50, "depth": "plain",
  "cast": {"host": {"name": "Ada", "voice_id": "af_heart", "speed": 1.05}, "learner": {...}, "mascot": {...}},
  "board": {"title": "ZERO TRUST", "nodes": [{"id": "guest", "label": "GUEST", "icon": "agent", "x": 0.15, "y": 0.6, "role": "safe"}],
            "arrows": [{"id": "g_b", "from": "guest", "to": "bouncer", "label": "wristband?"}],
            "legend": [{"id": "lg1", "left": "guest", "right": "you / your laptop"}]},
  "turns": [{"speaker": "host", "voice_id": "af_heart", "line": "Zero trust is a nightclub.", "pause_after_ms": 300,
             "camera": "wide_board", "expression": "pointing",
             "board_action": [{"type": "reveal", "target": "guest", "at": "nightclub"}], "caption_emphasis": ["nightclub"]}]
}
```

- `depth` (optional, default `plain`): `eli5` (everyday analogies, zero jargon) | `plain` (real-world scenarios,
  minimal jargon, no forced "like I'm five" metaphors) | `practitioner` (concrete mechanics and trade-offs). It
  is a note for the writer; rendering is the same.
- `stage` (optional): `{"backdrop": "skit/bg-room.jpeg", "board_rect": [x1, y1, x2, y2]}`, a room image and its whiteboard surface in image pixels (see `SKIT_ASSETS.md`).
- `cast.<who>.clips` (optional): map an expression to a differently named file, e.g. `{"surprised": "confused"}`.
- `speaker`: host | learner | mascot. `camera`: wide_board | host_close | learner_close | reaction.
  `expression`: neutral | pointing | surprised | deadpan | blush.
- `board_action`: one action, a list, or null. `reveal` / `arrow` / `strike` / `highlight` a board id; `at` is a
  word from the line (synced to the spoken word) or a 0–1 fraction of the line. The board is cumulative.
- `pause_after_ms` (0–3000) is the comedic beat after a line. Node x/y are 0–1 fractions of the board.

Build:

```bash
python scripts/build_skit.py --validate-only   # schema check
python scripts/build_skit.py --estimate        # no voice: preview the edit in Studio
python scripts/build_skit.py                   # voice every line, sync captions, render out/skit-<slug>.mp4
```

Lines are voiced one take per turn (cached in `public/skit/audio/<slug>/`, so editing one line re-voices only
that line) and joined with each turn's pause. faster-whisper times every word for the captions.
