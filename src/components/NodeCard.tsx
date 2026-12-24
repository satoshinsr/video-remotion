import React from 'react';
import {Img, spring, useCurrentFrame} from 'remotion';
import {PngName, pngSrc} from '../assets';
import {ip, pop} from '../anim';
import {alpha, COLORS, FPS, MONO, Role, ROLE_COLOR, TYPE} from '../theme';
import {Icon, IconName} from './Icons';

export type NodeCardProps = {
	/** Centre x/y on the 1080×1920 canvas. */
	x: number;
	y: number;
	w?: number;
	h?: number;
	role?: Role;
	/** Overrides the role colour (e.g. an interpolated cyan→red). */
	color?: string;
	icon?: IconName;
	iconSize?: number;
	/** Neon PNG from /public rendered inside the card (takes priority over `icon`). */
	img?: PngName;
	/** Image box size in px (default 78% of the card's short side). */
	imgSize?: number;
	imgOpacity?: number;
	label?: string;
	labelPos?: 'below' | 'above' | 'right' | 'inside';
	labelColor?: string;
	/** Local frame at which the card springs in. Use a negative value to be visible on frame 0. */
	enter?: number;
	pulse?: boolean;
	pulseSpeed?: number;
	circle?: boolean;
	dashed?: boolean;
	opacity?: number;
	scale?: number;
	fill?: string;
	glow?: number;
	/** Springier entrance that overshoots (~10 %) and settles, like a hand-keyed pop. */
	overshoot?: boolean;
	children?: React.ReactNode;
	style?: React.CSSProperties;
};

export const NodeCard: React.FC<NodeCardProps> = ({
	x,
	y,
	w = 200,
	h = 160,
	role = 'safe',
	color,
	icon,
	iconSize,
	img,
	imgSize,
	imgOpacity = 1,
	label,
	labelPos = 'below',
	labelColor,
	enter = 0,
	pulse = false,
	pulseSpeed = 7,
	circle = false,
	dashed = false,
	opacity = 1,
	scale = 1,
	fill,
	glow = 1,
	overshoot = false,
	children,
	style,
}) => {
	const f = useCurrentFrame();
	const c = color ?? ROLE_COLOR[role];
	const s = enter < 0 ? 1 : overshoot ? spring({frame: f - enter, fps: FPS, config: {damping: 10, stiffness: 180, mass: 0.6}}) : pop(f, enter);
	const o = (enter < 0 ? 1 : ip(f, [enter, enter + 6], [0, 1])) * opacity;
	const p = pulse ? 0.5 + 0.5 * Math.sin(f / pulseSpeed) : 0;
	const shadow = `0 0 ${(16 + p * 30) * glow}px ${alpha(toHex(c), 0.35 + p * 0.35)}, inset 0 0 ${18 * glow}px ${alpha(toHex(c), 0.12)}`;

	const labelStyle: React.CSSProperties = {
		position: 'absolute',
		fontFamily: MONO,
		fontSize: TYPE.min,
		fontWeight: 700,
		letterSpacing: 1,
		color: labelColor ?? c,
		whiteSpace: 'nowrap',
		textShadow: `0 0 12px ${alpha(toHex(c), 0.5)}`,
	};
	const labelPlacement: Record<NonNullable<NodeCardProps['labelPos']>, React.CSSProperties> = {
		below: {top: h + 14, left: '50%', transform: 'translateX(-50%)'},
		above: {bottom: h + 14, left: '50%', transform: 'translateX(-50%)'},
		right: {left: w + 22, top: '50%', transform: 'translateY(-50%)'},
		inside: {left: '50%', bottom: 14, transform: 'translateX(-50%)'},
	};

	return (
		<div
			style={{
				position: 'absolute',
				left: x - w / 2,
				top: y - h / 2,
				width: w,
				height: h,
				opacity: o,
				transform: `scale(${(overshoot ? 0.45 + 0.55 * s : 0.6 + 0.4 * s) * scale})`,
				...style,
			}}
		>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					borderRadius: circle ? '50%' : 22,
					border: `4px ${dashed ? 'dashed' : 'solid'} ${c}`,
					background: fill ?? alpha(COLORS.panel, 0.92),
					boxShadow: shadow,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					overflow: 'hidden',
				}}
			>
				{img ? (
					<PngIcon name={img} size={imgSize ?? Math.min(w, h) * 0.95} opacity={imgOpacity} />
				) : icon ? (
					<Icon name={icon} size={iconSize ?? Math.min(w, h) * 0.55} color={c} />
				) : null}
				{children}
			</div>
			{label ? <div style={{...labelStyle, ...labelPlacement[labelPos]}}>{label}</div> : null}
		</div>
	);
};

/** interpolateColors returns rgb()/rgba(); convert back to hex so alpha() works. */
export const toHex = (c: string): string => {
	if (c.startsWith('#')) return c;
	const m = c.match(/rgba?\(([^)]+)\)/);
	if (!m) return COLORS.safe;
	const [r, g, b] = m[1].split(',').map((v) => Math.round(parseFloat(v)));
	return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

/** A neon PNG icon from /public, centred in its box. Use inside NodeCard or absolutely positioned. */
export const PngIcon: React.FC<{name: PngName; size: number; opacity?: number; style?: React.CSSProperties}> = ({
	name,
	size,
	opacity = 1,
	style,
}) => (
	<Img
		src={pngSrc(name)}
		style={{width: size, height: size, objectFit: 'contain', opacity, display: 'block', flexShrink: 0, ...style}}
	/>
);
