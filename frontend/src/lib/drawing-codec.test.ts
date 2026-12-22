import { describe, expect, it } from 'vitest';
import {
	decodeDrawingSubmission,
	encodeDrawingSubmission,
	drawingCanvasFor,
	isDrawingCanvasSize,
	simplifyDrawingPoints
} from './drawing-codec';

describe('drawing codec', () => {
	it('simplifies nearly straight strokes while preserving endpoints', () => {
		const points = Array.from({ length: 40 }, (_, index) => ({
			x: index / 39,
			y: index / 39 + (index % 2 === 0 ? 0.001 : -0.001)
		}));

		const simplified = simplifyDrawingPoints(points);

		expect(simplified.length).toBeLessThan(points.length);
		expect(simplified[0]).toEqual(points[0]);
		expect(simplified.at(-1)).toEqual(points.at(-1));
	});

	it('keeps meaningful bends', () => {
		const simplified = simplifyDrawingPoints([
			{ x: 0, y: 0 },
			{ x: 0.5, y: 0.4 },
			{ x: 1, y: 0 }
		]);

		expect(simplified).toHaveLength(3);
	});

	it('encodes simplified strokes as compact drawing arrays', () => {
		const drawing = encodeDrawingSubmission([
			{
				color: '#0f172a',
				size: 8,
				eraser: false,
				points: Array.from({ length: 40 }, (_, index) => ({
					x: index / 39,
					y: index / 39
				}))
			}
		]);

		expect(drawing.w).toBe(384);
		expect(drawing.h).toBe(512);
		expect(drawing.s[0][0]).toBe(0);
		expect(drawing.s[0][2]).toBe(0);
		expect(drawing.s[0][3].length).toBeLessThan(80);
	});

	it('can encode unsimplified strokes for live preview', () => {
		const drawing = encodeDrawingSubmission(
			[
				{
					color: '#0f172a',
					size: 8,
					eraser: false,
					points: Array.from({ length: 40 }, (_, index) => ({
						x: index / 39,
						y: index / 39
					}))
				}
			],
			{ simplify: false }
		);

		expect(drawing.s[0][3]).toHaveLength(80);
	});

	it('decodes compact drawings to editable stroke objects', () => {
		const [stroke] = decodeDrawingSubmission({
			w: 512,
			h: 384,
			s: [[6, 12, 1, [0, 0, 256, 192, 512, 384]]]
		});

		expect(stroke.color).toBe('#3b82f6');
		expect(stroke.size).toBe(12);
		expect(stroke.eraser).toBe(true);
		expect(stroke.points).toEqual([
			{ x: 0, y: 0 },
			{ x: 0.5, y: 0.5 },
			{ x: 1, y: 1 }
		]);
	});
	it('round-trips portrait drawings in their own coordinate space', () => {
		const stroke = {
			color: '#0f172a',
			size: 8,
			eraser: false,
			points: [
				{ x: 0.25, y: 0.75 },
				{ x: 1, y: 0.5 }
			]
		};
		const portrait = encodeDrawingSubmission([stroke], { size: { w: 384, h: 512 } });
		expect([portrait.w, portrait.h]).toEqual([384, 512]);
		expect(portrait.s[0][3]).toEqual([96, 384, 384, 256]);
		expect(decodeDrawingSubmission(portrait)[0].points).toEqual(stroke.points);
		expect(isDrawingCanvasSize(384, 512)).toBe(true);
	});

	it('takes the shape of the phone, between 1:2 and 2:1', () => {
		expect(drawingCanvasFor(374, 520)).toEqual({ w: 368, h: 512 });
		expect(drawingCanvasFor(520, 300)).toEqual({ w: 512, h: 295 });
		expect(drawingCanvasFor(200, 900)).toEqual({ w: 256, h: 512 });
		expect(drawingCanvasFor(0, 0)).toEqual({ w: 384, h: 512 });
		for (const [w, h] of [
			[512, 384],
			[256, 512],
			[512, 512]
		])
			expect(isDrawingCanvasSize(w, h)).toBe(true);
		for (const [w, h] of [
			[400, 400],
			[255, 512],
			[600, 512],
			[300.5, 512]
		])
			expect(isDrawingCanvasSize(w, h)).toBe(false);
	});
});
