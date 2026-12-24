import React from 'react';
import {interpolateColors} from 'remotion';
import {ip, pop} from '../anim';
import {Icon} from '../components/Icons';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const LINE_X = 160;

/** 11 Seconds, not hours — fast timeline: login → password changed → lock snaps onto the user. */
export const Beat11: React.FC = () => {
	const {f, at} = useBeat(11);
	const bots = at('bots');
	const lock = at('lock');
	const moveOn = at('moveOn');
	const secs = ip(f, [6, moveOn], [0, 7.4]);
	const leave = ip(f, [moveOn, moveOn + 24], [0, 1]);
	const lockS = pop(f, lock, 10);
	const userColor = interpolateColors(f, [lock, lock + 6], [COLORS.safe, COLORS.attack]);

	const events = [
		{y: 700, text: 'BOT LOGS IN', at: at('access')},
		{y: 860, text: 'PASSWORD CHANGED', at: at('change')},
		{y: 1020, text: 'YOU: LOCKED OUT', at: lock},
	];

	return (
		<>
			<div style={{position: 'absolute', left: 0, width: 990, top: 360, textAlign: 'center', fontFamily: MONO, fontSize: TYPE.hero, fontWeight: 800, color: COLORS.data, textShadow: `0 0 24px ${alpha(COLORS.data, 0.6)}`}}>
				T+{secs.toFixed(1).padStart(4, '0')}s
			</div>

			{[0, 1, 2].map((i) => (
				<div
					key={i}
					style={{
						position: 'absolute',
						left: 340 + i * 120 + leave * 500,
						top: 480 + Math.sin(f * 0.9 + i) * 6,
						opacity: ip(f, [bots + i * 4, bots + i * 4 + 5], [0, 1]) * (1 - leave),
						filter: `drop-shadow(0 0 10px ${COLORS.attack})`,
					}}
				>
					<Icon name="bot" size={84} color={COLORS.attack} stroke={2} />
				</div>
			))}

			<div style={{position: 'absolute', left: LINE_X - 2, top: 640, width: 4, height: ip(f, [bots, bots + 30], [0, 460]), background: alpha(COLORS.attack, 0.7)}} />
			{events.map((e) => {
				const s = pop(f, e.at);
				return (
					<React.Fragment key={e.text}>
						<div style={{position: 'absolute', left: LINE_X - 16, top: e.y - 16, width: 32, height: 32, borderRadius: 16, background: COLORS.attack, transform: `scale(${s})`, boxShadow: `0 0 16px ${COLORS.attack}`}} />
						<div
							style={{
								position: 'absolute',
								left: 210,
								top: e.y - 54,
								width: 690,
								height: 108,
								borderRadius: 16,
								border: `4px solid ${COLORS.attack}`,
								background: alpha(COLORS.attack, 0.1),
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'space-between',
								padding: '0 26px',
								fontFamily: MONO,
								fontSize: TYPE.label,
								fontWeight: 800,
								color: COLORS.attack,
								opacity: ip(f, [e.at, e.at + 4], [0, 1]),
								transform: `translateX(${(1 - s) * 60}px)`,
							}}
						>
							<span>{e.text}</span>
							<span style={{color: COLORS.data, fontSize: TYPE.min}}>{`${ip(e.at, [6, moveOn], [0, 7.4]).toFixed(1)}s`}</span>
						</div>
					</React.Fragment>
				);
			})}

			<NodeCard x={495} y={1340} w={200} h={160} color={userColor} icon="user" iconSize={92} label="YOU" enter={4} />
			<div
				style={{
					position: 'absolute',
					left: 590,
					top: 1190,
					opacity: ip(f, [lock, lock + 3], [0, 1]),
					transform: `scale(${2.4 - 1.4 * lockS})`,
					filter: `drop-shadow(0 0 16px ${COLORS.attack})`,
				}}
			>
				<PngIcon name="lockShattered" size={150} />
			</div>
		</>
	);
};
