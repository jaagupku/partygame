/** The canvas takes the shape of the free space on each phone; its long side is always 512. */
export type DrawingCanvasSize = { w: number; h: number };
export const DRAWING_CANVAS_LONG_SIDE = 512;
export const DRAWING_CANVAS_MIN_SHORT_SIDE = 256;
/** A blank sheet, until the space for it is known. */
export const DEFAULT_DRAWING_CANVAS: DrawingCanvasSize = { w: 384, h: 512 };

/** The canvas that fills a space of this shape, from 1:2 to 2:1. */
export function drawingCanvasFor(width: number, height: number): DrawingCanvasSize {
	if (!(width > 0 && height > 0)) return DEFAULT_DRAWING_CANVAS;
	const long = DRAWING_CANVAS_LONG_SIDE;
	const short = Math.max(
		DRAWING_CANVAS_MIN_SHORT_SIDE,
		Math.round((long * Math.min(width, height)) / Math.max(width, height))
	);
	return width > height ? { w: long, h: short } : { w: short, h: long };
}

export function isDrawingCanvasSize(w: unknown, h: unknown): boolean {
	return (
		Number.isInteger(w) &&
		Number.isInteger(h) &&
		Math.max(w as number, h as number) === DRAWING_CANVAS_LONG_SIDE &&
		Math.min(w as number, h as number) >= DRAWING_CANVAS_MIN_SHORT_SIDE
	);
}
export const DRAWING_COLORS = [
	'#0f172a',
	'#ef4444',
	'#f97316',
	'#eab308',
	'#22c55e',
	'#06b6d4',
	'#3b82f6',
	'#a855f7',
	'#ec4899',
	'#ffffff'
] as const;

// Normalized canvas-distance tolerance. Higher values reduce more points but can soften curves.
export const STROKE_SIMPLIFICATION_TOLERANCE = 0.005;

function distanceToSegmentSquared(point: DrawingPoint, start: DrawingPoint, end: DrawingPoint) {
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	if (dx === 0 && dy === 0) {
		return Math.hypot(point.x - start.x, point.y - start.y) ** 2;
	}
	const ratio = Math.max(
		0,
		Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy))
	);
	const projectedX = start.x + ratio * dx;
	const projectedY = start.y + ratio * dy;
	return Math.hypot(point.x - projectedX, point.y - projectedY) ** 2;
}

export function simplifyDrawingPoints(
	points: DrawingPoint[],
	tolerance = STROKE_SIMPLIFICATION_TOLERANCE
): DrawingPoint[] {
	if (points.length <= 2) {
		return points.map((point) => ({ x: point.x, y: point.y }));
	}

	const keep = new Set([0, points.length - 1]);
	const toleranceSquared = tolerance * tolerance;
	const stack: Array<[number, number]> = [[0, points.length - 1]];

	while (stack.length > 0) {
		const [startIndex, endIndex] = stack.pop()!;
		let furthestIndex = -1;
		let furthestDistance = 0;
		for (let index = startIndex + 1; index < endIndex; index += 1) {
			const distance = distanceToSegmentSquared(
				points[index],
				points[startIndex],
				points[endIndex]
			);
			if (distance > furthestDistance) {
				furthestDistance = distance;
				furthestIndex = index;
			}
		}
		if (furthestIndex !== -1 && furthestDistance > toleranceSquared) {
			keep.add(furthestIndex);
			stack.push([startIndex, furthestIndex], [furthestIndex, endIndex]);
		}
	}

	return [...keep]
		.toSorted((left, right) => left - right)
		.map((index) => ({ x: points[index].x, y: points[index].y }));
}

export function encodeDrawingSubmission(
	strokes: DrawingStroke[],
	{
		simplify = true,
		size = DEFAULT_DRAWING_CANVAS
	}: { simplify?: boolean; size?: DrawingCanvasSize } = {}
): DrawingSubmission {
	const { w, h } = size;
	return {
		w,
		h,
		s: strokes.map((stroke) => [
			Math.max(
				0,
				DRAWING_COLORS.indexOf(stroke.color.toLowerCase() as (typeof DRAWING_COLORS)[number])
			),
			stroke.size,
			stroke.eraser ? 1 : 0,
			(simplify ? simplifyDrawingPoints(stroke.points) : stroke.points).flatMap((point) => [
				Math.round(point.x * w),
				Math.round(point.y * h)
			])
		])
	};
}

export function decodeDrawingSubmission(drawing: DrawingSubmission): DrawingStroke[] {
	return drawing.s.map(([colorIndex, size, eraser, coordinates]) => ({
		color: DRAWING_COLORS[colorIndex] ?? DRAWING_COLORS[0],
		size,
		eraser: eraser === 1,
		points: Array.from({ length: Math.floor(coordinates.length / 2) }, (_, index) => ({
			x: (coordinates[index * 2] ?? 0) / drawing.w,
			y: (coordinates[index * 2 + 1] ?? 0) / drawing.h
		}))
	}));
}
