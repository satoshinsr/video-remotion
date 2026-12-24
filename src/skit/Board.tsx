import React from 'react';
import {createContext, useContext} from 'react';
import {useCurrentFrame} from 'remotion';
import {ip, pop, wave, EASE_OUT} from '../anim';
import {PngIcon} from '../components/NodeCard';
import {alpha, COLORS, MONO, ROLE_COLOR} from '../theme';
import type {BoardArrow, BoardNode, SkitTimeline} from './spec';

/** Absolute start frame of the enclosing shot <Sequence> (0 outside one). */
export const ShotOffset = createContext(0);
const useShotOffset = () => useContext(ShotOffset);

/** Whiteboard ink: dark marker on paper, brand colours for accents. */
const INK = '#1B2333';
const PAPER = COLORS.paper;
/** Brand cyan/yellow are too light on paper: darker marker versions of each role. */
const MARKER: Record<string, string> = {
	safe: '#00A58F',
	attack: '#E0234F',
	data: '#C98A00',
	neutral: '#5B6577',
	paper: INK,
};
const marker = (role?: string) => MARKER[role ?? 'neutral'] ?? INK;

export const BOARD_W = 850;
export const BOARD_H = 1060;

/** Sizes for one board surface: the standalone card (850×1060) or the room's landscape whiteboard. */
type Layout = {w: number; h: number; node: number; titleH: number; titleFont: number; legendRow: number; legendTop: number; nodeArea: number; arrowFont: number};
const layoutFor = (w: number, h: number, legendCount: number): Layout => {
	const compact = h < 800;
	const legendRow = compact ? 42 : 58;
	const titleH = compact ? 62 : 90;
	const legendTop = h - legendCount * legendRow - (compact ? 14 : 24);
	// node rows (y 0–1) live between the title and the legend
	return {w, h, node: compact ? 146 : 200, titleH, titleFont: compact ? 34 : 44, legendRow, legendTop, nodeArea: legendTop - titleH - (compact ? 10 : 30), arrowFont: compact ? 22 : 28};
};

/** Board state at a frame: when each element was revealed / struck, and whether it is highlighted. */
type ElementState = {revealAt: number | null; strikeAt: number | null; highlightAt: number | null; highlightTo: number};

const boardState = (tl: SkitTimeline, frame: number): Map<string, ElementState> => {
	const m = new Map<string, ElementState>();
	const get = (id: string) => {
		let s = m.get(id);
		if (!s) {
			s = {revealAt: null, strikeAt: null, highlightAt: null, highlightTo: 0};
			m.set(id, s);
		}
		return s;
	};
	for (const t of tl.turns) {
		for (const a of t.actions) {
			if (a.frame > frame) continue;
			const s = get(a.target);
			if (a.type === 'reveal' || a.type === 'arrow') s.revealAt ??= a.frame;
			if (a.type === 'strike') {
				s.revealAt ??= a.frame;
				s.strikeAt ??= a.frame;
			}
			if (a.type === 'highlight') {
				s.revealAt ??= a.frame;
				s.highlightAt = a.frame;
				s.highlightTo = t.to;
			}
		}
	}
	return m;
};

/** Board-space centre of a node. */
const nodePos = (n: BoardNode, L: Layout) => ({x: n.x * L.w, y: L.titleH + n.y * L.nodeArea});

