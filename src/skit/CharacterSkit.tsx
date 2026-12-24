import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {EASE_IN_OUT, EASE_OUT, ip, pop} from '../anim';
import {CyberCanvas} from '../components/CyberCanvas';
import {SfxTrack} from '../components/Primitives';
import {alpha, COLORS, CX, MONO, SAFE, SAFE_BOTTOM_Y, SAFE_RECT, WIDTH, HEIGHT} from '../theme';
import type {SfxCue} from '../timeline';
import {Board, BOARD_H, BOARD_W, ShotOffset} from './Board';
import {castColor, Character, hasArt} from './Character';
import type {Camera, Shot, SkitAssetsJson, SkitTimeline, Speaker, TimedTurn, TimedWord} from './spec';

export type CharacterSkitProps = {
	/** Tint the YouTube Shorts UI margins to check framing. */
	showSafeZones: boolean;
	/** Quiet SFX on board actions and reaction cuts (public/sfx/). */
	enableSfx: boolean;
	/** Label placeholder cards with the clip file they are missing (review only, never for upload). */
	showMissing: boolean;
};

type Ctx = {tl: SkitTimeline; assets: SkitAssetsJson; showMissing: boolean; stage: Stage};

// ---- Layout (all inside the Shorts safe zone: x 70–920, y 180–1540) --------------------
const BOARD_TOP = 196; // card board runs to 196 + 1060 = 1256
const ROOM_BOARD_TOP = 250; // where the room's whiteboard surface lands in wide shots
const NAME_Y = 1336;
const CAPTION_Y = 1456; // centre line of the caption
const AVATAR = 76;

const turnAt = (tl: SkitTimeline, frame: number): TimedTurn => {
	for (let i = tl.turns.length - 1; i >= 0; i--) if (frame >= tl.turns[i].from) return tl.turns[i];
	return tl.turns[0];
};

/** Who a close camera frames: host_close / learner_close frame that character, reaction frames the speaker. */
const closeSubject = (camera: Camera, speaker: Speaker): Speaker => (camera === 'host_close' ? 'host' : camera === 'learner_close' ? 'learner' : speaker);

/**
 * Shots actually played: a close-up of a character with no art in public/skit/ is cut to the whiteboard
 * instead of a flat placeholder face, then neighbouring turns with the same shot are merged.
 */
export const playedShots = (tl: SkitTimeline, assets: SkitAssetsJson): Shot[] => {
	const shots: Shot[] = [];
	for (const t of tl.turns) {
		const close = t.camera !== 'wide_board';
		const camera: Camera = close && !hasArt(assets, closeSubject(t.camera, t.speaker)) ? 'wide_board' : t.camera;
		const key = camera === 'wide_board' ? 'wide_board' : `${camera}:${t.speaker}`;
		const last = shots[shots.length - 1];
		if (last && last.key === key) {
			last.to = t.to;
			last.turns.push(t.index);
		} else {
			shots.push({key, camera, speaker: t.speaker, from: t.from, to: t.to, turns: [t.index]});
		}
	}
	return shots;
};

/**
 * Camera move for the character layer of a close shot only (the room and the board never move):
 * a gentle 2 % push over the shot, and a small snap-in on reaction shots.
 */
const useCamera = (shot: Shot): string => {
	const f = useCurrentFrame(); // local to the shot's <Sequence>
	const dur = shot.to - shot.from;
	if (shot.camera === 'reaction') {
		const snap = ip(f, [0, 5], [0, 1], EASE_OUT);
		return `scale(${1 + 0.035 * snap + 0.01 * ip(f, [5, dur], [0, 1])})`;
	}
	return `scale(${1 + 0.02 * ip(f, [0, dur], [0, 1], EASE_IN_OUT)})`;
};

/** The room backdrop (skit.json stage.backdrop) and its size, if there is one. */
type Stage = {src: string; w: number; h: number; rect: number[] | null} | null;
const stageOf = (tl: SkitTimeline, assets: SkitAssetsJson): Stage => {
	const src = tl.skit.stage?.backdrop;
	if (!src) return null;
	const [w, h] = assets.backdrops?.[src] ?? [WIDTH, HEIGHT];
	return {src, w, h, rect: tl.skit.stage?.board_rect ?? null};
};

/**
 * Where the room image sits. With a board_rect it is zoomed once so the whiteboard surface spans the safe
 * width; every shot (wide and close) uses this same framing, so the room never jumps or zooms on a cut.
 */
const roomFraming = (stage: NonNullable<Stage>) => {
	if (!stage.rect) {
		const k = Math.max(WIDTH / stage.w, HEIGHT / stage.h);
		return {k, left: (WIDTH - stage.w * k) / 2, top: (HEIGHT - stage.h * k) / 2, boardH: 0};
	}
	const [x1, y1, x2, y2] = stage.rect;
	const k = BOARD_W / (x2 - x1);
	return {k, left: SAFE.left - x1 * k, top: ROOM_BOARD_TOP - y1 * k, boardH: Math.round((y2 - y1) * k)};
};

