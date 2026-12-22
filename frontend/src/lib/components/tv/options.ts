import { OPTION_COLORS } from '#lib/theme.js';

export { OPTION_COLORS };

/** Answer tiles: the same colour, shape and letter on the TV and on every phone. */
export const MAX_CHOICE_OPTIONS = 8;

export const OPTION_SHAPES = [
	'M32 6L58 54H6Z',
	'M32 6L58 32L32 58L6 32Z',
	'M32 6a26 26 0 1 0 0.01 0Z',
	'M8 8H56V56H8Z',
	'M32 5L58 24L48 56H16L6 24Z',
	'M18 8H46L60 32L46 56H18L4 32Z',
	'M32 4L40 22L60 24L45 37L50 58L32 47L14 58L19 37L4 24L24 22Z',
	'M24 6H40V24H58V40H40V58H24V40H6V24H24Z'
];

export const optionColor = (index: number) => OPTION_COLORS[index % OPTION_COLORS.length];
export const optionShape = (index: number) => OPTION_SHAPES[index % OPTION_SHAPES.length];
export const optionLetter = (index: number) => String.fromCharCode(65 + (index % 26));

/** Columns by option count: 2 → 2×1, 3 → 3×1, 4 → 2×2, 5–6 → 3×2, 7–8 → 4×2. */
export function optionColumns(count: number) {
	if (count <= 2) return Math.max(1, count);
	if (count === 4) return 2;
	if (count <= 6) return 3;
	// Games saved before the eight-option limit still have to fit.
	return count <= 8 ? 4 : Math.ceil(count / 3);
}

/** Tile sizes on the option boards, and how an answer sits in its tile. */
export function tileLayout(count: number, columns: number, width: number, height: number) {
	const rows = Math.ceil(count / columns);
	const gap = rows >= 4 ? 16 : 24;
	const tileWidth = (width - gap * (columns - 1)) / columns;
	const tileHeight = (height - gap * (rows - 1)) / rows;
	/** The mark stands before the text, not above it. */
	const wide = tileWidth >= 640;
	return {
		rows,
		gap,
		tileWidth,
		tileHeight,
		wide,
		/** Everything stands in one line, e.g. beside a picture. */
		slim: wide && tileHeight < 170,
		/** Marks and players are smaller, so the text still fits. */
		low: tileHeight < 130
	};
}
