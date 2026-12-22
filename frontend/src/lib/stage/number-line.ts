export type LinePoint = { id: string; value: number };
export type PlacedPoint = LinePoint & { x: number; lane: number };

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/** Round tick values that cover every guess and the answer. */
export function lineScale(values: number[], ticks = 5, whole = false) {
	const finite = values.filter(Number.isFinite);
	let min = Math.min(...finite);
	let max = Math.max(...finite);
	if (!finite.length) [min, max] = [0, 1];
	if (min === max) {
		min -= Math.max(1, Math.abs(min) * 0.1);
		max += Math.max(1, Math.abs(max) * 0.1);
	}
	// Start at zero unless the values sit far from it, e.g. years.
	if (min > 0 && min < (max - min) * 1.5) min = 0;
	const rough = (max - min) / ticks;
	const magnitude = 10 ** Math.floor(Math.log10(rough));
	let step = magnitude * NICE_STEPS.find((nice) => nice * magnitude >= rough)!;
	if (whole) step = Math.max(1, Math.ceil(step));
	const start = Math.floor(min / step) * step;
	const end = Math.ceil(max / step) * step;
	const count = Math.round((end - start) / step);
	const round = (value: number) => Number(value.toPrecision(12));
	return {
		min: round(start),
		max: round(end),
		ticks: Array.from({ length: count + 1 }, (_, index) => round(start + index * step))
	};
}

/**
 * Horizontal place in percent. Faces closer than `gap` percent go to another lane; when every
 * lane is taken they stand side by side around their true place, so nobody is covered.
 */
export function placeOnLine(
	points: LinePoint[],
	scale: { min: number; max: number },
	{ gap = 5, lanes = 2 } = {}
): PlacedPoint[] {
	const filled: PlacedPoint[][] = Array.from({ length: lanes }, () => []);
	const placed = points
		.toSorted((a, b) => a.value - b.value)
		.map((point) => {
			const x = Math.min(
				100,
				Math.max(0, ((point.value - scale.min) / (scale.max - scale.min || 1)) * 100)
			);
			const last = filled.map((lane) => lane.at(-1)?.x ?? -Infinity);
			let lane = last.findIndex((previous) => x - previous >= gap);
			if (lane < 0) lane = last.indexOf(Math.min(...last));
			const entry = { ...point, x, lane };
			filled[lane].push(entry);
			return entry;
		});
	for (const lane of filled) spread(lane, gap);
	return placed;
}

/** Moves the faces of one lane apart to at least `gap`, each group staying around its middle. */
function spread(lane: PlacedPoint[], gap: number) {
	const groups: { size: number; start: number }[] = [];
	for (const [index, point] of lane.entries()) {
		let group = { size: 1, start: point.x - index * gap };
		while (groups.length && groups.at(-1)!.start > group.start) {
			const before = groups.pop()!;
			const size = before.size + group.size;
			group = { size, start: (before.start * before.size + group.start * group.size) / size };
		}
		groups.push(group);
	}
	const room = Math.max(0, 100 - (lane.length - 1) * gap);
	const step = Math.min(gap, 100 / Math.max(1, lane.length - 1));
	let index = 0;
	for (const { size, start } of groups)
		for (let i = 0; i < size; i++, index++)
			lane[index].x = Math.min(room, Math.max(0, start)) + index * step;
}
