export type ArtSize = { width: number; height: number };

const GAP = 24;
/** Below this a paper has hardly any room for its letter, artist and points. */
const MIN_WIDTH = 200;

/** Width divided by height of a saved drawing; a missing one counts as an ordinary phone. */
export function drawingAspect(drawing: unknown): number {
	const { w, h } = (drawing ?? {}) as { w?: number; h?: number };
	return w && h && w > 0 && h > 0 ? w / h : 3 / 4;
}

/**
 * The columns that show papers of these shapes as large as possible, and the size of each paper.
 * Every paper keeps the shape of the phone it was drawn on, and all are equally tall.
 */
export function artLayout(
	aspects: number[],
	width: number,
	height: number
): { columns: number; sizes: ArtSize[] } {
	const count = aspects.length;
	const narrowest = Math.min(...aspects);
	let best = { columns: Math.max(1, count), tall: 0, score: -1 };
	for (let columns = 1; columns <= count; columns++) {
		const rows = Math.ceil(count / columns);
		let tall = Math.max(0, (height - GAP * (rows - 1)) / rows);
		for (let start = 0; start < count; start += columns) {
			const row = aspects.slice(start, start + columns);
			const room = Math.max(0, width - GAP * (row.length - 1));
			tall = Math.min(tall, room / row.reduce((sum, aspect) => sum + aspect, 0));
		}
		const score = tall * narrowest < MIN_WIDTH ? tall / 2 : tall;
		if (score > best.score) best = { columns, tall, score };
	}
	return {
		columns: best.columns,
		sizes: aspects.map((aspect) => ({ width: best.tall * aspect, height: best.tall }))
	};
}
