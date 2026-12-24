import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {alpha, COLORS, HEIGHT, MONO, SAFE, TYPE, WIDTH} from '../theme';

/**
 * Global background: #0A0E17 + subtle cyan grid (rgba(0,245,212,0.05)),
 * soft vignette and faint scanlines. Children render above the grid.
 */
export const CyberCanvas: React.FC<{
	children?: React.ReactNode;
	showSafeZones?: boolean;
	gridSize?: number;
	/** Opacity of the animated film grain (0 = off). */
	grain?: number;
}> = ({children, showSafeZones = false, gridSize = 60, grain = 0}) => {
	const frame = useCurrentFrame();
	const drift = (frame * 0.35) % gridSize;
	const line = alpha(COLORS.safe, 0.05);

	return (
		<AbsoluteFill style={{backgroundColor: COLORS.bg, fontFamily: MONO, color: COLORS.text, overflow: 'hidden'}}>
			<AbsoluteFill
				style={{
					backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`,
					backgroundSize: `${gridSize}px ${gridSize}px`,
					backgroundPosition: `0px ${drift}px`,
				}}
			/>
			<AbsoluteFill
				style={{
					background: `radial-gradient(ellipse at 46% 46%, ${alpha(COLORS.safe, 0.05)} 0%, transparent 55%), radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.6) 100%)`,
				}}
			/>
			{children}
			<AbsoluteFill
				style={{
					pointerEvents: 'none',
					backgroundImage:
						'repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 4px)',
				}}
			/>
			{grain > 0 ? <Grain opacity={grain} /> : null}
			{showSafeZones ? <SafeZoneOverlay /> : null}
		</AbsoluteFill>
	);
};

/**
 * Animated film grain: fractal noise drawn at half resolution (cheap to render, slightly
 * softer grain) with a new seed every 2 frames, so it shimmers like real footage.
 */
const Grain: React.FC<{opacity: number}> = ({opacity}) => {
	const frame = useCurrentFrame();
	const seed = Math.floor(frame / 2) % 97;
	const id = useId().replace(/:/g, '');
	return (
		<svg
			width={WIDTH / 2}
			height={HEIGHT / 2}
			viewBox={`0 0 ${WIDTH / 2} ${HEIGHT / 2}`}
			style={{position: 'absolute', inset: 0, width: WIDTH, height: HEIGHT, opacity, pointerEvents: 'none', mixBlendMode: 'screen'}}
		>
			<filter id={id} x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" />
				<feColorMatrix type="saturate" values="0" />
			</filter>
			<rect width="100%" height="100%" filter={`url(#${id})`} />
		</svg>
	);
};

/** Debug overlay: tints the Shorts UI margins red and outlines the safe area. */
const SafeZoneOverlay: React.FC = () => {
	const tint = 'rgba(255, 51, 102, 0.18)';
	const strip = (style: React.CSSProperties) => (
		<div style={{position: 'absolute', backgroundColor: tint, ...style}} />
	);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{strip({left: 0, top: 0, width: WIDTH, height: SAFE.top})}
			{strip({left: 0, top: HEIGHT - SAFE.bottom, width: WIDTH, height: SAFE.bottom})}
			{strip({left: 0, top: SAFE.top, width: SAFE.left, height: HEIGHT - SAFE.top - SAFE.bottom})}
			{strip({right: 0, top: SAFE.top, width: SAFE.right, height: HEIGHT - SAFE.top - SAFE.bottom})}
			<div
				style={{
					position: 'absolute',
					left: SAFE.left,
					top: SAFE.top,
					right: SAFE.right,
					bottom: SAFE.bottom,
					border: `3px dashed ${COLORS.attack}`,
				}}
			/>
			<div
				style={{
					position: 'absolute',
					left: SAFE.left,
					top: HEIGHT - SAFE.bottom + 16,
					fontSize: TYPE.min,
					color: COLORS.attack,
				}}
			>
				SAFE ZONE (debug)
			</div>
		</AbsoluteFill>
	);
};
