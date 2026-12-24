import {Beat, SfxCue, Video} from '../timeline';
import {FPS} from '../theme';
import {At, NodeSpec, SceneSpec} from './spec';

/** Local frame (inside the beat) for an `At`. */
export const resolveAt = (beat: Beat, at: At | undefined, fallback: number): number => {
	if (at === undefined) return fallback;
	const dur = beat.to - beat.from;
	if (typeof at === 'number') {
		if (at < 0) return -1;
		if (at > 1) throw new Error(`Beat ${beat.id} "${beat.title}": numeric "at" must be 0–1 (fraction of the beat), got ${at}`);
		return Math.round(at * (dur - 1));
	}
	const sec = beat.anchors[at];
	if (sec === undefined) {
		throw new Error(`Beat ${beat.id} "${beat.title}": scene refers to cue "${at}" but the beat's cues are: ${Object.keys(beat.anchors).join(', ')}`);
	}
	return Math.max(0, Math.min(dur - 1, Math.round(sec * FPS) - beat.from));
};

/**
 * The beat's anchor visual (its first node, or its first chip when it has no nodes)
 * is always on screen from the beat's first frame, so a beat never opens on an
 * empty canvas while the narration waits for its first cue.
 */
export const isAnchorChip = (s: SceneSpec, i: number): boolean => i === 0 && !(s.nodes && s.nodes.length);

/** Default stagger so un-cued elements don't all pop at once. Node 0 is the anchor: visible from frame 0. */
export const nodeEnter = (beat: Beat, n: NodeSpec, i: number): number => (i === 0 ? -1 : resolveAt(beat, n.at, 4 + i * 5));

export const chipEnter = (beat: Beat, s: SceneSpec, at: At | undefined, i: number): number =>
	isAnchorChip(s, i) ? -1 : resolveAt(beat, at, 10 + i * 6);

/** Automatic SFX from the scene spec: reveals, attack hits, packets, cuts, crosses. Very quiet by design. */
export const explainerSfx = (video: Video): SfxCue[] => {
	const out: SfxCue[] = [];
	for (const beat of video.beats) {
		const s: SceneSpec | undefined = beat.scene;
		if (!s) continue;
		const add = (local: number, sfx: SfxCue['sfx'], volume?: number) => {
			if (local < 0) local = 0;
			out.push({frame: beat.from + local, sfx, volume});
		};
		if (s.autoSfx !== false) {
			(s.nodes ?? []).forEach((n, i) => {
				const t = nodeEnter(beat, n, i);
				if (n.at !== undefined && t >= 0 && i > 0) add(t, n.role === 'attack' ? 'glitch' : 'blip', n.role === 'attack' ? 0.5 : 1);
				if (n.turn) add(resolveAt(beat, n.turn.at, 0), n.turn.role === 'attack' ? 'alert' : 'ping', 0.5);
				if (n.cross !== undefined) add(resolveAt(beat, n.cross, 0), 'shatter', 0.6);
			});
			for (const a of s.arrows ?? []) {
				if (a.packet) add(resolveAt(beat, a.packet.at ?? a.at, 10) , 'whoosh', 0.8);
				if (a.cut !== undefined) add(resolveAt(beat, a.cut, 0), 'tick');
			}
			(s.chips ?? []).forEach((c, i) => {
				const t = chipEnter(beat, s, c.at, i);
				if (c.at !== undefined && t >= 0) add(t, 'tick', 0.8);
			});
			if (s.terminal) for (const l of s.terminal.lines) if (l.at !== undefined) add(resolveAt(beat, l.at, 0), 'tick', 0.8);
		}
		for (const x of s.sfx ?? []) add(resolveAt(beat, x.at, 0), x.sfx, x.volume);
	}
	// Drop near-duplicates (same effect within 6 frames) so stacked reveals don't get loud.
	out.sort((a, b) => a.frame - b.frame);
	return out.filter((c, i) => !out.slice(0, i).some((p) => p.sfx === c.sfx && c.frame - p.frame < 6));
};
