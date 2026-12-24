import React from 'react';
import {interpolateColors, useCurrentFrame} from 'remotion';
import {ip, pop} from '../anim';
import {AnimatedArrow} from '../components/AnimatedArrow';
import {NodeCard} from '../components/NodeCard';
import {Chip, TerminalCard} from '../components/Primitives';
import {alpha, COLORS, CX, MONO, ROLE_COLOR, TYPE} from '../theme';
import {Beat} from '../timeline';
import {chipEnter, nodeEnter, resolveAt} from './resolve';
import {NodeSpec} from './spec';

const DEFAULT_W = 190;
const DEFAULT_H = 170;
const GAP = 16;

type Pt = [number, number];

/** Point where the ray from a node's centre towards `toward` leaves its box (+gap). */
const edge = (n: NodeSpec, toward: Pt): Pt => {
	const w = (n.w ?? DEFAULT_W) / 2 + GAP;
	const h = (n.h ?? DEFAULT_H) / 2 + GAP;
	const dx = toward[0] - n.x;
	const dy = toward[1] - n.y;
	if (dx === 0 && dy === 0) return [n.x, n.y];
	const t = Math.min(dx === 0 ? Infinity : w / Math.abs(dx), dy === 0 ? Infinity : h / Math.abs(dy));
	return [n.x + dx * t, n.y + dy * t];
};

const on = (f: number, t: number | undefined): boolean => t !== undefined && f >= t;

