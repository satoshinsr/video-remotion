# Field guide

A walk through the code for someone who wants to make a video, fix one, or add a new kind of diagram. The full JSON format is in [How it works](HOW_IT_WORKS.md), and the artwork sizes are in [SKIT_ASSETS.md](../SKIT_ASSETS.md).

## What it does

Animating an explainer by hand means nudging keyframes until a diagram moves on the right word. Change one sentence and every later keyframe is wrong.

Here you write the narration and name the phrases that matter. The build records the voice, listens to the recording to find when each phrase was said, and passes those times to Remotion. If you change a sentence, you run the build again.

It makes vertical videos, 1080x1920 at 30 fps, in two styles: diagram explainers and short character skits.

## How it is built

Python makes the sound and the timing. TypeScript draws the frames. JSON files in `src/sync/` are the only thing they share.

| File | Job |
| --- | --- |
| `voice/make_voice.py` | Speaks the narration with Kokoro |
| `scripts/sync_timeline.py` | Finds when each word was said and writes the timing |
| `scripts/build_video.py` | Runs the whole explainer build |
| `scripts/build_skit.py` | Runs the whole skit build |
| `scripts/build_skit_batch.py` | Builds everything in `skits/` |
| `scripts/make_placeholders.py` | Creates missing icons, the room and silent audio |
| `src/Root.tsx` | Registers the three compositions |
| `src/timeline.ts` | Joins a script to its timing |
| `src/explainer/` | Draws the `CyberExplainer` diagrams |
| `src/scenes/` | One hand-written component per beat of `AgentHijack` |
| `src/skit/` | Characters, whiteboard and captions for `CharacterSkit` |

### Choices that shape the code

**Timing is generated.** `src/sync/timing.json` is written by `sync_timeline.py` and should not be edited by hand. `makeVideo()` checks that its beats match the script and throws an error if they don't.

**Diagrams are data.** `AgentHijack` came first and has a separate component for all 18 beats. That is flexible, but every new video would need new code. `CyberExplainer` replaced it for normal use: each beat describes its nodes and arrows in JSON, and `GenericScene` draws them.

**Each beat is its own recording.** The narration used to be one long take, which left no room for a pause before a punchline. The old way is still there as `--one-take`.

**Characters are clips, not code.** `CharacterSkit` never draws 3D characters. It places clips you have already rendered, and draws a flat face if one is missing, so a skit renders without any artwork.

**The first thing in a beat is always visible.** `nodeEnter()` in `src/explainer/resolve.ts` puts the first node on screen from frame 0, so no beat opens on an empty background.

## What happens when you run it

### An explainer

`npm run build:video` calls `scripts/build_video.py`. It runs four steps and stops at the first one that fails.

1. **Voice.** `make_voice.py` reads `src/sync/script.json`, records each beat, trims the silence with `trim_silence()` and writes `public/<slug>.wav`.
2. **Sync.** `sync_timeline.py` transcribes that file. `align()` matches the transcript to the script with `difflib`, so a misheard word doesn't break the rest. A cue close to the end of a silence is moved to the exact point where speech starts. `to_frames()` converts seconds to frames.
3. **Type check.** `npx tsc --noEmit`.
4. **Render.** Remotion loads `src/Root.tsx`, `makeVideo()` joins the script and timing, and the MP4 goes to `out/<slug>.mp4`.

The script and timing are then copied to `archive/`, so the next video can't overwrite them.

While it draws, a component asks "which frame is this cue on?". `resolveAt()` answers that for explainers, and `at()` from `useBeat()` does it for the hand-written scenes.

### A skit

`npm run build:skit` calls `scripts/build_skit.py`, which follows the same path with one recording per line.

1. `validate()` checks `src/sync/skit.json`.
2. `scan_assets()` lists the clips in `public/skit/`, and `report_bank()` prints which file each expression will use.
3. `voice_turns()` records each line. The file name includes a hash of the text, voice, speed and language, so only changed lines are recorded again.
4. `mix()` joins the lines with their pauses, and `caption_timing()` times every word.
5. The type check and render run as before, and the video goes to `out/skit-<slug>.mp4`.

