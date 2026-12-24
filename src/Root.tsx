import React from 'react';
import {AbsoluteFill, Composition} from 'remotion';
import {AgentHijackMain, ExplainerMain, MainProps} from './Main';
import activeScript from './sync/script.json';
import activeTiming from './sync/timing.json';
import {COLORS, FPS, HEIGHT, MONO, WIDTH} from './theme';
import {makeVideo, Video} from './timeline';
import {AGENT_HIJACK} from './videos/agent-hijack';
import {CharacterSkit, CharacterSkitProps} from './skit/CharacterSkit';
import {buildSkitTimeline, SkitAssetsJson, SkitTimeline} from './skit/spec';
import skitJson from './sync/skit.json';
import skitTiming from './sync/skit-timing.json';
import skitAssets from './sync/skit-assets.json';

const defaultProps: MainProps = {showSafeZones: false, enableSfx: true, bgmVolume: 0.08};

/** The active video (src/sync). If script.json was just rewritten and not yet synced, show why instead of crashing Studio. */
let active: Video | null = null;
let activeError = '';
try {
	active = makeVideo(activeScript, activeTiming);
} catch (e) {
	activeError = (e as Error).message;
}

const NotSynced: React.FC = () => (
	<AbsoluteFill style={{background: COLORS.bg, color: COLORS.attack, fontFamily: MONO, fontSize: 40, padding: 90, justifyContent: 'center'}}>
		{activeError}
	</AbsoluteFill>
);

/** The active skit (src/sync/skit.json). A schema error is shown on screen instead of crashing Studio. */
let skit: SkitTimeline | null = null;
let skitError = '';
try {
	skit = buildSkitTimeline(skitJson, skitTiming);
} catch (e) {
	skitError = (e as Error).message;
}
const skitDefaults: CharacterSkitProps = {showSafeZones: false, enableSfx: true, showMissing: false};
const CharacterSkitComp: React.FC<CharacterSkitProps> = (p) =>
	skit ? (
		<CharacterSkit {...p} tl={skit} assets={skitAssets as SkitAssetsJson} />
	) : (
		<AbsoluteFill style={{background: COLORS.bg, color: COLORS.attack, fontFamily: MONO, fontSize: 34, padding: 90, whiteSpace: 'pre-wrap', justifyContent: 'center'}}>
			{skitError}
		</AbsoluteFill>
	);

const CyberExplainer: React.FC<MainProps> = (p) => (active ? <ExplainerMain {...p} video={active} /> : <NotSynced />);

export const RemotionRoot: React.FC = () => (
	<>
		<Composition
			id="CyberExplainer"
			component={CyberExplainer}
			durationInFrames={active ? active.totalFrames : 300}
			fps={FPS}
			width={WIDTH}
			height={HEIGHT}
			defaultProps={defaultProps}
		/>
		<Composition
			id="AgentHijack"
			component={AgentHijackMain}
			durationInFrames={AGENT_HIJACK.totalFrames}
			fps={FPS}
			width={WIDTH}
			height={HEIGHT}
			defaultProps={defaultProps}
		/>
		<Composition
			id="CharacterSkit"
			component={CharacterSkitComp}
			durationInFrames={skit ? skit.totalFrames : 300}
			fps={FPS}
			width={WIDTH}
			height={HEIGHT}
			defaultProps={skitDefaults}
		/>
	</>
);
