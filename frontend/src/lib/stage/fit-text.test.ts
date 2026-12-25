import { describe, expect, it } from 'vitest';
import { countLines, fitMarkdown, fitText } from './fit-text';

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

describe('fitMarkdown', () => {
	const box = { width: 900, height: 400 };
	const large = [200, 160, 104, 88, 72, 60, 52, 34];

	it('counts a joined emoji and a flag once', () => {
		expect(fitMarkdown('👨‍🍳🍲🧙‍♂️🎁', box, large)).toBe(160);
		expect(fitMarkdown('🇪🇪🇫🇮', box, large)).toBe(200);
	});

	it('fits all lines together, headings at their own size', () => {
		const one = fitMarkdown('Soup', box, large);
		const three = fitMarkdown('Soup\n\nSoup\n\nSoup', box, large);
		expect(three).toBeLessThan(one);
		expect(fitMarkdown('# Soup\n\nSoup\n\nSoup', box, large)).toBeLessThan(three);
	});
});
