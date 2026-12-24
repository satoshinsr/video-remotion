import {staticFile} from 'remotion';

/** Transparent neon PNG icons in /public (2048×2048). */
export const PNG = {
	agent: 'agent-node.png',
	attacker: 'attacker-node.png',
	wristband: 'wristband-token.png',
	shieldLock: 'shield-lock.png',
	browserScan: 'browser-scan.png',
	emailOtp: 'email-otp.png',
	bankVault: 'bank-vault.png',
	phishingLogin: 'phishing-login.png',
	passkeyBio: 'passkey-bio.png',
	lockShattered: 'lock-shattered.png',
	cloudServer: 'cloud-server.png',
	scannerEye: 'scanner-eye.png',
} as const;

export type PngName = keyof typeof PNG;

export const pngSrc = (name: PngName): string => staticFile(PNG[name]);
