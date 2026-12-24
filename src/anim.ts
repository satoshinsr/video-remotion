import {Easing, interpolate, spring} from 'remotion';
import {FPS} from './theme';

export const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Clamped interpolate. */
export const ip = (
	f: number,
	input: readonly number[],
	output: readonly number[],
	easing?: (t: number) => number,
): number => interpolate(f, input as number[], output as number[], {...CLAMP, easing});

/** 0 → 1 linear fade starting at `start`. */
export const appear = (f: number, start: number, dur = 10): number => ip(f, [start, start + dur], [0, 1]);

/** Snappy spring 0 → 1 starting at `start`. */
export const pop = (f: number, start: number, damping = 13): number =>
	spring({frame: f - start, fps: FPS, config: {damping, stiffness: 170, mass: 0.7}});

/** Smooth 0..1 oscillator. */
export const wave = (f: number, period = 30, phase = 0): number =>
	0.5 + 0.5 * Math.sin(((f + phase) / period) * Math.PI * 2);

/** Hard on/off blink (e.g. terminal caret). */
export const blink = (f: number, period = 16): boolean => Math.floor(f / (period / 2)) % 2 === 0;

export const EASE_OUT = Easing.out(Easing.cubic);
export const EASE_IN_OUT = Easing.inOut(Easing.cubic);
