import React from 'react';
import {ip, wave} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {Icon} from '../components/Icons';
import {NodeCard} from '../components/NodeCard';
import {Chip, ShieldRow} from '../components/Primitives';
import {COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

/** 16 Approve first — shield 3; the agent's arrow stops at an "Approve?" gate with a human check. */
export const Beat16: React.FC = () => {
	const {f, at} = useBeat(16);
	const third = at('third');
	const actions = at('actions');
	const gateGlow = 0.8 + 0.8 * wave(f, 14);

	return (
		<>
			<ShieldRow lit={2} lightAt={third} />
			<NodeCard x={495} y={720} w={200} h={160} role="safe" img="agent" enter={4} />
			<AnimatedArrow from={[495, 810]} to={[495, 950]} role="safe" start={12} duration={16} width={7} />

			<NodeCard x={495} y={1060} w={560} h={190} role="data" enter={14} glow={gateGlow}>
				<div style={{display: 'flex', alignItems: 'center', gap: 30, fontFamily: MONO, fontSize: TYPE.title, fontWeight: 800, color: COLORS.data}}>
					<Icon name="humanCheck" size={100} color={COLORS.data} stroke={2} />
					<span>APPROVE?</span>
				</div>
			</NodeCard>

			{[
				{x: 250, text: 'LOG IN'},
				{x: 495, text: 'PAY'},
				{x: 740, text: 'SEND'},
			].map((a, i) => (
				<Chip key={a.text} x={a.x} y={1330} text={a.text} role="data" enter={actions + i * 18} />
			))}
			<div
				style={{
					position: 'absolute',
					left: 0,
					width: 990,
					top: 1420,
					textAlign: 'center',
					fontFamily: MONO,
					fontSize: TYPE.min,
					color: COLORS.data,
					opacity: ip(f, [actions + 40, actions + 48], [0, 1]),
				}}
			>
				waiting for you…
			</div>
		</>
	);
};