/** Renders a beat's `scene` spec (boxes → arrows → nodes → chips → terminal). */
export const GenericScene: React.FC<{beat: Beat}> = ({beat}) => {
	const f = useCurrentFrame();
	const s = beat.scene;
	const R = (at: Parameters<typeof resolveAt>[1], fb: number) => resolveAt(beat, at, fb);

	if (!s) {
		// No spec: show the script's visual note so the gap is obvious in Studio, never blank.
		return (
			<div style={{position: 'absolute', left: 110, top: 760, width: 770, fontFamily: MONO, fontSize: TYPE.body, color: COLORS.neutral, textAlign: 'center', opacity: ip(f, [4, 12], [0, 1])}}>
				{beat.visual}
			</div>
		);
	}

	const nodes = s.nodes ?? [];
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const enterOf = new Map(nodes.map((n, i) => [n.id, nodeEnter(beat, n, i)]));

	return (
		<>
			{(s.boxes ?? []).map((b, i) => {
				const t = R(b.at, 2);
				const p = t < 0 ? 1 : pop(f, t);
				const c = ROLE_COLOR[b.role ?? 'safe'];
				return (
					<div key={`b${i}`} style={{position: 'absolute', left: b.x - b.w / 2, top: b.y - b.h / 2, width: b.w, height: b.h, opacity: t < 0 ? 1 : ip(f, [t, t + 8], [0, 1]), transform: `scale(${0.85 + 0.15 * p})`}}>
						<div style={{position: 'absolute', inset: 0, borderRadius: 28, border: `4px ${b.dashed ? 'dashed' : 'solid'} ${alpha(c, 0.75)}`, background: alpha(c, 0.04), boxShadow: `0 0 30px ${alpha(c, 0.2)}`}} />
						{b.label ? (
							<div style={{position: 'absolute', left: 24, top: -26, padding: '2px 14px', background: COLORS.bg, fontFamily: MONO, fontSize: TYPE.min, fontWeight: 800, color: c, whiteSpace: 'nowrap'}}>{b.label}</div>
						) : null}
					</div>
				);
			})}

			{(s.arrows ?? []).map((a, i) => {
				const A = byId.get(a.from);
				const B = byId.get(a.to);
				if (!A || !B) throw new Error(`Beat ${beat.id}: arrow ${a.from} → ${a.to} names a node that is not in "nodes"`);
				const start = R(a.at, Math.max(enterOf.get(a.from) ?? 0, enterOf.get(a.to) ?? 0) + 6);
				const st = Math.max(0, start);
				const cut = a.cut !== undefined ? R(a.cut, 0) : undefined;
				const role = a.role ?? (B.role === 'attack' || A.role === 'attack' ? 'attack' : 'safe');
				const pk = a.packet;
				return (
					<AnimatedArrow
						key={`a${i}`}
						from={edge(A, [B.x, B.y])}
						to={edge(B, [A.x, A.y])}
						bend={a.bend ?? 0}
						role={role}
						variant={a.style ?? 'solid'}
						start={start < 0 ? -30 : st}
						duration={12}
						opacity={cut !== undefined ? ip(f, [cut, cut + 8], [1, 0.12]) : 1}
						packets={pk ? [{at: Math.max(st + 8, R(pk.at, st + 12)), duration: 26, label: pk.label, icon: pk.icon, color: ROLE_COLOR[pk.role ?? 'data'], stay: pk.stay ?? false}] : undefined}
					/>
				);
			})}

			{nodes.map((n) => {
				const t = enterOf.get(n.id) ?? 0;
				const turnT = n.turn ? R(n.turn.at, 0) : undefined;
				const base = ROLE_COLOR[n.role ?? 'safe'];
				const color = n.turn && turnT !== undefined ? interpolateColors(f, [turnT, turnT + 6], [base, ROLE_COLOR[n.turn.role]]) : base;
				const turned = on(f, turnT);
				const shakeT = n.shake !== undefined ? R(n.shake, 0) : undefined;
				const shake = shakeT !== undefined && f > shakeT && f < shakeT + 16 ? Math.sin(f * 3.1) * 10 : 0;
				const dimT = n.dim !== undefined ? R(n.dim, 0) : undefined;
				const crossT = n.cross !== undefined ? R(n.cross, 0) : undefined;
				const w = n.w ?? DEFAULT_W;
				const h = n.h ?? DEFAULT_H;
				const x = ip(crossT !== undefined ? f : 0, [crossT ?? 0, (crossT ?? 0) + 8], [0, 1]);
				return (
					<NodeCard
						key={n.id}
						x={n.x + shake}
						y={n.y}
						w={w}
						h={h}
						color={color}
						img={turned && n.turn?.img ? n.turn.img : n.img}
						icon={n.icon}
						label={turned && n.turn?.label ? n.turn.label : n.label}
						labelPos={n.labelPos ?? 'below'}
						enter={t < 0 ? -1 : t}
						pulse={n.pulse || (turned && n.turn?.role === 'attack')}
						pulseSpeed={turned ? 3 : 7}
						circle={n.circle}
						dashed={n.dashed}
						overshoot
						opacity={dimT !== undefined ? ip(f, [dimT, dimT + 10], [1, 0.3]) : 1}
					>
						{crossT !== undefined && x > 0 ? (
							<svg width={w} height={h} style={{position: 'absolute', inset: 0}}>
								<path d={`M${w * 0.18} ${h * 0.18} L${w * 0.82} ${h * 0.82} M${w * 0.82} ${h * 0.18} L${w * 0.18} ${h * 0.82}`} stroke={COLORS.attack} strokeWidth={9} strokeLinecap="round" fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - x} />
							</svg>
						) : null}
					</NodeCard>
				);
			})}

			{(s.chips ?? []).map((c, i) => {
				const t = chipEnter(beat, s, c.at, i);
				const st = c.strike !== undefined ? R(c.strike, 0) : undefined;
				const sp = st !== undefined ? ip(f, [st, st + 8], [0, 1]) : 0;
				return (
					<React.Fragment key={`c${i}`}>
						<Chip x={c.x} y={c.y} text={c.text} role={c.role ?? 'safe'} enter={t < 0 ? -1 : t} filled={c.filled} size={c.size ?? TYPE.label} opacity={st !== undefined ? 1 - 0.45 * sp : 1} />
						{sp > 0 ? (
							<div style={{position: 'absolute', left: c.x - (c.text.length * (c.size ?? TYPE.label) * 0.32 + 20), top: c.y - 3, height: 7, width: (c.text.length * (c.size ?? TYPE.label) * 0.64 + 40) * sp, background: COLORS.attack, boxShadow: `0 0 12px ${COLORS.attack}`, borderRadius: 4}} />
						) : null}
					</React.Fragment>
				);
			})}

			{s.terminal
				? (() => {
						const tm = s.terminal;
						const t = R(tm.at, 6);
						const lines = tm.lines.map((l, i) => ({text: l.text, at: Math.max(0, R(l.at, Math.max(0, t) + 10 + i * 18))}));
						const h = tm.h ?? 150 + lines.length * 78;
						return <TerminalCard x={tm.x ?? CX} y={tm.y ?? 1250} w={tm.w ?? 800} h={h} title={tm.title ?? 'terminal'} lines={lines} role={tm.role ?? 'attack'} enter={Math.max(0, t)} />;
					})()
				: null}
		</>
	);
};
