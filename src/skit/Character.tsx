import React from 'react';
import {Img, Loop, OffthreadVideo, staticFile, useCurrentFrame} from 'remotion';
import {wave} from '../anim';
import {alpha, COLORS, MONO, Role, ROLE_COLOR} from '../theme';
import type {CastMember, ClipRef, Expression, SkitAssetsJson, Speaker, TimedTurn} from './spec';

/**
 * One character, in any framing. Uses the rendered clip bank in public/skit/<character>/ when it has
 * the shot, falling back along:  <expr>_talk|<expr>_idle → <expr> → neutral_talk|neutral_idle → neutral
 * → a flat placeholder face. The bank is listed in src/sync/skit-assets.json (scripts/build_skit.py --scan-assets).
 */
export const pickClip = (assets: SkitAssetsJson, who: Speaker, expr: Expression, talking: boolean, cast?: CastMember): ClipRef | null => {
	const bank = assets.characters[who];
	if (!bank) return null;
	const state = talking ? 'talk' : 'idle';
	const alias = (e: Expression) => cast?.clips?.[e]?.toLowerCase();
	const names = (e: Expression) => {
		const a = alias(e);
		return [...(a ? [`${a}_${state}`, a] : []), `${e}_${state}`, e];
	};
	for (const k of [...names(expr), ...names('neutral')]) if (bank[k]) return bank[k];
	return null;
};

/** True when the character has any still or clip in the bank (else close-ups of them are cut to the board). */
export const hasArt = (assets: SkitAssetsJson, who: Speaker): boolean => Object.keys(assets.characters[who] ?? {}).length > 0;

const DEFAULT_ROLE: Record<Speaker, Role> = {host: 'safe', learner: 'data', mascot: 'attack'};
export const castColor = (who: Speaker, cast?: CastMember): string => ROLE_COLOR[cast?.role ?? DEFAULT_ROLE[who]];

/** 0..1 mouth opening from the word timings of the turn being spoken (0 when silent). */
const mouthOpen = (frame: number, turn: TimedTurn | null): number => {
	if (!turn) return 0;
	const w = turn.words.find((x) => frame >= x.from && frame < x.to);
	if (!w) return 0;
	return 0.25 + 0.75 * Math.abs(Math.sin(((frame - w.from) / 3.2) * Math.PI * 0.5 + w.text.length));
};

