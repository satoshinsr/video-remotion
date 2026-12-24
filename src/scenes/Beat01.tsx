import React from 'react';
import {interpolateColors} from 'remotion';
import {ip} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard} from '../components/NodeCard';
import {alpha, COLORS} from '../theme';
import {useBeat} from '../timeline';

/** 01 Talks vs. Acts — split screen; red webpage already pulsing on frame 1 hooks the agent. */
export const Beat01: React.FC = () => {
	const {f, at} = useBeat(1);
	const agentIn = at('agent');
	const hook = at('webpage');
	const agentColor = interpolateColors(f, [hook + 14, hook + 26], [COLORS.safe, COLORS.attack]);
	const shake = f > hook + 18 && f < hook + 34 ? Math.sin(f * 2.7) * 9 : 0;
	const tools: {x: number; icon: 'browser' | 'mail' | 'cart'; img?: 'browserScan'}[] = [
		{x: 590, icon: 'browser', img: 'browserScan'},
		{x: 720, icon: 'mail'},
		{x: 850, icon: 'cart'},
	];

	return (
		<>
			{/* divider */}
			<div
				style={{
					position: 'absolute',
					left: 455,
					top: 690,
					width: 0,
					height: 700,
					borderLeft: `3px dashed ${alpha(COLORS.neutral, 0.35)}`,
				}}
			/>
			<NodeCard x={495} y={470} w={260} h={150} role="attack" icon="page" iconSize={88} label="WEBPAGE" enter={-1} pulse pulseSpeed={4} />

			<NodeCard x={255} y={900} w={300} h={230} role="neutral" icon="chat" iconSize={120} label="TALKS" enter={0} />

			<NodeCard
				x={720 + shake}
				y={900}
				w={300}
				h={230}
				color={agentColor}
				img="agent"
				imgSize={200}
				label="ACTS"
				enter={agentIn - 6}
				pulse={f > hook + 14}
				pulseSpeed={3}
			/>

			{tools.map((t, i) => (
				<React.Fragment key={t.icon}>
					<AnimatedArrow from={[720, 1085]} to={[t.x, 1225]} start={agentIn + 8 + i * 6} duration={14} width={5} color={agentColor} />
					<NodeCard x={t.x} y={1300} w={110} h={110} color={agentColor} icon={t.icon} iconSize={62} img={t.img} imgSize={100} enter={agentIn + 16 + i * 6} />
				</React.Fragment>
			))}

			<AnimatedArrow from={[630, 470]} to={[720, 770]} bend={-90} role="attack" variant="pulse" start={hook} duration={16} width={7} />
			<div
				style={{
					position: 'absolute',
					inset: 0,
					background: COLORS.attack,
					opacity: ip(f, [hook + 16, hook + 18, hook + 26], [0, 0.12, 0]),
				}}
			/>
		</>
	);
};
