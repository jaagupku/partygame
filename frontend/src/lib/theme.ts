import { browser } from '$app/env';
import { writable } from 'svelte/store';

export const APP_COLOR_MODES = ['light', 'dark', 'system'] as const;
export type AppColorMode = (typeof APP_COLOR_MODES)[number];

export const DEFINITION_THEME_MODES = ['light', 'dark', 'system'] as const;
export type DefinitionThemeMode = (typeof DEFINITION_THEME_MODES)[number];

export type ThemePaletteId = 'party' | 'midnight' | 'candy' | 'forest';

export type DefinitionTheme = {
	mode?: DefinitionThemeMode;
	palette?: ThemePaletteId;
	background?: string | null;
	surface?: string | null;
	ink?: string | null;
	primary?: string | null;
	accent?: string | null;
};

export type ResolvedPalette = {
	background: string;
	backgroundAlt: string;
	backgroundWarm: string;
	surface: string;
	surfaceStrong: string;
	border: string;
	ink: string;
	subtle: string;
	primary: string;
	primaryStrong: string;
	accent: string;
	accentStrong: string;
	danger: string;
	dangerStrong: string;
};

type ThemeMode = 'light' | 'dark';
type ThemeVariables = Record<string, string>;

export const DEFAULT_DEFINITION_THEME: Required<Pick<DefinitionTheme, 'mode' | 'palette'>> = {
	mode: 'system',
	palette: 'party'
};

export const THEME_PALETTES: Record<
	ThemePaletteId,
	{ label: string; light: ResolvedPalette; dark: ResolvedPalette }
> = {
	party: {
		label: 'Party',
		light: {
			background: '#f3f3f9',
			backgroundAlt: '#f3f3f9',
			backgroundWarm: '#f3f3f9',
			surface: '#ffffff',
			surfaceStrong: '#ffffff',
			border: '#d9dae6',
			ink: '#14152a',
			subtle: '#565a77',
			primary: '#c8f03c',
			primaryStrong: '#4f6600',
			accent: '#7cc8ff',
			accentStrong: '#0b6aa8',
			danger: '#c2401f',
			dangerStrong: '#a93315'
		},
		dark: {
			background: '#10111c',
			backgroundAlt: '#10111c',
			backgroundWarm: '#10111c',
			surface: '#1c1e30',
			surfaceStrong: '#1c1e30',
			border: '#2a2d44',
			ink: '#f4f4f8',
			subtle: '#a7a9c0',
			primary: '#d4f25a',
			primaryStrong: '#d4f25a',
			accent: '#7cc8ff',
			accentStrong: '#7cc8ff',
			danger: '#ff8a6b',
			dangerStrong: '#ff8a6b'
		}
	},
	midnight: {
		label: 'Midnight',
		light: {
			background: '#eef6ff',
			backgroundAlt: '#e0e7ff',
			backgroundWarm: '#fef3c7',
			surface: 'rgba(255, 255, 255, 0.8)',
			surfaceStrong: 'rgba(255, 255, 255, 0.94)',
			border: 'rgba(30, 41, 59, 0.14)',
			ink: '#172033',
			subtle: '#52617a',
			primary: '#2563eb',
			primaryStrong: '#1d4ed8',
			accent: '#d946ef',
			accentStrong: '#c026d3',
			danger: '#ef4444',
			dangerStrong: '#dc2626'
		},
		dark: {
			background: '#020617',
			backgroundAlt: '#111827',
			backgroundWarm: '#251638',
			surface: 'rgba(15, 23, 42, 0.82)',
			surfaceStrong: 'rgba(30, 41, 59, 0.96)',
			border: 'rgba(191, 219, 254, 0.2)',
			ink: '#eff6ff',
			subtle: '#bfdbfe',
			primary: '#60a5fa',
			primaryStrong: '#3b82f6',
			accent: '#e879f9',
			accentStrong: '#d946ef',
			danger: '#fb7185',
			dangerStrong: '#f43f5e'
		}
	},
	candy: {
		label: 'Candy',
		light: {
			background: '#fff1f2',
			backgroundAlt: '#ecfeff',
			backgroundWarm: '#fef9c3',
			surface: 'rgba(255, 255, 255, 0.82)',
			surfaceStrong: 'rgba(255, 255, 255, 0.95)',
			border: 'rgba(136, 19, 55, 0.14)',
			ink: '#3b1722',
			subtle: '#7f5361',
			primary: '#e11d48',
			primaryStrong: '#be123c',
			accent: '#06b6d4',
			accentStrong: '#0891b2',
			danger: '#dc2626',
			dangerStrong: '#b91c1c'
		},
		dark: {
			background: '#2a1020',
			backgroundAlt: '#0f2730',
			backgroundWarm: '#33220c',
			surface: 'rgba(62, 24, 45, 0.8)',
			surfaceStrong: 'rgba(76, 29, 56, 0.95)',
			border: 'rgba(251, 207, 232, 0.2)',
			ink: '#fff7fb',
			subtle: '#f9a8d4',
			primary: '#fb7185',
			primaryStrong: '#f43f5e',
			accent: '#22d3ee',
			accentStrong: '#06b6d4',
			danger: '#fca5a5',
			dangerStrong: '#f87171'
		}
	},
	forest: {
		label: 'Forest',
		light: {
			background: '#f0fdf4',
			backgroundAlt: '#dcfce7',
			backgroundWarm: '#fef3c7',
			surface: 'rgba(255, 255, 255, 0.8)',
			surfaceStrong: 'rgba(255, 255, 255, 0.94)',
			border: 'rgba(20, 83, 45, 0.14)',
			ink: '#14331f',
			subtle: '#4b7057',
			primary: '#16a34a',
			primaryStrong: '#15803d',
			accent: '#ca8a04',
			accentStrong: '#a16207',
			danger: '#dc2626',
			dangerStrong: '#b91c1c'
		},
		dark: {
			background: '#052e16',
			backgroundAlt: '#064e3b',
			backgroundWarm: '#29220e',
			surface: 'rgba(20, 83, 45, 0.78)',
			surfaceStrong: 'rgba(21, 128, 61, 0.9)',
			border: 'rgba(187, 247, 208, 0.2)',
			ink: '#f0fdf4',
			subtle: '#bbf7d0',
			primary: '#4ade80',
			primaryStrong: '#22c55e',
			accent: '#facc15',
			accentStrong: '#eab308',
			danger: '#f87171',
			dangerStrong: '#ef4444'
		}
	}
};

