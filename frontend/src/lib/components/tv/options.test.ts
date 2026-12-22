import { expect, it } from 'vitest';
import { tileLayout } from './options.js';

it('fits tiles to the board and marks the low and the wide ones', () => {
	expect(tileLayout(6, 2, 815, 479)).toMatchObject({ rows: 3, gap: 24, wide: false, slim: false });
	expect(tileLayout(4, 1, 815, 479)).toMatchObject({ rows: 4, gap: 16, wide: true, slim: true });
	expect(tileLayout(4, 1, 815, 479).low).toBe(true);
	const tile = tileLayout(8, 2, 815, 479);
	expect(tile.tileHeight * tile.rows + tile.gap * (tile.rows - 1)).toBeCloseTo(479);
});
