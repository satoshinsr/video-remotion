import React from 'react';
import {Audio, getStaticFiles, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {CyberCanvas} from './components/CyberCanvas';
import {SceneShell, SfxTrack} from './components/Primitives';
import {GenericScene} from './explainer/GenericScene';
import {explainerSfx} from './explainer/resolve';
import {SCENES} from './scenes';
import {Role} from './theme';
import {Beat, SfxCue, Video, VideoContext} from './timeline';
import {AGENT_HIJACK, AGENT_HIJACK_SFX} from './videos/agent-hijack';

export type MainProps = {
	/** Tint the YouTube Shorts UI margins to check framing. */
	showSafeZones: boolean;
	/** Play the quiet SFX in public/sfx/. */
	enableSfx: boolean;
	/** Background music level for public/bgm.mp3 (0 = off). Ignored when the file isn't there. */
	bgmVolume?: number;
};

/** Drift, grain and BGM settings for one composition. */
type Look = {drift: number; grain: number; bgm: boolean};
const PLAIN: Look = {drift: 0, grain: 0, bgm: false};
const PRODUCED: Look = {drift: 0.04, grain: 0.03, bgm: true};

export const BGM_FILE = 'bgm.mp3';
const BGM_FADE_IN = 15; // frames, avoids a click on frame 0
const BGM_FADE_OUT = 60; // frames = 2 s at 30 fps

/** True when public/bgm.mp3 exists (works in Studio and when rendering). */
const hasBgm = (): boolean => {
	try {
		return getStaticFiles().some((f) => f.name === BGM_FILE);
	} catch {
		return false;
	}
};

/**
 * Looped low-level music bed: fades in over 0.5 s and out over the last 2 s of the video.
 * The fade uses the composition frame: a volume callback would restart on every loop.
 */
const BgmTrack: React.FC<{volume: number; total: number}> = ({volume, total}) => {
	const frame = useCurrentFrame();
	const fade = interpolate(frame, [0, BGM_FADE_IN, total - BGM_FADE_OUT, total - 1], [0, 1, 1, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return <Audio src={staticFile(BGM_FILE)} loop volume={volume * fade} />;
};

/** Shared shell: one <Sequence> per beat, the voiceover from timing.json, optional SFX. */
const VideoMain: React.FC<
	MainProps & {
		video: Video;
		sfx: SfxCue[];
		look: Look;
		labelRole: (b: Beat) => Role;
		renderScene: (b: Beat, i: number) => React.ReactNode;
	}
> = ({video, sfx, look, labelRole, renderScene, showSafeZones, enableSfx, bgmVolume = 0.08}) => (
	<VideoContext.Provider value={video}>
		<CyberCanvas showSafeZones={showSafeZones} grain={look.grain}>
			{video.beats.map((b, i) => (
				<Sequence key={b.id} from={b.from} durationInFrames={b.to - b.from} name={`${String(b.id).padStart(2, '0')} ${b.title}`}>
					<SceneShell beat={b} labelRole={labelRole(b)} drift={look.drift}>
						{renderScene(b, i)}
					</SceneShell>
				</Sequence>
			))}
			{/* Voiceover starts at frame 0; file name comes from timing.json. */}
			<Audio src={staticFile(video.audioFile)} />
			{enableSfx ? <SfxTrack cues={sfx} /> : null}
			{look.bgm && bgmVolume > 0 && hasBgm() ? <BgmTrack volume={bgmVolume} total={video.totalFrames} /> : null}
		</CyberCanvas>
	</VideoContext.Provider>
);

// ---- AgentHijack: archived video with bespoke per-beat scenes ----------------------
const AGENT_LABEL_ROLE: Record<number, Role> = {
	1: 'safe', 4: 'attack', 5: 'attack', 6: 'attack', 8: 'attack', 9: 'attack', 10: 'data', 11: 'attack', 13: 'attack',
};

export const AgentHijackMain: React.FC<MainProps> = (props) => {
	if (SCENES.length !== AGENT_HIJACK.beats.length) {
		throw new Error(`AgentHijack: ${SCENES.length} scene components for ${AGENT_HIJACK.beats.length} beats`);
	}
	return (
		<VideoMain
			{...props}
			video={AGENT_HIJACK}
			sfx={AGENT_HIJACK_SFX}
			look={PLAIN}
			labelRole={(b) => AGENT_LABEL_ROLE[b.id] ?? 'safe'}
			renderScene={(_, i) => {
				const Scene = SCENES[i];
				return <Scene />;
			}}
		/>
	);
};

// ---- CyberExplainer: any video from src/sync/script.json + timing.json ---------------
export const ExplainerMain: React.FC<MainProps & {video: Video}> = ({video, ...props}) => (
	<VideoMain
		{...props}
		video={video}
		sfx={explainerSfx(video)}
		look={PRODUCED}
		labelRole={(b) => b.scene?.tone ?? 'safe'}
		renderScene={(b) => <GenericScene beat={b} />}
	/>
);