/** Code-drawn 2D stand-in for a missing clip: flat face with the five expressions. Not meant to ship. */
const PlaceholderFace: React.FC<{who: Speaker; cast?: CastMember; expr: Expression; open: number; size: number}> = ({who, cast, expr, open, size}) => {
	const frame = useCurrentFrame();
	const c = castColor(who, cast);
	const bot = (cast?.shape ?? (who === 'mascot' ? 'bot' : 'person')) === 'bot';
	const blinkClosed = frame % 97 < 3;
	const eyeY = 210;
	const eyes = (() => {
		if (expr === 'surprised') return [<circle key="l" cx={160} cy={eyeY} r={26} fill={COLORS.bg} />, <circle key="r" cx={340} cy={eyeY} r={26} fill={COLORS.bg} />];
		if (expr === 'deadpan' || blinkClosed)
			return [<rect key="l" x={128} y={eyeY - 4} width={64} height={10} rx={5} fill={COLORS.bg} />, <rect key="r" x={308} y={eyeY - 4} width={64} height={10} rx={5} fill={COLORS.bg} />];
		if (expr === 'blush')
			return [
				<path key="l" d={`M130 ${eyeY + 8} Q160 ${eyeY - 22} 190 ${eyeY + 8}`} stroke={COLORS.bg} strokeWidth={10} fill="none" strokeLinecap="round" />,
				<path key="r" d={`M310 ${eyeY + 8} Q340 ${eyeY - 22} 370 ${eyeY + 8}`} stroke={COLORS.bg} strokeWidth={10} fill="none" strokeLinecap="round" />,
			];
		return [<circle key="l" cx={160} cy={eyeY} r={17} fill={COLORS.bg} />, <circle key="r" cx={340} cy={eyeY} r={17} fill={COLORS.bg} />];
	})();
	const brows =
		expr === 'surprised' ? (
			<>
				<rect x={125} y={140} width={70} height={10} rx={5} fill={COLORS.bg} transform="rotate(-8 160 145)" />
				<rect x={305} y={140} width={70} height={10} rx={5} fill={COLORS.bg} transform="rotate(8 340 145)" />
			</>
		) : expr === 'deadpan' ? (
			<>
				<rect x={125} y={172} width={70} height={9} rx={4} fill={COLORS.bg} />
				<rect x={305} y={172} width={70} height={9} rx={4} fill={COLORS.bg} />
			</>
		) : null;
	const mouthW = expr === 'surprised' ? 60 : 110;
	const mouthH = 8 + open * (expr === 'surprised' ? 70 : 46);
	const smile = expr === 'neutral' || expr === 'pointing' || expr === 'blush';
	return (
		<svg width={size} height={size * 1.25} viewBox="0 0 500 625" style={{overflow: 'visible'}}>
			{/* body */}
			<path d="M60 1300 L60 560 Q60 430 250 430 Q440 430 440 560 L440 1300 Z" fill={alpha(c, 0.85)} />
			{expr === 'pointing' ? (
				<g transform={`rotate(${-8 * wave(frame, 40)} 390 500)`}>
					<path d="M390 500 L470 330" stroke={alpha(c, 0.95)} strokeWidth={46} strokeLinecap="round" />
					<circle cx={475} cy={318} r={30} fill={COLORS.paper} />
				</g>
			) : null}
			{/* head */}
			{bot ? (
				<>
					<line x1={250} y1={60} x2={250} y2={0} stroke={c} strokeWidth={12} />
					<circle cx={250} cy={-6} r={18} fill={COLORS.attack} opacity={0.6 + 0.4 * wave(frame, 24)} />
					<rect x={70} y={60} width={360} height={340} rx={70} fill={c} />
					<rect x={100} y={150} width={300} height={130} rx={40} fill={alpha(COLORS.bg, 0.25)} />
				</>
			) : (
				<>
					<circle cx={250} cy={230} r={185} fill={c} />
					<path d="M80 170 Q120 40 250 45 Q390 40 425 175 Q330 110 250 120 Q160 110 80 170 Z" fill={alpha(COLORS.bg, 0.55)} />
				</>
			)}
			{brows}
			{eyes}
			{expr === 'blush' ? (
				<>
					<ellipse cx={130} cy={275} rx={34} ry={18} fill="#FF7A9C" opacity={0.75} />
					<ellipse cx={370} cy={275} rx={34} ry={18} fill="#FF7A9C" opacity={0.75} />
				</>
			) : null}
			{/* mouth */}
			{open > 0 || expr === 'surprised' ? (
				<ellipse cx={250} cy={320} rx={mouthW / 2} ry={Math.max(mouthH, expr === 'surprised' ? 26 : 8) / 2} fill={COLORS.bg} />
			) : smile ? (
				<path d="M195 305 Q250 350 305 305" stroke={COLORS.bg} strokeWidth={12} fill="none" strokeLinecap="round" />
			) : (
				<rect x={200} y={312} width={100} height={11} rx={5} fill={COLORS.bg} />
			)}
		</svg>
	);
};

/**
 * A character in a frame of `width`×`height`. `turn` is the turn they are speaking (null = listening),
 * which drives talk vs idle clips and the placeholder's mouth.
 */
