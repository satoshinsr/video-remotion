import React from 'react';
import {ip} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {Icon, IconName} from '../components/Icons';
import {NodeCard} from '../components/NodeCard';
import {alpha, COLORS, MONO, Role, ROLE_COLOR, TYPE} from '../theme';
import {useBeat} from '../timeline';

/** 12 Real research demo — clean flow panel: post → hidden line → inbox → code leaking out. */
export const Beat12: React.FC = () => {
	const {f, at} = useBeat(12);
	const steps: {y: number; role: Role; icon: IconName; text: string; at: number}[] = [
		// Anchor step is on screen from the start of the beat (no empty panel while "This isn't just theory" is spoken).
		{y: 500, role: 'paper', icon: 'upvote', text: 'SOCIAL POST', at: Math.min(at('post'), 2)},
		{y: 760, role: 'attack', icon: 'alert', text: 'HIDDEN LINE', at: at('hidden')},
		{y: 1020, role: 'safe', icon: 'mail', text: 'YOUR INBOX', at: at('inbox')},
		{y: 1280, role: 'data', icon: 'key', text: 'CODE LEAKS', at: at('leak')},
	];
	const leak = at('leak');

	return (
		<>
			<div
				style={{
					position: 'absolute',
					left: 100,
					top: 390,
					width: 790,
					height: 1000,
					borderRadius: 26,
					border: `3px solid ${alpha(COLORS.safe, 0.3)}`,
					background: alpha(COLORS.panel, 0.5),
					opacity: ip(f, [0, 8], [0, 1]),
				}}
			/>
			{steps.map((s, i) => (
				<React.Fragment key={s.text}>
					{i > 0 ? (
						<AnimatedArrow
							from={[495, steps[i - 1].y + 80]}
							to={[495, s.y - 80]}
							role={s.role === 'safe' ? 'attack' : s.role}
							variant="pulse"
							start={s.at - 8}
							duration={8}
							width={6}
						/>
					) : null}
					<NodeCard x={495} y={s.y} w={640} h={150} role={s.role} enter={s.at}>
						<div style={{display: 'flex', alignItems: 'center', gap: 30, fontFamily: MONO, fontSize: TYPE.body, fontWeight: 800, color: ROLE_COLOR[s.role]}}>
							<Icon name={s.icon} size={76} color={ROLE_COLOR[s.role]} stroke={2} />
							<span>{s.text}</span>
						</div>
					</NodeCard>
				</React.Fragment>
			))}
			{[0, 1, 2, 3, 4].map((i) => {
				const t = ip(f, [leak + 10 + i * 5, leak + 34 + i * 5], [0, 1]);
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: 815 + t * 160,
							top: 1260 + (i - 2) * 16 + t * (i - 2) * 22,
							width: 22,
							height: 22,
							borderRadius: 11,
							background: COLORS.data,
							boxShadow: `0 0 14px ${COLORS.data}`,
							opacity: t > 0 && t < 1 ? 1 - t * 0.7 : 0,
						}}
					/>
				);
			})}
		</>
	);
};
