import { describe, expect, it } from 'vitest';
import { lineScale, placeOnLine } from './number-line';

describe('lineScale', () => {
	it('covers every value with round ticks from zero', () => {
		const scale = lineScale([17, 9, 30]);
		expect(scale.min).toBe(0);
		expect(scale.max).toBeGreaterThanOrEqual(30);
		expect(scale.ticks[0]).toBe(scale.min);
		expect(scale.ticks.at(-1)).toBe(scale.max);
	});

	it('does not start years at zero', () => {
		const scale = lineScale([1998, 2004, 2012], 5, true);
		expect(scale.min).toBeGreaterThan(1900);
		expect(scale.ticks.every(Number.isInteger)).toBe(true);
	});

	it('handles one value and no values', () => {
		const same = lineScale([5, 5]);
		expect(same.min).toBeLessThan(5);
		expect(same.max).toBeGreaterThan(5);
		expect(lineScale([]).max).toBeGreaterThan(lineScale([]).min);
	});

	it('keeps decimals exact', () => {
		expect(lineScale([0.1, 0.3, 0.7]).ticks).not.toContain(0.30000000000000004);
	});
});

describe('placeOnLine', () => {
	it('moves close neighbours to another lane and keeps values in range', () => {
		const placed = placeOnLine(
			[
				{ id: 'a', value: 20 },
				{ id: 'b', value: 21 },
				{ id: 'c', value: 900 }
			],
			{ min: 0, max: 100 }
		);
		expect(placed.map((p) => p.lane)).toEqual([0, 1, 0]);
		expect(placed[2].x).toBe(100);
	});

	it('never covers a face, however many guesses are the same', () => {
		for (const values of [Array(12).fill(50), Array(12).fill(100), [49, 50, 50, 50, 51, 51, 70]]) {
			const placed = placeOnLine(
				values.map((value, i) => ({ id: `p${i}`, value })),
				{ min: 0, max: 100 }
			);
			for (const lane of [0, 1]) {
				const xs = placed.filter((point) => point.lane === lane).map((point) => point.x);
				for (const [i, x] of xs.entries()) {
					expect(x).toBeGreaterThanOrEqual(0);
					expect(x).toBeLessThanOrEqual(100);
					if (i) expect(x - xs[i - 1]).toBeGreaterThanOrEqual(4.99);
				}
			}
		}
	});
});