export const Character: React.FC<{
	who: Speaker;
	cast?: CastMember;
	expr: Expression;
	turn: TimedTurn | null;
	assets: SkitAssetsJson;
	width: number;
	height: number;
	/** Close shots fill the frame; cards show the face (name-badge avatar). */
	framing: 'close' | 'card';
	showMissing?: boolean;
}> = ({who, cast, expr, turn, assets, width, height, framing, showMissing = false}) => {
	const frame = useCurrentFrame();
	const talking = !!turn && frame >= turn.speechFrom && frame < turn.speechTo;
	const clip = pickClip(assets, who, expr, talking, cast);
	const c = castColor(who, cast);

	if (clip?.kind === 'image') {
		// Stills are full-body character art on a transparent canvas (see SKIT_ASSETS.md). build_skit.py
		// records the figure's and head's boxes, so every pose is framed on the face whatever its offset.
		const [iw, ih] = clip.size ?? [2048, 2048];
		const box = clip.bbox ?? [iw * 0.25, ih * 0.09, iw * 0.75, ih * 0.94];
		const head = clip.head ?? [iw * 0.4, box[1], iw * 0.6, box[1] + (box[3] - box[1]) * 0.18];
		const headCx = (head[0] + head[2]) / 2;
		let scale: number;
		let left: number;
		let top: number;
		if (framing === 'close') {
			// Wide close-up: head top at 21 % of the frame, figure down to about the knees, and the whole
			// figure (hands, pointing arms) kept PAD px inside the frame edges.
			const PAD = 60;
			const bw = box[2] - box[0];
			scale = Math.min((height * 0.36) / ((box[3] - box[1]) * 0.5), (width - 2 * PAD) / bw);
			left = width * 0.5 - headCx * scale;
			const x1 = left + box[0] * scale;
			const x2 = left + box[2] * scale;
			if (x2 > width - PAD) left -= x2 - (width - PAD);
			else if (x1 < PAD) left += PAD - x1;
			top = height * 0.21 - box[1] * scale;
		} else {
			// avatar / card: the head fills the frame
			scale = (height * 0.8) / (head[3] - head[1]);
			left = width * 0.5 - headCx * scale;
			top = height * 0.1 - head[1] * scale;
		}
		const idle = Math.sin(frame / 24 + who.length) * (framing === 'close' ? 6 : 0);
		const open = talking ? mouthOpen(frame, turn) : 0;
		return (
			<div style={{width, height, position: 'relative', overflow: 'hidden', background: framing === 'card' ? `linear-gradient(180deg, ${alpha(c, 0.35)}, ${alpha(COLORS.panel, 0.95)})` : 'transparent'}}>
				<Img
					src={staticFile(clip.src)}
					style={{
						position: 'absolute',
						left,
						top: top + idle,
						width: iw * scale,
						height: ih * scale,
						// still art can't lip-sync: a small squash-and-stretch on each spoken word sells the talking
						transform: framing === 'close' ? `scale(${1 + 0.012 * open}, ${1 - 0.008 * open})` : undefined,
						transformOrigin: '50% 100%',
						filter: framing === 'close' ? `drop-shadow(0 30px 40px rgba(0,0,0,0.55))` : 'none',
					}}
				/>
				{framing === 'close' ? <div style={{position: 'absolute', inset: 0, background: `linear-gradient(180deg, transparent 58%, ${alpha(COLORS.bg, 0.92)} 90%)`}} /> : null}
			</div>
		);
	}

	if (clip) {
		const style: React.CSSProperties = {width, height, objectFit: 'cover', objectPosition: framing === 'card' ? '50% 18%' : '50% 30%'};
		const loopFrames = Math.max(1, clip.frames ?? 90);
		return (
			<div style={{width, height, overflow: 'hidden', position: 'relative'}}>
				<Loop durationInFrames={loopFrames} layout="none">
					<OffthreadVideo src={staticFile(clip.src)} muted transparent={/\.(webm|mov)$/i.test(clip.src)} style={style} />
				</Loop>
			</div>
		);
	}

	// Placeholder card: flat face, gentle idle bob, mouth driven by the word timings.
	const open = talking ? mouthOpen(frame, turn) : 0;
	const bob = Math.sin(frame / 22 + who.length) * (framing === 'close' ? 8 : 4) + (talking ? -4 * open : 0);
	const faceSize = framing === 'close' ? width * 0.78 : width * 0.82;
	return (
		<div
			style={{
				width,
				height,
				position: 'relative',
				overflow: 'hidden',
				background: framing === 'card' ? `linear-gradient(180deg, ${alpha(c, 0.18)}, ${alpha(COLORS.panel, 0.95)})` : 'transparent',
				display: 'flex',
				alignItems: framing === 'card' ? 'flex-end' : 'flex-start',
				justifyContent: 'center',
			}}
		>
			{/* close: head centre ≈ 40 % down the frame, clear of the caption zone */}
			<div style={{transform: `translateY(${bob + (framing === 'card' ? faceSize * 0.12 : height * 0.4 - faceSize * 0.46)}px)`}}>
				<PlaceholderFace who={who} cast={cast} expr={expr} open={open} size={faceSize} />
			</div>
			{showMissing ? (
				<div style={{position: 'absolute', top: 12, left: 12, fontFamily: MONO, fontSize: 22, color: COLORS.attack, background: alpha(COLORS.bg, 0.8), padding: '4px 10px', borderRadius: 8}}>
					missing: skit/{who}/{expr}_{talking ? 'talk' : 'idle'}
				</div>
			) : null}
			{/* subtle fade at the bottom of close shots so captions stay readable */}
			{framing === 'close' ? <div style={{position: 'absolute', inset: 0, background: `linear-gradient(180deg, transparent 55%, ${alpha(COLORS.bg, 0.9)} 92%)`}} /> : null}
		</div>
	);
};
