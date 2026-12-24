import React from 'react';
import {interpolateColors} from 'remotion';
import {ip, pop} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {Icon, IconName} from '../components/Icons';
import {NodeCard} from '../components/NodeCard';
import {ShieldRow} from '../components/Primitives';
import {COLORS} from '../theme';
import {useBeat} from '../timeline';

/** 15 Minimal access — shield 2; links to email and bank are cut, the sandbox link stays. */
export const Beat15: React.FC = () => {
	const {f, at} = useBeat(15);
	const second = at('second');
	const links: {x: number; y: number; icon: IconName; img?: 'emailOtp' | 'bankVault'; label: string; cutAt: number | null; bend: number}[] = [
		{x: 220, y: 1230, icon: 'mail', img: 'emailOtp', label: 'EMAIL', cutAt: at('email'), bend: 40},
		{x: 495, y: 1330, icon: 'bank', img: 'bankVault', label: 'BANK', cutAt: at('bank'), bend: 0},
		{x: 770, y: 1230, icon: 'sandbox', label: 'SANDBOX', cutAt: null, bend: -40},
	];

	return (
		<>
			<ShieldRow lit={1} lightAt={second} />
			<NodeCard x={495} y={760} w={200} h={160} role="safe" img="agent" enter={4} />
			<div style={{position: 'absolute', left: 610, top: 660, filter: `drop-shadow(0 0 10px ${COLORS.safe})`}}>
				<Icon name="key" size={70} color={COLORS.safe} stroke={2.2} />
			</div>

			{links.map((l) => {
				const cut = l.cutAt === null ? 0 : ip(f, [l.cutAt, l.cutAt + 8], [0, 1]);
				const c = interpolateColors(cut, [0, 1], [COLORS.safe, COLORS.attack]);
				const mid: [number, number] = [(495 + l.x) / 2, (850 + l.y - 85) / 2];
				return (
					<React.Fragment key={l.label}>
						<AnimatedArrow
							from={[495, 850]}
							to={[l.x, l.y - 90]}
							bend={l.bend}
							color={c}
							variant={l.cutAt === null && f > (links[1].cutAt ?? 0) ? 'pulse' : 'solid'}
							start={8}
							duration={16}
							opacity={1 - 0.75 * ip(f, [(l.cutAt ?? 9999) + 8, (l.cutAt ?? 9999) + 18], [0, 1])}
						/>
						{l.cutAt !== null ? (
							<div
								style={{
									position: 'absolute',
									left: mid[0] - 40,
									top: mid[1] - 40,
									transform: `scale(${pop(f, l.cutAt)})`,
									opacity: ip(f, [l.cutAt, l.cutAt + 3], [0, 1]),
									filter: `drop-shadow(0 0 12px ${COLORS.attack})`,
								}}
							>
								<Icon name="x" size={80} color={COLORS.attack} stroke={3.2} />
							</div>
						) : null}
						<NodeCard
							x={l.x}
							y={l.y}
							w={170}
							h={150}
							color={l.cutAt === null ? COLORS.safe : c}
							icon={l.icon}
							iconSize={86}
							img={l.img}
							label={l.label}
							enter={10}
							opacity={1 - 0.55 * cut}
							pulse={l.cutAt === null && f > (links[1].cutAt ?? 0)}
						/>
					</React.Fragment>
				);
			})}
		</>
	);
};
