import type {PngName} from '../assets';
import type {Role} from '../theme';
import {FPS} from '../theme';

/**
 * CharacterSkit data model.
 *
 *   src/sync/skit.json          the episode: metadata, cast, whiteboard, dialogue turns (hand/skill written)
 *   src/sync/skit-timing.json   per-turn + per-word times (written by scripts/build_skit.py; never hand-edited)
 *   src/sync/skit-assets.json   which character clips exist in public/skit/ (written by scripts/build_skit.py)
 *
 * scripts/build_skit.py validates skit.json with the same rules as validateSkit() below.
 */

export const SPEAKERS = ['host', 'learner', 'mascot'] as const;
export const CAMERAS = ['wide_board', 'host_close', 'learner_close', 'reaction'] as const;
export const EXPRESSIONS = ['neutral', 'pointing', 'surprised', 'deadpan', 'blush'] as const;
export const BOARD_ACTIONS = ['reveal', 'highlight', 'arrow', 'strike'] as const;
/** Scripting register (used by the character-skit-explainer skill; does not change rendering). Default "plain". */
export const DEPTHS = ['eli5', 'plain', 'practitioner'] as const;

export type Speaker = (typeof SPEAKERS)[number];
export type Camera = (typeof CAMERAS)[number];
export type Expression = (typeof EXPRESSIONS)[number];
export type BoardActionType = (typeof BOARD_ACTIONS)[number];
export type Depth = (typeof DEPTHS)[number];

/** A word from the line (case-insensitive, may be a short phrase) or a 0–1 fraction of the turn's speech. */
export type At = string | number;

export type BoardAction = {type: BoardActionType; target: string; at?: At};

export type Turn = {
	speaker: Speaker;
	/** Kokoro voice id, e.g. af_heart, am_puck, bm_george. */
	voice_id: string;
	/** Spoken + captioned text. */
	line: string;
	/** Silence after the line (comedic beat), 0–3000 ms. */
	pause_after_ms: number;
	camera: Camera;
	expression: Expression;
	board_action: BoardAction | BoardAction[] | null;
	/** Words in the line to colour and pop in the captions. */
	caption_emphasis: string[];
	/** Optional Kokoro speed override for this line (0.5–2). */
	speed?: number;
};

export type CastMember = {
	name: string;
	role?: Role;
	shape?: 'person' | 'bot';
	voice_id?: string;
	speed?: number;
	/**
	 * Expression -> file stem in public/skit/<character>/ when the file isn't named after the expression,
	 * e.g. {"surprised": "confused", "blush": "thumbs-up"} plays confused.png for "surprised".
	 */
	clips?: Partial<Record<Expression, string>>;
};

export type BoardNode = {id: string; label: string; icon?: PngName; x: number; y: number; role?: Role};
export type BoardArrow = {id: string; from: string; to: string; label?: string; role?: Role};
export type LegendItem = {id: string; left: string; right: string; role?: Role};
/**
 * Optional room backdrop (a full 9:16 image in public/). board_rect = the writing surface of the whiteboard
 * in that image, in its own pixels [x1, y1, x2, y2]; wide_board shots zoom onto it and draw the board there.
 */
export type StageSpec = {backdrop?: string; board_rect?: number[]};
export type BoardSpec = {title?: string; nodes: BoardNode[]; arrows?: BoardArrow[]; legend?: LegendItem[]};

export type SkitJson = {
	title: string;
	slug: string;
	premise: string;
	target_seconds: number;
	/** eli5 = everyday analogies, zero jargon; plain (default) = real scenarios, minimal jargon; practitioner = technical mechanics + trade-offs. */
	depth?: Depth;
	composition?: string;
	cast?: Partial<Record<Speaker, CastMember>>;
	stage?: StageSpec;
	board: BoardSpec;
	turns: Turn[];
};

export type WordTiming = {text: string; start: number; end: number};
export type SkitTimingJson = {
	slug: string;
	estimated: boolean;
	audio_file: string | null;
	fps: number;
	total_frames: number;
	turns: {speaker: string; start: number; end: number; from: number; to: number; words: WordTiming[]}[];
};

export type ClipRef = {
	src: string;
	kind: 'video' | 'image';
	frames?: number;
	/** Stills: pixel size, opaque bounding box and head box [x1, y1, x2, y2] (from build_skit.py), used to frame on the face. */
	size?: number[];
	bbox?: number[];
	head?: number[];
};
/** character -> file stem (lower case, e.g. "neutral_talk", "thumbs-up") -> clip */
export type SkitAssetsJson = {characters: Record<string, Record<string, ClipRef>>; /** backdrop src -> [width, height] */ backdrops?: Record<string, number[]>};

// ---- Validation -------------------------------------------------------------------

const isIn = <T extends readonly string[]>(list: T, v: unknown): v is T[number] => typeof v === 'string' && (list as readonly string[]).includes(v);

