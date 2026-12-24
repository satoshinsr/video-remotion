import React from 'react';
import {ip, pop} from '../anim';
import {Icon} from '../components/Icons';
import {NodeCard} from '../components/NodeCard';
import {Chip} from '../components/Primitives';
import {alpha, COLORS} from '../theme';
import {useBeat} from '../timeline';

const BOX = {x: 150, y: 540, w: 690, h: 720};

/** 17 Helpful, but supervised — agent ("intern") with orbiting keys inside a supervised outline. */
export const Beat17: React.FC = () => {
	const {f, at} = useBeat(17);
	const intern = at('intern');
	const sup = at('supervised');
	const per = 2 * (BOX.w + BOX.h);
	const draw = ip(f, [sup, sup + 24], [0, 1]);

	return (
		<>
			<NodeCard x={495} y={900} w={260} h={220} role="safe" img="agent" enter={4} />
			<Chip x={495} y={712} text="INTERN" role="data" enter={intern + 6} />

			{[0, 1, 2].map((i) => {
				const a = (f / 40 + (i * 2 * Math.PI) / 3) % (2 * Math.PI);
				const s = pop(f, intern + 16 + i * 5);
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: 495 + Math.cos(a) * 260 - 36,
							top: 900 + Math.sin(a) * 200 - 36,
							transform: `scale(${s})`,
							filter: `drop-shadow(0 0 10px ${COLORS.safe})`,
						}}
					>
						<Icon name="key" size={72} color={COLORS.safe} stroke={2.2} />
					</div>
				);
			})}

			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, filter: `drop-shadow(0 0 12px ${COLORS.safe})`}}>
				<rect
					x={BOX.x}
					y={BOX.y}
					width={BOX.w}
					height={BOX.h}
					rx={36}
					fill={alpha(COLORS.safe, 0.04 * draw)}
					stroke={COLORS.safe}
					strokeWidth={6}
					strokeDasharray={`${per} ${per}`}
					strokeDashoffset={per * (1 - draw)}
				/>
			</svg>
			<div style={{position: 'absolute', left: BOX.x + BOX.w - 50, top: BOX.y - 50, transform: `scale(${pop(f, sup + 18)})`, background: COLORS.bg, borderRadius: 50, padding: 10, border: `4px solid ${COLORS.safe}`}}>
				<Icon name="eye" size={64} color={COLORS.safe} stroke={2} />
			</div>
			<Chip x={495} y={BOX.y + BOX.h} text="SUPERVISED" role="safe" filled enter={sup + 14} size={44} />
		</>
	);
};
