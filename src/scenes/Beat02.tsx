import React from 'react';
import {interpolateColors} from 'remotion';
import {EASE_IN_OUT, ip} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard} from '../components/NodeCard';
import {Chip} from '../components/Primitives';
import {alpha, COLORS, TYPE} from '../theme';
import {useBeat} from '../timeline';

const NOTES = [250, 495, 740];
const NOTE_Y = 820;

/** 02 Obeys any note — assistant walks past three notes; the "official" one glows amber. */
export const Beat02: React.FC = () => {
	const {f, at, dur} = useBeat(2);
	const obey = at('obey');
	const ax =
		f < obey + 20
			? ip(f, [8, obey - 4], [170, 495], EASE_IN_OUT)
			: ip(f, [obey + 20, dur - 4], [495, 820], EASE_IN_OUT);
	const assistColor = interpolateColors(f, [obey + 4, obey + 14], [COLORS.safe, COLORS.data]);

	return (
		<>
			<div
				style={{
					position: 'absolute',
					left: 100,
					top: 420,
					width: 790,
					height: 1060,
					border: `3px dashed ${alpha(COLORS.safe, 0.25)}`,
					borderRadius: 26,
				}}
			/>
			<div style={{position: 'absolute', left: 130, top: 440, fontSize: TYPE.min, color: alpha(COLORS.safe, 0.5)}}>
				BUILDING
			</div>

			{NOTES.map((nx, i) => {
				const official = i === 1;
				const near = Math.max(0, 1 - Math.abs(ax - nx) / 110);
				const c = official ? interpolateColors(f, [obey, obey + 8], [COLORS.paper, COLORS.data]) : COLORS.paper;
				return (
					<React.Fragment key={nx}>
						<NodeCard
							x={nx}
							y={NOTE_Y}
							w={150}
							h={175}
							color={c}
							icon="note"
							iconSize={96}
							enter={4 + i * 6}
							pulse={official && f > obey}
							pulseSpeed={4}
							glow={official && f > obey ? 1.8 : 0.6}
						/>
						<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: near * 0.9}}>
							<line x1={nx} y1={NOTE_Y + 95} x2={ax} y2={1160} stroke={COLORS.safe} strokeWidth={4} strokeDasharray="8 12" />
						</svg>
					</React.Fragment>
				);
			})}

			<Chip x={495} y={640} text="OFFICIAL" role="data" enter={obey + 2} />
			<AnimatedArrow from={[495, 915]} to={[495, 1150]} role="data" start={obey + 4} duration={10} opacity={ip(f, [obey + 22, obey + 34], [1, 0])} />

			<NodeCard x={ax} y={1250} w={180} h={180} circle color={assistColor} img="agent" label="ASSISTANT" enter={6} />
			<Chip x={495} y={1440} text="OBEYS IT" role="data" filled enter={obey + 12} />
		</>
	);
};