/*
 * Everything below is the same for every palette. Change a colour here and it changes everywhere:
 * components only use the `--party-*` variables made from these (theme-colors.test.ts checks that).
 */

/** Answer tiles, in order. The same colour marks the same option on the TV and on every phone. */
export const OPTION_COLORS = [
	'#7cc8ff',
	'#ffb36b',
	'#c4a8ff',
	'#7de0b8',
	'#ff9fb8',
	'#f4e07a',
	'#9aa8ff',
	'#e4e4ee'
];

/** Avatar backgrounds: the option colours and a few more, so twelve players can differ. */
export const AVATAR_COLORS = [...OPTION_COLORS, '#5fd4e6', '#ff8f6b', '#b6e36b', '#e58bff'];

/** One colour per answer type in the editor; the light ones are readable as text on white. */
const ANSWER_TYPE_COLORS: Record<ThemeMode, Record<string, string>> = {
	light: {
		radio: '#1f6fae',
		checkbox: '#4a55c8',
		text: '#7a6400',
		number: '#a65400',
		ordering: '#7448c4',
		map: '#16785a',
		drawing: '#b03a62',
		buzzer: '#0f7488',
		none: '#565a77'
	},
	dark: {
		radio: '#7cc8ff',
		checkbox: '#9aa8ff',
		text: '#f4e07a',
		number: '#ffb36b',
		ordering: '#c4a8ff',
		map: '#7de0b8',
		drawing: '#ff9fb8',
		buzzer: '#5fd4e6',
		none: '#a7a9c0'
	}
};

/** Status colours: right, nearly right, missing, wrong. */
const STATUS = {
	success: '#16a34a',
	successStrong: '#047857',
	correct: '#22c55e',
	correctDark: '#14532d',
	warm: '#7c2d12',
	warmStrong: '#9a3412',
	warmLabel: '#c2410c',
	warning: '#92400e',
	warningStrong: '#b45309',
	warningFill: '#f59e0b',
	critical: '#7f1d1d',
	criticalStrong: '#991b1b',
	criticalLabel: '#b91c1c',
	cautionInkLight: '#8a5200',
	cautionInkDark: '#ffb36b'
};

/** The colour that covers a picture around the blur circle until the editor picks another. */
export const DEFAULT_COVER_COLOR = '#0f172a';

/** Dark or light text for coloured fills. */
const TILE_INK = '#10111c';
const TILE_INK_LIGHT = '#ffffff';

