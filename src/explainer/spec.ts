import type {PngName} from '../assets';
import type {IconName} from '../components/Icons';
import type {SfxName} from '../timeline';
import type {Role} from '../theme';

/**
 * Data-driven diagram for one beat, stored as `scene` in src/sync/script.json and
 * rendered by <GenericScene>. Coordinates are canvas pixels (centre points);
 * keep them inside the safe zone: x 110–880, y 330–1500 (the title sits above y 300).
 *
 * `At` (when something appears / changes):
 *   - a cue name from the beat's `cues`  → the frame that phrase is spoken
 *   - a number 0–1                       → that fraction of the beat
 *   - a negative number                  → already visible on the beat's first frame
 */
export type At = string | number;

export type NodeSpec = {
	id: string;
	x: number;
	y: number;
	w?: number;
	h?: number;
	role?: Role;
	/** One of the 12 neon PNGs in /public (preferred). */
	img?: PngName;
	/** Fallback stroke icon when no PNG fits. */
	icon?: IconName;
	label?: string;
	labelPos?: 'below' | 'above' | 'right' | 'inside';
	at?: At;
	pulse?: boolean;
	circle?: boolean;
	dashed?: boolean;
	/** Switch colour (and optionally label/PNG) when a cue is spoken, e.g. safe → attack. */
	turn?: {at: At; role: Role; label?: string; img?: PngName};
	/** Draw a red X over the node. */
	cross?: At;
	/** Fade the node to 30 %. */
	dim?: At;
	/** Short shake (hit / breach). */
	shake?: At;
};

export type ArrowSpec = {
	from: string;
	to: string;
	role?: Role;
	style?: 'solid' | 'dashed' | 'pulse';
	at?: At;
	bend?: number;
	/** A labelled packet that travels the arrow. */
	packet?: {label?: string; icon?: IconName; role?: Role; at?: At; /** Park the packet at the end (default: it vanishes on arrival). */ stay?: boolean};
	/** Fade the arrow out (link cut). */
	cut?: At;
};

export type ChipSpec = {
	text: string;
	x: number;
	y: number;
	role?: Role;
	at?: At;
	filled?: boolean;
	size?: number;
	/** Strike the chip through. */
	strike?: At;
};

export type BoxSpec = {
	x: number;
	y: number;
	w: number;
	h: number;
	label?: string;
	role?: Role;
	at?: At;
	dashed?: boolean;
};

export type TerminalSpec = {
	title?: string;
	x?: number;
	y?: number;
	w?: number;
	h?: number;
	role?: Role;
	at?: At;
	lines: {text: string; at?: At}[];
};

export type SceneSpec = {
	/** Colour of the beat title (default safe). */
	tone?: Role;
	boxes?: BoxSpec[];
	nodes?: NodeSpec[];
	arrows?: ArrowSpec[];
	chips?: ChipSpec[];
	terminal?: TerminalSpec;
	/** Extra SFX on top of the automatic ones. */
	sfx?: {at: At; sfx: SfxName; volume?: number}[];
	/** Turn off automatic SFX for this beat. */
	autoSfx?: boolean;
};