const Arrow: React.FC<{a: BoardArrow; nodes: BoardNode[]; st?: ElementState; frame: number; L: Layout}> = ({a, nodes, st, frame, L}) => {
	if (!st || st.revealAt === null) return null;
	const from = nodes.find((n) => n.id === a.from);
	const to = nodes.find((n) => n.id === a.to);
	if (!from || !to) return null;
	const p1 = nodePos(from, L);
	const p2 = nodePos(to, L);
	const dx = p2.x - p1.x;
	const dy = p2.y - p1.y;
	const len = Math.hypot(dx, dy) || 1;
	const ux = dx / len;
	const uy = dy / len;
	const pad = L.node / 2 + 8;
	const x1 = p1.x + ux * pad;
	const y1 = p1.y + uy * pad;
	const x2 = p2.x - ux * pad;
	const y2 = p2.y - uy * pad;
	const segLen = Math.hypot(x2 - x1, y2 - y1);
	const draw = ip(frame, [st.revealAt, st.revealAt + 12], [0, 1], EASE_OUT);
	const struck = st.strikeAt !== null;
	const c = marker(a.role);
	const head = 22;
	const hx = x1 + (x2 - x1) * draw;
	const hy = y1 + (y2 - y1) * draw;
	const ang = Math.atan2(uy, ux);
	const headPts = [
		[hx, hy],
		[hx - head * Math.cos(ang - 0.45), hy - head * Math.sin(ang - 0.45)],
		[hx - head * Math.cos(ang + 0.45), hy - head * Math.sin(ang + 0.45)],
	]
		.map((p) => p.join(','))
		.join(' ');
	return (
		<g opacity={struck ? 0.35 : 1}>
			<line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={7} strokeLinecap="round" strokeDasharray={segLen} strokeDashoffset={segLen * (1 - draw)} />
			{draw > 0.05 ? <polygon points={headPts} fill={c} /> : null}
			{a.label ? (
				<text
					x={(x1 + x2) / 2}
					y={(y1 + y2) / 2 - 16}
					textAnchor="middle"
					fontFamily={MONO}
					fontWeight={800}
					fontSize={L.arrowFont}
					fill={c}
					opacity={ip(frame, [st.revealAt + 8, st.revealAt + 14], [0, 1])}
				>
					{a.label}
				</text>
			) : null}
		</g>
	);
};

/**
 * The whiteboard diagram layer: nodes (with optional PNG icon), marker arrows and an "x = y" legend.
 * Everything is hidden until a turn's board_action reveals it; state is cumulative across turns.
 */