export const wordTokens = (s: string): string[] =>
	s
		.toLowerCase()
		.replace(/\u2019/g, "'")
		.split(/[\s\-\u2010-\u2015]+/)
		.map((w) => w.replace(/[^a-z0-9']/g, '').replace(/^'+|'+$/g, ''))
		.filter(Boolean);

export const actionsOf = (t: Turn): BoardAction[] => (t.board_action ? (Array.isArray(t.board_action) ? t.board_action : [t.board_action]) : []);

/** Index of the first word of `phrase` inside `words` (token lists), or -1. */
export const findPhrase = (words: string[], phrase: string): number => {
	const ph = wordTokens(phrase);
	if (!ph.length) return -1;
	for (let i = 0; i + ph.length <= words.length; i++) {
		if (ph.every((p, k) => words[i + k] === p)) return i;
	}
	return -1;
};

/** Throws one readable error listing every problem in skit.json. */
export const validateSkit = (input: unknown): SkitJson => {
	const s = input as SkitJson;
	const errs: string[] = [];
	if (!s || typeof s !== 'object') throw new Error('skit.json: not an object');
	for (const k of ['title', 'slug', 'premise'] as const) if (!s[k] || typeof s[k] !== 'string') errs.push(`missing "${k}"`);
	if (typeof s.target_seconds !== 'number' || s.target_seconds < 45 || s.target_seconds > 65) errs.push('"target_seconds" must be 45–65');
	const r = s.stage?.board_rect;
	if (r !== undefined && !(Array.isArray(r) && r.length === 4 && r[2] > r[0] && r[3] > r[1])) errs.push('stage.board_rect must be [x1, y1, x2, y2] with x2 > x1 and y2 > y1');
	if (s.depth !== undefined && !isIn(DEPTHS, s.depth)) errs.push(`"depth" must be ${DEPTHS.join(' | ')}`);
	const ids = new Set<string>();
	const nodeIds = new Set((s.board?.nodes ?? []).map((n) => n.id));
	for (const n of s.board?.nodes ?? []) {
		if (ids.has(n.id)) errs.push(`board id "${n.id}" is used twice`);
		ids.add(n.id);
		if (!(n.x >= 0 && n.x <= 1 && n.y >= 0 && n.y <= 1)) errs.push(`node "${n.id}": x and y are 0–1 fractions of the board`);
	}
	for (const a of s.board?.arrows ?? []) {
		if (ids.has(a.id)) errs.push(`board id "${a.id}" is used twice`);
		ids.add(a.id);
		if (!nodeIds.has(a.from) || !nodeIds.has(a.to)) errs.push(`arrow "${a.id}": from/to must be node ids`);
	}
	for (const l of s.board?.legend ?? []) {
		if (ids.has(l.id)) errs.push(`board id "${l.id}" is used twice`);
		ids.add(l.id);
	}
	for (const [who, c] of Object.entries(s.cast ?? {})) {
		for (const [expr, stem] of Object.entries(c?.clips ?? {})) {
			if (!isIn(EXPRESSIONS, expr)) errs.push(`cast ${who}.clips: "${expr}" is not an expression`);
			if (typeof stem !== 'string' || !stem) errs.push(`cast ${who}.clips.${expr}: must be a file name without extension`);
		}
	}
	if (!Array.isArray(s.turns) || s.turns.length === 0) errs.push('no "turns"');
	(s.turns ?? []).forEach((t, i) => {
		const p = `turn ${i + 1}`;
		if (!isIn(SPEAKERS, t.speaker)) errs.push(`${p}: speaker must be ${SPEAKERS.join(' | ')}`);
		if (!t.voice_id) errs.push(`${p}: missing voice_id`);
		if (!t.line || !wordTokens(t.line).length) errs.push(`${p}: empty line`);
		if (typeof t.pause_after_ms !== 'number' || t.pause_after_ms < 0 || t.pause_after_ms > 3000) errs.push(`${p}: pause_after_ms must be 0–3000`);
		if (!isIn(CAMERAS, t.camera)) errs.push(`${p}: camera must be ${CAMERAS.join(' | ')}`);
		if (!isIn(EXPRESSIONS, t.expression)) errs.push(`${p}: expression must be ${EXPRESSIONS.join(' | ')}`);
		if (!Array.isArray(t.caption_emphasis)) errs.push(`${p}: caption_emphasis must be a list of words`);
		const toks = wordTokens(t.line ?? '');
		for (const w of t.caption_emphasis ?? []) if (findPhrase(toks, w) < 0) errs.push(`${p}: caption_emphasis "${w}" is not in the line`);
		for (const a of actionsOf(t)) {
			if (!isIn(BOARD_ACTIONS, a.type)) errs.push(`${p}: board_action type must be ${BOARD_ACTIONS.join(' | ')}`);
			if (!ids.has(a.target)) errs.push(`${p}: board_action target "${a.target}" is not a board id`);
			if (a.type === 'arrow' && !(s.board.arrows ?? []).some((x) => x.id === a.target)) errs.push(`${p}: "arrow" target "${a.target}" must be an arrow id`);
			if (a.type === 'highlight' && !nodeIds.has(a.target)) errs.push(`${p}: "highlight" target "${a.target}" must be a node id`);
			if (typeof a.at === 'string' && findPhrase(toks, a.at) < 0) errs.push(`${p}: at "${a.at}" is not in the line`);
			if (typeof a.at === 'number' && !(a.at >= 0 && a.at <= 1)) errs.push(`${p}: numeric at must be 0–1`);
		}
	});
	if (errs.length) throw new Error(`skit.json:\n  - ${errs.join('\n  - ')}`);
	return s;
};

// ---- Timeline -----------------------------------------------------------------------

export type TimedWord = WordTiming & {from: number; to: number; emphasis: boolean};
export type TimedTurn = Turn & {
	index: number;
	/** Visual segment (frames). */
	from: number;
	to: number;
	/** Speech start/end (frames). */
	speechFrom: number;
	speechTo: number;
	words: TimedWord[];
	actions: (BoardAction & {frame: number})[];
};
export type Shot = {key: string; camera: Camera; speaker: Speaker; from: number; to: number; turns: number[]};
export type SkitTimeline = {
	skit: SkitJson;
	audioFile: string | null;
	estimated: boolean;
	totalFrames: number;
	turns: TimedTurn[];
	shots: Shot[];
};

const LEAD_FRAMES = 4;
const toF = (sec: number) => Math.round(sec * FPS);

/** Rough timing for Studio before build_skit.py has voiced the episode (≈2.7 words/s). */
const estimateTiming = (skit: SkitJson): SkitTimingJson => {
	let t = 0.3;
	const turns = skit.turns.map((turn) => {
		const display = turn.line.split(/\s+/).filter(Boolean);
		const start = t;
		const words = display.map((w) => {
			const d = Math.max(0.18, 0.06 * w.length + 0.12);
			const wt = {text: w, start: t, end: t + d};
			t += d + 0.04;
			return wt;
		});
		const end = t;
		t += 0.3 + turn.pause_after_ms / 1000;
		return {speaker: turn.speaker, start, end, from: 0, to: 0, words};
	});
	return {slug: skit.slug, estimated: true, audio_file: null, fps: FPS, total_frames: toF(t + 0.25), turns};
};

const shotKey = (t: Turn): string => (t.camera === 'wide_board' ? 'wide_board' : `${t.camera}:${t.speaker}`);

export const buildSkitTimeline = (skitIn: unknown, timingIn: unknown): SkitTimeline => {
	const skit = validateSkit(skitIn);
	let timing = timingIn as SkitTimingJson | null;
	// Timing from another episode or an edited script: fall back to the estimate instead of drifting out of sync.
	const stale =
		!timing ||
		timing.slug !== skit.slug ||
		timing.fps !== FPS ||
		timing.turns.length !== skit.turns.length ||
		timing.turns.some((t, i) => t.speaker !== skit.turns[i].speaker || t.words.length !== skit.turns[i].line.split(/\s+/).filter(Boolean).length);
	if (stale) timing = estimateTiming(skit);
	const tm = timing as SkitTimingJson;
	const total = tm.total_frames;

	const froms = tm.turns.map((t, i) => (i === 0 ? 0 : Math.max(0, toF(t.start) - LEAD_FRAMES)));
	const turns: TimedTurn[] = skit.turns.map((turn, i) => {
		const tt = tm.turns[i];
		const from = froms[i];
		const to = i + 1 < froms.length ? froms[i + 1] : total;
		const emph = new Set(turn.caption_emphasis.flatMap((e) => wordTokens(e)));
		const toks = tt.words.map((w) => wordTokens(w.text));
		const words: TimedWord[] = tt.words.map((w, wi): TimedWord => ({...w, from: toF(w.start), to: Math.max(toF(w.start) + 1, toF(w.end)), emphasis: toks[wi].some((k) => emph.has(k))}));
		const speechFrom = toF(tt.start);
		const speechTo = Math.max(speechFrom + 1, toF(tt.end));
		const flat = toks.flat();
		const wordAtToken = (k: number): number => {
			let seen = 0;
			for (let wi = 0; wi < toks.length; wi++) {
				seen += toks[wi].length;
				if (seen > k) return wi;
			}
			return toks.length - 1;
		};
		const actions = actionsOf(turn).map((a) => {
			let frame: number;
			if (typeof a.at === 'string') {
				const k = findPhrase(flat, a.at);
				frame = k >= 0 ? words[wordAtToken(k)].from : speechFrom;
			} else {
				frame = Math.round(speechFrom + (a.at ?? 0.1) * (speechTo - speechFrom));
			}
			return {...a, frame: Math.max(from, frame)};
		});
		return {...turn, index: i, from, to, speechFrom, speechTo, words, actions};
	});

	const shots: Shot[] = [];
	for (const t of turns) {
		const key = shotKey(t);
		const last = shots[shots.length - 1];
		if (last && last.key === key) {
			last.to = t.to;
			last.turns.push(t.index);
		} else {
			shots.push({key, camera: t.camera, speaker: t.speaker, from: t.from, to: t.to, turns: [t.index]});
		}
	}
	return {skit, audioFile: tm.audio_file, estimated: tm.estimated || stale, totalFrames: total, turns, shots};
};
