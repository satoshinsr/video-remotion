import {anchorFrame, makeVideo, SfxCue, SfxName} from '../../timeline';
import script from './script.json';
import timing from './timing.json';

/** "How a Webpage Hijacks Your AI Agent" – archived data for the AgentHijack composition. */
export const AGENT_HIJACK = makeVideo(script, timing);

const cue = (beat: number, anchor: string, sfx: SfxName, offset = 0, volume?: number): SfxCue => ({
	frame: anchorFrame(AGENT_HIJACK, beat, anchor) + offset,
	sfx,
	volume,
});

export const AGENT_HIJACK_SFX: SfxCue[] = [
	{frame: 2, sfx: 'glitch', volume: 0.6},
	cue(1, 'agent', 'blip'),
	cue(1, 'webpage', 'glitch', 18),
	cue(2, 'start', 'tick'),
	cue(2, 'obey', 'ping'),
	cue(3, 'merge', 'whoosh'),
	cue(4, 'white', 'whoosh'),
	cue(4, 'white', 'alert', 50),
	cue(5, 'ignore', 'tick'),
	cue(5, 'email', 'tick'),
	cue(5, 'code', 'glitch'),
	cue(6, 'notYou', 'blip', 18),
	cue(6, 'hitsAgent', 'glitch'),
	cue(7, 'logged', 'blip'),
	cue(7, 'logged', 'blip', 8),
	cue(7, 'logged', 'blip', 16),
	cue(8, 'fake', 'alert', 30),
	cue(8, 'code', 'ping', 12),
	cue(9, 'code', 'whoosh'),
	cue(9, 'token', 'whoosh'),
	cue(9, 'controls', 'alert'),
	cue(10, 'token', 'ping', 40),
	cue(10, 'walks', 'whoosh', 5),
	cue(11, 'access', 'tick'),
	cue(11, 'change', 'tick'),
	cue(11, 'lock', 'lock'),
	cue(12, 'post', 'blip'),
	cue(12, 'hidden', 'blip'),
	cue(12, 'inbox', 'blip'),
	cue(12, 'leak', 'alert'),
	cue(13, 'notRemove', 'glitch', 20),
	cue(14, 'passkey', 'ping'),
	cue(14, 'noPass', 'shatter'),
	cue(15, 'second', 'ping'),
	cue(15, 'email', 'tick'),
	cue(15, 'bank', 'tick'),
	cue(16, 'third', 'ping'),
	cue(16, 'third', 'alert', 34, 0.6),
	cue(17, 'supervised', 'whoosh'),
	cue(18, 'wouldYou', 'blip'),
	cue(18, 'below', 'ping'),
];
