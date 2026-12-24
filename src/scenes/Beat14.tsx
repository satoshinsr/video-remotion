import React from 'react';
import {EASE_IN_OUT, ip} from '../anim';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {Chip, ShieldRow} from '../components/Primitives';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const FIELD = {x: 175, y: 830, w: 640, h: 140};
const SHARDS = 7;

/** 14 Use passkeys — shield 1 lights; the password field shatters and a passkey takes its place. */
export const Beat14: React.FC = () => {
	const {f, at} = useBeat(14);
	const passkey = at('passkey');
	const shatter = at('noPass');
	const t = ip(f, [shatter, shatter + 30], [0, 1]);
	const rise = ip(f, [shatter + 8, shatter + 30], [0, 1], EASE_IN_OUT);
	const pkY = 1240 - (1240 - (FIELD.y + FIELD.h / 2)) * rise;

	return (
		<>
			<ShieldRow lit={0} lightAt={passkey} />

			<div style={{position: 'absolute', left: FIELD.x, top: FIELD.y - 62, fontFamily: MONO, fontSize: TYPE.min, fontWeight: 700, color: COLORS.neutral, opacity: ip(f, [6, 12], [0, 1]) * (1 - t)}}>
				PASSWORD
			</div>
			{Array.from({length: SHARDS}).map((_, i) => {
				const sw = FIELD.w / SHARDS;
				const dir = i - (SHARDS - 1) / 2;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: FIELD.x,
							top: FIELD.y,
							width: FIELD.w,
							height: FIELD.h,
							clipPath: `inset(0 ${FIELD.w - (i + 1) * sw}px 0 ${i * sw}px)`,
							transform: `translate(${dir * 70 * t}px, ${(i % 2 ? -1 : 1) * 40 * t + 500 * t * t}px) rotate(${dir * 14 * t}deg)`,
							opacity: ip(f, [4, 10], [0, 1]) * (1 - t),
						}}
					>
						<div
							style={{
								width: '100%',
								height: '100%',
								borderRadius: 18,
								border: `4px solid ${t > 0 ? COLORS.attack : COLORS.neutral}`,
								background: alpha(COLORS.panel, 0.95),
								display: 'flex',
								alignItems: 'center',
								paddingLeft: 34,
								fontFamily: MONO,
								fontSize: 64,
								letterSpacing: 6,
								color: COLORS.paper,
							}}
						>
							••••••••
						</div>
					</div>
				);
			})}

			<NodeCard x={495} y={pkY} w={640} h={160} role="safe" enter={passkey + 6} pulse={f > shatter + 30}>
				<div style={{display: 'flex', alignItems: 'center', gap: 30, fontFamily: MONO, fontSize: TYPE.title, fontWeight: 800, color: COLORS.safe}}>
					<PngIcon name="passkeyBio" size={120} />
					<span>PASSKEY</span>
				</div>
			</NodeCard>
			<PngIcon
				name="lockShattered"
				size={240}
				style={{position: 'absolute', left: 495 - 120, top: FIELD.y + FIELD.h / 2 - 120, transform: `scale(${0.6 + 0.7 * t})`}}
				opacity={ip(f, [shatter, shatter + 4, shatter + 24, shatter + 34], [0, 1, 1, 0])}
			/>
			<Chip x={495} y={1150} text="NOTHING TO STEAL" role="safe" enter={shatter + 30} />
		</>
	);
};
