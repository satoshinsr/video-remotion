import React from 'react';
import {interpolateColors} from 'remotion';
import {ip, pop} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const X = 300;

/** 06 Indirect prompt injection — Attacker → Page → Agent; the user's shield holds, the agent breaches. */
export const Beat06: React.FC = () => {
	const {f, at} = useBeat(6);
	const notYou = at('notYou');
	const hit = at('hitsAgent');
	const agentColor = interpolateColors(f, [hit, hit + 6], [COLORS.safe, COLORS.attack]);
	const shake = f > hit && f < hit + 18 ? Math.sin(f * 3.1) * 10 : 0;
	const shieldFlash = ip(f, [notYou + 16, notYou + 20, notYou + 34], [0, 1, 0]);
	const shieldIn = pop(f, 6);
	const crack = ip(f, [hit, hit + 10], [0, 1]);

	return (
		<>
			<NodeCard x={X} y={440} w={170} h={130} role="attack" img="attacker" label="ATTACKER" labelPos="right" enter={4} />
			<AnimatedArrow from={[X, 515]} to={[X, 625]} role="attack" start={10} duration={10} />
			<NodeCard x={X} y={700} w={170} h={130} role="paper" icon="page" iconSize={84} label="PAGE" labelPos="right" enter={10} />
			<AnimatedArrow from={[X, 775]} to={[X, 885]} role="attack" variant="pulse" start={20} duration={10} />
			<NodeCard
				x={X + shake}
				y={960}
				w={170}
				h={130}
				color={agentColor}
				img={f >= hit ? 'scannerEye' : 'agent'}
				label={f >= hit ? 'AGENT · BREACHED' : 'AGENT'}
				labelPos="right"
				enter={16}
				pulse={f >= hit}
				pulseSpeed={3}
			>
				<svg width={170} height={130} style={{position: 'absolute', inset: 0, opacity: crack}}>
					<path d="M20 10 L60 55 L45 70 L95 120" stroke={COLORS.attack} strokeWidth={5} fill="none" />
					<path d="M150 15 L115 60 L135 75 L100 118" stroke={COLORS.attack} strokeWidth={5} fill="none" />
				</svg>
			</NodeCard>
			<AnimatedArrow from={[X, 1035]} to={[X, 1210]} role="safe" variant="dashed" start={24} duration={12} width={5} />

			{/* user + shield */}
			<div
				style={{
					position: 'absolute',
					left: X - 130,
					top: 1330 - 130,
					width: 260,
					height: 260,
					borderRadius: '50%',
					border: `6px solid ${COLORS.safe}`,
					opacity: shieldIn,
					transform: `scale(${0.7 + 0.3 * shieldIn + shieldFlash * 0.08})`,
					boxShadow: `0 0 ${24 + shieldFlash * 50}px ${alpha(COLORS.safe, 0.6)}, inset 0 0 30px ${alpha(COLORS.safe, 0.25)}`,
				}}
			/>
			<NodeCard x={X} y={1330} w={150} h={150} circle role="safe" img="shieldLock" imgSize={110} enter={6} />
			<div
				style={{
					position: 'absolute',
					left: X + 160,
					top: 1305,
					fontFamily: MONO,
					fontSize: TYPE.min,
					fontWeight: 700,
					color: COLORS.safe,
					whiteSpace: 'nowrap',
				}}
			>
				{f >= notYou + 18 ? 'YOU · INTACT' : 'YOU'}
			</div>

			{/* direct attack bounces off the shield */}
			<AnimatedArrow
				from={[780, 560]}
				to={[X + 150, 1260]}
				bend={-60}
				role="attack"
				variant="dashed"
				start={notYou}
				duration={18}
				opacity={ip(f, [notYou + 20, notYou + 30], [1, 0])}
			/>
		</>
	);
};
