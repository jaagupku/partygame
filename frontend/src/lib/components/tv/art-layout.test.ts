import { describe, expect, it } from 'vitest';
import { artLayout, drawingAspect } from './art-layout';

const WIDTH = 1792;
const HEIGHT = 780;

describe('artLayout', () => {
	it.each([1, 2, 3, 5, 6, 8, 11, 12])('fits %i papers without overlap or stretching', (count) => {
		for (const mix of [[0.5], [0.72], [2], [0.72, 1.4, 0.55]]) {
			const aspects = Array.from({ length: count }, (_, i) => mix[i % mix.length]);
			const { columns, sizes } = artLayout(aspects, WIDTH, HEIGHT);
			const rows: (typeof sizes)[] = [];
			for (let i = 0; i < count; i += columns) rows.push(sizes.slice(i, i + columns));
			for (const row of rows) {
				const used = row.reduce((sum, size) => sum + size.width, 24 * (row.length - 1));
				expect(used).toBeLessThanOrEqual(WIDTH + 0.01);
			}
			const tall = rows.reduce(
				(sum, row) => sum + Math.max(...row.map((size) => size.height)),
				24 * (rows.length - 1)
			);
			expect(tall).toBeLessThanOrEqual(HEIGHT + 0.01);
			sizes.forEach((size, i) => expect(size.width / size.height).toBeCloseTo(aspects[i], 5));
		}
	});

	it('uses the whole height for a few tall drawings', () => {
		const { columns, sizes } = artLayout([0.7, 0.7], WIDTH, HEIGHT);
		expect(columns).toBe(2);
		expect(sizes[0].height).toBe(HEIGHT);
	});

	it('reads the shape of a drawing and copes with a missing one', () => {
		expect(drawingAspect({ w: 512, h: 384, s: [] })).toBeCloseTo(4 / 3);
		expect(drawingAspect(null)).toBe(0.75);
	});
});
