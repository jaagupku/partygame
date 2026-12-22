import { describe, expect, it } from 'vitest';

import { appThemeStyleSheet, definitionThemeStyle } from '#lib/theme.js';

const sources = import.meta.glob<string>(
	['/src/**/*.svelte', '/src/**/*.css', '/src/**/*.ts', '!/src/**/*.test.ts'],
	{ query: '?raw', import: 'default', eager: true }
);

/** Files whose colours are content or belong to something outside the app's own look. */
const NOT_THEME = [
	'/src/lib/theme.ts',
	'/src/lib/drawing-codec.ts', // the pens
	'/src/lib/components/DrawingInput.svelte', // pen and paper on the canvas
	'/src/lib/components/DrawingDisplay.svelte',
	'/src/lib/openfreemap-style.ts', // map tiles
	'/src/lib/qr-code.ts', // has to stay dark on white to scan
	'/src/lib/avatar-presets.ts', // the animals
	'/src/lib/components/ImageQuestionMedia.svelte', // light sweeping over a blurred picture
	'/src/lib/components/YouTubePlayer.svelte', // black behind a video
	'/src/lib/components/endgame/CelebrationBackground.svelte', // fireworks
	'/src/lib/components/phone/WaitingNames.svelte' // a mask
];

const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?!\w)|\b(?:rgb|hsl)a?\(/gi;
const TAILWIND_COLOR =
	/\b(?:bg|text|border|ring|fill|stroke|from|to|via)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

describe('theme colours', () => {
	it('are only written down in theme.ts', () => {
		const found = Object.entries(sources)
			.filter(([file]) => !NOT_THEME.includes(file))
			.flatMap(([file, source]) => {
				const code = source.replace(/\{#each\b/g, '');
				return [...(code.match(COLOR) ?? []), ...(code.match(TAILWIND_COLOR) ?? [])].map(
					(color) => `${file}: ${color}`
				);
			});
		expect(found).toEqual([]);
	});

	it('exist for every variable a component uses', () => {
		const defined = new Set(appThemeStyleSheet().match(/--party-[a-z0-9-]+(?=:)/g));
		const used = Object.values(sources).flatMap(
			(source) => source.match(/--party-[a-z0-9-]*[a-z0-9](?=[),;:\s'"`])/g) ?? []
		);
		expect([...new Set(used)].filter((name) => !defined.has(name))).toEqual([]);
	});

	it('are complete in a game’s own theme too', () => {
		const names = (css: string) => new Set(css.match(/--party-[a-z0-9-]+(?=:)/g));
		expect(names(definitionThemeStyle({ mode: 'dark', palette: 'forest' }))).toEqual(
			names(appThemeStyleSheet())
		);
	});
});
