import {loadFont} from '@remotion/google-fonts/JetBrainsMono';

// ---- Canvas -----------------------------------------------------------------
export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

// ---- Safe zones (YouTube Shorts UI) ------------------------------------------
export const SAFE = {top: 180, bottom: 380, left: 70, right: 160} as const;
export const SAFE_RECT = {
	x: SAFE.left,
	y: SAFE.top,
	w: WIDTH - SAFE.left - SAFE.right, // 850
	h: HEIGHT - SAFE.top - SAFE.bottom, // 1360
} as const;
export const CX = SAFE_RECT.x + SAFE_RECT.w / 2; // 495 – horizontal centre of the safe zone
export const SAFE_BOTTOM_Y = HEIGHT - SAFE.bottom; // 1540

// ---- Locked brand palette ----------------------------------------------------
export const COLORS = {
	bg: '#0A0E17',
	panel: '#0F1624',
	safe: '#00F5D4', // safe / user / agent
	attack: '#FF3366', // attacker / warning / exploit
	data: '#FFB703', // data / token highlights
	neutral: '#8A94A6',
	paper: '#E8EDF5',
	text: '#E6F1FF',
} as const;

export type Role = 'safe' | 'attack' | 'data' | 'neutral' | 'paper';

export const ROLE_COLOR: Record<Role, string> = {
	safe: COLORS.safe,
	attack: COLORS.attack,
	data: COLORS.data,
	neutral: COLORS.neutral,
	paper: COLORS.paper,
};

export const alpha = (hex: string, a: number): string => {
	const h = hex.replace('#', '');
	if (h.length !== 6) {
		throw new Error(`alpha(): expected #RRGGBB, got "${hex}"`);
	}
	const n = parseInt(h, 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

// ---- Typography (monospace only, >= 38px on screen) ---------------------------
export const {fontFamily: MONO} = loadFont('normal', {
	weights: ['400', '700', '800'],
	subsets: ['latin'],
});

export const TYPE = {
	min: 38,
	label: 40,
	body: 44,
	title: 56,
	hero: 72,
} as const;
