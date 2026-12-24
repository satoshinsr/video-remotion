import React from 'react';
import {ip, pop} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const CARD = {w: 330, h: 470, y: 1090};

/** 08 Fake login / code — agent's arrow splits to a fake login page and an inbox with a 6-digit code. */
export const Beat08: React.FC = () => {
	const {f, at} = useBeat(8);
	const fake = at('fake');
	const code = at('code');
	const hl = ip(f, [code + 8, code + 16], [0, 1]);
	const stamp = pop(f, fake + 30, 9);

	const field = (top: number) => (
		<div style={{position: 'absolute', left: 30, top, width: CARD.w - 60, height: 62, borderRadius: 10, border: `3px solid ${alpha(COLORS.attack, 0.6)}`}} />
	);
	const row = (top: number, children?: React.ReactNode, highlight = 0) => (
		<div
			style={{
				position: 'absolute',
				left: 20,
				top,
				width: CARD.w - 40,
				height: 84,
				borderRadius: 12,
				background: highlight > 0 ? alpha(COLORS.data, 0.18 * highlight) : alpha(COLORS.safe, 0.06),
				border: `3px solid ${highlight > 0 ? alpha(COLORS.data, highlight) : alpha(COLORS.safe, 0.25)}`,
				boxShadow: highlight > 0 ? `0 0 ${30 * highlight}px ${alpha(COLORS.data, 0.6)}` : 'none',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
			}}
		>
			{children ?? <div style={{width: CARD.w - 100, height: 18, borderRadius: 9, background: alpha(COLORS.neutral, 0.45)}} />}
		</div>
	);

	return (
		<>
			<NodeCard x={495} y={490} w={200} h={160} role="safe" img="agent" enter={2} color={COLORS.attack} />
			<AnimatedArrow from={[440, 580]} to={[280, 835]} bend={30} role="attack" variant="pulse" start={fake} duration={16} width={7} />
			<AnimatedArrow from={[550, 580]} to={[710, 835]} bend={-30} role="attack" variant="pulse" start={code - 10} duration={16} width={7} />

			{/* fake login */}
			<NodeCard x={270} y={CARD.y} w={CARD.w} h={CARD.h} role="attack" dashed enter={fake + 8} label="FAKE LOGIN">
				<div style={{position: 'absolute', inset: 0, fontFamily: MONO}}>
					<PngIcon name="phishingLogin" size={130} style={{position: 'absolute', left: (CARD.w - 130) / 2, top: 10}} />
					{field(160)}
					{field(245)}
					<div style={{position: 'absolute', left: 30, top: 340, width: CARD.w - 60, height: 70, borderRadius: 12, background: alpha(COLORS.attack, 0.55)}} />
					<div
						style={{
							position: 'absolute',
							left: '50%',
							top: '48%',
							transform: `translate(-50%, -50%) rotate(-14deg) scale(${1.6 - 0.6 * stamp})`,
							opacity: ip(f, [fake + 30, fake + 34], [0, 1]),
							fontSize: 72,
							fontWeight: 800,
							color: COLORS.attack,
							border: `6px solid ${COLORS.attack}`,
							padding: '4px 22px',
							borderRadius: 12,
							background: alpha(COLORS.bg, 0.85),
						}}
					>
						FAKE
					</div>
				</div>
			</NodeCard>

			{/* inbox */}
			<NodeCard x={720} y={CARD.y} w={CARD.w} h={CARD.h} role="safe" enter={code - 4} label="YOUR INBOX">
				<div style={{position: 'absolute', inset: 0, fontFamily: MONO}}>
					<div style={{position: 'absolute', left: 20, top: 14, display: 'flex', alignItems: 'center', gap: 14}}>
						<PngIcon name="emailOtp" size={72} />
						<span style={{fontSize: TYPE.min, color: COLORS.safe, fontWeight: 700}}>INBOX</span>
					</div>
					{row(116)}
					{row(
						216,
						<span style={{fontSize: 46, fontWeight: 800, letterSpacing: 3, color: hl > 0 ? COLORS.data : COLORS.text}}>482 913</span>,
						hl,
					)}
					{row(316)}
				</div>
			</NodeCard>
		</>
	);
};
