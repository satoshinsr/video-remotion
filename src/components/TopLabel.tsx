import React from 'react';
import {useCurrentFrame} from 'remotion';
import {blink, EASE_OUT, ip} from '../anim';
import {alpha, MONO, Role, ROLE_COLOR, SAFE, SAFE_RECT, TYPE} from '../theme';

/**
 * Beat headline pinned to the top of the safe zone (y ≥ 180).
 * Typewriter reveal + blinking block caret + underline sweep. No beat counter,
 * so frames are viewer-ready. `index`/`total` are kept for API compatibility.
 */
export const TopLabel: React.FC<{
	text: string;
	index: number;
	total?: number;
	role?: Role;
	start?: number;
}> = ({text, index, total = 18, role = 'safe', start = 2}) => {
	const f = useCurrentFrame();
	const c = ROLE_COLOR[role];
	const chars = Math.floor(ip(f, [start, start + text.length / 1.6], [0, text.length]));
	const typing = chars < text.length;
	const bar = ip(f, [start, start + 18], [0, 1], EASE_OUT);

	return (
		<div
			style={{
				position: 'absolute',
				left: SAFE_RECT.x,
				top: SAFE.top + 6,
				width: SAFE_RECT.w,
				fontFamily: MONO,
			}}
		>
			<div
				style={{
					fontSize: TYPE.title,
					fontWeight: 800,
					color: c,
					lineHeight: 1.15,
										whiteSpace: 'nowrap',
					textShadow: `0 0 18px ${alpha(c, 0.55)}`,
				}}
			>
				{text.slice(0, chars)}
				<span style={{opacity: typing || blink(f, 20) ? 1 : 0}}>▌</span>
			</div>
			<div
				style={{
					marginTop: 10,
					height: 4,
					width: `${bar * 100}%`,
					background: `linear-gradient(90deg, ${c}, ${alpha(c, 0)})`,
				}}
			/>
		</div>
	);
};
