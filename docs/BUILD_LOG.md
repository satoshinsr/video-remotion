# Build log

The project had no Git history before this, so these notes were pieced together from the code, its comments and the scripts in `archive/`.

`AgentHijack` came first, with a separate component for each of its 18 beats. `CyberExplainer` moved the diagram into the JSON script, and `src/explainer/GenericScene.tsx` draws whatever it finds there. Four explainer scripts are in `archive/`.

The narration used to be one long take. `make_voice.py` now records each beat on its own, which leaves room for a pause before a punchline or the closing line. The old way is still there as `--one-take`.

Nothing should appear blank. The first node of a scene is visible from its first frame, so no beat opens on an empty canvas. In the skits, a missing expression falls back to a neutral clip and then to a drawn face, so an episode still renders without the artwork.

## Changed for the public version

- The artwork, voiceovers, models and renders are not here. The sound effects are, because they were synthesised with FFmpeg.
- `scripts/make_placeholders.py` is new. It draws stand-in icons and a backdrop, and writes silent WAV files.
- `src/sync/skit-assets.json` and `skit-timing.json` were regenerated with `build_skit.py --estimate`, so the skit runs without a voice.
- The package was called `ai-agent-hijack-explainer`. It holds more than that one video now, so it has a new name.
- `SKIT_ASSETS.md` no longer describes a private character set.

## Checked in a Linux container

A clean install works and the type check passes. One still from each composition rendered, and so did 60 frames of `CyberExplainer` with the placeholders. That clip was 1080x1920 H.264 with an AAC track. The Python scripts answer `--help`, and the included skit passes its schema check.

Voice generation, Whisper sync and a full-length render were not repeated for this version.

## Checked on Windows 11

24 December 2026: `npm run typecheck` and `npm run skit:check` passed. `npm run skit:preview` wrote the same files that are already committed, `npm run still` rendered a frame, and `npm run studio` served its page. `package-lock.json` has not changed since the first commit.

`npm run build:video` was only run with `--help`, because the voice models are not in the repository.
