import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {blink, EASE_IN_OUT, ip, pop} from '../anim';
import {Beat, SfxCue, SfxName, useVideo} from '../timeline';
import {alpha, COLORS, CX, MONO, Role, ROLE_COLOR, TYPE} from '../theme';
import {Icon} from './Icons';
import {PngIcon} from './NodeCard';
import {TopLabel} from './TopLabel';

/** Camera drift pivots on the middle of the diagram area, so a 4 % push keeps content inside the safe zone. */
const DRIFT_ORIGIN_Y = 900;

/** Wraps every beat: fade in/out + TopLabel. */
export const SceneShell: React.FC<{
	beat: Beat;
	labelRole?: Role;
	/** Slow camera push-in on the diagram over the beat (1.0 → 1 + drift). The title stays still. */
	drift?: number;
	children: React.ReactNode;
}> = ({beat, labelRole = 'safe', drift = 0, children}) => {
	const f = useCurrentFrame();
	const dur = beat.to - beat.from;
	const total = useVideo().beats.length;
	const isLast = beat.id === total;
	// The video's first beat is fully on screen at frame 0 (no fade-in, title already typed): no blank opening frame.
	const first = beat.id === 1;
	const o = Math.min(first ? 1 : ip(f, [0, 6], [0, 1]), ip(f, [dur - (isLast ? 12 : 5), dur], [1, isLast ? 0 : 0.15]));
	return (
		<AbsoluteFill style={{opacity: o}}>
			{drift ? (
				<AbsoluteFill
					style={{
						transform: `scale(${1 + drift * ip(f, [0, dur], [0, 1], EASE_IN_OUT)}) translateY(${-6 * ip(f, [0, dur], [0, 1])}px)`,
						transformOrigin: `${CX}px ${DRIFT_ORIGIN_Y}px`,
					}}
				>
					{children}
				</AbsoluteFill>
			) : (
				children
			)}
			<TopLabel text={beat.title} index={beat.id} total={total} role={labelRole} start={first ? -60 : 2} />
		</AbsoluteFill>
	);
};