const RoomImage: React.FC<{stage: NonNullable<Stage>; filter?: string}> = ({stage, filter}) => {
	const {k, left, top} = roomFraming(stage);
	return <Img src={staticFile(stage.src)} style={{position: 'absolute', left, top, width: stage.w * k, height: stage.h * k, filter}} />;
};

/** The same room behind close-ups, softly blurred and darkened so the character pops (no zoom). */
const RoomBackdrop: React.FC<{stage: NonNullable<Stage>; tint: string}> = ({stage, tint}) => (
	<AbsoluteFill style={{overflow: 'hidden'}}>
		<RoomImage stage={stage} filter="blur(6px) brightness(0.62) saturate(0.9)" />
		<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 34%, ${alpha(tint, 0.16)} 0%, transparent 60%), radial-gradient(ellipse at 50% 45%, transparent 35%, rgba(0,0,0,0.6) 100%)`}} />
	</AbsoluteFill>
);

/** Wide board shot: static room with the diagram drawn on its whiteboard (no camera move, no skew). */
const WideShot: React.FC<{tl: SkitTimeline; stage: Stage}> = ({tl, stage}) => {
	if (stage?.rect) {
		const {boardH} = roomFraming(stage);
		return (
			<AbsoluteFill>
				<RoomImage stage={stage} filter="brightness(0.92)" />
				<AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 25%, transparent 45%, rgba(0,0,0,0.45) 100%), linear-gradient(180deg, transparent 62%, ${alpha(COLORS.bg, 0.75)} 85%)`}} />
				<div style={{position: 'absolute', left: SAFE.left, top: ROOM_BOARD_TOP}}>
					<Board tl={tl} width={BOARD_W} height={boardH} onRoom />
				</div>
			</AbsoluteFill>
		);
	}
	return (
		<AbsoluteFill>
			{stage ? <RoomBackdrop stage={stage} tint={COLORS.safe} /> : null}
			<div style={{position: 'absolute', left: CX - BOARD_W / 2, top: BOARD_TOP}}>
				<Board tl={tl} />
			</div>
		</AbsoluteFill>
	);
};

