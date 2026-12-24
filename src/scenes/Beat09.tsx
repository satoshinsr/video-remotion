import React from 'react';
import {ip} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const TRAVEL = 26;

/** 09 Sent to attacker — code and token packets ride a red arrow into the attacker's form/server. */
export const Beat09: React.FC = () => {
	const {f, at} = useBeat(9);
	const code = at('code');
	const token = at('token');
	const controls = at('controls');

	const field = (top: number, value: string, filledAt: number) => {
		const filled = ip(f, [filledAt, filledAt + 4], [0, 1]);
		return (
			<div
				style={{
					position: 'absolute',
					left: 24,
					top,
					width: 292,
					height: 62,
					borderRadius: 10,
					border: `3px solid ${alpha(COLORS.attack, 0.7)}`,
					display: 'flex',
					alignItems: 'center',
					paddingLeft: 16,
					fontFamily: MONO,
					fontSize: TYPE.min,
					fontWeight: 800,
					color: COLORS.data,
					background: alpha(COLORS.data, 0.12 * filled),
				}}
			>
				<span style={{opacity: filled}}>{value}</span>
			</div>
		);
	};

	return (
		<>
			<NodeCard x={250} y={520} w={200} h={160} role="safe" img="agent" label="AGENT" labelPos="above" enter={-1} color={COLORS.attack} />
			<AnimatedArrow
				from={[300, 610]}
				to={[500, 950]}
				bend={-70}
				role="attack"
				variant="pulse"
				start={4}
				duration={18}
				width={7}
				packets={[
					{at: code, duration: TRAVEL, label: '482913', color: COLORS.data},
					{at: token, duration: TRAVEL, label: 'TOKEN', icon: 'token', color: COLORS.data},
				]}
			/>
			<NodeCard x={680} y={960} w={340} h={200} role="attack" enter={6} label="ATTACKER'S FORM" labelPos="above">
				{field(28, '482913', code + TRAVEL)}
				{field(108, 'TOKEN', token + TRAVEL)}
			</NodeCard>
			<AnimatedArrow from={[680, 1068]} to={[680, 1210]} role="attack" variant="pulse" start={controls - 6} duration={12} width={7} />
			<NodeCard
				x={680}
				y={1300}
				w={220}
				h={160}
				role="attack"
				img="cloudServer"
				imgSize={140}
				label="ATTACKER"
				enter={8}
				pulse={f > controls}
				pulseSpeed={3}
			/>
			<PngIcon name="attacker" size={110} style={{position: 'absolute', left: 760, top: 1170}} />
			<PngIcon name="phishingLogin" size={140} style={{position: 'absolute', left: 360, top: 950}} opacity={ip(f, [6, 12], [0, 1])} />
			<PngIcon name="emailOtp" size={100} style={{position: 'absolute', left: 340, top: 400}} opacity={ip(f, [code - 8, code], [0, 1])} />
		</>
	);
};
