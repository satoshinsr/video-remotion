import React from 'react';
import {blink, ip, pop} from '../anim';
import {Icon} from '../components/Icons';
import {NodeCard} from '../components/NodeCard';
import {Chip} from '../components/Primitives';
import {alpha, COLORS, MONO} from '../theme';
import {useBeat} from '../timeline';

/** 18 Would you? — agent hovers over the bank; cursor blinks with a question mark. */
export const Beat18: React.FC = () => {
	const {f, at} = useBeat(18);
	const q = at('wouldYou');
	const below = at('below');
	const bob = Math.sin(f / 9) * 14;
	const qs = pop(f, q, 9);

	return (
		<>
			<NodeCard x={495} y={1160} w={320} h={230} role="data" img="bankVault" imgSize={210} label="YOUR BANK" enter={2} />
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={495} y1={760 + bob} x2={495} y2={1030} stroke={alpha(COLORS.safe, 0.5)} strokeWidth={4} strokeDasharray="10 14" strokeDashoffset={-f * 2} />
			</svg>
			<NodeCard x={495} y={680 + bob} w={200} h={160} role="safe" img="agent" enter={4} />

			<div style={{position: 'absolute', left: 610, top: 1180, opacity: blink(f, 18) ? 1 : 0.25, filter: `drop-shadow(0 0 10px ${COLORS.paper})`}}>
				<Icon name="cursor" size={90} color={COLORS.paper} stroke={2} />
			</div>
			<div
				style={{
					position: 'absolute',
					left: 690,
					top: 860,
					fontFamily: MONO,
					fontSize: 170,
					fontWeight: 800,
					color: COLORS.data,
					transform: `scale(${qs})`,
					opacity: ip(f, [q, q + 3], [0, 1]) * (blink(f, 24) ? 1 : 0.55),
					textShadow: `0 0 40px ${alpha(COLORS.data, 0.8)}`,
				}}
			>
				?
			</div>
			<Chip x={495} y={1440} text="TELL ME BELOW ↓" role="safe" filled enter={below} />
		</>
	);
};