const CloseShot: React.FC<{ctx: Ctx; shot: Shot}> = ({ctx, shot}) => {
	const frame = useCurrentFrame() + shot.from;
	const {tl, assets, showMissing} = ctx;
	const turn = turnAt(tl, frame);
	const who = closeSubject(shot.camera, shot.speaker);
	const speaking = turn.speaker === who;
	const c = castColor(who, tl.skit.cast?.[who]);
	return (
		<AbsoluteFill>
			{ctx.stage ? <RoomBackdrop stage={ctx.stage} tint={c} /> : <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 34%, ${alpha(c, 0.22)} 0%, transparent 62%)`}} />}
			{/* push / snap-zoom pivots on the face so headroom survives the punch-in */}
			<AbsoluteFill style={{transform: useCamera(shot), transformOrigin: `${WIDTH / 2}px ${HEIGHT * 0.26}px`}}>
				<Character
					who={who}
					cast={tl.skit.cast?.[who]}
					expr={speaking ? turn.expression : 'neutral'}
					turn={speaking ? turn : null}
					assets={assets}
					width={WIDTH}
					height={HEIGHT}
					framing="close"
					showMissing={showMissing}
				/>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// ---- Captions ---------------------------------------------------------------------------
const MAX_CHARS = 20;
const MAX_WORDS = 4;

/** Splits a turn's words into short caption chunks, breaking after sentence punctuation. */
const chunk = (words: TimedWord[]): TimedWord[][] => {
	const out: TimedWord[][] = [];
	let cur: TimedWord[] = [];
	for (const w of words) {
		const len = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
		if (cur.length && (cur.length >= MAX_WORDS || len > MAX_CHARS)) {
			out.push(cur);
			cur = [];
		}
		cur.push(w);
		if (/[.?!,;:]$/.test(w.text) && cur.length >= 2) {
			out.push(cur);
			cur = [];
		}
	}
	if (cur.length) out.push(cur);
	return out;
};

const Captions: React.FC<{tl: SkitTimeline; assets: SkitAssetsJson}> = ({tl, assets}) => {
	const frame = useCurrentFrame();
	const turn = turnAt(tl, frame);
	const chunks = chunk(turn.words);
	if (!chunks.length || frame > turn.speechTo + 10) return null;
	let ci = chunks.findIndex((c) => frame < c[c.length - 1].to);
	if (ci < 0) ci = chunks.length - 1;
	const cur = chunks[ci];
	const start = ci === 0 ? turn.speechFrom - 2 : chunks[ci - 1][chunks[ci - 1].length - 1].to;
	const enter = pop(frame, start, 16);
	const c = castColor(turn.speaker, tl.skit.cast?.[turn.speaker]);
	const name = tl.skit.cast?.[turn.speaker]?.name ?? turn.speaker;
	const nameOn = ip(frame, [turn.from, turn.from + 5], [0, 1]);
	return (
		<>
			{/* active speaker only: face avatar (or monogram when there is no art) + name */}
			<div
				style={{
					position: 'absolute',
					left: CX,
					top: NAME_Y,
					transform: `translate(-50%, -50%) scale(${0.85 + 0.15 * nameOn})`,
					opacity: nameOn,
					display: 'flex',
					alignItems: 'center',
					gap: 16,
					padding: '6px 26px 6px 6px',
					borderRadius: AVATAR,
					background: alpha(COLORS.panel, 0.92),
					border: `3px solid ${c}`,
					boxShadow: `0 8px 24px rgba(0,0,0,0.45)`,
					whiteSpace: 'nowrap',
				}}
			>
				<div style={{width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, overflow: 'hidden', background: alpha(c, 0.3), flexShrink: 0}}>
					{hasArt(assets, turn.speaker) ? (
						<Character who={turn.speaker} cast={tl.skit.cast?.[turn.speaker]} expr="neutral" turn={null} assets={assets} width={AVATAR} height={AVATAR} framing="card" />
					) : (
						<div style={{width: AVATAR, height: AVATAR, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 40, color: COLORS.bg, background: c}}>
							{name.slice(0, 1).toUpperCase()}
						</div>
					)}
				</div>
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 38, letterSpacing: 2, color: c}}>{name.toUpperCase()}</div>
			</div>
			<div
				style={{
					position: 'absolute',
					left: SAFE_RECT.x,
					width: SAFE_RECT.w,
					top: CAPTION_Y,
					transform: `translateY(-50%) scale(${0.85 + 0.15 * enter})`,
					textAlign: 'center',
					fontFamily: MONO,
					fontWeight: 800,
					fontSize: 60,
					lineHeight: 1.15,
					color: COLORS.text,
					textShadow: `0 4px 0 ${COLORS.bg}, 0 0 18px ${COLORS.bg}, 0 0 4px ${COLORS.bg}`,
					WebkitTextStroke: `2px ${COLORS.bg}`,
				}}
			>
				{cur.map((w, i) => {
					const spoken = frame >= w.from;
					const active = spoken && frame < w.to;
					const p = w.emphasis && spoken ? pop(frame, w.from, 9) : 1;
					return (
						<span
							key={i}
							style={{
								display: 'inline-block',
								margin: '0 16px',
								color: w.emphasis ? COLORS.data : COLORS.text,
								opacity: spoken ? 1 : 0.45,
								transform: `scale(${w.emphasis && spoken ? 0.88 + 0.2 * p : active ? 1.04 : 1})`,
							}}
						>
							{w.text}
						</span>
					);
				})}
			</div>
		</>
	);
};

// ---- SFX --------------------------------------------------------------------------------
export const skitSfx = (tl: SkitTimeline, shots: Shot[]): SfxCue[] => {
	const cues: SfxCue[] = [];
	for (const t of tl.turns) {
		for (const a of t.actions) {
			const sfx = a.type === 'strike' ? 'glitch' : a.type === 'highlight' ? 'ping' : a.type === 'arrow' ? 'tick' : 'blip';
			cues.push({frame: a.frame, sfx, volume: 0.8});
		}
	}
	for (const s of shots) if (s.camera === 'reaction' && s.from > 0) cues.push({frame: Math.max(0, s.from - 2), sfx: 'whoosh', volume: 0.6});
	return cues.sort((a, b) => a.frame - b.frame);
};

// ---- Composition ------------------------------------------------------------------------
export const CharacterSkit: React.FC<CharacterSkitProps & {tl: SkitTimeline; assets: SkitAssetsJson}> = ({tl, assets, showSafeZones, enableSfx, showMissing}) => {
	const ctx: Ctx = {tl, assets, showMissing, stage: stageOf(tl, assets)};
	return (
		<CyberCanvas showSafeZones={showSafeZones} grain={0.03}>
			{playedShots(tl, assets).map((s) => (
				<Sequence key={`${s.key}-${s.from}`} from={s.from} durationInFrames={s.to - s.from} name={`${s.camera} ${s.speaker}`}>
					<ShotOffset.Provider value={s.from}>
						{s.camera === 'wide_board' ? <WideShot tl={tl} stage={ctx.stage} /> : <CloseShot ctx={ctx} shot={s} />}
					</ShotOffset.Provider>
				</Sequence>
			))}
			<Captions tl={tl} assets={assets} />
			{tl.audioFile && !tl.estimated ? <Audio src={staticFile(tl.audioFile)} /> : null}
			{enableSfx ? <SfxTrack cues={skitSfx(tl, playedShots(tl, assets))} /> : null}
		</CyberCanvas>
	);
};

/** Safe-zone sanity for the fixed layout (kept here so a layout tweak can't silently leave the zone). */
if (CAPTION_Y + 60 > SAFE_BOTTOM_Y || BOARD_TOP + BOARD_H > NAME_Y - AVATAR / 2 - 8 || BOARD_TOP < SAFE.top) {
	throw new Error('CharacterSkit layout: board, name badge or captions leave the Shorts safe zone');
}
