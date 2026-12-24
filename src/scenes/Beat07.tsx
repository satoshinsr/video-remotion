import React from 'react';
import {ip, pop, wave} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {Icon} from '../components/Icons';
import {NodeCard} from '../components/NodeCard';
import {COLORS} from '../theme';
import {useBeat} from '../timeline';

const TARGETS = [
	{x: 220, y: 1180, icon: 'mail', img: 'emailOtp', label: 'EMAIL'},
	{x: 495, y: 1300, icon: 'bank', img: 'bankVault', label: 'BANK'},
	{x: 770, y: 1180, icon: 'cloud', img: 'cloudServer', label: 'CLOUD'},
] as const;

/** 07 Already logged in — agent holding cyan keys, linked to email, bank and cloud. */
export const Beat07: React.FC = () => {
	const {f, at} = useBeat(7);
	const logged = at('logged');
	const useful = at('useful');
	const keyIn = pop(f, logged - 4);

	return (
		<>
			<NodeCard x={495} y={620} w={240} h={200} role="safe" img="agent" label="YOUR AGENT" enter={4} pulse={f > useful} />
			<div
				style={{
					position: 'absolute',
					left: 640,
					top: 470,
					transform: `scale(${keyIn}) rotate(${-20 + 20 * keyIn}deg)`,
					filter: `drop-shadow(0 0 14px ${COLORS.safe})`,
				}}
			>
				<Icon name="key" size={96} color={COLORS.safe} stroke={2.2} />
			</div>

			{TARGETS.map((t, i) => {
				const s = logged + i * 8;
				const ok = pop(f, s + 22);
				return (
					<React.Fragment key={t.label}>
						<AnimatedArrow
							from={[495, 790]}
							to={[t.x, t.y - 95]}
							bend={i === 1 ? 0 : i === 0 ? 50 : -50}
							variant={f > useful ? 'pulse' : 'solid'}
							start={s}
							duration={16}
							packets={[{at: s, duration: 20, icon: 'key', color: COLORS.safe}]}
						/>
						<NodeCard
							x={t.x}
							y={t.y}
							w={180}
							h={160}
							role="safe"
							img={t.img}
							label={t.label}
							enter={s - 6}
							glow={f > useful ? 1 + wave(f, 20, i * 6) : 1}
						/>
						<div
							style={{
								position: 'absolute',
								left: t.x + 55,
								top: t.y - 110,
								transform: `scale(${ok})`,
								opacity: ip(f, [s + 22, s + 26], [0, 1]),
								background: COLORS.bg,
								borderRadius: 30,
								border: `4px solid ${COLORS.safe}`,
								padding: 6,
							}}
						>
							<Icon name="check" size={40} color={COLORS.safe} stroke={3} />
						</div>
					</React.Fragment>
				);
			})}
		</>
	);
};
