/**
 * Picks the largest font size at which text fits a box on the fixed TV stage. Widths are estimated
 * per letter, so the result is the same on every display and does not depend on layout timing.
 */
function letterWidth(letter: string) {
	if (/[iljtfrI.,:;'’!| ]/.test(letter)) return 0.34;
	if (/[mwMW@%]/.test(letter)) return 0.92;
	return /[\p{Lu}0-9]/u.test(letter) ? 0.7 : 0.6;
}

const wordWidth = (word: string) =>
	[...word].reduce((total, letter) => total + letterWidth(letter), 0);

/** Lines the text wraps to; words wider than the box break across lines. */
export function countLines(text: string, size: number, width: number) {
	let lines = 1;
	let x = 0;
	for (const word of text.split(/\s+/)) {
		const w = wordWidth(word) * size;
		const start = x ? x + 0.3 * size : 0;
		if (start + w <= width) {
			x = start + w;
			continue;
		}
		if (x) lines += 1;
		lines += Math.ceil(w / width) - 1;
		x = w > width ? w % width : w;
	}
	return lines;
}

// Leaves room for a word that is a little wider than its estimate.
const breaksWord = (text: string, size: number, width: number) =>
	text.split(/\s+/).some((word) => wordWidth(word) * size > width * 0.95);

/** One size for every text, so neighbouring tiles match. Falls back to the smallest size. */
export function fitText(
	texts: string[],
	box: { width: number; height: number; maxLines?: number },
	sizes: number[]
) {
	const { width, height, maxLines = Infinity } = box;
	return (
		sizes.find((size) =>
			texts.every((text) => {
				const lines = countLines(text, size, width);
				return !breaksWord(text, size, width) && lines <= maxLines && lines * size * 1.1 <= height;
			})
		) ?? sizes[sizes.length - 1]
	);
}
