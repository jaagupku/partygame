import { describe, expect, it } from 'vitest';
import { countLines, fitText } from './fit-text';

const sizes = [72, 56, 40, 30];

describe('fitText', () => {
	it('keeps short text at the largest size', () => {
		expect(fitText(['India', 'Brazil'], { width: 500, height: 200 }, sizes)).toBe(72);
	});

	it('uses the size of the longest text for every tile', () => {
		const long = 'A family-size box of laundry detergent from the discount shelf';
		const size = fitText(['India', long], { width: 500, height: 200 }, sizes);
		expect(size).toBeLessThan(72);
		expect(countLines(long, size, 500) * size * 1.1).toBeLessThanOrEqual(200);
	});

	it('shrinks before breaking a word', () => {
		const size = fitText(['Donaudampfschifffahrt'], { width: 520, height: 400 }, sizes);
		expect(countLines('Donaudampfschifffahrt', size, 520)).toBe(1);
	});

	it('falls back to the smallest size when nothing fits', () => {
		expect(fitText(['x'.repeat(400)], { width: 200, height: 60 }, sizes)).toBe(30);
	});
});