/** Absolutely positioned, centred text chip. */
export const Chip: React.FC<{
	x: number;
	y: number;
	text: string;
	role?: Role;
	color?: string;
	enter?: number;
	size?: number;
	filled?: boolean;
	strike?: boolean;
	opacity?: number;
	rotate?: number;
}> = ({x, y, text, role = 'safe', color, enter = 0, size = TYPE.label, filled = false, strike = false, opacity = 1, rotate = 0}) => {
	const f = useCurrentFrame();
	const c = color ?? ROLE_COLOR[role];
	const s = enter < 0 ? 1 : pop(f, enter);
	const o = (enter < 0 ? 1 : ip(f, [enter, enter + 5], [0, 1])) * opacity;
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * s}) rotate(${rotate}deg)`,
				opacity: o,
				fontFamily: MONO,
				fontSize: size,
				fontWeight: 800,
				whiteSpace: 'nowrap',
				padding: '10px 24px',
				borderRadius: 14,
				border: `4px solid ${c}`,
				color: filled ? COLORS.bg : c,
				background: filled ? c : alpha(COLORS.bg, 0.9),
				boxShadow: `0 0 22px ${alpha(c, 0.45)}`,
				textDecoration: strike ? 'line-through' : 'none',
				textDecorationThickness: 5,
			}}
		>
			{text}
		</div>
	);
};

/** Terminal window with typewriter lines. */
export const TerminalCard: React.FC<{
	x: number;
	y: number;
	w: number;
	h: number;
	title: string;
	lines: {text: string; at: number}[];
	role?: Role;
	enter?: number;
}> = ({x, y, w, h, title, lines, role = 'attack', enter = 0}) => {
	const f = useCurrentFrame();
	const c = ROLE_COLOR[role];
	const grow = ip(f, [enter, enter + 12], [0.04, 1]);
	const lastStarted = lines.filter((l) => f >= l.at).length - 1;
	return (
		<div
			style={{
				position: 'absolute',
				left: x - w / 2,
				top: y - h / 2,
				width: w,
				height: h,
				transform: `scaleY(${grow})`,
				opacity: ip(f, [enter, enter + 4], [0, 1]),
				borderRadius: 18,
				border: `4px solid ${c}`,
				background: alpha(COLORS.panel, 0.95),
				boxShadow: `0 0 34px ${alpha(c, 0.35)}`,
				fontFamily: MONO,
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					height: 70,
					background: alpha(c, 0.18),
					borderBottom: `3px solid ${alpha(c, 0.6)}`,
					display: 'flex',
					alignItems: 'center',
					gap: 14,
					padding: '0 24px',
				}}
			>
				<Icon name="terminal" size={42} color={c} />
				<span style={{fontSize: TYPE.min, color: c, fontWeight: 700}}>{title}</span>
			</div>
			<div style={{padding: '26px 30px', display: 'flex', flexDirection: 'column', gap: 22}}>
				{lines.map((l, i) => {
					const n = Math.floor(ip(f, [l.at, l.at + l.text.length / 1.5], [0, l.text.length]));
					if (f < l.at) return null;
					return (
						<div key={i} style={{fontSize: TYPE.body, color: c, fontWeight: 700, whiteSpace: 'nowrap'}}>
							<span style={{opacity: 0.6}}>{'> '}</span>
							{l.text.slice(0, n)}
							{i === lastStarted && blink(f) ? '▌' : ''}
						</div>
					);
				})}
			</div>
		</div>
	);
};

const SHIELD_X = [250, 495, 740];

/** The three-defence shield row shared by beats 14–16. */
export const ShieldRow: React.FC<{lit: number; lightAt: number; y?: number}> = ({lit, lightAt, y = 470}) => {
	const f = useCurrentFrame();
	return (
		<>
			{SHIELD_X.map((x, i) => {
				const isLighting = i === lit;
				const on = i < lit ? 1 : isLighting ? pop(f, lightAt) : 0;
				const c = on > 0.05 ? COLORS.safe : alpha(COLORS.neutral, 0.6);
				const flash = isLighting ? ip(f, [lightAt, lightAt + 6, lightAt + 20], [0, 1, 0]) : 0;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: x - 75,
							top: y - 80,
							width: 150,
							height: 160,
							transform: `scale(${1 + flash * 0.15})`,
							filter: on > 0.05 ? `drop-shadow(0 0 ${14 + flash * 30}px ${COLORS.safe})` : 'none',
						}}
					>
						{on > 0.05 ? (
							<>
								<PngIcon
									name="shieldLock"
									size={160}
									style={{position: 'absolute', left: -5, top: 0, transform: `scale(${on})`}}
								/>
								<div
									style={{
										position: 'absolute',
										right: -14,
										bottom: -6,
										width: 58,
										height: 58,
										borderRadius: 29,
										background: COLORS.bg,
										border: `4px solid ${COLORS.safe}`,
										display: 'flex',
										alignItems: 'center',
										justifyContent: 'center',
										fontFamily: MONO,
										fontWeight: 800,
										fontSize: TYPE.min,
										color: COLORS.safe,
										transform: `scale(${on})`,
									}}
								>
									{i + 1}
								</div>
							</>
						) : (
							<>
								<svg viewBox="0 0 24 24" width={150} height={160} fill="none" style={{position: 'absolute'}}>
									<path
										d="M12 2.5l8 3v6c0 5.2-3.5 8.5-8 10-4.5-1.5-8-4.8-8-10v-6z"
										stroke={c}
										strokeWidth={1.2}
										strokeDasharray="1.6 1.2"
									/>
								</svg>
								<div
									style={{
										position: 'absolute',
										inset: 0,
										display: 'flex',
										alignItems: 'center',
										justifyContent: 'center',
										fontFamily: MONO,
										fontWeight: 800,
										fontSize: 60,
										color: c,
										paddingBottom: 8,
									}}
								>
									{i + 1}
								</div>
							</>
						)}
					</div>
				);
			})}
		</>
	);
};

/**
 * Base SFX level relative to the voiceover (1 = same as the WAV). Kept low so effects
 * sit underneath the narration.
 */
export const SFX_BASE_VOLUME = 0.07;

/** Per-effect trim on top of SFX_BASE_VOLUME. Harsh alert/denied/button sounds are pulled down further. */
const SFX_GAIN: Record<SfxName, number> = {
	blip: 0.7,
	tick: 0.8,
	ping: 0.6,
	whoosh: 1,
	glitch: 0.55,
	alert: 0.4,
	lock: 0.6,
	shatter: 0.5,
};

/** Absolute-positioned SFX cue sheet (see timeline.ts). Files live in public/sfx/. */
export const SfxTrack: React.FC<{cues: SfxCue[]; volume?: number}> = ({cues, volume = SFX_BASE_VOLUME}) => (
	<>
		{cues.map((c, i) => (
			<Sequence key={i} from={c.frame} durationInFrames={30} name={`sfx ${c.sfx}`} layout="none">
				<Audio src={staticFile(`sfx/${c.sfx}.wav`)} volume={volume * SFX_GAIN[c.sfx] * (c.volume ?? 1)} />
			</Sequence>
		))}
	</>
);

/** Small helper to blink an element. */
export const useBlink = (period = 16): boolean => blink(useCurrentFrame(), period);
