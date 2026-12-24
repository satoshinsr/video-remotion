# video-remotion

Write a JSON script and get a short, narrated vertical video about security or AI. Kokoro reads the narration, faster-whisper finds when each word is spoken, and Remotion moves the diagram when the matching phrase comes up.

## What it makes

There are three compositions, all 1080x1920 at 30 fps:

| Composition | Input | Style |
| --- | --- | --- |
| `CyberExplainer` | `src/sync/script.json` | Diagrams described in the script itself |
| `AgentHijack` | `src/videos/agent-hijack/` | An 18-beat video with a hand-written scene per beat |
| `CharacterSkit` | `src/sync/skit.json` | A short dialogue around a whiteboard |

`scripts/build_video.py` runs the whole chain for an explainer: voice, sync, type check, render, archive. `scripts/build_skit.py` does the same for a skit. Ten skit scripts are included in `skits/`, on topics such as DNS, passkeys, rate limiting and prompt injection.

## Quickstart

You need Node.js and Python 3.10 or newer. This gets you a silent preview without any voice models:

```powershell
npm ci
python scripts/make_placeholders.py
npx remotion studio
```

`make_placeholders.py` writes silent WAV files the length of the original narration. Remotion will not render a composition whose audio file is missing.

To render two seconds as a test:

```powershell
npx remotion render CyberExplainer out/test.mp4 --frames=0-59
```

The first render downloads a headless Chrome.

### With a voice

Put `ffmpeg` on `PATH`, install the Python packages, and place the two Kokoro model files at `voice/kokoro-v1.0.onnx` and `voice/voices-v1.0.bin`.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r scripts/requirements.txt
python scripts/build_video.py
```

The video lands in `out/<slug>.mp4`. For a skit, check the script first and then build it:

```powershell
python scripts/build_skit.py --validate-only
python scripts/build_skit.py --estimate
python scripts/build_skit.py
```

`--estimate` guesses the timing without a voice, so you can preview the edit. That is the state the included skit is in.

## What you need to supply

- **Artwork.** The icons and room in `public/` are simple placeholders. Characters are drawn as flat faces until you add clips. [SKIT_ASSETS.md](SKIT_ASSETS.md) lists the files and sizes.
- **Voice models and music.** Voiceovers and finished videos aren't here either.
- **Scripts.** The Claude skills that draft them are not included. Comments mention `cyber-explainer-script`, `cyber-video-blueprint` and `character-skit-explainer`. You can write the JSON by hand instead.

## Project layout

| Path | Contents |
| --- | --- |
| `src/Root.tsx` | Registers the three compositions |
| `src/explainer/` | Scene format and renderer for `CyberExplainer` |
| `src/scenes/` | The 18 scenes of `AgentHijack` |
| `src/skit/` | Dialogue, whiteboard and character code |
| `src/sync/` | The active scripts and their generated timing |
| `scripts/`, `voice/` | The Python build steps |
| `skits/`, `archive/` | Skit scripts, and scripts with timing from finished videos |
| `blueprint/` | Beat-by-beat notes for `AgentHijack` |
| `docs/` | [How it works](docs/HOW_IT_WORKS.md) and the [build log](docs/BUILD_LOG.md) |

## Limitations

Check your facts before you build. The pipeline will narrate anything you give it, and the scripts in `archive/` will go out of date.

Sync relies on Whisper hearing the script properly. If fewer than 80% of the words match, `sync_timeline.py` stops. Still characters don't lip-sync; they get a small squash on each word.

The included skits fail the batch build as they are. Their glossary terms are already recorded, so `build_skit_batch.py` sees them as repeats. Build one with `build_skit.py --skit skits/01-dns.json`, or remove its terms from `src/sync/glossary.json`.

`strip_bg.py` needs `rembg`, which isn't in `requirements.txt`. There are no automated tests, only the type check and the script validators.

Built and tested on Windows 11. This version was checked in a Linux container with placeholder art and no voice. macOS is untested.

## Licence

[MIT](LICENSE) for this repository. Remotion has its own licence, which is free for individuals and small companies but not for every organisation. Check [its terms](https://www.remotion.dev/docs/license) before using it at work.