With `--estimate` it stops after step 2 and guesses the timing from the word count. That is enough to preview the edit without a voice model.

### When it goes wrong

- **"Under 80% of the script matched the audio."** The WAV belongs to an older script. Run without `--skip-voice`.
- **"cue ... is not in that beat's narration."** A cue must be an exact phrase from its own beat.
- **An error message fills the preview.** `src/Root.tsx` shows the problem on screen instead of crashing. It usually means the script changed and the sync step hasn't run.
- **A 404 for a WAV file.** Remotion won't render without the audio. Run `python scripts/make_placeholders.py` for a silent one.
- **"Kokoro file not found."** Put both model files in `voice/`. They are not in this repository.
- **The skit batch refuses to start.** `check_glossary_rules()` treats the included skits as repeats, because their terms are already in `src/sync/glossary.json`. Build one at a time with `build_skit.py --skit`.
- **A skit is outside 45 to 65 seconds.** This is only a warning. Trim a line if it matters.

## Running, testing and extending

A silent preview needs no models:

```powershell
npm ci
python scripts/make_placeholders.py
npm run studio
```

There are no automated tests. These are the checks that exist:

| Command | What it does | Writes |
| --- | --- | --- |
| `npm run typecheck` | `tsc --noEmit` | Nothing |
| `npm run skit:check` | Checks `src/sync/skit.json` | Nothing |
| `npm run skit:preview` | Checks the skit, scans the artwork and guesses the timing | `src/sync/skit-timing.json` and `src/sync/skit-assets.json` |
| `npm run still` | Renders frame 60 of `AgentHijack` | `out/still.png` |
| `npm run studio` | Opens Remotion Studio on all three compositions | Nothing until you render |
| `npm run build:video` | The full explainer build. Needs the voice models | `out/<slug>.mp4`, the timing and a copy in `archive/` |

A still doesn't test sound or movement. For that, render two seconds:

```powershell
npx remotion render CyberExplainer out/test.mp4 --frames=0-59
```

`package.json` is the list to trust if this table and the scripts ever disagree. Use `npm ci`, not `npm install`, so that `package-lock.json` stays as it is.

**A new explainer** needs only a new `src/sync/script.json`. Copy one from `archive/` to start.

**A new icon** goes in `public/` and gets a line in `PNG` in `src/assets.ts`.

**A new kind of diagram element** needs a type in `src/explainer/spec.ts` and drawing code in `src/explainer/GenericScene.tsx`. Use `resolveAt()` for its timing so that cue names work.

**A new skit expression or camera** has to be added twice: in `src/skit/spec.ts` and near the top of `scripts/build_skit.py`. The Python and TypeScript checks are separate copies.

Take care with `src/sync/`. It holds the active video, and a build overwrites the generated files there. Commit or copy your script before you try something. Text sizes and positions should stay inside `SAFE` in `src/theme.ts`, or the YouTube buttons will cover them.

## Limits, and what has not been tested

- Nothing checks facts. It will narrate whatever you write.
- Sync depends on Whisper hearing the voice properly. Unusual names and acronyms are the likely misses.
- Still characters don't lip-sync. They get a small squash on each word.
- `strip_bg.py` needs `rembg`, which is not in `scripts/requirements.txt`.
- The original was built and used on Windows 11. This version was checked in a Linux container: a clean install, the type check, one still from each composition and 60 frames of `CyberExplainer`, all with placeholder art and silent audio.
- Not repeated on this version: Kokoro voice generation, Whisper sync and a full-length render. macOS is untested.
- On Windows 11, the type check, `skit:check`, `skit:preview`, `still` and starting the Studio all worked. `build:video` was only run with `--help`, because the voice models are not here.
