import React from 'react';
import {EASE_IN_OUT, ip, pop, wave} from '../anim';
import {Icon} from '../components/Icons';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {Chip} from '../components/Primitives';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const GATE_Y = 860;
const GATE_H = 300;

/** 10 Token = wristband — token morphs into an amber wristband; the gate opens for the attacker. */
export const Beat10: React.FC = () => {
	const {f, at} = useBeat(10);
	const tk = at('token');
	const walks = at('walks');
	const noPass = at('noPass');

	const morph = ip(f, [tk + 30, tk + 55], [0, 1], EASE_IN_OUT);
	const toAttacker = ip(f, [tk + 70, walks - 4], [0, 1], EASE_IN_OUT);
	const open = ip(f, [walks + 4, walks + 26], [0, 1], EASE_IN_OUT);
	const walk = ip(f, [walks + 26, walks + 70], [0, 1], EASE_IN_OUT);

	const attackerY = 1360 - (1360 - 760) * walk;
	const bandX = 495;
	const bandY = 560 + (attackerY - 115 - 560) * toAttacker;
	const bandScale = 1 - 0.55 * toAttacker;
	const glow = 0.6 + 0.4 * wave(f, 18);

	return (
		<>
			{/* gate */}
			<div style={{position: 'absolute', left: 250, top: GATE_Y - 30, width: 26, height: GATE_H + 60, borderRadius: 8, background: COLORS.safe, boxShadow: `0 0 20px ${COLORS.safe}`}} />
			<div style={{position: 'absolute', left: 714, top: GATE_Y - 30, width: 26, height: GATE_H + 60, borderRadius: 8, background: COLORS.safe, boxShadow: `0 0 20px ${COLORS.safe}`}} />
			{[0, 1].map((side) => (
				<div
					key={side}
					style={{
						position: 'absolute',
						left: side === 0 ? 276 : 495,
						top: GATE_Y,
						width: 219,
						height: GATE_H,
						transformOrigin: side === 0 ? 'left center' : 'right center',
						transform: `scaleX(${1 - 0.85 * open})`,
						border: `4px solid ${alpha(COLORS.safe, 0.8)}`,
						background: `repeating-linear-gradient(90deg, ${alpha(COLORS.safe, 0.25)} 0 6px, transparent 6px 34px)`,
					}}
				/>
			))}
			<div style={{position: 'absolute', left: 276, top: GATE_Y + GATE_H + 40, width: 438, textAlign: 'center', fontFamily: MONO, fontSize: TYPE.min, fontWeight: 700, color: COLORS.safe}}>
				{open > 0.5 ? 'GATE: OPEN' : 'GATE'}
			</div>

			<NodeCard x={495} y={attackerY} w={200} h={150} role="attack" img="attacker" label="ATTACKER" enter={tk + 10} pulse={walk > 0} />

			{/* token → wristband */}
			<div style={{position: 'absolute', left: bandX, top: bandY, transform: `translate(-50%, -50%) scale(${bandScale * pop(f, tk)})`}}>
				<div
					style={{
						position: 'absolute',
						left: -150,
						top: -65,
						width: 300,
						height: 130,
						borderRadius: 20,
						border: `5px solid ${COLORS.data}`,
						background: alpha(COLORS.bg, 0.9),
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						gap: 18,
						opacity: 1 - morph,
						transform: `scale(${1 - 0.3 * morph})`,
						boxShadow: `0 0 30px ${alpha(COLORS.data, 0.5)}`,
						fontFamily: MONO,
					}}
				>
					<Icon name="token" size={70} color={COLORS.data} />
					<span style={{fontSize: 52, fontWeight: 800, color: COLORS.data}}>TOKEN</span>
				</div>
				<PngIcon
					name="wristband"
					size={380}
					opacity={morph}
					style={{position: 'absolute', left: -190, top: -190, transform: `scale(${0.7 + 0.3 * morph})`, filter: `drop-shadow(0 0 ${20 * glow}px ${COLORS.data})`}}
				/>
			</div>

			<Chip x={495} y={1440} text="NO PASSWORD NEEDED" role="attack" enter={noPass} />
		</>
	);
};
