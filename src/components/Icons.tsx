import React from 'react';

/** Stroke-based 24×24 icon paths. Rendered inside <Icon> or nested in SVG (packets). */
export const ICON_PATHS = {
	chat: (
		<>
			<path d="M4 5h16v11H10l-5 4v-4H4z" />
			<path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" strokeWidth={3} />
		</>
	),
	bot: (
		<>
			<rect x="5" y="8" width="14" height="11" rx="2.5" />
			<path d="M12 4.5V8" />
			<circle cx="12" cy="3.5" r="1.2" />
			<path d="M9.5 13h.01M14.5 13h.01" strokeWidth={3} />
			<path d="M9.5 16.2h5" />
			<path d="M3 12.5v2M21 12.5v2" />
		</>
	),
	browser: (
		<>
			<rect x="3" y="4" width="18" height="16" rx="2" />
			<path d="M3 8.5h18" />
			<path d="M6 6.3h.01M8.5 6.3h.01" strokeWidth={2.4} />
		</>
	),
	mail: (
		<>
			<rect x="3" y="6" width="18" height="13" rx="2" />
			<path d="M3.5 7l8.5 6.5L20.5 7" />
		</>
	),
	cart: (
		<>
			<path d="M3 4h2.2l2.3 10.5h10.2L20 8H6.4" />
			<circle cx="9" cy="19" r="1.4" />
			<circle cx="17" cy="19" r="1.4" />
		</>
	),
	page: (
		<>
			<path d="M6 3h9l4 4v14H6z" />
			<path d="M15 3v4h4" />
			<path d="M9 11h7M9 14.5h7M9 18h4" />
		</>
	),
	note: (
		<>
			<path d="M5 4h14v11l-5 5H5z" />
			<path d="M14 20v-5h5" />
			<path d="M8 8.5h8M8 12h5" />
		</>
	),
	eye: (
		<>
			<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z" />
			<circle cx="12" cy="12" r="3" />
		</>
	),
	eyeOff: (
		<>
			<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z" />
			<circle cx="12" cy="12" r="3" />
			<path d="M3.5 3.5l17 17" />
		</>
	),
	key: (
		<>
			<circle cx="7.5" cy="15.5" r="4" />
			<path d="M10.5 12.5L20 3M16 7l3 3M13.5 9.5l2 2" />
		</>
	),
	bank: (
		<>
			<path d="M3 9.5L12 4l9 5.5z" />
			<path d="M5.5 10v7.5M10 10v7.5M14 10v7.5M18.5 10v7.5" />
			<path d="M3 20h18" />
		</>
	),
	cloud: <path d="M7 18.5h10.5a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.6A3.5 3.5 0 0 0 7 18.5z" />,
	lock: (
		<>
			<rect x="5" y="11" width="14" height="10" rx="2" />
			<path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
			<path d="M12 15v2.5" />
		</>
	),
	shield: <path d="M12 3l8 3v6c0 5-3.5 8.2-8 9.5C7.5 20.2 4 17 4 12V6z" />,
	user: (
		<>
			<circle cx="12" cy="8" r="4" />
			<path d="M4 21c0-4.2 3.6-6.5 8-6.5s8 2.3 8 6.5" />
		</>
	),
	attacker: (
		<>
			<path d="M4 21c0-4.5 3-7 8-7s8 2.5 8 7" />
			<path d="M6.5 11.5C6.5 6.5 8.8 3 12 3s5.5 3.5 5.5 8.5" />
			<path d="M7.5 10.2h9" />
			<path d="M9.3 10.2l1.2 1.3M14.7 10.2l-1.2 1.3" />
		</>
	),
	server: (
		<>
			<rect x="4" y="4" width="16" height="6.5" rx="1.5" />
			<rect x="4" y="13.5" width="16" height="6.5" rx="1.5" />
			<path d="M7.5 7.25h.01M7.5 16.75h.01" strokeWidth={2.6} />
			<path d="M11 7.25h5.5M11 16.75h5.5" />
		</>
	),
	terminal: (
		<>
			<rect x="3" y="4" width="18" height="16" rx="2" />
			<path d="M7 9.5l3 2.5-3 2.5M12.5 15h4.5" />
		</>
	),
	check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
	fingerprint: (
		<>
			<path d="M5 9.5a7.5 7.5 0 0 1 14 0" />
			<path d="M4.5 14a7.5 7.5 0 0 0 .7 3" />
			<path d="M19.5 12.5c0 2.5-.3 4.5-1.2 6.5" />
			<path d="M8 12a4 4 0 0 1 8 0c0 3-.4 5.4-1.6 8" />
			<path d="M12 12c0 3.3-.6 6-2 8.5" />
			<path d="M8 15.5c0 1.5-.3 2.8-1 4" />
		</>
	),
	cursor: <path d="M5 3l13 7.3-6.2 1.5L9 18.5z" />,
	token: (
		<>
			<rect x="2.5" y="6.5" width="19" height="11" rx="2.5" />
			<path d="M6.5 12h5M15 9.8v4.4M17.2 12h-4.4" />
		</>
	),
	humanCheck: (
		<>
			<circle cx="9" cy="7.5" r="3.5" />
			<path d="M2.5 20c0-3.8 2.9-6 6.5-6 1.4 0 2.6.3 3.6.9" />
			<path d="M14 18l2.3 2.3L21 15.5" />
		</>
	),
	upvote: <path d="M12 3.5l7.5 8.5h-4.3v8.5H8.8V12H4.5z" />,
	alert: (
		<>
			<path d="M12 3.5L22 20H2z" />
			<path d="M12 10v4.5M12 17.3h.01" />
		</>
	),
	sandbox: (
		<>
			<path d="M3 8l9-5 9 5v8.5L12 21.5 3 16.5z" />
			<path d="M3 8l9 5 9-5M12 13v8.5" />
		</>
	),
	clock: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3.5 2" />
		</>
	),
	x: <path d="M6 6l12 12M18 6L6 18" />,
} as const;

export type IconName = keyof typeof ICON_PATHS;

export const Icon: React.FC<{
	name: IconName;
	size?: number;
	color?: string;
	stroke?: number;
	style?: React.CSSProperties;
}> = ({name, size = 64, color = 'currentColor', stroke = 1.8, style}) => (
	<svg
		viewBox="0 0 24 24"
		width={size}
		height={size}
		fill="none"
		stroke={color}
		strokeWidth={stroke}
		strokeLinecap="round"
		strokeLinejoin="round"
		style={{display: 'block', overflow: 'visible', ...style}}
	>
		{ICON_PATHS[name]}
	</svg>
);