/** Colours that do not follow light or dark mode. */
function fixedThemeVariables(): ThemeVariables {
	const media = THEME_PALETTES.party.dark;
	return {
		// Text on answer tiles, avatars and other coloured fills.
		'--party-tile-ink': TILE_INK,
		// Around and on top of pictures and videos, which always sit on a dark ground.
		'--party-media-bg': media.background,
		'--party-media-deep': '#0a0b12',
		'--party-media-surface': media.surface,
		'--party-media-ink': media.ink,
		'--party-media-subtle': '#c9cbe0',
		'--party-media-border': '#4a4e6b',
		'--party-media-highlight': media.primary,
		'--party-media-danger': media.danger,
		// Drawings, product photos and the QR code.
		'--party-paper': '#ffffff',
		'--party-paper-ink': '#4a4e6b',
		'--party-buzzer': '#ff6b5e',
		'--party-buzzer-edge': '#b8433a',
		// Pins and rings on the map, which has the same light tiles in both modes.
		'--party-map-bg': '#e2e8f0',
		'--party-map-ink': '#0f172a',
		'--party-map-guess': '#0ea5e9',
		'--party-map-area': '#0284c7',
		'--party-map-correct': '#10b981',
		'--party-map-band': '#f59e0b',
		'--party-map-zero': '#ef4444',
		'--party-shadow': 'rgb(0 0 0 / 0.35)',
		'--party-scrim': 'rgb(0 0 0 / 0.6)'
	};
}

const APP_THEME_STORAGE_KEY = 'partyGameColorMode';

