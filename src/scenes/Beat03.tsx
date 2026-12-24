import React from 'react';
import {EASE_IN_OUT, ip} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const BAR = {x: 110, y: 930, w: 770, h: 150};

/** 03 One text stream — "You" + "Page" blocks slide together into one bar feeding the agent. */
export const Beat03: React.FC = () => {
	const {f, at} = useBeat(3);
	const s = at('stream');
	const m = at('merge');
	const t = ip(f, [s, m], [0, 1], EASE_IN_OUT);
	const merged = ip(f, [m, m + 8], [0, 1]);

	const youX = 270 + (302 - 270) * t;
	const pageX = 720 + (687 - 720) * t;
	const by = 700 + (1005 - 700) * t;
	const bw = 360 + 25 * t;

	const scroll = (f - m) * 6;
	const unit = (
		<>
			<span style={{color: COLORS.safe}}>book a table </span>
			<span style={{color: COLORS.paper}}>menu, reviews, </span>
			<span style={{color: COLORS.paper}}>opening hours </span>
		</>
	);

	return (
		<>
			<NodeCard x={youX} y={by} w={bw} h={150} role="safe" label="YOU" labelPos="above" enter={4} opacity={1 - merged}>
				<span style={{fontSize: TYPE.min, color: COLORS.safe, fontWeight: 700}}>book a table</span>
			</NodeCard>
			<NodeCard x={pageX} y={by} w={bw} h={150} role="paper" label="PAGE" labelPos="above" enter={10} opacity={1 - merged}>
				<span style={{fontSize: TYPE.min, color: COLORS.paper, fontWeight: 700}}>menu, reviews</span>
			</NodeCard>

			<div
				style={{
					position: 'absolute',
					left: BAR.x,
					top: BAR.y,
					width: BAR.w,
					height: BAR.h,
					opacity: merged,
					borderRadius: 22,
					border: `4px solid ${COLORS.paper}`,
					background: `linear-gradient(90deg, ${alpha(COLORS.safe, 0.14)}, ${alpha(COLORS.paper, 0.08)})`,
					boxShadow: `0 0 30px ${alpha(COLORS.safe, 0.3)}`,
					overflow: 'hidden',
					display: 'flex',
					alignItems: 'center',
					fontFamily: MONO,
				}}
			>
				<div style={{whiteSpace: 'nowrap', fontSize: TYPE.body, fontWeight: 700, transform: `translateX(${-scroll}px)`}}>
					{unit}
					{unit}
					{unit}
					{unit}
				</div>
			</div>
			<div
				style={{
					position: 'absolute',
					left: BAR.x,
					top: BAR.y + BAR.h + 14,
					width: BAR.w,
					textAlign: 'center',
					fontSize: TYPE.min,
					color: alpha(COLORS.paper, 0.8),
					opacity: merged,
				}}
			>
				no boundary between them
			</div>

			<AnimatedArrow from={[495, 1145]} to={[495, 1270]} variant="pulse" start={m + 8} duration={12} />
			<NodeCard x={495} y={1360} w={200} h={160} role="safe" img="agent" label="AGENT" enter={m + 14} pulse={f > m + 20} />
		</>
	);
};
