/**
 * Picks the largest font size at which text fits a box on the fixed TV stage. Widths are estimated
 * per letter, so the result is the same on every display and does not depend on layout timing.
 */
function letterWidth(letter: string) {
	if (/[iljtfrI.,:;'’!| ]/.test(letter)) return 0.34;
	if (/[mwMW@%]/.test(letter)) return 0.92;
	return /[\p{Lu}0-9]/u.test(letter) ? 0.7 : 0.6;
}

/** One emoji as seen: joined ones (a cook is a person and a pan) and flags count once. */
const EMOJI =
	/\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*/gu;
const EMOJI_WIDTH = 1.25;

function wordWidth(word: string) {
	const letters = word.replace(EMOJI, '');
	const emojis = letters === word ? 0 : word.match(EMOJI)!.length;
	return [...letters].reduce((total, letter) => total + letterWidth(letter), emojis * EMOJI_WIDTH);
}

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

const HEADING_SCALE = [1, 1.9, 1.55, 1.28];

/** The largest size at which a few lines of Markdown fit a box together. */
export function fitMarkdown(
	source: string,
	{ width, height }: { width: number; height: number },
	sizes: number[]
) {
	const lines = source
		.split('\n')
		.filter((line) => line.trim())
		.map((line) => {
			const [, mark = '', text = ''] =
				/^\s*(#{1,6}\s|[-*+]\s|\d+\.\s|>\s?)?(.*)$/u.exec(line) ?? [];
			return {
				text: text.replace(/\*\*|__/g, ''),
				scale: mark.startsWith('#') ? (HEADING_SCALE[mark.trim().length] ?? 1) : 1,
				// Bullets and quotes start further in.
				indent: mark && !mark.startsWith('#') ? 1.45 : 0
			};
		});
	return (
		sizes.find((size) => {
			let used = (lines.length - 1) * 0.45 * size;
			for (const { text, scale, indent } of lines) {
				const room = width - indent * size;
				if (room <= 0 || breaksWord(text, size * scale, room)) return false;
				used += countLines(text, size * scale, room) * size * scale * 1.2;
			}
			return used <= height;
		}) ?? sizes[sizes.length - 1]
	);
}
