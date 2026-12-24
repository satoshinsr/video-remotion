import React from 'react';
import {interpolateColors} from 'remotion';
import {ip} from '../anim';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const BARRIER_Y = 930;
const TRAVEL = 22;

type Shot = {s: number; x: number; blocked: boolean};

/** 13 Reduced, not solved — guardrail blocks most red arrows; one slips through to the agent. */
export const Beat13: React.FC = () => {
	const {f, at} = useBeat(13);
	const slipAt = at('notRemove');
	const shots: Shot[] = [
		...[20, 36, 52, 68, 86, 104, 122, 140, 156, 168].map((s, i) => ({s, x: [200, 690, 380, 800, 260, 560, 740, 330, 620, 450][i], blocked: true})),
		{s: slipAt, x: 540, blocked: false},
	];
	const blockedSoFar = shots.filter((sh) => sh.blocked && f >= sh.s + TRAVEL).length;
	const slipHit = slipAt + TRAVEL + 6;
	const agentColor = interpolateColors(f, [slipHit, slipHit + 4], [COLORS.safe, COLORS.attack]);

	return (
		<>
			<NodeCard x={495} y={450} w={180} h={130} role="attack" img="attacker" enter={2} pulse />

			{shots.map((sh, i) => {
				const endY = sh.blocked ? BARRIER_Y - 30 : 1270;
				const head = ip(f, [sh.s, sh.s + TRAVEL + (sh.blocked ? 0 : 6)], [540, endY]);
				const alive = f >= sh.s && (sh.blocked ? f < sh.s + TRAVEL : f < slipHit + 10);
				const sparkT = ip(f, [sh.s + TRAVEL, sh.s + TRAVEL + 12], [0, 1]);
				return (
					<React.Fragment key={i}>
						{alive ? (
							<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, filter: `drop-shadow(0 0 10px ${COLORS.attack})`}}>
								<line x1={sh.x} y1={Math.max(540, head - 110)} x2={sh.x} y2={head} stroke={COLORS.attack} strokeWidth={7} strokeLinecap="round" />
								<polygon points={`${sh.x - 16},${head - 8} ${sh.x + 16},${head - 8} ${sh.x},${head + 18}`} fill={COLORS.attack} />
							</svg>
						) : null}
						{sh.blocked && sparkT > 0 && sparkT < 1 ? (
							<div
								style={{
									position: 'absolute',
									left: sh.x - 40,
									top: BARRIER_Y - 70,
									width: 80,
									height: 80,
									borderRadius: 40,
									border: `5px solid ${COLORS.data}`,
									transform: `scale(${0.3 + sparkT * 1.2})`,
									opacity: 1 - sparkT,
								}}
							/>
						) : null}
					</React.Fragment>
				);
			})}

			<div
				style={{
					position: 'absolute',
					left: 110,
					top: BARRIER_Y - 32,
					width: 770,
					height: 64,
					borderRadius: 12,
					border: `4px solid ${COLORS.safe}`,
					background: `repeating-linear-gradient(-45deg, ${alpha(COLORS.safe, 0.3)} 0 18px, ${alpha(COLORS.bg, 0.9)} 18px 36px)`,
					boxShadow: `0 0 30px ${alpha(COLORS.safe, 0.45)}`,
					opacity: ip(f, [4, 12], [0, 1]),
				}}
			/>
			<PngIcon name="shieldLock" size={130} style={{position: 'absolute', left: 495 - 65, top: BARRIER_Y - 65}} opacity={ip(f, [4, 12], [0, 1])} />
			<div style={{position: 'absolute', left: 110, width: 770, top: BARRIER_Y + 50, textAlign: 'center', fontFamily: MONO, fontSize: TYPE.label, fontWeight: 800, color: COLORS.safe}}>
				GUARDRAILS
			</div>
			<div
				style={{
					position: 'absolute',
					left: 110,
					width: 770,
					top: BARRIER_Y + 120,
					textAlign: 'center',
					fontFamily: MONO,
					fontSize: TYPE.label,
					fontWeight: 800,
					color: f >= slipHit ? COLORS.attack : COLORS.data,
				}}
			>
				{f >= slipHit ? '1 SLIPPED THROUGH' : `BLOCKED: ${blockedSoFar}`}
			</div>

			<NodeCard x={495} y={1350} w={200} h={160} color={agentColor} img="agent" label="AGENT" enter={6} pulse={f >= slipHit} pulseSpeed={3} />
		</>
	);
};
