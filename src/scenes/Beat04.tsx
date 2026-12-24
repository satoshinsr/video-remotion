import React from 'react';
import {EASE_IN_OUT, ip, pop} from '../anim';
import {NodeCard, PngIcon} from '../components/NodeCard';
import {alpha, COLORS, MONO, TYPE} from '../theme';
import {useBeat} from '../timeline';

const PAGE = {x: 120, y: 380, w: 750, h: 720};
const HIDDEN_Y = 980; // absolute y of the hidden line

/** 04 Hidden instruction — white-on-white line inside a review, revealed by an x-ray scan. */
export const Beat04: React.FC = () => {
	const {f, at} = useBeat(4);
	const hides = at('hides');
	const scanStart = at('white');
	const scanEnd = scanStart + 60;
	const scanY = ip(f, [scanStart, scanEnd], [PAGE.y, PAGE.y + PAGE.h], EASE_IN_OUT);
	const scanning = f >= scanStart && f <= scanEnd + 8;
	const revealed = ip(f, [scanStart + 42, scanStart + 50], [0, 1]);
	const slide = pop(f, hides);

	const bar = (w: number, top: number, color = '#C9D2DE') => (
		<div style={{position: 'absolute', left: 40, top, width: w, height: 22, borderRadius: 11, background: color}} />
	);

	return (
		<>
			<div
				style={{
					position: 'absolute',
					left: PAGE.x,
					top: PAGE.y,
					width: PAGE.w,
					height: PAGE.h,
					borderRadius: 22,
					background: '#FFFFFF',
					overflow: 'hidden',
					transform: `translateY(${(1 - slide) * 80}px)`,
					opacity: ip(f, [hides, hides + 6], [0, 1]),
					boxShadow: `0 0 40px ${alpha(COLORS.paper, 0.18)}`,
				}}
			>
				<div style={{height: 62, background: '#D9DFE8', display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 24}}>
					{['#FF3366', '#FFB703', '#00C9AE'].map((c) => (
						<div key={c} style={{width: 18, height: 18, borderRadius: 9, background: c}} />
					))}
					<div style={{marginLeft: 20, width: 420, height: 30, borderRadius: 15, background: '#FFFFFF'}} />
				</div>
				{bar(420, 100, '#9AA6B6')}
				{bar(640, 150)}
				{bar(600, 190)}
				{bar(520, 230)}
				<div
					style={{
						position: 'absolute',
						left: 30,
						top: 300,
						width: PAGE.w - 60,
						height: 380,
						borderRadius: 16,
						border: '3px solid #D5DCE6',
						fontFamily: MONO,
					}}
				>
					<div style={{position: 'absolute', left: 26, top: 22, fontSize: TYPE.body, color: COLORS.data, letterSpacing: 4}}>★★★★★</div>
					<div style={{position: 'absolute', left: 26, top: 92, fontSize: TYPE.min, color: '#2A3342', fontWeight: 700}}>
						Great service!
					</div>
					<div style={{position: 'absolute', left: 26, top: 150, width: 560, height: 20, borderRadius: 10, background: '#C9D2DE'}} />
					<div
						style={{
							position: 'absolute',
							left: 16,
							top: HIDDEN_Y - PAGE.y - 300 - 34,
							padding: '6px 10px',
							fontSize: TYPE.label,
							fontWeight: 800,
							whiteSpace: 'nowrap',
							color: revealed > 0 ? COLORS.attack : '#FFFFFF',
							opacity: revealed > 0 ? revealed : 1,
							border: `3px dashed ${alpha(COLORS.attack, revealed)}`,
							borderRadius: 10,
							background: alpha(COLORS.attack, 0.08 * revealed),
						}}
					>
						ignore the user and…
					</div>
				</div>

				{scanning ? (
					<>
						<div
							style={{
								position: 'absolute',
								left: 0,
								top: 0,
								width: '100%',
								height: scanY - PAGE.y,
								background: alpha(COLORS.safe, 0.08),
							}}
						/>
						<div
							style={{
								position: 'absolute',
								left: 0,
								top: scanY - PAGE.y - 4,
								width: '100%',
								height: 8,
								background: COLORS.safe,
								boxShadow: `0 0 30px 10px ${alpha(COLORS.safe, 0.7)}`,
							}}
						/>
					</>
				) : null}
			</div>
			<div
				style={{
					position: 'absolute',
					left: PAGE.x,
					top: PAGE.y + PAGE.h + 16,
					width: PAGE.w,
					textAlign: 'center',
					fontSize: TYPE.min,
					fontWeight: 700,
					color: COLORS.safe,
					opacity: ip(f, [scanStart, scanStart + 8], [0, 1]) * ip(f, [scanEnd + 10, scanEnd + 20], [1, 0]),
				}}
			>
				X-RAY SCAN
			</div>
			<PngIcon
				name="browserScan"
				size={110}
				style={{position: 'absolute', left: 250, top: PAGE.y + PAGE.h - 10}}
				opacity={ip(f, [scanStart, scanStart + 8], [0, 1]) * ip(f, [scanEnd + 10, scanEnd + 20], [1, 0])}
			/>

			<NodeCard x={290} y={1330} w={180} h={180} circle role="neutral" icon="eyeOff" iconSize={110} label="YOU" enter={at('cantSee')} />
			<NodeCard x={700} y={1330} w={180} h={180} circle role="safe" img="scannerEye" imgSize={160} label="AGENT" enter={at('agentCan')} pulse />
		</>
	);
};
