import {createContext, useContext} from 'react';
import {useCurrentFrame} from 'remotion';
import type {SceneSpec} from './explainer/spec';
import {FPS} from './theme';

/**
 * Beat timing is generated, not hand-edited:
 *   - script.json  video title/slug + per beat: label, narration, visual, cue phrases (+ optional scene spec)
 *   - timing.json  frames + cue times written by scripts/sync_timeline.py
 *
 * Each composition builds a `Video` from its own script/timing pair with makeVideo()
 * and provides it through <VideoContext>. Scenes read their beat with useBeat(id).
 *   - AgentHijack     src/videos/agent-hijack/{script,timing}.json (archived, bespoke scenes)
 *   - CyberExplainer  src/sync/{script,timing}.json (active video, data-driven scenes)
 */

export type ScriptBeatJson = {
	label: string;
	narration: string;
	visual: string;
	cues: Record<string, string>;
	scene?: unknown;
};
export type ScriptJson = {title: string; slug?: string; composition?: string; beats: ScriptBeatJson[]};
export type TimingJson = {
	audio_file: string;
	fps: number;
	lead_frames: number;
	total_frames: number;
	beats: {label: string; start_sec: number; cues: Record<string, number>; from: number; to: number}[];
};

export type Beat = {
	id: number;
	title: string;
	narration: string;
	/** Diagram concept from the script (reference only). */
	visual: string;
	from: number; // absolute start frame
	to: number; // absolute end frame (exclusive)
	/** Absolute times (seconds in the WAV) of spoken cue phrases that trigger motion. */
	anchors: Record<string, number>;
	/** Data-driven diagram for CyberExplainer (from script.json `scene`). */
	scene?: SceneSpec;
};

export type Video = {
	title: string;
	slug: string;
	audioFile: string;
	totalFrames: number;
	leadFrames: number;
	beats: Beat[];
};

/** Joins a script and its generated timing. Throws a readable error if they are out of step. */
export const makeVideo = (scriptIn: unknown, timingIn: unknown): Video => {
	const script = scriptIn as ScriptJson;
	const timing = timingIn as TimingJson;
	if (timing.fps !== FPS) {
		throw new Error(`timeline: timing.json was generated at ${timing.fps} fps but the composition is ${FPS} fps. Re-run scripts/sync_timeline.py --fps ${FPS}.`);
	}
	if (timing.beats.length !== script.beats.length) {
		throw new Error(`timeline: script.json has ${script.beats.length} beats but timing.json has ${timing.beats.length}. Run scripts/build_video.py (or sync_timeline.py) first.`);
	}
	const beats = script.beats.map((s, i): Beat => {
		const t = timing.beats[i];
		if (t.label !== s.label) {
			throw new Error(`timeline: beat ${i + 1} is "${s.label}" in script.json but "${t.label}" in timing.json. Run scripts/build_video.py (or sync_timeline.py) first.`);
		}
		if (t.to <= t.from) throw new Error(`timeline: beat ${i + 1} has no duration`);
		return {
			id: i + 1,
			title: s.label,
			narration: s.narration,
			visual: s.visual,
			from: t.from,
			to: t.to,
			anchors: t.cues,
			scene: s.scene as SceneSpec | undefined,
		};
	});
	return {
		title: script.title,
		slug: script.slug ?? '',
		audioFile: timing.audio_file,
		totalFrames: timing.total_frames,
		leadFrames: timing.lead_frames,
		beats,
	};
};

export const VideoContext = createContext<Video | null>(null);

export const useVideo = (): Video => {
	const v = useContext(VideoContext);
	if (!v) throw new Error('useVideo: no <VideoContext.Provider> above this component');
	return v;
};

const toFrame = (sec: number): number => Math.round(sec * FPS);

/** Absolute frame of a named anchor in a beat. */
export const anchorFrame = (video: Video, beatId: number, name: string): number => {
	const beat = video.beats[beatId - 1];
	if (!beat) throw new Error(`anchorFrame: unknown beat ${beatId}`);
	const s = beat.anchors[name];
	if (s === undefined) throw new Error(`anchorFrame: unknown anchor "${name}" in beat ${beatId}`);
	return toFrame(s);
};

/**
 * Use inside a beat's <Sequence>. `f` is the local frame, `at(name)` converts a
 * narration anchor to a local frame, `dur` is the beat length in frames.
 */
export const useBeat = (id: number) => {
	const f = useCurrentFrame();
	const video = useVideo();
	const beat = video.beats[id - 1];
	if (!beat) throw new Error(`useBeat: unknown beat ${id}`);
	const at = (name: string): number => Math.max(0, anchorFrame(video, id, name) - beat.from);
	return {f, beat, at, dur: beat.to - beat.from};
};

// ---- SFX ---------------------------------------------------------------------
export type SfxName = 'blip' | 'ping' | 'tick' | 'whoosh' | 'glitch' | 'alert' | 'lock' | 'shatter';
/** `volume` is a multiplier on the effect's normal level (see SfxTrack). */
export type SfxCue = {frame: number; sfx: SfxName; volume?: number};