export const Board: React.FC<{
	tl: SkitTimeline;
	width?: number;
	height?: number;
	/** Draw straight onto a whiteboard in the backdrop: no card, border or shadow. */
	onRoom?: boolean;
}> = ({tl, width = BOARD_W, height = BOARD_H, onRoom = false}) => {
	// Board state is cumulative over the whole episode, so it runs on the absolute frame, not the shot's local one.
	const frame = useCurrentFrame() + useShotOffset();
	const st = boardState(tl, frame);
	const {board} = tl.skit;
	const nodes = board.nodes;
	const legend = board.legend ?? [];
	const L = layoutFor(width, height, legend.length);
	const NODE = L.node;

	return (
		<div
			style={{
				width,
				height,
				position: 'relative',
				background: onRoom ? 'transparent' : PAPER,
				borderRadius: onRoom ? 0 : 28,
				border: onRoom ? 'none' : `6px solid ${alpha(COLORS.neutral, 0.9)}`,
				boxShadow: onRoom ? 'none' : `0 24px 60px rgba(0,0,0,0.55), inset 0 0 80px ${alpha('#9AA6B8', 0.35)}`,
				overflow: 'hidden',
				fontFamily: MONO,
			}}
		>
			{/* faint marker ghosting, like a used whiteboard */}
			{onRoom ? null : <div
				style={{
					position: 'absolute',
					inset: 0,
					background: `radial-gradient(ellipse at 20% 30%, ${alpha('#9AA6B8', 0.12)}, transparent 40%), radial-gradient(ellipse at 75% 70%, ${alpha('#9AA6B8', 0.1)}, transparent 45%)`,
				}}
			/>}
			{board.title ? (
				<div style={{position: 'absolute', top: L.titleH * 0.22, width: '100%', textAlign: 'center', fontSize: L.titleFont, fontWeight: 800, color: INK, letterSpacing: 2}}>
					{board.title}
					<div style={{margin: '6px auto 0', width: 260, height: 5, borderRadius: 3, background: marker('safe')}} />
				</div>
			) : null}
			<svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
				{(board.arrows ?? []).map((a) => (
					<Arrow key={a.id} a={a} nodes={nodes} st={st.get(a.id)} frame={frame} L={L} />
				))}
			</svg>
			{nodes.map((n) => {
				const s = st.get(n.id);
				if (!s || s.revealAt === null) return null;
				const {x, y} = nodePos(n, L);
				const p = pop(frame, s.revealAt);
				const struck = s.strikeAt !== null;
				const hl = s.highlightAt !== null && frame < s.highlightTo ? ip(frame, [s.highlightAt, s.highlightAt + 6], [0, 1]) : 0;
				const c = marker(n.role);
				const strikeDraw = struck ? ip(frame, [s.strikeAt as number, (s.strikeAt as number) + 8], [0, 1], EASE_OUT) : 0;
				return (
					<div
						key={n.id}
						style={{
							position: 'absolute',
							left: x - NODE / 2,
							top: y - NODE / 2,
							width: NODE,
							height: NODE,
							transform: `scale(${(0.5 + 0.5 * p) * (1 + 0.06 * hl * wave(frame, 20))})`,
							opacity: Math.min(1, p * 1.4) * (struck ? 1 - 0.55 * strikeDraw : 1),
						}}
					>
						<div
							style={{
								position: 'absolute',
								inset: 0,
								borderRadius: 26,
								border: `6px solid ${c}`,
								background: hl ? alpha(ROLE_COLOR[n.role ?? 'neutral'], 0.18 * hl) : 'rgba(255,255,255,0.55)',
								boxShadow: hl ? `0 0 0 ${10 * hl}px ${alpha(c, 0.25)}` : 'none',
								display: 'flex',
								flexDirection: 'column',
								alignItems: 'center',
								justifyContent: 'center',
								gap: 4,
							}}
						>
							{n.icon ? <PngIcon name={n.icon} size={NODE * 0.6} style={{filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.5)) saturate(1.2) brightness(0.8)'}} /> : null}
							<div style={{fontSize: Math.round(NODE * (n.icon ? 0.16 : 0.21)), fontWeight: 800, color: INK, whiteSpace: 'nowrap'}}>{n.label}</div>
						</div>
						{struck ? (
							<svg width={NODE} height={NODE} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
								<line x1={-10} y1={NODE + 10} x2={-10 + (NODE + 20) * strikeDraw} y2={NODE + 10 - (NODE + 20) * strikeDraw} stroke={marker('attack')} strokeWidth={12} strokeLinecap="round" />
								<line x1={-10} y1={-10} x2={-10 + (NODE + 20) * strikeDraw} y2={-10 + (NODE + 20) * strikeDraw} stroke={marker('attack')} strokeWidth={12} strokeLinecap="round" />
							</svg>
						) : null}
					</div>
				);
			})}
			{legend.map((l, i) => {
				const s = st.get(l.id);
				if (!s || s.revealAt === null) return null;
				const o = ip(frame, [s.revealAt, s.revealAt + 6], [0, 1]);
				const struck = s.strikeAt !== null;
				return (
					<div
						key={l.id}
						style={{
							position: 'absolute',
							left: 60,
							right: 40,
							top: L.legendTop + i * L.legendRow,
							fontSize: Math.round(L.legendRow * 0.68),
							fontWeight: 700,
							color: INK,
							opacity: o * (struck ? 0.4 : 1),
							transform: `translateX(${(1 - o) * -30}px)`,
							textDecoration: struck ? 'line-through' : 'none',
							whiteSpace: 'nowrap',
						}}
					>
						<span style={{color: marker(l.role), fontWeight: 800}}>{l.left.toUpperCase()}</span>
						<span style={{margin: '0 18px', fontWeight: 800}}>=</span>
						<span>{l.right}</span>
					</div>
				);
			})}
		</div>
	);
};