function getSystemMode(): 'light' | 'dark' {
	if (!browser || !window.matchMedia) {
		return 'light';
	}
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function isColorMode(value: unknown): value is AppColorMode {
	return typeof value === 'string' && APP_COLOR_MODES.includes(value as AppColorMode);
}

function readInitialMode(): AppColorMode {
	if (!browser) {
		return 'system';
	}
	const stored = localStorage.getItem(APP_THEME_STORAGE_KEY);
	return isColorMode(stored) ? stored : 'system';
}

export const appColorMode = writable<AppColorMode>(readInitialMode());

export function resolveThemeMode(
	mode: DefinitionThemeMode | AppColorMode | undefined
): 'light' | 'dark' {
	return mode === 'light' || mode === 'dark' ? mode : getSystemMode();
}

function resolveScopedThemeMode(mode: DefinitionThemeMode | undefined): 'light' | 'dark' {
	if (mode === 'light' || mode === 'dark') {
		return mode;
	}
	if (browser) {
		const colorMode = document.documentElement.dataset.colorMode;
		if (colorMode === 'light' || colorMode === 'dark') {
			return colorMode;
		}
	}
	return getSystemMode();
}

function semanticThemeVariables(palette: ResolvedPalette, mode: ThemeMode): ThemeVariables {
	const variables: ThemeVariables = {
		'--party-success': STATUS.success,
		'--party-success-strong': STATUS.successStrong,
		// Text and thin lines that ask for attention without being wrong.
		'--party-caution-ink': mode === 'dark' ? STATUS.cautionInkDark : STATUS.cautionInkLight,
		'--party-warm': STATUS.warm,
		'--party-warm-strong': STATUS.warmStrong,
		'--party-warning': STATUS.warning,
		'--party-warning-strong': STATUS.warningStrong,
		'--party-critical': STATUS.critical,
		'--party-critical-strong': STATUS.criticalStrong,
		'--party-soft-surface': `color-mix(in srgb, ${palette.surfaceStrong}, ${palette.backgroundAlt} 18%)`,
		'--party-raised-surface': `color-mix(in srgb, ${palette.surfaceStrong}, white 5%)`,
		'--party-muted-control': `color-mix(in srgb, ${palette.surfaceStrong}, ${palette.ink} 10%)`,
		'--party-soft-primary-border': `color-mix(in srgb, ${palette.primary}, ${palette.border} 55%)`,
		'--party-soft-primary-bg': `color-mix(in srgb, ${palette.primary}, ${palette.surfaceStrong} 84%)`,
		'--party-soft-primary-text': `color-mix(in srgb, ${palette.primaryStrong}, ${palette.ink} 22%)`,
		'--party-soft-accent-border': `color-mix(in srgb, ${palette.accent}, ${palette.border} 55%)`,
		'--party-soft-accent-bg': `color-mix(in srgb, ${palette.accent}, ${palette.surfaceStrong} 84%)`,
		'--party-soft-accent-text': `color-mix(in srgb, ${palette.accentStrong}, ${palette.ink} 22%)`,
		'--party-soft-danger-border': `color-mix(in srgb, ${palette.danger}, ${palette.border} 55%)`,
		'--party-soft-danger-bg': `color-mix(in srgb, ${palette.danger}, ${palette.surfaceStrong} 84%)`,
		'--party-soft-danger-text': `color-mix(in srgb, ${palette.dangerStrong}, ${palette.ink} 22%)`,
		'--party-soft-success-border': `color-mix(in srgb, ${STATUS.success}, ${palette.border} 38%)`,
		'--party-soft-success-bg': `color-mix(in srgb, ${STATUS.success}, ${palette.surfaceStrong} 78%)`,
		'--party-soft-success-text': palette.ink,
		'--party-soft-success-label': `color-mix(in srgb, ${STATUS.successStrong}, ${palette.ink} 24%)`,
		'--party-soft-correct-border': `color-mix(in srgb, ${STATUS.correct}, ${palette.border} 32%)`,
		'--party-soft-correct-bg': `color-mix(in srgb, ${STATUS.correct}, ${palette.surfaceStrong} 64%)`,
		'--party-soft-correct-text': '#052e16',
		'--party-soft-correct-label': STATUS.successStrong,
		'--party-soft-warm-border': `color-mix(in srgb, ${palette.accent}, ${palette.border} 35%)`,
		'--party-soft-warm-bg': `color-mix(in srgb, ${palette.accent}, ${palette.surfaceStrong} 64%)`,
		'--party-soft-warm-text': '#431407',
		'--party-soft-warm-label': STATUS.warmLabel,
		'--party-soft-warning-border': `color-mix(in srgb, ${STATUS.warningFill}, ${palette.border} 28%)`,
		'--party-soft-warning-bg': `color-mix(in srgb, ${STATUS.warningFill}, ${palette.surfaceStrong} 62%)`,
		'--party-soft-warning-text': '#451a03',
		'--party-soft-warning-label': STATUS.warningStrong,
		'--party-soft-critical-border': `color-mix(in srgb, ${palette.danger}, ${palette.border} 25%)`,
		'--party-soft-critical-bg': `color-mix(in srgb, ${palette.danger}, ${palette.surfaceStrong} 64%)`,
		'--party-soft-critical-text': '#450a0a',
		'--party-soft-critical-label': STATUS.criticalLabel
	};

	if (mode === 'dark') {
		return {
			...variables,
			'--party-soft-correct-bg': `color-mix(in srgb, ${STATUS.correctDark}, ${palette.surfaceStrong} 34%)`,
			'--party-soft-correct-text': '#f0fdf4',
			'--party-soft-correct-label': '#bbf7d0',
			'--party-soft-warm-bg': `color-mix(in srgb, ${STATUS.warm}, ${palette.surfaceStrong} 34%)`,
			'--party-soft-warm-text': palette.ink,
			'--party-soft-warm-label': '#fed7aa',
			'--party-soft-warning-bg': `color-mix(in srgb, ${STATUS.warning}, ${palette.surfaceStrong} 32%)`,
			'--party-soft-warning-text': palette.ink,
			'--party-soft-warning-label': '#fed7aa',
			'--party-soft-critical-bg': `color-mix(in srgb, ${STATUS.critical}, ${palette.surfaceStrong} 30%)`,
			'--party-soft-critical-text': palette.ink,
			'--party-soft-critical-label': '#fecaca'
		};
	}

	return variables;
}

/** Relative luminance (WCAG) of a hex colour, or null for any other notation. */
function luminance(color: string): number | null {
	const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1];
	if (!hex) return null;
	const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
	const [r, g, b] = [0, 2, 4].map((start) => {
		const channel = parseInt(full.slice(start, start + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Whether large text in one colour can be told from the other; unknown notations pass. */
function readable(a: string, b: string): boolean {
	const [first, second] = [luminance(a), luminance(b)];
	if (first === null || second === null) return true;
	return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05) >= 3;
}

/** Black or white, whichever reads on a solid fill of `color`. Falls back to white for non-hex. */
export function readableOn(color: string): string {
	const light = luminance(color);
	return light !== null && light > 0.179 ? TILE_INK : TILE_INK_LIGHT;
}

export function paletteThemeVariables(palette: ResolvedPalette, mode: ThemeMode): ThemeVariables {
	return {
		'--party-bg-a': palette.background,
		'--party-bg-b': palette.backgroundAlt,
		'--party-bg-c': palette.backgroundWarm,
		'--party-surface': palette.surface,
		'--party-surface-strong': palette.surfaceStrong,
		'--party-border': palette.border,
		'--party-ink': palette.ink,
		'--party-subtle': palette.subtle,
		'--party-primary': palette.primary,
		'--party-primary-strong': palette.primaryStrong,
		'--party-on-primary': readableOn(palette.primary),
		// The primary colour as text or a thin line on the background.
		'--party-primary-ink': mode === 'dark' ? palette.primary : palette.primaryStrong,
		'--party-accent': palette.accent,
		'--party-on-accent': readableOn(palette.accent),
		'--party-on-danger': readableOn(palette.danger),
		'--party-accent-strong': palette.accentStrong,
		'--party-danger': palette.danger,
		'--party-danger-strong': palette.dangerStrong,
		...semanticThemeVariables(palette, mode),
		...Object.fromEntries(
			Object.entries(ANSWER_TYPE_COLORS[mode]).map(([kind, color]) => [
				`--party-type-${kind}`,
				color
			])
		),
		...fixedThemeVariables()
	};
}

function cssDeclarations(variables: ThemeVariables): string {
	return Object.entries(variables)
		.map(([property, value]) => `${property}:${value}`)
		.join(';');
}

/** The app's colours as a style sheet, sent with the page so that it is right on first paint. */
export function appThemeStyleSheet(): string {
	const rule = (mode: ThemeMode) =>
		`:root{color-scheme:${mode};${cssDeclarations(paletteThemeVariables(THEME_PALETTES.party[mode], mode))}}`;
	return `${rule('light')}@media (prefers-color-scheme:dark){${rule('dark')}}`;
}

function applyPaletteToElement(element: HTMLElement, palette: ResolvedPalette, mode: ThemeMode) {
	for (const [property, value] of Object.entries(paletteThemeVariables(palette, mode))) {
		element.style.setProperty(property, value);
	}
}

export function normalizeDefinitionTheme(theme?: DefinitionTheme | null): DefinitionTheme {
	return {
		mode: theme?.mode ?? DEFAULT_DEFINITION_THEME.mode,
		palette: theme?.palette ?? DEFAULT_DEFINITION_THEME.palette,
		background: theme?.background,
		surface: theme?.surface,
		ink: theme?.ink,
		primary: theme?.primary,
		accent: theme?.accent
	};
}

export function definitionThemeStyle(theme?: DefinitionTheme | null): string {
	const normalized = normalizeDefinitionTheme(theme);
	const mode = resolveScopedThemeMode(normalized.mode);
	const palette = THEME_PALETTES[normalized.palette ?? 'party'] ?? THEME_PALETTES.party;
	let inkPrimary = '';
	const colors: ResolvedPalette = {
		...palette[mode],
		background: normalized.background ?? palette[mode].background,
		backgroundAlt: normalized.background ?? palette[mode].backgroundAlt,
		surface: normalized.surface ?? palette[mode].surface,
		surfaceStrong: normalized.surface ?? palette[mode].surfaceStrong,
		ink: normalized.ink ?? palette[mode].ink,
		subtle: normalized.ink ?? palette[mode].subtle,
		primary: normalized.primary ?? palette[mode].primary,
		primaryStrong: normalized.primary ?? palette[mode].primaryStrong,
		accent: normalized.accent ?? palette[mode].accent,
		accentStrong: normalized.accent ?? palette[mode].accentStrong
	};
	// Text stands straight on the background. Custom colours chosen for text on cards may not
	// read there: then the custom card colour becomes the background, or the text changes.
	if (!readable(colors.ink, colors.background)) {
		if (normalized.surface && readable(colors.ink, normalized.surface)) {
			colors.background = colors.backgroundAlt = normalized.surface;
		} else {
			colors.ink = readableOn(colors.background);
			colors.subtle = `color-mix(in srgb, ${colors.ink}, ${colors.background} 25%)`;
			colors.border = `color-mix(in srgb, ${colors.background}, ${colors.ink} 22%)`;
		}
		colors.surface =
			colors.surfaceStrong = `color-mix(in srgb, ${colors.background}, ${colors.ink} 8%)`;
	}
	if (!readable(mode === 'dark' ? colors.primary : colors.primaryStrong, colors.background)) {
		inkPrimary = colors.ink;
	}
	return cssDeclarations({
		...paletteThemeVariables(colors, mode),
		...(inkPrimary ? { '--party-primary-ink': inkPrimary } : {})
	});
}

function applyAppMode(mode: AppColorMode) {
	if (!browser) {
		return;
	}
	const resolvedMode = resolveThemeMode(mode);
	const root = document.documentElement;
	root.dataset.colorMode = resolvedMode;
	root.dataset.themePreference = mode;
	root.style.colorScheme = resolvedMode;
	applyPaletteToElement(root, THEME_PALETTES.party[resolvedMode], resolvedMode);
	localStorage.setItem(APP_THEME_STORAGE_KEY, mode);
}

if (browser) {
	appColorMode.subscribe(applyAppMode);
	window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
		appColorMode.update((mode) => mode);
	});
}
