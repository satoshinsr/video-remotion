import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {EASE_IN_OUT, EASE_OUT, ip} from '../anim';
import {COLORS, HEIGHT, MONO, Role, ROLE_COLOR, TYPE, WIDTH} from '../theme';
import {ICON_PATHS, IconName} from './Icons';

type Pt = readonly [number, number];

export type ArrowPacket = {
	/** Local frame the packet leaves `from`. */
	at: number;
	/** Frames to travel the full path. */
	duration?: number;
	label?: string;
	icon?: IconName;
	color?: string;
	/** Keep the packet parked at the end after arrival. */
	stay?: boolean;
};

export type AnimatedArrowProps = {
	from: Pt;
	to: Pt;
	/** Perpendicular offset of the curve's control point (px). 0 = straight. */
	bend?: number;
	role?: Role;
	color?: string;
	variant?: 'solid' | 'dashed' | 'pulse';
	/** Local frame the line starts drawing. */
	start?: number;
	/** Frames to draw the full line. */
	duration?: number;
	width?: number;
	head?: boolean;
	opacity?: number;
	packets?: ArrowPacket[];
};

const qPoint = (p0: Pt, c: Pt, p2: Pt, t: number): [number, number] => {
	const u = 1 - t;
	return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]];
};
const qTangent = (p0: Pt, c: Pt, p2: Pt, t: number): [number, number] => [
	2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p2[0] - c[0]),
	2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p2[1] - c[1]),
];

/**
 * Animated connector drawn on a full-canvas SVG layer. Draws on from `start`,
 * shows an arrowhead at the drawing tip, and can carry labelled packets.
 */
export const AnimatedArrow: React.FC<AnimatedArrowProps> = ({
	from,
	to,
	bend = 0,
	role = 'safe',
	color,
	variant = 'solid',
	start = 0,
	duration = 18,
	width = 6,
	head = true,
	opacity = 1,
	packets = [],
}) => {
	const f = useCurrentFrame();
	const id = useId().replace(/:/g, '');
	const c = color ?? ROLE_COLOR[role];

	const dx = to[0] - from[0];
	const dy = to[1] - from[1];
	const len0 = Math.hypot(dx, dy) || 1;
	const ctrl: Pt = [(from[0] + to[0]) / 2 + (-dy / len0) * bend, (from[1] + to[1]) / 2 + (dx / len0) * bend];

	// Arc length by sampling (quadratic curves have no cheap closed form).
	let length = 0;
	let prev = qPoint(from, ctrl, to, 0);
	for (let i = 1; i <= 40; i++) {
		const p = qPoint(from, ctrl, to, i / 40);
		length += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
		prev = p;
	}

	const progress = ip(f, [start, start + duration], [0, 1], EASE_OUT);
	if (progress <= 0 || opacity <= 0) return null;

	const d = `M ${from[0]} ${from[1]} Q ${ctrl[0]} ${ctrl[1]} ${to[0]} ${to[1]}`;
	const reveal = {strokeDasharray: `${length} ${length}`, strokeDashoffset: length * (1 - progress)};

	const tip = qPoint(from, ctrl, to, progress);
	const tan = qTangent(from, ctrl, to, Math.max(progress, 0.01));
	const angle = (Math.atan2(tan[1], tan[0]) * 180) / Math.PI;
	const hs = width * 3.2;

	const dashPattern = variant === 'pulse' ? '6 22' : '22 16';
	const dashMove = variant === 'pulse' ? -f * 3 : -f * 1.2;

	return (
		<AbsoluteFill style={{pointerEvents: 'none', opacity}}>
			<svg width={WIDTH} height={HEIGHT} style={{overflow: 'visible', filter: `drop-shadow(0 0 10px ${c})`}}>
				{variant === 'solid' ? (
					<path d={d} fill="none" stroke={c} strokeWidth={width} strokeLinecap="round" style={reveal} />
				) : (
					<>
						<defs>
							<mask id={`m${id}`} maskUnits="userSpaceOnUse" x={0} y={0} width={WIDTH} height={HEIGHT}>
								<path d={d} fill="none" stroke="#fff" strokeWidth={width + 8} style={reveal} />
							</mask>
						</defs>
						<g mask={`url(#m${id})`}>
							<path d={d} fill="none" stroke={c} strokeOpacity={0.22} strokeWidth={width} />
							<path
								d={d}
								fill="none"
								stroke={c}
								strokeWidth={width}
								strokeLinecap="round"
								strokeDasharray={dashPattern}
								strokeDashoffset={dashMove}
							/>
						</g>
					</>
				)}
				{head ? (
					<polygon
						points={`${hs},0 ${-hs},${hs * 0.8} ${-hs * 0.55},0 ${-hs},${-hs * 0.8}`}
						fill={c}
						transform={`translate(${tip[0]} ${tip[1]}) rotate(${angle})`}
					/>
				) : null}
				{packets.map((pk, i) => (
					<Packet key={i} f={f} pk={pk} from={from} ctrl={ctrl} to={to} fallbackColor={COLORS.data} />
				))}
			</svg>
		</AbsoluteFill>
	);
};

const Packet: React.FC<{f: number; pk: ArrowPacket; from: Pt; ctrl: Pt; to: Pt; fallbackColor: string}> = ({
	f,
	pk,
	from,
	ctrl,
	to,
	fallbackColor,
}) => {
	const dur = pk.duration ?? 24;
	if (f < pk.at) return null;
	if (!pk.stay && f > pk.at + dur + 6) return null;
	const t = ip(f, [pk.at, pk.at + dur], [0, 1], EASE_IN_OUT);
	const fade = pk.stay ? 1 : ip(f, [pk.at + dur, pk.at + dur + 6], [1, 0]);
	const [x, y] = qPoint(from, ctrl, to, t);
	const c = pk.color ?? fallbackColor;
	const fs = TYPE.min;
	const textW = pk.label ? pk.label.length * fs * 0.6 : 0;
	const iconW = pk.icon ? 44 : 0;
	const gap = pk.label && pk.icon ? 10 : 0;
	const w = textW + iconW + gap + 36;
	const h = 64;
	return (
		<g transform={`translate(${x - w / 2} ${y - h / 2})`} opacity={fade}>
			<rect width={w} height={h} rx={14} fill={COLORS.bg} stroke={c} strokeWidth={4} />
			{pk.icon ? (
				<svg
					x={18}
					y={(h - 44) / 2}
					width={44}
					height={44}
					viewBox="0 0 24 24"
					fill="none"
					stroke={c}
					strokeWidth={2}
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					{ICON_PATHS[pk.icon]}
				</svg>
			) : null}
			{pk.label ? (
				<text
					x={18 + iconW + gap}
					y={h / 2 + fs * 0.36}
					fill={c}
					fontFamily={MONO}
					fontWeight={700}
					fontSize={fs}
				>
					{pk.label}
				</text>
			) : null}
		</g>
	);
};
